/* ═══════════════════════════════════════════════════════════════════
   GATE BREAKER : HUNTER PROTOCOL
   차원 균열 전술 SRPG — 게임 로직
   ═══════════════════════════════════════════════════════════════════ */
'use strict';

/* 개발용 오류 수집기 (브라우저 검증에서 사용) */
window.__gbErrors = [];
window.addEventListener('error', e => {
  window.__gbErrors.push((e.message || 'error') + ' @' + (e.filename || '') + ':' + (e.lineno || 0));
});
window.addEventListener('unhandledrejection', e => {
  window.__gbErrors.push('promise: ' + (e.reason && (e.reason.message || e.reason)));
});

/* ───────────────────────── 상수 ───────────────────────── */
const COLS = 8, ROWS = 6;
const SAVE_KEY = 'gatebreaker_pc_v1';

const ELEMS = {
  fire:    { name:'화염', glyph:'火', color:'#ff8a62', rgb:'255,106,61' },
  ice:     { name:'빙결', glyph:'氷', color:'#6dd3ff', rgb:'84,200,255' },
  thunder: { name:'번개', glyph:'雷', color:'#ffe06a', rgb:'255,216,61' },
  holy:    { name:'성광', glyph:'聖', color:'#ffedb8', rgb:'255,230,163' },
  steel:   { name:'강철', glyph:'鐵', color:'#b9c8dd', rgb:'167,186,212' }
};
// 상성: 화염 > 빙결 > 번개 > 강철 > 화염, 성광은 중립
const STRONG = { fire:'ice', ice:'thunder', thunder:'steel', steel:'fire', holy:null };

/* ───────────────────────── 헌터 ───────────────────────── */
const HUNTERS = [
  {
    id:'taehyun', name:'강태현', title:'적염의 검사', rarity:'SSR', role:'스트라이커', elem:'fire',
    img:'assets/hunter_taehyun.jpg',
    base:{ hp:660, atk:114, def:30, mov:3, rng:1, crit:.14 },
    skills:[
      { name:'적염검', kind:'single', target:'enemy', rng:1, mult:1.00, fx:'slash',
        desc:'검에 응축한 화염으로 인접한 적 1명을 베어낸다.' },
      { name:'폭염참', kind:'cross', target:'enemy', rng:1, mult:1.55, cd:3, fx:'firebreak',
        desc:'대상과 그 상하좌우 인접 적에게 화염 폭발을 일으킨다. (십자 광역)' }
    ]
  },
  {
    id:'seoa', name:'윤서아', title:'성광의 치유사', rarity:'SSR', role:'서포터', elem:'holy',
    img:'assets/hunter_seoa.jpg',
    base:{ hp:560, atk:96, def:24, mov:2, rng:2, crit:.10 },
    skills:[
      { name:'성광탄', kind:'single', target:'enemy', rng:2, mult:0.85, fx:'holy',
        desc:'응축된 빛을 발사해 2칸 내 적 1명을 공격한다.' },
      { name:'대성광', kind:'healZone', target:'ally', rng:3, heal:1.75, buff:{atk:.18, turns:2}, cd:3, fx:'heal',
        desc:'지정한 아군과 그 주변 아군의 체력을 회복하고 2턴간 공격력을 18% 높인다.' }
    ]
  },
  {
    id:'haerin', name:'설하린', title:'빙결의 검성', rarity:'SSR', role:'검성', elem:'ice',
    img:'assets/hunter_haerin.jpg',
    base:{ hp:620, atk:118, def:32, mov:3, rng:1, crit:.16 },
    skills:[
      { name:'빙아검', kind:'single', target:'enemy', rng:1, mult:1.05, fx:'slash',
        desc:'얼어붙은 대검으로 인접한 적을 내려친다.' },
      { name:'빙결의 진', kind:'line', target:'enemy', rng:4, mult:1.70, debuff:{slow:1, turns:2}, cd:4, fx:'ice',
        desc:'일직선 4칸을 관통하는 빙결 참격. 맞은 적은 2턴간 이동력이 1 감소한다.' }
    ]
  },
  {
    id:'dojin', name:'백도진', title:'강철 방벽', rarity:'SR', role:'뱅가드', elem:'steel',
    img:'assets/hunter_dojin.jpg',
    base:{ hp:840, atk:86, def:46, mov:2, rng:1, crit:.08 },
    skills:[
      { name:'방패 타격', kind:'single', target:'enemy', rng:1, mult:0.95, fx:'bash',
        desc:'방패 모서리로 인접한 적을 가격한다.' },
      { name:'철벽 전개', kind:'self', target:'self', mult:0.9, cd:3, fx:'steel',
        desc:'최대 체력 28%의 보호막과 방어력 +60%(2턴)를 얻고, 인접한 적을 도발한다.' }
    ]
  },
  {
    id:'jiyu', name:'한지유', title:'전격 저격수', rarity:'SR', role:'스나이퍼', elem:'thunder',
    img:'assets/hunter_jiyu.jpg',
    base:{ hp:540, atk:104, def:22, mov:3, rng:3, crit:.18 },
    skills:[
      { name:'전격 사격', kind:'single', target:'enemy', rng:3, mult:1.00, fx:'thunder',
        desc:'3칸 내 적 1명을 전격탄으로 저격한다.' },
      { name:'레일건', kind:'snipe', target:'enemy', rng:4, mult:1.95, cd:4, fx:'rail',
        desc:'방어력을 75% 무시하는 관통 저격. 사거리 4칸.' }
    ]
  },
  {
    id:'taeo', name:'권태오', title:'불꽃 창병', rarity:'SR', role:'돌격수', elem:'fire',
    img:'assets/hunter_taeo.jpg',
    base:{ hp:720, atk:106, def:30, mov:3, rng:1, crit:.14 },
    skills:[
      { name:'화염창', kind:'single', target:'enemy', rng:1, mult:1.00, fx:'slash',
        desc:'불꽃으로 감싼 창을 찔러 넣는다.' },
      { name:'흡화참', kind:'drain', target:'enemy', rng:1, mult:1.65, drain:.35, cd:3, fx:'firebreak',
        desc:'대상에게 화염 피해를 입히고 입힌 피해의 35%를 회복한다.' }
    ]
  },
  {
    id:'minwoo', name:'이민우', title:'견습 화염술사', rarity:'R', role:'메이지', elem:'fire',
    img:'assets/hunter_minwoo.jpg',
    base:{ hp:470, atk:94, def:18, mov:2, rng:2, crit:.12 },
    skills:[
      { name:'화염탄', kind:'single', target:'enemy', rng:2, mult:0.95, fx:'fire',
        desc:'작은 화염구를 발사한다.' },
      { name:'파이어볼', kind:'square', target:'enemy', rng:2, mult:1.30, cd:3, fx:'firebreak',
        desc:'대상을 중심으로 3×3 범위에 화염 폭발을 일으킨다.' }
    ]
  },
  {
    id:'sujin', name:'최수진', title:'빙결 암살자', rarity:'R', role:'어쌔신', elem:'ice',
    img:'assets/hunter_sujin.jpg',
    base:{ hp:500, atk:98, def:20, mov:4, rng:1, crit:.22 },
    skills:[
      { name:'냉기 찌르기', kind:'single', target:'enemy', rng:1, mult:1.00, fx:'slash',
        desc:'얼음 단검으로 급소를 노린다.' },
      { name:'급습', kind:'assassinate', target:'enemy', rng:1, mult:2.05, debuff:{slow:1, turns:2}, cd:3, fx:'ice',
        desc:'단일 대상에게 205% 피해를 입히고 이동력을 1 감소시킨다.' }
    ]
  },
  {
    id:'junhyuk', name:'박준혁', title:'협회 경비대원', rarity:'R', role:'가드', elem:'steel',
    img:'assets/hunter_junhyuk.jpg',
    base:{ hp:700, atk:76, def:38, mov:2, rng:1, crit:.07 },
    skills:[
      { name:'경봉 강타', kind:'single', target:'enemy', rng:1, mult:0.90, fx:'bash',
        desc:'진압봉으로 단단하게 내려친다.' },
      { name:'방패 밀치기', kind:'push', target:'enemy', rng:1, mult:1.30, cd:2, fx:'bash',
        desc:'대상을 1칸 밀어내고 자신은 최대 체력 12%의 보호막을 얻는다.' }
    ]
  }
];
const HD = {};
HUNTERS.forEach(h => HD[h.id] = h);
const RARITY_ORDER = { SSR:3, SR:2, R:1 };

/* ───────────────────────── 적 ───────────────────────── */
const ENEMIES = {
  goblin: {
    name:'균열 고블린', title:'차원 표류종', elem:'steel', img:'assets/enemy_goblin.jpg',
    hp:270, atk:46, def:12, mov:3, rng:1, crit:.05,
    skills:[{ name:'조잡한 일격', kind:'single', mult:1, rng:1, fx:'slash' }]
  },
  ifrit: {
    name:'이프리트', title:'화염 마수', elem:'fire', img:'assets/enemy_ifrit.jpg',
    hp:430, atk:64, def:20, mov:3, rng:1, crit:.08,
    skills:[{ name:'화염 숨결', kind:'single', mult:1.05, rng:1, fx:'fire' }]
  },
  wraith: {
    name:'서리 망령', title:'빙결 표류체', elem:'ice', img:'assets/enemy_wraith.jpg',
    hp:340, atk:58, def:10, mov:2, rng:2, crit:.06,
    skills:[
      { name:'서리 손길', kind:'single', mult:.95, rng:2, fx:'ice' },
      { name:'서리 파동', kind:'cross', mult:.85, rng:2, cd:2, fx:'ice' }
    ]
  },
  golem: {
    name:'메카 골렘', title:'기계 요새', elem:'steel', img:'assets/enemy_golem.jpg',
    hp:640, atk:66, def:34, mov:2, rng:1, crit:.03,
    skills:[
      { name:'철갑 강타', kind:'single', mult:1, rng:1, fx:'bash' },
      { name:'지진 강타', kind:'square', mult:.8, rng:1, cd:2, fx:'bash' }
    ]
  },
  wyvern: {
    name:'뇌익 와이번', title:'폭풍의 날개', elem:'thunder', img:'assets/enemy_wyvern.jpg',
    hp:430, atk:76, def:16, mov:4, rng:2, crit:.10,
    skills:[
      { name:'번개 창', kind:'single', mult:1, rng:2, fx:'thunder' },
      { name:'뇌격 돌풍', kind:'line', mult:.95, rng:3, cd:2, fx:'rail' }
    ]
  },
  knight: {
    name:'심연 기사', title:'균열의 수호자', elem:'ice', img:'assets/enemy_knight.jpg',
    hp:640, atk:88, def:30, mov:3, rng:1, crit:.08,
    skills:[
      { name:'심연 참격', kind:'single', mult:1, rng:1, fx:'slash' },
      { name:'흑빙 폭풍', kind:'cross', mult:1.05, rng:1, cd:2, fx:'ice' }
    ]
  },
  lord: {
    name:'차원 군주 아비수스', title:'심연의 왕좌', elem:'fire', img:'assets/enemy_lord.jpg',
    hp:2250, atk:108, def:32, mov:2, rng:2, crit:.10, boss:true,
    skills:[{ name:'차원 붕괴', kind:'single', mult:1.1, rng:2, fx:'fire' }],
    telegraph:{ every:2, radius:1, mult:1.85, name:'차원 붕괴' }
  }
};

/* ───────────────────────── 게이트 ───────────────────────── */
const GATES = [
  {
    id:'E', rank:'E', name:'폐쇄된 강남역 구역', sub:'첫 번째 균열',
    desc:'12년 전 첫 균열이 열린 지하철 역사. 표류한 고블린 무리가 배회한다.',
    art:'assets/gate_portal.jpg', rec:1, scale:1.0, gems:340, ether:260,
    tiles:{ obstacles:[[1,3],[4,4]], power:[[3,1]], heal:[[2,5]], lava:[] },
    enemies:[
      { type:'goblin', r:1, c:5 }, { type:'goblin', r:3, c:5 }, { type:'goblin', r:4, c:6 }
    ]
  },
  {
    id:'D', rank:'D', name:'한강대교 홍염 균열', sub:'불타는 다리',
    desc:'다리 위로 쏟아진 화염 균열. 이프리트가 무리를 이끌고 있다.',
    art:'assets/enemy_ifrit.jpg', rec:5, scale:1.18, gems:420, ether:340,
    tiles:{ obstacles:[[0,4],[5,4]], power:[[4,2],[1,1]], heal:[[3,6]], lava:[[2,5],[4,5]] },
    enemies:[
      { type:'goblin', r:1, c:4 }, { type:'goblin', r:4, c:4 },
      { type:'ifrit', r:2, c:6 }, { type:'ifrit', r:3, c:5 }
    ]
  },
  {
    id:'C', rank:'C', name:'빙결된 마포 공사장', sub:'얼어붙은 현장',
    desc:'순식간에 얼어붙은 공사장. 서리 망령이 공기를 갈라 놓는다.',
    art:'assets/enemy_wraith.jpg', rec:10, scale:1.4, gems:520, ether:430,
    tiles:{ obstacles:[[1,2],[3,3],[2,5]], power:[[1,1],[4,2]], heal:[[0,3]], lava:[[5,3]], traps:[[2,2],[3,4]] },
    enemies:[
      { type:'wraith', r:1, c:6 }, { type:'wraith', r:4, c:6 },
      { type:'ifrit', r:2, c:4 }, { type:'goblin', r:3, c:5 }, { type:'goblin', r:5, c:5 }
    ]
  },
  {
    id:'B', rank:'B', name:'여의도 기계 요새', sub:'강철의 성채',
    desc:'균열에서 흘러나온 기계 병기들이 스스로 요새를 세웠다.',
    art:'assets/enemy_golem.jpg', rec:15, scale:1.6, gems:680, ether:560,
    tiles:{ obstacles:[[0,2],[3,2],[5,5],[2,4]], power:[[2,1],[4,3]], heal:[[1,3]], lava:[[5,2],[0,5]], traps:[[1,4],[4,1]] },
    enemies:[
      { type:'golem', r:2, c:6 }, { type:'golem', r:4, c:6 },
      { type:'wyvern', r:1, c:6 }, { type:'goblin', r:5, c:4 }, { type:'goblin', r:0, c:4 }
    ]
  },
  {
    id:'A', rank:'A', name:'뇌운 위의 남산 타워', sub:'폭풍의 첨탑',
    desc:'타워 꼭대기에 매달린 뇌운. 와이번이 하늘을 지배한다.',
    art:'assets/enemy_wyvern.jpg', rec:22, scale:1.95, gems:860, ether:720,
    tiles:{ obstacles:[[1,4],[4,4],[2,1],[5,1]], power:[[3,2],[1,2]], heal:[[5,6]], lava:[[3,5],[0,4]], traps:[[2,2],[3,3]] },
    enemies:[
      { type:'wyvern', r:1, c:7 }, { type:'wyvern', r:4, c:6 }, { type:'wraith', r:2, c:6 },
      { type:'knight', r:3, c:6 }, { type:'ifrit', r:5, c:5 }
    ]
  },
  {
    id:'S', rank:'S', name:'북한산 심연의 왕좌', sub:'최종 균열',
    desc:'산맥을 삼킨 거대 균열. 차원 군주 아비수스가 왕좌에 앉아 있다.',
    art:'assets/enemy_lord.jpg', rec:30, scale:2.1, gems:1200, ether:980, objective:'boss',
    tiles:{ obstacles:[[1,3],[4,3],[0,4],[5,4]], power:[[2,2],[3,2]], heal:[[1,5],[4,5]], lava:[[2,4],[3,4]] },
    enemies:[
      { type:'knight', r:1, c:6 }, { type:'knight', r:4, c:6 },
      { type:'golem', r:0, c:6 }, { type:'golem', r:5, c:6 },
      { type:'wyvern', r:2, c:7 }, { type:'lord', r:3, c:7 }
    ]
  }
];
const GATE_BY_ID = {}; GATES.forEach(g => GATE_BY_ID[g.id] = g);

/* ───────────────────────── 유물 ───────────────────────── */
const RELIC_BASE = {
  weapon:['균열 파쇄자','서리 송곳니','뇌광 창','성광 성배','강철 절단기','심연의 칼날','이프리트의 심장','공명 단검','빙하 파편','천둥의 깃털'],
  core:  ['공명 코어','수호의 문장','전술 프로세서','헌터 배지','균열 인장','성역의 수정','과부하 장치','차원 닻','심연의 눈']
};
const AFFIX = {
  atk:{ label:'공격력' },
  hp:{ label:'체력' },
  def:{ label:'방어력' },
  crit:{ label:'치명타' }
};
const RELIC_SPEC = {
  R:  { budget:[.07,.12], count:[2,2], color:'#5fc4ff' },
  SR: { budget:[.17,.25], count:[2,3], color:'#b77bff' },
  SSR:{ budget:[.32,.46], count:[3,3], color:'#ffb64d' }
};

/* ───────────────────────── 게임 상태 ───────────────────────── */
function defaultState(){
  return {
    v:1,
    gems:3200, ether:1600, pity:0, pulls:0,
    roster:{
      taehyun:{ lv:1, star:0, awaken:0 },
      seoa:   { lv:1, star:0, awaken:0 },
      dojin:  { lv:1, star:0, awaken:0 },
      jiyu:   { lv:1, star:0, awaken:0 }
    },
    squad:['taehyun','seoa','dojin','jiyu'],
    cleared:{}, ranks:{}, abyssBest:0,
    relics:[], relicSeq:1,
    muted:false, createdAt:Date.now(), clears:0
  };
}
let S = defaultState();

function loadGame(){
  try{
    const raw = localStorage.getItem(SAVE_KEY);
    if(!raw) return false;
    const data = JSON.parse(raw);
    if(!data || data.v !== 1) return false;
    S = Object.assign(defaultState(), data);
    if(!Array.isArray(S.squad)) S.squad = [];
    if(!Array.isArray(S.relics)) S.relics = [];
    Object.keys(S.roster).forEach(id => {
      const r = S.roster[id];
      r.lv = Math.max(1, r.lv | 0); r.star = Math.max(0, r.star | 0); r.awaken = Math.max(0, r.awaken | 0);
    });
    return true;
  }catch(e){ console.warn('[save] load failed', e); return false; }
}
function saveGame(){
  try{ localStorage.setItem(SAVE_KEY, JSON.stringify(S)); }
  catch(e){ console.warn('[save] write failed', e); }
}
function hasSave(){ try{ return !!localStorage.getItem(SAVE_KEY); }catch(e){ return false; } }

/* ───────────────────────── 헌터 계산 ───────────────────────── */
function relicById(uid){ return S.relics.find(r => r.uid === uid) || null; }
function equippedRelics(id){ return S.relics.filter(r => r.equippedBy === id); }
function statsOf(id){
  const H = HD[id];
  const R = S.roster[id] || { lv:1, star:0, awaken:0 };
  const lvMul = 1 + 0.05 * (R.lv - 1);
  const starMul = 1 + 0.08 * (R.star || 0);
  const awMul = 1 + 0.06 * (R.awaken || 0);
  const bonus = { atk:0, hp:0, def:0, crit:0 };
  equippedRelics(id).forEach(rl => {
    Object.keys(rl.stats).forEach(k => { bonus[k] = (bonus[k] || 0) + rl.stats[k]; });
  });
  return {
    hp:  Math.round(H.base.hp  * lvMul * starMul * awMul * (1 + bonus.hp)),
    atk: Math.round(H.base.atk * lvMul * starMul * awMul * (1 + bonus.atk)),
    def: Math.round(H.base.def * lvMul * starMul * awMul * (1 + bonus.def)),
    mov: H.base.mov, rng: H.base.rng,
    crit: Math.min(.6, H.base.crit + bonus.crit),
    bonus
  };
}
function powerOf(id){
  const s = statsOf(id);
  return Math.round(s.hp * .35 + s.atk * 3.2 + s.def * 2.4 + s.crit * 300);
}
function squadPower(ids){ return (ids || []).reduce((a, id) => a + (S.roster[id] ? powerOf(id) : 0), 0); }
function levelCost(lv){ return Math.round(30 + lv * 16 + Math.pow(lv, 1.7)); }
function awakenCost(lv){ return Math.round(260 + lv * 22); }
function maxLevel(star){ return 20 + 10 * (star || 0); }

/* ───────────────────────── 유틸 ───────────────────────── */
const $ = (sel, root) => (root || document).querySelector(sel);
const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
function el(tag, cls, html){
  const d = document.createElement(tag);
  if(cls) d.className = cls;
  if(html != null) d.innerHTML = html;
  return d;
}
function fmt(n){ return Number(n).toLocaleString('ko-KR'); }
function rnd(a, b){ return a + Math.random() * (b - a); }
function pick(arr){ return arr[Math.floor(Math.random() * arr.length)]; }
function clamp(v, a, b){ return Math.max(a, Math.min(b, v)); }
function sleep(ms){ return new Promise(res => setTimeout(res, ms)); }
function wait(ms){ return sleep(ms / (B && B.speed ? B.speed : 1)); }
let uidN = 0;
function uid(){ return 'u' + (++uidN); }

function elemMult(a, b){
  if(!a || !b) return 1;
  if(STRONG[a] === b) return 1.5;
  if(STRONG[b] === a) return 0.7;
  return 1;
}
function elemTag(a, b){
  const m = elemMult(a, b);
  if(m > 1.1) return 'weak';
  if(m < .9) return 'resist';
  return 'neutral';
}

/* ═══════════════════════════════════════════════════════════════════
   AUDIO — Web Audio API 합성 BGM + 효과음
   ═══════════════════════════════════════════════════════════════════ */
