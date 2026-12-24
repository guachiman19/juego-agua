/* Nivel 1 · El molino dormido (v16)
   Compuerta con caudal regulable -> canal cavado en vivo -> rueda movida por el caudal real de la simulacion ->
   la rueda sube agua a la terraza -> tres jardines secos florecen.
   Se monta sobre el motor de index.html a traves de `A` (API); no toca el modo libre. */
import {createHud} from './hud.js';
import {createSound} from './sonido.js';
import {buildGate,buildNoria,buildMill,loadMachines} from './maquinas.js';

/* ---- medidas del nivel, en unidades del mundo (x este, z sur) ---- */
const GATE={x:-36,z:-30.6,y:19,h:3.9};
const TANK={x:-36,z:-44,r:11,full:22.6};
const RACE={x:1,z:-4};
const OUT={x:10.5,z:-4};
const WHEEL_R=4.6;
const GARDENS=[
 {x:30,z:-20,name:'Jardín de los cerezos'},
 {x:54,z:2,name:'Jardín de los pinos'},
 {x:28,z:24,name:'Jardín del bambú'}];
const MILL={x:11.4,z:13};
const KOI={x:54,z:30,r:7.5};
const OLD=[[-36,-25,16.2],[-44,-12,14],[-52,4,11.5],[-50,22,8.5],[-40,38,4.5],[-28,52,.9]];
const RACEWAY=[[1,-16,9.2],[1,14,7.4],[-4,30,4.9],[-13,46,1]];
/* pistas: recorridos sugeridos que se dibujan al pedir ayuda */
const ROUTE1=[[-35,-24],[-30,-12],[-22,-2],[-13,-1],[-6,-8],[0,-15]];
const ROUTE2=[[[11,-5],[20,-13],[29,-19]],[[11,-3],[30,-3],[52,1]],[[11,-3],[18,7],[27,22]]];
const DIG={hw:1.5,dep:1.35,slope:.015,maxCut:3.6};
const BUDGET=640,STAR_DIRT=520;
/* sim: 120 pasos por segundo real */
const GATE_Q=.2,LIFT=.62,Q_MIN=2.2,Q_FULL=11;

