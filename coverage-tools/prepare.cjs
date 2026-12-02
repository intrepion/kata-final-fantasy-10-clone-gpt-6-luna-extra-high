const fs=require('node:fs'), a=require('node:assert/strict'), path=require('node:path'), cp=require('node:child_process');
const ts=require('typescript'), {createInstrumenter}=require('istanbul-lib-instrument'), C=require('istanbul-lib-coverage');
const names=['sphere-grid','game','scene3d'];
cp.execFileSync(process.execPath,[require.resolve('typescript/lib/tsc'),'-p','original/tsconfig.json','--outDir','generated'],{stdio:'inherit'});
const zero={};
for(const n of names){
  const expected=fs.readFileSync(path.join(process.env.TIDE_INSTALLED,n+'.js'));
  a.deepEqual(fs.readFileSync('generated/'+n+'.js'),expected,n+' emitted JS');
  const i=createInstrumenter({esModules:true,coverageGlobalScope:'globalThis',coverageGlobalScopeFunc:false,parserPlugins:['typescript']});
  const src=i.instrumentSync(fs.readFileSync('original/'+n+'.ts','utf8'),n+'.ts');
  zero[n+'.ts']=i.lastFileCoverage();
  fs.writeFileSync('instrumented/'+n+'.js',ts.transpileModule(src,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None,alwaysStrict:false},fileName:n+'.ts'}).outputText);
}
const m=C.createCoverageMap(zero).getCoverageSummary().toJSON();
a.equal(m.lines.total,781);a.equal(m.branches.total,671);
fs.writeFileSync('zero.json',JSON.stringify(zero));
console.log('TypeScript exact generated JS and historical source denominators verified');
