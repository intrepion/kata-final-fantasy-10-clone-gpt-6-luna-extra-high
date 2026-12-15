const test=require('node:test'), a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function boot({broken=false,hidden=false}={}){
 const calls=[],frames=[],requested=[],warnings=[];
 const ctx={};
 for(const key of ['fillRect','beginPath','ellipse','fill','arc','moveTo','lineTo','stroke'])ctx[key]=(...args)=>calls.push([key,...args]);
 const canvas={clientWidth:800,clientHeight:450,getClientRects:()=>hidden?[]:[{}],getContext(type){
   requested.push(type);
   if(type==='webgl')return broken?{createProgram(){throw new Error('simulated renderer initialization failure');}}:null;
   if(type==='2d')return broken?null:ctx;
   throw Error('unexpected context '+type);
 }};
 const context=vm.createContext({window:{matchMedia:()=>({matches:false})},console:{warn:(...x)=>warnings.push(x)},requestAnimationFrame:f=>frames.push(f)});
 vm.runInContext(fs.readFileSync(require.resolve('./scene3d.js'),'utf8'),context,{timeout:1000});
 const scene=new context.window.TideScene(canvas);
 return {scene,canvas,calls,requested,warnings,frame(){a.equal(frames.length,1);frames.shift()(250);}};
}
test('unavailable WebGL paints the title on a fresh 2D canvas',()=>{
 const t=boot();t.frame();
 a.deepEqual(t.requested,['webgl','2d']);
 a.deepEqual([t.canvas.width,t.canvas.height],[800,450]);
 a.deepEqual(t.calls[0],['fillRect',0,0,800,450]);
 a.ok(t.calls.some(([name,x])=>name==='arc'&&x===400));
});
test('2D rendering skips hidden canvases and paints field and living enemies',()=>{
 const h=boot({hidden:true});h.frame();a.deepEqual(h.calls,[]);
 const t=boot();
 t.scene.party=[{id:'kael',hp:10,color:'#fff'},{id:'ilea',hp:10,color:'#f00'},{id:'ren',hp:0,color:'#000'}];
 t.scene.player.walking=true;t.scene.setMode('field');t.frame();
 a.ok(t.calls.some(([name,x,y])=>name==='lineTo'&&x===256&&y===135));
 a.equal(t.calls.filter(([name])=>name==='fillRect').length,3);
 t.calls.length=0;t.scene.setMode('battle');t.scene.enemy={id:'brinebound',hp:5};t.frame();
 a.ok(t.calls.some(([name,x,y])=>name==='ellipse'&&x===624&&y===450*.67));
 t.calls.length=0;t.scene.enemy.hp=0;t.frame();
 a.equal(t.calls.filter(([name])=>name==='ellipse').length,1);
});
test('diagnostic: shader initialization failure asks the already-bound canvas for 2D and draws nothing',()=>{
 const t=boot({broken:true});t.frame();
 a.equal(t.warnings.length,1);
 a.deepEqual(t.requested,['webgl','2d']);
 a.deepEqual(t.calls,[]);
});