const Audio2 = {
  ctx:null, master:null, bgmGain:null, sfxGain:null,
  bgmTimer:null, step:0, nextTime:0, running:false, started:false,
  muted:false,

  ensure(){
    if(this.ctx) return this.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if(!AC) return null;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.8;
    this.master.connect(this.ctx.destination);
    this.bgmGain = this.ctx.createGain();
    this.bgmGain.gain.value = 0.0;
    this.bgmGain.connect(this.master);
    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.5;
    this.sfxGain.connect(this.master);
    return this.ctx;
  },
  unlock(){
    const c = this.ensure(); if(!c) return;
    if(c.state === 'suspended') c.resume();
    if(!this.started){ this.started = true; this.startBgm(); }
  },
  setMuted(m){
    this.muted = m;
    if(this.ctx && this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, .1);
  },

  tone(freq, dur, opts){
    opts = opts || {};
    const c = this.ensure(); if(!c) return;
    const t0 = c.currentTime + (opts.delay || 0);
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = opts.type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if(opts.to) o.frequency.exponentialRampToValueAtTime(Math.max(20, opts.to), t0 + dur);
    const peak = (opts.gain == null ? .14 : opts.gain);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + (opts.attack || .006));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let node = o;
    if(opts.filter){
      const f = c.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = opts.filter;
      o.connect(f); node = f;
    }
    node.connect(g); g.connect(this.sfxGain);
    o.start(t0); o.stop(t0 + dur + .02);
  },
  noise(dur, opts){
    opts = opts || {};
    const c = this.ensure(); if(!c) return;
    const t0 = c.currentTime + (opts.delay || 0);
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for(let i = 0; i < len; i++){
      const env = Math.pow(1 - i / len, opts.decay || 1.6);
      d[i] = (Math.random() * 2 - 1) * env;
    }
    const src = c.createBufferSource(); src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = opts.type || 'bandpass';
    f.frequency.setValueAtTime(opts.freq || 1800, t0);
    if(opts.to) f.frequency.exponentialRampToValueAtTime(opts.to, t0 + dur);
    f.Q.value = opts.q || 1.1;
    const g = c.createGain();
    g.gain.setValueAtTime(opts.gain == null ? .3 : opts.gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(this.sfxGain);
    src.start(t0);
  },
  sfx(name){
    if(!this.ctx || this.muted) return;
    switch(name){
      case 'ui': this.tone(660, .06, { type:'triangle', gain:.05, to:880 }); break;
      case 'hover': this.tone(1200, .03, { type:'sine', gain:.02 }); break;
      case 'slash':
        this.noise(.22, { freq:5200, to:700, gain:.26, q:.9 });
        this.tone(320, .1, { type:'sawtooth', gain:.045, to:120 }); break;
      case 'bash':
        this.noise(.16, { freq:900, to:180, gain:.28, type:'lowpass', q:.7 });
        this.tone(90, .2, { type:'sine', gain:.12, to:50 }); break;
      case 'hit':
        this.noise(.13, { freq:1600, to:400, gain:.2, q:.8 });
        this.tone(140, .12, { type:'square', gain:.045, to:70 }); break;
      case 'crit':
        this.noise(.2, { freq:4200, to:900, gain:.28 });
        this.tone(880, .18, { type:'square', gain:.05, to:440 }); break;
      case 'fire':
        this.noise(.5, { freq:1400, to:200, gain:.28, decay:2.2 });
        this.tone(110, .35, { type:'sawtooth', gain:.06, to:55, filter:600 }); break;
      case 'ice':
        this.noise(.4, { freq:6000, to:2200, gain:.18, q:2 });
        this.tone(1560, .3, { type:'sine', gain:.045, to:2400 });
        this.tone(2300, .25, { type:'sine', gain:.025, delay:.05 }); break;
      case 'thunder':
        this.noise(.09, { freq:7000, gain:.32, type:'highpass' });
        this.noise(.55, { freq:600, to:120, gain:.2, type:'lowpass', delay:.05, decay:1.2 }); break;
      case 'holy':
        [523, 659, 784, 1046].forEach((f, i) => this.tone(f, .5, { type:'sine', gain:.045, delay:i * .05 })); break;
      case 'heal':
        [523, 784, 1046, 1318].forEach((f, i) => this.tone(f, .45, { type:'triangle', gain:.05, delay:i * .07 })); break;
      case 'steel':
        this.tone(220, .3, { type:'square', gain:.05, to:150 });
        this.noise(.3, { freq:2400, to:600, gain:.16, q:3 }); break;
      case 'rail':
        this.tone(1800, .28, { type:'sawtooth', gain:.06, to:220, filter:3200 });
        this.noise(.3, { freq:5000, to:500, gain:.22 }); break;
      case 'boss':
        this.tone(60, 1.2, { type:'sawtooth', gain:.12, to:35, filter:400 });
        this.noise(1.0, { freq:300, to:80, gain:.18, type:'lowpass', decay:1.1 }); break;
      case 'warn':
        this.tone(880, .12, { type:'square', gain:.05 });
        this.tone(880, .12, { type:'square', gain:.05, delay:.2 }); break;
      case 'summon':
        this.tone(180, 1.6, { type:'sawtooth', gain:.07, to:1400, filter:2400 });
        this.noise(1.2, { freq:400, to:6000, gain:.1, q:1.4 }); break;
      case 'reveal':
        this.tone(1046, .35, { type:'triangle', gain:.06 });
        this.tone(1568, .4, { type:'sine', gain:.045, delay:.04 }); break;
      case 'ssr':
        [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => this.tone(f, .8, { type:'triangle', gain:.08, delay:i * .08 }));
        this.noise(1.2, { freq:9000, gain:.07, type:'highpass', decay:1.4 }); break;
      case 'victory':
        [392, 523, 659, 784, 1046].forEach((f, i) => this.tone(f, 1.1, { type:'triangle', gain:.07, delay:i * .12 })); break;
      case 'defeat':
        [440, 392, 330, 262].forEach((f, i) => this.tone(f, 1.0, { type:'sawtooth', gain:.05, delay:i * .16, filter:900 })); break;
      case 'levelup':
        [659, 784, 1046, 1318].forEach((f, i) => this.tone(f, .35, { type:'triangle', gain:.06, delay:i * .06 })); break;
      case 'drop':
        this.tone(880, .2, { type:'triangle', gain:.05 });
        this.tone(1320, .3, { type:'sine', gain:.045, delay:.08 }); break;
      case 'click': this.tone(440, .05, { type:'square', gain:.035 }); break;
    }
  },

  startBgm(){
    const c = this.ensure(); if(!c || this.running) return;
    this.running = true;
    this.nextTime = c.currentTime + .1;
    this.step = 0;
    this.bgmGain.gain.setTargetAtTime(this.muted ? 0 : .3, c.currentTime, 1.2);
    const bpm = 86, spb = 60 / bpm / 4;
    const chords = [
      [220.00, 261.63, 329.63],
      [174.61, 220.00, 261.63],
      [196.00, 246.94, 293.66],
      [164.81, 196.00, 246.94]
    ];
    const bassRoots = [55, 43.65, 49, 41.2];
    const arp = [0, 2, 1, 2, 0, 2, 1, 0];
    const tick = () => {
      const c2 = this.ctx; if(!c2) return;
      while(this.nextTime < c2.currentTime + .25){
        const t = this.nextTime;
        const bar = Math.floor(this.step / 16) % 4;
        const s = this.step % 16;
        const chord = chords[bar];
        if(s === 0){
          chord.forEach((f, i) => {
            const o = c2.createOscillator(), g = c2.createGain(), fl = c2.createBiquadFilter();
            o.type = 'sawtooth';
            o.frequency.value = f * (i === 2 ? 1.003 : .999);
            fl.type = 'lowpass'; fl.frequency.value = 950; fl.Q.value = .6;
            g.gain.setValueAtTime(0.0001, t);
            g.gain.linearRampToValueAtTime(.026, t + .35);
            g.gain.linearRampToValueAtTime(0.0001, t + spb * 16 * 1.02);
            o.connect(fl); fl.connect(g); g.connect(this.bgmGain);
            o.start(t); o.stop(t + spb * 17);
          });
          const o = c2.createOscillator(), g = c2.createGain();
          o.type = 'triangle'; o.frequency.value = bassRoots[bar];
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(.055, t + .05);
          g.gain.exponentialRampToValueAtTime(.0001, t + spb * 7);
          o.connect(g); g.connect(this.bgmGain);
          o.start(t); o.stop(t + spb * 8);
        }
        if(s % 2 === 0){
          const note = chord[arp[(this.step / 2) % 8]] * 2;
          const o = c2.createOscillator(), g = c2.createGain();
          o.type = 'triangle'; o.frequency.value = note;
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(.02, t + .01);
          g.gain.exponentialRampToValueAtTime(.0001, t + spb * 2.2);
          o.connect(g); g.connect(this.bgmGain);
          o.start(t); o.stop(t + spb * 2.4);
        }
        if(s % 4 === 0){
          const o = c2.createOscillator(), g = c2.createGain();
          o.type = 'sine'; o.frequency.setValueAtTime(105, t);
          o.frequency.exponentialRampToValueAtTime(42, t + .13);
          g.gain.setValueAtTime(.1, t);
          g.gain.exponentialRampToValueAtTime(.0001, t + .18);
          o.connect(g); g.connect(this.bgmGain);
          o.start(t); o.stop(t + .2);
        }
        if(s % 4 === 2){
          const len = Math.floor(c2.sampleRate * .05);
          const buf = c2.createBuffer(1, len, c2.sampleRate);
          const dd = buf.getChannelData(0);
          for(let i = 0; i < len; i++) dd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
          const src = c2.createBufferSource(); src.buffer = buf;
          const f = c2.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 6000;
          const g = c2.createGain(); g.gain.value = .045;
          src.connect(f); f.connect(g); g.connect(this.bgmGain);
          src.start(t);
        }
        this.step++;
        this.nextTime += spb;
      }
      this.bgmTimer = setTimeout(tick, 90);
    };
    tick();
  },
  stopBgm(){
    this.running = false;
    clearTimeout(this.bgmTimer);
    if(this.bgmGain && this.ctx) this.bgmGain.gain.setTargetAtTime(0, this.ctx.currentTime, .3);
  }
};

/* ═══════════════════════════════════════════════════════════════════
   FX — 캔버스 파티클 / 전투 이펙트
   ═══════════════════════════════════════════════════════════════════ */
const FX = {
  canvas:null, ctx:null, parts:[], raf:null, dpr:1,

  init(canvas){
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.resize();
  },
  resize(){
    if(!this.canvas) return;
    const r = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.max(1, Math.floor(r.width * this.dpr));
    this.canvas.height = Math.max(1, Math.floor(r.height * this.dpr));
  },
  add(p){ p.t0 = performance.now(); this.parts.push(p); this.run(); },
  run(){
    if(this.raf) return;
    const loop = () => {
      const c = this.ctx; if(!c) return;
      c.clearRect(0, 0, this.canvas.width, this.canvas.height);
      const now = performance.now();
      this.parts = this.parts.filter(p => {
        const age = (now - p.t0) / p.life;
        if(age >= 1) return false;
        this.draw(p, age);
        return true;
      });
      if(this.parts.length) this.raf = requestAnimationFrame(loop);
      else { this.raf = null; c.clearRect(0, 0, this.canvas.width, this.canvas.height); }
    };
    this.raf = requestAnimationFrame(loop);
  },

  slash(x, y, color, angle){ this.add({ kind:'slash', x, y, color, angle:angle || rnd(-.6, .6), life:300 }); },
  burst(x, y, color, scale){
    this.add({ kind:'burst', x, y, color, life:540, size:scale || 1 });
    for(let i = 0; i < 14; i++){
      this.add({ kind:'spark', x, y, color, life:rnd(420, 780),
        vx:Math.cos(rnd(0, 6.28)) * rnd(.05, .22),
        vy:Math.sin(rnd(0, 6.28)) * rnd(.05, .22) - .04, size:rnd(.5, 1.4) });
    }
  },
  bolt(x1, y1, x2, y2, color){ this.add({ kind:'bolt', x1, y1, x2, y2, color, life:340, seed:Math.random() * 1000 }); },
  ring(x, y, color){ this.add({ kind:'ring', x, y, color, life:640 }); },
  shards(x, y, color){
    for(let i = 0; i < 10; i++){
      this.add({ kind:'shard', x, y, color, life:rnd(500, 900),
        vx:Math.cos(rnd(0, 6.28)) * rnd(.05, .2), vy:Math.sin(rnd(0, 6.28)) * rnd(.05, .2),
        rot:rnd(0, 6.28), vr:rnd(-.3, .3), size:rnd(.4, 1.1) });
    }
  },
  beam(x1, y1, x2, y2, color){ this.add({ kind:'beam', x1, y1, x2, y2, color, life:420 }); },
  aura(x, y, color){ this.add({ kind:'aura', x, y, color, life:700 }); },

  draw(p, age){
    const c = this.ctx, W = this.canvas.width, H = this.canvas.height;
    const ease = 1 - Math.pow(1 - age, 2);
    const a = 1 - age;
    c.save();
    switch(p.kind){
      case 'slash': {
        const cx = p.x * W, cy = p.y * H;
        const r = Math.min(W / COLS, H / ROWS) * .9;
        c.translate(cx, cy); c.rotate(p.angle);
        c.globalAlpha = a * .95;
        c.strokeStyle = p.color; c.lineWidth = r * .17 * (1 - age * .4);
        c.lineCap = 'round';
        c.shadowColor = p.color; c.shadowBlur = 26;
        c.beginPath(); c.arc(0, 0, r * .62, -0.9, 0.9); c.stroke();
        c.globalAlpha = a * .5; c.lineWidth = r * .05;
        c.beginPath(); c.arc(0, 0, r * .8, -0.6, 0.7); c.stroke();
        break;
      }
      case 'burst': {
        const cx = p.x * W, cy = p.y * H;
        const base = Math.min(W / COLS, H / ROWS) * p.size;
        const R = base * (0.4 + ease * 1.5);
        const rgb = hexToRgb(p.color);
        const g = c.createRadialGradient(cx, cy, 0, cx, cy, R);
        g.addColorStop(0, `rgba(255,255,255,${a * .95})`);
        g.addColorStop(.25, `rgba(${rgb},${a * .85})`);
        g.addColorStop(.7, `rgba(${rgb},${a * .28})`);
        g.addColorStop(1, `rgba(${rgb},0)`);
        c.fillStyle = g;
        c.beginPath(); c.arc(cx, cy, R, 0, 6.283); c.fill();
        c.globalAlpha = a * .8;
        c.strokeStyle = `rgba(255,255,255,${a * .5})`;
        c.lineWidth = 3 * (1 - age);
        c.beginPath(); c.arc(cx, cy, R * .92, 0, 6.283); c.stroke();
        break;
      }
      case 'spark': {
        const x = (p.x + p.vx * ease * 2.2) * W;
        const y = (p.y + p.vy * ease * 2.2 + ease * ease * .12) * H;
        c.globalAlpha = a; c.fillStyle = p.color;
        c.shadowColor = p.color; c.shadowBlur = 12;
        const s = Math.min(W / COLS, H / ROWS) * .06 * p.size;
        c.beginPath(); c.arc(x, y, s * (1 - age * .5), 0, 6.283); c.fill();
        break;
      }
      case 'bolt': {
        const x1 = p.x1 * W, y1 = p.y1 * H, x2 = p.x2 * W, y2 = p.y2 * H;
        const segs = 9;
        c.globalAlpha = a;
        c.strokeStyle = '#fff'; c.shadowColor = p.color; c.shadowBlur = 30;
        c.lineWidth = 3.4 * (1 - age * .5);
        c.beginPath(); c.moveTo(x1, y1);
        for(let i = 1; i < segs; i++){
          const t = i / segs;
          const nx = x1 + (x2 - x1) * t + Math.sin(p.seed + i * 2.3) * 14 * (1 - Math.abs(.5 - t) * 1.6);
          const ny = y1 + (y2 - y1) * t + Math.cos(p.seed + i * 1.7) * 14 * (1 - Math.abs(.5 - t) * 1.6);
          c.lineTo(nx, ny);
        }
        c.lineTo(x2, y2); c.stroke();
        c.strokeStyle = p.color; c.lineWidth = 7 * (1 - age); c.globalAlpha = a * .5; c.stroke();
        break;
      }
      case 'ring': {
        const cx = p.x * W, cy = p.y * H;
        const base = Math.min(W / COLS, H / ROWS);
        const R = base * (.3 + ease * 1.25);
        c.globalAlpha = a * .9;
        c.strokeStyle = p.color; c.lineWidth = 4 * (1 - age);
        c.shadowColor = p.color; c.shadowBlur = 22;
        c.beginPath(); c.arc(cx, cy, R, 0, 6.283); c.stroke();
        c.globalAlpha = a * .4;
        c.beginPath(); c.arc(cx, cy, R * .72, 0, 6.283); c.stroke();
        break;
      }
      case 'shard': {
        const x = (p.x + p.vx * ease * 2) * W;
        const y = (p.y + p.vy * ease * 2 + ease * ease * .1) * H;
        c.globalAlpha = a;
        c.translate(x, y); c.rotate(p.rot + p.vr * ease * 4);
        c.fillStyle = p.color; c.shadowColor = p.color; c.shadowBlur = 14;
        const s = Math.min(W / COLS, H / ROWS) * .09 * p.size;
        c.beginPath(); c.moveTo(0, -s); c.lineTo(s * .5, 0); c.lineTo(0, s); c.lineTo(-s * .5, 0); c.closePath(); c.fill();
        break;
      }
      case 'beam': {
        const x1 = p.x1 * W, y1 = p.y1 * H, x2 = p.x2 * W, y2 = p.y2 * H;
        c.globalAlpha = a;
        c.strokeStyle = p.color; c.shadowColor = p.color; c.shadowBlur = 28;
        c.lineWidth = 13 * (1 - age * .6); c.lineCap = 'round';
        c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
        c.strokeStyle = '#fff'; c.lineWidth = 4 * (1 - age); c.globalAlpha = a * .85;
        c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
        break;
      }
      case 'aura': {
        const cx = p.x * W, cy = p.y * H;
        const base = Math.min(W / COLS, H / ROWS);
        c.globalAlpha = a * .55;
        const rgb = hexToRgb(p.color);
        const g = c.createRadialGradient(cx, cy, base * .1, cx, cy, base * .75);
        g.addColorStop(0, `rgba(${rgb},.55)`);
        g.addColorStop(1, `rgba(${rgb},0)`);
        c.fillStyle = g;
        c.beginPath(); c.arc(cx, cy, base * .78, 0, 6.283); c.fill();
        break;
      }
    }
    c.restore();
  }
};
function hexToRgb(hex){
  if(hex.indexOf('rgb') === 0) return hex.replace(/rgba?\(|\)/g, '');
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(x => x + x).join('') : h, 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
}

/* ───── 앰비언트 배경 캔버스 ───── */
const Ambient = {
  canvas:null, ctx:null, dots:[], w:0, h:0,
  init(canvas){
    this.canvas = canvas; this.ctx = canvas.getContext('2d');
    this.resize(); this.seed(); this.loop();
    window.addEventListener('resize', () => { this.resize(); this.seed(); });
  },
  resize(){
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = window.innerWidth; this.h = window.innerHeight;
    this.canvas.width = this.w * dpr; this.canvas.height = this.h * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  },
  seed(){
    this.dots = [];
    const n = Math.floor((this.w * this.h) / 26000);
    for(let i = 0; i < n; i++){
      this.dots.push({
        x:Math.random() * this.w, y:Math.random() * this.h,
        r:Math.random() * 1.9 + .4, s:Math.random() * .22 + .04,
        a:Math.random() * .5 + .15, ph:Math.random() * 6.28,
        hue:Math.random() < .5 ? '150,190,255' : '180,140,255'
      });
    }
  },
  loop(){
    const c = this.ctx;
    c.clearRect(0, 0, this.w, this.h);
    const t = performance.now() / 1000;
    this.dots.forEach(d => {
      d.y -= d.s; d.x += Math.sin(t * .3 + d.ph) * .12;
      if(d.y < -4){ d.y = this.h + 4; d.x = Math.random() * this.w; }
      const al = d.a * (.55 + .45 * Math.sin(t * 1.1 + d.ph));
      c.fillStyle = `rgba(${d.hue},${al})`;
      c.beginPath(); c.arc(d.x, d.y, d.r, 0, 6.283); c.fill();
    });
    requestAnimationFrame(() => this.loop());
  }
};
/* ═══════════════════════════════════════════════════════════════════
   UI 기본 요소
   ═══════════════════════════════════════════════════════════════════ */
let currentTab = 'gates';
let selectedHunterId = null;
let selectedRelicId = null;

function showScreen(name){
  $$('.screen').forEach(s => s.classList.remove('is-active'));
  const sc = document.getElementById('screen-' + name);
  if(sc) sc.classList.add('is-active');
  document.body.dataset.screen = name;
}

function toast(msg, kind){
  const root = $('#toastRoot');
  const t = el('div', 'toast' + (kind ? ' ' + kind : ''), msg);
  root.appendChild(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 320); }, 2200);
}

let modalStack = [];
function openModal(opts){
  const root = $('#modalRoot');
  const m = el('div', 'modal' + (opts.cls ? ' ' + opts.cls : ''));
  m.innerHTML = `
    <div class="modal-head">
      <h3>${opts.title || ''}</h3>
      <button class="modal-close" data-close>✕</button>
    </div>
    <div class="modal-body">${opts.body || ''}</div>
    ${opts.foot ? `<div class="modal-foot">${opts.foot}</div>` : ''}
  `;
  root.innerHTML = '';
  root.appendChild(m);
  root.classList.add('show');
  const close = () => { root.classList.remove('show'); root.innerHTML = ''; };
  m.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => { Audio2.sfx('ui'); close(); }));
  if(opts.onMount) opts.onMount(m, close);
  return { root:m, close };
}
function closeModal(){
  const root = $('#modalRoot');
  root.classList.remove('show'); root.innerHTML = '';
}

function renderRes(){
  $('#resGem').textContent = fmt(S.gems);
  $('#resEther').textContent = fmt(S.ether);
  $('#resRelic').textContent = S.relics.length;
}

function soundLabel(){
  const on = !S.muted;
  $('#btnSound').textContent = on ? 'SND ON' : 'SND OFF';
  $('#btnSound').style.color = on ? '' : 'var(--danger)';
  $('#btnMute').textContent = on ? 'SND ON' : 'SND OFF';
  const st = $('#btnSoundTitle');
  if(st) st.textContent = on ? '사운드 켜짐' : '음소거됨';
}
function toggleSound(){
  S.muted = !S.muted;
  Audio2.setMuted(S.muted);
  Audio2.sfx('ui');
  soundLabel();
  saveGame();
}

