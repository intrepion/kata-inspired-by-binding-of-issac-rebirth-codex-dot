'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');

function app() {
 const elements = new Map(), events = new Map(), labels = [];
 const canvas = new Proxy({ fillText(text) { labels.push(text); } }, {
  get: (object, key) => object[key] ?? (() => {}),
 });
 const element = (id) => {
  if (!elements.has(id)) elements.set(id, {
   checked: false, hidden: false, open: false, value: '', handlers: {},
   classList: { add() {}, remove() {} }, focus() {},
   addEventListener(name, fn) { this.handlers[name] = fn; },
   querySelector(child) { return element(id + ' ' + child); },
   getContext() { return canvas; },
  });
  return elements.get(id);
 };
 const context = vm.createContext({
  document: { querySelector: element },
  window: { addEventListener: (name, fn) => events.set(name, fn) },
  localStorage: { getItem: () => null, setItem() {} },
  requestAnimationFrame() {},
  HTMLButtonElement: class {},
  HTMLInputElement: class {},
 });
 const run = (source, filename) => vm.runInContext(source, context, {filename, timeout: 3000});
 for (const name of ['core.js', 'game.js']) run(readFileSync(name, 'utf8'), name);
 element('#seed-input').value = 'SCENARIO-TEST';
 element('#start').handlers.click();
 const key = (name, repeat = false) => {
  events.get('keydown')({key: name, repeat, preventDefault() {}});
  events.get('keyup')({key: name});
 };
 const snapshot = (code) => JSON.parse(run('JSON.stringify(' + code + ')'));
 return {run, key, snapshot, labels, event: (name) => events.get(name)()};
}

test('unaffordable treasure and full health leave drops available, while eligible pickups apply once', () => {
 const {run, snapshot} = app();
 run(`game.current=room('shop',0,0);
  Object.assign(game.player,{x:480,y:320,hp:6,maxHp:6,coins:0});
  game.current.drops=[{type:'heart',x:480,y:320},{type:'upgrade',item:'damage',price:3,x:480,y:320}];
  update(.01);`);
 assert.deepEqual(snapshot('game.current.drops.map(d=>d.type)'), ['heart','upgrade']);
 assert.equal(run('game.message'), 'NOT ENOUGH COINS');
 run('game.player.hp=4;game.player.coins=3;update(.01);');
 assert.deepEqual(snapshot('[game.player.hp,game.player.coins,game.player.damage,game.current.drops.length]'), [6,0,5,0]);
 run(`game.player.hp=2; game.player.maxHp=2;
  game.current.drops=[{type:'upgrade',item:'blood',heartCost:1,x:480,y:320}];update(.01);`);
 assert.equal(run('game.message'), 'NEED MORE HEALTH');
 assert.equal(run('game.current.drops.length'), 1);
 assert.equal(run('game.bargainTaken'), false);
});

test('chest eligibility preserves keys and offers the selected golden reward', () => {
 const {run, snapshot} = app();
 run(`game.current=room('start',0,0);
  Object.assign(game.player,{x:480,y:320,keys:0});
  game.current.drops=[{type:'goldChest',x:480,y:320}];update(.01);`);
 assert.equal(run('game.message'), 'NEED A KEY');
 assert.deepEqual(snapshot('game.current.drops.map(d=>d.type)'), ['goldChest']);
 run('game.player.keys=1;random=()=>.55;update(.01);');
 assert.equal(run('game.player.keys'), 0);
 assert.deepEqual(snapshot('game.current.drops.map(d=>d.type)'), ['upgrade']);
 assert.equal(run('typeof game.current.drops[0].item'), 'string');
 run(`game.current.drops=[{type:'redChest',x:480,y:320}];random=()=>.8;update(.01);`);
 assert.equal(run('game.current.clear'), false);
 assert.equal(run('game.message'), 'AN AMBUSH');
 assert.equal(run('game.current.enemies.length'), 2);
});

test('switching active items or consumables preserves the previous item and prevents immediate repickup', () => {
 const {run, key, snapshot} = app();
 run(`game.current=room('start',0,0);
  Object.assign(game.player,{x:480,y:320,active:'patchwork',charge:1,consumable:{type:'card',effect:'fool'}});
  game.current.drops=[{type:'active',item:'fury',x:480,y:320},{type:'pill',effect:'health up',x:480,y:320}];
  update(.01);update(.02);`);
 assert.deepEqual(snapshot('[game.player.active,game.player.charge,game.player.consumable]'), ['fury',3,{type:'pill',effect:'health up'}]);
 assert.deepEqual(snapshot('game.current.drops.map(d=>d.item??d.effect)'), ['patchwork','fool']);
 key(' ', true);
 assert.equal(run('game.player.charge'), 3);
 key(' ');
 assert.deepEqual(snapshot('[game.player.roomDamage,game.player.charge]'), [2,0]);
 key('q');
 assert.deepEqual(snapshot('[game.player.hp,game.player.maxHp,game.player.consumable]'), [8,8,null]);
});

