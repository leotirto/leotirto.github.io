/* Concept selection. Fit ratings are project judgments, independent of the CAD solver. */
(function(g){
const criteria=['Footprint','Few parts','Reliability','Guidance','Printability','Return','35 g','35–150 g'];
const original=[20,16,18,14,12,12,8,0];
const weights=original.slice(0,7).map(n=>n*.75).concat(25);
const duty={
 gimbal:[3,'Both mass endpoints seat. Lower-modulus sag rises to 60.2 µm. The 150 g centering ratio is 1.53.'],
 rocker:[2,'The crown carries weight. Lower-modulus centering falls below 1.5 from 90 g, reaching 1.0045 at 150 g.'],
 post:[4,'Lowest predicted elastic sag. At 150 g the lower-modulus ratio is 1.57. A neck 0.05 mm undersize drops below 1.5.'],
 previous:[2,'150 g gives 177 µm sag and a 1.10 ratio in the lower proxy. Previous FEA covered 35 and 100 g only.'],
 flat:[1,'At 150 g, an uncrowned version of B would sink about 3.8 mm even in the stiffer beam estimate.'],
 three:[1,'At 20 mm support radius and 110 N·mm/rad, three springs would sag about 4.2 mm at the upper load.'],
 cross:[null,'Unsized. Check blade buckling, center migration and clamping at full tilt under combined weight.'],
 fold:[null,'Unsized. Establish axial and angular stiffness of the printed folds and their attachments.'],
 ball:[null,'Unsized. Check contact stress at 150 g, retention and low-force breakaway at 35 g.'],
 cardan:[null,'Unsized. Verify pin bearing pressure, spring rates and the torque needed to overcome backlash.'],
 rcc:[null,'AST-75 MO-30 lists 1,200 N usable axial load but only ±1° travel. Excluded by required angle.']
};
const entries=[
 ['gimbal','Short torsion gimbal','60 × 62 × 5.6','2',[3,5,4,5,5,5,4],'Opposed pairs separate roll from pitch and carry weight through deep sections. Shorter webs increase twist per unit length. Inspect the roots.'],
 ['rocker','Crowned spider','60 × 60 × 4.4','2',[3,5,3,4,4,3,4],'A rounded boss carries weight on a flat machine datum. The spokes center the hub. Height error, rubbing and wear can bias return.'],
 ['post','Bending post','30 × 30 × 14','2',[5,5,2,3,2,3,5],'Smallest footprint and high axial stiffness with no rubbing pair. One neck takes all load. Lateral displacement and torsional yaw depend on external forces.'],
 ['previous','V5 PET-CF gimbal','78 × 80 core','3',[1,3,4,5,4,5,4],'Longer webs have lower twist demand and the most analysis. The separate plate, intermediate frame and stop ledges consume space.'],
 ['flat','Unsupported spider','60 × 60 class*','2',[3,5,2,1,4,3,3],'Without the crown the same four strips carry all gravity in bending. Millimetres of vertical sink and large deflection challenge datum control.'],
 ['three','Three vertical springs','70 × 70 class*','2–3',[2,4,2,1,4,3,3],'Three compliant points define a plane, while height, yaw and lateral motion still need control. A separate guide can add drag.'],
 ['cross','Crossed leaf pairs','60 × 60 class*','≥4',[3,2,4,4,1,4,3],'Crossing leaves can define a pivot without sliding. Two axes need blade separation and precise anchoring. A flat two-road wall is difficult at each crossing.'],
 ['ball','Ball seat and return spring','45 × 45 class*','≥4',[4,2,2,3,2,2,3],'Compact pivot, but preload, capture, anti-yaw restraint and a controlled surface finish add interfaces. Test breakaway torque.'],
 ['fold','Folded universal joint','60 × 60 class*','≥4',[3,2,4,4,1,4,3],'Potentially high constraint stiffness. The evaluated separate folded-leaf architecture needs thin spatial blades and reliable clamps.'],
 ['rcc','Commercial RCC','75 class*','assembly',[2,1,2,3,1,3,2],'The representative PFA AST-75 MO-30 offers only ±1° and is far too stiff for this load. Fails travel and material requirements.'],
 ['cardan','Pin universal + springs','60 × 60 class*','≥5',[3,1,2,4,2,2,2],'Positive axes and strong vertical support. Pin clearances, rub and two return springs complicate small-force reversal.']
].map(([id,name,size,parts,scores,note])=>({id,name,size,parts,scores:scores.concat(duty[id][0]),note,loadNote:duty[id][1]}));
function rank(w=weights) {
 if(w.length===7)w=w.concat(0);
 if(w.length!==8||w.some(x=>!Number.isFinite(x)||x<0))throw Error('Expected nonnegative weights');
 const sum=w.reduce((a,b)=>a+b,0);
 if(!sum)return [];
 return entries.map(x=>{
   const base=x.scores.slice(0,7).reduce((v,a,j)=>v+a*w[j],0);
   const points=n=>20*(base+n*w[7])/sum;
   const unknown=x.scores[7]===null&&w[7]>0;
   const excluded=x.id==='rcc';
   return {...x,excluded,total:unknown||excluded?null:points(x.scores[7]||0),
     low:excluded?null:points(x.scores[7]??1),high:excluded?null:points(x.scores[7]??5),
     before:x.scores.slice(0,7).reduce((v,a,j)=>v+a*original[j],0)/5};
 }).sort((a,b)=>Number(a.excluded)-Number(b.excluded)||Number(a.total===null)-Number(b.total===null)||(b.total??b.high)-(a.total??a.high));
}
const data={criteria,original,weights,entries,rank};
if(typeof module==='object'&&module.exports)module.exports=data;else g.Decision=data;
})(globalThis);
