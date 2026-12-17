/* Small-angle, unilaterally supported nest. Units N, mm, radians, grams.
   Three free-body equations while the gripper fixes angles, five after release.
   All torques in N mm unless explicitly converted. No synthetic angle stops. */
(function(global) {
'use strict';
const D=Math.PI/180, g=.00980665, xy=[[-58,-38],[58,-38],[58,38],[-58,38]];
const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0);
function integral(f,L) {
 let v=f(0)+f(L), n=600;
 for(let i=1;i<n;i++)v+=(i%2?4:2)*f(i*L/n);
 return v*L/(3*n);
}
function Jrect(w,h) {
 let t=Math.min(w,h), b=Math.max(w,h), r=t/b;
 return b*t**3/3*(1-.63*r+.052*r**5);
}
function rate(id,E,delta=0) {
 const G=E/2.7;
 if(id==='gimbal'||id==='previous'){
   const old=id==='previous',L=old?21:12,R=old?1.5:1.2,h=old?4:3.2,t=.8+delta;
   function w(x){const u=Math.min(x,L-x);return u<R?t+2*(R-Math.sqrt(R*R-(R-u)**2)):t}
   const K=2*G/integral(x=>1/Jrect(w(x),h),L);
   const Z=1/integral(x=>(x-L/2)**2/(E*w(x)*h**3/12),L);
   return {K,Z,mode:'Torsional shear γ',strain:(r,p)=>3*K*Math.max(Math.abs(r),Math.abs(p))/(2*h*t*t*G)};
 }
 if(id==='rocker'){
   const a=6,L=20,b=1.2,t=.6+delta,I=b*t**3/12;
   const bend=2*E*I*(12*a*a/L**3+12*a/L**2+4/L), twist=2*G*Jrect(b,t)/L;
   // A one-shape Rayleigh-Ritz sensitivity. The in-plane projection grows
   // by a*theta²/2 and transverse slope adds integral(wprime²)/2.
   const c=a/2+(1.2*a*a+.2*a*L+2*L*L/15)/(2*L);
   return {K:bend+twist,c,cubic:4*E*b*t*c*c/L,Z:Infinity,freeZ:48*E*I/L**3,mode:'Spoke bending ε',strain:(r,p)=>Math.max(Math.abs(r),Math.abs(p))*t*(3*a/L**2+2/L)};
 }
 if(id!=='post')throw Error('Unknown mechanism');
 const L=10,R=.8,d=.8+delta/2;
 const rad=x=>{let q=Math.min(x,L-x);return q<R?d+R-Math.sqrt(R*R-(R-q)**2):d};
 const K=E/integral(x=>4/(Math.PI*rad(x)**4),L);
 const Z=E/integral(x=>1/(Math.PI*rad(x)**2),L);
 const I=Math.PI*d**4/4;
 return {K,Z,mode:'Neck bending ε',Pcr:Math.PI**2*E*I/(2*L)**2,Kyaw:G*2*K/E,strain:(r,p)=>K*Math.hypot(r,p)*d/(E*I)};
}
// Symmetric positive-definite free coordinates only. Discard saddles, including
// unsupported rigid rotation modes during a one- or two-point release.
function cholesky(A,b) {
 const n=b.length,L=A.map(r=>r.map(()=>0)), x=b.slice();
 for(let i=0;i<n;i++){
   for(let j=0;j<=i;j++) {
     let t=A[i][j]; for(let k=0;k<j;k++)t-=L[i][k]*L[j][k];
     if(i===j&&t<1e-11)return null;
     L[i][j]=i===j?Math.sqrt(t):t/L[j][j];
   }
   for(let j=0;j<i;j++)x[i]-=L[i][j]*x[j]; x[i]/=L[i][i];
 }
 for(let i=n-1;i>=0;i--){for(let j=i+1;j<n;j++)x[i]-=L[j][i]*x[j]; x[i]/=L[i][i];}
 return x;
}
const rows=xy.map(([x,y])=>[1,y,-x,-y,x]);
const regimes=Array.from({length:81},(_,i)=>rows.map((_,j)=>Math.floor(i/3**j)%3));
const defaults={mass:35,roll:2.5,pitch:2.5,warp:0,E:4730,cg:7,step:99,mu:.2,stretch:1,delta:0};
function solve(id,geo,params={}) {
 const inp={...defaults,...params}, {mass,roll,pitch,warp,E,cg,step,mu}=inp;
 const t=rate(id,E,inp.delta), Wn=geo.mass_g*g, W=mass*g, [cx,cy,h]=geo.cg_mm;
 const Ks=t.K-Wn*h, H=18-geo.pivotZ+cg, Ke=Ks-W*H, released=step>=100;
 const fraction=released?1:Math.max(0,(step-36)/63), load=fraction*W, total=Wn+load;
 const kLeaf=E*1*.6**3/(4*30**3),kStop=10;
 const warpVec=[warp,0,0,0],u=[0,roll*D,pitch*D,-Wn*cy/Ks,Wn*cx/Ks];
 const free=released?[0,1,2,3,4]:[0,3,4], constrained=released?[]:[1,2];
 const linear=[load,0,0,Wn*cy,-Wn*cx],base=[0,-W*H,-W*H,Ks,Ks];
 const C=(inp.stretch&&t.cubic)||0;
 let q=null, iterations=0;
 if(!(Ks>0)||released&&Ke<=0)throw Error('No positive near-level restoring stiffness at full load.');
 if(!load) {
    for(const j of [3,4])for(let n=0;n<10;n++)u[j]-=(linear[j]+Ks*u[j]+C*u[j]**3)/(Ks+3*C*u[j]**2);
    u[0]=.3-Math.min(...rows.map((row,i)=>dot(row,u)+warpVec[i]))+6*(1-step/36);
    q=u;
 } else {
   // Enumerate first, then solve each branch. A tangent approximation must not
   // switch between alternative rocking equilibria midway through Newton.
   // For probe+stop, the probe saturates and the datum takes further load.
   let minEnergy=Infinity;
   for(const region of regimes){
     if(released&&region.filter(v=>v).length<3)continue;
     const A=base.map((a,j)=>base.map((_,k)=>k===j?a:0)), l=linear.slice();
     for(let j=0;j<4;j++) {
       if(region[j]===0)continue;
       const k=region[j]===1?kLeaf:kStop, r=rows[j],f=k*warpVec[j]-.3*kLeaf;
       for(let i=0;i<5;i++){
         l[i]+=f*r[i];
         for(let a=0;a<5;a++)A[i][a]+=k*r[i]*r[a];
       }
     }
     let guess=u.slice(), v=null, iter=0;
     const sub=free.map(i=>free.map(j=>A[i][j]));
     const rhs=free.map(i=>-l[i]-constrained.reduce((s,j)=>s+A[i][j]*u[j],0));
     for(const seed of (C && released ? [0,.01,.05,-.05] : [0])) { if(seed!==0){guess=u.slice();guess[3]=guess[4]=seed;} for(iter=0;iter<32;iter++){
       const B=sub.map(row=>row.slice()),b=rhs.slice();
       for(const j of [3,4]){
         let k=free.indexOf(j);B[k][k]+=3*C*guess[j]**2;b[k]+=2*C*guess[j]**3;
       }
       const sol=cholesky(B,b);
       if(!sol)break;
       const w=u.slice();free.forEach((j,i)=>w[j]=sol[i]);
       if(!C||Math.max(Math.abs(w[3]-guess[3]),Math.abs(w[4]-guess[4]))<1e-9){v=w;break}
       guess=w;
     }
     if(v)break; } if(!v)continue;
     const d=rows.map((r,i)=>dot(r,v)+warpVec[i]);
     if(d.some((z,i)=>region[i]===0?z<.3-1e-9:region[i]===1?(z>.3+1e-9||z< -1e-9):z>1e-9))continue;
     const U=dot(linear,v)+.5*dot(base,v.map(x=>x*x))+C*(v[3]**4+v[4]**4)/4+d.reduce((s,z)=>s+(z>=.3?0:z>=0?.5*kLeaf*(.3-z)**2:.045*kLeaf-.3*kLeaf*z+.5*kStop*z*z),0);
     if(U<minEnergy){minEnergy=U;q=v;iterations=iter+1;}
   }
 }
 if(!q)throw Error('No stable branch found for this placement and stiffness.');
 const pads=rows.map((r,i)=>{
   let gap=dot(r,q)+warpVec[i],travel=Math.max(0,Math.min(.3,.3-gap)),datum=Math.max(0,-kStop*gap);
   return {gap,travel,datum,force:datum+kLeaf*travel,contact:datum>1e-7};
 });
 const res=linear.map((a,i)=>a+base[i]*q[i]+(i>=3?C*q[i]**3:0)-pads.reduce((s,p,j)=>s+p.force*rows[j][i],0));
 const sag=total/t.Z, [z,r,p,nr,np]=q;
 const w=mu*total*4.1;
 return {id,inp,C,iterations,secantK:t.K+C*Math.max(nr*nr,np*np),released,load,total,W,Wn,pads,q,z,r,p,nr,np,sag,rate:t,Ke,ratio:t.K/(Wn*h+W*H),kLeaf,
   four:pads.every(p=>p.contact),strain:t.strain(nr,np),targetStrain:t.strain(roll*D,pitch*D),
   frictionNmm:id==="rocker"?w:null,stictionDeg:id==="rocker"&&Ke>0&&w/Ke<=2.5*D?w/Ke/D:null,noCrownSag:t.freeZ?total/t.freeZ:null,
   forceError:Math.abs(res[0]),torqueError:Math.max(...free.slice(1).map(j=>Math.abs(res[j]))),
   tiltTorque:released?0:Math.hypot(res[1],res[2]),withinSweep:Math.max(Math.abs(nr),Math.abs(np))<=2.500001*D,
   phase:released?'Released':step<=36?'Approach':step==99?'Held at full weight':'Weight transfer'};
}
// The loaded near-level screen includes both masses even in approach mode.
// A failure belongs to the individual design. Do not fabricate a released pose.
function screen(id,geo,params={}){
 const inp={...defaults,...params},t=rate(id,inp.E,inp.delta);
 const H=18-geo.pivotZ+inp.cg, own=geo.mass_g*geo.cg_mm[2];
 const down=g*(own+H*inp.mass),total=(geo.mass_g+inp.mass)*g;
 return {id,inp,total,H,K:t.K,Ke:t.K-down,ratio:t.K/down,
   fullSag:id==='rocker'?null:total/t.Z,
   massAtRatio15:(t.K/1.5/g-own)/H,massAtRatio1:(t.K/g-own)/H,
   cgAtRatio15:(t.K/1.5/g-own)/inp.mass-18+geo.pivotZ};
}
function evaluate(id,geo,params={}){
 const f=screen(id,geo,params);
 try{
   const v=solve(id,geo,params);
   if(Math.max(...v.q.slice(1).map(Math.abs))>5*D||v.released&&!v.withinSweep)
     return {...f,blocked:true,reason:'Equilibrium falls outside the checked tilt range.'};
   return {...v,blocked:false};
 }catch(e){return {...f,blocked:true,reason:e.message}}
}
const api={solve,evaluate,screen,rate,defaults,xy,D,g};
if(typeof module==='object'&&module.exports)module.exports=api;else global.Compact=api;
})(globalThis);




