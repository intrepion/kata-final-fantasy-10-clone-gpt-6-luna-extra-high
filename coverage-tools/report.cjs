const fs=require('node:fs'), a=require('node:assert/strict'), vm=require('node:vm');
const zero=JSON.parse(fs.readFileSync('zero.json')), seen=[];
const original=vm.createContext;
vm.createContext=function(...args){const c=original.apply(this,args);seen.push(c);return c;};
function coverage(){
 const all={};
 for(const [file,z] of Object.entries(zero)){
  const c=structuredClone(z);
  const hash=fs.readFileSync('instrumented/'+file.replace(/\.ts$/,'.js'),'utf8').match(/var hash = "([a-f0-9]{40})"/)[1];
  for(const ctx of seen){
   const v=ctx.__coverage__?.[file];if(!v)continue;
   a.equal(v.hash,hash);
   for(const n of ['statementMap','fnMap','branchMap'])a.deepEqual(JSON.parse(JSON.stringify(v[n])),z[n]);
   for(const [id,n] of Object.entries(v.s)) c.s[id]+=n;
   for(const [id,list] of Object.entries(v.b)) {a.equal(list.length,c.b[id].length); list.forEach((n,i)=>c.b[id][i]+=n);}
  }
  const lines=new Map();
  for(const [id,n] of Object.entries(c.s)){const l=c.statementMap[id].start.line;lines.set(l,Math.max(lines.get(l)??0,n));}
  const b=Object.values(c.b).flat();
  all[file]={lines:[Array.from(lines.values()).filter(Boolean).length,lines.size],branches:[b.filter(Boolean).length,b.length]};
 }
 const full=Object.fromEntries(['lines','branches'].map(k=>[k,Object.values(all).reduce(([x,y],v)=>[x+v[k][0],y+v[k][1]],[0,0])]));
 fs.writeFileSync(process.argv[2],JSON.stringify({all,full},null,2)+'\n');
 console.log(full);
}
process.on('exit',()=>{if(!process.exitCode)coverage();});
require('./instrumented/progression.test.cjs');
require('./instrumented/field.test.cjs');
require('./instrumented/scene.test.cjs');
