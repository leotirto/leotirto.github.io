'use strict';
const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const menu=$('.menu'), nav=$('nav'), links=all('nav a');
const dialog=$('#case'), stories=all('.story'), studio=$('#studio');
const filters=all('.filters button'), projects=all('.project');
let opener=null, priorUrl=null, studioOpener=null;

function setMenu(isOpen){
  nav.classList.toggle('open',isOpen);
  menu.setAttribute('aria-expanded',String(isOpen));
  if(isOpen)nav.scrollTop=0;
}
function hidePins(except){
  all('.pin').forEach(pin=>{
    if(pin===except)return;
    pin.setAttribute('aria-expanded','false');
    pin.nextElementSibling.hidden=true;
  });
}
menu.onclick=event=>{
  const opening=!nav.classList.contains('open');
  setMenu(opening);
  if(opening&&event.detail===0)links[0].focus({preventScroll:true});
};
all('.pin').forEach(pin=>pin.onclick=()=>{
  const box=pin.nextElementSibling;
  hidePins(pin);
  box.hidden=!box.hidden;
  pin.setAttribute('aria-expanded',String(!box.hidden));
  if(!box.hidden&&readingArea()===pageScroll)box.scrollIntoView({block:'nearest',inline:'nearest'});
});
document.addEventListener('click',e=>{
  if(!e.target.closest('.menu')) setMenu(false);
  if(!e.target.closest('.spot') || e.target.closest('.case-link'))hidePins();
});
document.addEventListener('focusin',e=>{
  if(!e.target.closest('.spot'))hidePins();
  if(!e.target.closest('header'))setMenu(false);
});
document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||dialog.open||studio.open)return;
  const pin=$('.pin[aria-expanded="true"]');
  if(pin){hidePins();pin.focus({preventScroll:true})}
  if(nav.classList.contains('open')){setMenu(false);menu.focus()}
});
// Compact screens have a scrollable reading area above the contact row.
const pageScroll=$('.page-scroll');
function readingArea(){
  return pageScroll.clientHeight < pageScroll.scrollHeight ? pageScroll : document.scrollingElement;
}
function markSection(){
  const area=readingArea();
  const bottom=area.scrollTop+area.clientHeight>=area.scrollHeight-4;
  const selected=bottom ? links.at(-1) : links.filter(a=>$(a.hash).getBoundingClientRect().top<=Math.max($('header').offsetHeight+5,area.clientHeight*.28)).at(-1);
  for(const link of links){
    if(selected===link)link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  }
}
pageScroll.addEventListener('scroll',markSection,{passive:true});
window.addEventListener('scroll',markSection,{passive:true});
window.addEventListener('resize',()=>{
  if(nav.classList.contains('open')&&!menu.offsetWidth)setMenu(false);
  markSection();
});
markSection();

filters.forEach(btn=>btn.onclick=()=>{
  pauseTransfers();
  filters.forEach(b=>b.setAttribute('aria-pressed',String(btn===b)));
  const type=btn.dataset.filter;
  let count=0;
  for(const p of projects){
    p.hidden=type!=='all'&&!p.dataset.category.split(' ').includes(type);
    if(!p.hidden)count++;
  }
  $('#filter-status').textContent='Showing '+count+' projects. Filtered by '+btn.textContent+'.';
  $('#project-title sup').textContent=String(count).padStart(2,'0');
  refreshMotion();
  markSection();
});

// Keep the gallery operable even when the browser declines automatic playback.
const cellmaticViews=all('.cellmatic-views button');
function showCellmatic(id){
  for(const view of cellmaticViews){
    const target=view.getAttribute('aria-controls');
    view.setAttribute('aria-pressed',String(id===target));
    document.getElementById(target).hidden=id!==target;
  }
  const demo=id==='cellmatic-motion';
  $('#cellmatic-photos').hidden=demo;
  $('.cellmatic-caption').textContent=demo
    ?'Concept animation with a simplified layout.':'Product images © FORMULATRIX';
  refreshMotion();
}
for(const button of cellmaticViews){
  button.onclick=()=>showCellmatic(button.getAttribute('aria-controls'));
}