function openHelp(){
  Audio2.sfx('ui');
  const chain = ['fire', 'ice', 'thunder', 'steel'];
  const elemRow = chain.map((e, i) => `
    <span class="help-el e-${e}"><i class="elem-glyph g-${e}">${ELEMS[e].glyph}</i>${ELEMS[e].name}</span>
    ${i < chain.length - 1 ? '<span class="help-arrow">▶</span>' : '<span class="help-arrow">↺</span>'}
  `).join('') + `<span class="help-el e-holy"><i class="elem-glyph g-holy">${ELEMS.holy.glyph}</i>성광</span><span class="help-note">중립</span>`;

  openModal({
    title:'플레이 가이드',
    cls:'wide',
    body:`
      <div class="help-grid">
        <section>
          <h4 class="help-h">전투 조작</h4>
          <ul class="help-list">
            <li><b>아군 클릭</b> — 선택. 파란 타일이 이동 가능 범위입니다.</li>
            <li><b>빈 타일 클릭</b> — 이동 (이동 후에도 공격 가능).</li>
            <li><b>적 클릭</b> — 기본 공격. <b>필살기</b> 버튼을 누르면 대상 지정 모드로 들어갑니다.</li>
            <li><b>마우스 오버</b> — 적 위에서 예상 피해·상성·반격·처치 여부를 미리 확인.</li>
            <li><b>숫자 1/2</b> 기본 공격·필살기 · <b>TAB</b> 다음 유닛 · <b>ESC</b> 취소 · <b>SPACE</b> 대기/턴 종료</li>
            <li><b>AUTO</b> 자동 전투, <b>1×/2×/3×</b> 배속.</li>
          </ul>
          <h4 class="help-h">속성 상성</h4>
          <div class="help-chain">${elemRow}</div>
          <div class="help-note" style="margin-top:6px">우세 1.5배 · 열세 0.7배. 성광은 상성 없음.</div>
        </section>
        <section>
          <h4 class="help-h">지형</h4>
          <ul class="help-list">
            <li><i class="lg lg-power"></i> <b>공명 타일</b> — 위에서 공격하면 피해 +25%</li>
            <li><i class="lg lg-heal"></i> <b>치유 타일</b> — 턴마다 최대 체력 8% 회복</li>
            <li><i class="lg lg-lava"></i> <b>용암</b> — 턴마다 최대 체력 6% 피해</li>
            <li><i class="lg lg-trap"></i> <b>함정</b> — 밟으면 최대 체력 10% 피해(1회)</li>
            <li><i class="lg lg-danger"></i> <b>위험 구역</b> — 보스 강타 예고, 다음 턴에 떨어집니다</li>
          </ul>
          <h4 class="help-h">성장</h4>
          <ul class="help-list">
            <li><b>에테르</b>로 레벨업·각성(3단계).</li>
            <li>같은 헌터 중복 획득 시 <b>돌파(★)</b> — 최대 5성, 레벨 상한 상승.</li>
            <li><b>유물</b>은 무기·코어 2슬롯. 분해하면 에테르가 됩니다.</li>
            <li>게이트 클리어 시 등급에 맞는 유물이 드랍됩니다.</li>
          </ul>
        </section>
      </div>`,
    foot:`<button class="btn btn-primary" data-close>확인</button>`
  });
}

/* ═══════════════════════════════════════════════════════════════════
   타이틀
   ═══════════════════════════════════════════════════════════════════ */
function initTitle(){
  const has = hasSave();
  $('#btnContinue').disabled = !has;
  $('#btnContinue').style.opacity = has ? '' : '.45';
  const info = $('#titleSaveInfo');
  if(has){
    let s = null;
    try{ s = JSON.parse(localStorage.getItem(SAVE_KEY)); }catch(e){}
    if(s){
      const owned = Object.keys(s.roster || {}).length;
      const cleared = Object.keys(s.cleared || {}).length;
      info.textContent = `헌터 ${owned}명 · 게이트 ${cleared}개 클리어 · 차원석 ${fmt(s.gems || 0)}`;
    }
  } else {
    info.textContent = '저장 데이터 없음 — 새로 시작하세요';
  }
  $('#btnContinue').onclick = () => {
    Audio2.unlock(); Audio2.sfx('ui');
    if(!loadGame()) S = defaultState();
    enterLobby();
  };
  $('#btnNewGame').onclick = () => {
    Audio2.unlock(); Audio2.sfx('ui');
    if(hasSave()){
      openModal({
        title:'새로 시작',
        cls:'narrow',
        body:`<p style="font-size:13px;line-height:1.8;color:#a9b6d2">기존 저장 데이터가 삭제됩니다.<br>수집한 헌터와 유물, 게이트 기록이 모두 사라집니다.</p>`,
        foot:`<button class="btn btn-ghost" data-close>취소</button><button class="btn btn-danger" id="mReset">모두 삭제하고 시작</button>`,
        onMount(m, close){
          m.querySelector('#mReset').onclick = () => {
            S = defaultState(); saveGame(); close(); enterLobby(true);
          };
        }
      });
    } else {
      S = defaultState(); saveGame(); enterLobby(true);
    }
  };
  const st = $('#btnSoundTitle');
  st.onclick = toggleSound;
  soundLabel();
}

/* ═══════════════════════════════════════════════════════════════════
   로비
   ═══════════════════════════════════════════════════════════════════ */
function enterLobby(fresh){
  showScreen('lobby');
  renderRes();
  soundLabel();
  switchTab('gates');
  if(fresh) toast('웰컴, 헌터. 첫 균열이 열렸다.', 'gold');
}

function switchTab(tab){
  currentTab = tab;
  $$('#tabs .tab').forEach(b => b.classList.toggle('is-active', b.dataset.tab === tab));
  renderLobby();
}

function renderLobby(){
  if(currentTab === 'gates') renderGatesTab();
  else if(currentTab === 'summon') renderSummonTab();
  else if(currentTab === 'roster') renderRosterTab();
  else if(currentTab === 'relics') renderRelicsTab();
}

function gateUnlocked(g){
  if(g.id === 'E') return true;
  const idx = GATES.findIndex(x => x.id === g.id);
  if(idx <= 0) return false;
  return !!S.cleared[GATES[idx - 1].id];
}

/* ---------- 게이트 탭 ---------- */
function renderGatesTab(){
  const body = $('#lobbyBody');
  const squad = S.squad.filter(id => S.roster[id]).slice(0, 4);
  const power = squadPower(squad);
  const clearedCount = Object.keys(S.cleared).length;

  const cards = GATES.map(g => {
    const unlocked = gateUnlocked(g);
    const done = !!S.cleared[g.id];
    const elem = ELEMS[ENEMIES[g.enemies[g.enemies.length - 1].type].elem];
    return `
      <button class="gate-card${unlocked ? '' : ' locked'}" data-gate="${g.id}">
        <div class="gc-art" style="background-image:url('${g.art}')"></div>
        <div class="gc-main">
          <div class="gc-top">
            <span class="rank-badge rank-${g.rank}">${g.rank}</span>
            <div style="flex:1;min-width:0">
              <div class="gc-name">${g.name}</div>
              <div style="font-size:10px;color:var(--dim);letter-spacing:.06em">${g.sub}</div>
            </div>
            ${done ? `<span class="gc-clear">CLEAR${S.ranks[g.id] ? ' <em class="gc-rank">' + S.ranks[g.id] + '</em>' : ''}</span>` : ''}
          </div>
          <div class="gc-desc">${g.desc}</div>
          <div class="gc-foot">
            <span class="gc-rec">권장 전투력 <b style="color:${power >= g.rec * 100 ? '#8dffce' : '#c2cde6'}">${fmt(g.rec * 100)}</b></span>
            <span style="flex:1"></span>
            <span class="gc-reward"><span><i style="background:linear-gradient(135deg,#8fe6ff,#2f7bd6)"></i>${g.gems}</span>
            <span><i style="background:linear-gradient(135deg,#c0a4ff,#5a35c9)"></i>${g.ether}</span></span>
          </div>
        </div>
      </button>`;
  }).join('');

  const abyssOpen = !!S.cleared['E'];
  const abyssCard = `
    <button class="gate-card abyss-card${abyssOpen ? '' : ' locked'}" data-gate="ABYSS">
      <div class="gc-art" style="background-image:url('assets/enemy_knight.jpg')"></div>
      <div class="gc-main">
        <div class="gc-top">
          <span class="rank-badge rank-ABYSS">∞</span>
          <div style="flex:1;min-width:0">
            <div class="gc-name">심연의 균열</div>
            <div style="font-size:10px;color:var(--dim);letter-spacing:.06em">무한 침식 · 반복 파밍</div>
          </div>
          ${S.abyssBest > 0 ? `<span class="gc-clear">WAVE ${S.abyssBest}</span>` : ''}
        </div>
        <div class="gc-desc">끝나지 않는 균열. 웨이브마다 적이 강해지고, 클리어할 때마다 유물과 차원석을 회수한다.</div>
        <div class="gc-foot">
          <span class="gc-rec">최고 기록 <b>WAVE ${S.abyssBest}</b></span>
          <span style="flex:1"></span>
          <span class="gc-reward"><span><i style="background:linear-gradient(135deg,#8fe6ff,#2f7bd6)"></i>무제한</span></span>
        </div>
      </div>
    </button>`;

  const slots = [0,1,2,3].map(i => {
    const id = squad[i];
    if(!id) return `<button class="slot empty" data-slot="${i}">+</button>`;
    const H = HD[id], st = statsOf(id), R = S.roster[id];
    return `
      <button class="slot" data-slot="${i}">
        <div class="slot-art" style="background-image:url('${H.img}')"></div>
        <span class="slot-lv">Lv.${R.lv}${R.star ? ' ★' + R.star : ''}</span>
        <div class="slot-info">
          <span class="slot-name"><span class="e-${H.elem}" style="font-size:9px">${ELEMS[H.elem].glyph}</span> ${H.name}</span>
          <span class="slot-sub"><span>${H.role}</span><b>${fmt(powerOf(id))}</b></span>
        </div>
      </button>`;
  }).join('');

  // 최근 유물
  const recent = S.relics.slice(-3).reverse();
  const relicHtml = recent.length ? recent.map(r => `
    <div style="display:flex;gap:9px;align-items:center;padding:7px 0;border-bottom:1px dashed rgba(255,255,255,.06)">
      <div class="rc-ico" style="width:30px;height:30px;flex:0 0 30px;border-radius:7px;display:grid;place-items:center;font-size:8px;font-weight:900;background:rgba(255,255,255,.06);border:1px solid ${r.rarity === 'SSR' ? 'rgba(255,190,110,.5)' : r.rarity === 'SR' ? 'rgba(180,130,255,.45)' : 'rgba(90,190,255,.4)'}">${r.slot === 'weapon' ? 'WPN' : 'CORE'}</div>
      <div style="flex:1;min-width:0">
        <div style="font-size:11.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${r.name}</div>
        <div style="font-size:10px;color:var(--dim)">${relicStatText(r)}</div>
      </div>
      <span style="font-size:9px;font-weight:900;color:${RELIC_SPEC[r.rarity].color}">${r.rarity}</span>
    </div>`).join('') : `<div style="font-size:11.5px;color:var(--dim);padding:6px 0">아직 회수한 유물이 없습니다.</div>`;

  body.innerHTML = `
    <div class="lobby-grid">
      <section>
        <div class="section-head">
          <h2 class="section-title">차원 게이트</h2>
          <span class="section-note">클리어 ${clearedCount}/${GATES.length} · S랭크 ${Object.values(S.ranks || {}).filter(r => r === 'S').length} · 심연 최고 WAVE ${S.abyssBest}</span>
        </div>
        <div class="gate-list">
          ${cards}
          ${abyssCard}
        </div>
      </section>
      <aside class="side-col">
        <div class="panel">
          <div class="panel-title"><span>출격 편성</span><span style="color:#8dffce;font-weight:800">전투력 ${fmt(power)}</span></div>
          <div class="squad-slots">${slots}</div>
          <button class="btn btn-block btn-sm" style="margin-top:12px" id="btnSquadHelp">편성 방법</button>
        </div>
        <div class="panel">
          <div class="panel-title"><span>최근 회수 유물</span><button class="linklike" id="goRelics">전체 보기</button></div>
          ${relicHtml}
        </div>
        <div class="panel" style="background:linear-gradient(160deg,rgba(40,32,12,.7),rgba(14,12,8,.9));border-color:rgba(240,200,120,.25)">
          <div class="panel-title" style="color:#f2c979"><span>작전 브리핑</span></div>
          <div style="font-size:11.5px;line-height:1.8;color:#b8c0d8">
            · 적 위에 마우스를 올리면 <b style="color:#ffb28a">예상 피해·상성</b>이 표시됩니다.<br>
            · <b style="color:#ffb28a">공명 타일</b>에 서면 공격력 +25%, <b style="color:#7dffcd">치유 타일</b>은 턴마다 체력을 회복합니다.<br>
            · 보스의 <b style="color:#ff9aa8">붉은 예고 구역</b>은 다음 턴 강타가 떨어집니다. 미리 빠져나오세요.
          </div>
        </div>
      </aside>
    </div>`;

  body.querySelectorAll('[data-gate]').forEach(b => {
    b.addEventListener('click', () => {
      Audio2.sfx('ui');
      const id = b.dataset.gate;
      if(id === 'ABYSS'){
        if(!abyssOpen) return toast('E급 게이트를 먼저 클리어하세요.', 'bad');
        openAbyssDetail();
      } else {
        const g = GATE_BY_ID[id];
        if(!gateUnlocked(g)) return toast('이전 게이트를 먼저 클리어하세요.', 'bad');
        openGateDetail(g);
      }
    });
  });
  body.querySelectorAll('[data-slot]').forEach(b => {
    b.addEventListener('click', () => openSquadPicker(+b.dataset.slot));
  });
  const sh = body.querySelector('#btnSquadHelp');
  if(sh) sh.onclick = () => toast('슬롯을 눌러 출격 헌터를 교체할 수 있습니다. 최대 4인.');
  const gr = body.querySelector('#goRelics');
  if(gr) gr.onclick = () => switchTab('relics');
}

/* ---------- 편성 ---------- */
function openSquadPicker(slotIdx){
  Audio2.sfx('ui');
  const owned = Object.keys(S.roster);
  const html = `
    <div class="pick-grid">
      ${owned.map(id => {
        const H = HD[id], R = S.roster[id];
        const inSquad = S.squad.includes(id);
        return `<button class="pick-card${inSquad ? ' on' : ''}" data-pick="${id}">
          <div class="pc-art" style="background-image:url('${H.img}')"></div>
          <div class="pc-shade"></div>
          ${inSquad ? '<span class="pc-in">출격</span>' : ''}
          <span class="pc-lv">Lv.${R.lv}${R.star ? ' ★' + R.star : ''}</span>
          <span class="pc-name"><span class="e-${H.elem}">${ELEMS[H.elem].glyph}</span> ${H.name}</span>
        </button>`;
      }).join('')}
    </div>`;
  openModal({
    title:'출격 헌터 선택',
    body: html,
    foot:`<button class="btn btn-ghost" data-close>닫기</button>`,
    onMount(m, close){
      m.querySelectorAll('[data-pick]').forEach(b => {
        b.addEventListener('click', () => {
          const id = b.dataset.pick;
          const existing = S.squad.indexOf(id);
          if(existing >= 0){
            // 이미 출격 중이면 해제
            S.squad.splice(existing, 1);
          } else {
            if(S.squad.length >= 4 && slotIdx >= S.squad.length){
              S.squad[3] = id;
            } else if(slotIdx < S.squad.length){
              S.squad[slotIdx] = id;
            } else {
              S.squad.push(id);
            }
          }
          S.squad = S.squad.filter(x => S.roster[x]).slice(0, 4);
          saveGame(); Audio2.sfx('click'); close(); renderLobby();
        });
      });
    }
  });
}

/* ---------- 게이트 상세 ---------- */
function openGateDetail(g){
  const squad = S.squad.filter(id => S.roster[id]);
  const power = squadPower(squad);
  const need = g.rec * 100;
  const ratio = power / Math.max(1, need);
  const enemyTypes = [...new Set(g.enemies.map(e => e.type))];
  const firstClear = !S.cleared[g.id];

  const bodyHtml = `
    <div class="gate-detail">
      <div>
        <div class="gd-art">
          <div class="gda" style="background-image:url('${g.art}')"></div>
          <div class="gds"></div>
          <div class="gdt">
            <div style="display:flex;align-items:center;gap:9px;margin-bottom:5px">
              <span class="rank-badge rank-${g.rank}">${g.rank}</span>
              <b style="font-size:17px">${g.name}</b>
            </div>
            <div style="font-size:11.5px;color:#b6c3dd;line-height:1.6">${g.desc}</div>
          </div>
        </div>
        <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap">
          ${enemyTypes.map(t => {
            const e = ENEMIES[t];
            return `<div class="gd-enemy"><div class="ge-art" style="background-image:url('${e.img}')"></div>${e.name}</div>`;
          }).join('')}
        </div>
      </div>
      <div class="gd-info">
        <div class="gd-row"><span>목표</span><b>모든 적 처치</b></div>
        <div class="gd-row"><span>적 수</span><b>${g.enemies.length}</b></div>
        <div class="gd-row"><span>권장 전투력</span><b>${fmt(need)}</b></div>
        <div class="gd-row"><span>내 전투력</span><b style="color:${ratio >= .9 ? '#8dffce' : '#ffb28a'}">${fmt(power)}</b></div>
        <div class="power-check ${ratio >= .9 ? 'ok' : 'low'}" style="margin-top:6px">
          <span>${ratio >= 1.5 ? '충분히 여유' : ratio >= .9 ? '적정' : '위험 — 성장 권장'}</span>
          <span>${ratio >= 1.5 ? '×' + ratio.toFixed(1) : Math.round(ratio * 100) + '%'}</span>
        </div>
        <div style="font-size:11px;color:var(--dim);margin-top:6px;line-height:1.7">
          보상 · 차원석 <b style="color:#8fe6ff">${g.gems}</b> / 에테르 <b style="color:#c0a4ff">${fmt(g.ether)}</b>
          ${firstClear ? '<br><b style="color:#f2c979">첫 클리어 보너스 2배 + 유물 확정</b>' : ''}
        </div>
      </div>
    </div>`;

  openModal({
    title:'작전 개시',
    cls:'wide',
    body: bodyHtml,
    foot:`<button class="btn btn-ghost" data-close>취소</button>
          <button class="btn btn-gold" id="mStart" ${squad.length ? '' : 'disabled'}>전투 시작 · ${squad.length}인 출격</button>`,
    onMount(m, close){
      m.querySelector('#mStart').onclick = () => { close(); startBattle(g.id); };
    }
  });
}

function openAbyssDetail(){
  openModal({
    title:'심연의 균열',
    cls:'narrow',
    body:`<div style="font-size:12.5px;line-height:1.9;color:#b3c0da">
      끝나지 않는 균열로 진입합니다. 웨이브마다 적이 강해지며, 클리어할 때마다 보상을 회수합니다.<br><br>
      · 최고 기록 <b style="color:#f2c979">WAVE ${S.abyssBest}</b><br>
      · 웨이브 사이 아군 체력 25% 회복<br>
      · 5웨이브마다 보스 등장<br>
      · 전멸하면 귀환하며 획득한 보상은 유지
    </div>`,
    foot:`<button class="btn btn-ghost" data-close>취소</button><button class="btn btn-primary" id="mAbyss">균열 진입</button>`,
    onMount(m, close){ m.querySelector('#mAbyss').onclick = () => { close(); startBattle('ABYSS'); }; }
  });
}

/* ═══════════════════════════════════════════════════════════════════
   소환
   ═══════════════════════════════════════════════════════════════════ */
function renderSummonTab(){
  const body = $('#lobbyBody');
  const pool = HUNTERS.map(h => {
    const owned = S.roster[h.id];
    return `<div class="pool-item">
      <div class="pi-art" style="background-image:url('${h.img}')"></div>
      <div style="flex:1;min-width:0">
        <div class="pi-name"><span class="e-${h.elem}">${ELEMS[h.elem].glyph}</span> ${h.name}</div>
        <div class="pi-sub">${h.rarity} · ${h.role}</div>
      </div>
      <div class="pi-own">${owned ? 'Lv.' + S.roster[h.id].lv : '미보유'}</div>
    </div>`;
  }).join('');

  body.innerHTML = `
    <div class="summon-wrap">
      <div class="summon-stage">
        <div class="summon-bg"></div>
        <div class="summon-rings"><i></i><i></i><i></i></div>
        <div class="summon-copy">
          <h2>차원 소환</h2>
          <p>균열에서 헌터의 신호를 포착한다. SSR 확정까지 <b style="color:#ffd98a">${20 - S.pity}회</b></p>
        </div>
        <div class="summon-btns">
          <button class="btn btn-ghost" id="btnPull1" ${S.gems < 160 ? 'disabled' : ''}><span>1회 소환</span><small>차원석 160</small></button>
          <button class="btn btn-primary shine" id="btnPull10" ${S.gems < 1500 ? 'disabled' : ''}><span>10연 소환</span><small>차원석 1,500 · SR 이상 보장</small></button>
        </div>
        <div class="pity-box">
          <div class="pity-label"><span>SSR 천장</span><span>${S.pity} / 20</span></div>
          <div class="pity-bar"><i style="width:${(S.pity / 20 * 100)}%"></i></div>
        </div>
      </div>
      <aside class="side-col">
        <div class="panel">
          <div class="panel-title"><span>등급 확률</span><span style="font-size:10px;color:var(--dim)">20회 천장</span></div>
          <div class="rate-list">
            <div class="rate-row"><span class="rank-badge rank-SSR">SSR</span><span>최상위 헌터</span><b>4%</b></div>
            <div class="rate-row"><span class="rank-badge rank-SR">SR</span><span>정예 헌터</span><b>26%</b></div>
            <div class="rate-row"><span class="rank-badge rank-R">R</span><span>신입 헌터</span><b>70%</b></div>
          </div>
          <div style="font-size:10.5px;color:var(--dim);line-height:1.7;margin-top:10px">
            중복 획득 시 <b style="color:#ffd98a">돌파(★)</b>가 상승하며 최대 5성까지 성장합니다.
          </div>
        </div>
        <div class="panel">
          <div class="panel-title"><span>소환 풀</span><span style="font-size:10px;color:var(--dim)">${Object.keys(S.roster).length}/${HUNTERS.length} 보유</span></div>
          <div class="pool-list">${pool}</div>
        </div>
      </aside>
    </div>`;

  const p1 = body.querySelector('#btnPull1');
  const p10 = body.querySelector('#btnPull10');
  if(p1) p1.onclick = () => doSummon(1);
  if(p10) p10.onclick = () => doSummon(10);
}

