'use strict';
const el=id=>document.getElementById(id),all=s=>[...document.querySelectorAll(s)], put=(id,s)=>el(id).textContent=s, html=(id,s)=>el(id).innerHTML=s;
const ids=['gimbal','rocker','post'],geos=COMPACT6_GEOMETRY,choices=Decision.entries.slice(0,3),D=Compact.D;
const titles=['Short torsion gimbal','Crowned spider','Bending post'],letters='ABC';
const icons=[
'<rect x="5" y="3" width="50" height="52" rx="3" stroke="#425973" stroke-width="4"/><path d="M7 29H53 M30 10V48" stroke="#de8c1d" stroke-width="2.6"/><rect x="18" y="9" width="24" height="40" stroke="#3474b3" stroke-width="4"/><rect x="23" y="22" width="14" height="14" stroke="#11988f" stroke-width="4" fill="#fff"/>',
'<rect x="4" y="3" width="52" height="52" rx="4" stroke="#425973" stroke-width="5"/><path d="M6 29H54 M30 5V53" stroke="#de8c1d" stroke-width="3"/><rect x="21" y="20" width="18" height="18" rx="2" fill="#11988f"/><circle cx="30" cy="29" r="4" fill="#e7fafc"/>',
'<path d="M24 16 Q28 20 28 22 V38 Q28 41 24 44 H36 Q32 41 32 38 V22 Q32 20 36 16" fill="#de8c1d"/><rect x="11" y="9" width="38" height="9" rx="2" fill="#11988f"/><rect x="3" y="43" width="54" height="9" rx="2" fill="#425973"/><path d="M11 43v9M49 43v9M17 9v9M43 9v9" stroke="#fff" stroke-width="2"/>'];
const note=[
'Two opposed PET-CF webs twist about X. The intermediate frame carries the second pair about Y. The fixed rim, feet, webs and carrier form one print. Each 0.8 × 3.2 mm web has a 9.6 mm straight span between R1.2 roots.',
'Four 20 × 1.2 × 0.6 mm radial leaves connect the rim to the hub. The R4.1 spherical underside bears directly on a flat machine surface. Two arms mainly bend and two mainly twist for each axis. Use Bottom and Front to inspect the contact.',
'One Ø1.6 mm neck bends in two directions between the foot and upper flange. The face gap is 10 mm with an 8.4 mm straight section and R0.8 roots. The carrier shifts laterally as the neck bends. Side loads and yaw torque can move it further.'];
function fmt(x,n=2){return Number.isFinite(x)?x.toFixed(n):'—'}

function area(id){return (1-geos[id].footprint_mm.reduce((a,b)=>a*b)/6240)*100}

function card(i){const c=choices[i];return '<button data-choice="'+i+'"><svg viewBox="0 0 60 58" fill="none">'+icons[i]+'</svg><span><b>'+letters[i]+' &nbsp; / &nbsp; '+['First pick','Central contact','Smallest plan'][i]+'</b>'+titles[i]+'<small>'+c.size+' mm</small></span><em>−'+fmt(area(c.id),0)+'% area</em></button>'}
html('choices',ids.map((_,i)=>card(i)).join(''));
html('angles',['Iso','Front','Back','Left','Right','Top','Bottom'].map(x=>'<button data-dir="'+x+'">'+x+'</button>').join(''));