// Inline cards and detail views keep independent playheads. Only an explicit
// play/restart may scroll the page or override the visitor's motion preference.
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const transferPlayers=all('.transfer-player video');
const studies=transferPlayers.map(video=>({
  video,card:video.closest('.project'),reader:video.closest('dialog'),
  mode:'auto',visible:0,hovered:false
}));
function pauseTransfers(except){
  for(const item of studies){
    if(item.video===except)continue;
    if(item.mode==='playing')item.mode='auto';
    if(!item.video.paused)item.video.pause();
  }
}
function refreshMotion(){
  const disabled=motion.matches||navigator.connection?.saveData;
  const available=item=>!document.hidden&&!studio.open&&!!item.reader===dialog.open
    &&!item.video.closest('[hidden]')&&item.visible>0;
  // A manual play takes precedence. Hover isolates one study on desktop.
  const selected=studies.find(item=>available(item)&&item.mode==='playing')
    ||studies.find(item=>available(item)&&item.visible>=.4&&item.hovered&&item.mode==='auto');
  for(const item of studies){
    const {video}=item;
    video.loop=!disabled;
    if(!available(item)){
      if(!video.paused)video.pause();
      if(item.mode==='playing')item.mode='auto';
      continue;
    }
    if(item.mode!=='auto')continue;
    if(disabled||item.visible<.4||(selected&&item!==selected)){
      if(!video.paused)video.pause();
      continue;
    }
    if(video.paused&&!video.error){
      video.muted=true;
      video.play().catch(error=>{
        if(error.name!=='AbortError'&&item.mode==='auto'){
          item.mode='paused';
          item.reflectState();
        }
      });
    }
  }
}
for(const item of studies){
  const {video,card}=item;
  if(card){
    card.addEventListener('pointerenter',event=>{
      if(event.pointerType!=='mouse')return;
      item.hovered=true;
      refreshMotion();
    });
    card.addEventListener('pointerleave',()=>{
      item.hovered=false;
      refreshMotion();
    });
  }
  const figure=video.closest('figure'), panel=figure.querySelector('.transfer-controls');
  const toggle=panel.querySelector('.transfer-play'), reset=panel.querySelector('.transfer-reset');
  const slider=panel.querySelector('input'), phase=figure.querySelector('.transfer-phase');
  const delider=figure.dataset.study==='delider';
  const incubator=figure.dataset.study==='cellmatic';
  const study=incubator?'incubator motion':delider?'delider motion':'robot motion';
  const steps=figure.nextElementSibling?.matches('.delider-steps')?figure.nextElementSibling:null;
  let pending=null;
  const duration=()=>Number.isFinite(video.duration)&&video.duration>0 ? video.duration : 0;
  function reflect(t){
    // The delider clip has 216 frames. The cutaway spans frames 80 through 123.
    const frame=t*216;
    const f=t*288;
    const next=incubator
      ? f<4?'Ready':f<36?'Collecting plate':f<57?'Retracting':f<81?'Raising plate':
        f<114?'Delivering plate':f<164?'At handoff':f<197?'Retrieving plate':
        f<221?'Lowering plate':f<255?'Returning plate':'In storage'
      :delider
      ? frame<30?'Approach':frame<40?'Lid contact':frame<80?'Sliding in':
        frame<124?'Grip · cutaway':frame<151?'Seating':frame<162?'Lid secured':
        frame<195?'Plate lowering':'Lid retained'
      : t<.055?'Home':t<.227?'Extending':t<.4?'Turning':t<.60?'Handoff':t<.774?'Turning back':t<.945?'Retracting':'Home';
    if(phase.textContent!==next){
      phase.textContent=next;
      if(steps){
        const current=frame<30?-1:frame<80?0:frame<162?1:2;
        [...steps.children].forEach((button,i)=>{
          if(i===current)button.setAttribute('aria-current','step');
          else button.removeAttribute('aria-current');
        });
      }
    }
    slider.value=Math.round(t*1000);
    slider.setAttribute('aria-valuetext',next+', '+Math.round(t*100)+'%');
  }
  function update(){
    if(pending===null&&duration())reflect(video.currentTime/video.duration);
  }
  function playState(){
    const label=video.ended?'Replay':video.paused?'Play':'Pause';
    toggle.querySelector('span').textContent=label;
    toggle.classList.toggle('playing',!video.paused);
    toggle.setAttribute('aria-label',label+' '+study);
    if(video.ended&&item.mode==='playing')item.mode='paused';
  }
  item.reflectState=playState;
  function fallback(){
    item.mode='native';
    video.controls=true;
    panel.hidden=true;
    if(steps)steps.hidden=true;
    phase.textContent=video.error?'Preview unavailable':'';
  }
  function start(){
    item.mode='playing';
    pauseTransfers(video);
    // On short screens, bringing just the button into view can hide the carrier.
    const reader=figure.closest('dialog');
    const area=reader||readingArea();
    const header=(reader?reader.querySelector('.dialog-head'):$('header')).getBoundingClientRect();
    const bottom=area===document.scrollingElement?innerHeight:area.getBoundingClientRect().bottom;
    if(video.getBoundingClientRect().top<header.bottom||panel.getBoundingClientRect().bottom>bottom){
      figure.scrollIntoView({block:'start',inline:'nearest',behavior:'instant'});
    }
    if(video.ended||duration()&&video.currentTime>=video.duration-.015)video.currentTime=0;
    video.play().catch(error=>{if(error.name!=='AbortError')fallback()});
  }
  video.addEventListener('error',fallback);
  video.addEventListener('play',playState);
  video.addEventListener('pause',playState);
  video.addEventListener('ended',()=>{playState();update()});
  video.addEventListener('timeupdate',update);
  video.addEventListener('seeked',()=>{update();playState()});
  video.addEventListener('loadedmetadata',()=>{
    if(pending!==null&&duration()){
      video.currentTime=pending*video.duration;
      pending=null;
    }
  });
  toggle.onclick=()=>{
    if(video.paused)start();
    else{
      item.mode='paused';
      video.pause();
      refreshMotion();
    }
  };
  reset.onclick=()=>{
    pending=null;
    video.currentTime=0;
    start();
  };
  function seek(t){
    item.mode='paused';
    video.pause();
    refreshMotion();
    reflect(t);
    if(duration())video.currentTime=t*video.duration;
    else{
      const first=pending===null;
      pending=t;
      if(first)video.load();
    }
  }
  slider.addEventListener('input',()=>seek(slider.valueAsNumber/1000));
  if(steps){
    for(const button of steps.children){
      button.onclick=()=>{
        seek((Number(button.dataset.frame)+.5)/216);
        // A browser may scroll the button into view and hide the frame above it.
        const reader=figure.closest('dialog');
        const top=reader.querySelector('.dialog-head').getBoundingClientRect().bottom+3;
        const bottom=reader.getBoundingClientRect().bottom-3;
        const start=video.getBoundingClientRect().top, end=steps.getBoundingClientRect().bottom;
        if(start<top||end>bottom){
          reader.scrollBy({top:start-top,behavior:'instant'});
        }
      };
    }
  }
  if(!video.error){
    if(steps)steps.hidden=false;
    video.controls=false;
    panel.hidden=false;
  }
}
if('IntersectionObserver' in window){
  const watchMotion=new IntersectionObserver(entries=>{
    for(const entry of entries){
      const item=studies.find(s=>s.video===entry.target);
      item.visible=entry.intersectionRatio;
      if(!item.visible)item.hovered=false;
    }
    refreshMotion();
  },{threshold:[0,.01,.4]});
  transferPlayers.forEach(video=>watchMotion.observe(video));
}else{
  // Without a viewport observer keep controls manual.
  for(const item of studies){item.visible=1;item.mode='paused'}
}
document.addEventListener('visibilitychange',refreshMotion);
window.addEventListener('pagehide',()=>pauseTransfers());
window.addEventListener('pageshow',refreshMotion);
motion.addEventListener('change',refreshMotion);
navigator.connection?.addEventListener?.('change',refreshMotion);
studio.addEventListener('close',refreshMotion);