export function createLevel(A,onExit){
 const {THREE,N,WORLD,CELL,CA,NN,idx,clamp,smoothstep01:ss,terrain,water,biome,hard,gateH,fB,camG,cam,scene}=A;
 const gi=x=>clamp(Math.round((x/WORLD+.5)*(N-1)),1,N-2);
 const wx=i=>(i/(N-1)-.5)*WORLD;
 const bed=new Uint8Array(NN),t0=new Float32Array(NN),hard0=new Uint8Array(NN),bed0=new Uint8Array(NN);
 const root=new THREE.Group();
 const S={tool:'pala',open:0,openGoal:null,omega:0,ang:0,q:0,step:0,hold:0,used:0,won:false,time:0,koi:0,koiDone:false,acc:0,intro:0,day:null};
 let undo=[],stroke=null,dragGate=null,cells=null,hintT=0,dead=false;
 const gardens=GARDENS.map(g=>({...g,life:0,done:false,depth:0,shown:0}));
 const snd=createSound();

 /* ================= terreno ================= */
 function baseHeight(x,z){
  const n=A.fbm(x*.045+9.3,z*.045+4.1,4)-.5,n2=A.fbm(x*.016+2.2,z*.016+7.7,3);
  let west=17-.15*(x+34)-.11*(z+24)+n*1.5;
  west+=6.2*Math.exp(-((x+17)**2/20+(z+17)**2/95));            /* loma entre la poza y la rueda */
  west+=7*Math.exp(-((x+74)**2/420+(z+5)**2/1500));
  let east=14.6-.022*(x-8)-.008*(z+4)+n*.3;                 /* casi llana: asi el agua se reparte entre los canales */
  const tx=ss((x-4.3)/2.6),tz=ss((58-z)/16),far=ss((x-70)/22);
  east+=far*(5+12*n2);
  let h=west+(Math.max(east,west)-west)*tx*tz;
  const back=Math.exp(-((z+100)**2)/900)*(26+44*n2)+Math.exp(-((x-34)**2/700+(z+66)**2/260))*13;
  h+=back;
  /* represa: anillo de tierra y vaso */
  const r=Math.hypot(x-TANK.x,z-TANK.z);
  h=Math.max(h,24.4-Math.max(0,r-14.5)*1.35);
  if(r<11.8)h=Math.min(h,18.9+5.5*Math.pow(r/11.8,5));
  if(Math.abs(x-GATE.x)<4.2&&z>-38&&z<-25.5){                    /* garganta de la compuerta y salto a la poza */
   const wl=ss((Math.abs(x-GATE.x)-2.7)/1),fl=z<-29?19:19-2.8*ss((z+29)/3);
   h=Math.min(h,fl+(h-fl)*wl);
  }
  const lk=Math.hypot((x+22)/30,(z-66)/22);                      /* lago del valle */
  if(lk<1.35){const f=ss((1.35-lk)/.75);h+=(-1.8-h)*f}
  const e=Math.min(x+110,110-x,z+110,110-z);
  return Math.max(h*(e<15?ss(e/15):1),-2.5);
 }
 /* estampa una seccion de canal: lecho parabolico y borde que solo rellena el lado bajo */
 function stamp(x,z,h,hw,dep){
  const bw=.75,R=hw+bw+1.1,ci=(x/WORLD+.5)*(N-1),cj=(z/WORLD+.5)*(N-1),rc=R/CELL,top=h+dep*.92;
  for(let j=Math.max(1,Math.floor(cj-rc));j<=Math.min(N-2,Math.ceil(cj+rc));j++)
   for(let i=Math.max(1,Math.floor(ci-rc));i<=Math.min(N-2,Math.ceil(ci+rc));i++){
    const d=Math.hypot(i-ci,j-cj)*CELL,k=idx(i,j);
    if(d>R||gateH[k]>0)continue;
    if(d<hw){
     const tb=h+Math.pow(d/hw,1.9)*dep*.3;
     if(tb<terrain[k]||(!bed[k]&&tb-terrain[k]<1.5&&water[k]<.12))terrain[k]=tb;
     bed[k]=1;hard[k]=1;
    }else if(!bed[k]&&water[k]<.12&&terrain[k]<top&&top-terrain[k]<3){
     const f=d<hw+bw?1:1-(d-hw-bw)/1.1;
     terrain[k]+=(top-terrain[k])*f;if(f===1)hard[k]=1;
    }
   }
 }
 /* cauces del nivel: cada celda toma la altura del punto mas cercano del recorrido (lecho liso, sin escalones) */
 function carve(path,hw,dep){
  const bw=.8,fo=5,R=hw+bw+fo;                                  /* fo: talud exterior suave */
  for(let j=1;j<N-1;j++)for(let i=1;i<N-1;i++){
   const x=wx(i),z=wx(j);let bd=1e9,bh=0;
   for(let q=0;q<path.length-1;q++){
    const a=path[q],b=path[q+1],ux=b[0]-a[0],uz=b[1]-a[1],t=clamp(((x-a[0])*ux+(z-a[1])*uz)/(ux*ux+uz*uz),0,1),d=Math.hypot(x-a[0]-ux*t,z-a[1]-uz*t);
    if(d<bd){bd=d;bh=a[2]+(b[2]-a[2])*t}
   }
   if(bd>R)continue;
   const k=idx(i,j),top=bh+dep*.92;
   if(bd<hw){terrain[k]=bh+Math.pow(bd/hw,1.9)*dep*.3;bed[k]=1;hard[k]=1}
   else if(!bed[k]){const f=bd<hw+bw?1:1-ss((bd-hw-bw)/fo);if(terrain[k]<top)terrain[k]+=(top-terrain[k])*f;if(f===1)hard[k]=1}
  }
 }
 function disc(x,z,r,fn){
  const ci=(x/WORLD+.5)*(N-1),cj=(z/WORLD+.5)*(N-1),rc=r/CELL;
  for(let j=Math.max(1,Math.floor(cj-rc));j<=Math.min(N-2,Math.ceil(cj+rc));j++)
   for(let i=Math.max(1,Math.floor(ci-rc));i<=Math.min(N-2,Math.ceil(ci+rc));i++){
    const d=Math.hypot(i-ci,j-cj)*CELL;if(d<=r)fn(idx(i,j),d/r);
   }
 }
 function basin(x,z,r,dep,isBed){
  let rim=1e9;disc(x,z,r,(k,d)=>{if(d>.8)rim=Math.min(rim,terrain[k])});
  disc(x,z,r*1.25,(k,d)=>{const e=d*1.25;
   if(e<=1){terrain[k]=rim-dep*(1-Math.pow(e,3));hard[k]=1;if(isBed&&e<.9)bed[k]=1}
   else terrain[k]+=(Math.max(rim+.12,Math.min(terrain[k],rim+.5))-terrain[k])*(1-(e-1)/.25)});
  return rim;
 }
 function build(){
  for(const a of [water,A.sed,A.sedT,A.fL,A.fR,A.fT,A.fB,A.vX,A.vY,A.wet,A.spd,A.wTmp,A.wVis,gateH,hard,bed])a.fill(0);
  A.clearDucts();A.setPending([]);A.sources=[];A.objects=[];
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
   const x=wx(i),z=wx(j),k=idx(i,j);
   terrain[k]=baseHeight(x,z);
   const e=.35*(A.fbm(x*.12,z*.12,3)-.5)*20;                       /* borde irregular de la tierra seca */
   biome[k]=x>5.5&&x+e<72&&z+e>-34&&z+e<44?1:0;
  }
  /* senderos de grava: del torii al molino y a los jardines */
  const walk=[[18.5,42],[18,30],[16,17],[18.5,9],[19,0],[25,-9],[29,-14]],walk2=[[18.5,9],[32,6],[44,7],[50,5]],walk3=[[18,30],[23,26]];
  for(const w of [walk,walk2,walk3])for(let q=0;q<w.length-1;q++)for(let t=0;t<=1;t+=.06)disc(w[q][0]+(w[q+1][0]-w[q][0])*t,w[q][1]+(w[q+1][1]-w[q][1])*t,1.5,k=>{if(biome[k]===1)biome[k]=4});
  disc(TANK.x,TANK.z,11.5,k=>{hard[k]=1});
  carve(OLD,1.7,1.2);carve(RACEWAY,1.35,1.7);
  disc(-36,-25,3.2,(k,d)=>{terrain[k]=Math.min(terrain[k],15.7+d*d*.6);bed[k]=1;hard[k]=1});
  for(const g of gardens)g.rim=basin(g.x,g.z,5.6,.85,true);
  KOI.rim=basin(KOI.x,KOI.z,KOI.r,1.7,true);
  OUT.rim=basin(OUT.x,OUT.z,2.4,.75,true);
  const gj=gi(GATE.z);
  const row=(z,x0,x1)=>{const o=[],j=gi(z);for(let i=gi(x0);i<=gi(x1);i++)o.push(idx(i,j));return o};
  cells={i0:gi(5),i1:gi(76),j0:gi(-38),j1:gi(48),
   gate:row(GATE.z,GATE.x-2.6,GATE.x+2.6),
   race:row(RACE.z,RACE.x-1.5,RACE.x+1.5),
   out:[],koi:[],tank:idx(gi(TANK.x),gi(TANK.z)),springs:[]};
  disc(TANK.x,TANK.z-4,4,k=>cells.springs.push(k));
  disc(OUT.x,OUT.z,1.3,k=>cells.out.push(k));
  disc(KOI.x,KOI.z,KOI.r*.6,k=>cells.koi.push(k));
  for(const g of gardens){g.cells=[];disc(g.x,g.z,3.6,k=>g.cells.push(k))}
  disc(TANK.x,TANK.z,13,k=>{water[k]=Math.max(0,TANK.full-terrain[k])});
  for(let j=gj;j<gj+9;j++)for(let i=gi(GATE.x-6);i<=gi(GATE.x+6);i++)water[idx(i,j)]=0;
  for(let j=gi(40);j<N-4;j++)for(let i=gi(-60);i<gi(22);i++){const k=idx(i,j);water[k]=Math.max(0,1.3-terrain[k])}
  t0.set(terrain);hard0.set(hard);bed0.set(bed);
  plant();
 }
 /* ================= vegetacion ================= */
 function plant(){
  let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
  const o=[],add=(type,x,z,s,g,delay)=>o.push({type,x,z,s:g===undefined?s:.001,ry:rnd()*6.28,g,s0:s,dl:delay||0});
  const free=(x,z)=>{const k=idx(gi(x),gi(z));if(water[k]>.01||bed[k]||hard[k])return false;
   const sl=Math.hypot(terrain[k+1]-terrain[k-1],terrain[k+N]-terrain[k-N])/(2*CELL);return sl<.8};
  const near=(x,z)=>(x>-42&&x<7&&z>-28&&z<20);                    /* zona de juego: despejada */
  for(let n=0;n<900&&o.length<230;n++){
   const x=(rnd()-.5)*190,z=(rnd()-.5)*180;
   if(!free(x,z)||near(x,z)||(x>5&&x<70&&z>-32&&z<46)||(x>-50&&x<-22&&z<-28&&z>-58))continue;
   const u=rnd();
   if(z<-30||x<-60||x>70)add(u<.62?'pino':u<.8?'roca':'arbusto',x,z,u<.62?.9+rnd()*.7:u<.8?.4+rnd()*.7:.6+rnd()*.5);
   else if(u<.4)add(u<.1?'pino':u<.24?'arbusto':'roca',x,z,u<.24?.6+rnd()*.5:.25+rnd()*.4);
  }
  for(const r of [[-41.6,-29.4,1.25],[-30.6,-29.2,1.35],[-41,-24.4,.8],[-31.2,-24.2,.7],[-17,-24,1.5],[-15.6,-12,1.7],[-18.4,-17.6,1.9],[-3.2,-17.6,.6],[5,-17,.8],[4.8,9.5,.9],[5.2,16,1.2],[14.2,-7.4,.55]])add('roca',r[0],r[1],r[2]);
  add('farol',14.5,-9.5,1.05);add('farol',-29,-22,1);add('torii',18.5,40.5,1.25);
  for(const [x,z] of [[40,-9],[41.5,13],[20,11],[62,17],[38,34]])add('roca',x,z,.45+rnd()*.5);
  /* lo que brota con cada jardin */
  const ring=(g,type,n,r,s,off,dl)=>{for(let q=0;q<n;q++){const a=off+q/n*6.283+rnd()*.25,rr=r+rnd()*1.6;add(type,GARDENS[g].x+Math.cos(a)*rr,GARDENS[g].z+Math.sin(a)*rr,s*(.8+rnd()*.4),g,dl+rnd()*.25)}};
  ring(0,'cerezo',5,8.2,1.25,.3,.15);ring(0,'arbusto',6,7,.6,.8,.05);
  ring(1,'pino',4,8.4,.95,.5,.2);ring(1,'cerezo',2,8.8,1.1,1.6,.3);ring(1,'arbusto',7,7,.62,.2,.05);
  ring(2,'bambu',11,8,1,.4,.1);ring(2,'arbusto',5,6.9,.55,1,.05);ring(2,'cerezo',2,9.6,1.15,2.6,.3);
  A.objects=o;
 }
 const ease=x=>{x=clamp(x,0,1);const c=1.9;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2)};
 function growGarden(n){
  const g=gardens[n];
  for(const o of A.objects)if(o.g===n)o.s=Math.max(.001,o.s0*ease((g.life-o.dl)/.5));
  const r=5+10.5*g.life;let r0=N,r1=0;
  disc(g.x,g.z,r,(k,d)=>{const i=k%N,j=(k/N)|0;
   if((biome[k]===1||biome[k]===4&&d>.9)&&d<.86+.14*A.hash2(i,j)){biome[k]=2;r0=Math.min(r0,j);r1=Math.max(r1,j)}});
  if(r1>=r0)A.colorRows(r0,Math.min(N,r1+1));
  A.rebuildObjects();
 }
 /* ================= maquinas ================= */
 const mach={gate:buildGate(THREE),noria:buildNoria(THREE,WHEEL_R)};
 mach.gate.position.set(GATE.x,GATE.y,GATE.z);
 const axleY=()=>terrain[idx(gi(RACE.x),gi(RACE.z))]+.35+WHEEL_R;
 const mill=buildMill(THREE);
 const hot=new THREE.Mesh(new THREE.BoxGeometry(9,9.5,4),new THREE.MeshBasicMaterial({visible:false}));
 hot.position.set(GATE.x,GATE.y+4,GATE.z);
 /* chorro de la canaleta y caida desde los cangilones */
 const jetMat=new THREE.MeshStandardMaterial({color:0xbfe9f5,emissive:0x2a6d86,emissiveIntensity:.25,roughness:.15,transparent:true,opacity:0,depthWrite:false});
 const jet=new THREE.Mesh(new THREE.CylinderGeometry(.34,.5,1,10,1,true),jetMat);
 const lam=new THREE.Mesh(new THREE.BoxGeometry(1,.1,.8),jetMat);
 /* particulas propias: tierra al cavar y petalos */
 const PMAX=260,parts=[],pm=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({roughness:.9}),PMAX);
 pm.frustumCulled=false;pm.count=0;pm.setColorAt(0,new THREE.Color(1,1,1));
 const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),V=new THREE.Vector3(),V2=new THREE.Vector3(),E=new THREE.Euler(),C=new THREE.Color();
 function part(kind,x,y,z){
  if(parts.length>=PMAX)return;
  if(kind==='tierra')parts.push({k:0,x,y,z,vx:(Math.random()-.5)*5,vy:3+Math.random()*4,vz:(Math.random()-.5)*5,l:0,ml:.7,s:.14+Math.random()*.2,r:Math.random()*6});
  else parts.push({k:1,x,y,z,vx:.7+Math.random()*.8,vy:-.7-Math.random()*.6,vz:(Math.random()-.5)*.9,l:0,ml:6,s:.2+Math.random()*.12,r:Math.random()*6});
 }
 function partsFrame(dt){
  for(let q=parts.length-1;q>=0;q--){const p=parts[q];p.l+=dt;
   if(p.l>p.ml||p.y<A.terrainHeightAt(p.x,p.z)-.1){parts[q]=parts[parts.length-1];parts.pop();continue}
   if(p.k===0)p.vy-=16*dt;
   p.x+=(p.vx+(p.k?Math.sin(p.l*2+p.r)*.8:0))*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.r+=dt*3;
  }
  parts.forEach((p,q)=>{E.set(p.r,p.r*.7,p.r*.4);Q.setFromEuler(E);const f=Math.min(1,(p.ml-p.l)*3);
   V.set(p.x,p.y,p.z);if(p.k)V2.set(p.s*f,.03,p.s*.75*f);else V2.setScalar(p.s*f);
   pm.setMatrixAt(q,M.compose(V,Q,V2));
   if(p.k)C.setRGB(.98,.68+.12*Math.sin(q),.79);else C.setRGB(.36,.25,.16);pm.setColorAt(q,C)});
  pm.count=parts.length;pm.instanceMatrix.needsUpdate=true;pm.instanceColor.needsUpdate=true;
 }
 /* anillo del cursor y linea de pista */
 const ring=new THREE.Mesh(new THREE.RingGeometry(.82,1,40).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0x4dd8ff,transparent:true,opacity:.9,depthTest:false}));
 ring.renderOrder=9;ring.visible=false;
 const hintPts=new THREE.InstancedMesh(new THREE.SphereGeometry(.42,10,8),new THREE.MeshBasicMaterial({color:0xfff1b8,transparent:true,opacity:.95,depthTest:false}),200);
 hintPts.frustumCulled=false;hintPts.count=0;hintPts.renderOrder=8;
 root.add(mach.gate,mach.noria,mill,hot,jet,lam,pm,ring,hintPts);

 /* ================= puntero ================= */
 const ray=new THREE.Raycaster(),mv=new THREE.Vector2();
 function setRay(ev){const c=document.getElementById('c').getBoundingClientRect();
  mv.set((ev.clientX-c.left)/c.width*2-1,-(ev.clientY-c.top)/c.height*2+1);ray.setFromCamera(mv,A.camera)}
 /* marcha del rayo sobre el mapa de alturas: mucho mas barata que intersectar 130 mil triangulos en cada movimiento */
 function hitGround(){
  const o=ray.ray.origin,d=ray.ray.direction;let t=0,pt=0;
  const f=s=>o.y+d.y*s-A.terrainHeightAt(o.x+d.x*s,o.z+d.z*s);
  for(let n=0;n<900&&t<420;n++){
   const g=f(t);
   if(g<0){let a=pt,b=t;for(let q=0;q<9;q++){const m=(a+b)/2;if(f(m)<0)b=m;else a=m}
    const x=o.x+d.x*b,z=o.z+d.z*b;return Math.abs(x)<108&&Math.abs(z)<108?{x,z}:null}
   pt=t;t+=Math.max(.5,g*.35);
  }
  return null;
 }
 function overGate(){return ray.intersectObject(hot).length>0}
 function snap(){undo.push({t:new Float32Array(terrain),h:new Uint8Array(hard),b:new Uint8Array(bed)});if(undo.length>15)undo.shift();hud.canUndo(true)}
 function doUndo(){const u=undo.pop();if(!u)return;terrain.set(u.t);hard.set(u.h);bed.set(u.b);refresh(0,N);hud.canUndo(undo.length>0);snd.tick()}
 function refresh(j0,j1){
  A.updateTerrainMesh();A.colorRows(Math.max(0,j0),Math.min(N,j1));
  let v=0;for(let k=0;k<NN;k++){const d=t0[k]-terrain[k];if(d>0)v+=d}
  S.used=v*CA;hud.dirt(S.used,BUDGET,STAR_DIRT);
 }
 /* cava desde el ultimo punto hasta p; devuelve el motivo si no puede */
 function digTo(p){
  const L=Math.hypot(p.x-stroke.x,p.z-stroke.z);if(L<.5)return null;
  const n=Math.floor(L/.5),dx=(p.x-stroke.x)/L*.5,dz=(p.z-stroke.z)/L*.5;let z0=stroke.z,why=null,did=0;
  for(let q=0;q<n&&q<60;q++){
   const x=stroke.x+dx,z=stroke.z+dz,k=idx(gi(x),gi(z));
   if(S.used+did*1.1>=BUDGET){why='tierra';break}
   if(gateH[k]>0||Math.hypot(x-TANK.x,z-TANK.z)<13.5){why='muro';break}
   if(Math.abs(x-MILL.x)<5.2&&Math.abs(z-MILL.z)<4.6){why='casa';break}
   let h=Math.min(stroke.h-DIG.slope*.5,t0[k]-DIG.dep*.62);
   if(bed[k])h=Math.min(h,terrain[k]);
   if(!bed0[k]&&t0[k]-h>DIG.maxCut){why='hondo';break}
   stamp(x,z,h,DIG.hw,DIG.dep);
   if(!bed0[k])did+=Math.max(.3,t0[k]-h);
   stroke.x=x;stroke.z=z;stroke.h=h;
   if(Math.random()<.5)part('tierra',x,terrain[k]+.8,z);
  }
  if(stroke.z!==z0||did){
   refresh(Math.min(gi(z0),gi(stroke.z))-5,Math.max(gi(z0),gi(stroke.z))+6);snd.dig();
   A.cutGrass(stroke.x,stroke.z,2.1);
   const n0=A.objects.length;A.objects=A.objects.filter(o=>o.g!==undefined||o.type==='farol'||o.type==='torii'||Math.hypot(o.x-stroke.x,o.z-stroke.z)>1.5+o.s*.6);
   if(A.objects.length!==n0)A.rebuildObjects();
  }
  return why;
 }
 function fillAt(p){
  let r0=N,r1=0;
  disc(p.x,p.z,2.7,(k,d)=>{if(gateH[k]>0||Math.hypot(p.x-TANK.x,p.z-TANK.z)<14)return;
   const w=1-d*d*.55,goal=bed0[k]?t0[k]+2.1*w:t0[k];               /* un canal cavado vuelve a su nivel; un cauce original se tapa con un dique */
   if(terrain[k]<goal){terrain[k]=Math.min(goal,terrain[k]+.55);const j=(k/N)|0;r0=Math.min(r0,j);r1=Math.max(r1,j)}
   else if(!bed0[k]&&terrain[k]>t0[k])terrain[k]=t0[k];
   if(terrain[k]>=t0[k]-.02){hard[k]=bed0[k]?1:hard0[k];if(!bed0[k])bed[k]=0}});
  if(r1>=r0){refresh(r0-2,r1+3);snd.dig(.6);if(Math.random()<.5)part('tierra',p.x,A.terrainHeightAt(p.x,p.z)+.6,p.z)}
 }
 const WHY={hondo:'Aquí la tierra está muy alta. Rodea la loma por la parte baja.',tierra:'Se acabó la tierra que puedes mover. Tapa un canal que no uses y la recuperas.',casa:'No caves debajo del molino. Pasa por un lado.',muro:'El dique de la represa no se cava. Usa la compuerta.'};
 function stepNow(ev){
  setRay(ev);const p=hitGround();if(!p)return;
  if(S.tool==='pala'){
   const w=digTo(p);stroke.bad=w;
   if(w&&stroke.said!==w){stroke.said=w;hud.toast(WHY[w]);snd.no()}
   cursor({x:stroke.x,z:stroke.z},w);
  }else{const L=Math.hypot(p.x-stroke.x,p.z-stroke.z),n=Math.max(1,Math.min(20,Math.floor(L/1.2)));
   for(let q=1;q<=n;q++)fillAt({x:stroke.x+(p.x-stroke.x)*q/n,z:stroke.z+(p.z-stroke.z)*q/n});
   stroke.x=p.x;stroke.z=p.z;cursor(p,null)}
 }
 function cursor(p,bad){
  ring.visible=true;const r=S.tool==='pala'?1.5:2.7;ring.scale.set(r,1,r);
  ring.position.set(p.x,A.terrainHeightAt(p.x,p.z)+.5,p.z);
  ring.material.color.set(bad?0xff6b5a:S.tool==='pala'?0x4dd8ff:0xe0b070);
 }
 function down(ev){
  if(S.intro>0)S.intro=0;
  snd.wake();setRay(ev);
  if(overGate()){dragGate={y:ev.clientY,o:S.open,mv:0};S.openGoal=null;return true}
  if(S.tool==='mirar'||S.paused)return false;
  const p=hitGround();if(!p)return false;
  snap();
  stroke={x:p.x,z:p.z,h:0,bad:null};
  if(S.tool==='pala'){
   /* si el trazo nace junto a un cauce, empieza dentro de el y a su nivel: asi el agua siempre entra */
   let best=null,bs=1e9;
   disc(p.x,p.z,3.4,(k,d)=>{if(bed[k]){const s=d*3.4+(terrain[k]-t0[k]>.5?4:0)+terrain[k]*.15;if(s<bs){bs=s;best=k}}});
   if(best!==null){stroke.x=wx(best%N);stroke.z=wx((best/N)|0);stroke.h=terrain[best]}
   else stroke.h=A.terrainHeightAt(p.x,p.z)-DIG.dep*.8;
   digTo(p);cursor(p,null);
  }else{fillAt(p);cursor(p,null)}
  return true;
 }
 function move(ev,active){
  if(dragGate&&active){const dy=dragGate.y-ev.clientY;dragGate.mv=Math.max(dragGate.mv,Math.abs(dy));
   const o=clamp(dragGate.o+dy/150,0,1);if(Math.abs(o-S.open)>.004){S.open=o;snd.creak()}return}
  if(stroke&&active){stepNow(ev);return}
  if(ev.pointerType==='touch'||ev.target!==document.getElementById('c')){ring.visible=false;return}
  setRay(ev);const g=overGate();document.getElementById('c').style.cursor=g?'ns-resize':S.tool==='mirar'?'grab':'crosshair';
  mach.gate.userData.glow=g;
  if(g||S.tool==='mirar'){ring.visible=false;return}
  const p=hitGround();if(p){const k=idx(gi(p.x),gi(p.z));cursor(p,S.tool==='pala'&&Math.hypot(p.x-TANK.x,p.z-TANK.z)<13.5)}else ring.visible=false;
 }
 function up(ev){
  if(dragGate){if(dragGate.mv<5)S.openGoal=S.open>.5?0:1;dragGate=null}
  if(stroke){stroke=null;A.syncGrass();if(ev&&ev.pointerType==='touch')ring.visible=false}
 }
 function cancel(){dragGate=null;if(stroke){stroke=null;doUndo()}ring.visible=false}

 /* ================= simulacion (dentro de simStep) ================= */
 let dry=0;
 function sim(dt){
  if(!cells)return;
  /* manantial de la represa: repone hasta el nivel lleno */
  const low=TANK.full-terrain[cells.tank]-water[cells.tank];
  if(low>0){const a=Math.min(low*5,4.5)/cells.springs.length;for(const k of cells.springs)water[k]+=a}
  /* compuerta: orificio regulable, el agua pasa por debajo de la hoja */
  if(S.open>.01)for(const k of cells.gate){
   const a=k-N,b=k+N,head=terrain[a]+water[a]-Math.max(terrain[k],terrain[b]+water[b]);
   if(head<=0)continue;
   const q=Math.min(water[a]*.3,S.open*GATE_Q*Math.sqrt(head));water[a]-=q;water[b]+=q;
  }
  /* la tierra seca de la terraza bebe el agua que se derrama: hay que llevarla por un canal */
  if((dry^=1))for(let j=cells.j0;j<cells.j1;j++)for(let i=cells.i0;i<cells.i1;i++){const k=idx(i,j);if(water[k]>0&&!hard[k]&&biome[k]!==2)water[k]*=.8}
  /* rueda: caudal real que cruza la seccion y agua que suben los cangilones */
  let q=0,w=0;for(const k of cells.race){q+=fB[k];w+=water[k]}
  S.q+=(q-S.q)*.02;
  const n=S.omega*ss((S.omega-.5)/.12);                         /* los cangilones solo suben agua si la rueda va con fuerza */
  if(n>.05&&w>.05){const take=Math.min(w*.3,LIFT*n*n*(3-2*n)*dt/CA*2.2);for(const k of cells.race)water[k]-=take*water[k]/w;
   for(const k of cells.out)water[k]+=take/cells.out.length}
 }
 function steps(dt){S.acc=Math.min(S.acc+dt*120,4);const n=Math.floor(S.acc);S.acc-=n;return S.paused?0:n}

 /* ================= por cuadro ================= */
 function mean(list){let s=0;for(const k of list)s+=water[k];return s/list.length}
 let slow=0;
 function frame(dt){
  if(dead)return;
  if(S.openGoal!==null){const d=S.openGoal-S.open;S.open+=clamp(d,-dt*.9,dt*.9);snd.creak();if(Math.abs(d)<.01){S.open=S.openGoal;S.openGoal=null}}
  mach.gate.userData.set(S.open,dt);
  const tgt=clamp((S.q-Q_MIN*.35)/(Q_FULL-Q_MIN*.35),0,1);
  S.omega+=(tgt-S.omega)*(1-Math.exp(-dt*(tgt>S.omega?.55:.35)));
  S.ang+=S.omega*1.25*dt;mach.noria.userData.set(S.ang,S.omega);
  const pour=ss((S.omega-.5)/.14);
  jetMat.opacity=pour*.62;jet.visible=lam.visible=pour>.02;
  const jw=.35+.65*pour;jet.scale.x=jet.scale.z=jw;lam.scale.z=jw;
  if(!S.paused&&!S.won)S.time+=dt;
  /* salpicadura de las palas y del chorro */
  const wy=terrain[cells.race[1]]+water[cells.race[1]];
  if(S.omega>.1&&Math.random()<S.omega*.9)A.spawnFoam(RACE.x+(Math.random()-.5)*2,wy+.2,RACE.z+(Math.random()-.2)*3,(Math.random()-.5)*1.2,.8+Math.random()*1.3*S.omega,.6+Math.random(),.5,1.3);
  if(pour>.2&&Math.random()<.5)A.spawnFoam(OUT.x-1+(Math.random()-.5),terrain[cells.out[0]]+water[cells.out[0]]+.15,OUT.z+(Math.random()-.5),(Math.random()-.5),.7+Math.random()*.5,(Math.random()-.5),.45,1.1);
  /* jardines */
  slow+=dt;const tick=slow>.12;
  gardens.forEach((g,n)=>{
   g.depth+=(mean(g.cells)-g.depth)*.1;
   if(!g.done&&!S.paused){
    if(g.depth>.09)g.life=Math.min(1,g.life+dt/9);else g.life=Math.max(0,g.life-dt/50);
    if(tick&&Math.abs(g.life-g.shown)>.012){g.shown=g.life;growGarden(n)}
    if(g.life>=1){g.done=true;growGarden(n);A.scatterGrass();for(const c of dug())A.cutGrass(c[0],c[1],1.7);A.syncGrass();snd.bloom(n);hud.toast(g.name+': vuelve a florecer.');for(let q=0;q<45;q++)petal(g)}
   }else if(g.done&&Math.random()<dt*3.2)petal(g);
  });
  if(tick)slow=0;
  S.koi+=(mean(cells.koi)-S.koi)*.1;
  if(!S.koiDone&&S.koi>.75){S.koiDone=true;snd.bloom(3);A.spawnFish();hud.toast('Las carpas vuelven al estanque.');if(S.won)finish(true)}
  partsFrame(dt);progress(dt);
  /* camara de entrada: del molino a la vista de juego */
  if(S.intro>0){S.intro-=dt;if(S.intro<=0)home()}
  if(S.day!==null){const d=A.dayTime+(.685-A.dayTime)*(1-Math.exp(-dt*.35));A.setDay(d);if(Math.abs(d-.685)<.002)S.day=null}
  if(hintT>0){hintT-=dt;hintPts.material.opacity=Math.min(1,hintT)*(.6+.35*Math.sin(A.uT*6));if(hintT<=0)hintPts.count=0}
  marks();
  snd.water(clamp(S.open*.5+S.q/30,0,1),S.omega);
 }
 function dug(){const o=[];for(let j=2;j<N-2;j+=2)for(let i=2;i<N-2;i+=2)if(bed[idx(i,j)])o.push([wx(i),wx(j)]);return o}
 function petal(g){const a=Math.random()*6.28,r=4+Math.random()*7,x=g.x+Math.cos(a)*r,z=g.z+Math.sin(a)*r;part('petalo',x,A.terrainHeightAt(x,z)+5+Math.random()*4,z)}
 function progress(dt){
  if(S.won)return;
  const done=gardens.filter(g=>g.done).length;
  if(S.step===0&&S.open>.3)advance(1);
  if(S.step===1&&S.omega>.1)advance(2);
  if(S.step<=2){S.hold=S.omega>.62?S.hold+dt:0;if(S.hold>2)advance(3)}
  if(done===3){S.won=true;S.day=1;setTimeout(()=>!dead&&finish(false),2600);snd.win()}
  hud.gauge(S.omega);hud.gardens(gardens.map(g=>g.life));hud.step(S.step,done);
 }
 function advance(n){if(n<=S.step)return;S.step=n;snd.step();hintT=0;hintPts.count=0}
 function stars(){return [true,S.used<=STAR_DIRT,S.koiDone]}
 function finish(){
  const st=stars(),n=st.filter(Boolean).length;let best=0;
  try{best=Math.max(n,+(localStorage.getItem('nac_nivel1')||0));localStorage.setItem('nac_nivel1',best)}catch(e){}
  hud.win({stars:st,used:S.used,limit:STAR_DIRT,time:S.time});
 }
 /* ---- marcas flotantes sobre el mundo ---- */
 function marks(){
  const list=[];
  if(S.step===0)list.push({id:'gate',x:GATE.x,y:GATE.y+9.6,z:GATE.z,t:'Arrastra hacia arriba',k:'go'});
  if(S.step===1){list.push({id:'pool',x:-36,y:19.2,z:-22.5,t:'Empieza a cavar aquí',k:'go'});list.push({id:'race',x:1,y:13,z:-16,t:'Llega hasta aquí',k:'go'})}
  if(S.step===2&&S.omega<.6)list.push({id:'old',x:-41,y:18,z:-17,t:S.open<.8?'Abre más la compuerta':'Échale tierra aquí',k:'go'});
  if(S.step>=3&&!gardens.some(g=>g.life>.02))list.push({id:'out',x:OUT.x+1,y:18.2,z:OUT.z,t:'Cava desde esta poza',k:'go'});
  if(S.step>=2)gardens.forEach((g,n)=>{if(!g.done)list.push({id:'g'+n,x:g.x,y:g.rim+3,z:g.z,p:g.life,k:'ring',t:g.name})});
  if(S.won&&!S.koiDone)list.push({id:'koi',x:KOI.x,y:KOI.rim+3,z:KOI.z,p:clamp(S.koi/.75,0,1),k:'ring',t:'Estanque de carpas'});
  for(const m of list){V.set(m.x,m.y,m.z).project(A.camera);m.sx=(V.x*.5+.5)*innerWidth;m.sy=(-V.y*.5+.5)*innerHeight;m.vis=V.z<1}
  hud.marks(S.intro>0?[]:list);
 }
 function showHint(){
  const r=[];
  const lay=pts=>{for(let q=0;q<pts.length-1;q++){const a=pts[q],b=pts[q+1],n=Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/1.9);for(let s=0;s<n;s++)r.push([a[0]+(b[0]-a[0])*s/n,a[1]+(b[1]-a[1])*s/n])}};
  if(S.step<=1)lay(ROUTE1);else if(S.step===2)lay([[-43,-15],[-46,-9]]);else gardens.forEach((g,n)=>{if(!g.done)lay(ROUTE2[n])});
  r.slice(0,200).forEach((p,q)=>{V.set(p[0],A.terrainHeightAt(p[0],p[1])+.7,p[1]);V2.setScalar(1);Q.identity();hintPts.setMatrixAt(q,M.compose(V,Q,V2))});
  hintPts.count=Math.min(200,r.length);hintPts.instanceMatrix.needsUpdate=true;hintT=7;
 }
 function home(){
  Object.assign(camG,{th:.12,ph:.82,rad:clamp(118/(innerWidth/innerHeight),innerHeight<480?132:112,265),tx:innerHeight>innerWidth?7:2,tz:innerHeight<480?7:2,hOff:0});
 }
 function setTool(t){S.tool=t;ring.visible=false;hud.tool(t)}
 function keys(e){
  if(dead||e.ctrlKey||e.metaKey||e.altKey)return;const k=e.key.toLowerCase();
  if(k==='1')setTool('mirar');else if(k==='2')setTool('pala');else if(k==='3')setTool('tierra');
  else if(k==='h'){e.stopImmediatePropagation();home()}
 }
 const hud=createHud({
  tool:setTool,undo:doUndo,hint:showHint,home,
  restart(){start()},exit(){exit()},
  sound(){return snd.toggle()},
  open(){S.openGoal=S.open>.5?0:1},
 });
 function reset(){
  undo=[];stroke=dragGate=null;parts.length=0;
  Object.assign(S,{open:0,openGoal:null,omega:0,ang:0,q:0,step:0,hold:0,used:0,won:false,time:0,koi:0,koiDone:false,acc:0,day:null});
  gardens.forEach(g=>{g.life=0;g.done=false;g.depth=0;g.shown=0});
 }
 function start(){
  reset();build();A.setDay(.43);A.onWorldRebuilt();
  for(let i=gi(GATE.x-5.5);i<=gi(GATE.x+5.5);i++)gateH[idx(i,gi(GATE.z))]=14;/* despues de onWorldRebuilt, que limpia las compuertas */
  const y=axleY();mach.noria.position.set(RACE.x,y,RACE.z);
  /* canaleta: cae desde lo alto de la rueda hasta la poza de la terraza */
  const ox=OUT.x-1.2,ot=OUT.rim+1.15,top=mach.noria.userData.spout;
  mach.noria.userData.trough(ox-RACE.x,ot-y);
  lam.position.set((top.x+RACE.x+ox)/2,(y+top.y+ot)/2+.26,RACE.z);lam.scale.x=Math.hypot(ox-top.x-RACE.x,y+top.y-ot);lam.rotation.z=-Math.atan2(y+top.y-ot,ox-top.x-RACE.x);
  jet.scale.y=ot-OUT.rim+.9;jet.position.set(ox+.15,ot-jet.scale.y/2+.2,RACE.z);
  mill.position.set(MILL.x,A.terrainHeightAt(MILL.x,MILL.z)-.15,MILL.z);
  A.cutGrass(MILL.x,MILL.z,5);A.syncGrass();
  hud.canUndo(false);hud.closeWin();setTool('pala');refresh(0,N);
  Object.assign(camG,{th:-.35,ph:1.12,rad:34,tx:4,tz:-3,hOff:0});Object.assign(cam,{th:-.6,ph:1.15,rad:46,tx:4,tz:-3,ty:14});camG.ty=14;
  S.intro=2.6;
 }
 function exit(){
  dead=true;removeEventListener('keydown',keys,true);scene.remove(root);
  root.traverse(o=>{if(o.geometry)o.geometry.dispose()});
  hud.destroy();snd.stop();document.getElementById('c').style.cursor='';onExit();
 }
 return {start(){scene.add(root);addEventListener('keydown',keys,true);start();
   if(A.GFX_ON)loadMachines(THREE,mach).catch(e=>console.info('nivel: modelos de 3D Builds sin cargar, queda la version simple.',e.message))},
  sim,steps,frame,down,move,up,cancel,undo:doUndo,exit,
  dbg:{S,gardens,cells:()=>cells,digPath(pts){snap();stroke={x:pts[0][0],z:pts[0][1],h:0};let b=null,bs=1e9;disc(stroke.x,stroke.z,3.4,(k,d)=>{if(bed[k]&&d+terrain[k]*.05<bs){bs=d+terrain[k]*.05;b=k}});
    if(b!==null){stroke.x=wx(b%N);stroke.z=wx((b/N)|0);stroke.h=terrain[b]}else stroke.h=A.terrainHeightAt(stroke.x,stroke.z)-.7;
    let w=null;for(const p of pts){for(let n=0;n<4&&!w;n++)w=digTo({x:p[0],z:p[1]})}stroke=null;return {why:w,used:S.used}},
   fillAt,ROUTE1,ROUTE2,OLD,mean,bed,t0,mach}};
}
