"use strict";
const assert=require('node:assert/strict'), fs=require('node:fs'), os=require('node:os'), path=require('node:path'), cp=require('node:child_process');
const project=path.resolve(process.argv[2] || path.join(__dirname,'..'));
const shipped=path.resolve(process.argv[3] || project);
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'tidebound-coverage-'));
for(const dirname of ['original','generated','instrumented'])fs.mkdirSync(path.join(temp,dirname));
for(const name of ['game.ts','scene3d.ts','sphere-grid.ts','tide-types.d.ts','tsconfig.json'])fs.copyFileSync(path.join(project,name),path.join(temp,'original',name));
for(const name of ['field.test.cjs','progression.test.cjs','scene.test.cjs'])fs.copyFileSync(path.join(__dirname,name),path.join(temp,'instrumented',name));
const options={cwd:temp,stdio:'inherit',env:{...process.env,TIDE_INSTALLED:shipped}};
cp.execFileSync(process.execPath,[path.join(__dirname,'prepare.cjs')],options);
fs.copyFileSync(path.join(__dirname,'report.cjs'),path.join(temp,'report.cjs'));
cp.execFileSync(process.execPath,[path.join(temp,'report.cjs'),'counts.json'],options);
const {full}=JSON.parse(fs.readFileSync(path.join(temp,'counts.json'),'utf8'));
for(const [metric,threshold] of [['lines',85],['branches',80]]){
 const [covered,total]=full[metric];
 assert.ok(covered*100>=total*threshold,metric+' coverage is below '+threshold+'%');
}
console.log('Coverage artifacts:',temp);