function route(){
  const idx=stories.findIndex(s=>'#'+s.id===location.hash);
  stopReplay();
  pauseTransfers();
  if(studio.open)studio.close();
  if(idx<0){
    if(dialog.open)dialog.close();
    refreshMotion();
    return;
  }
  stories.forEach((s,i)=>s.hidden=i!==idx);
  // Follow the filtered grid when the reader was opened there. A direct link
  // or an experience entry still navigates the full portfolio.
  const visible=opener?.closest('.project')
    ? projects.filter(card=>!card.hidden).map(card=>card.querySelector('h3 a').hash)
    : [];
  const sequence=visible.includes(location.hash)?visible:stories.map(story=>'#'+story.id);
  const position=sequence.indexOf(location.hash);
  const next=stories[idx].querySelector('.next');
  next.hidden=sequence.length<2;
  next.href=sequence[(position+1)%sequence.length];
  $('#counter').textContent='Project '+String(position+1).padStart(2,'0')+' / '+String(sequence.length).padStart(2,'0');
  dialog.setAttribute('aria-labelledby',stories[idx].querySelector('h2').id);
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
  $('#close').focus({preventScroll:true});
  if(stories[idx].id==='work-cellmatic'){
    showCellmatic(opener?.hasAttribute('data-photos')?'cellmatic-handoff':'cellmatic-motion');
  }else refreshMotion();
  if(stories[idx].id==='work-cell-motion')loadReplay();
}
all('.case-link').forEach(a=>a.addEventListener('click',e=>{
  if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;
  e.preventDefault();
  const fromStudio=studio.open;
  if(fromStudio)studio.close();
  if(dialog.open)history.replaceState(history.state,'',a.hash);
  else{
    priorUrl=location.pathname+location.search+location.hash;
    opener=fromStudio?studioOpener:a.closest('.spot')?.querySelector('.pin')||a;
    history.pushState({project:true},'',a.hash);
  }
  route();
}));
function closeProject(){
  if(priorUrl && history.state?.project){history.back();return}
  history.replaceState(null,'',priorUrl||'#projects');
  dialog.close();
  if(!opener)$('#projects').scrollIntoView({behavior:'instant'});
}
$('#close').onclick=closeProject;
dialog.oncancel=e=>{e.preventDefault();closeProject()};
dialog.onclose=()=>{
  stopReplay();
  pauseTransfers();
  if(opener)opener.focus({preventScroll:true});
  opener=null;priorUrl=null;
  refreshMotion();
};
for(const box of [dialog,studio])box.addEventListener('click',e=>{
  if(e.target!==box)return;
  const b=box.getBoundingClientRect();
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom){
    if(box===studio)studio.close();else closeProject();
  }
});
window.addEventListener('hashchange',route);