function rollRarity(forceMin){
  if(S.pity >= 19) return 'SSR';
  const r = Math.random();
  let rar = r < .04 ? 'SSR' : r < .30 ? 'SR' : 'R';
  if(forceMin && rar === 'R') rar = 'SR';
  return rar;
}

function doSummon(count){
  const cost = count === 10 ? 1500 : 160;
  if(S.gems < cost){ toast('차원석이 부족합니다.', 'bad'); Audio2.sfx('ui'); return; }
  S.gems -= cost;
  Audio2.unlock();
  Audio2.sfx('summon');

  const results = [];
  let hasSRPlus = false;
  for(let i = 0; i < count; i++){
    const forceMin = (count === 10 && i === count - 1 && !hasSRPlus);
    const rar = rollRarity(forceMin);
    S.pity++;
    if(rar === 'SSR') S.pity = 0;
    if(rar === 'SSR' || rar === 'SR') hasSRPlus = true;
    const pool = HUNTERS.filter(h => h.rarity === rar);
    const H = pick(pool);
    results.push({ id:H.id, rarity:rar });
  }
  // 중복 처리
  results.forEach(res => {
    res.isNew = !S.roster[res.id];
    if(res.isNew){
      S.roster[res.id] = { lv:1, star:0, awaken:0 };
      res.dup = false;
    } else {
      const R = S.roster[res.id];
      if(R.star < 5){ R.star++; res.dup = true; res.star = R.star; }
      else { S.ether += 150; res.dup = true; res.full = true; }
    }
  });
  S.pulls += count;
  saveGame();
  renderRes();
  showSummonResults(results);
}

function showSummonResults(results){
  const overlay = el('div', 'summon-overlay');
  const best = results.reduce((a, r) => RARITY_ORDER[r.rarity] > RARITY_ORDER[a] ? r.rarity : a, 'R');
  const counts = { SSR:0, SR:0, R:0 };
  results.forEach(r => counts[r.rarity]++);
  overlay.innerHTML = `
    <div class="sum-head">
      <div class="sum-title">차원 소환</div>
      <div class="sum-sub">${counts.SSR ? `<b style="color:#ffd98a">SSR ${counts.SSR}</b> · ` : ''}${counts.SR ? `SR ${counts.SR} · ` : ''}R ${counts.R}</div>
    </div>
    <div class="card-row" id="cardRow">
      ${results.map((r, i) => {
        const H = HD[r.id];
        return `<div class="sum-card rar-${r.rarity}" data-i="${i}" style="animation-delay:${i * 55}ms">
          <div class="inner">
            <div class="face back"></div>
            <div class="face front">
              <div class="fa" style="background-image:url('${H.img}')"></div>
              <div class="fs"></div>
              <span class="fr rank-${r.rarity}">${r.rarity}</span>
              ${r.isNew ? '<span class="new-tag">NEW</span>' : ''}
              <div class="fn"><b>${H.name}</b><span>${H.role} · ${ELEMS[H.elem].name}</span></div>
              ${r.dup ? `<div class="dup-tag">${r.full ? '돌파 MAX · 에테르 +150' : '돌파 ★' + r.star}</div>` : ''}
            </div>
          </div>
        </div>`;
      }).join('')}
    </div>
    <div class="sum-overlay-actions">
      <button class="btn btn-ghost" id="btnAllOpen">전체 공개</button>
      <button class="btn btn-gold" id="btnSumDone" style="display:none">확인</button>
    </div>
  `;
  document.body.appendChild(overlay);

  let opened = 0;
  const cards = () => Array.from(overlay.querySelectorAll('.sum-card'));
  const openCard = (card) => {
    if(card.classList.contains('open')) return;
    card.classList.add('open');
    opened++;
    const r = results[+card.dataset.i];
    if(r.rarity === 'SSR'){ Audio2.sfx('ssr'); FX.confetti && FX.confetti(); }
    else if(r.rarity === 'SR') Audio2.sfx('reveal');
    else Audio2.sfx('click');
    if(opened >= cards().length) overlay.querySelector('#btnSumDone').style.display = '';
  };
  cards().forEach(c => c.addEventListener('click', () => openCard(c)));

  overlay.querySelector('#btnAllOpen').onclick = () => {
    cards().forEach((c, i) => setTimeout(() => openCard(c), i * 90));
  };
  overlay.querySelector('#btnSumDone').onclick = () => {
    overlay.style.animation = 'fadeIn .25s ease reverse both';
    setTimeout(() => {
      overlay.remove();
      renderLobby();
    }, 220);
  };
  // 10연은 자동으로 첫 카드 살짝 열어줌
  setTimeout(() => { if(best === 'SSR') Audio2.sfx('summon'); }, 200);
}

//__PART3__
/* ═══════════════════════════════════════════════════════════════════
   헌터 탭 — 육성 / 장비
   ═══════════════════════════════════════════════════════════════════ */
function relicStatText(r, sep){
  sep = sep || ' · ';
  return Object.keys(r.stats).map(k => `${AFFIX[k].label} +${Math.round(r.stats[k] * 100)}%`).join(sep);
}
function relicScore(r){
  const w = { atk:1.35, hp:.55, def:.7, crit:1.6 };
  let s = 0;
  Object.keys(r.stats).forEach(k => s += r.stats[k] * (w[k] || 1));
  return s;
}

function renderRosterTab(){
  const owned = Object.keys(S.roster);
  if(!selectedHunterId || !S.roster[selectedHunterId]) selectedHunterId = owned[0];
  const body = $('#lobbyBody');
  const sorted = HUNTERS.filter(h => S.roster[h.id]).sort((a, b) => {
    return (RARITY_ORDER[b.rarity] - RARITY_ORDER[a.rarity]) || (powerOf(b.id) - powerOf(a.id));
  });

  const cards = sorted.map(h => {
    const R = S.roster[h.id];
    const sel = h.id === selectedHunterId ? ' is-selected' : '';
    return `
      <button class="hunter-card${h.rarity === 'SSR' ? ' ssr-glow' : ''}${sel}" data-hunter="${h.id}">
        <div class="hc-art" style="background-image:url('${h.img}')"></div>
        <div class="hc-shade"></div>
        <div class="hc-top">
          <span class="rank-badge rank-${h.rarity}" style="min-width:26px;height:22px;font-size:11px;border-radius:5px">${h.rarity}</span>
          <span class="elem-badge"><i class="elem-glyph g-${h.elem}">${ELEMS[h.elem].glyph}</i></span>
        </div>
        <div class="hc-name">${h.name}</div>
        <div class="hc-sub"><span>${h.role} · Lv.${R.lv}</span><span class="hc-stars">${R.star ? '★'.repeat(R.star) : ''}</span></div>
      </button>`;
  }).join('');

  body.innerHTML = `
    <div class="roster-layout">
      <section>
        <div class="section-head">
          <h2 class="section-title">헌터 관리</h2>
          <span class="section-note">보유 ${owned.length}/${HUNTERS.length} · 총 전투력 ${fmt(owned.reduce((a,id) => a + powerOf(id), 0))}</span>
        </div>
        <div class="hunter-grid">${cards}</div>
      </section>
      <aside class="side-col">
        <div class="panel" id="hunterDetail">${hunterDetailHtml(selectedHunterId)}</div>
      </aside>
    </div>`;

  body.querySelectorAll('[data-hunter]').forEach(b => {
    b.addEventListener('click', () => {
      Audio2.sfx('click');
      selectedHunterId = b.dataset.hunter;
      renderRosterTab();
    });
  });
  bindHunterDetail();
}

function hunterDetailHtml(id){
  const H = HD[id], R = S.roster[id], st = statsOf(id);
  const cap = maxLevel(R.star);
  const eq = { weapon:null, core:null };
  equippedRelics(id).forEach(r => { eq[r.slot] = r; });
  const awCost = awakenCost(R.lv);
  const awReady = R.lv >= (R.awaken + 1) * 15;

  const slotHtml = (slot, label) => {
    const r = eq[slot];
    if(r){
      return `<button class="equip-slot filled" data-eqslot="${slot}">
        <span class="es-ico" style="color:${RELIC_SPEC[r.rarity].color}">${slot === 'weapon' ? 'WPN' : 'CORE'}</span>
        <span class="es-main">
          <span class="es-name">${r.name} <em style="font-style:normal;font-size:9px;color:${RELIC_SPEC[r.rarity].color}">${r.rarity}</em></span>
          <span class="es-stat">${relicStatText(r)}</span>
        </span>
        <span style="font-size:10px;color:var(--dim)">교체</span>
      </button>`;
    }
    return `<button class="equip-slot" data-eqslot="${slot}">
      <span class="es-ico" style="color:var(--dim)">${slot === 'weapon' ? 'WPN' : 'CORE'}</span>
      <span class="es-main"><span class="es-name">${label}</span><span class="es-stat">비어 있음 — 클릭하여 장착</span></span>
      <span style="font-size:16px;color:var(--dim)">+</span>
    </button>`;
  };

  return `
    <div class="detail-art">
      <div class="da-img" style="background-image:url('${H.img}')"></div>
      <div class="da-shade"></div>
      <div class="da-top">
        <span class="rank-badge rank-${H.rarity}">${H.rarity}</span>
        <span class="elem-badge"><i class="elem-glyph g-${H.elem}">${ELEMS[H.elem].glyph}</i>${ELEMS[H.elem].name}</span>
      </div>
      <div class="da-info">
        <div class="da-name">${H.name} ${R.star ? `<span style="font-size:13px;color:#ffcf6a">${'★'.repeat(R.star)}</span>` : ''}</div>
        <div class="da-title">${H.title} · ${H.role}</div>
      </div>
    </div>

    <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">
      <span class="pill">Lv. ${R.lv} / ${cap}</span>
      <span class="pill" style="color:#d9c3ff">각성 ${R.awaken} / 3</span>
      <span style="margin-left:auto;font-size:12px;font-weight:800;color:#8dffce">전투력 ${fmt(powerOf(id))}</span>
    </div>
    <div class="bar" style="margin-bottom:12px"><i style="width:${Math.round(R.lv / cap * 100)}%;background:linear-gradient(90deg,#8a6bff,#d0b6ff)"></i></div>

    <div class="stat-grid">
      <div class="stat-cell"><span class="sc-label">체력<em>HP</em></span><span class="sc-val">${fmt(st.hp)}</span></div>
      <div class="stat-cell"><span class="sc-label">공격력<em>ATK</em></span><span class="sc-val">${fmt(st.atk)}${st.bonus.atk ? `<em>+${Math.round(st.bonus.atk * 100)}%</em>` : ''}</span></div>
      <div class="stat-cell"><span class="sc-label">방어력<em>DEF</em></span><span class="sc-val">${fmt(st.def)}${st.bonus.def ? `<em>+${Math.round(st.bonus.def * 100)}%</em>` : ''}</span></div>
      <div class="stat-cell"><span class="sc-label">치명타<em>CRIT</em></span><span class="sc-val">${Math.round(st.crit * 100)}%</span></div>
      <div class="stat-cell"><span class="sc-label">이동력<em>MOV</em></span><span class="sc-val">${st.mov}</span></div>
      <div class="stat-cell"><span class="sc-label">사거리<em>RNG</em></span><span class="sc-val">${st.rng}</span></div>
    </div>

    <div style="display:flex;gap:8px;margin:12px 0">
      <button class="btn btn-primary btn-sm" style="flex:1" data-lvup="1" ${S.ether < levelCost(R.lv) || R.lv >= cap ? 'disabled' : ''}>레벨업 <span style="font-size:10px;opacity:.75">${fmt(levelCost(R.lv))}</span></button>
      <button class="btn btn-ghost btn-sm" style="flex:1" data-lvup="5" ${R.lv >= cap ? 'disabled' : ''}>+5 레벨</button>
      <button class="btn btn-gold btn-sm" style="flex:1" data-awaken ${(!awReady || R.awaken >= 3 || S.ether < awCost) ? 'disabled' : ''}>각성 <span style="font-size:10px;opacity:.75">${fmt(awCost)}</span></button>
    </div>
    ${!awReady && R.awaken < 3 ? `<div style="font-size:10px;color:var(--dim);margin:-4px 0 10px">각성 조건 · Lv.${(R.awaken + 1) * 15} (현재 ${R.lv})</div>` : ''}

    <div class="panel-title" style="margin:14px 0 8px"><span>장비</span><button class="linklike" data-autoequip>최적 장착</button></div>
    <div class="equip-slots">
      ${slotHtml('weapon', '무기 슬롯')}
      ${slotHtml('core', '코어 슬롯')}
    </div>

    <div class="panel-title" style="margin:16px 0 8px"><span>전술 스킬</span><span style="font-size:9.5px;color:var(--dim)">고유 2종</span></div>
    <div class="skill-list">
      ${H.skills.map((sk, i) => `
        <div class="skill-row">
          <span class="sk-key">${i === 0 ? '기본' : '필살'}</span>
          <div style="flex:1">
            <div class="sk-name">${sk.name}<span class="sk-cd">${sk.cd ? '쿨타임 ' + sk.cd + '턴' : '제한 없음'} · 사거리 ${sk.rng}</span></div>
            <div class="sk-desc">${sk.desc}</div>
          </div>
        </div>`).join('')}
    </div>
  `;
}

function bindHunterDetail(){
  const root = $('#hunterDetail');
  if(!root) return;
  const id = selectedHunterId;
  root.querySelectorAll('[data-lvup]').forEach(b => {
    b.onclick = () => levelUp(id, +b.dataset.lvup);
  });
  const aw = root.querySelector('[data-awaken]');
  if(aw) aw.onclick = () => awaken(id);
  root.querySelectorAll('[data-eqslot]').forEach(b => {
    b.onclick = () => openRelicPicker(id, b.dataset.eqslot);
  });
  const best = root.querySelector('[data-autoequip]');
  if(best) best.onclick = () => autoEquip(id);
}

function autoEquip(id){
  ['weapon', 'core'].forEach(slot => {
    const cur = S.relics.find(r => r.equippedBy === id && r.slot === slot);
    const cand = S.relics.filter(r => r.slot === slot && (!r.equippedBy || r.equippedBy === id))
      .sort((a, b) => relicScore(b) - relicScore(a))[0];
    if(cand && cand !== cur){
      if(cur) cur.equippedBy = null;
      cand.equippedBy = id;
    }
  });
  saveGame(); Audio2.sfx('drop'); renderRosterTab(); toast('최적 유물을 장착했습니다.', 'gold');
}

function levelUp(id, times){
  const R = S.roster[id]; const H = HD[id];
  const cap = maxLevel(R.star);
  let done = 0, spent = 0;
  for(let i = 0; i < times; i++){
    if(R.lv >= cap) break;
    const c = levelCost(R.lv);
    if(S.ether < c) break;
    S.ether -= c; spent += c; R.lv++; done++;
  }
  if(!done){ Audio2.sfx('ui'); toast(S.ether < levelCost(R.lv) ? '에테르가 부족합니다.' : '레벨 상한입니다. 돌파가 필요합니다.', 'bad'); return; }
  Audio2.sfx('levelup');
  saveGame(); renderRes(); renderRosterTab();
  toast(`${H.name} Lv.${R.lv} — 에테르 ${fmt(spent)} 소모`, 'gold');
}

function awaken(id){
  const R = S.roster[id]; const H = HD[id];
  const cost = awakenCost(R.lv);
  if(R.awaken >= 3) return toast('최대 각성 상태입니다.', 'bad');
  if(R.lv < (R.awaken + 1) * 15) return toast(`Lv.${(R.awaken + 1) * 15} 이상 필요합니다.`, 'bad');
  if(S.ether < cost) return toast('에테르가 부족합니다.', 'bad');
  S.ether -= cost; R.awaken++;
  Audio2.sfx('levelup');
  saveGame(); renderRes(); renderRosterTab();
  toast(`${H.name} 각성 ${R.awaken}단계 달성 — 능력치 +6%`, 'gold');
}

/* ---------- 유물 장착 피커 ---------- */
function openRelicPicker(hunterId, slot){
  Audio2.sfx('ui');
  const H = HD[hunterId];
  const current = S.relics.find(r => r.equippedBy === hunterId && r.slot === slot);
  const list = S.relics.filter(r => r.slot === slot).sort((a, b) => relicScore(b) - relicScore(a));
  const body = `
    <div style="display:flex;align-items:center;gap:10px;margin-bottom:14px">
      <div style="width:40px;height:40px;border-radius:9px;background:url(${H.img}) center 15%/cover;border:1px solid var(--line)"></div>
      <div><b style="font-size:13px">${H.name}</b><div style="font-size:11px;color:var(--dim)">${slot === 'weapon' ? '무기' : '코어'} 슬롯</div></div>
    </div>
    <div class="pick-grid" style="grid-template-columns:1fr 1fr">
      ${list.length ? list.map(r => {
        const owner = r.equippedBy ? HD[r.equippedBy].name : '';
        return `<button class="relic-card rar-${r.rarity}" data-pickrelic="${r.uid}" style="width:100%">
          <div class="rc-ico" style="background:linear-gradient(135deg,rgba(255,255,255,.06),rgba(0,0,0,.3));color:${RELIC_SPEC[r.rarity].color}">${r.rarity}</div>
          <div class="rc-main">
            <div class="rc-name">${r.name}</div>
            <div class="rc-stats">${relicStatText(r)}</div>
            <div class="rc-eq">${r.equippedBy === hunterId ? '장착 중' : owner ? owner + ' 장착 중' : '미장착'}</div>
          </div>
        </button>`;
      }).join('') : `<div style="font-size:12px;color:var(--dim);padding:10px">보유한 ${slot === 'weapon' ? '무기' : '코어'} 유물이 없습니다. 게이트를 클리어해 획득하세요.</div>`}
    </div>`;
  openModal({
    title:'유물 장착',
    cls:'wide',
    body,
    foot:`${current ? `<button class="btn btn-ghost" id="mUnequip">해제</button>` : ''}
          <button class="btn btn-ghost" data-close>닫기</button>`,
    onMount(m, close){
      const un = m.querySelector('#mUnequip');
      if(un) un.onclick = () => {
        current.equippedBy = null; saveGame(); Audio2.sfx('click'); close(); renderRosterTab(); toast('유물을 해제했습니다.');
      };
      m.querySelectorAll('[data-pickrelic]').forEach(b => {
        b.onclick = () => {
          const r = relicById(b.dataset.pickrelic);
          if(!r) return;
          if(r.equippedBy && r.equippedBy !== hunterId) r.equippedBy = null;
          if(current) current.equippedBy = null;
          r.equippedBy = hunterId;
          saveGame(); Audio2.sfx('drop'); close(); renderRosterTab();
          toast(`${r.name} 장착 완료`, 'gold');
        };
      });
    }
  });
}

/* ═══════════════════════════════════════════════════════════════════
   유물 탭
   ═══════════════════════════════════════════════════════════════════ */
function renderRelicsTab(){
  const body = $('#lobbyBody');
  const byRar = { SSR:[], SR:[], R:[] };
  S.relics.forEach(r => (byRar[r.rarity] || byRar.R).push(r));
  const sorted = [...S.relics].sort((a, b) => (RARITY_ORDER[b.rarity] - RARITY_ORDER[a.rarity]) || (relicScore(b) - relicScore(a)));

  const cards = sorted.length ? sorted.map(r => {
    const owner = r.equippedBy ? HD[r.equippedBy].name : '';
    return `<button class="relic-card rar-${r.rarity}" data-relic="${r.uid}">
      <div class="rc-ico">${r.slot === 'weapon' ? 'WPN' : 'CORE'}</div>
      <div class="rc-main">
        <div class="rc-name">${r.name}<span class="rc-slot">${r.rarity}</span></div>
        <div class="rc-stats">${relicStatText(r)}</div>
        <div class="rc-eq">${owner ? owner + ' 장착 중' : '미장착'}</div>
      </div>
    </button>`;
  }).join('') : `<div style="padding:40px;text-align:center;color:var(--dim);font-size:12.5px">
      아직 유물이 없습니다.<br>게이트를 클리어하면 등급에 맞는 유물이 드랍됩니다.
    </div>`;

  body.innerHTML = `
    <div class="relic-layout">
      <section>
        <div class="section-head">
          <h2 class="section-title">유물 보관함</h2>
          <span class="section-note">SSR ${byRar.SSR.length} · SR ${byRar.SR.length} · R ${byRar.R.length}</span>
        </div>
        <div class="relic-grid">${cards}</div>
      </section>
      <aside class="side-col">
        <div class="panel">
          <div class="panel-title"><span>유물 안내</span></div>
          <div style="font-size:11.5px;line-height:1.85;color:#b0bdd8">
            · 유물은 <b>무기</b>와 <b>코어</b> 두 슬롯에 장착할 수 있습니다.<br>
            · 장착한 헌터의 능력치가 즉시 상승합니다.<br>
            · 불필요한 유물은 <b style="color:#c0a4ff">분해</b>해 에테르로 바꿀 수 있습니다.<br>
            · 높은 등급 게이트일수록 SSR 유물이 나옵니다.
          </div>
        </div>
        <div class="panel">
          <div class="panel-title"><span>분해 보상</span></div>
          <div class="mini-stat"><span>R 유물</span><b>에테르 +120</b></div>
          <div class="mini-stat"><span>SR 유물</span><b>에테르 +340</b></div>
          <div class="mini-stat"><span>SSR 유물</span><b>에테르 +900</b></div>
        </div>
      </aside>
    </div>`;

  body.querySelectorAll('[data-relic]').forEach(b => {
    b.addEventListener('click', () => { Audio2.sfx('ui'); openRelicDetail(b.dataset.relic); });
  });
}

