/* Compuerta, noria y casa del molino. Primero se arma la version simple (Three.js); si cargan los GLB
   modelados en 3D Builds reemplazan las piezas `fija`, `hoja`, `volante` y `rueda`. */
const WOOD=0x7a5638,DARK=0x4b3524,PALE=0xa5794e,IRON=0x3d4245;
let mats=null;
function M(T){
 if(mats)return mats;
 const m=(color,roughness=.85,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
 mats={wood:m(WOOD),dark:m(DARK,.9),pale:m(PALE),iron:m(IRON,.5,.35),red:m(0xa8362a,.7),stone:m(0x8f8b80,.95),plaster:m(0xe9dfc9,.95),tile:m(0x3b4148,.75)};
 return mats;
}
const mk=(T,g,m,x=0,y=0,z=0,rx=0,ry=0,rz=0)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.rotation.set(rx,ry,rz);o.castShadow=o.receiveShadow=true;return o};
const box=(T,w,h,d,m,...p)=>mk(T,new T.BoxGeometry(w,h,d),m,...p);
const cyl=(T,r,l,m,...p)=>mk(T,new T.CylinderGeometry(r,r,l,14),m,...p);

export function buildGate(T){
 const m=M(T),g=new T.Group(),fija=new T.Group(),hoja=new T.Group(),volante=new T.Group();
 for(const s of [-1,1]){fija.add(box(T,.8,8.6,.9,m.dark,s*3.1,3.5,0),box(T,1.5,3.6,2.4,m.stone,s*4,.9,0))}
 fija.add(box(T,7.8,.7,1.1,m.dark,0,7.6,0),box(T,8.8,.35,1.5,m.red,0,8.1,0));
 for(let q=-2;q<=2;q++)hoja.add(box(T,1.02,4.3,.3,q&1?m.pale:m.wood,q*1.06,2,0));
 hoja.add(box(T,5.5,.4,.5,m.iron,0,.7,0),box(T,5.5,.4,.5,m.iron,0,3.4,0),cyl(T,.14,6,m.iron,0,6.6,0));
 volante.add(mk(T,new T.TorusGeometry(1.05,.13,8,28),m.red));
 for(let q=0;q<3;q++)volante.add(box(T,2,.14,.14,m.iron,0,0,0,0,0,q*Math.PI/3));
 volante.position.set(0,7.6,1);
 g.add(fija,hoja,volante);
 let shake=0;
 g.userData={fija,hoja,volante,set(open,dt){
  hoja.position.y=open*3.5;volante.rotation.z=-open*Math.PI*3;
  shake+=((g.userData.glow?1:0)-shake)*Math.min(1,dt*12);volante.scale.setScalar(1+.14*shake);
 }};
 return g;
}
export function buildNoria(T,R){
 const m=M(T),g=new T.Group(),rueda=new T.Group(),fija=new T.Group(),canal=new T.Group(),n=16;
 for(const s of [-1,1]){
  rueda.add(mk(T,new T.TorusGeometry(R-.55,.17,8,48),m.dark,s*.85,0,0,0,Math.PI/2,0),mk(T,new T.TorusGeometry(R*.52,.12,8,36),m.dark,s*.85,0,0,0,Math.PI/2,0));
  for(let q=0;q<8;q++)rueda.add(box(T,.2,(R-.4)*2,.24,m.wood,s*.85,0,0,q*Math.PI/8,0,0));
 }
 for(let q=0;q<n;q++){const a=q/n*Math.PI*2,h=new T.Group();h.rotation.x=a;
  h.add(box(T,1.9,1.05,.12,m.pale,0,R-.35,0),box(T,1.7,.1,.7,m.wood,0,R-.85,-.35));rueda.add(h)}
 rueda.add(cyl(T,.36,4.6,m.dark,0,0,0,0,0,Math.PI/2),cyl(T,.75,1.95,m.wood,0,0,0,0,0,Math.PI/2));
 for(const s of [-1,1]){
  fija.add(box(T,.6,7.6,.7,m.dark,s*1.95,-3.4,0),box(T,.5,7.4,.5,m.dark,s*1.95,-3.5,1.7,-.45),box(T,.5,7.4,.5,m.dark,s*1.95,-3.5,-1.7,.45),box(T,.85,.6,1.1,m.iron,s*1.95,.15,0));
 }
 g.add(rueda,fija,canal);
 const spout={x:1.35,y:R-1.35};
 g.userData={rueda,fija,canal,spout,set(ang){rueda.rotation.x=-ang},
  trough(ox,oy){
   canal.clear();const dx=ox-spout.x,dy=oy-spout.y,L=Math.hypot(dx,dy),t=new T.Group();
   t.position.set((spout.x+ox)/2,(spout.y+oy)/2,0);t.rotation.z=Math.atan2(dy,dx);
   t.add(box(T,L+.5,.16,1.3,m.pale,0,-.05,0),box(T,L+.5,.55,.14,m.wood,0,.2,.65),box(T,L+.5,.55,.14,m.wood,0,.2,-.65));
   for(let q=0;q<3;q++)t.add(box(T,.2,.2,1.7,m.dark,-L/2+.6+q*(L-1.2)/2,-.2,0));
   canal.add(t);
   for(const s of [-1,1])canal.add(box(T,.32,4.6,.32,m.dark,ox-1.4,oy-1.9,s*.75));
  }};
 return g;
}
export function buildMill(T){
 const m=M(T),g=new T.Group();
 g.add(box(T,7.2,.9,6.2,m.stone,0,.1,0),box(T,6.2,3.6,5.2,m.plaster,0,2.3,0));
 for(const x of [-3.1,0,3.1])for(const z of [-2.6,2.6])g.add(box(T,.32,3.8,.32,m.dark,x,2.3,z));
 for(const z of [-2.62,2.62])g.add(box(T,6.4,.26,.2,m.dark,0,1.2,z),box(T,6.4,.3,.24,m.dark,0,4.1,z));
 const paper=new T.MeshStandardMaterial({color:0xf6ead0,emissive:0xffc66e,emissiveIntensity:.35,roughness:1});
 for(const x of [-1.55,1.55])for(const z of [-2.66,2.66]){g.add(box(T,2.1,1.9,.06,paper,x,2.6,z));for(let q=-1;q<=1;q++)g.add(box(T,.07,1.9,.1,m.dark,x+q*.6,2.6,z));g.add(box(T,2.1,.07,.1,m.dark,x,2.6,z))}
 /* tejado a dos aguas con alero */
 for(const s of [-1,1]){const r=new T.Group();r.position.set(0,5.4,s*1.9);r.rotation.x=s*.58;r.add(box(T,8.4,.3,4.7,m.tile));
  for(let q=-7;q<=7;q++)r.add(cyl(T,.13,4.7,m.tile,q*.57,.2,0,Math.PI/2));g.add(r)}
 g.add(box(T,8.7,.5,.6,m.tile,0,6.75,0));
 for(const x of [-3.12,3.12]){const s=new T.Shape();s.moveTo(-2.6,0);s.lineTo(2.6,0);s.lineTo(0,1.95);const e=mk(T,new T.ShapeGeometry(s),new T.MeshStandardMaterial({color:0xe9dfc9,side:T.DoubleSide,roughness:.95}),x,4.1,0,0,Math.PI/2);g.add(e)}
 return g;
}
/* GLB de 3D Builds: un archivo por maquina, con un nodo por pieza movil */
export async function loadMachines(T,mach){
 const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
 const ld=new GLTFLoader(),base=new URL('../assets/modelos/',import.meta.url).href;
 const put=async(file,g,names)=>{
  const s=(await ld.loadAsync(base+file)).scene;
  /* el juego trabaja sin gestion de color (salvo ?color=fisico): el GLB trae el color lineal y hay que devolverlo a sRGB */
  if(!T.ColorManagement.enabled){const ya=new Set();s.traverse(o=>{if(o.isMesh&&!ya.has(o.material)){ya.add(o.material);o.material.color.convertLinearToSRGB()}})}
  for(const n of names){const src=s.getObjectByName(n);if(!src)throw new Error(file+' sin '+n);
   src.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true}});
   const dst=g.userData[n];dst.clear();dst.add(...src.children.length&&!src.isMesh?[...src.children]:[src])}
 };
 await Promise.all([put('compuerta.glb',mach.gate,['fija','hoja','volante']),put('noria.glb',mach.noria,['rueda','fija'])]);
}