test('consumables are inert while paused and apply their effect only once after resuming', () => {
 const {run,key,snapshot} = app();
 run(`game.current=room('start',0,0);game.player.consumable={type:'pill',effect:'speed up'};`);
 key('p');
 key('q');
 assert.deepEqual(snapshot('[game.player.speed,game.player.consumable.effect]'), [190,'speed up']);
 key('p');
 key('q');
 key('q');
 assert.deepEqual(snapshot('[game.player.speed,game.player.consumable]'), [215,null]);
 run(`Object.assign(game.player,{hp:2,maxHp:4,shields:[],consumable:{type:'pill',effect:'health down'}});`);
 key('q');
 assert.deepEqual(snapshot('[game.player.hp,game.player.maxHp]'), [2,2]);
 run(`game.player.consumable={type:'card',effect:'death'};
  game.current.enemies=[enemy('chaser',400,260),enemy('burrower',450,260)];game.current.enemies[1].phase='buried';`);
 const before=snapshot('game.current.enemies.map(e=>e.hp)');
 key('q');
 assert.deepEqual(snapshot('game.current.enemies.map(e=>e.hp)'), [before[0]-40,before[1]]);
});

test('full containers and charged items leave useful drops until capacity becomes available', () => {
 const {run,snapshot} = app();
 run(`game.current=room('start',0,0);
  Object.assign(game.player,{x:480,y:320,hp:6,maxHp:24,charge:3,bombs:0,keys:0,coins:0});
  game.current.drops=['soul','black','battery','bomb','key','coin'].map(type=>({type,x:480,y:320}));
  update(.01);`);
 assert.deepEqual(snapshot('[game.player.bombs,game.player.keys,game.player.coins]'), [1,1,1]);
 assert.deepEqual(snapshot('game.current.drops.map(d=>d.type)'), ['soul','black','battery']);
 run('game.player.maxHp=20;game.player.charge=1;update(.01);');
 assert.deepEqual(snapshot('game.player.shields'), [{kind:'soul',hp:2},{kind:'black',hp:2}]);
 assert.equal(run('game.player.charge'), 2);
 assert.equal(run('game.current.drops.length'), 0);
});

test('room captions distinguish loot, unlock choices, and exits in the authored draw loop', () => {
 const {run,labels} = app();
 run(`for(const type of ['curse','challenge','deal','sanctuary']){
   const r=room(type,0,0);game.current=r;r.clear=false;
   r.doors={left:{type:'curse',locked:true},right:{type:'shop'},up:{type:'boss'},down:{type:'normal'}};
   r.dealRoom={type:'deal'};
   r.drops=['chest','goldChest','redChest','challengeChest','hatch','victory','dealPortal','dealExit','active']
    .map((kind,i)=>({type:kind,x:140+i*70,y:290,...(kind==='active'?{item:'fury'}:kind==='challengeChest'?{item:'rate'}:{})}));
   draw();
  }`);
 for(const label of ['·','⚿','?','⚔','↓','✦','◇','↑','×','BARGAIN','FURY TOME · 3/3','TAKE RATE · 3 WAVES']){
  assert.ok(labels.includes(label), label);
 }
});

test('a distant blast does not reveal a hidden door but the adjacent one opens it in both directions', () => {
 const {run} = app();
 run(`game.current=room('start',0,0);
  globalThis.secretFixture=room('secret',1,0);
  game.current.hiddenDoors.right=secretFixture;secretFixture.hiddenDoors.left=game.current;
  Object.assign(game.player,{x:480,y:320,bombs:2});
  game.bombs=[{x:480,y:320,t:.01}];update(.02);`);
 assert.equal(run('!!game.current.hiddenDoors.right'), true);
 assert.equal(run('!!game.current.doors.right'), false);
 run('game.bombs=[{x:830,y:320,t:.01}];update(.02);');
 assert.equal(run('game.current.doors.right===secretFixture'), true);
 assert.equal(run('secretFixture.doors.left===game.current'), true);
 assert.equal(run('!!game.current.hiddenDoors.right||!!secretFixture.hiddenDoors.left'), false);
});

