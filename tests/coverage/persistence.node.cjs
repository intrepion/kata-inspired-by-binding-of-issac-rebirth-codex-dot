'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict'), vm=require('node:vm');
const {readFileSync}=require('node:fs');
const prepare=file=>readFileSync(file,'utf8');
for (const name of ['persistence','profile-persistence']) {
 test('exact '+name+' across recreated app contexts',()=>{
  const makeStorage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};};
  const localStorage=makeStorage(),sessionStorage=makeStorage();
  let requested=false;
  function load(){
   const elements=new Map(),listeners={};
   const element=selector=>{
    if(!elements.has(selector))elements.set(selector,{
     textContent:'', value:'', checked:false, hidden:false, listeners:{},
     classList:{add(){},remove(){},contains(){return false}},
     addEventListener(n,f){this.listeners[n]=f;},
     click(){if(selector.endsWith('-select')){this.checked=!this.checked;this.listeners.change?.();}this.listeners.click?.();},
     focus(){},querySelector:child=>element(selector+' '+child),
     getContext:()=>new Proxy({},{get:(target,key)=>target[key]??(()=>{})}),
    });
    return elements.get(selector);
   };
   const sandbox={
    __coverage__:globalThis.__coverage__??={},document:{querySelector:element},localStorage,sessionStorage,console,
    location:{reload(){requested=true}},
    addEventListener:(type,fn)=>listeners[type]=fn,dispatchEvent:event=>listeners[event.type]?.(event),
    KeyboardEvent:class {constructor(type,options){this.type=type;Object.assign(this,options)} preventDefault(){}},
    requestAnimationFrame(){},HTMLButtonElement:class{},HTMLInputElement:class{},
   };
   sandbox.window=sandbox;
   const context=vm.createContext(sandbox);
   // Fix only the fixture's default run-seed source. The app still uses its own seeded gameplay RNG.
   vm.runInContext('Math.random=()=>0.2718281828',context);
   for(const file of ['core.js','game.js','tests/'+name+'.js'])vm.runInContext(prepare(file),context,{filename:file,timeout:15000});
   return element('#result').textContent;
  }
  assert.equal(load(),'');
  assert.equal(requested,true);
  requested=false;
  assert.match(load(),/^PASS/);
  assert.equal(requested,false);
 });
}