function openRelicDetail(uidStr){
  const r = relicById(uidStr); if(!r) return;
  const owner = r.equippedBy ? HD[r.equippedBy].name : null;
  const dismantle = { R:120, SR:340, SSR:900 }[r.rarity];
  openModal({
    title:'유물 정보',
    cls:'narrow',
    body:`
      <div style="display:flex;gap:12px;align-items:center;margin-bottom:14px">
        <div class="rc-ico" style="width:52px;height:52px;flex:0 0 52px;border-radius:12px;display:grid;place-items:center;font-size:11px;font-weight:900;color:${RELIC_SPEC[r.rarity].color};background:linear-gradient(135deg,rgba(255,255,255,.08),rgba(0,0,0,.4));border:1px solid ${RELIC_SPEC[r.rarity].color}55">${r.slot === 'weapon' ? 'WPN' : 'CORE'}</div>
        <div>
          <div style="font-size:15px;font-weight:900">${r.name}</div>
          <div style="font-size:11px;color:${RELIC_SPEC[r.rarity].color};font-weight:800;letter-spacing:.1em">${r.rarity} · ${r.slot === 'weapon' ? '무기' : '코어'}</div>
        </div>
      </div>
      <div class="panel" style="padding:12px;margin-bottom:12px">
        ${Object.keys(r.stats).map(k => `<div class="mini-stat"><span>${AFFIX[k].label}</span><b style="color:#8dffce">+${Math.round(r.stats[k] * 100)}%</b></div>`).join('')}
      </div>
      <div style="font-size:11.5px;color:var(--dim)">${owner ? `${owner} 장착 중` : '장착되지 않음'}</div>
    `,
    foot:`
      ${owner ? `<button class="btn btn-ghost" id="mUnEq">장착 해제</button>` : `<button class="btn btn-primary" id="mEq">장착하기</button>`}
      <button class="btn btn-danger" id="mDis">분해 (+${dismantle} 에테르)</button>
      <button class="btn btn-ghost" data-close>닫기</button>`,
    onMount(m, close){
      const eq = m.querySelector('#mEq');
      if(eq) eq.onclick = () => {
        close();
        openRelicTargetPicker(r);
      };
      const uq = m.querySelector('#mUnEq');
      if(uq) uq.onclick = () => {
        r.equippedBy = null; saveGame(); close(); renderRelicsTab(); toast('장착 해제');
      };
      const dis = m.querySelector('#mDis');
      if(dis) dis.onclick = () => {
        close();
        openModal({
          title:'유물 분해', cls:'narrow',
          body:`<p style="font-size:12.5px;line-height:1.8;color:#b3c0da"><b>${r.name}</b>을 분해합니다.<br>되돌릴 수 없으며 에테르 <b style="color:#c0a4ff">${dismantle}</b>를 획득합니다.</p>`,
          foot:`<button class="btn btn-ghost" data-close>취소</button><button class="btn btn-danger" id="mDisOk">분해</button>`,
          onMount(mm, cl){
            mm.querySelector('#mDisOk').onclick = () => {
              S.relics = S.relics.filter(x => x.uid !== r.uid);
              S.ether += dismantle;
              saveGame(); Audio2.sfx('drop'); cl(); renderRes(); renderRelicsTab();
              toast(`유물 분해 — 에테르 +${dismantle}`, 'gold');
            };
          }
        });
      };
    }
  });
}

function openRelicTargetPicker(r){
  const owned = Object.keys(S.roster);
  openModal({
    title:`${r.name} 장착`,
    body:`<div class="pick-grid">
      ${owned.map(id => {
        const H = HD[id];
        return `<button class="pick-card" data-target="${id}">
          <div class="pc-art" style="background-image:url('${H.img}')"></div>
          <div class="pc-shade"></div>
          <span class="pc-lv">Lv.${S.roster[id].lv}</span>
          <span class="pc-name">${H.name}</span>
        </button>`;
      }).join('')}
    </div>`,
    foot:`<button class="btn btn-ghost" data-close>닫기</button>`,
    onMount(m, close){
      m.querySelectorAll('[data-target]').forEach(b => {
        b.onclick = () => {
          const id = b.dataset.target;
          const cur = S.relics.find(x => x.equippedBy === id && x.slot === r.slot);
          if(cur) cur.equippedBy = null;
          r.equippedBy = id;
          saveGame(); Audio2.sfx('drop'); close(); renderRelicsTab();
          toast(`${HD[id].name}에게 장착했습니다.`, 'gold');
        };
      });
    }
  });
}
/* ═══════════════════════════════════════════════════════════════════
   전투 엔진
   ═══════════════════════════════════════════════════════════════════ */
let B = null;
const unitEls = new Map();

function key(r, c){ return r + ',' + c; }
function tileAt(r, c){
  if(!B || r < 0 || c < 0 || r >= ROWS || c >= COLS) return null;
  return B.tiles[r * COLS + c];
}
function unitAt(r, c){
  if(!B) return null;
  return B.units.find(u => !u.dead && u.r === r && u.c === c) || null;
}
function aliveAllies(){ return B.units.filter(u => u.side === 'ally' && !u.dead); }
function aliveEnemies(){ return B.units.filter(u => u.side === 'enemy' && !u.dead); }
function unitByUid(uidStr){ return B.units.find(u => u.uid === uidStr) || null; }
function atkBuff(u){ return (u.buffs || []).filter(b => b.type === 'atk').reduce((a, b) => a + b.v, 0); }
function defBuff(u){ return (u.buffs || []).filter(b => b.type === 'def').reduce((a, b) => a + b.v, 0); }
function slowOf(u){ return (u.buffs || []).filter(b => b.type === 'slow').reduce((a, b) => a + b.v, 0); }
function movOf(u){ return Math.max(1, u.mov - slowOf(u)); }
function hasBuff(u, t){ return (u.buffs || []).some(b => b.type === t); }

function buildTiles(gate, wave){
  const tiles = [];
  for(let r = 0; r < ROWS; r++){
    for(let c = 0; c < COLS; c++){
      tiles.push({ r, c, type:'normal' });
    }
  }
  if(gate && gate.tiles){
    (gate.tiles.obstacles || []).forEach(([r, c]) => { const t = tileAtRaw(tiles, r, c); if(t) t.type = 'obstacle'; });
    (gate.tiles.power || []).forEach(([r, c]) => { const t = tileAtRaw(tiles, r, c); if(t && t.type === 'normal') t.type = 'power'; });
    (gate.tiles.heal || []).forEach(([r, c]) => { const t = tileAtRaw(tiles, r, c); if(t && t.type === 'normal') t.type = 'heal'; });
    (gate.tiles.lava || []).forEach(([r, c]) => { const t = tileAtRaw(tiles, r, c); if(t && t.type === 'normal') t.type = 'lava'; });
    (gate.tiles.traps || []).forEach(([r, c]) => { const t = tileAtRaw(tiles, r, c); if(t && t.type === 'normal') t.type = 'trap'; });
  }
  return tiles;
}
function tileAtRaw(tiles, r, c){
  if(r < 0 || c < 0 || r >= ROWS || c >= COLS) return null;
  return tiles[r * COLS + c];
}

/* ═════════════ 전투 시작 ═════════════ */
function skillCallout(u, text, color){
  const layer = $('#popupLayer');
  if(!layer) return;
  const d = el('div', 'skill-call', text);
  d.style.left = ((u.c + .5) / COLS * 100) + '%';
  d.style.top = ((u.r + .05) / ROWS * 100) + '%';
  if(color) d.style.color = color;
  layer.appendChild(d);
  setTimeout(() => d.remove(), 1000);
}

function battleIntro(){
  if(!B) return;
  const art = B.mode === 'abyss' ? 'assets/enemy_knight.jpg' : B.gate.art;
  const rank = B.mode === 'abyss' ? '∞' : B.gate.rank;
  const name = B.mode === 'abyss' ? '심연의 균열' : B.gate.name;
  const sub = B.mode === 'abyss' ? `WAVE ${B.wave}` : `${B.gate.sub} · 적 ${B.units.filter(u => u.side === 'enemy').length}체`;
  const d = el('div', 'battle-intro');
  d.innerHTML = `
    <div class="bi-art" style="background-image:url('${art}')"></div>
    <div class="bi-shade"></div>
    <div class="bi-inner">
      <div class="bi-rank">${rank}${B.mode === 'abyss' ? '' : '급'} 게이트</div>
      <div class="bi-name">${name}</div>
      <div class="bi-sub">${sub}</div>
    </div>`;
  document.body.appendChild(d);
  setTimeout(() => { if(d.parentNode) d.classList.add('out'); }, 950);
  setTimeout(() => { if(d.parentNode) d.remove(); }, 1500);
}

function startBattle(gateId){
  const isAbyss = gateId === 'ABYSS';
  const gate = isAbyss ? null : GATE_BY_ID[gateId];
  const squad = S.squad.filter(id => S.roster[id]).slice(0, 4);
  if(!squad.length){ toast('출격 헌터를 편성하세요.', 'bad'); return; }

  B = {
    mode: isAbyss ? 'abyss' : 'gate',
    gateId, gate,
    objective: (gate && gate.objective) || 'all',
    wave: 1,
    turn: 1,
    phase: 'ally',
    speed: 1,
    auto: false,
    busy: true,
    over: false,
    units: [],
    tiles: buildTiles(gate, 1),
    sel: null,
    aim: null,
    hover: null,
    log: [],
    telegraph: null,
    bossCharge: null,
    kills: 0,
    rewards: { gems:0, ether:0 },
    abyssTotal: { gems:0, ether:0, relics:[] }
  };

  closeModal();
  showScreen('battle');
  $('#battleLog').innerHTML = '';
  buildBoard();
  spawnWave();
  bindBattleUI();
  renderAll();
  setTimeout(fitBoard, 30);
  Audio2.unlock();
  logBattle(`${isAbyss ? '심연의 균열' : gate.rank + '급 게이트'} — 작전 개시`, 'turn');
  battleIntro();
  if(!isAbyss && gate.objective === 'boss'){
    setTimeout(() => { if(B) logBattle('차원 군주 아비수스 — 차원 붕괴 경고에 주의', 'boss'); }, 1500);
  }
  setTimeout(() => { if(B) bannerToast('아군 턴'); }, 820);
  B.busy = false;
  updateHud();
  renderActionBar();
  if(B.auto) setTimeout(autoPlayerTurn, 500);
}

function buildBoard(){
  const layer = $('#tileLayer');
  layer.innerHTML = '';
  B.tileEls = [];
  for(let r = 0; r < ROWS; r++){
    for(let c = 0; c < COLS; c++){
      const t = B.tiles[r * COLS + c];
      const d = el('div', 'tile' + (t.type !== 'normal' ? ' ' + t.type : '') + ((r + c) % 2 ? ' alt' : ''));
      d.style.left = (c * 100 / COLS) + '%';
      d.style.top = (r * 100 / ROWS) + '%';
      d.style.width = (100 / COLS) + '%';
      d.style.height = (100 / ROWS) + '%';
      d.dataset.r = r; d.dataset.c = c;
      if(t.type === 'obstacle') d.appendChild(el('div', 'obstacle-body'));
      if(t.type === 'power') d.appendChild(el('div', 'power-rune'));
      if(t.type === 'heal') d.appendChild(el('div', 'heal-cross'));
      if(t.type === 'lava') d.appendChild(el('div', 'lava-crack'));
      if(t.type === 'trap') d.appendChild(el('div', 'trap-rune'));
      layer.appendChild(d);
      B.tileEls.push(d);
    }
  }
  $('#rangeLayer').innerHTML = '';
  $('#unitLayer').innerHTML = '';
  unitEls.clear();
  FX.init($('#fxCanvas'));
  fitBoard();
}

function fitBoard(){
  if(!B) return;
  const shell = $('#boardShell');
  if(!shell) return;
  const availW = shell.clientWidth - 4;
  const availH = shell.clientHeight - 40;
  let w = Math.min(availW, availH * COLS / ROWS);
  w = Math.max(360, Math.floor(w));
  const h = Math.floor(w * ROWS / COLS);
  const board = $('#board');
  board.style.width = w + 'px';
  board.style.height = h + 'px';
  FX.resize();
}

function spawnWave(){
  const g = B.gate;
  let enemies = [];
  let scale = 1;
  if(B.mode === 'gate'){
    scale = g.scale;
    enemies = g.enemies.map(e => ({ type:e.type, r:e.r, c:e.c }));
  } else {
    const w = B.wave;
    scale = 0.95 + w * 0.13;
    const pool = ['goblin','ifrit','wraith','golem','wyvern','knight'];
    const count = Math.min(8, 3 + Math.floor(w / 2));
    const spots = [];
    for(let r = 0; r < ROWS; r++) for(let c = 5; c < COLS; c++) spots.push([r, c]);
    shuffle(spots);
    for(let i = 0; i < count; i++){
      const [r, c] = spots[i % spots.length];
      enemies.push({ type:pick(pool), r, c });
    }
    if(w % 5 === 0){
      const free = spots.find(([r, c]) => !enemies.some(e => e.r === r && e.c === c) && tileAtRaw(B.tiles, r, c).type !== 'obstacle');
      if(free) enemies.push({ type:'lord', r:free[0], c:free[1] });
    }
  }

  // 아군 배치
  const squad = S.squad.filter(id => S.roster[id]).slice(0, 4);
  const allySpots = [[2, 0], [3, 0], [1, 0], [4, 0]];
  B.units = B.units.filter(u => u.side === 'ally' && B.mode === 'abyss');
  squad.forEach((id, i) => {
    let [r, c] = allySpots[i] || [i, 0];
    let tries = 0;
    while(tileAtRaw(B.tiles, r, c).type === 'obstacle' && tries < 8){
      r = (r + 1) % ROWS; tries++;
    }
    const u = makeAllyUnit(id, r, c);
    const existing = B.units.find(x => x.side === 'ally' && x.id === id);
    if(existing){
      existing.r = r; existing.c = c;
    } else {
      B.units.push(u);
    }
  });
  // 적 배치
  enemies.forEach((e, i) => {
    const u = makeEnemyUnit(e.type, e.r, e.c, scale, i);
    B.units.push(u);
  });
}