test('successful WebGL builds five meshes and submits indexed draws on an animation frame',()=>{
 const calls=[],frames=[];
 const gl={};
 'ARRAY_BUFFER BACK COLOR_BUFFER_BIT COMPILE_STATUS CULL_FACE DEPTH_BUFFER_BIT DEPTH_TEST ELEMENT_ARRAY_BUFFER FLOAT FRAGMENT_SHADER LINK_STATUS STATIC_DRAW TRIANGLES UNSIGNED_SHORT VERTEX_SHADER'.split(' ').forEach((k,i)=>gl[k]=2**i);
 for(const k of 'attachShader bindBuffer bufferData clear clearColor compileShader cullFace drawElements enable enableVertexAttribArray linkProgram shaderSource uniform1f uniform3fv uniformMatrix4fv useProgram vertexAttribPointer viewport'.split(' '))gl[k]=(...v)=>calls.push([k,...v]);
 for(const k of ['createBuffer','createProgram','createShader','getUniformLocation'])gl[k]=()=>({});
 gl.getAttribLocation=()=>0;gl.getShaderParameter=gl.getProgramParameter=()=>true;
 const canvas={width:0,height:0,clientWidth:800,clientHeight:450,getClientRects:()=>[{}],getContext(k){a.equal(k,'webgl');return gl;}};
 const context=vm.createContext({window:{devicePixelRatio:2,matchMedia:()=>({matches:true})},requestAnimationFrame:f=>frames.push(f)});
 vm.runInContext(fs.readFileSync(require.resolve('./scene3d.js'),'utf8'),context,{timeout:1000});
 const scene=new context.window.TideScene(canvas);
 a.equal(scene.fallback,false);
 scene.setPlayer(2,3,true,.7);
 scene.setPlayer(4,5);
 a.equal(scene.player.x,4);
 a.equal(scene.player.z,5);
 a.equal(scene.player.walking,false);
 a.equal(scene.player.facing,.7);
 scene.animate('kael','brinebound','strike');
 a.equal(scene.effect,null,'reduced motion suppresses transient combat effects');

 a.deepEqual(Object.keys(scene.meshes).sort(),['box','cone','cylinder','ring','sphere']);
 a.equal(calls.filter(([fn])=>fn==='bufferData').length,15);
 a.equal(frames.length,1);
 frames.shift()(250);
 a.deepEqual([canvas.width,canvas.height],[1280,720]);
 const draw=calls.filter(([fn])=>fn==='drawElements');
 a.ok(draw.length>0);
 for(const [,mode,count,kind,offset] of draw){a.equal(mode,gl.TRIANGLES);a.ok(count>0);a.equal(kind,gl.UNSIGNED_SHORT);a.equal(offset,0);}
 a.equal(frames.length,1);
 canvas.clientWidth=1000;
 scene.setMode('field');
 scene.setState([],null,null);
 frames.shift()(500);
 a.deepEqual([canvas.width,canvas.height],[1600,720]);
 const party=[
  {id:'kael',hp:10,color:'#112233',hair:'#445566'},
  {id:'ilea',hp:10,color:'#223344',hair:'#556677'},
  {id:'ren',hp:10,color:'#334455',hair:'#667788'}
 ];
 const world=[];
 const drawUnit=scene.drawUnit.bind(scene);
 scene.drawUnit=(...args)=>{world.push(args);drawUnit(...args);};
 scene.setPlayer(0,0,true,0);
 scene.setState(party,null,null);
 frames.shift()(750);
 a.deepEqual(world.map(([unit,x,,z])=>[unit.id,x,z]),[
  ['ilea',-.48,-1.15],['ren',.48,-1.15],['kael',0,0]
 ]);
});

