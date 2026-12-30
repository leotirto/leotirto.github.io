import {buildLab} from './lab-models.js?v=1';
// Standalone concept models in arbitrary display units. No CAD or external services.
export function initStudio(canvas,previewPart=null) {
  const ctx = canvas.getContext('2d');
  const {sin,cos,PI,abs,max,min,round,sqrt} = Math;
  const tau=2*PI;
  const enamel=[240,90,24], alu=[207,206,204], steel=[120,118,116],
        black=[36,35,34], dark=[65,63,61], white=[233,232,230];
  let part, tris=[], offset=[0,0,0], yaw,pitch,roll,zoom,sep=0;
  let vertices, indices, projected;
  let assembly,groups=[],time=0,frame;
  function indexGeometry(){
    // Share projected vertices between faces, including the moving subassemblies.
    const lookup=new Map(),points=[],faces=[];
    for(const [a,b,c,mat,d] of tris){
      for(const pt of [a,b,c]){
        if(!lookup.has(pt)){
          lookup.set(pt,points.length/2);
          if(d.pose){
            if(groups.at(-1)?.pose!==d.pose)groups.push({pose:d.pose,start:points.length});
            groups.at(-1).end=points.length+6;
          }
          points.push(...pt,...d);
        }
        faces.push(lookup.get(pt));
      }
      faces.push(...mat);
    }
    tris=[];
    vertices=new Float32Array(points);
    projected=new Float32Array(points.length/2);
    indices=new Uint32Array(faces);
  }
  function quad(a,b,c,d,color){
    tris.push([a,b,c,color,offset],[a,c,d,color,offset]);
  }
  function extrude(poly,z,t,color) {
    const lo=poly.map(([x,y])=>[x,y,z-t/2]), hi=poly.map(([x,y])=>[x,y,z+t/2]);
    for(let i=0;i<poly.length;i++){
      const j=(i+1)%poly.length;
      quad(lo[i],lo[j],hi[j],hi[i],color);
      if(i>0 && j>0) tris.push([lo[0],lo[i],lo[j],color,offset],[hi[0],hi[i],hi[j],color,offset]);
    }
  }
  function box(x,y,z,w,h,t,color,angle=0) {
    const u=cos(angle),v=sin(angle);
    const r=min(.045,w*.12,h*.12);
    const pts=[];
    for(const [a,b] of [[1,1],[-1,1],[-1,-1],[1,-1]]){
      for(const s of [1,0]){
        const X=a*(w/2-(a*b>0?1-s:s)*r),Y=b*(h/2-(a*b>0?s:1-s)*r);
        pts.push([x+X*u-Y*v,y+X*v+Y*u]);
      }
    }
    extrude(pts,z,t,color);
  }
  // Revolve a profile around a local axis. Angled axes form the wheel rollers.
  function lathe(x,y,z,profile,color,n=48,az=0,tilt=0) {
    const c=cos(az),s=sin(az),u=cos(tilt),v=sin(tilt);
    const ring=i=>{
      const a=cos(tau*i/n),b=sin(tau*i/n);
      return profile.map(([r,d])=>{
        const l=u*b*r+v*d;
        return [x+c*a*r-s*l,y+s*a*r+c*l,z-v*b*r+u*d];
      });
    };
    let old=ring(0);
    for(let i=1;i<=n;i++){
      const next=ring(i);
      for(let k=1;k<profile.length;k++)quad(old[k-1],next[k-1],next[k],old[k],color);
      old=next;
    }
  }
  function ring(x,y,z,a,b,t,color,n=48){
    const h=t/2,e=min(.036,(b-a)*.18,h*.35);
    lathe(x,y,z,[[a,h],[b-e,h],[b,h-e],[b,-h+e],[b-e,-h],[a,-h],[a,h]],color,n);
  }
  function bolt(x,y,z,r=.1) {
    ring(x,y,z+.03,0,r*1.22,.06,dark,12);
    ring(x,y,z+.085,0,r,.074,white,12);
    ring(x,y,z+.125,0,r*.55,.01,black,6);
  }
  function wheel(){
    for(const side of [-1,1]){
      offset=[0,0,side*1.65];
      ring(0,0,.73*side,.45,1.87,.19,side>0?enamel:steel,80);
      ring(0,0,.84*side,1.47,1.59,.04,alu,72);
      ring(0,0,.86*side,.43,.83,.15,steel);
      ring(0,0,side,.36,.59,.32,alu);
      ring(0,0,1.17*side,.34,.49,.04,dark);
      for(let i=0;i<10;i++){
        const a=tau*(i+.5)/10,b=tau*i/10;
        box(1.91*cos(a),1.91*sin(a),.69*side,.6,.49,.24,alu,a);
        ring(1.15*cos(b),1.15*sin(b),.832*side,0,.20,.03,dark,20);
        if(side>0){
          bolt(1.69*cos(a),1.69*sin(a),.84,.101);
          bolt(.701*cos(a),.701*sin(a),.92,.067);
        }
      }
    }
    for(let i=0;i<10;i++){
      const a=tau*i/10,x=2.13*cos(a),y=2.13*sin(a);
      offset=[.65*cos(a),.65*sin(a),0];
      lathe(x,y,0,[[0,-1.01],[.12,-1.01],[.12,1.01],[0,1.01]],alu,20,a,.74);
      lathe(x,y,0,[[0,-.85],[.235,-.85],[.235,.85],[0,.85]],steel,24,a,.74);
      const profile=[];
      for(let k=0;k<=14;k++){
        const t=(k-7)/7;
        profile.push([.40*sqrt(1-.68*t*t),t*.735]);
      }
      lathe(x,y,0,profile,black,32,a,.74);
    }
  }
  function gimbal() {
    function frame(w,h,t,z,c) {
      for(const i of [-1,1]){
        box(0,i*(h-t/2),0,w*2,t,z,c);
        box(i*(w-t/2),0,0,t,2*(h-t),z,c);
        for(const j of [-1,1]) bolt(i*(w-t/2),j*(h-t/2),z/2,t*.28);
      }
    }
    offset=[0,0,-1.32];frame(2.65,2.24,.45,.39,dark);
    for(const i of [-1,1]){
      for(const j of [-1,1]){
        ring(i*2.42,j*2.01,-.32,0,.18,.33,steel,24);
        box(i*1.15,j*2.013,.198,.78,.09,.016,steel);
      }
    }
    offset=[0,0,0];frame(1.91,1.52,.37,.34,enamel);
    for(const i of [-1,1]){
      box(i*2.04,0,0,.77,.23,.154,white);
      box(0,i*1.005,0,.24,.79,.15,steel);
    }
    offset=[0,0,1.32];frame(.99,.8,.30,.35,alu);
  }
  function pinion(){
    offset=[0,.53,0];
    ring(0,.32,0,.36,1.73,.63,alu,88);
    for(let i=0;i<22;i++){
      const pts=[[-.34,1.69],[-.24,1.88],[-.125,2.035],[.125,2.035],[.24,1.88],[.34,1.69]].map(([p,r])=>{
        const a=tau*(i+p+.5)/22-PI/2;
        return [r*cos(a),.32+r*sin(a)];
      });
      extrude(pts,0,.62,white);
    }
    offset=[0,.53,.9];ring(0,.32,.39,.5,1.54,.15,enamel,64);
    ring(0,.32,.47,.88,1.33,.05,enamel);
    for(let i=0;i<8;i++)bolt(1.1*cos(tau*i/8),.32+1.1*sin(tau*i/8),.5,.13);
    offset=[0,.53,1.8];ring(0,.32,.51,.41,.72,.31,steel);
    ring(0,.32,.7,.37,.53,.16,white);
    offset=[0,-.72,0];
    box(0,-2.04,0,8,.64,.75,steel);
    box(0,-2.40,0,8,.105,.59,enamel);
    for(let i=-7;i<=7;i++){
      const x=i*tau*1.87/22;
      extrude([[x-.19,-1.73],[x+.19,-1.73],[x+.073,-1.39],[x-.073,-1.39]],0,.734,alu);
      if(i%3===0)bolt(x,-2.04,.376);
    }
  }

  // Assemble each component once. A frame only transforms its indexed vertices.
  function group(pose){
    offset=[0,0,0];
    offset.pose=pose;
  }
  function projectAssembly(W,H){
    const cy=cos(yaw),sy=sin(yaw),cp=cos(pitch),sp=sin(pitch);
    const V=vertices,P=projected;
    function project(state){
      for(const {pose,start,end} of groups){
        const [dx,dy,dz,a=0]=pose(state,sep),c=cos(a),s=sin(a);
        for(let i=start,k=start/2;i<end;i+=6,k+=3){
          const x=dx+c*V[i]-s*V[i+1],y=dy+s*V[i]+c*V[i+1],z=dz+V[i+2];
          const b=x*sy+y*cy;
          P[k]=x*cy-y*sy;
          P[k+1]=-b*sp-z*cp;
          P[k+2]=-b*cp+z*sp;
        }
      }
    }
    function bounds(){
      let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
      for(let k=0;k<P.length;k+=3){
        x0=min(x0,P[k]);x1=max(x1,P[k]);y0=min(y0,P[k+1]);y1=max(y1,P[k+1]);
      }
      return {x0,x1,y0,y1};
    }
    // Cache the full range of motion for the current orientation.
    if(!frame||frame.yaw!==yaw||frame.pitch!==pitch||frame.sep!==sep){
      const extents=assembly.samples.map(t=>{project(assembly.pose(t));return bounds()});
      frame={yaw,pitch,sep,x0:min(...extents.map(b=>b.x0)),x1:max(...extents.map(b=>b.x1)),
        y0:min(...extents.map(b=>b.y0)),y1:max(...extents.map(b=>b.y1))};
    }
    const state=assembly.pose(time);
    project(state);
    const fit=b=>min(W*.91/(b.x1-b.x0),H*.88/(b.y1-b.y0));
    let view=frame,scale=fit(frame);
    // Follow the long transfer stroke with a limited, gradual change in scale.
    if(part==='transfer'){
      view=bounds();
      scale=min(fit(view),scale*(1+.44*(1-state.u)));
    }
    const x=(view.x0+view.x1)/2,y=(view.y0+view.y1)/2;
    for(let k=0;k<P.length;k+=3){
      P[k]=W/2+zoom*scale*(P[k]-x);
      P[k+1]=H/2+zoom*scale*(P[k+1]-y);
      P[k+2]*=zoom*scale;
    }
  }

  // Orthographic projection with a software depth buffer. Works without WebGL.
  let queued=false,timer,image,depth;
  function render(quality){
    const width=canvas.clientWidth,height=canvas.clientHeight;
    if(!width||!height)return;
    const density=min(quality,1600/width,1120/height),W=round(width*density),H=round(height*density);
    if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
    if(!image||image.width!==W||image.height!==H){
      image=ctx.createImageData(W,H);depth=new Float32Array(W*H);
    }
    const data=image.data;
    data.fill(0);depth.fill(-Infinity);
    const V=vertices,P=projected,T=indices;
    if(assembly)projectAssembly(W,H);
    else {
      const radius=part==='wheel'?3.15+.9*sep:part==='gimbal'?3.66+.47*sep:3.45+.75*sep;
      const scale=zoom*min(W/(part==='pinion'?9.9:radius*2.25),H/(2*radius));
      const cr=cos(roll),sr=sin(roll),cp=cos(pitch),sp=sin(pitch),cy=cos(yaw),sy=sin(yaw);
      for(let i=0,k=0;i<V.length;i+=6,k+=3){
        const x=V[i]+V[i+3]*sep,y=V[i+1]+V[i+4]*sep,z=V[i+2]+V[i+5]*sep;
        const a=x*cr-y*sr,b=x*sr+y*cr,Z=b*sp+z*cp;
        P[k]=W/2+(a*cy+Z*sy)*scale;
        P[k+1]=H*.466-(b*cp-z*sp)*scale;
        P[k+2]=(Z*cy-a*sy)*scale;
      }
    }
    for(let face=0;face<T.length;face+=6){
      const A=T[face],B=T[face+1],C=T[face+2];
      const ax=P[A],ay=P[A+1],az=P[A+2],bx=P[B],by=P[B+1],cx=P[C],cy2=P[C+1];
      const u=bx-ax,v=by-ay,w=P[B+2]-az,s=cx-ax,t=cy2-ay,z=P[C+2]-az,area=u*t-v*s;
      if(abs(area)<.001)continue;
      const xl=max(0,Math.ceil(min(ax,bx,cx))),xr=min(W-1,Math.floor(max(ax,bx,cx)));
      const yt=max(0,Math.ceil(min(ay,by,cy2))),yb=min(H-1,Math.floor(max(ay,by,cy2)));
      if(xl>xr||yt>yb)continue;
      const nx=(v*z-t*w)/area,ny=(s*w-u*z)/area,nz=1/sqrt(1+nx*nx+ny*ny);
      const light=max(0,(-.43*nx-.72*ny+.56)*nz);
      const sheen=Math.pow(max(0,(-.21*nx-.35*ny+.91)*nz),35);
      const intensity=.53+.46*light+.115*nz-.115*ny*nz;
      const gleam=(T[face+3]===36?20:66)*sheen+(1-nz)**3*20;
      const R=T[face+3]*intensity+gleam,G=T[face+4]*intensity+gleam,Bc=T[face+5]*intensity+gleam;
      for(let y=yt;y<=yb;y++){
        const dy=y-ay;
        let k=(t*(xl-ax)-s*dy)/area,j=(u*dy-v*(xl-ax))/area,idx=y*W+xl;
        for(let x=xl;x<=xr;x++,idx++,k+=t/area,j-=v/area){
          if(k<-.00001||j<-.00001||k+j>1.00001)continue;
          const h=az+k*w+j*z;
          if(h<=depth[idx])continue;
          depth[idx]=h;
          const ptr=idx*4;
          data[ptr]=R;data[ptr+1]=G;data[ptr+2]=Bc;data[ptr+3]=255;
        }
      }
    }
    ctx.putImageData(image,0,0);
  }
  function draw(){
    if(queued)return;
    queued=true;
    requestAnimationFrame(()=>{
      queued=false;render(assembly&&canvas.clientWidth<600?1.5:1);
      clearTimeout(timer);if(!playing)timer=setTimeout(()=>render(2),130);
    });
  }
  const slider=previewPart?{value:0}:document.querySelector('.model-controls label input');
  const studio=canvas.closest('#studio'), motion=studio?.querySelector('.studio-motion');
  const toggle=motion?.querySelector('button'), seek=motion?.querySelector('input'), phase=motion?.querySelector('span');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let playing=false,animation,last;
  function showPosition(){
    const name=assembly.pose(time).phase;
    seek.value=round(time*1000);
    seek.setAttribute('aria-valuetext',name+' · '+round(time*100)+'%');
    if(phase.textContent!==name)phase.textContent=name;
  }
  function tick(now){
    if(!playing||!studio.open||document.hidden)return;
    if(last==null)last=now;
    if(now-last>=1000/24-1){
      time=(time+min(now-last,120)/assembly.duration)%1;
      last=now;showPosition();draw();
    }
    animation=requestAnimationFrame(tick);
  }
  function setPlaying(play){
    cancelAnimationFrame(animation);
    if(playing&&!play&&studio.open)draw();
    playing=play;last=null;
    toggle.textContent=play?'Pause':'Play';
    if(play&&studio.open&&!document.hidden)animation=requestAnimationFrame(tick);
  }
  function reset(){
    [yaw,pitch,roll]=assembly?assembly.view:part==='pinion'?[.12,-.56,.3]:part==='wheel'?[-.34,-.78,-.52]:[.08,-.86,-.49];
    zoom=1;sep=0;slider.value=0;draw();
  }
  function select(id){
    part=id;tris=[];offset=[0,0,0];groups=[];frame=null;time=0;
    const original=({wheel,pinion,gimbal})[id];
    assembly=null;
    if(original)original();
    else assembly=buildLab(id,{group,box,ring,lathe});
    indexGeometry();reset();
    if(!previewPart){
      motion.hidden=!assembly;
      if(assembly)showPosition();
      setPlaying(!!assembly&&!reduced.matches&&!navigator.connection?.saveData);
    }
  }
  if(previewPart){
    select(previewPart);
    const start=yaw,tilt=pitch;
    return fraction=>{
      sep=fraction;
      yaw=start+.44*fraction;
      pitch=tilt-.13*fraction;
      draw();
    };
  }
  toggle.onclick=()=>setPlaying(!playing);
  seek.oninput=()=>{
    setPlaying(false);time=Number(seek.value)/1000;showPosition();draw();
  };
  studio.addEventListener('close',()=>{if(!studio.open)setPlaying(false)});
  document.addEventListener('visibilitychange',()=>setPlaying(playing&&studio.open));
  reduced.addEventListener('change',()=>{if(reduced.matches)setPlaying(false)});
  let drag;
  canvas.onpointerdown=e=>{
    if(e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);
    drag=[e.clientX,e.clientY,yaw,pitch];
  };
  canvas.onpointermove=e=>{
    if(!drag||!canvas.hasPointerCapture(e.pointerId))return;
    yaw=drag[2]+.012*(e.clientX-drag[0]);pitch=drag[3]+.012*(e.clientY-drag[1]);draw();
  };
  canvas.onlostpointercapture=()=>drag=null;
  function resize(d){zoom=min(2.5,max(.6,zoom+d));draw()}
  const buttons=document.querySelectorAll('.zoom button');
  buttons[0].onclick=()=>resize(.2);buttons[1].onclick=()=>resize(-.2);buttons[2].onclick=reset;
  slider.oninput=()=>{if(playing)setPlaying(false);sep=Number(slider.value)/100;draw()};
  canvas.onkeydown=e=>{
    const keys={ArrowUp:()=>pitch-=.15,ArrowDown:()=>pitch+=.15,ArrowRight:()=>yaw+=.15,ArrowLeft:()=>yaw-=.15,'+':()=>resize(.2),'=':()=>resize(.2),'-':()=>resize(-.2),Home:reset};
    if(!Object.hasOwn(keys,e.key))return;
    e.preventDefault();keys[e.key]();draw();
  };
  new ResizeObserver(draw).observe(canvas);
  return select;
}
