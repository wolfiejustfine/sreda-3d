// Узкий декодер для наших автономных GLB 2.0. Только встроенные буферы и JPEG.
// Файлы создаются blender/export_glb.py. Другие схемы требуют расширения декодера.
import * as T from './vendor/three.js';
async function bytes(name){
  const packed=globalThis.sredaBundles?.[name];
  if(packed){
    const src=atob(packed), out=new Uint8Array(src.length);
    for(let i=0;i<out.length;i++)out[i]=src.charCodeAt(i);
    return out.buffer;
  }
  const reply=await fetch('./models/'+name,{credentials:'omit'});
  if(!reply.ok)throw Error('Не загружена модель '+name);
  return reply.arrayBuffer();
}
async function loadModel(name,materials){
  const raw=await bytes(name);
  const v=new DataView(raw),word=k=>v.getUint32(k,true);
  if(word(0)!==0x46546c67||word(4)!==2||word(8)!==raw.byteLength||word(16)!==0x4e4f534a)throw Error('Повреждён GLB');
  const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,20,word(12))));
  const offset=28+word(12);
  if(word(offset-4)!==0x004e4942||word(offset-8)+offset!==raw.byteLength)throw Error('Не найден буфер модели');
  const attr=id=>{
    const a=doc.accessors[id], view=doc.bufferViews[a.bufferView];
    const type=a.componentType===5126?Float32Array:a.componentType===5123?Uint16Array:null;
    const size={VEC2:2,VEC3:3,VEC4:4,SCALAR:1}[a.type];
    if(!size||!type||view.byteStride||type.BYTES_PER_ELEMENT*a.count*size!==view.byteLength)throw Error('Неверный формат данных модели');
    return new T.BufferAttribute(new type(raw,offset+(view.byteOffset||0),a.count*size),size,!!a.normalized);
  };
  const b=doc.bufferViews[doc.images[0].bufferView];
  const url=URL.createObjectURL(new Blob([new Uint8Array(raw,offset+b.byteOffset,b.byteLength)],{type:'image/jpeg'}));
  let lightmap;
  try{lightmap=await new T.TextureLoader().loadAsync(url)}
  finally{URL.revokeObjectURL(url)}
  lightmap.flipY=false;
  lightmap.anisotropy=2;
  const root=new T.Group(),parts={};root.name=name;
  const shader=materials.finish(lightmap);
  for(const [index,m] of doc.meshes.entries()){
    const data=m.primitives[0], a=data.attributes,g=new T.BufferGeometry();
    g.setIndex(attr(data.indices));
    for(const [k,id] of Object.entries({position:a.POSITION,normal:a.NORMAL,uv:a.TEXCOORD_0,baked:a.COLOR_0,kind:a._SURFACE})){
      g.setAttribute(k,attr(id));
    }
    const nodes=doc.nodes.filter(n=>n.mesh===index),role=m.extras.role;
    const part=nodes.length>1?new T.InstancedMesh(g,shader,nodes.length):new T.Mesh(g,shader);
    const tmp=new T.Object3D();
    for(const [i,n] of nodes.entries()){
      const dst=part.isInstancedMesh?tmp:part;
      dst.position.fromArray(n.translation);dst.quaternion.fromArray(n.rotation||[0,0,0,1]);dst.updateMatrix();
      if(part.isInstancedMesh)part.setMatrixAt(i,dst.matrix);
    }
    if(part.isInstancedMesh)part.computeBoundingSphere();
    part.name=role;part.userData.original=m.name;
    part.renderOrder=['chair','steps','sconces','talk','curtains','afisha','cinema','room','family','about','tickets','contact','artwork','lobby'].indexOf(role)+1;
    parts[role]=part;root.add(part);
  }
  const required=doc.extras.room==='hall'?['talk','afisha','cinema','chair','room','curtains']:['about','family','tickets','contact','lobby'];
  if(required.some(r=>!parts[r])||(parts.chair&&parts.chair.count!==50))throw Error('Не хватает объектов модели');
  root.userData={bytes:raw.byteLength,flavour:doc.extras.quality,atlas:[lightmap.image.width,lightmap.image.height]};
  return {root,parts};
}
function lights(mat,foyer){
  // Прозрачные области рассеяния света следуют за физическими светильниками.
  const positions=[],ids=[],uv=[],surface=[];
  function face(x,y,z,w,h,color,code,angle=0){
    const start=positions.length/3, c=Math.cos(angle),s=Math.sin(angle);
    for(const [u,v] of [[0,0],[1,0],[0,1],[1,1]]){
      positions.push(x+(u-.5)*w*c,y+(v-.5)*h,z-(u-.5)*w*s);
      uv.push(u,v);surface.push(color>>16,(color>>8)&255,color&255,code);
    }
    ids.push(start,start+1,start+2,start+1,start+3,start+2);
  }
  if(!foyer){
    for(const s of [-1,1]){
      for(let j=0;j<3;j++){
        const z=.76+j*.79;
        face(4.127*s,2.76,z+.03,1.08,1.36,0xc45f15,1,-s*.68);
        face(4.11*s,2.76,z+.04,.29,1.63,0xff8821,1,-s*.61);
      }
      for(let r=0;r<5;r++){
        const y=.113*r+.10,z=3.94+r*.89;
        face(.593*s,y,z-.015,.32,.38,0xc65616,1);
        face(.593*s,y,z-.013,.64,.65,0x522b13,1);
      }
    }
    face(0,2.91,-.19,7.56,4.87,0xffffff,0);
    face(0,2.127,.101,.48,.41,0xffe6c6,3);
    face(3.045,1.63,-.52,.855,1.52,0x4c2b1d,2);
  }else{
    for(const [x,y,z,size] of [[-1.43,3.035,11.86,1.92],[-3.52,3.13,10.84,1.57],[3.48,3.13,10.84,1.57],[3.958,2.1,11.17,1.45],[.392,2.2,13.09,.92],[2.678,2.2,13.09,.92]])face(x,y,z,size,size,0x914411,1);
  }
  const g=new T.BufferGeometry();
  for(const [key,arr,k] of [['position',positions,3],['surface',surface,4],['uv',uv,2]])g.setAttribute(key,new T.Float32BufferAttribute(arr,k));
  g.setIndex(ids);
  const light=new T.Mesh(g,mat);light.name='highlights';light.renderOrder=32;
  return light;
}
export async function build(scene,materials,lite){
  const suffix=lite?'-lite.glb':'.glb';
  const state={hall:null,foyer:null,loading:false,error:null,requests:0,instances:0};
  const hall=await loadModel('hall'+suffix,materials);
  state.hall=hall.root.userData;
  state.instances=hall.parts.chair.count;
  hall.root.add(lights(materials.light,false));scene.add(hall.root);
  const lobby=[];
  let pending,foyer;
  function open(){
    if(!pending){
      state.loading=true;state.requests++;
      pending=loadModel('foyer'+suffix,materials).then(model=>{
        foyer=model.root;state.foyer=foyer.userData;foyer.visible=false;
        for(const key of ['about','family','tickets','contact'])lobby.push(model.parts[key]);
        foyer.add(lights(materials.light,true));scene.add(foyer);
      }).catch(e=>{pending=null;state.error=String(e);throw e}).finally(()=>{state.loading=false});
    }
    return pending;
  }
  function select(isF){
    hall.root.visible=!isF;
    if(foyer)foyer.visible=isF;
  }
  return {state,open,select,lobby,parts:hall.parts,mic:hall.parts.talk,deck:hall.parts.afisha,projection:hall.parts.cinema};
}