test('diagonal movement resolves each axis separately and simultaneous firing prefers horizontal aim', () => {
 const {run, snapshot} = app();
 run(`game.current=room('start',0,0);
  game.current.rocks=[{x:520,y:320,hp:1}];
  Object.assign(game.player,{x:480,y:320,wisp:true,orbit:true,shot:0,wispShot:0});
  keys.add('d');keys.add('w');keys.add('arrowleft');keys.add('arrowup');update(.01);keys.clear();draw();`);
 assert.equal(run('game.player.x'),480,'the horizontal axis is blocked by the nearby rock');
 assert.ok(run('game.player.y')<320,'vertical movement still succeeds');
 assert.deepEqual(snapshot('game.shots.map(s=>[Math.sign(s.dx),s.dy,!!s.familiar])'),[[-1,0,false],[-1,0,true]]);
 run(`game.current.rocks=[];game.shots=[];
  game.player.shot=1;game.player.wispShot=0;
  keys.add('a');keys.add('arrowleft');keys.add('arrowdown');update(.01);keys.clear();`);
 assert.ok(run('game.player.x')<480);
 assert.deepEqual(snapshot('game.shots.map(s=>[Math.sign(s.dx),s.dy,!!s.familiar])'),[[-1,0,true]]);
});

test('stage enemies keep their distinct timing and shot patterns in the game loop', () => {
 const {run,snapshot} = app();
 run(`game.current=room('start',0,0);game.player.x=650;game.player.y=480;
  globalThis.dashFixture=enemy('charger',280,220);dashFixture.phase='rush';dashFixture.phaseTime=0;
  globalThis.burrowFixture=enemy('burrower',220,320);burrowFixture.phase='up';burrowFixture.phaseTime=0;
  game.current.enemies=[dashFixture,burrowFixture];update(.01);`);
 assert.deepEqual(snapshot('[dashFixture.phase,dashFixture.phaseTime,burrowFixture.phase,burrowFixture.phaseTime]'), ['up',1.25,'buried',1.2]);
 for(const [type, count, delay] of [['boss',8,1.6],['spitter',1,2.1],['fan',3,2.1]]){
  run(`game.shots=[];globalThis.shooterFixture=enemy(${JSON.stringify(type)},380,320);
    shooterFixture.t=0;game.current.enemies=[shooterFixture];update(.01);draw();`);
  assert.equal(run('game.shots.length'),count,type);
  assert.ok(run('game.shots.every(s=>s.enemy)'),type);
  assert.equal(run('shooterFixture.t'),delay,type);
 }
});

test('in-game shot tiles expire or rebound at walls, and the renderer handles a dark health frame', () => {
 const {run,labels,snapshot} = app();
 run(`game.current=room('start',0,0);game.current.rocks=[{x:380,y:320,hp:1}];
  fire(380,320,0,0,false,3.5);game.shots.at(-1).hitEnemies=[];
  fire(480,106,0,-250,false,3.5);Object.assign(game.shots.at(-1),{bounces:1,hitEnemies:[],spectral:true});
  fire(869,310,250,0,true);update(.02);`);
 assert.deepEqual(snapshot('game.shots.map(s=>[s.dy,s.bounces,s.x,s.y])'), [[250,0,480,105]]);
 run(`Object.assign(game.player,{hp:5,iframes:.2});game.messageTime=0;
  const bossRoom=room('boss',1,0),treasureRoom=room('treasure',0,1);
  bossRoom.visited=treasureRoom.visited=true;game.rooms.push(bossRoom,treasureRoom);
  globalThis.bossDraw=enemy('boss',500,300);bossDraw.hit=.1;
  game.current.enemies=[bossDraw];game.current.drops=[{type:'upgrade',item:'damage',x:600,y:400}];draw();`);
 assert.ok(labels.includes('♥♥◐'));
 assert.ok(labels.includes('DAMAGE'));
 assert.ok(!labels.includes('PAUSED'));
});

test('a locked room rejects entry without a key and reveals the deeper-secret entry caption', () => {
 const {run} = app();
 run(`game.current=room('start',0,0);globalThis.deeper=room('superSecret',1,0);deeper.locked=true;
  game.current.doors.right=deeper;Object.assign(game.player,{x:854,y:320,keys:0});update(.01);`);
 assert.equal(run('game.current.type'), 'start');
 assert.equal(run('game.message'), 'NEED A KEY');
 run('game.player.keys=1;update(.01);');
 assert.equal(run('game.current===deeper'), true);
 assert.equal(run('game.player.keys'), 0);
 assert.equal(run('game.message'), 'A DEEPER SECRET');
});

test('a bell and a shield burst affect exposed enemies but not a buried one', () => {
 const {run,key,snapshot} = app();
 run(`game.current=room('start',0,0);
  Object.assign(game.player,{active:'bell',charge:4,shields:[{kind:'black',hp:1}]});
  game.current.enemies=[enemy('boss',360,270),enemy('burrower',405,270)];
  game.current.enemies[1].phase='buried';`);
 const before=snapshot('game.current.enemies.map(e=>e.hp)');
 key(' ');
 assert.deepEqual(snapshot('game.current.enemies.map(e=>e.hp)'), [before[0]-25,before[1]]);
 run('hurtPlayer();');
 assert.deepEqual(snapshot('game.current.enemies.map(e=>e.hp)'), [before[0]-65,before[1]]);
 assert.equal(run('game.player.hp'),6);
 assert.equal(run('game.player.shields.length'),0);
});

