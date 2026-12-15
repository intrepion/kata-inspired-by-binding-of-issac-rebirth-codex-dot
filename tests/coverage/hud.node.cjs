'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const {readFileSync}=require('node:fs');
const prepare=file=>readFileSync(file,'utf8');
test('keyboard pause and guide preserve focus and freeze updates; loaded room exposes its item and door labels',()=>{
 const nodes=new Map(),events=new Map(),labels=[];
 let focus='', frame;
 class Button {}
 class Input {}
 const canvas=new Proxy({fillText(text,x,y){labels.push({text,x,y})}},{get:(o,k)=>o[k]??(()=>{})});
 const el=selector=>{
  if(!nodes.has(selector))nodes.set(selector,{
   checked:false,hidden:false,value:'',open:false,handlers:{},
   classList:{add(){},remove(){}},focus(){focus=selector;},
   addEventListener(n,f){this.handlers[n]=f;},
   click(){this.handlers.click?.({currentTarget:this});},
   showModal(){this.open=true;},close(){this.open=false;this.handlers.close?.();},
   querySelector(s){return el(selector+' '+s);},getContext(){return canvas;}
  });
  return nodes.get(selector);
 };
 const context=vm.createContext({
  __coverage__:globalThis.__coverage__??={},document:{querySelector:el},
  window:{addEventListener:(n,f)=>events.set(n,f)},
  localStorage:{getItem:()=>null,setItem(){}},requestAnimationFrame(f){frame=f;},
  HTMLButtonElement:Button,HTMLInputElement:Input,
 });
 const run=code=>vm.runInContext(code,context,{timeout:1000});
 const key=(name,target,repeat=false)=>{let prevented=false;events.get('keydown')({key:name,target,repeat,preventDefault(){prevented=true}});return prevented;};
 const step=t=>{labels.length=0;frame(t);return labels.map(x=>x.text);};
 for(const f of ['core.js','game.js'])run(prepare(f));
 assert.deepEqual(step(0),[]);
 el('#seed-input').value='HUD-REGRESSION';
 el('#start').click();assert.equal(focus,'#game');
 assert.ok(step(16).includes('SEED HUD-REGRESSION'));
 assert.equal(run('game.player.bombs'),1);
 key('e');
 assert.equal(run('game.player.bombs'),0);
 assert.equal(run('game.bombs.length'),1);
 key('e');
 assert.equal(run('game.bombs.length'),1);
 assert.ok(step(24).some(text=>text.includes('● 0')));

 assert.equal(key(' ',new Button()),false,'allow button keyboard activation');
 assert.equal(key('Enter',new Input()),false,'allow input keyboard activation');
 key('p');assert.equal(focus,'#pause-resume');
 assert.equal(el('#pause-reference').hidden,false);
 const pausedAt=run('game.time');
 assert.ok(step(32).includes('PAUSED'));assert.equal(run('game.time'),pausedAt);
 el('#pause-guide').click();assert.equal(el('#guide').open,true);assert.equal(focus,'#guide-close');
 assert.equal(key('ArrowUp'),false,'guide must own keyboard input');
 el('#guide-close').click();assert.equal(focus,'#pause-guide');
 assert.equal(el('#pause-reference').hidden,false);
 el('#pause-resume').click();assert.equal(focus,'#game');
 assert.equal(el('#pause-reference').hidden,true);
 assert.equal(key('ArrowRight'),true);
 assert.ok(!step(48).includes('PAUSED'));assert.ok(run('game.time')>pausedAt);
 events.get('keyup')({key:'ArrowRight'});
 events.get('blur')();assert.ok(step(64).includes('PAUSED'));
 el('#pause-resume').click();
 // Representative deterministic HUD snapshot: labels only, not pixel or browser claims.
 run(`let hudRoom=room('sanctuary',0,0);hudRoom.clear=true;
 hudRoom.doors={left:{type:'boss',locked:true},right:{type:'treasure'},up:{type:'shop'},down:{type:'challenge'}};
 hudRoom.drops=[
 {type:'upgrade',item:'dawn',choice:true,x:300,y:250},
 {type:'upgrade',item:'vigil',heartCost:2,x:350,y:250},
 {type:'active',item:'patchwork',charge:1,price:5,x:400,y:250},
 {type:'challengeChest',item:'damage',x:450,y:250},
 {type:'card',effect:'lovers',x:500,y:250},
 {type:'dealPortal',x:550,y:250}
 ];
 hudRoom.dealRoom={type:'sanctuary'};
 game.current=hudRoom;game.player.consumable={type:'pill',effect:'speed up'};
 game.player.shields=[{kind:'black',hp:1},{kind:'soul',hp:2}];
 draw();`);
 for(const s of ['DAWN HALO · HEALTH + DAMAGE','VIGIL SEAL · SOULS + GUARD','FREE · CHOOSE ONE','♥ ♥ ','◉ 5','TAKE DAMAGE · 3 WAVES','LOVERS','SANCTUARY','Q: PILL · SPEED UP','⚿']){
   assert.ok(labels.some(x=>x.text===s),s);
 }
});