// Load the 3D renderer only when a visitor asks for it.
const models={
  cellmatic:['cellmatic','The lift moves a plate between storage and a robotic handoff port.'],
  transfer:['transfer','One actuator drives the telescoping slides and turns the carrier through a belt and pulley system.'],
  delider:['delider','Paired leaf springs press the jaws against the lid as the plate lowers.'],
  wheel:['mecanum','Angled rollers let a Mecanum drive combine forward and sideways motion.'],
  pinion:['robot-lift','The pinion converts motor rotation into linear travel along the rack.'],
  gimbal:['handoff','Nested frames allow a support to tilt about two perpendicular axes.']
};
const stage=$('#stage canvas'), picture=$('#fallback');
let selectModel, activeModel, importing;
function selectPart(id){
  activeModel=id;
  const [project,desc]=models[id];
  all('[data-model]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.model===id)));
  $('.model-controls a').href='#work-'+project;
  $('#model-info').textContent=desc+' Concept model, not to scale.';
  stage.setAttribute('aria-label',$('[data-model="'+id+'"]').textContent+'. Drag or use arrow keys to rotate. Use plus and minus to zoom.');
  if(selectModel)selectModel(id);
  if(!picture.hidden){
    picture.src='assets/'+(id==='cellmatic'?'cellmatic-motion':id)+'.webp?v=6';
    picture.alt=$('[data-model="'+id+'"]').textContent+' illustration';
    $('#model-info').textContent=desc+' Showing a static preview because the 3D viewer could not load.';
  }
}
function openStudio(btn){
  pauseTransfers();
  studioOpener=btn;
  studio.showModal();
  studio.scrollTop=0;
  selectPart(btn.dataset.part);
  if(!importing){
    importing=import('./studio.js?v=7').then(module=>{
      selectModel=module.initStudio(stage);
      selectPart(activeModel);
    }).catch(()=>{
      selectModel=null;picture.hidden=false;
      [stage,$('.stage-hint'),$('.zoom'),$('.model-controls label'),$('.studio-motion')].forEach(el=>el.hidden=true);
      selectPart(activeModel);
    });
  }
}
all('[data-part]').forEach(btn=>{
  btn.onclick=()=>openStudio(btn);
  if(btn.matches('.corner,.inline-3d'))btn.setAttribute('aria-label','Explore '+$('[data-model="'+btn.dataset.part+'"]').textContent+' in 3D');
});
all('[data-model]').forEach(b=>b.onclick=()=>selectPart(b.dataset.model));
$('#exit').onclick=()=>studio.close();

// Low-resolution, normalized display positions, sampled from the simulation.
const replay=$('#replay'), track=$('#replay input'), play=$('#replay button');
let frames, clock=null, preview;
function stopReplay(){
  clearInterval(clock);clock=null;
  play.classList.remove('playing');
  play.setAttribute('aria-label','Play simulation preview');
}
function frameAt(t,surface=preview){
  const context=surface.getContext('2d');
  const sky=context.createLinearGradient(0,0,900,660);
  sky.addColorStop(0,'#43352e');sky.addColorStop(1,'#161514');
  context.fillStyle=sky;context.fillRect(0,0,1000,660);
  function circle(x,y,r,fill,stroke){
    context.beginPath();context.arc(x,y,r,0,Math.PI*2);
    if(fill){context.fillStyle=fill;context.fill()}
    if(stroke){context.strokeStyle=stroke;context.lineWidth=3;context.stroke()}
  }
  const liquid=context.createRadialGradient(500,318,0,500,330,277);
  liquid.addColorStop(0,'#35312e');liquid.addColorStop(.85,'#272523');liquid.addColorStop(1,'#8e370f');
  circle(500,330,294,null,'#d96123');circle(500,330,276,liquid,'#ffbb89');
  const bytes=frames[t/10];
  for(let i=0;i<245;i++){
    const x=(bytes.charCodeAt(2*i)-127)/127,y=(bytes.charCodeAt(2*i+1)-127)/127;
    circle(500+x*276,330+y*276,4+i%4,['#ffa05f','#ffd99c','#ff6e26'][i%3]);
  }
  context.fillStyle='#ffe1bf';context.font='22px Mono, monospace';
  context.fillText('SIMULATION',42,62);context.fillText(t+' s',860,62);
  if(surface===preview){$('#replay output').textContent=t+' s';track.value=t}
}
async function loadReplay(){
  if(frames)return;
  try{
    const response=await fetch('assets/replay.json');
    if(!response.ok) return;
    const data=await response.json();
    if(frames)return;
    frames=data.map(f=>atob(f));
    preview=document.createElement('canvas');preview.width=1000;preview.height=660;
    preview.setAttribute('role','img');preview.setAttribute('aria-label','Modeled positions of 245 suspended markers in a circular well.');
    frameAt(0);
    $('#work-cell-motion figure img').replaceWith(preview);
    replay.hidden=false;
  }catch{ /* The static preview and full simulation link remain available. */ }
}
track.oninput=()=>{stopReplay();frameAt(Number(track.value))};
play.onclick=()=>{
  if(clock!==null){stopReplay();return}
  if(track.valueAsNumber>=600)frameAt(0);
  play.classList.add('playing');play.setAttribute('aria-label','Pause simulation preview');
  clock=setInterval(()=>{
    frameAt(Math.min(track.valueAsNumber+10,600));
    if(track.valueAsNumber>=600) stopReplay();
  },165);
};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopReplay()});
route();


