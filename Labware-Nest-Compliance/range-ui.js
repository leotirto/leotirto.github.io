// Nominal design study, independent of live section-error and CG controls.
(function(){
 const data=Object.values(PayloadStudy.sum), colors=['#155dce','#bd5b17','#08775f','#73798c'];
 const calc=(r,m)=>r.ratio_Z*(r.moving_mass_g*r.cg_mm[2]+150*(25-r.pivotZ))/(r.moving_mass_g*r.cg_mm[2]+m*(25-r.pivotZ));
 const X=m=>44+516*(m-35)/115,Y=r=>209-r*36;
 html('dutyCards',data.slice(0,3).map((s,i)=>'<div style="--t:'+colors[i]+'"><b>'+s.name+'</b><strong>'+fmt(s.ratio_Z,3)+'×</strong><span>Centering ratio at 150 g</span><p>'+['First prototype · 60 µm predicted sag in the lower model.','Weak return · below 1.5 from 90 g in the lower model.','Best vertical support · qualify the printed neck.'][i]+'</p></div>').join(''));
 html('dutyData',data.map(s=>'<tr><td>'+s.name+'</td><td>'+fmt(s.min35_mN,1)+' mN</td><td>'+fmt(s.min150_mN,1)+' mN</td><td>'+fmt(s.weight_N,3)+' N</td><td>'+(s.sag_XY_um==null?'Crown assumed rigid':fmt(s.sag_XY_um,1)+' / '+fmt(s.sag_Z_um,1)+' µm')+'</td><td>'+fmt(s.ratio_XY,2)+' / '+fmt(s.ratio_Z,4)+'</td><td>'+fmt(s.maxRelease150_deg,3)+'°</td></tr>').join(''));
 function plot(){
   const mass=+el('marker').value;put('markerOut',mass+' g');
   let svg='<rect x="44" y="'+Y(1.5)+'" width="516" height="54" fill="#fff0df"/>';
   for(let n of [0,1,1.5,2,3,4,5]){
     svg+='<path d="M44 '+Y(n)+' H560" stroke="'+(n===1.5?'#bd5b17':'#cfdae6')+'" stroke-dasharray="'+(n===1.5?'6 4':'0')+'"/><text x="33" y="'+(Y(n)+4)+'" text-anchor="end">'+n+'×</text>';
   }
   for(let m of [35,50,75,100,125,150])svg+='<text x="'+X(m)+'" y="229" text-anchor="middle">'+m+' g</text>';
   svg+='<path d="M'+X(mass)+' 18 V209" stroke="#55708d" stroke-width="1.3"/>';
   data.forEach((s,i)=>{
     let d='';for(let m=35;m<=150;m++)d+=(d?'L':'M')+X(m)+' '+Y(calc(s,m));
     svg+='<path d="'+d+'" stroke="'+colors[i]+'" fill="none" stroke-width="2.5" '+(i===3?'stroke-dasharray="5 3"':'')+'/>';
   });
   data.forEach((s,i)=>svg+='<circle cx="'+X(mass)+'" cy="'+Y(calc(s,mass))+'" r="3.8" fill="'+colors[i]+'" stroke="white"/>');
   const bx=X(data[1].ratio15_mass_g),by=Y(1.5);
   svg+='<circle cx="'+bx+'" cy="'+by+'" r="3.2" fill="#bc521b" stroke="#fff"/><path d="M'+bx+' '+by+' l-13 27 h-13" stroke="#bc521b" fill="none"/><text text-anchor="end" x="'+(bx-29)+'" y="'+(by+30)+'" style="fill:#8c3811">B · 89.3 g</text>';
   html('ratioCurve',svg);
   html('markerResults',data.map((s,i)=>'<div class="row"><span style="color:'+colors[i]+'">'+s.name+'</span><b>'+fmt(calc(s,mass),4)+'×</b></div>').join(''));
   put('applyMass','Inspect '+mass+' g in simulator');
 }
 el('marker').oninput=plot;plot();
 el('applyMass').onclick=()=>{
   el('defaults').click();el('mass').value=el('marker').value;el('E').value=2160;checkEmpty();show(100);
   el('studio').scrollIntoView();
 };
})();
