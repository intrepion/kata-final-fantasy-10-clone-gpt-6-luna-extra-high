
test('voice, audio, and a late-game retreat preserve accessibility and saved progress', () => {
  const elements = new Map(), handlers = {}, spoken = [], tones = [], timers = new Map();
  const frames = [], renders = [];
  let focused, clock = 0, handle = 0, cancellations = 0, saves = 0;
  const element = id => {
    if (elements.has(id)) return elements.get(id);
    const classes = new Set(['sphereOverlay', 'endingScreen', 'battleScreen', 'mapScreen'].includes(id) ? ['is-hidden'] : []);
    const e = { style: {}, handlers: {}, children: new Map(), parentElement: {setAttribute(){}},
      classList: {add: x=>classes.add(x), remove: x=>classes.delete(x), contains: x=>classes.has(x)},
      setAttribute(k,v){this[k]=v;}, addEventListener(k,v){this.handlers[k]=v;},
      prepend(){}, append(){}, focus(){focused=id;},
      querySelector(sel){if (!this.children.has(sel)) this.children.set(sel, {}); return this.children.get(sel);},
      querySelectorAll(sel) {
        const attr = {'[data-node]':'node','[data-character]':'character','[data-action]':'action'}[sel];
        const found = [...(this.innerHTML || '').matchAll(new RegExp('data-'+attr+'="([^"]+)"','g'))];
        return found.map(([,value])=>({dataset:{[attr]:value},addEventListener(){}}));
      }
    };
    elements.set(id,e); return e;
  };
  function later(fn, delay) { const id=++handle; timers.set(id,{fn,time:clock+delay}); return id; }
  function tick() {
    const next = [...timers].sort((a,b)=>a[1].time-b[1].time)[0];
    a.ok(next, 'a battle or display timer must remain');
    const [id,{time,fn}] = next; timers.delete(id); clock=time; fn();
  }
  class Utterance { constructor(text){this.text=text;} }
  class Audio {
    currentTime=0;
    createOscillator(){return {frequency:{},connect(){},start(){tones.push(this.frequency.value);},stop(){}};}
    createGain(){return {gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}};}
  }
  class Scene {
    setMode(mode){this.mode=mode;}
    setFocus(){} setPlayer(){} animate(){}
    setState(party, enemy, active) {renders.push({mode:this.mode, party:structuredClone(party),enemy:structuredClone(enemy),active});}
  }
  const windows = {AudioContext:Audio,SpeechSynthesisUtterance:Utterance,addEventListener(){},setTimeout:later,
    speechSynthesis:{getVoices:()=>[{lang:'fr-FR'},{lang:'EN-GB'}],speak:u=>spoken.push(u),cancel:()=>cancellations++}
  };
  const ctx = vm.createContext({window:windows, SpeechSynthesisUtterance:Utterance, TideScene:Scene, structuredClone,
    document:{getElementById:element,addEventListener:(k,v)=>handlers[k]=v,querySelectorAll:()=>[],createElement:()=>({style:{},remove(){}})},
    localStorage:{getItem:()=>JSON.stringify({version:1, victories:100, party:{kael:{sp:2}}}),setItem(){saves++;}},
    setTimeout:later,clearTimeout:id=>timers.delete(id),requestAnimationFrame:fn=>frames.push(fn)
  });
  function run(name) { const p=require.resolve('./'+name); vm.runInContext(fs.readFileSync(p,'utf8'),ctx,{filename:p,timeout:1000}); }
  vm.runInContext('Math.random=()=>0.25;',ctx);
  run('sphere-grid.js'); ctx.Tidewheel=windows.Tidewheel; run('game.js');
  const click = id => element(id).handlers.click();
  const key = (key, edit=false, type='keydown') => handlers[type]({key,target:{closest:()=>edit?{}:null},preventDefault(){}});
  click('openGridFromTitle'); a.equal(focused,'closeGrid');
  key('Enter'); a.equal(renders.length,0,'open grid prevents title shortcut');
  key('Escape'); a.equal(focused,'openGridFromTitle');
  key('Enter',true); a.equal(renders.length,0,'focused controls keep their default Enter behavior');
  click('soundToggle');
  handlers.click({target:{closest:()=>({disabled:true})}});
  handlers.click({target:{closest:()=>({disabled:false})}});
  click('soundToggle');
  handlers.click({target:{closest:()=>({disabled:false})}});
  a.deepEqual(tones,[392,180,330]);
  click('voiceToggle'); a.equal(element('voiceLabel').textContent,'VOICE ON');
  a.equal(spoken[0].voice.lang,'EN-GB');
  key('Enter'); a.equal(renders.at(-1).mode,'field');
  let frameTime=0;
  frames.shift()(0);
  for (const dir of ['d','w','a','s','d']) {
    key(dir);
    for (let i=0;i<55 && renders.at(-1).mode==='field';i++) frames.shift()(frameTime+=50);
    key(dir,false,'keyup');
    if (renders.at(-1).mode==='battle') break;
  }
  a.equal(renders.at(-1).mode,'battle');
  a.match(element('encounterLabel').textContent,/101/);
  for (let i=0;i<60 && element('endingScreen').classList.contains('is-hidden');i++) {
    const {party,active}=renders.at(-1);
    if (active && active !== 'brinebound' && party.some(unit=>unit.id===active&&unit.hp>0)) key('4');
    tick();
  }
  a.equal(element('endingScreen').classList.contains('is-hidden'),false);
  a.match(element('endingHeading').innerHTML,/takes hold/);
  a.match(element('srAnnounce').textContent,/retreated/);
  a.ok(spoken.some(u=>u.pitch===1.02)); a.ok(spoken.some(u=>u.pitch===1.08));
  a.equal(windows.Tidewheel.profile.victories,100);
  a.equal(saves,0,'retreat never awards or writes progression');
  click('openGridFromEnding'); key('Escape'); a.equal(focused,'openGridFromEnding');
  click('voiceToggle'); a.equal(element('voiceLabel').textContent,'VOICE OFF'); a.equal(cancellations,spoken.length+1);
  click('againButton'); a.equal(renders.at(-1).mode,'field'); a.ok(renders.at(-1).party.every(u=>u.hp===u.maxHp));
});
