const test=require('node:test'), a=require('node:assert/strict'), fs=require('node:fs'),vm=require('node:vm');
test('field keyboard moves at normalized speed, ignores inputs, blur releases held keys, and encounters begin in speed order',()=>{
 const els=new Map(), documentHandlers={},windowHandlers={},frames=[],poses=[],modes=[],timers=[],states=[],animations=[];
 let focused; const element=id=>{
   if(!els.has(id)){
     const state=new Set(id==='sphereOverlay'?['is-hidden']:[]);
     els.set(id,{style:{},parentElement:{setAttribute(){}},listeners:{},classList:{add:x=>state.add(x),remove:x=>state.delete(x),contains:x=>state.has(x)},
       addEventListener(k,v){this.listeners[k]=v;},setAttribute(){},querySelector(){return {};} ,querySelectorAll(sel){if(id==='gridTabs'||id==='gridSvg'){
 const attr=id==='gridTabs'?'character':'node';a.equal(sel,'[data-'+attr+']');
 const values=this.innerHTML.split('data-'+attr+'="').slice(1).map(v=>v.split('"')[0]);
 this.parts=Object.fromEntries(values.map(value=>[value,{dataset:{[attr]:value},addEventListener(k,v){this[k]=v;}}]));
 return Object.values(this.parts);
 }
 if(id!=="commandContent")return [];a.equal(sel,"[data-action]");this.buttons=Object.fromEntries([...this.innerHTML.matchAll(/data-action="([^"]+)"/g)].map(m=>[m[1],{dataset:{action:m[1]},addEventListener(k,v){this[k]=v;}}]));return Object.values(this.buttons);},focus(){focused=id;},prepend(){},append(){}});
   }
   return els.get(id);
 };
  const touch=element('touchUp');
 touch.dataset={move:'up'};
 let captured;
 touch.setPointerCapture=id=>{captured=id;};
 const document={getElementById:element,createElement:()=>({style:{},remove(){}}),querySelectorAll:s=>s==='[data-move]'?[touch]:[],addEventListener:(k,v)=>documentHandlers[k]=v};
 const window={addEventListener:(k,v)=>windowHandlers[k]=v,setTimeout:(fn,ms)=>{timers.push({fn,ms});return timers.length;}};
 const TideScene=class{setMode(m){modes.push(m);}animate(...v){animations.push(v);}setFocus(){}setPlayer(...p){poses.push(p);}setState(...v){states.push(v);}};
 let saved=null; const ctx=vm.createContext({document,window,TideScene,structuredClone,localStorage:{getItem:()=>saved,setItem(k,v){saved=v;}},requestAnimationFrame:f=>frames.push(f),clearTimeout(){},setTimeout:(fn,ms)=>{timers.push({fn,ms});return timers.length;}});
 vm.runInContext('let seed=17; Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};',ctx);
 function app(name){const f=require.resolve('./'+name);vm.runInContext(fs.readFileSync(f,'utf8'),ctx,{filename:f,timeout:1000});}
 app('sphere-grid.js'); ctx.Tidewheel=window.Tidewheel; app('game.js');
 const step=t=>frames.shift()(t);
 const key=(type,k,edit=false)=>{let prevented=false;documentHandlers[type]({key:k,target:{closest:()=>edit?{}:null},preventDefault(){prevented=true;}});return prevented;};
 element('beginJourney').listeners.click();
 a.deepEqual(modes,['field']);
 step(0);
 a.equal(key('keydown','w',true),false);step(25);a.equal(poses.at(-1)[2],false);
 a.equal(key('keydown','ArrowUp'),true);a.equal(key('keydown','d'),true);
 step(75); const moved=poses.at(-1);
 a.equal(moved[2],true);a.ok(moved[0]>0&&moved[1]<1.2);
 a.ok(Math.abs(Math.hypot(moved[0],moved[1]-1.2)-2.65*.05)<1e-9);
 key('keyup','ArrowUp');step(125);a.ok(poses.at(-1)[0]>moved[0]);a.equal(poses.at(-1)[1],moved[1]);
 const right=poses.at(-1);windowHandlers.blur();step(175);
 a.deepEqual(poses.at(-1).slice(0,3),[right[0],right[1],false]);
 // Walk a rectangle through the actual keyboard and RAF handlers until the normal encounter threshold.
 let now=175;
 for(const [dir,count] of [['d',25],['w',31],['a',56],['s',27],['d',56]]){
   key('keydown',dir);
   for(let i=0;i<count && modes.at(-1)==='field';i++)step(now+=50);
   key('keyup',dir);
   if(modes.at(-1)!=='field')break;
 }
 a.deepEqual(modes,['field','battle']);
 a.equal(element('mapScreen').classList.contains('is-hidden'),true);
 a.equal(element('battleScreen').classList.contains('is-hidden'),false);
 a.match(element('encounterLabel').textContent,/01$/);
 a.equal(states.at(-1)[1].hp,150);
 a.equal(states.at(-1)[2],null);
 timers.find(t=>t.ms===360).fn();
 a.equal(states.at(-1)[2],'ilea');
 a.match(element('srAnnounce').textContent,/Ilea's turn/);
 key('keydown','2');
 a.match(element('commandContent').innerHTML,/Mend/);
 key('keydown','Escape');
 a.doesNotMatch(element('commandContent').innerHTML,/Mend/);
 const shots=timers.length;
 key('keydown','Enter');
 a.deepEqual(animations.at(-1),['ilea','brinebound','strike']);
 const damage=150-states.at(-1)[1].hp;
 a.ok(damage>=5&&damage<=12);
 a.match(element('battleLog').textContent,new RegExp('Ilea strikes for '+damage+' damage'));
 const advance=timers.slice(shots).find(t=>t.fn.name==='takeNextTurn');
 a.ok(advance);advance.fn();
 a.equal(states.at(-1)[2],'ren');
 const enemyHp=states.at(-1)[1].hp, guardTimers=timers.length;
 key('keydown','3');
 a.match(element('commandContent').innerHTML,/Saltbloom/);
 key('keydown','Escape');
 key('keydown','4');
 a.deepEqual(animations.at(-1),['ren','ren','guard']);
 a.equal(states.at(-1)[0].find(u=>u.id==='ren').guarding,true);
 a.equal(states.at(-1)[1].hp,enemyHp);
 a.equal(states.at(-1)[2],null);
 a.match(element('battleLog').textContent,/next blow will lose half its force/);
 const next=timers.slice(guardTimers).find(t=>t.fn.name==='takeNextTurn');
 a.ok(next);const enemyTimers=timers.length;next.fn();
 a.equal(states.at(-1)[2],'brinebound');
 const attack=timers.slice(enemyTimers).find(t=>t.fn.name==='enemyTurn');
 a.ok(attack); const afterAttack=timers.length;attack.fn();
 a.deepEqual(animations.at(-1),['brinebound','kael','enemy']);
 const lost=136-states.at(-1)[0].find(u=>u.id==='kael').hp;
 a.ok(lost>=8&&lost<=14);
 const allyTurn=timers.slice(afterAttack).find(t=>t.fn.name==='takeNextTurn');
 a.ok(allyTurn);allyTurn.fn();
 a.equal(states.at(-1)[2],'kael');
 const command=element('commandContent'), click=action=>command.buttons[action].click();
 key('keydown','3');
 click('potion');
 a.match(command.innerHTML,/CHOOSE A COMPANION/);
 click('ally:ren');
 a.match(element('battleLog').textContent,/Ren is already at full health/);
 a.equal(states.at(-1)[2],'kael');
 click('ally:kael');
 a.equal(states.at(-1)[0].find(u=>u.id==='kael').hp,136);
 a.match(element('battleLog').textContent,new RegExp(lost+' HP restored'));
 const advanceAfterItem=timers.filter(t=>t.fn.name==='takeNextTurn').at(-1);
 advanceAfterItem.fn();
 a.match(command.innerHTML,/Draught \u00d72/);
 // Continue the ordinary turn schedule to victory, without modifying game state.
 let usedRift=false,checkedMend=false,usedTonic=false,usedMend=false;
 for(let i=0;i<40&&states.at(-1)[1].hp>0;i++){
   const who=states.at(-1)[2], before=timers.length;
   if(who==='brinebound'){
     const enemyTurn=timers.filter(t=>t.fn.name==='enemyTurn').at(-1);
     a.ok(enemyTurn);enemyTurn.fn();
   }else{
     a.ok(who,'expected an active turn');
     if(who==='ren'&&!usedRift){
       const prior=states.at(-1)[1].hp, mp=states.at(-1)[0].find(u=>u.id==='ren').mp;
       key('keydown','2');click('skill:riftshot');
       a.ok(states.at(-1)[1].hp<prior);
       a.equal(states.at(-1)[0].find(u=>u.id==='ren').mp,mp-5);
       a.deepEqual(animations.at(-1),['ren','brinebound','strike']); usedRift=true;
     }else if(usedRift&&!usedTonic){
       const ren=()=>states.at(-1)[0].find(u=>u.id==='ren');
       a.equal(ren().maxMp-ren().mp,5);
       key('keydown','3');click('ether');click('ally:kael');
       a.match(element('battleLog').textContent,/Kael already has enough focus/);
       click('ally:ren');
       a.equal(ren().mp,ren().maxMp);
       a.match(element('battleLog').textContent,/Ren recovers 5 MP/);
       usedTonic=true;
     }else if(who==='ilea'&&!checkedMend&&states.at(-1)[0].find(u=>u.id==='ilea').hp===92){
       const prior=states.at(-1)[0].find(u=>u.id==='ilea').mp;
       key('keydown','2');click('skill:mend');click('ally:ilea');
       a.match(element('battleLog').textContent,/Ilea is already at full health/);
       a.equal(states.at(-1)[0].find(u=>u.id==='ilea').mp,prior);
       key('keydown','Escape'); key('keydown','1');checkedMend=true;
     }else if(who==='ilea'&&!usedMend&&states.at(-1)[0].some(u=>u.hp>0&&u.hp<u.maxHp)){
       const byId=id=>states.at(-1)[0].find(u=>u.id===id);
       const ally=states.at(-1)[0].find(u=>u.hp>0&&u.hp<u.maxHp);
       const id=ally.id, hp=ally.hp, mp=byId('ilea').mp;
       key('keydown','2');click('skill:mend');click('ally:'+id);
       a.ok(byId(id).hp>hp&&byId(id).hp<=byId(id).maxHp);
       a.equal(byId('ilea').mp,mp-7);
       a.deepEqual(animations.at(-1),['ilea',id,'heal']);
       usedMend=true;
     }else key('keydown','1');
   }
   if(states.at(-1)[1].hp===0)break;
   const turn=timers.slice(before).find(t=>t.fn.name==='takeNextTurn');
   a.ok(turn);turn.fn();
 }
 a.equal(states.at(-1)[1].hp,0);
 a.equal(usedRift,true);a.equal(checkedMend,true);a.equal(usedTonic,true);a.equal(usedMend,true);
 a.equal(window.Tidewheel.profile.victories,0);
 const finish=timers.filter(t=>t.ms===690).at(-1);
 a.ok(finish);finish.fn();
 a.equal(window.Tidewheel.profile.victories,1);
 const profile=JSON.parse(saved);
 a.equal(profile.victories,1);
 for(const u of Object.values(profile.party))a.equal(u.sp,6);
 a.match(element('battleLog').textContent,/3 SP found for each wayfarer/);
 const back=timers.filter(t=>t.fn.name==='returnToField').at(-1);
 a.ok(back);back.fn();
 a.deepEqual(modes,['field','battle','field']);
 a.equal(element('mapScreen').classList.contains('is-hidden'),false);
 a.equal(element('battleScreen').classList.contains('is-hidden'),true);
 a.equal(states.at(-1)[1],null);
 element('openGridFromMap').listeners.click();
 a.equal(focused,'closeGrid');
 a.equal(element('sphereOverlay').classList.contains('is-hidden'),false);
 a.equal(element('activateNode').disabled,true);
 element('gridTabs').parts.ren.click();
 a.match(element('gridIdentity').textContent,/Ren/);
 const wheel=window.Tidewheel;
 element('gridSvg').parts[wheel.starters.ren].click();
 a.equal(element('activateNode').textContent,'ATTUNED');
 a.equal(element('activateNode').disabled,true);
 const nextNode=wheel.nodes.find(n=>wheel.isReachable('ren',n.id));
 a.ok(nextNode);
 let prevented=false;
 element('gridSvg').parts[nextNode.id].keydown({key:'x',preventDefault(){prevented=true;}});
 a.equal(prevented,false);
 element('gridSvg').parts[nextNode.id].keydown({key:'Enter',preventDefault(){prevented=true;}});
 a.equal(prevented,true);
 a.equal(element('activateNode').disabled,false);
 element('activateNode').onclick();
 a.equal(wheel.character('ren').sp,5);
 a.equal(JSON.parse(saved).party.ren.sp,5);
 a.equal(element('activateNode').textContent,'ATTUNED');
 key('keydown','Escape');
 a.equal(element('sphereOverlay').classList.contains('is-hidden'),true);
 a.equal(focused,'openGridFromMap');
 a.equal(element('voiceToggle').disabled,true);
 element('voiceToggle').listeners.click();
 a.equal(element('voiceLabel').textContent,'VOICE N/A');
 element('soundToggle').listeners.click();
 a.equal(element('soundLabel').textContent,'SOUND ON'); documentHandlers.click({target:{closest:()=>({disabled:false})}}); documentHandlers.click({target:{closest:()=>({disabled:true})}}); documentHandlers.click({target:{closest:()=>null}});
 element('soundToggle').listeners.click();
 a.equal(element('soundLabel').textContent,'SOUND OFF');
 const pointer={pointerId:7,preventDefault(){}};
 step(now+=50);
 for(const end of ['pointercancel','lostpointercapture','pointerup']){
  const before=poses.at(-1);
  touch.listeners.pointerdown(pointer);
  a.equal(captured,7);
  step(now+=50);
  a.ok(poses.at(-1)[1]<before[1]);
  touch.listeners[end](pointer);
  const at=poses.at(-1);
  step(now+=50);
  a.deepEqual(poses.at(-1).slice(0,3),[at[0],at[1],false]);
 }
 });