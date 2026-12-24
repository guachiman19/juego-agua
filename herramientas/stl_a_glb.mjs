/* Convierte las mallas de un diseno de 3D Builds en los GLB de las maquinas del nivel 1.
   Entrada: el archivo de mallas que escribe el comando de 3D Builds (--built mallas.json), que trae cada
   pieza con su sitio y sus normales exactas; un STL no guarda ni una cosa ni la otra.
   Uso: node herramientas/stl_a_glb.mjs mallas.json assets/modelos
   Ejes: en el diseno Z es arriba y todo va en mm; en el juego Y es arriba y 1 unidad = 500 mm. */
import fs from 'node:fs';
import path from 'node:path';

const [,,entrada,salida='assets/modelos']=process.argv;
if(!entrada){console.error('Uso: node herramientas/stl_a_glb.mjs mallas.json [carpeta]');process.exit(1)}
const D=JSON.parse(fs.readFileSync(entrada,'utf8')),U=500;

/* misma paleta que niveles/maquinas.js: [color sRGB, rugosidad, metal] */
const MATS={madera:[0x7a5638,.85,0],oscura:[0x4b3524,.9,0],clara:[0xa5794e,.85,0],hierro:[0x3d4245,.5,.35],rojo:[0xa8362a,.7,0],piedra:[0x8f8b80,.95,0]};
/* pieza del diseno -> material */
const DE={eje:'oscura',llanta:'oscura',aro_interior:'oscura',radios:'madera',paleta:'clara',cubeta:'madera',brida:'hierro',perno:'hierro',zuncho:'hierro',
 caballete:'oscura',cojinete:'hierro',estribo:'piedra',umbral:'oscura',montante:'oscura',viga:'oscura',tejadillo:'rojo',casquillo:'hierro',
 cremallera:'hierro',tabla_oscura:'madera',tabla_clara:'clara',fleje:'hierro',pinon:'hierro',aro_volante:'rojo',manija:'clara'};
/* archivo -> nodo -> [origen en mm dentro del diseno, que piezas lleva] */
const COMP=[0,5200,-2400],id=b=>b.id.replace('main.asm#','').replace(/\[.*/,'');
const GLB={
 'noria.glb':{
  rueda:[[0,0,0],b=>/^(eje|llanta_.|aro_interior_.|radios_.|brida_.|zuncho_.|paletas|cubetas|pernos_[di])$/.test(id(b))],
  fija:[[0,0,0],b=>/^(caballete|cojinete)_/.test(id(b))]},
 'compuerta.glb':{
  fija:[COMP,b=>/^(estribo_.|umbral|montante_.|viga_.*|tejadillo|casquillo|pernos_viga)$/.test(id(b))],
  hoja:[COMP,b=>/^(cremallera|tabla_\d|fleje_.*)$/.test(id(b))],
  volante:[[0,4700,1400],b=>/^(pinon|aro_volante|manijas)$/.test(id(b))]}
};

const f32=s=>{const b=Buffer.from(s,'base64');return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))};
const u32=s=>{const b=Buffer.from(s,'base64');return new Uint32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))};
const lin=c=>{c/=255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4};
const usadas=new Set();