test('battle frames display strike recoil, guard, healing, and timed enemy removal',()=>{
 const gl={};
 'ARRAY_BUFFER BACK COLOR_BUFFER_BIT COMPILE_STATUS CULL_FACE DEPTH_BUFFER_BIT DEPTH_TEST ELEMENT_ARRAY_BUFFER FLOAT FRAGMENT_SHADER LINK_STATUS STATIC_DRAW TRIANGLES UNSIGNED_SHORT VERTEX_SHADER'.split(' ').forEach((k,i)=>gl[k]=2**i);
 for(const k of 'attachShader bindBuffer bufferData clear clearColor compileShader cullFace drawElements enable enableVertexAttribArray linkProgram shaderSource uniform1f uniform3fv uniformMatrix4fv useProgram vertexAttribPointer viewport'.split(' '))gl[k]=()=>{};
 for(const k of ['createBuffer','createProgram','createShader','getUniformLocation'])gl[k]=()=>({});
 gl.getAttribLocation=()=>0;gl.getShaderParameter=gl.getProgramParameter=()=>true;
 const canvas={width:0,height:0,clientWidth:450,clientHeight:800,getClientRects:()=>[{}],getContext(k){a.equal(k,'webgl');return gl;}};
 const frames=[];
 const ctx=vm.createContext({window:{matchMedia:()=>({matches:false})},requestAnimationFrame:f=>frames.push(f)});
 vm.runInContext(fs.readFileSync(require.resolve('./scene3d.js'),'utf8'),ctx,{timeout:1000});
 const sc=new ctx.window.TideScene(canvas);
 const party=[{id:'kael',hp:10,color:'#817654'},{id:'ilea',hp:10,color:'#357692'},{id:'ren',hp:10,color:'#ab7463'}];
 const enemy={id:'brinebound',hp:10};
 const output=[];const original=sc.drawObject.bind(sc);
 sc.drawObject=(...x)=>{output.push(x);original(...x);};
 const draw=t=>{output.length=0;a.equal(frames.length,1);frames.shift()(t);};
 const upper=()=>output.find(x=>x[4]===enemyBody)?.[1][0];
 const enemyBody='#304943';
 sc.setMode('battle');sc.setState(party,enemy,'kael');sc.setFocus('brinebound');
 draw(1000); const enemyX=upper(); a.equal(enemyX,3.22);
 a.ok(output.some(x=>x[0]==='ring'&&x[4]===party[0].color));
 sc.animate('kael','brinebound');draw(1310);a.ok(upper()>enemyX);
 sc.animate('brinebound','kael','enemy');draw(1620);a.ok(upper()<enemyX);
 sc.animate('ilea','ilea','guard');draw(1930);a.ok(output.some(x=>x[4]===party[1].color&&x[2][2]===.95));
 sc.animate('ilea','ren','heal');draw(2240);a.ok(output.some(x=>x[4]==='#9cffe0'));
 sc.animate('ilea','brinebound','cast');a.equal(sc.effect.duration,.9);
 sc.setState(party,{...enemy,hp:0},'kael');
 draw(2700);a.ok(output.find(x=>x[4]===enemyBody)[3][0]<1.03);
 draw(3650);a.equal(upper(),undefined);
 sc.setState([{...party[0],hp:0}],null,null);
 draw(3800);a.ok(!output.some(x=>x[4]===party[0].color));
 sc.setMode('field');sc.setState(party.slice(1),null,null);sc.setPlayer(1,2,true,Math.PI/2);
 draw(3900);a.ok(output.some(x=>x[4]===party[1].color));a.ok(output.some(x=>x[4]===party[2].color));
});

for (const failure of ['compile', 'link']) {
 test(`a failed shader ${failure} does not submit a graphics draw`, () => {
  const messages=[], requests=[], frames=[];
  const gl={
   createProgram:()=>({}),createShader:()=>({}),attachShader(){},
   shaderSource(){},compileShader(){},linkProgram(){},
   getShaderParameter:()=>failure!=='compile',getProgramParameter:()=>false,
   getShaderInfoLog:()=> 'shader rejected',getProgramInfoLog:()=> 'link rejected',
   drawElements(){a.fail('failed renderer cannot draw');}
  };
  const canvas={clientWidth:800,clientHeight:450,getClientRects:()=>[{}],
   getContext(type){requests.push(type);return type==='webgl'?gl:null;}};
  const ctx=vm.createContext({window:{matchMedia:()=>({matches:false})},
   console:{warn:(...args)=>messages.push(args)},requestAnimationFrame:fn=>frames.push(fn)});
  vm.runInContext(fs.readFileSync(require.resolve('./scene3d.js'),'utf8'),ctx,{timeout:1000});
  const scene=new ctx.window.TideScene(canvas);
  a.equal(scene.fallback,true);
  a.equal(messages.length,1);
  a.match(messages[0][1].message,failure==='compile'?/shader rejected/:/link rejected/);
  frames.shift()(1000);
  a.deepEqual(requests,['webgl','2d']);
 });
}
