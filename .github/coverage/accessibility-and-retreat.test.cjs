
function tideHarness(profile = {version:1, victories:100, party:{kael:{sp:2}}}, voices = [{lang:'fr-FR'},{lang:'EN-GB'}]) {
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
        this.parts = Object.fromEntries(found.map(([, value]) => [value, {
          dataset: {[attr]: value},
          addEventListener(name, handler) { this[name] = handler; }
        }]));
        return Object.values(this.parts);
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
    speechSynthesis:{getVoices:()=>voices,speak:u=>spoken.push(u),cancel:()=>cancellations++}
  };
  const ctx = vm.createContext({window:windows, SpeechSynthesisUtterance:Utterance, TideScene:Scene, structuredClone,
    document:{getElementById:element,addEventListener:(k,v)=>handlers[k]=v,querySelectorAll:()=>[],createElement:()=>({style:{},remove(){}})},
    localStorage:{getItem:()=>JSON.stringify(profile),setItem(){saves++;}},
    setTimeout:later,clearTimeout:id=>timers.delete(id),requestAnimationFrame:fn=>frames.push(fn)
  });
  function run(name) { const p=require.resolve('./'+name); vm.runInContext(fs.readFileSync(p,'utf8'),ctx,{filename:p,timeout:1000}); }
  vm.runInContext('Math.random=()=>0.25;',ctx);
  run('sphere-grid.js'); ctx.Tidewheel=windows.Tidewheel; run('game.js');
  const click = id => element(id).handlers.click();
  const key = (key, edit=false, type='keydown') => handlers[type]({key,target:{closest:()=>edit?{}:null},preventDefault(){}});
  return { element, click, key, handlers, tick, frames, renders, spoken, tones, windows,
    evalGame: source => vm.runInContext(source, ctx, { timeout: 1000 }),
    saves: () => saves, cancellations: () => cancellations, focused: () => focused };
}

test('voice, audio, and a late-game retreat preserve accessibility and saved progress', () => {
  const { element, click, key, handlers, tick, frames, renders, spoken, tones, windows,
    saves, cancellations, focused } = tideHarness();
  click('openGridFromTitle'); a.equal(focused(),'closeGrid');
  key('Enter'); a.equal(renders.length,0,'open grid prevents title shortcut');
  key('Escape'); a.equal(focused(),'openGridFromTitle');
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
  a.equal(saves(),0,'retreat never awards or writes progression');
  click('openGridFromEnding'); key('Escape'); a.equal(focused(),'openGridFromEnding');
  click('voiceToggle'); a.equal(element('voiceLabel').textContent,'VOICE OFF'); a.equal(cancellations(),spoken.length+1);
  click('againButton'); a.equal(renders.at(-1).mode,'field'); a.ok(renders.at(-1).party.every(u=>u.hp===u.maxHp));
});

test('learned focus and party-healing arts respect targets, resources and the command menu', () => {
  const h = tideHarness({version:1, victories:0, party:{
    ilea:{sp:0,nodes:['4-3','3-3','2-3','1-3','0-3']}
  }});
  const command = () => h.element('commandContent');
  const choose = action => {
    const button = command().parts[action];
    a.ok(button, action);
    button.click();
  };
  h.click('beginJourney');
  h.evalGame('beginEncounter(); beginEncounter(); takeNextTurn();');
  a.equal(h.evalGame('state.activeId'), 'ilea');
  choose('technique');
  choose('skill:blue-hour');
  choose('ally:kael');
  a.match(h.element('battleLog').textContent, /Kael already has full focus/);
  a.equal(h.evalGame('state.activeId'), 'ilea');
  choose('back');
  a.match(command().innerHTML, /Satchel/);
  h.evalGame('unitById("kael").mp -= 8;');
  choose('technique');
  choose('skill:blue-hour');
  h.key('Enter');
  a.match(h.element('battleLog').textContent, /Kael recovers 8 MP/);
  a.equal(h.evalGame('unitById("kael").mp'), h.evalGame('unitById("kael").maxMp'));

  // Stage the next Ilea turn with one hurt ally, one full, and one fallen.
  h.evalGame('state.activeId="ilea"; state.menu="root"; unitById("kael").hp -= 40; unitById("ren").hp=0; render();');
  choose('technique');
  const mp = h.evalGame('unitById("ilea").mp');
  const hurt = h.evalGame('unitById("kael").hp');
  choose('skill:ringing-tide');
  a.match(h.element('battleLog').textContent, /Ringing Tide: Kael \+40 · Ilea \+0/);
  a.equal(h.evalGame('unitById("kael").hp'), hurt + 40);
  a.equal(h.evalGame('unitById("ilea").mp'), mp - 13);
  a.equal(h.evalGame('unitById("ren").hp'), 0);
});