for(const [archivo,nodos] of Object.entries(GLB)){
 const trozos=[],g={asset:{version:'2.0',generator:'juego-agua stl_a_glb'},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],accessors:[],bufferViews:[],materials:[],buffers:[]};
 let largo=0,total=0;const matIdx={},cuenta={};
 const vista=(arr,target)=>{const b=Buffer.from(arr.buffer,arr.byteOffset,arr.byteLength),pad=(4-b.length%4)%4;
  g.bufferViews.push({buffer:0,byteOffset:largo,byteLength:b.length,target,...(target===34962&&arr instanceof Int8Array?{byteStride:4}:{})});
  trozos.push(b,Buffer.alloc(pad));largo+=b.length+pad;return g.bufferViews.length-1};
 for(const [nodo,[o,lleva]] of Object.entries(nodos)){
  const por={};
  for(const b of D.bodies.filter(lleva)){
   usadas.add(b.id);
   const pieza=b.file.replace('.part',''),mat=DE[pieza];if(!mat)throw new Error('pieza sin material: '+pieza);
   const s=D.shapes[b.shape],p=f32(s.positions),n=f32(s.normals),x=u32(s.indices),m=b.matrix;
   const det=m[0]*(m[5]*m[10]-m[9]*m[6])-m[4]*(m[1]*m[10]-m[9]*m[2])+m[8]*(m[1]*m[6]-m[5]*m[2]);
   const q=por[mat]??={p:[],n:[],x:[],k:new Map()};
   const mapa=[];
   for(let i=0;i<p.length;i+=3){
    const t=(v,w)=>[0,1,2].map(r=>m[r]*v[i]+m[4+r]*v[i+1]+m[8+r]*v[i+2]+w*m[12+r]);
    const a=t(p,1),c=t(n,0),l=Math.hypot(...c)||1;
    /* (x,y,z) del diseno -> (x,z,-y) del juego */
    const P=[(a[0]-o[0])/U,(a[2]-o[2])/U,-(a[1]-o[1])/U],N=[c[0]/l,c[2]/l,-c[1]/l].map(v=>Math.round(v*127));
    const clave=P.map(v=>v.toFixed(4)).join()+'|'+N;
    let j=q.k.get(clave);if(j===undefined){j=q.p.length/3;q.k.set(clave,j);q.p.push(...P);q.n.push(...N,0)}
    mapa.push(j);
   }
   for(let i=0;i<x.length;i+=3){const [a,c,e]=[mapa[x[i]],mapa[x[i+1]],mapa[x[i+2]]];
    if(a===c||c===e||a===e)continue;q.x.push(...(det<0?[a,e,c]:[a,c,e]));cuenta[pieza]=(cuenta[pieza]||0)+1}
  }
  const primitives=Object.entries(por).map(([mat,q])=>{
   if(matIdx[mat]===undefined){const [c,r,k]=MATS[mat];matIdx[mat]=g.materials.length;
    g.materials.push({name:mat,pbrMetallicRoughness:{baseColorFactor:[lin(c>>16),lin(c>>8&255),lin(c&255),1],roughnessFactor:r,metallicFactor:k}})}
   const nv=q.p.length/3,min=[1/0,1/0,1/0],max=[-1/0,-1/0,-1/0],P=new Float32Array(q.p);
   P.forEach((v,i)=>{min[i%3]=Math.min(min[i%3],v);max[i%3]=Math.max(max[i%3],v)});
   const ix=nv<65536?new Uint16Array(q.x):new Uint32Array(q.x),A=g.accessors.length;
   g.accessors.push({bufferView:vista(P,34962),componentType:5126,count:nv,type:'VEC3',min,max},
    {bufferView:vista(new Int8Array(q.n),34962),componentType:5120,normalized:true,count:nv,type:'VEC3'},
    {bufferView:vista(ix,34963),componentType:nv<65536?5123:5125,count:ix.length,type:'SCALAR'});
   total+=ix.length/3;
   return {attributes:{POSITION:A,NORMAL:A+1},indices:A+2,material:matIdx[mat]};
  });
  g.extensionsUsed=g.extensionsRequired=['KHR_mesh_quantization'];
  g.meshes.push({name:'malla_'+nodo,primitives});g.nodes.push({name:nodo,mesh:g.meshes.length-1});g.scenes[0].nodes.push(g.nodes.length-1);
  const caja=[0,1,2].map(e=>primitives.reduce(([a,b],r)=>{const c=g.accessors[r.attributes.POSITION];return [Math.min(a,c.min[e]),Math.max(b,c.max[e])]},[1/0,-1/0]).map(v=>+v.toFixed(2)));
  console.log(archivo,nodo,JSON.stringify(caja),primitives.length+' materiales');
 }
 g.buffers.push({byteLength:largo});
 let j=Buffer.from(JSON.stringify(g));j=Buffer.concat([j,Buffer.alloc((4-j.length%4)%4,32)]);
 const cab=(n,t)=>{const b=Buffer.alloc(8);b.writeUInt32LE(n,0);b.writeUInt32LE(t,4);return b};
 const cuerpo=[cab(j.length,0x4e4f534a),j,cab(largo,0x004e4942),...trozos],h=Buffer.alloc(12);
 h.writeUInt32LE(0x46546c67,0);h.writeUInt32LE(2,4);h.writeUInt32LE(12+16+j.length+largo,8);
 fs.mkdirSync(salida,{recursive:true});const f=path.join(salida,archivo);fs.writeFileSync(f,Buffer.concat([h,...cuerpo]));
 console.log(archivo,total+' triangulos',(fs.statSync(f).size/1024).toFixed(0)+' KB',JSON.stringify(cuenta));
}
const fuera=[...new Set(D.bodies.filter(b=>!usadas.has(b.id)).map(id))];
console.log('piezas que no van al juego:',fuera.join(', ')||'ninguna');