test('the healthy red chest yields two separated soul-heart pickups, and both random consumable rewards can be collected', () => {
 const {run,snapshot} = app();
 run(`game.current=room('start',0,0);
  game.current.drops=[{type:'redChest',x:480,y:320}];random=()=>.1;update(.01);`);
 assert.deepEqual(snapshot('game.current.drops.map(d=>[d.type,d.x,d.y])'),
  [['soul',435,385],['soul',480,385]]);
 for(const [selector,kind] of [[.1,'card'],[.8,'pill']]){
  run(`game.current=room('normal',0,0);game.player.x=150;game.player.y=450;
   globalThis.rewardNumbers=[.9,.9,.1,${selector},.2];random=()=>rewardNumbers.shift()??.1;
   update(.01);`);
  assert.ok(run(`game.current.drops.some(d=>d.type===${JSON.stringify(kind)})`));
  run(`{let reward=game.current.drops.find(d=>d.type===${JSON.stringify(kind)});
   Object.assign(game.player,{x:reward.x,y:reward.y,swapDelay:0,consumable:null});update(.01);}`);
  assert.equal(run('game.player.consumable.type'),kind);
 }
});

for(const [source,setup] of Object.entries({
 contact:`game.current.enemies=[enemy('chaser',game.player.x,game.player.y)];`,
 shot:`fire(game.player.x,game.player.y,0,0,true);`,
 blast:`game.bombs=[{x:game.player.x,y:game.player.y,t:0}];`,
 door:`game.current.doors.right=room('curse',1,0);game.player.x=854;`,
})){
 test(`a final half-heart lost to ${source} ends the frame cleanly`,()=>{
  const {run,event}=app();
  run(`game.current=room('start',0,0);game.player.hp=1;game.player.shields=[];
   globalThis.playerFixture=game.player;${setup}update(.01);`);
  assert.equal(run('game'),null);
  assert.equal(run('playerFixture.hp'),0);
  assert.equal(run('overlay.querySelector("h2").textContent'),'The descent ends.');
  run('update(.01); draw();');
  event('blur');
  assert.equal(run('game'),null);
 });
}

test('a denied profile write only grants the unlocked profile for the current session', () => {
 const {run} = app();
 run(`localStorage.setItem=()=>{throw Error('storage disabled');};
  game.customSeed=false;game.floor=4;game.current=room('boss',0,0);
  Object.assign(game.player,{x:150,y:430});update(.01);`);
 assert.equal(run('profiles.scout'),true);
 assert.match(run('unlockStatus.textContent'), /will not persist after reload/);
 assert.equal(run('loadProfile("scout")'),false);
});

test('a nearby in-game explosion removes an obstacle and reduces an exposed enemy’s health', () => {
 const {run} = app();
 run(`game.current=room('start',0,0);
  Object.assign(game.player,{x:710,y:450});
  globalThis.targetFixture=enemy('boss',400,270); game.current.enemies=[targetFixture];
  game.current.rocks=[{x:400,y:250,hp:1},{x:520,y:300,hp:1}];
  globalThis.healthBefore=targetFixture.hp;game.bombs=[{x:410,y:275,t:0}];update(.01);`);
 assert.equal(run('targetFixture.hp'),run('healthBefore')-25);
 assert.equal(run('game.current.rocks.length'),1);
 assert.equal(run('game.player.hp'),6);
});

test('a shield-only player keeps the shield when a health-down pill changes containers', () => {
 const {run,key,snapshot} = app();
 run(`Object.assign(game.player,{hp:0,maxHp:2,shields:[{kind:'soul',hp:2}],
  consumable:{type:'pill',effect:'health down'}});`);
 key('q');
 assert.deepEqual(snapshot('[game.player.hp,game.player.maxHp,game.player.shields]'),[0,2,[{kind:'soul',hp:2}]]);
});

test('unchecking a starting profile does not clear another checkbox', () => {
 const {run} = app();
 run(`unlockSelect.checked=true;profileSelects.scout.checked=false;
  profileSelects.scout.handlers.change();`);
 assert.equal(run('unlockSelect.checked'),true);
 run(`profileSelects.scout.checked=true;profileSelects.scout.handlers.change();`);
 assert.equal(run('unlockSelect.checked'),false);
 assert.equal(run('profileSelects.scout.checked'),true);
});
