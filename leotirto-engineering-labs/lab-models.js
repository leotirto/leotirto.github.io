// Original, schematic assemblies. Coordinates are for visualization only.
// Local XY is the work surface, +Z is up. Each pose returns [x,y,z,yaw].
const {cos,sin,max,min,PI}=Math;
const sides=[-1,1];
function ease(t,a,b){
  const u=min(1,max(0,(t-a)/(b-a)));
  return u*u*(3-2*u);
}

export function buildLab(id,{group,box,ring,lathe}){
  const orange=[245,88,16], amber=[255,140,53], iron=[91,94,99], ink=[36,37,41],
    graphite=[58,59,63], steel=[150,154,159], satin=[199,202,205], pearl=[234,234,231];
  // Small, low-poly details for the real-time software renderer.
  function disk(x,y,z,r,h,color,n=16,front=false){
    lathe(x,y,z,[[0,h/2],[r,h/2],[r,-h/2],[0,-h/2]],color,n,0,front?PI/2:0);
  }
  function screw(x,y,z,r=1.6,front=false){
    disk(x,y,z,r,r*.42,satin,10,front);
    disk(x,y-(front?r*.26:0),z+(front?0:r*.26),r*.53,r*.16,ink,6,front);
  }
  function tag(x,y,z,w,h){
    box(x,y,z,w,.6,h,ink);
    for(let i=0;i<9;i++)box(x+w*(i-4)*.088,y-.4,z,w*(i%3===0?.05:.022),.25,h*.68,i>6?orange:pearl);
  }
  function wells(dx,dy,z,r,fill,portrait=false){
    for(let i=-2.5;i<=2.5;i++)for(let j=-1.5;j<=1.5;j++){
      const x=(portrait?j:i)*dx,y=(portrait?i:j)*dy;
      ring(x,y,z,r*.78,r,r*.44,pearl,12);
      disk(x,y,z-.08*r,r*.79,r*.21,fill,12);
    }
  }
  function cellmatic(){
    // Open cabinet, fixed storage on the left, two handoff bays on the right.
    group((p,e)=>[0,0,-20*e]);
    box(0,0,1,294,80,5,graphite);
    box(0,0,5,300,84,5,pearl);
    for(const i of sides)for(const j of sides)disk(i*127,j*29,-3,6,4,ink);
    group((p,e)=>[0,0,28*e]);
    box(0,0,137,300,84,6,pearl);
    box(0,0,133,293,78,2,iron);
    group((p,e)=>[0,35*e,0]);
    box(0,38,70,286,5,125,steel);
    for(const i of sides){
      group((p,e)=>[i*39*e,0,0]);
      box(i*146,0,70,6,81,126,pearl);
      box(i*146,-41,70,3,1,103,graphite);
      for(const z of [13,127])screw(i*146,-41,z,1.5,true);
      for(let j=0;j<5;j++)box(i*149,14+j*3,26,.6,1.4,26,graphite);
    }
    group((p,e)=>[-21*e,0,0]);
    for(const i of sides){
      for(const j of sides)box(-102+35*i,28*j,70,4,4,125,iron);
      for(const z of [19,38,57,76,95,114]){
        box(-102,21*i,z-1.5,68,9,3,satin);
        box(-102,25*i,z-2,65,1,1,iron);
      }
    }
    for(const z of [19,38,76,114]){
      box(-102,0,z+4,56,44,8,satin);
      box(-102,0,z+8,58,46,2,pearl);
      tag(-102,-22,z+4,20,5);
    }
    group((p,e)=>[21*e,0,0]);
    for(const z of [39,99]){
      box(102,31,z+4,69,6,39,graphite);
      for(const i of sides){
        box(102,21*i,z-3,68,10,6,pearl);
        box(102,25.9*i,z-2,52,1,1.5,orange);
        box(102,29*i,z+16,68,3,4,satin);
        for(const j of sides)box(102+j*32,28*i,z+7,4,4,20,steel);
      }
      box(102,0,z+19,68,61,4,pearl);
      box(102,-31,z+17,59,1,1.3,iron);
      for(const i of sides)screw(102+30*i,-26.5,z-3,1.4,true);
    }

    // Lift, guideways and telescoping fork. Only the fork enters the rack.
    group(()=>[0,0,0]);
    box(0,33,70,58,5,125,graphite);
    for(const i of sides){
      box(23*i,30,70,8,5,125,iron);
      box(23*i,26,70,3,3,125,pearl);
      box(10*i,28,70,4,3,125,satin);
    }
    box(0,27,70,7,3,125,ink);
    for(let k=0;k<29;k++)box(0,25.4,13+4*k,6,.5,1,iron);
    for(const z of [12,128])box(0,22,z,16,11,8,satin);
    group(({z},e)=>[0,-14*e,z]);
    box(0,20,-12,62,9,20,iron);
    for(const i of sides)box(i*23,19,-12,11,13,18,orange);
    box(0,-4,-14,68,37,7,graphite);
    box(0,-24,-14,69,4,8,orange);
    tag(0,-26,-14,25,5);
    for(const i of sides)screw(30*i,-26,-14,2,true);
    for(let k=1;k<=3;k++){
      group(({x,z},e)=>[x*k/3,-(14+k*6)*e,z+(k-3)*3.5]);
      box(0,0,-1.65,54,30,3.3,k===2?graphite:satin);
      for(const i of sides)box(0,i*15,-1.8,51,1,1.2,k===3?orange:steel);
    }
    group(({px,pz},e)=>[px,-44*e,pz+9*e]);
    box(0,0,1,57,44,2,graphite);
    box(0,0,4.5,55,43,5,orange);
    tag(0,-22,4.6,19,3.8);
    box(0,0,7.5,58,46,1.5,amber);
    wells(8.6,9,8.5,3.4,orange);
    return {
      view:[-.21,.2,0], duration:12000, samples:[0,.12,.24,.36,.45],
      pose(t){
        const f=max(0,min(134,t*288,278-t*288)),r=(a,b)=>ease(f,a,b);
        const x=102*(r(81,102)-r(114,134)-r(4,24)+r(36,57));
        const z=54+8*r(24,36)+42*r(57,81)-8*r(102,114);
        const px=f<24?-102:f>114?102:x, pz=max(f<57?57:f>102?99:0,z);
        const phase=t<.48?(f<4?'Ready':f<36?'Pick up':f<57?'Retract':f<81?'Lift':f<114?'Deliver':'At port')
          :f>=114?'At port':f>81?'Retrieve':f>57?'Lower':f>24?'Return':'In storage';
        return {x,z,px,pz,phase};
      }
    };
  }
  function transfer(){
    group(()=>[0,0,0]);
    box(0,0,10,233,104,18,graphite);
    box(0,0,25,233,104,13,pearl);
    box(0,0,32,222,96,3,steel);
    for(const i of sides){
      for(const j of sides){
        disk(99*i,39*j,-2,8,6,ink);
        screw(109*i,51.9*j,25,2.3,true);
      }
      box(0,i*52,25,78,1,3,orange);
      for(let j=0;j<8;j++)box(67+j*4,i*52,25,1.4,1,5,graphite);
    }
    // Single drive, timing belt and two nested slides.
    group((p,e)=>[0,-26*e,0]);
    box(-81,-65,24,48,32,48,graphite);
    box(-81,-81,24,46,4,46,iron);
    disk(-81,-84,24,19,4,ink,36,true);
    disk(-81,-87,24,14,3,orange,36,true);
    disk(-81,-90,24,9,4,satin,24,true);
    group(({u},e)=>[-81+5*cos(4*PI*u),-92.4-26*e,24+5*sin(4*PI*u)]);
    disk(0,0,0,2,1.1,ink,10,true);
    group((p,e)=>[0,-26*e,0]);
    for(const i of sides)for(const j of sides)screw(-81+18*i,-84,24+18*j,2.6,true);
    for(let k=0;k<2;k++){
      group(({u},e)=>[132*u*k,0,e*k*39]);
      const z=39+26*k,l=98-6*k;
      for(const i of sides){
        box(0,i*(40-4*k),z,215-k*8,9,11,iron);
        box(0,i*(44-4*k),z+1,214-k*8,2,4,satin);
        disk(i*l,0,z,13,11,graphite,24);
        disk(i*l,0,z+6,10,2,orange,24);
        screw(i*l,0,z+7,4);
        box(0,i*13,z,l*2,2,10,ink);
      }
      for(const i of sides){
        group(({u},e)=>[132*u*k+i*l,0,e*k*39,-10*u]);
        for(const j of sides)disk(j*7,0,z+7.1,1.5,.65,ink,8);
        group(({u},e)=>[132*u*k+i*((132*u)%14-7),0,e*k*39]);
        for(let j=-6;j<=6;j++)box(j*14,i*13,z+5,4,2,1.1,steel);
      }
      group(({u},e)=>[132*u*(k+1),0,e*(k+1)*39]);
      box(0,0,z+11,212-k*6,92-14*k,11,k?graphite:satin);
      box(0,0,z+16.5,207-k*6,88-14*k,2,k?orange:pearl);
      box(0,0,z+18,185,26,2,ink);
      for(const i of sides){
        box(0,i*(46-k*7),z+12,90,1,2.6,orange);
        for(let j=-3;j<=3;j++)screw(29*j,i*(36-k*6),z+17.5,2.7);
      }
    }
    group(({u},e)=>[264*u+61,0,78*e]);
    disk(0,0,89,32,9,iron,48);
    ring(0,0,95,13,29,5,satin,40);
    group(({u,angle},e)=>[264*u+61,0,113*e,angle]);
    disk(0,0,99,26,4,graphite,40);
    box(0,0,104,141,94,7,orange);
    for(const i of sides)for(const j of sides)box(i*68,j*37,111,5,18,10,orange);
    box(0,0,109,130,86,4,ink);
    group(({u,angle},e)=>[264*u+61,0,143*e,angle]);
    box(0,0,113,128,85,4,pearl);
    box(0,0,119,123,81,8,satin);
    tag(0,-41,119,35,6);
    box(0,0,124,127,84,3,pearl);
    wells(19,19,127,8.4,orange);
    box(60,0,126,4,29,2,orange);
    return {
      view:[.39,.54,0], duration:7500, samples:[0,.22,.28,.33,.43],
      pose(t){
        const u=.5-.5*cos(PI*min(1,max(0,(min(t,1-t)-.055)*180/70)));
        // Counterclockwise during extension when viewed from above.
        const angle=(ease(u,.43,.97)-1)*PI/2;
        const phase=u===0?'Home':u===1?'Handoff':t<.5?(u<.43?'Extend':'Turn'):(u<.43?'Retract':'Turn back');
        return {u,angle,phase};
      }
    };
  }
  function delider(){
    // Open inspection window above the passive stop and contact rails.
    group((p,e)=>[0,0,34*e]);
    box(0,67,6,121,9,12,steel);
    box(0,-60,4,121,9,8,satin);
    box(0,-63,18,121,4,20,steel);
    for(const i of sides){
      box(40*i,0,5,16,125,10,satin);
      box(55*i,2,11,13,126,6,steel);
      box(40*i,0,11,8,104,2,pearl);
      for(const y of [-58,58]){
        screw(i*54,y,14,3);
        screw(i*39,y,10,2);
      }
      // A pair of compliant strips on each side guides a translating jaw.
      group((p,e)=>[i*25*e,0,0]);
      box(i*56,44,0,11,22,18,graphite);
      box(i*56,44,-10,12,23,3,iron);
      for(const y of [37,50])screw(i*56,y,-12,2);
      // A smooth displacement profile keeps the ends parallel as the leaves bend.
      for(let k=0;k<8;k++){
        const u=ease(k,0,8),v=ease(k+1,0,8);
        group(({flex},e)=>[i*(56+25*e+flex*4.65*(u+v)/2),34-7.75*(k+.5),0,
          i*Math.atan2(flex*4.65*(v-u),7.75)]);
        for(const d of [-3,3]){
          box(d,0,-4,1.4,8,9,steel);
          box(d,0,.8,1.4,8,.8,amber);
        }
      }
      group(({flex},e)=>[i*(56+25*e+flex*4.65),-28,0]);
      box(0,0,-4,13,25,14,graphite);
      box(-9*i,0,-4,8,23,10,ink);
      box(-14*i,0,-4,4,17,7,orange);
      for(const y of [-7,7])screw(0,y,3,2.6);
      box(-12*i,-10,-4,6,5,7,orange,i*.6);
    }
    group(({y,h})=>[0,y,h]);
    box(0,0,-4,89,126,7.8,orange);
    box(0,0,-1.1,90,127,1.8,amber);
    box(0,0,-7.5,90,127,1.2,amber);
    group(({y,h,drop},e)=>[0,y,h-drop-29*e]);
    box(0,0,-22,84,124,4,satin);
    box(0,0,-16,81,121,10,pearl);
    tag(0,-61,-16,32,8);
    box(0,0,-11,83,123,2,steel);
    // The plate's long side runs parallel to the feed direction.
    wells(19.5,19.5,-9.9,8,iron,true);
    return {
      view:[-.89,.34,0],duration:9000,samples:[0,.18,.73,.98],
      pose(t){
        const f=t*216,r=(a,b)=>ease(f,a,b);
        const h=-12*(1-r(9,31)),y=-124+70*r(39,77)+20*r(84,118)+34*r(125,151);
        const flex=ease(y,-108,-102),drop=51*r(161,195);
        const phase=f<31?'Approach':f<40?'Contact':f<77?'Slide in':f<125?'Grip':f<152?'Seat':f<161?'Lid held':f<195?'Separate':'Lid held';
        return {y,h,flex,drop,phase};
      }
    };
  }
  return ({cellmatic,transfer,delider})[id]();
}
