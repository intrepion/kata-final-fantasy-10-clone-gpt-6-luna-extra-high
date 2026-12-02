const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
let saved=null;
const boot=(get=()=>saved,set=(_,v)=>saved=v)=>{
 const c=vm.createContext({window:{},localStorage:{getItem:get,setItem:set},structuredClone});
 vm.runInContext(fs.readFileSync(require.resolve('./sphere-grid.js'),'utf8'),c,{filename:require.resolve('./sphere-grid.js'),timeout:1000});
 return c.window.Tidewheel;
};
test('progression spends points only once, persists, and preserves per-character art ownership',()=>{
 saved=null;
 let t=boot();
 const first=t.nodes.find(n=>t.isReachable('kael',n.id));
 a.ok(first);
 a.equal(t.activate('kael',first.id),true);
 a.equal(t.activate('kael',first.id),false);
 a.equal(t.character('kael').sp,2);
 for(const n of t.nodes.filter(n=>n.owner==='ilea'))a.equal(t.isReachable('kael',n.id),false);
 t.award();
 t=boot();
 a.equal(t.character('kael').sp,5);
 a.equal(t.character('ilea').sp,6);
 a.equal(t.profile.victories,1);
 a.equal(t.isActive('kael',first.id),true);
 a.match(t.svg('kael',first.id),/is-selected/);
});
test('saved progression augments a clone, preserving templates and preventing duplicate skills',()=>{
 const t=boot(()=>JSON.stringify({version:1,party:{kael:{nodes:['missing','1-1','1-1'],sp:-3},ren:{nodes:[]}},victories:-2}));
 a.equal(t.profile.victories,0);
 a.equal(t.character('kael').sp,0);
 a.equal(t.character('kael').nodes.length,2);
 a.equal(t.isActive('kael',t.starters.kael),true);
 const template={id:'kael',maxHp:100,hp:90,maxMp:30,mp:22,skill:{id:'breakwater'}};
 const unit=t.enhance(template);a.equal(unit.skills.length,1);a.notEqual(unit,template);a.equal(template.skills,undefined);
 const remapped=t.enhance({...template,skill:{}});
 a.equal(remapped.skills[0].id,'basic-kael');a.equal(remapped.skills[1].id,'breakwater');
});
test('storage errors do not prevent progression in memory',()=>{
 const t=boot(()=>{throw Error('storage unavailable');},()=>{throw Error('storage unavailable');});
 a.equal(t.character('ren').sp,3);a.equal(t.describeNode('ren','missing'),null);
 const n=t.nodes.find(n=>t.isReachable('ren',n.id));
 a.equal(t.activate('ren',n.id),true);
 a.equal(t.describeNode('ren',n.id).active,true);
 a.equal(t.character('ren').sp,2);
});
test('Tidewheel applies all nodes as playable rewards without mutating the base character',()=>{
 let t=boot();
 const nodeIds=t.nodes.map(n=>n.id);
 t=boot(()=>JSON.stringify({version:1,victories:0,party:{kael:{nodes:nodeIds,sp:0}}}));
 const template={id:'kael',maxHp:100,hp:90,maxMp:30,mp:22,skill:{id:'base'}};
 const unit=t.enhance(template);
 for(const stat of ['maxHp','maxMp']){
   const sum=t.nodes.reduce((s,n)=>s+(n.reward?.[stat]??0),0);
   a.ok(sum>0);
   a.equal(unit[stat],template[stat]+sum);
   const current=stat==='maxHp'?'hp':'mp';
   a.equal(unit[current],template[current]+sum);
 }
 a.equal(template.skills,undefined);
 const active=t.describeNode('kael',t.starters.kael);
 a.equal(active.affordable,false);
 a.match(t.svg('kael',null),/grid-link is-lit/);
});
