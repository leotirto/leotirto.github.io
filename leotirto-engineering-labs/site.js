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
}
function hidePins(except){
  all('.pin').forEach(pin=>{
    if(pin===except)return;
    pin.setAttribute('aria-expanded','false');
    pin.nextElementSibling.hidden=true;
  });
}
menu.onclick=()=>setMenu(!nav.classList.contains('open'));
all('.pin').forEach(pin=>pin.onclick=()=>{
  const box=pin.nextElementSibling;
  hidePins(pin);
  box.hidden=!box.hidden;
  pin.setAttribute('aria-expanded',String(!box.hidden));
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
function markSection(){
  const bottom=window.scrollY+window.innerHeight>=document.documentElement.scrollHeight-4;
  const selected=bottom ? links.at(-1) : links.filter(a=>$(a.hash).getBoundingClientRect().top<=window.innerHeight*.28).at(-1);
  for(const link of links){
    if(selected===link)link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  }
}
window.addEventListener('scroll',markSection,{passive:true});
window.addEventListener('resize',markSection);
markSection();

filters.forEach(btn=>btn.onclick=()=>{
  filters.forEach(b=>b.setAttribute('aria-pressed',String(btn===b)));
  const type=btn.dataset.filter;
  let count=0;
  for(const p of projects){
    p.hidden=type!=='all'&&!p.dataset.category.split(' ').includes(type);
    if(!p.hidden)count++;
  }
  $('#filter-status').textContent='Showing '+count+' projects. Filtered by '+btn.textContent+'.';
  $('#project-title sup').textContent=String(count).padStart(2,'0');
  markSection();
});

function route(){
  const idx=stories.findIndex(s=>'#'+s.id===location.hash);
  stopReplay();
  if(studio.open)studio.close();
  if(idx<0){
    if(dialog.open)dialog.close();
    return;
  }
  stories.forEach((s,i)=>s.hidden=i!==idx);
  $('#counter').textContent='Project '+String(idx+1).padStart(2,'0')+' / '+String(stories.length).padStart(2,'0');
  dialog.setAttribute('aria-labelledby',stories[idx].querySelector('h2').id);
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
  $('#close').focus({preventScroll:true});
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
  if(opener)opener.focus({preventScroll:true});
  opener=null;priorUrl=null;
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
  if(selectModel)selectModel(id);
  if(!picture.hidden){
    picture.src='assets/'+id+'.webp';
    picture.alt=$('[data-model="'+id+'"]').textContent+' illustration';
    $('#model-info').textContent=desc+' Showing a static preview because the 3D viewer could not load.';
  }
}
function openStudio(btn){
  studioOpener=btn;
  studio.showModal();
  studio.scrollTop=0;
  selectPart(btn.dataset.part);
  if(!importing){
    importing=import('./studio.js?v=2').then(module=>{
      selectModel=module.initStudio(stage);
      selectPart(activeModel);
    }).catch(()=>{
      selectModel=null;picture.hidden=false;
      [stage,$('.stage-hint'),$('.zoom'),$('.model-controls label')].forEach(el=>el.hidden=true);
      selectPart(activeModel);
    });
  }
}
all('[data-part]').forEach(btn=>{
  btn.onclick=()=>openStudio(btn);
  if(btn.classList.contains('corner'))btn.setAttribute('aria-label','Explore '+$('[data-model="'+btn.dataset.part+'"]').textContent+' in 3D');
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
function frameAt(t){
  const context=preview.getContext('2d');
  const sky=context.createLinearGradient(0,0,900,660);
  sky.addColorStop(0,'#12357f');sky.addColorStop(1,'#091937');
  context.fillStyle=sky;context.fillRect(0,0,1000,660);
  function circle(x,y,r,fill,stroke){
    context.beginPath();context.arc(x,y,r,0,Math.PI*2);
    if(fill){context.fillStyle=fill;context.fill()}
    if(stroke){context.strokeStyle=stroke;context.lineWidth=3;context.stroke()}
  }
  const liquid=context.createRadialGradient(500,318,0,500,330,277);
  liquid.addColorStop(0,'#123b8b');liquid.addColorStop(.85,'#10265d');liquid.addColorStop(1,'#2458b9');
  circle(500,330,294,null,'#3c68c0');circle(500,330,276,liquid,'#a0ceff');
  const bytes=frames[t/10];
  for(let i=0;i<245;i++){
    const x=(bytes.charCodeAt(2*i)-127)/127,y=(bytes.charCodeAt(2*i+1)-127)/127;
    circle(500+x*276,330+y*276,4+i%4,['#7af1ee','#a2e7ff','#67bfff'][i%3]);
  }
  context.fillStyle='#cae7ff';context.font='22px Mono, monospace';
  context.fillText('SIMULATION',42,62);context.fillText(t+' s',860,62);
  $('#replay output').textContent=t+' s';track.value=t;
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