all('.cite').forEach(button=>{
  const box=button.closest('.paper').querySelector('textarea');
  let timer;
  button.setAttribute('aria-live','polite');
  button.addEventListener('click',async()=>{
    clearTimeout(timer);
    if(!box.hidden){box.hidden=true;button.textContent='Copy citation';return}
    try{
      await navigator.clipboard.writeText(button.dataset.citation);
      button.textContent='Citation copied';
      timer=setTimeout(()=>button.textContent='Copy citation',2400);
    }catch{
      box.value=button.dataset.citation;
      box.hidden=false;
      button.textContent='Hide citation';
      box.focus();box.select();
    }
  });
});


// The drawing and the hero image share one square coordinate space.
const root=document.documentElement;
const redraw=$('#redraw');
let introTimer;
function finishIntro(){
  clearTimeout(introTimer);
  root.classList.remove('intro','opening');
  redraw.lastElementChild.textContent='Replay';
  redraw.setAttribute('aria-label','Replay humanoid drawing');
}
function drawHero(initial=false){
  finishIntro();
  if(motion.matches)return;
  hidePins();
  // Flush the previous animation so an immediate replay restarts all strokes.
  void $('.sketch').getBoundingClientRect();
  root.classList.add('intro');
  if(initial)root.classList.add('opening');
  redraw.lastElementChild.textContent='Skip';
  redraw.setAttribute('aria-label','Skip humanoid drawing');
  introTimer=setTimeout(finishIntro,4060);
}
redraw.onclick=()=>root.classList.contains('intro') ? finishIntro() : drawHero();
redraw.hidden=motion.matches;
if(root.classList.contains('intro'))drawHero(true);
motion.addEventListener('change',()=>{
  finishIntro();
  redraw.hidden=motion.matches;
});
function progress(){
  const area=readingArea(),distance=area.scrollHeight-area.clientHeight;
  $('#reading').style.transform='scaleX('+Math.min(1,Math.max(0,area.scrollTop/Math.max(distance,1)))+')';
}
pageScroll.addEventListener('scroll',progress,{passive:true});
window.addEventListener('scroll',progress,{passive:true});
window.addEventListener('resize',progress);
filters.forEach(btn=>btn.addEventListener('click',progress));
progress();