const controls=['roll','pitch','warp','E','mass','step','mu','stretch','delta','cg'];
let minis=[],index=0,view,timer=null,emptyPass=null,results=[],sensors={};
const id=()=>ids[index];
function toggle(selector,flag){for(let b of all(selector)){let active=flag(b);b.classList.toggle('active',active);b.setAttribute('aria-pressed',active)}}
function paintMode(){
 if(!view)return;
 toggle('[data-mode]',b=>b.dataset.mode===view.mode);
 toggle('[data-dir]',b=>b.dataset.dir===view.dir);
 el('hidelabel').hidden=!['full','split'].includes(view.mode);
 put('picked',view.mode==='joint'?'Orange = compliant region · Teal = carrier':view.mode==='pad'?'C'+((view.corner||0)+1)+' · grounded foil above electrode':view.mode==='split'?'Exploded spacing is illustrative':'Translucent labware envelope');
}
function choose(i){
 index=i;emptyPass=null;stop();const name=id();
 toggle('[data-choice]',b=>+b.dataset.choice===i);
 put('current',letters[i]+' · '+titles[i]);put('explain',note[i]);el('friction').hidden=i!==1;
 html('quick','<a href="engineering.html#three-physical-designs">Compare dimensions</a><a href="payload.html">Load calculations</a>');
 if(view){view.load(name);paintMode()}
 draw();
}
function inputs(){return Object.fromEntries(controls.map(k=>[k,+el(k).value]))}
function faults(){return [el('fault').value,'none','none','none']}
function checkEmpty(){
 stop();el('step').value=0;
 const test=CapacitiveSensors.evaluate({deflections_mm:[0,0,0,0],faults:faults(),phase:'empty'});
 emptyPass=test;draw();
}
function alertUser(msg){el('error').hidden=!msg;put('error',msg||'')}
function draw(){
 let x=inputs();
 const cover=el('outOfRange');
 cover.hidden=true;el('save').disabled=false;
 if(!el('mass').checkValidity()||!(x.mass>=35&&x.mass<=150)){
  cover.hidden=false;cover.textContent='Enter a mass between 35 and 150 g.';el('save').disabled=true;el('mini').hidden=true;put('show3','Compare 3D at equal scale');el('syncfit').hidden=true;stop();alertUser('Enter labware mass from 35 to 150 g in whole grams. Results are paused.');el('export').disabled=true;put('phase','Paused');put('tol','');
  ['response','minipads','channels','conditions','results','risk','hint'].forEach(k=>put(k,''));put('status','Invalid mass · view paused');return;
 }
 if(view)alertUser('');el('export').disabled=false;
 put('cgOut',fmt(x.cg,1)+' mm');toggle('[data-mass]',b=>+b.dataset.mass===x.mass);
 for(const k of ['roll','pitch','warp','mu'])put(k+'Out',fmt(x[k],k==='warp'?3:k==='mu'?2:1)+(k==='warp'?' mm':k==='mu'?'':'°'));
 results=ids.map(n=>Compact.evaluate(n,geos[n],x));
 const s=results[index],g=geos[s.id];
 if(!el('mini').hidden)minis.forEach((v,i)=>drawMini(v,results[i]));
 put('conditions',fmt(x.mass,0)+' g · CG '+fmt(x.cg,1)+' mm above seat · '+fmt(x.roll,1)+'° roll / '+fmt(x.pitch,1)+'° pitch · '+fmt(x.E/1000)+' GPa proxy · '+(x.step===100?'Released':'Held')+'. Weight and ratio columns refer to full transfer.');
 put('tol','Section error shifts A web width, B spoke thickness and C neck diameter by the selected amount in the calculations only. Nominal CAD stays visible. B uses '+(x.stretch?'an approximate cubic spring for spoke stretch.':'a linear spring without stretch.')+(results[1].blocked?' B release outside model.':' Current maximum B secant rate '+fmt(results[1].secantK/1000,3)+' N·m/rad.'));
 html('results',results.map((r,i)=>{
   const g=geos[r.id],u=Compact.screen(r.id,g,x);
   return '<tr class="'+(i===index?'chosen':'')+'"><td><button class="text" data-open="'+i+'">'+letters[i]+' · '+titles[i]+'</button></td><td>'+choices[i].size+'</td><td>'+fmt(area(r.id),1)+'%</td><td>'+fmt(g.dimensions_mm[2],1)+' mm</td><td>'+fmt(g.growth_mm,2)+' mm</td><td>'+fmt(g.mass_g,1)+' g</td><td>'+fmt(u.total,3)+' N</td><td class="'+(u.ratio<1.5?'warn':'positive')+'">'+fmt(u.ratio,3)+'</td><td>'+fmt(u.K/1000,3)+' N·m/rad</td>'+(r.blocked?'<td colspan="2" class="warn">Outside model</td>':'<td>'+(i===1?'Constrained':fmt(r.sag*1000,1)+' µm')+'</td><td>'+fmt(Math.min(...r.pads.map(p=>p.datum))*1000,2)+' mN</td>')+'</tr>';
 }).join(''));
 if(s.blocked){
   stop();cover.hidden=false;cover.textContent=s.reason+' Try Hold or change the load, CG or section.';el('save').disabled=true;
   sensors={ready:false,reason:s.reason};
   ['response','minipads','channels','hint'].forEach(k=>put(k,''));put('phase','Outside model');put('status','Pose unconfirmed · no sensor result');el('status').classList.remove('ok');
   put('risk',s.reason+' Full-load centering ratio '+fmt(s.ratio,4)+'. The other designs are computed independently.');return;
 }
 if(view)view.update(s);
 sensors=CapacitiveSensors.evaluate({deflections_mm:s.pads.map(p=>p.travel),forces_N:s.pads.map(p=>p.force),phase:'load',state:emptyPass?.state,faults:faults()});
 put('phase',s.phase+' · '+fmt(s.load*1000,0)+' mN');
 html('response',[['Roll',fmt(s.nr/D)+'°'],['Pitch',fmt(s.np/D)+'°'],['Gravity sag',index===1?'Rigid seat':fmt(s.sag*1000,1)+' µm'],['Initial N·m/rad',fmt(s.rate.K/1000,3)],['Full weight',fmt((g.mass_g+x.mass)*Compact.g,3)+' N'],['Loaded ratio',fmt(s.ratio,4)]].map(([l,v])=>'<span>'+l+'<b>'+v+'</b></span>').join(''));
 put('hint',(s.ratio<=1?'No near-level restoring margin on release. ':s.ratio<1.5?'Low return margin. ':'')+(!s.withinSweep?'Beyond sampled ±2.5° range. ':'')+(index===1?(s.stictionDeg==null?'Friction estimate outside tilt range.':'Possible return bias '+fmt(s.stictionDeg)+'° at selected μ.'):s.rate.mode+' at requested tilt ≈ '+fmt(s.targetStrain*100,3)+'% · beam estimate.'));
 html('minipads',s.pads.map((p,i)=>'<div class="'+(p.contact?'yes':p.travel>.00001?'touch':'')+'">C'+(i+1)+'<b>'+fmt(1000*p.force,1)+'</b></div>').join(''));
 const count=s.pads.filter(p=>p.contact).length,near=sensors.channels.filter(c=>c.nearSeat).length;
 const ok=s.four&&s.released&&sensors.ready&&s.withinSweep;
 put('status',count+'/4 stops loaded · '+near+'/4 signals near-seat. '+(!sensors.diagnosticsOK?'Channel fault.':emptyPass&&!emptyPass.diagnosticsOK?'Empty check failed.':!s.four?'Incomplete seating.':!s.released?'Gripper still holds angles.':!emptyPass?'Empty check required.':ok?'Model indicates seated.'+(s.ratio<1.5?' Check return angle.':''):'Check limits.'));
 el('status').classList.toggle('ok',ok);
 put('emptyresult',emptyPass?(emptyPass.diagnosticsOK?'Passed · simulated empty':'Failed · verify C1'):'Empty return untested');
 html('channels',sensors.channels.map((c,i)=>'<tr><td><button class="text" data-pad="'+i+'">C'+(i+1)+' ↗</button></td><td>'+fmt(s.pads[i].travel,3)+' mm</td><td>'+fmt(c.idealCapacitance_pF,3)+'</td><td>'+fmt(1000*s.pads[i].datum,2)+'</td><td class="'+(c.diagnosticOK&&c.nearSeat?'positive':'warn')+'">'+c.status+'</td></tr>').join(''));
 const details=[
   'Inspect the two nominal extrusion roads at every root. The design omits the old travel stops. Provide external overload protection before powered testing.',
   'The trajectory assumes closed, frictionless contact. Peak secant rate here is '+fmt(s.secantK/1000,3)+' N·m/rad. The four recessed roots reduce stretching. Rubbing and print tolerances may still unload a corner. Without the crown the beam model predicts '+fmt(s.noCrownSag)+' mm of sag here. The μNR screen gives '+fmt(s.frictionNmm)+' N·mm of possible resisting torque. Measure breakaway and height error after printing.',
   'For upright printing, check the Z proxy first. One neck carries the full load. Ideal fixed-free buckling reference '+fmt(s.rate.Pcr,1)+' N. Estimated yaw stiffness '+fmt(s.rate.Kyaw/1000,3)+' N·m/rad. Qualify print orientation, layer bonding and flange supports.'];
 put('risk',(s.ratio<=1?'Loaded level is unstable. ':s.ratio<1.5?'Weak centering margin. ':'')+details[index]+' Loaded centering ratio K/Σmgh = '+fmt(s.ratio,4)+'. This ratio is not a strength rating.');
}
function drawMini(v,r){
 const canvas=v.ren.domElement;canvas.style.visibility=r.blocked?'hidden':'visible';
 v.host.classList.toggle('noPose',r.blocked);
 if(!r.blocked)v.update(r);
}
function matrix(init=false,weights=Decision.weights){
 if(init)html('weights',Decision.criteria.map((n,i)=>'<label>'+n+' <output id="weight'+i+'"></output><input type="range" min="0" max="100" step="0.5" data-weight="'+i+'" value="'+weights[i]+'"></label>').join(''));
 const w=all('[data-weight]').map((b,i)=>{put('weight'+i,b.value);return +b.value}), ranks=Decision.rank(w);
 const tot=w.reduce((a,b)=>a+b,0);
 el('rankTable').tHead.innerHTML='<tr>'+['Mechanism','Score','Joint mm','Parts',...Decision.criteria,'Payload evidence'].map(n=>'<th>'+n+'</th>').join('')+'</tr>';
 el('rankTable').tBodies[0].innerHTML=ranks.map((r,i)=>'<tr><td>'+(r.total==null?'':(i+1)+'. ')+r.name+'</td><td><b>'+(r.excluded?'Excluded':r.total==null?fmt(r.low,1)+'–'+fmt(r.high,1):fmt(r.total,1))+'</b></td><td>'+r.size+'</td><td>'+r.parts+'</td>'+r.scores.map(s=>'<td class="score'+s+'">'+(s??'—')+'</td>').join('')+'<td>'+r.loadNote+'<details><summary>Design rationale</summary>'+r.note+'</details></td></tr>').join('');
 put('ranknote',ranks.length?'Range weight '+fmt(100*w[7]/tot,1)+'% · Ranked options · '+ranks.slice(0,3).map(r=>r.name+' '+fmt(r.total,1)).join('   /   ')+'   ·   out of 100':'Select at least one nonzero weight.');
}
function focus(mode,dir='Iso'){if(!view)return;view.frame(mode,dir);paintMode()}
function stop(){clearInterval(timer);timer=null;put('play','▶ Play handoff')}
function show(k){stop();el('step').value=k;draw()}
function play(){
 if(timer){stop();return}
 if(!view||!el('mass').checkValidity()||!el('mass').value)return;
 if(+el('step').value>=99||+el('step').value===0)checkEmpty();
 if(view.mode==='joint'||view.mode==='split')focus('full');
 view.hidePlate=el('hide').checked=false;
 put('play','Ⅱ Pause');let held=0;
 timer=setInterval(()=>{const t=+el('step').value;if(t===99&&held++<12)return;el('step').value=t+1;draw();if(t>=99)stop()},65);
}
el('play').onclick=play;el('reset').onclick=()=>show(0);el('release').onclick=()=>show(100);el('hold').onclick=()=>show(99);
el('empty').onclick=checkEmpty;
el('fault').onchange=()=>{emptyPass=null;draw()};
el('oldWeights').onclick=()=>matrix(true,Decision.original);el('weights').oninput=()=>matrix();el('weightsreset').onclick=()=>matrix(true);
for(let k of controls)el(k).oninput=()=>{stop();draw()};
el('defaults').onclick=()=>{for(let k of controls)el(k).value=k==='step'?99:Compact.defaults[k];emptyPass=null;el('fault').value='none';show(99)};
for(let b of all('[data-choice]'))b.onclick=()=>choose(+b.dataset.choice);
for(let b of all('[data-mass]'))b.onclick=()=>{el('mass').value=b.dataset.mass;draw()};
for(let b of all('[data-mode]'))b.onclick=()=>focus(b.dataset.mode);
for(let b of all('[data-dir]'))b.onclick=()=>focus(view?.mode,b.dataset.dir);
el('fit').onclick=()=>focus(view?.mode,view?.dir);
el('results').onclick=e=>{if(e.target.dataset.open!=null){choose(+e.target.dataset.open);el('studio').scrollIntoView()}};
el('channels').onclick=e=>{if(view&&e.target.dataset.pad!=null){view.corner=+e.target.dataset.pad;focus('pad');el('viewer').scrollIntoView({block:'center'})}};
el('wide').onclick=()=>{const wide=el('viewer').classList.toggle('wide');put('wide',wide?'Collapse':'Expand');document.body.style.overflow=wide?'hidden':''};
document.onkeydown=e=>{if(e.key==='Escape'&&el('viewer').classList.contains('wide'))el('wide').click()};
for(let k of ['tags','grid','wire','hide'])el(k).onchange=()=>{if(view){view[k==='hide'?'hidePlate':k]=el(k).checked;draw()}};
function saveFile(name,url){let a=document.createElement('a');a.href=url;a.download=name;a.click()}
el('save').onclick=()=>{if(view){view.render();const c=document.createElement('canvas'),src=view.ren.domElement;c.width=src.width;c.height=src.height+44;const ctx=c.getContext('2d');ctx.fillStyle='#f1f5fa';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(src,0,0);ctx.font='bold 14px Segoe UI';ctx.fillStyle='#172d48';ctx.fillText(titles[index]+' · '+el('mass').value+' g · '+results[index].phase,12,c.height-17);saveFile(id()+'.png',c.toDataURL())}};
el('export').onclick=()=>{const obj={inputs:inputs(),units:'mm, N, rad, g, MPa',notes:'B has rigid crown. Rate K in N mm/rad. No stress or strength rating.',results,selected:id(),sensors,rangeStudy:PayloadStudy,weights:all('[data-weight]').map(a=>+a.value)};const u=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}));saveFile('SBS-comparison.json',u);setTimeout(()=>URL.revokeObjectURL(u),1000)};
function resetTriple(){for(const v of minis)v.frame('joint','Iso')}
el('syncfit').onclick=resetTriple;
el('show3').onclick=()=>{
 if(!view)return;const host=el('mini');host.hidden=!host.hidden;el('syncfit').hidden=host.hidden;
 put('show3',host.hidden?'Compare 3D at equal scale':'Hide 3D comparison');
 if(host.hidden)return;
 if(!minis.length){
  host.innerHTML=ids.map((s,i)=>'<div><strong>'+letters[i]+' · '+titles[i]+'</strong><div class="miniScene" id="mini'+i+'"></div></div>').join('');
  minis=ids.map((id,i)=>{let v=new CompactView(el('mini'+i));v.load(id);return v});
  let syncing=false;
  for(const v of minis)v.ctl.addEventListener('change',()=>{
    if(syncing)return;syncing=true;
    for(const n of minis)if(n!==v){
      n.ctl.target.copy(v.ctl.target);n.cam.position.copy(v.cam.position);
      n.cam.zoom=v.cam.zoom;n.cam.updateProjectionMatrix();n.ctl.update();n.render()
    }
    syncing=false;
  });
 }
 minis.forEach(v=>v.size());draw();
};
matrix(true);
try{view=new CompactView(el('scene'))}catch(e){alertUser('WebGL initialization failed. Enable hardware graphics in Chrome or Edge. The tables still work.');console.error(e)}
choose(Math.max(0,ids.indexOf(new URLSearchParams(location.search).get('design'))));



