'use strict';
const $=s=>document.querySelector(s);
const all=s=>[...document.querySelectorAll(s)];
const menu=$('.menu'), nav=$('nav');
const navLinks=all('nav a');
const filters=all('[data-filter]'), projects=all('.project');
const dialog=$('#case'), stories=all('.story');
let opener=null, lastSection='#overview', returnUrl=null;
function setMenu(open){
  nav.classList.toggle('open',open);
  menu.setAttribute('aria-expanded',String(open));
}
menu.addEventListener('click',()=>setMenu(!nav.classList.contains('open')));
function hideTips(except){
  all('.plus').forEach(b=>{
    if(b!==except){
      b.setAttribute('aria-expanded','false');
      b.nextElementSibling.hidden=true;
    }
  });
}
all('.plus').forEach(btn=>btn.addEventListener('click',()=>{
  const popup=btn.nextElementSibling;
  hideTips(btn);
  popup.hidden=!popup.hidden;
  btn.setAttribute('aria-expanded',String(!popup.hidden));
}));
document.addEventListener('click',e=>{
  if(!e.target.closest('.menu'))setMenu(false);
  if(!e.target.closest('.hot')||e.target.closest('.case-link'))hideTips();
});
document.addEventListener('focusin',e=>{
  if(!e.target.closest('.hot'))hideTips();
  if(!e.target.closest('header'))setMenu(false);
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!dialog.open){
    const b=$('.plus[aria-expanded="true"]');
    if(b){hideTips();b.focus({preventScroll:true})}
    if(nav.classList.contains('open')){setMenu(false);menu.focus()}
  }
});
filters.forEach(btn=>btn.addEventListener('click',()=>{
  filters.forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));
  const choice=btn.dataset.filter;
  let shown=0;
  projects.forEach(project=>{
    project.hidden=choice!=='all'&&!project.dataset.category.split(' ').includes(choice);
    if(!project.hidden) shown++;
  });
  $('#filter-status').textContent='Showing '+shown+' projects in '+btn.textContent+'.';
}));
function activeSection(){
  const threshold=window.innerHeight*.31;
  const link=navLinks.filter(a=>$(a.hash).getBoundingClientRect().top<=threshold).at(-1)||navLinks[0];
  lastSection=link.hash;
  for(const item of navLinks){
    item.classList.toggle('active',item===link);
    if(item===link)item.setAttribute('aria-current','location');
    else item.removeAttribute('aria-current');
  }
}
window.addEventListener('scroll',activeSection,{passive:true});
window.addEventListener('resize',activeSection);
activeSection();
function route(){
  const index=stories.findIndex(s=>'#'+s.id===location.hash);
  if(index<0){
    if(dialog.open)dialog.close();
    return;
  }
  stories.forEach((s,i)=>s.hidden=i!==index);
  $('#counter').textContent='Project '+String(index+1).padStart(2,'0')+' of '+String(stories.length).padStart(2,'0');
  dialog.setAttribute('aria-labelledby',stories[index].querySelector('h2').id);
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
  $('#close').focus({preventScroll:true});
}
all('.case-link').forEach(link=>link.addEventListener('click',e=>{
  if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;
  e.preventDefault();
  if(dialog.open)history.replaceState({project:true},'',link.hash);
  else{
    returnUrl=location.pathname+location.search+location.hash;
    opener=link.closest('.hot')?.querySelector('.plus')||link;
    history.pushState({project:true},'',link.hash);
  }
  route();
}));
function closeCase(){
  if(history.state?.project&&returnUrl){history.back();return}
  history.replaceState(null,'',returnUrl||'#projects');
  dialog.close();
  if(!opener)$('#projects').scrollIntoView({behavior:'instant'});
}
$('#close').addEventListener('click',closeCase);
dialog.addEventListener('cancel',e=>{e.preventDefault();closeCase()});
dialog.addEventListener('close',()=>{
  if(opener)opener.focus({preventScroll:true});
  opener=null;returnUrl=null;
});
dialog.addEventListener('click',e=>{
  if(e.target===dialog){
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeCase();
  }
});
window.addEventListener('hashchange',route);
window.addEventListener('popstate',route);
route();