if('IntersectionObserver' in window){
  const enter=new IntersectionObserver(entries=>{
    let delay=0;
    for(const item of entries){
      if(!item.isIntersecting)continue;
      enter.unobserve(item.target);
      if(motion.matches || item.boundingClientRect.top<50)continue;
      const node=item.target;
      node.style.setProperty('--delay',Math.min(180,delay)+'ms');
      node.classList.add('rise');
      delay+=64;
      setTimeout(()=>node.classList.remove('rise'),900);
    }
  },{threshold:.025});
  all('.section-top, .project, .record, .skill, .event, .contact-row').forEach(node=>enter.observe(node));
}

// Visitors can scrub the same models and simulation frames used by the dialogs.
async function preparePreview(box){
  const key=box.dataset.view,card=box.closest('.project'),area=box.parentElement;
  const canvas=box.querySelector('canvas'),range=box.querySelector('input');
  let draw;
  if(key==='cells'){
    await loadReplay();
    if(!frames)return;
    canvas.width=1000;canvas.height=660;
    draw=x=>frameAt(x,canvas);
  }else{
    const {initStudio}=await import('./studio.js?v=7');
    let render;
    draw=x=>{
      render ||= initStudio(canvas,key);
      render(x/100);
    };
  }
  box.hidden=false;
  const max=Number(range.max),inc=Number(range.step);
  let anim,manual=false,seed=0,last=0;
  function change(){
    draw(range.valueAsNumber);
    area.classList.toggle('active',range.valueAsNumber>0);
  }
  function stop(){
    cancelAnimationFrame(anim);
    if(manual)return;
    range.value=0;
    area.classList.remove('active');
  }
  function manualControl(){
    manual=true;
    cancelAnimationFrame(anim);
  }
  function step(t){
    if(motion.matches||document.hidden||dialog.open||studio.open||card.hidden){stop();return}
    if(!seed)seed=t;
    const u=Math.min(1,(t-seed)/2550);
    if(t-last>=40){
      const f=key==='cells'?u:(1-Math.cos(2*Math.PI*u))*.5;
      range.value=Math.round(max*f/inc)*inc;
      change();last=t;
    }
    if(u<1)anim=requestAnimationFrame(step);
    else if(key!=='cells')stop();
  }
  card.addEventListener('pointerenter',event=>{
    if(manual||motion.matches||event.pointerType!=='mouse')return;
    seed=last=0;
    anim=requestAnimationFrame(step);
  });
  card.addEventListener('pointerleave',stop);
  range.addEventListener('focus',manualControl);
  range.addEventListener('pointerdown',manualControl);
  range.addEventListener('input',()=>{manualControl();change()});
  range.addEventListener('change',()=>{if(range.valueAsNumber===0)manual=false});
}
function initCard(box){
  preparePreview(box).catch(()=>{box.hidden=true});
}
if('IntersectionObserver' in window){
  const nearby=new IntersectionObserver(entries=>{
    for(const item of entries){
      if(!item.isIntersecting)continue;
      nearby.unobserve(item.target);initCard(item.target.querySelector('.preview'));
    }
  },{rootMargin:'240px'});
  all('.preview').forEach(box=>nearby.observe(box.parentElement));
}else all('.preview').forEach(initCard);