test('grid details explain connected, unaffordable and character-locked nodes', () => {
  const h = tideHarness({version:1, victories:0, party:{ilea:{sp:0,nodes:['4-3']}}});
  const node = id => h.element('gridSvg').parts[id].click();
  const action = h.element('activateNode');
  h.click('openGridFromTitle');
  node('3-3');
  a.match(h.element('gridDetailKind').textContent, /ANOTHER WAYFARER/);
  a.match(h.element('gridDetailNote').textContent, /Only Ilea/);
  a.equal(action.disabled, true);
  a.match(h.element('gridDetailCopy').textContent, /Adds this art/);
  action.onclick();
  a.equal(h.saves(), 0);

  h.element('gridTabs').parts.ilea.click();
  node('3-3');
  a.match(h.element('gridDetailKind').textContent, /ART NODE · CONNECTED/);
  a.equal(action.textContent, 'NEED 1 SP');
  a.equal(action.disabled, true);
  node('0-0');
  a.equal(action.textContent, 'PATH NOT CONNECTED');
  a.match(h.element('gridDetailNote').textContent, /neighboring node/);
  a.equal(h.saves(), 0);
});

test('a missed turn or exhausted supplies leave stale commands harmless', () => {
  const h = tideHarness({version:1, victories:0, party:{}});
  const choose = action => h.element('commandContent').parts[action].click();
  h.click('beginJourney');
  h.evalGame('beginEncounter(); takeNextTurn();');
  choose('technique');
  const staleMend = h.element('commandContent').parts['skill:mend'].click;
  h.evalGame('unitById("ilea").mp = 0; render();');
  a.match(h.element('commandContent').innerHTML, /data-action="skill:mend" disabled/);
  staleMend();
  a.equal(h.evalGame('state.pendingAction'), null);

  choose('back');
  choose('item');
  const staleTonic = h.element('commandContent').parts.ether.click;
  h.evalGame('state.items.ether=0; render();');
  a.match(h.element('commandContent').innerHTML, /data-action="ether" disabled/);
  staleTonic();
  a.equal(h.evalGame('state.pendingAction'), null);
  choose('potion');
  const staleAlly = h.element('commandContent').parts['ally:ren'].click;
  h.evalGame('unitById("ren").hp=0; render();');
  staleAlly();
  a.equal(h.evalGame('state.items.potion'), 3);
  a.equal(h.evalGame('unitById("ren").hp'), 0);

  h.evalGame('state.activeId=state.enemy.id; state.menu="root"; render();');
  staleAlly();
  staleTonic();
  a.equal(h.evalGame('state.items.potion'), 3);
  a.match(h.element('commandContent').innerHTML, /next turn is approaching/);
});

test('title-screen attunement survives entering the field and narration uses the default voice when needed', () => {
  const h = tideHarness({version:1, victories:0, party:{ilea:{sp:1,nodes:['4-3']}}}, [{lang:'fr-FR'}]);
  h.click('voiceToggle');
  a.equal(h.spoken[0].voice, null);
  h.click('openGridFromTitle');
  h.element('gridTabs').parts.ilea.click();
  h.element('gridSvg').parts['3-3'].click();
  h.element('activateNode').onclick();
  a.equal(h.saves(), 1);
  a.equal(h.element('activateNode').textContent, 'ATTUNED');
  a.match(h.element('gridDetailNote').textContent, /already runs through/);
  h.key('Escape');
  h.click('beginJourney');
  a.equal(h.evalGame('unitById("ilea").skills.some(art=>art.id==="ringing-tide")'), true);
  a.equal(h.windows.Tidewheel.character('ilea').sp, 0);
});

test('victory awards once, and non-piercing attacks retain their combat feedback', () => {
  const h = tideHarness({version:1, victories:0, party:{}});
  h.click('beginJourney');
  h.evalGame('beginEncounter(); takeNextTurn();');
  h.evalGame('unitById("kael").hp=0; state.activeId="ren"; state.enemy.hp=1; render();');
  h.key('1');
  const log = h.element('battleLog');
  a.match(log.textContent, /Ren strikes/);
  a.equal(h.evalGame('state.enemy.hp'), 0);
  while (h.windows.Tidewheel.profile.victories === 0) h.tick();
  a.match(log.textContent, /Ilea:/);
  const saves = h.saves();
  h.evalGame('takeNextTurn(); enemyTurn(); finish(true);');
  a.equal(h.windows.Tidewheel.profile.victories, 1);
  a.equal(h.saves(), saves);

  h.evalGame('returnToField(); beginEncounter(); state.activeId="kael"; state.party[0].hp=50; render();');
  h.key('2');
  h.element('commandContent').parts['skill:undertow'].click();
  a.match(log.textContent, /The current pulls it off balance/);
  a.equal(h.evalGame('unitById("kael").mp'), h.evalGame('unitById("kael").maxMp') - 6);
});