function shuffle(a){ for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

function makeAllyUnit(id, r, c){
  const H = HD[id], st = statsOf(id);
  return {
    uid:uid(), side:'ally', id, name:H.name, title:H.title, img:H.img, elem:H.elem,
    lv:S.roster[id].lv, star:S.roster[id].star,
    maxHp:st.hp, hp:st.hp, atk:st.atk, def:st.def, mov:st.mov, rng:st.rng, crit:st.crit,
    skills:H.skills.map(s => Object.assign({}, s, { cdLeft:0 })),
    r, c, acted:false, moved:false, buffs:[], shield:0, dead:false
  };
}
function makeEnemyUnit(type, r, c, scale, idx){
  const E = ENEMIES[type];
  const hp = Math.round(E.hp * scale);
  return {
    uid:uid(), side:'enemy', id:type + '_' + idx, name:E.name, title:E.title, img:E.img, elem:E.elem,
    lv:Math.max(1, Math.round(scale * 12)), maxHp:hp, hp,
    atk:Math.round(E.atk * scale), def:Math.round(E.def * scale),
    mov:E.mov, rng:E.rng, crit:E.crit, boss:!!E.boss, telegraph:E.telegraph,
    skills:E.skills.map(s => Object.assign({}, s, { cdLeft:0 })),
    r, c, acted:false, moved:false, buffs:[], shield:0, dead:false
  };
}

/* ═════════════ 렌더 ═════════════ */
function renderAll(){
  renderUnits();
  renderRanges();
  renderSide();
  renderActionBar();
  updateHud();
}

function renderUnits(){
  const layer = $('#unitLayer');
  const tW = 100 / COLS, tH = 100 / ROWS;
  const tokenW = tW * .74, tokenH = tH * .74;
  const seen = new Set();
  B.units.forEach(u => {
    if(u.dead) return;
    seen.add(u.uid);
    let d = unitEls.get(u.uid);
    if(!d){
      d = el('div', 'unit ' + u.side);
      d.dataset.uid = u.uid;
      d.innerHTML = `
        <div class="u-inner">
          <div class="u-art" style="background-image:url('${u.img}')"></div>
          <div class="u-ring"></div>
          <div class="u-hp"><i></i></div>
          <span class="u-lv">${u.lv}</span>
          <span class="u-elem g-${u.elem}">${ELEMS[u.elem].glyph}</span>
          ${u.boss ? '<span class="u-boss">BOSS</span>' : ''}
          <div class="u-buff"></div>
        </div>`;
      d.addEventListener('click', ev => { ev.stopPropagation(); onUnitClick(u.uid); });
      d.addEventListener('mouseenter', ev => { B.hoverUnit = u.uid; showTooltip(ev, u); });
      d.addEventListener('mouseleave', () => hideTooltip());
      layer.appendChild(d);
      unitEls.set(u.uid, d);
    }
    d.style.width = tokenW + '%';
    d.style.height = tokenH * .92 + '%';
    d.style.left = (u.c * tW + (tW - tokenW) / 2) + '%';
    d.style.top = (u.r * tH + (tH - tokenH * .92) * .45) + '%';
    d.classList.toggle('acted', u.side === 'ally' && u.acted);
    d.classList.toggle('selected', B.sel === u.uid);
    d.querySelector('.u-hp i').style.width = Math.max(0, (u.hp / u.maxHp) * 100) + '%';
    d.querySelector('.u-hp i').style.background = u.side === 'enemy'
      ? 'linear-gradient(90deg,#ff5a52,#ffa06a)'
      : (u.hp / u.maxHp < .3 ? 'linear-gradient(90deg,#ff5a52,#ff9a6a)' : 'linear-gradient(90deg,#2fbf7f,#8dffd0)');
    d.querySelector('.u-lv').textContent = u.lv;
    const buffBox = d.querySelector('.u-buff');
    let bh = '';
    if(u.shield > 0) bh += '<i class="b-shield"></i>';
    if(hasBuff(u, 'atk')) bh += '<i class="b-atk"></i>';
    if(hasBuff(u, 'def')) bh += '<i class="b-def"></i>';
    if(slowOf(u)) bh += '<i class="b-slow"></i>';
    if(hasBuff(u, 'taunt')) bh += '<i class="b-taunt"></i>';
    if(buffBox.innerHTML !== bh) buffBox.innerHTML = bh;
  });
  Array.from(unitEls.keys()).forEach(uidStr => {
    if(!seen.has(uidStr)){
      const d = unitEls.get(uidStr);
      if(d) d.remove();
      unitEls.delete(uidStr);
    }
  });
}

function renderRanges(){
  const layer = $('#rangeLayer');
  layer.innerHTML = '';
  if(!B) return;
  const tW = 100 / COLS, tH = 100 / ROWS;
  const cell = (r, c, cls) => {
    const d = el('div', 'cell ' + cls);
    d.style.left = (c * tW) + '%';
    d.style.top = (r * tH) + '%';
    d.style.width = tW + '%';
    d.style.height = tH + '%';
    d.dataset.r = r; d.dataset.c = c;
    layer.appendChild(d);
    return d;
  };
  // 보스 예고
  if(B.telegraph){
    B.telegraph.tiles.forEach(([r, c]) => cell(r, c, 'danger'));
  }
  const u = B.sel ? unitByUid(B.sel) : null;
  if(!u || u.dead){
    const h = B.hoverUnit ? unitByUid(B.hoverUnit) : null;
    if(h && h.side === 'enemy' && !h.dead){
      const reach = reachable(h);
      reach.forEach(info => { if(info.stop) cell(info.r, info.c, 'threat'); });
      for(let r = 0; r < ROWS; r++) for(let c = 0; c < COLS; c++){
        if(Math.abs(r - h.r) + Math.abs(c - h.c) <= h.rng && !(r === h.r && c === h.c)) cell(r, c, 'threat-ring');
      }
    }
    return;
  }

  if(!u.acted && !u.moved){
    reachable(u).forEach((info, k) => {
      if(info.stop) cell(info.r, info.c, 'move');
    });
  }
  // 공격 사거리
  if(B.aim){
    const sk = u.skills[B.aim.skill];
    const tiles = targetTiles(u, sk);
    tiles.forEach(([r, c]) => {
      cell(r, c, 'atk');
    });
    // AOE 미리보기
    if(B.hoverUnit){
      const t = unitByUid(B.hoverUnit);
      if(t && t.side === (sk.target === 'ally' ? 'ally' : 'enemy')){
        affectedTiles(u, sk, t.r, t.c).forEach(([r, c]) => cell(r, c, 'aoe'));
      }
    }
  }
  // 이동 경로
  if(B.hoverPath && B.hoverPath.length){
    B.hoverPath.forEach(([r, c]) => cell(r, c, 'move path'));
  }
}

function renderSide(){
  const box = $('#sidePanel');
  if(!B){ box.innerHTML = ''; return; }
  let u = B.sel ? unitByUid(B.sel) : null;
  if(!u && B.hoverUnit) u = unitByUid(B.hoverUnit);
  if(!u){
    const gate = B.gate;
    const headArt = B.mode === 'abyss' ? 'assets/enemy_knight.jpg' : gate.art;
    const headName = B.mode === 'abyss' ? '심연의 균열' : gate.name;
    const headSub = B.mode === 'abyss' ? `WAVE ${B.wave} · 적 ${aliveEnemies().length}체` : `${gate.rank}급 · 적 ${aliveEnemies().length}체`;
    const allyRows = aliveAllies().map(a => `
      <div class="unit-mini">
        <div class="um-art" style="background-image:url('${a.img}')"></div>
        <div class="um-main">
          <div class="um-top"><b>${a.name}</b><span>Lv.${a.lv}</span></div>
          <div class="bar hp ${a.hp / a.maxHp < .3 ? 'low' : ''}"><i style="width:${Math.max(0, a.hp / a.maxHp * 100)}%"></i></div>
        </div>
        <span class="um-tag ${a.acted ? 'done' : ''}">${a.acted ? '완료' : '대기'}</span>
      </div>`).join('');
    const enemyRows = B.units.filter(e => e.side === 'enemy').map(e => `
      <div class="unit-mini enemy" data-hoverenemy="${e.uid}">
        <div class="um-art" style="background-image:url('${e.img}')"></div>
        <div class="um-main">
          <div class="um-top"><b>${e.name}</b><span>Lv.${e.lv}${e.boss ? ' · BOSS' : ''}</span></div>
          <div class="bar hp ${e.hp / e.maxHp < .3 ? 'low' : ''}"><i style="width:${Math.max(0, e.hp / e.maxHp * 100)}%"></i></div>
        </div>
        <span class="elem-glyph g-${e.elem} um-el">${ELEMS[e.elem].glyph}</span>
      </div>`).join('');
    box.innerHTML = `
      <div class="side-card">
        <div class="sp-empty-head">
          <div class="seh-art" style="background-image:url('${headArt}')"></div>
          <div class="seh-main">
            <span class="seh-sub">${headSub}</span>
            <b>${headName}</b>
            <span style="font-size:11px;color:#8fa0c0">목표 · 모든 적 처치</span>
          </div>
        </div>
        <div class="panel-title" style="margin:14px 0 8px"><span>아군</span><span style="font-size:9.5px;color:var(--dim)">${aliveAllies().length}기</span></div>
        ${allyRows}
        <div class="panel-title" style="margin:16px 0 8px"><span>적</span><span style="font-size:9.5px;color:var(--dim)">클릭하면 예상 피해</span></div>
        ${enemyRows}
        <div class="sp-hint">
          <b style="color:#a9b8d6">전술 요령</b><br>
          · 이동 후 공격할 수 있습니다.<br>
          · 공명 타일 위에서 공격하면 피해 +25%.<br>
          · 보스의 붉은 예고 구역은 다음 턴 강타가 떨어집니다.
        </div>
      </div>`;
    box.querySelectorAll('[data-hoverenemy]').forEach(row => {
      row.addEventListener('mouseenter', () => {
        B.hoverUnit = row.dataset.hoverenemy;
        B.hoverPath = null;
        renderRanges();
      });
    });
    return;
  }
  const st = u;
  const side = u.side === 'ally' ? '아군' : '적';
  const buffTags = [];
  if(u.shield > 0) buffTags.push(`보호막 ${Math.ceil(u.shield)}`);
  if(hasBuff(u, 'atk')) buffTags.push(`공격 +${Math.round(atkBuff(u) * 100)}%`);
  if(hasBuff(u, 'def')) buffTags.push(`방어 +${Math.round(defBuff(u) * 100)}%`);
  if(slowOf(u)) buffTags.push(`이동 -${slowOf(u)}`);
  if(hasBuff(u, 'taunt')) buffTags.push('도발');

  const skillHtml = (u.skills || []).map((sk, i) => {
    const ready = !sk.cd || sk.cdLeft <= 0;
    return `<div class="sp-skill ${ready ? 'ready' : 'cooling'}">
      <span class="sk-ico" style="color:${ready ? '#c9b6ff' : 'var(--dim)'}">${i === 0 ? '기본' : '필살'}</span>
      <div class="sk-body">
        <div class="sk-h"><span>${sk.name}</span><em>${sk.cd ? (ready ? '사용 가능' : sk.cdLeft + '턴 대기') : '무제한'}</em></div>
        <div class="sk-d">${sk.desc || '적의 공격 패턴'}</div>
      </div>
    </div>`;
  }).join('');

  box.innerHTML = `
    <div class="side-card">
      <div class="sp-art">
        <div class="spa-img" style="background-image:url('${u.img}')"></div>
        <div class="spa-shade"></div>
        <div class="spa-tags">
          <span class="pill" style="background:rgba(0,0,0,.5)">${side} · Lv.${u.lv}</span>
          <span class="elem-badge"><i class="elem-glyph g-${u.elem}">${ELEMS[u.elem].glyph}</i>${ELEMS[u.elem].name}</span>
        </div>
        <div class="spa-name">
          <b>${u.name}${u.boss ? ' <span style="font-size:10px;color:#ff8fa8">BOSS</span>' : ''}</b>
          <span>${u.title}</span>
        </div>
      </div>
      <div class="sp-hp">
        <div class="bar hp ${u.hp / u.maxHp < .3 ? 'low' : ''}"><i style="width:${Math.max(0, u.hp / u.maxHp * 100)}%"></i></div>
        <b>${fmt(Math.max(0, Math.ceil(u.hp)))} / ${fmt(u.maxHp)}</b>
      </div>
      <div class="sp-stats">
        <div class="sp-stat"><span>ATK</span><b>${fmt(u.atk)}</b></div>
        <div class="sp-stat"><span>DEF</span><b>${fmt(u.def)}</b></div>
        <div class="sp-stat"><span>MOV</span><b>${movOf(u)}</b></div>
      </div>
      ${buffTags.length ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">${buffTags.map(t => `<span class="pill" style="font-size:10px">${t}</span>`).join('')}</div>` : ''}
      ${skillHtml}
      ${u.acted && u.side === 'ally' ? `<div class="sp-hint" style="color:#ffb28a">이번 턴 행동을 마쳤습니다.</div>` : ''}
    </div>`;
}

function updateHud(){
  if(!B) return;
  const g = B.gate;
  $('#bhRank').className = 'rank-badge rank-' + (B.mode === 'abyss' ? 'ABYSS' : g.rank);
  $('#bhRank').textContent = B.mode === 'abyss' ? '∞' : g.rank;
  $('#bhGate').textContent = B.mode === 'abyss' ? '심연의 균열' : g.name;
  $('#bhObjective').textContent = B.mode === 'abyss'
    ? `WAVE ${B.wave} · 적 ${aliveEnemies().length}체`
    : (B.objective === 'boss' ? `차원 군주 처치 · 적 ${aliveEnemies().length}체` : `모든 적 처치 · 적 ${aliveEnemies().length}체`);
  $('#bhTurn').textContent = B.turn;
  $('#bhCounts').innerHTML = `
    <span>아군 <b style="color:#8fd8ff">${aliveAllies().length}</b></span>
    <span>적 <b style="color:#ff9aa8">${aliveEnemies().length}</b></span>
    ${B.telegraph ? '<span style="color:#ff6b8a;font-weight:800">위험 구역 경고</span>' : ''}`;
  $('#btnAuto').classList.toggle('is-on', B.auto);
  $('#btnSpeed').textContent = B.speed + '×';
  const mute = !S.muted;
  $('#btnMute').textContent = mute ? 'SND ON' : 'SND OFF';
}

function renderActionBar(){
  const bar = $('#actionBar');
  if(!B || B.over){ bar.innerHTML = ''; return; }
  const u = B.sel ? unitByUid(B.sel) : null;
  if(B.phase === 'enemy'){
    bar.innerHTML = `<div class="turn-banner enemy">적군이 움직이고 있습니다…</div>`;
    return;
  }
  if(!u){
    const remain = aliveAllies().filter(a => !a.acted).length;
    bar.innerHTML = `
      <div class="act-hint"><b>아군 턴</b> · 남은 유닛 ${remain}기 — 유닛을 선택하세요</div>
      <button class="act-btn end" id="btnEndTurn">턴 종료<small>ENEMY PHASE</small></button>`;
    $('#btnEndTurn').onclick = () => endPlayerTurn();
    return;
  }
  const sk = u.skills[1];
  const skillReady = sk && (!sk.cd || sk.cdLeft <= 0) && !u.acted;
  bar.innerHTML = `
    <div class="turn-banner ally">${u.name} <span style="font-size:10px;color:var(--dim);font-weight:600">Lv.${u.lv}</span></div>
    <button class="act-btn atk" id="btnAttack" ${u.acted ? 'disabled' : ''}>기본 공격<small>${u.skills[0].name}</small></button>
    <button class="act-btn skill ${skillReady ? 'ready' : ''}" id="btnSkill" ${!skillReady ? 'disabled' : ''}>필살기<small>${sk ? (sk.cdLeft > 0 ? sk.cdLeft + '턴 대기' : sk.name) : '—'}</small></button>
    <button class="act-btn wait" id="btnWait" ${u.acted ? 'disabled' : ''}>대기<small>행동 종료</small></button>
    <button class="act-btn end" id="btnEndTurn">턴 종료<small>전체 종료</small></button>
    <div class="act-hint" id="aimHint" style="display:none">대상을 클릭하세요 · <b>ESC</b> 취소</div>`;

  const ba = bar.querySelector('#btnAttack');
  if(ba) ba.onclick = () => setAim(0);
  const bs = bar.querySelector('#btnSkill');
  if(bs && skillReady) bs.onclick = () => setAim(1);
  const bw = bar.querySelector('#btnWait');
  if(bw) bw.onclick = () => { u.acted = true; B.sel = null; B.aim = null; Audio2.sfx('click'); renderAll(); maybeAutoNext(); };
  const be = bar.querySelector('#btnEndTurn');
  if(be) be.onclick = () => endPlayerTurn();
  updateAimHint();
}

function updateAimHint(){
  const h = $('#aimHint');
  if(h) h.style.display = B && B.aim ? '' : 'none';
}

function logBattle(text, cls){
  if(!B) return;
  B.log.push({ text, cls });
  if(B.log.length > 60) B.log.shift();
  const box = $('#battleLog');
  if(!box) return;
  const line = el('div', 'log-line ' + (cls || ''), text);
  box.appendChild(line);
  while(box.children.length > 50) box.removeChild(box.firstChild);
  box.scrollTop = box.scrollHeight;
}

/* ═════════════ 이동 / 사거리 계산 ═════════════ */
function neighbors(r, c){
  return [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([nr, nc]) => nr >= 0 && nc >= 0 && nr < ROWS && nc < COLS);
}

function reachable(u){
  const maxMov = movOf(u);
  const res = new Map();
  const startK = key(u.r, u.c);
  res.set(startK, { r:u.r, c:u.c, d:0, prev:null, stop:true });
  const q = [[u.r, u.c, 0]];
  while(q.length){
    const [r, c, d] = q.shift();
    if(d >= maxMov) continue;
    neighbors(r, c).forEach(([nr, nc]) => {
      const t = tileAt(nr, nc);
      if(!t || t.type === 'obstacle') return;
      const occ = unitAt(nr, nc);
      if(occ && occ.side !== u.side) return;      // 적이 길을 막음
      const k = key(nr, nc);
      const nd = d + 1;
      if(!res.has(k) || res.get(k).d > nd){
        const stop = !occ;                        // 아군 위에는 정지 불가
        res.set(k, { r:nr, c:nc, d:nd, prev:key(r, c), stop });
        q.push([nr, nc, nd]);
      }
    });
  }
  return res;
}

function pathTo(u, tr, tc){
  const reach = reachable(u);
  const target = reach.get(key(tr, tc));
  if(!target) return null;
  const path = [];
  let cur = target;
  while(cur && !(cur.r === u.r && cur.c === u.c)){
    path.unshift([cur.r, cur.c]);
    cur = reach.get(cur.prev);
    if(!cur) break;
  }
  return path;
}

function targetTiles(u, sk){
  const rng = sk.rng || 1;
  const out = [];
  for(let r = 0; r < ROWS; r++){
    for(let c = 0; c < COLS; c++){
      const d = Math.abs(r - u.r) + Math.abs(c - u.c);
      if(d > 0 && d <= rng) out.push([r, c]);
      if(sk.url === 'self' && d === 0) out.push([r, c]);
    }
  }
  if(sk.kind === 'self') return [[u.r, u.c]];
  return out;
}

function affectedTiles(u, sk, tr, tc){
  const out = [];
  if(sk.kind === 'single' || sk.kind === 'snipe' || sk.kind === 'assassinate' || sk.kind === 'drain' || sk.kind === 'push'){
    out.push([tr, tc]);
  } else if(sk.kind === 'cross'){
    out.push([tr, tc]);
    neighbors(tr, tc).forEach(p => out.push(p));
  } else if(sk.kind === 'square'){
    for(let r = tr - 1; r <= tr + 1; r++) for(let c = tc - 1; c <= tc + 1; c++){
      if(r >= 0 && c >= 0 && r < ROWS && c < COLS) out.push([r, c]);
    }
  } else if(sk.kind === 'line'){
    const dr = Math.sign(tr - u.r), dc = Math.sign(tc - u.c);
    let r = u.r + dr, c = u.c + dc;
    for(let i = 0; i < (sk.rng || 4); i++){
      if(r < 0 || c < 0 || r >= ROWS || c >= COLS) break;
      out.push([r, c]);
      r += dr; c += dc;
    }
  } else if(sk.kind === 'healZone'){
    out.push([tr, tc]);
    neighbors(tr, tc).forEach(p => out.push(p));
  } else if(sk.kind === 'self'){
    out.push([u.r, u.c]);
    neighbors(u.r, u.c).forEach(p => out.push(p));
  } else {
    out.push([tr, tc]);
  }
  return out;
}

/* ═════════════ 데미지 계산 ═════════════ */
function calcDamage(a, d, mult, opts){
  opts = opts || {};
  const em = elemMult(a.elem, d.elem);
  const t = tileAt(a.r, a.c);
  const resonance = (t && t.type === 'power') ? .25 : 0;
  let atk = a.atk * mult * em * (1 + atkBuff(a)) * (1 + resonance);
  let def = d.def * (1 + defBuff(d));
  if(opts.pierce) def *= (1 - opts.pierce);
  let dmg = Math.max(4, atk - def * .55);
  let crit = false;
  if(opts.rollCrit && Math.random() < a.crit){ crit = true; dmg *= 1.6; }
  return { dmg:Math.max(1, Math.round(dmg)), crit, em };
}

function previewDamage(a, d, sk){
  const r = calcDamage(a, d, sk.mult || 1, { pierce:sk.kind === 'snipe' ? .75 : 0 });
  const critDmg = Math.round(r.dmg * 1.6);
  const dist = Math.abs(a.r - d.r) + Math.abs(a.c - d.c);
  const canCounter = dist <= d.rng && sk.kind !== 'snipe' && sk.kind !== 'line';
  const counter = canCounter ? calcDamage(d, a, .5, {}) : null;
  return { dmg:r.dmg, critDmg, em:r.em, canCounter, counter:counter ? counter.dmg : 0, kill:r.dmg >= d.hp };
}

/* ═════════════ 유닛 액션 ═════════════ */
function onUnitClick(uidStr){
  if(!B || B.busy || B.over) return;
  const u = unitByUid(uidStr);
  if(!u || u.dead) return;

  if(B.sel && B.aim){
    // 목표 지정
    const sel = unitByUid(B.sel);
    const sk = sel.skills[B.aim.skill];
    const wantSide = sk.target === 'ally' ? 'ally' : 'enemy';
    if(u.side === wantSide && inRange(sel, u, sk)){
      executeSkill(sel, u, B.aim.skill);
      return;
    }
    if(u.side === 'ally' && !sel.acted){
      B.sel = u.uid; B.aim = null; Audio2.sfx('click'); renderAll(); return;
    }
    return;
  }
  if(u.side === 'ally'){
    if(B.sel === u.uid){
      B.sel = null; Audio2.sfx('click'); renderAll(); return;
    }
    B.sel = u.uid; B.aim = null; Audio2.sfx('click'); renderAll(); return;
  }
  // 적 클릭: 선택된 아군이 있으면 기본 공격
  if(B.sel){
    const sel = unitByUid(B.sel);
    if(!sel.acted && inRange(sel, u, sel.skills[0])){
      executeSkill(sel, u, 0);
    }
  }
}

function inRange(a, t, sk){
  const d = Math.abs(a.r - t.r) + Math.abs(a.c - t.c);
  if(sk.kind === 'self') return false;
  return d > 0 && d <= (sk.rng || 1);
}

function onTileClick(r, c){
  if(!B || B.busy || B.over || B.phase !== 'ally') return;
  if(!B.sel){ return; }
  const u = unitByUid(B.sel);
  if(!u || u.acted || u.moved) return;
  if(B.aim) return;
  const occ = unitAt(r, c);
  if(occ) return;
  const reach = reachable(u);
  const info = reach.get(key(r, c));
  if(!info || !info.stop) return;
  if(r === u.r && c === u.c) return;
  moveUnit(u, r, c);
}

function refreshTileEl(t){
  if(!B || !B.tileEls) return;
  const idx = t.r * COLS + t.c;
  const d = B.tileEls[idx];
  if(!d) return;
  d.className = 'tile' + ((t.r + t.c) % 2 ? ' alt' : '');
  d.innerHTML = '';
  d.dataset.r = t.r; d.dataset.c = t.c;
  if(t.type === 'obstacle') d.appendChild(el('div', 'obstacle-body'));
  if(t.type === 'power') d.appendChild(el('div', 'power-rune'));
  if(t.type === 'heal') d.appendChild(el('div', 'heal-cross'));
  if(t.type === 'lava') d.appendChild(el('div', 'lava-crack'));
  if(t.type === 'trap') d.appendChild(el('div', 'trap-rune'));
}

async function triggerTile(u){
  const t = tileAt(u.r, u.c);
  if(!t || u.dead) return;
  if(t.type === 'lava'){
    const dmg = Math.round(u.maxHp * .06);
    logBattle(`${u.name} — 용암 지대 피해 ${dmg}`, 'warn');
    await applyDamage(u, dmg, {});
  } else if(t.type === 'trap'){
    const dmg = Math.round(u.maxHp * .1);
    t.type = 'normal';
    refreshTileEl(t);
    FX.burst(unitPos(u).x, unitPos(u).y, '#ff5a72', .9);
    logBattle(`${u.name} — 함정 발동! ${dmg} 피해`, 'warn');
    Audio2.sfx('crit');
    await applyDamage(u, dmg, {});
  }
}

async function moveUnit(u, r, c){
  B.busy = true;
  const path = pathTo(u, r, c) || [[r, c]];
  Audio2.sfx('click');
  for(const [nr, nc] of path){
    u.r = nr; u.c = nc;
    renderUnits();
    await wait(110);
  }
  u.moved = true;
  await triggerTile(u);
  B.busy = false;
  renderAll();
  if(B.auto && !B.over) setTimeout(autoPlayerTurn, 220);
  else maybeAutoNext(false);
}

function setAim(idx){
  const u = B.sel ? unitByUid(B.sel) : null;
  if(!u) return;
  const sk = u.skills[idx];
  if(!sk) return;
  if(sk.kind === 'self'){ executeSkill(u, u, idx); return; }
  B.aim = { skill:idx };
  Audio2.sfx('click');
  renderRanges(); renderActionBar();
  const hint = $('#aimHint');
  if(hint) hint.style.display = '';
}

async function executeSkill(attacker, target, idx){
  if(B.over) return;
  if(B.busy && !B.autoRunning) return;
  const sk = attacker.skills[idx];
  if(!sk) return;
  B.busy = true;
  B.aim = null;
  hideTooltip();
  const wasSel = B.sel;

  // 쿨타임
  if(sk.cd) sk.cdLeft = sk.cd;

  // 페이싱
  await wait(60);
  const atkPt = unitPos(attacker), tgtPt = unitPos(target);
  lunge(attacker, target);
  if(idx === 1) skillCallout(attacker, sk.name, ELEMS[attacker.elem].color);
  playSkillFx(attacker, sk, atkPt, tgtPt);
  await wait(180);

  const tiles = affectedTiles(attacker, sk, target.r, target.c);
  const hitsEnemy = sk.target !== 'ally' && sk.kind !== 'healZone';

  if(hitsEnemy){
    const targets = [];
    tiles.forEach(([r, c]) => {
      const u = unitAt(r, c);
      if(u && u.side === 'enemy' && !targets.includes(u)) targets.push(u);
    });
    if(sk.kind === 'line' || sk.kind === 'cross' || sk.kind === 'square'){
      // 시각 효과: 다중 지점
      tiles.forEach(([r, c]) => {
        const u = unitAt(r, c);
        if(u && u.side === 'enemy') hitFx(u, sk);
      });
    }
    let totalDmg = 0;
    for(const t of targets){
      const res = calcDamage(attacker, t, sk.mult || 1, { rollCrit:true, pierce:sk.kind === 'snipe' ? .75 : 0 });
      totalDmg += res.dmg;
      await wait(90);
      await applyDamage(t, res.dmg, { crit:res.crit, em:res.em });
      if(sk.debuff && !t.dead){
        if(sk.debuff.slow) t.buffs.push({ type:'slow', v:sk.debuff.slow, turns:sk.debuff.turns });
      }
      if(sk.kind === 'push' && !t.dead) pushUnit(t, attacker);
    }
    // 흡혈
    if(sk.drain && totalDmg > 0){
      const heal = Math.round(totalDmg * sk.drain);
      applyHeal(attacker, heal);
      await wait(120);
      logBattle(`${attacker.name} — 흡화로 ${heal} 회복`, 'heal');
    }
    // 반격
    if(idx === 0 && !target.dead && target.side === 'enemy'){
      const dist = Math.abs(attacker.r - target.r) + Math.abs(attacker.c - target.c);
      if(dist <= target.rng){
        await wait(130);
        logBattle(`${target.name}의 반격`, 'hit');
        const c = calcDamage(target, attacker, .5, {});
        await applyDamage(attacker, c.dmg, { counter:true, em:c.em });
      }
    }
  } else {
    // 아군 회복/버프
    const allies = [];
    tiles.forEach(([r, c]) => {
      const u = unitAt(r, c);
      if(u && u.side === 'ally' && !u.dead && !allies.includes(u)) allies.push(u);
    });
    allies.forEach(u => {
      const amount = Math.round(attacker.atk * (sk.heal || 1));
      applyHeal(u, amount);
      FX.ring(u.c / COLS + .5 / COLS, u.r / ROWS + .5 / ROWS, ELEMS[attacker.elem].color);
      if(sk.buff) u.buffs.push({ type:'atk', v:sk.buff.atk, turns:sk.buff.turns });
    });
    logBattle(`${attacker.name} — ${sk.name}! 아군 ${allies.length}기 회복`, 'heal');
  }

  // self 스킬: 방어막/방어 버프/도발 (피해는 위에서 이미 적용)
  if(sk.kind === 'self'){
    const shield = Math.round(attacker.maxHp * .28);
    attacker.shield += shield;
    attacker.buffs.push({ type:'def', v:.6, turns:2 });
    attacker.buffs.push({ type:'taunt', v:1, turns:1 });
    logBattle(`${attacker.name} — ${sk.name}! 보호막 ${shield}`, 'heal');
    FX.ring(unitPos(attacker).x, unitPos(attacker).y, '#8ad6ff');
    await wait(200);
  }

  attacker.acted = true;
  attacker.moved = true;
  B.sel = null;
  B.busy = false;
  renderAll();
  checkBattleEnd();
  if(!B.over) maybeAutoNext(true);
}

function pushUnit(t, from){
  const dr = Math.sign(t.r - from.r), dc = Math.sign(t.c - from.c);
  const nr = t.r + dr, nc = t.c + dc;
  const tile = tileAt(nr, nc);
  if(tile && tile.type !== 'obstacle' && !unitAt(nr, nc)){
    t.r = nr; t.c = nc;
    renderUnits();
    logBattle(`${t.name} 밀려남`, 'hit');
  }
}

function lunge(attacker, target){
  const d = unitEls.get(attacker.uid);
  if(!d) return;
  const tw = $('#board').clientWidth / COLS, th = $('#board').clientHeight / ROWS;
  const dx = Math.sign(target.c - attacker.c) * tw * .16;
  const dy = Math.sign(target.r - attacker.r) * th * .16;
  d.style.setProperty('--lx', dx + 'px');
  d.style.setProperty('--ly', dy + 'px');
  d.classList.remove('lunge');
  void d.offsetWidth;
  d.classList.add('lunge');
  setTimeout(() => d.classList.remove('lunge'), 320);
}

function unitPos(u){
  return { x:(u.c + .5) / COLS, y:(u.r + .5) / ROWS };
}

function playSkillFx(attacker, sk, from, to){
  const col = ELEMS[attacker.elem].color;
  const kind = sk.fx || 'slash';
  Audio2.sfx(kind === 'firebreak' ? 'fire' : kind === 'rail' ? 'rail' : kind === 'heal' ? 'heal' : kind === 'steel' ? 'steel' : kind === 'bash' ? 'bash' : kind === 'thunder' ? 'thunder' : kind === 'ice' ? 'ice' : kind === 'holy' ? 'holy' : 'slash');
  if(kind === 'slash' || kind === 'bash') FX.slash(to.x, to.y, kind === 'bash' ? '#cfe0ff' : col);
  if(kind === 'fire' || kind === 'firebreak') FX.burst(to.x, to.y, col, kind === 'firebreak' ? 1.3 : 1);
  if(kind === 'ice'){ FX.shards(to.x, to.y, col); FX.burst(to.x, to.y, col, .8); }
  if(kind === 'thunder' || kind === 'rail'){ FX.bolt(from.x, from.y, to.x, to.y, '#ffe06a'); FX.burst(to.x, to.y, '#ffe06a', .7); }
  if(kind === 'holy'){ FX.ring(to.x, to.y, '#ffeab0'); }
  if(kind === 'heal'){ FX.ring(to.x, to.y, '#7dffcd'); }
  if(kind === 'steel'){ FX.ring(from.x, from.y, '#9fc8ff'); }
}

function hitFx(u, sk){
  const p = unitPos(u);
  const col = ELEMS[u.elem].color;
  if(sk.kind === 'cross' || sk.kind === 'square') FX.burst(p.x, p.y, col, .9);
}

async function applyDamage(target, dmg, opts){
  opts = opts || {};
  if(target.dead) return;
  let remain = dmg;
  if(target.shield > 0){
    const absorb = Math.min(target.shield, remain);
    target.shield -= absorb; remain -= absorb;
    if(absorb > 0) FX.ring(unitPos(target).x, unitPos(target).y, '#ffe08a');
  }
  target.hp -= remain;
  popupNumber(target, remain, opts);
  const elU = unitEls.get(target.uid);
  if(elU){
    elU.classList.remove('hit');
    void elU.offsetWidth;
    elU.classList.add('hit');
  }
  if(opts.crit) shakeBoard(1);
  else if(remain > target.maxHp * .2) shakeBoard(.6);
  Audio2.sfx(opts.crit ? 'crit' : 'hit');
  renderUnits();
  if(target.hp <= 0) await killUnit(target);
  renderSide();
  updateHud();
}

async function killUnit(u){
  u.dead = true;
  u.hp = 0;
  const d = unitEls.get(u.uid);
  if(d){
    d.classList.add('dying');
    setTimeout(() => { if(d.parentNode) d.parentNode.removeChild(d); }, 520);
    unitEls.delete(u.uid);
  }
  FX.burst(unitPos(u).x, unitPos(u).y, ELEMS[u.elem].color, 1.1);
  logBattle(`${u.name} ${u.side === 'ally' ? '전투불능' : '처치'}`, u.side === 'ally' ? 'warn' : 'hit');
  if(u.side === 'enemy') B.kills++;
  if(B.telegraph && B.telegraph.owner === u.uid) B.telegraph = null;
  if(B.sel === u.uid) B.sel = null;
  await wait(240);
}

function applyHeal(target, amount){
  const before = target.hp;
  target.hp = Math.min(target.maxHp, target.hp + amount);
  const real = Math.round(target.hp - before);
  popupNumber(target, real, { heal:true });
  Audio2.sfx('heal');
  renderUnits(); renderSide();
}

function popupNumber(u, val, opts){
  opts = opts || {};
  const layer = $('#popupLayer');
  if(!layer) return;
  const d = el('div', 'popup ' + (opts.heal ? 'heal' : opts.crit ? 'crit' : opts.counter ? 'dmg' : 'dmg'));
  d.style.left = ((u.c + .5) / COLS * 100) + '%';
  d.style.top = ((u.r + .35) / ROWS * 100) + '%';
  d.textContent = (opts.heal ? '+' : '') + fmt(val);
  layer.appendChild(d);
  setTimeout(() => d.remove(), 1000);
  if(opts.em > 1.1){
    const tag = el('div', 'popup weak');
    tag.style.left = ((u.c + .5) / COLS * 100) + '%';
    tag.style.top = ((u.r + .05) / ROWS * 100) + '%';
    tag.textContent = 'WEAK!';
    layer.appendChild(tag);
    setTimeout(() => tag.remove(), 1000);
  } else if(opts.em < .9){
    const tag = el('div', 'popup miss');
    tag.style.left = ((u.c + .5) / COLS * 100) + '%';
    tag.style.top = ((u.r + .05) / ROWS * 100) + '%';
    tag.textContent = 'RESIST';
    layer.appendChild(tag);
    setTimeout(() => tag.remove(), 1000);
  }
}

function shakeBoard(power){
  const b = $('#board');
  if(!b) return;
  b.classList.remove('shake');
  void b.offsetWidth;
  b.style.setProperty('--shake', power || 1);
  b.classList.add('shake');
  setTimeout(() => b.classList.remove('shake'), 360);
}

function bannerToast(text){
  const d = el('div', 'turn-flash ' + (B && B.phase === 'enemy' ? 'enemy' : 'ally'));
  d.innerHTML = `<div class="tf-text">${text}</div>`;
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 1000);
}

/* ═════════════ 턴 진행 ═════════════ */
async function endPlayerTurn(){
  if(!B || B.busy || B.over || B.phase !== 'ally') return;
  B.busy = true;
  B.sel = null; B.aim = null;
  B.phase = 'enemy';
  hideTooltip();
  renderActionBar(); renderRanges(); renderSide();
  bannerToast('적군 턴');
  logBattle('— 적군 턴 —', 'turn');
  await wait(520);
  await enemyPhase();
}

async function enemyPhase(){
  for(const e of aliveEnemies()){
    if(!B || B.over) return;
    if(e.dead) continue;
    await enemyAct(e);
    if(!B) return;
    await wait(200);
    if(checkBattleEnd()) return;
  }
  if(!B || B.over) return;
  await endRound();
  if(B && !B.over) B.busy = false;
}

async function enemyAct(e){
  // 보스 예고 실행
  if(e.boss && B.telegraph && B.telegraph.owner === e.uid){
    await bossTelegraphStrike(e);
    await wait(280);
    return;
  }
  // 도발 확인
  const tauntUnit = aliveAllies().find(a => hasBuff(a, 'taunt') && manhattan(a, e) <= 3);
  const reach = reachable(e);
  const targets = tauntUnit ? [tauntUnit] : aliveAllies();
  if(!targets.length) return;

  let best = null;
  for(const t of targets){
    // 이동 후 공격 가능한 칸 탐색
    reach.forEach(info => {
      if(!info.stop && !(info.r === e.r && info.c === e.c)) return;
      const d = Math.abs(info.r - t.r) + Math.abs(info.c - t.c);
      if(d > e.rng) return;
      // 사거리 내 자신 제외
      const sk = e.skills[0];
      let mult = sk.mult || 1;
      const em = elemMult(e.elem, t.elem);
      const dmg = Math.max(4, Math.round(e.atk * mult * em - t.def * .55));
      let score = dmg + (dmg >= t.hp ? 500 : 0) + (t.hp / t.maxHp < .4 ? 60 : 0) - info.d * .4;
      if(em > 1.1) score += 40;
      if(tauntUnit && t === tauntUnit) score += 120;
      if(!best || score > best.score) best = { target:t, info, score };
    });
    // 원거리: 제자리에서 사거리 내면
    const dist = manhattan({ r:e.r, c:e.c }, t);
    if(dist <= e.rng){
      const sk = e.skills[0];
      const em = elemMult(e.elem, t.elem);
      const dmg = Math.max(4, Math.round(e.atk * (sk.mult || 1) * em - t.def * .55));
      const score = dmg + (dmg >= t.hp ? 500 : 0) + (tauntUnit && t === tauntUnit ? 120 : 0) + 10;
      if(!best || score > best.score) best = { target:t, info:{ r:e.r, c:e.c, d:0 }, score };
    }
  }

  if(best){
    if(best.info.r !== e.r || best.info.c !== e.c){
      const path = pathTo(e, best.info.r, best.info.c) || [];
      for(const [nr, nc] of path){
        e.r = nr; e.c = nc;
        renderUnits();
        await wait(90);
      }
    }
    await wait(90);
    // 스킬 선택
    const skIdx = chooseEnemySkill(e, best.target);
    await enemyAttack(e, best.target, skIdx);
  } else {
    // 접근
    const nearest = aliveAllies().sort((a, b) => manhattan(a, e) - manhattan(b, e))[0];
    if(!nearest) return;
    let bestTile = null, bestD = Infinity;
    reach.forEach(info => {
      if(!info.stop) return;
      const d = Math.abs(info.r - nearest.r) + Math.abs(info.c - nearest.c);
      if(d < bestD){ bestD = d; bestTile = info; }
    });
    if(bestTile && (bestTile.r !== e.r || bestTile.c !== e.c)){
      const path = pathTo(e, bestTile.r, bestTile.c) || [];
      for(const [nr, nc] of path){
        e.r = nr; e.c = nc;
        renderUnits();
        await wait(85);
      }
    }
  }

  // 보스 예고 세팅
  if(e.boss && e.telegraph && !B.telegraph){
    await setBossTelegraph(e);
  }
}

function manhattan(a, b){ return Math.abs(a.r - b.r) + Math.abs(a.c - b.c); }

function chooseEnemySkill(e, target){
  const sk1 = e.skills[1];
  if(sk1 && (!sk1.cd || sk1.cdLeft <= 0)){
    const tiles = affectedTiles(e, sk1, target.r, target.c);
    let hits = 0;
    tiles.forEach(([r, c]) => { const u = unitAt(r, c); if(u && u.side === 'ally') hits++; });
    if(hits >= 2 || (sk1.kind === 'line' && hits >= 1)) return 1;
  }
  return 0;
}

async function enemyAttack(e, target, idx){
  const sk = e.skills[idx];
  if(sk.cd) sk.cdLeft = sk.cd;
  lunge(e, target);
  const from = unitPos(e), to = unitPos(target);
  Audio2.sfx(sk.fx === 'fire' ? 'fire' : sk.fx === 'ice' ? 'ice' : sk.fx === 'thunder' || sk.fx === 'rail' ? 'thunder' : sk.fx === 'bash' ? 'bash' : 'slash');
  if(sk.fx === 'fire') FX.burst(to.x, to.y, ELEMS[e.elem].color, 1);
  else if(sk.fx === 'ice'){ FX.shards(to.x, to.y, '#6dd3ff'); }
  else if(sk.fx === 'thunder' || sk.fx === 'rail'){ FX.bolt(from.x, from.y, to.x, to.y, '#ffe06a'); }
  else if(sk.kind === 'cross' || sk.kind === 'square') FX.burst(to.x, to.y, ELEMS[e.elem].color, .9);
  else FX.slash(to.x, to.y, ELEMS[e.elem].color);
  await wait(180);

  const tiles = affectedTiles(e, sk, target.r, target.c);
  const targets = [];
  tiles.forEach(([r, c]) => {
    const u = unitAt(r, c);
    if(u && u.side === 'ally' && !u.dead && !targets.includes(u)) targets.push(u);
  });
  for(const t of targets){
    const res = calcDamage(e, t, sk.mult || 1, { rollCrit:true });
    await wait(70);
    await applyDamage(t, res.dmg, { crit:res.crit, em:res.em });
    logBattle(`${e.name} → ${t.name} ${fmt(res.dmg)} 피해`, 'hit');
    if(sk.debuff && !t.dead){ t.buffs.push({ type:'slow', v:1, turns:2 }); }
  }
  // 아군 반격 (근접 기본공격만)
  if(idx === 0 && !target.dead && manhattan(target, e) <= target.rng && target.side === 'ally'){
    await wait(120);
    const c = calcDamage(target, e, .4, {});
    await applyDamage(e, c.dmg, { em:c.em });
    logBattle(`${target.name}의 반격 ${fmt(c.dmg)}`, 'hit');
  }
  renderAll();
}

async function setBossTelegraph(boss){
  const allies = aliveAllies();
  if(!allies.length) return;
  // 가장 많은 아군이 밀집한 지점
  let best = null;
  allies.forEach(a => {
    let score = 0;
    const tiles = [[a.r, a.c]];
    neighbors(a.r, a.c).forEach(p => tiles.push(p));
    tiles.forEach(([r, c]) => { const u = unitAt(r, c); if(u && u.side === 'ally') score++; });
    if(!best || score > best.score) best = { r:a.r, c:a.c, score };
  });
  if(!best) return;
  const tiles = [[best.r, best.c]];
  neighbors(best.r, best.c).forEach(p => tiles.push(p));
  B.telegraph = { owner:boss.uid, tiles, dmg:Math.round(boss.atk * (boss.telegraph.mult || 1.8)), turn:B.turn + 1 };
  logBattle(`⚠ ${boss.name} — ${boss.telegraph.name} 예고! 붉은 구역에서 벗어나세요`, 'boss');
  Audio2.sfx('warn');
  renderRanges(); updateHud();
  await wait(300);
}

async function bossTelegraphStrike(boss){
  const t = B.telegraph;
  if(!t) return;
  B.telegraph = null;
  Audio2.sfx('boss');
  shakeBoard(1.6);
  logBattle(`${boss.name} — ${boss.telegraph.name} 발동!`, 'boss');
  renderRanges();
  for(const [r, c] of t.tiles){
    FX.burst((c + .5) / COLS, (r + .5) / ROWS, '#ff5a4a', 1.2);
    const u = unitAt(r, c);
    if(u && u.side === 'ally' && !u.dead){
      await applyDamage(u, Math.round(t.dmg * rnd(.9, 1.1)), { em:1, color:'#ff7a5a' });
    }
  }
  await wait(420);
  checkBattleEnd();
}

async function endRound(){
  // 지형 효과 / 상태이상 / 쿨타임
  for(const u of B.units){
    if(u.dead) continue;
    const t = tileAt(u.r, u.c);
    if(t && t.type === 'heal' && u.hp < u.maxHp){
      const heal = Math.round(u.maxHp * .08);
      u.hp = Math.min(u.maxHp, u.hp + heal);
      popupNumber(u, heal, { heal:true });
      FX.ring(unitPos(u).x, unitPos(u).y, '#7dffcd');
    }
    if(t && t.type === 'lava'){
      const dmg = Math.round(u.maxHp * .06);
      u.hp = Math.max(0, u.hp - dmg);
      popupNumber(u, dmg, {});
      logBattle(`${u.name} 용암 피해 ${dmg}`, 'warn');
      if(u.hp <= 0) await killUnit(u);
    }
    if(u.buffs){
      u.buffs = u.buffs.map(b => Object.assign({}, b, { turns:b.turns - 1 })).filter(b => b.turns > 0);
    }
    u.skills.forEach(s => { if(s.cdLeft > 0) s.cdLeft--; });
    u.acted = false;
    u.moved = false;
  }
  if(checkBattleEnd()) return;

  B.turn++;
  B.phase = 'ally';
  B.sel = null;
  B.aim = null;
  B.busy = false;
  renderAll();
  bannerToast('아군 턴');
  logBattle(`— ${B.turn}턴 —`, 'turn');
  if(B.auto) setTimeout(autoPlayerTurn, 420);
}

function checkBattleEnd(){
  if(!B || B.over) return true;
  if(B.objective === 'boss'){
    const bossAlive = aliveEnemies().some(e => e.boss);
    if(!bossAlive){ onVictory(); return true; }
  } else if(!aliveEnemies().length){ onVictory(); return true; }
  if(!aliveAllies().length){ onDefeat(); return true; }
  return false;
}

function maybeAutoNext(afterAction){
  if(!B || B.over) return;
  if(B.auto){
    setTimeout(autoPlayerTurn, afterAction ? 380 : 250);
    return;
  }
  // 남은 아군이 없으면 자동 종료
  if(B.phase === 'ally' && !aliveAllies().some(a => !a.acted)){
    setTimeout(() => { if(B && !B.over && B.phase === 'ally' && !B.busy) endPlayerTurn(); }, 260);
  }
}

/* ═════════════ 자동 전투 ═════════════ */
async function autoPlayerTurn(){
  if(!B || B.over || B.busy || B.phase !== 'ally' || B.autoRunning) return;
  B.autoRunning = true;
  for(const u of aliveAllies()){
    if(!B || B.over) break;
    if(u.acted) continue;
    const acted = await autoAllyAct(u);
    if(!acted){
      // 아무것도 못하면 대기
      u.acted = true;
      renderAll();
    }
    await wait(240);
  }
  B.autoRunning = false;
  if(!B.over && B.phase === 'ally') await endPlayerTurn();
}

async function autoAllyAct(u){
  if(u.acted || u.dead) return false;
  const isHealer = u.skills.some(s => s.target === 'ally');
  // 힐러: 부상 아군 치료
  if(isHealer && u.skills[1] && (!u.skills[1].cd || u.skills[1].cdLeft <= 0)){
    const hurt = aliveAllies().filter(a => a.hp / a.maxHp < .65).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if(hurt){
      const sk = u.skills[1];
      // 사거리 내로 이동
      if(!inRange(u, hurt, sk)){
        const spot = bestApproachTile(u, hurt, sk.rng);
        if(spot) await walkPath(u, spot);
      }
      if(inRange(u, hurt, sk)){ await executeSkill(u, hurt, 1); return true; }
    }
  }

  const reach = reachable(u);
  let best = null;
  aliveEnemies().forEach(en => {
    // 제자리 공격
    [0, 1].forEach(idx => {
      const sk = u.skills[idx];
      if(!sk) return;
      if(sk.cd && sk.cdLeft > 0) return;
      if(sk.target === 'ally') return;
      if(inRange(u, en, sk)){
        const r = previewDamage(u, en, sk);
        let score = r.dmg * (r.kill ? 3 : 1) + (r.em > 1.1 ? 30 : 0) + (idx === 1 ? 12 : 0);
        if(!best || score > best.score) best = { kind:'attack', target:en, idx, score };
      }
    });
    // 이동 후 공격
    reach.forEach(info => {
      if(!info.stop && !(info.r === u.r && info.c === u.c)) return;
      const d = Math.abs(info.r - en.r) + Math.abs(info.c - en.c);
      const sk = u.skills[0];
      if(d > sk.rng) return;
      const em = elemMult(u.elem, en.elem);
      const dmg = Math.max(4, Math.round(u.atk * (sk.mult || 1) * em - en.def * .55));
      let score = dmg + (dmg >= en.hp ? 400 : 0) + (em > 1.1 ? 30 : 0) - info.d * .5;
      if(!best || score > best.score) best = { kind:'move-attack', target:en, idx:0, info, score };
    });
  });

  if(best){
    if(best.info && (best.info.r !== u.r || best.info.c !== u.c)){
      await walkPath(u, best.info);
    }
    await wait(120);
    await executeSkill(u, best.target, best.idx);
    return true;
  }
  // 접근
  const nearest = aliveEnemies().sort((a, b) => manhattan(a, u) - manhattan(b, u))[0];
  if(nearest){
    const spot = bestApproachTile(u, nearest, u.rng);
    if(spot){
      await walkPath(u, spot);
      await wait(100);
      if(inRange(u, nearest, u.skills[0])){ await executeSkill(u, nearest, 0); return true; }
      return true;
    }
  }
  return false;
}

function bestApproachTile(u, target, rng){
  const reach = reachable(u);
  let best = null, bestD = Infinity;
  reach.forEach(info => {
    if(!info.stop) return;
    const d = Math.abs(info.r - target.r) + Math.abs(info.c - target.c);
    if(d <= rng && d < bestD){ bestD = d; best = info; }
  });
  if(best) return best;
  // 사거리 내가 없으면 최대한 접근
  reach.forEach(info => {
    if(!info.stop) return;
    const d = Math.abs(info.r - target.r) + Math.abs(info.c - target.c);
    if(d < bestD){ bestD = d; best = info; }
  });
  return best;
}

async function walkPath(u, info){
  const path = pathTo(u, info.r, info.c);
  if(!path) return;
  B.busy = true;
  for(const [nr, nc] of path){
    u.r = nr; u.c = nc;
    renderUnits();
    await wait(110);
  }
  await triggerTile(u);
  B.busy = false;
}

/* ═════════════ 승리 / 패배 ═════════════ */
function onVictory(){
  if(B.over) return;
  B.over = true;
  B.busy = true;
  B.sel = null; B.aim = null;
  Audio2.sfx('victory');
  logBattle('적 전멸 — 작전 성공', 'turn');
  renderActionBar();
  setTimeout(() => { if(B) showVictory(); }, 620);
}

function onDefeat(){
  if(B.over) return;
  B.over = true;
  B.busy = true;
  Audio2.sfx('defeat');
  renderActionBar();
  setTimeout(() => { if(B) showDefeat(); }, 520);
}

function rollRelicDrop(rank, forced){
  const table = {
    E:{ R:1, SR:0, SSR:0 },
    D:{ R:.72, SR:.28, SSR:0 },
    C:{ R:.45, SR:.5, SSR:.05 },
    B:{ R:.25, SR:.62, SSR:.13 },
    A:{ R:.08, SR:.62, SSR:.3 },
    S:{ R:0, SR:.4, SSR:.6 }
  };
  const t = table[rank] || table.E;
  const r = Math.random();
  let rarity = r < (t.SSR || 0) ? 'SSR' : r < (t.SSR || 0) + (t.SR || 0) ? 'SR' : 'R';
  if(forced && rarity === 'R' && rank !== 'E' && rank !== 'D') rarity = 'SR';
  return makeRelic(rarity);
}

function makeRelic(rarity){
  const spec = RELIC_SPEC[rarity];
  const slot = Math.random() < .5 ? 'weapon' : 'core';
  const count = Math.round(rnd(spec.count[0], spec.count[1]));
  const keys = shuffle(['atk', 'hp', 'def', 'crit']).slice(0, count);
  const budget = rnd(spec.budget[0], spec.budget[1]);
  const stats = {};
  keys.forEach(k => {
    const w = k === 'crit' ? .55 : k === 'atk' ? 1.15 : 1;
    stats[k] = Math.round(budget / keys.length * w / 1.25 * 100) / 100;
    if(stats[k] < .02) stats[k] = .02;
  });
  const relic = {
    uid:'r' + (S.relicSeq++),
    name:pick(RELIC_BASE[slot]),
    slot, rarity, stats, equippedBy:null
  };
  S.relics.push(relic);
  return relic;
}

function showVictory(){
  if(!B) return;
  if(B.mode === 'abyss'){ showAbyssVictory(); return; }
  const g = B.gate;
  const first = !S.cleared[g.id];
  let gems = Math.round(g.gems * (first ? 2 : 1));
  let ether = Math.round(g.ether * (first ? 2 : 1)) + B.kills * 10;

  const par = { E:6, D:8, C:10, B:12, A:14, S:20 }[g.rank] || 12;
  const lost = 4 - aliveAllies().length;
  let rank = 'B';
  if(B.turn <= Math.ceil(par * .7) && lost === 0) rank = 'S';
  else if(B.turn <= par) rank = 'A';
  if(rank === 'S'){ gems += Math.round(g.gems * .25); ether += Math.round(g.ether * .25); }

  S.gems += gems;
  S.ether += ether;
  S.cleared[g.id] = true;
  const prevRank = S.ranks[g.id];
  const rankOrder = { B:1, A:2, S:3 };
  if(!prevRank || rankOrder[rank] > rankOrder[prevRank]) S.ranks[g.id] = rank;
  S.clears = (S.clears || 0) + 1;

  const drops = [];
  drops.push(rollRelicDrop(g.rank, first));
  if(first && (g.rank === 'A' || g.rank === 'S')) drops.push(rollRelicDrop(g.rank, true));
  else if(Math.random() < .35) drops.push(rollRelicDrop(g.rank, false));

  saveGame(); renderRes();

  const nextGate = GATES[GATES.findIndex(x => x.id === g.id) + 1];
  const dropHtml = drops.map(d => `
    <div class="drop-card">
      <div class="dc-ico" style="color:${RELIC_SPEC[d.rarity].color};border:1px solid ${RELIC_SPEC[d.rarity].color}55;background:rgba(255,255,255,.04)">${d.slot === 'weapon' ? 'WPN' : 'CORE'}</div>
      <div style="flex:1">
        <div class="dc-name">${d.name}<span class="dc-rar" style="color:${RELIC_SPEC[d.rarity].color}">${d.rarity}</span></div>
        <div class="dc-stat">${relicStatText(d)}</div>
      </div>
      <button class="btn btn-sm btn-ghost" data-quickequip="${d.uid}">장착</button>
    </div>`).join('');

  openModal({
    title:'',
    cls:'',
    body:`
      <div class="result-hero">
        <div class="rank-stamp rank-${rank}">${rank}</div>
        <div class="rh-title">작전 성공</div>
        <div class="rh-sub">${g.rank}급 · ${g.name} · ${B.turn}턴${lost ? ` · 손실 ${lost}기` : ' · 무손실'}</div>
      </div>
      <div class="reward-row">
        <div class="reward-cell"><span>차원석</span><b style="color:#8fe6ff">+${fmt(gems)}</b></div>
        <div class="reward-cell"><span>에테르</span><b style="color:#c0a4ff">+${fmt(ether)}</b></div>
        <div class="reward-cell"><span>처치</span><b>${B.kills}</b></div>
      </div>
      ${first ? `<div style="text-align:center;font-size:11px;color:#f2c979;letter-spacing:.1em;margin-top:6px">첫 클리어 보너스 적용</div>` : ''}
      ${rank === 'S' ? `<div style="text-align:center;font-size:11px;color:#8dffce;letter-spacing:.08em;margin-top:4px">S 랭크 보너스 · 차원석/에테르 +25%</div>` : ''}
      ${dropHtml}
      <div style="font-size:11px;color:var(--dim);margin-top:14px;line-height:1.7">획득한 유물은 [유물] 탭에서 확인할 수 있습니다.</div>
    `,
    foot:`
      <button class="btn btn-ghost" id="mToLobby">로비로</button>
      <button class="btn btn-ghost" id="mRetry">재도전</button>
      ${nextGate ? `<button class="btn btn-primary" id="mNext">다음 게이트 · ${nextGate.rank}</button>` : `<button class="btn btn-gold" id="mAbyssGo">심연 도전</button>`}
    `,
    onMount(m, close){
      m.querySelectorAll('[data-quickequip]').forEach(b => {
        b.onclick = () => {
          const r = relicById(b.dataset.quickequip);
          if(!r) return;
          close();
          openRelicTargetPicker(r);
        };
      });
      m.querySelector('#mToLobby').onclick = () => { close(); exitBattle(); };
      m.querySelector('#mRetry').onclick = () => {
        close();
        const gid = B.gateId;
        setTimeout(() => startBattle(gid), 60);
      };
      const nx = m.querySelector('#mNext');
      if(nx) nx.onclick = () => { close(); const id = nextGate.id; setTimeout(() => startBattle(id), 60); };
      const ab = m.querySelector('#mAbyssGo');
      if(ab) ab.onclick = () => { close(); openAbyssDetail(); };
    }
  });
}

function showAbyssVictory(){
  const w = B.wave;
  const gems = Math.round(90 + w * 50);
  const ether = Math.round(70 + w * 38);
  S.gems += gems; S.ether += ether;
  B.abyssTotal.gems += gems; B.abyssTotal.ether += ether;
  if(w > (S.abyssBest || 0)) S.abyssBest = w;
  let drops = [];
  if(Math.random() < .5){
    const rank = w >= 15 ? 'S' : w >= 10 ? 'A' : w >= 6 ? 'B' : w >= 3 ? 'C' : 'D';
    drops.push(rollRelicDrop(rank, false));
    B.abyssTotal.relics.push(drops[0]);
  }
  saveGame(); renderRes();

  const dropHtml = drops.map(d => `<div class="drop-card">
      <div class="dc-ico" style="color:${RELIC_SPEC[d.rarity].color};border:1px solid ${RELIC_SPEC[d.rarity].color}55;background:rgba(255,255,255,.04)">${d.slot === 'weapon' ? 'WPN' : 'CORE'}</div>
      <div style="flex:1"><div class="dc-name">${d.name}<span class="dc-rar" style="color:${RELIC_SPEC[d.rarity].color}">${d.rarity}</span></div>
      <div class="dc-stat">${relicStatText(d)}</div></div>
    </div>`).join('');

  openModal({
    title:'',
    body:`
      <div class="result-hero">
        <div class="rh-title">WAVE ${w} 돌파</div>
        <div class="rh-sub">심연의 균열 · 최고 기록 ${S.abyssBest}</div>
      </div>
      <div class="reward-row">
        <div class="reward-cell"><span>차원석</span><b style="color:#8fe6ff">+${fmt(gems)}</b></div>
        <div class="reward-cell"><span>에테르</span><b style="color:#c0a4ff">+${fmt(ether)}</b></div>
        <div class="reward-cell"><span>누적</span><b>${B.abyssTotal.gems + B.abyssTotal.ether}</b></div>
      </div>
      ${dropHtml}
      <div style="text-align:center;font-size:11.5px;color:#a9b6d2;margin-top:14px">다음 웨이브에서 모든 아군이 최대 체력의 75%로 정비되고 스킬 쿨타임이 초기화됩니다.</div>
    `,
    foot:`<button class="btn btn-ghost" id="mAbyssOut">귀환</button>
      <button class="btn btn-primary" id="mAbyssNext">WAVE ${w + 1} 도전</button>`,
    onMount(m, close){
      m.querySelector('#mAbyssOut').onclick = () => { close(); exitBattle(); };
      m.querySelector('#mAbyssNext').onclick = () => { close(); nextAbyssWave(); };
    }
  });
}

function nextAbyssWave(){
  B.over = false;
  B.busy = true;
  B.wave++;
  B.turn = 1;
  B.phase = 'ally';
  B.telegraph = null;
  B.kills = 0; // 웨이브별
  B.units = [];
  unitEls.forEach(d => d.remove());
  unitEls.clear();
  $('#popupLayer').innerHTML = '';
  // 아군 체력 25% 회복, 사망자 30% 복귀
  const squad = S.squad.filter(id => S.roster[id]).slice(0, 4);
  B.units = [];
  spawnWave();
  B.units.filter(u => u.side === 'ally').forEach((u, i) => {
    u.hp = Math.round(u.maxHp * (u.dead ? .3 : .75));
    u.dead = false;
    u.buffs = []; u.shield = 0; u.acted = false;
    u.skills.forEach(s => s.cdLeft = 0);
  });
  B.busy = false;
  logBattle(`— WAVE ${B.wave} —`, 'turn');
  renderAll();
  bannerToast(`WAVE ${B.wave}`);
  if(B.auto) setTimeout(autoPlayerTurn, 500);
}

function showDefeat(){
  if(!B) return;
  openModal({
    title:'',
    body:`
      <div class="result-hero lose">
        <div class="rh-title">작전 실패</div>
        <div class="rh-sub">${B.mode === 'abyss' ? 'WAVE ' + B.wave + ' · 심연의 균열' : B.gate.rank + '급 · ' + B.gate.name}</div>
      </div>
      <div style="text-align:center;font-size:12px;color:#a9b6d2;line-height:1.9;margin:20px 0">
        아군이 전멸했습니다.<br>헌터를 성장시키고 유물을 장착한 뒤 다시 도전하세요.
      </div>
      ${B.mode === 'abyss' ? `<div style="text-align:center;font-size:11.5px;color:#f2c979;margin-bottom:10px">획득한 보상은 유지됩니다 · 차원석 +${fmt(B.abyssTotal.gems)}, 에테르 +${fmt(B.abyssTotal.ether)}</div>` : ''}
    `,
    foot:`<button class="btn btn-ghost" id="mOut2">로비로</button><button class="btn btn-primary" id="mRetry2">재도전</button>`,
    onMount(m, close){
      m.querySelector('#mOut2').onclick = () => { close(); exitBattle(); };
      m.querySelector('#mRetry2').onclick = () => {
        close();
        const gid = B.gateId;
        setTimeout(() => startBattle(gid), 60);
      };
    }
  });
}

function exitBattle(){
  B = null;
  unitEls.forEach(d => d.remove());
  unitEls.clear();
  hideTooltip();
  showScreen('lobby');
  renderRes();
  renderLobby();
}

/* ═════════════ 브라우저 이벤트 ═════════════ */
function bindBattleUI(){
  const board = $('#board');
  board.onclick = (e) => {
    if(!B) return;
    const t = e.target.closest('.tile');
    if(t) onTileClick(+t.dataset.r, +t.dataset.c);
  };
  board.onmousemove = (e) => hoverBoard(e);
  board.onmouseleave = () => { B.hoverUnit = null; B.hoverPath = null; hideTooltip(); renderRanges(); };
  $('#btnAuto').onclick = () => {
    if(!B) return;
    B.auto = !B.auto;
    Audio2.sfx('ui');
    updateHud();
    toast(B.auto ? '자동 전투 ON' : '자동 전투 OFF', B.auto ? 'gold' : null);
    if(B.auto && B.phase === 'ally'){
      if(B.busy) setTimeout(autoPlayerTurn, 420);
      else autoPlayerTurn();
    }
  };
  $('#btnSpeed').onclick = () => {
    if(!B) return;
    B.speed = B.speed === 1 ? 2 : B.speed === 2 ? 3 : 1;
    Audio2.sfx('ui');
    updateHud();
  };
  $('#btnMute').onclick = () => toggleSound();
  const hb = $('#btnHelpBattle'); if(hb) hb.onclick = openHelp;
  $('#btnRetreat').onclick = () => {
    if(!B) return;
    openModal({
      title:'후퇴', cls:'narrow',
      body:`<p style="font-size:12.5px;color:#b3c0da;line-height:1.8">전투를 포기하고 로비로 돌아갑니다.<br>이번 전투의 보상은 사라집니다.</p>`,
      foot:`<button class="btn btn-ghost" data-close>계속 전투</button><button class="btn btn-danger" id="mRetreat">후퇴</button>`,
      onMount(m, close){ m.querySelector('#mRetreat').onclick = () => { close(); exitBattle(); }; }
    });
  };
  document.onkeydown = (e) => {
    if(!B) return;
    if(e.key === 'Escape'){
      if(B.aim){ B.aim = null; renderRanges(); renderActionBar(); }
      else if(B.sel){ B.sel = null; renderAll(); }
      return;
    }
    if(B.busy || B.over || B.phase !== 'ally') return;
    if(e.key === '1' && B.sel){ e.preventDefault(); setAim(0); return; }
    if(e.key === '2' && B.sel){ e.preventDefault(); setAim(1); return; }
    if(e.key === 'Tab'){
      e.preventDefault();
      const list = aliveAllies().filter(a => !a.acted);
      if(!list.length) return;
      const idx = list.findIndex(a => a.uid === B.sel);
      const nx = list[(idx + 1) % list.length];
      B.sel = nx.uid; B.aim = null; hideTooltip(); renderAll();
      return;
    }
    if(e.key === ' '){
      e.preventDefault();
      if(B.aim) return;
      if(B.sel){
        const u = unitByUid(B.sel);
        if(u && !u.acted){ u.acted = true; B.sel = null; Audio2.sfx('click'); renderAll(); maybeAutoNext(false); }
      } else {
        endPlayerTurn();
      }
    }
  };
}

function hoverBoard(e){
  if(!B) return;
  const rect = $('#board').getBoundingClientRect();
  const x = (e.clientX - rect.left) / rect.width;
  const y = (e.clientY - rect.top) / rect.height;
  const c = Math.floor(x * COLS), r = Math.floor(y * ROWS);
  const u = unitAt(r, c);
  if(u){
    B.hoverUnit = u.uid;
    showTooltip(e, u);
    B.hoverPath = null;
  } else {
    B.hoverUnit = null;
    const sel = B.sel ? unitByUid(B.sel) : null;
    if(sel && !sel.acted && !B.aim){
      const info = reachable(sel).get(key(r, c));
      B.hoverPath = (info && info.stop && (r !== sel.r || c !== sel.c)) ? (pathTo(sel, r, c) || null) : null;
    } else B.hoverPath = null;
    hideTooltip();
  }
  renderRanges();
}

function showTooltip(ev, u){
  const tip = $('#tooltip');
  if(!tip) return;
  const sel = B.sel ? unitByUid(B.sel) : null;
  let html = '';
  const tag = sel && sel.side !== u.side ? elemTag(sel.elem, u.elem) : 'neutral';
  if(sel && sel.side !== u.side && !sel.acted){
    const sk = B.aim ? sel.skills[B.aim.skill] : sel.skills[0];
    const inR = inRange(sel, u, sk);
    const pv = previewDamage(sel, u, sk);
    html = `
      <div class="tt-head">
        <span class="tt-name">${u.name}${u.boss ? ' <span style="font-size:9px;color:#ff8fa8">BOSS</span>' : ''}</span>
        <span class="tt-hp">${fmt(Math.max(0, u.hp))} / ${fmt(u.maxHp)}</span>
      </div>
      <div class="tt-row"><span>상성</span><b class="${tag === 'weak' ? 'weak' : tag === 'resist' ? 'resist' : ''}">${tag === 'weak' ? 'WEAK ×1.5' : tag === 'resist' ? 'RESIST ×0.7' : 'NEUTRAL'}</b></div>
      <div class="tt-sep"></div>
      <div class="tt-row"><span>${sk.name}</span><b>${inR ? fmt(pv.dmg) : '사거리 밖'}</b></div>
      ${inR ? `<div class="tt-row"><span>치명타 시</span><b>${fmt(pv.critDmg)}</b></div>` : ''}
      ${inR && pv.kill ? `<div class="tt-row"><span>결과</span><b class="kill">처치 가능</b></div>` : ''}
      <div class="tt-row"><span>반격</span><b class="${pv.canCounter && inR ? '' : ''}">${inR && pv.canCounter ? fmt(pv.counter) : '없음'}</b></div>
      ${u.boss ? `<div class="tt-foot">보스 · 다음 턴 예고 공격에 주의</div>` : ''}
    `;
  } else {
    html = `
      <div class="tt-head">
        <span class="tt-name">${u.name}</span>
        <span class="tt-hp">${fmt(Math.max(0, u.hp))} / ${fmt(u.maxHp)}</span>
      </div>
      <div class="tt-row"><span>속성</span><b class="e-${u.elem}">${ELEMS[u.elem].name}</b></div>
      <div class="tt-row"><span>공격 / 방어</span><b>${fmt(u.atk)} / ${fmt(u.def)}</b></div>
      <div class="tt-row"><span>이동 / 사거리</span><b>${movOf(u)} / ${u.rng}</b></div>
      ${u.boss ? `<div class="tt-foot">보스 — 예고 공격은 붉은 타일에 표시됩니다.</div>` : ''}
    `;
  }
  tip.innerHTML = html;
  tip.classList.add('show');
  const w = tip.offsetWidth, h = tip.offsetHeight;
  let x = ev.clientX + 18, y = ev.clientY - h / 2;
  if(x + w > window.innerWidth - 12) x = ev.clientX - w - 18;
  y = clamp(y, 12, window.innerHeight - h - 12);
  tip.style.left = x + 'px';
  tip.style.top = y + 'px';
}
function hideTooltip(){
  const tip = $('#tooltip');
  if(tip) tip.classList.remove('show');
}
/* ═══════════════════════════════════════════════════════════════════
   부트스트랩
   ═══════════════════════════════════════════════════════════════════ */
function bindLobby(){
  $$('#tabs .tab').forEach(b => {
    b.onclick = () => { Audio2.sfx('ui'); switchTab(b.dataset.tab); };
  });
  $('#btnSound').onclick = () => toggleSound();
  const bh = $('#btnHelp'); if(bh) bh.onclick = openHelp;
  $('#btnHome').onclick = () => {
    saveGame();
    openModal({
      title:'타이틀로', cls:'narrow',
      body:`<p style="font-size:12.5px;color:#b3c0da;line-height:1.8">타이틀 화면으로 돌아갑니다.<br>진행 상황은 자동 저장되어 있습니다.</p>`,
      foot:`<button class="btn btn-ghost" data-close>취소</button><button class="btn btn-primary" id="mHome">타이틀</button>`,
      onMount(m, close){
        m.querySelector('#mHome').onclick = () => {
          close(); saveGame(); initTitle(); showScreen('title');
        };
      }
    });
  };
}

function init(){
  Ambient.init($('#ambient'));
  loadGame();
  initTitle();
  bindLobby();
  soundLabel();
  Audio2.setMuted(S.muted);

  window.addEventListener('resize', () => {
    if(B && document.body.dataset.screen === 'battle'){ fitBoard(); FX.resize(); }
  });
  window.addEventListener('beforeunload', () => { saveGame(); });
  document.addEventListener('visibilitychange', () => { if(document.hidden) saveGame(); });
  document.addEventListener('contextmenu', e => { if(e.target.closest && e.target.closest('#board')) e.preventDefault(); });
  document.addEventListener('keydown', e => {
    if(e.key === 'Escape' && $('#modalRoot').classList.contains('show')) closeModal();
  });
  // 첫 상호작용 시 오디오 활성화
  const unlockAudio = () => { Audio2.unlock(); document.removeEventListener('pointerdown', unlockAudio); };
  document.addEventListener('pointerdown', unlockAudio);

  showScreen('title');
}

/* 디버그용 핸들 (개발 · 자동 테스트) */
window.GB = {
  get state(){ return S; },
  get battle(){ return B; },
  startBattle, doSummon, makeRelic, statsOf, levelUp, awaken, switchTab,
  onUnitClick, onTileClick, reachable, autoPlayerTurn, saveGame, hasSave,
  showVictory: () => showVictory(), previewDamage, calcDamage, RELIC_SPEC,
  HUNTERS, ENEMIES, GATES, audio: Audio2,
  telegraph: (u) => setBossTelegraph(u), strike: (u) => bossTelegraphStrike(u), onDefeat: () => onDefeat(), onVictory: () => onVictory(),
  render: () => renderAll(), equipRelic: (h, uidStr) => { const r = relicById(uidStr); if (r) { const cur = S.relics.find(x => x.equippedBy === h && x.slot === r.slot); if (cur) cur.equippedBy = null; r.equippedBy = h; saveGame(); } }
};

if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