// Keep the native mailto link usable even if JavaScript or the clipboard is unavailable.
function setupPortfolioEmail(){
  const dock=$('.email-dock'), link=$('.email-link'), options=$('#email-options');
  const address=$('.email-address'), copy=$('.email-copy');
  const draft=new URL(link.href);
  address.textContent=decodeURIComponent(draft.pathname);
  const gmail=new URL('https://mail.google.com/mail/');
  gmail.search=new URLSearchParams({
    view:'cm',fs:'1',to:address.textContent,
    su:draft.searchParams.get('subject'),body:draft.searchParams.get('body')
  });
  $('.email-web').href=gmail.href;

  let reset;
  function dismiss(restoreFocus=false){
    options.hidden=true;
    link.setAttribute('aria-expanded','false');
    clearTimeout(reset);
    copy.textContent='Copy address';
    if(restoreFocus)link.focus({preventScroll:true});
  }
  // A modal makes the rest of the page inert. Keep the one shortcut inside
  // the topmost dialog, including a studio opened from a project.
  const home=dock.parentNode, next=dock.nextSibling;
  function placeShortcut(){
    const layer=studio.open ? studio : dialog.open ? dialog : home;
    if(dock.parentNode===layer)return;
    if(!options.hidden)dismiss();
    layer.insertBefore(dock,layer===home?next:null);
  }
  const layers=new MutationObserver(placeShortcut);
  for(const layer of [dialog,studio]){
    layers.observe(layer,{attributes:true,attributeFilter:['open']});
  }
  placeShortcut(); // A direct project URL can open the reader before setup.

  link.addEventListener('click',event=>{
    if(event.ctrlKey||event.metaKey||event.altKey||event.shiftKey)return;
    // Leave the default action intact. Offer alternatives in the original tab.
    link.setAttribute('aria-expanded','true');
    options.hidden=false;
  });
  $('.email-close').addEventListener('click',()=>dismiss(true));
  function outside(event){
    if(!options.hidden&&!dock.contains(event.target))dismiss();
  }
  document.addEventListener('click',outside);
  document.addEventListener('focusin',outside);
  document.addEventListener('keydown',event=>{
    if(event.key!=='Escape'||options.hidden)return;
    event.preventDefault(); // Close the email options without leaving the project.
    dismiss(true);
  });
  copy.addEventListener('click',async()=>{
    clearTimeout(reset);
    try{
      await navigator.clipboard.writeText(address.textContent);
      copy.textContent='Copied';
    }catch{
      if(options.hidden)return;
      const selection=window.getSelection();
      if(selection)selection.selectAllChildren(address);
      copy.textContent='Copy manually';
    }
    reset=setTimeout(()=>{copy.textContent='Copy address'},2500);
  });
}
setupPortfolioEmail();
