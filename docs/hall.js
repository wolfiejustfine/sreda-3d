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
  const jpeg=new Uint8Array(raw,offset+b.byteOffset,b.byteLength);
  const bundled=!!globalThis.sredaBundles;
  let url;
  if(bundled){
    // Use the bytes already in the HTML. Offline WebKit can also block a
    // FileReader on a new blob, even though no server would be involved.
    let binary='';
    for(let i=0;i<jpeg.length;i+=8192)binary+=String.fromCharCode(...jpeg.subarray(i,i+8192));
    url='data:image/jpeg;base64,'+btoa(binary);
  }else url=URL.createObjectURL(new Blob([jpeg],{type:'image/jpeg'}));
  let lightmap;
  try{lightmap=await new T.TextureLoader().loadAsync(url)}
  finally{if(!bundled)URL.revokeObjectURL(url)}
  lightmap.flipY=false;
  lightmap.anisotropy=2;
  const root=new T.Group(),parts={};root.name=name;
  const shader=materials.finish(lightmap,doc.extras.room!=='hall');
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

// Two seated visitors share one draw call. Profiles are in metres relative
// to the seat centre, positive Z toward the backrest. No texture files.
function audience(materials,lite){
  const pos=[],rgb=[],type=[],faces=[];
  const sides=lite?12:20;
  // [elevation, half width, depth radius, centre Z, centre X, slope]
  function loft(rings,c,kind,person,flute=0){
    const first=pos.length/3, segments=kind===6?10:sides;
    for(const [j,[y,w,r,z=0,x=0,slope=0]] of rings.entries()){
      for(let i=0;i<segments;i++){
        const a=i/segments*2*Math.PI,co=Math.cos(a),si=Math.sin(a);
        const fold=1+flute*Math.sin(5*a+11*y);
        pos.push(x+w*co*fold,y+slope*co+flute*.009*si,z+r*si*fold);
        rgb.push((c>>16)/255,(c>>8&255)/255,(c&255)/255);
        type.push(kind,person);
        if(j>0){
          const l=first+(j-1)*segments+i,r=first+(j-1)*segments+(i+1)%segments;
          faces.push(l,l+segments,r,r,l+segments,r+segments);
        }
      }
    }
  }
  for(const person of [0,1]){
    const coat=person?0x283129:0x55231d;
    const hair=person?0x291e1a:0x45231a;
    const scarf=person?0x2e241d:0x804322;
    const skin=0x9d5530;
    const ring=(rings,c,k,f=0)=>loft(rings,c,k,person,f);
    // Jacket, sloped shoulder seam, collar and neck
    ring([[.52,.194,.117],[.81,.223,.142],[.94,.229,.145],[.995,.213,.141],
      [1.035,.176,.129],[1.055,.129,.114],[1.09,.076,.085],[1.09,0,0]],coat,0,.026);
    for(const sign of [-1,1]){
      ring([[.67,.054,.084,-.067,.212*sign],[.85,.068,.084,-.009,.193*sign],
        [.942,.061,.084,.002,.181*sign],[.991,.048,.07,.00,.175*sign],
        [1.023,.024,.044,.00,.161*sign],[1.031,0,0,.00,.157*sign]],coat,0,.024);
    }
    ring([[.99,.062,.059],[1.16,.06,.062,-.026],[1.21,.04,.055,-.02]],skin,1);
    ring([[1.013,.142,.135,0,0,.012],[1.043,.133,.137,0,0,-.009],[1.064,.122,.127,0,0,.009],
      [1.074,.12,.124,0,0,.009],[1.08,.112,.12,0,0,.002],[1.105,.114,.11,0,0,-.012],
      [1.118,.104,.104,0,0,-.012],[1.111,.067,.067,0,0,-.012]],scarf,2,.02);
    // Lower jaw, ears and a shaped hairline
    ring([[1.09,.01,.023,-.106],[1.119,.061,.09,-.048],[1.17,.085,.119,-.031],
      [1.235,.084,.108,-.028],[1.292,.063,.078,-.027],[1.313,0,0]],skin,3);
    for(const sign of [-1,1]){
      ring([[1.139,.004,.005,-.023,.081*sign],[1.161,.013,.017,-.022,.085*sign],
        [1.185,.014,.019,-.02,.087*sign],[1.2,.006,.009,-.016,.087*sign]],skin,6);
      if(!person)ring([[1.126,0,0,-.021,.088*sign],[1.133,.006,.006,-.021,.088*sign],
        [1.14,0,0,-.021,.088*sign]],0xf8b866,6);
    }
    ring([[1.104,.044,.046,.026],[1.141,.076,.071,.02],[1.179,.092,.084,.016],
      [1.211,.098,.114,-.013],[1.243,.102,.127,-.025],[1.274,.097,.118,-.023,-.002,.01],
      [1.306,.074,.086,-.02,-.007,.006],[1.322,.044,.061,-.02,-.009,.003],
      [1.331,.012,.017,-.021,-.011],[1.332,0,0,-.021,-.011]],hair,4,person?.043:.014);
    if(!person){
      ring([[1.229,.016,.024,.084],[1.247,.05,.058,.094],[1.28,.071,.064,.094],
        [1.308,.061,.054,.094],[1.329,.039,.037,.089],[1.337,0,0,.087]],0x4c2518,5,.052);
      ring([[1.25,.04,.042,.068],[1.257,.058,.053,.069],[1.263,.059,.054,.069],
        [1.266,.045,.045,.064]],0xe4a246,5);
    }
  }
  const geo=new T.BufferGeometry();
  for(const [key,arr,n] of [['position',pos,3],['dye',rgb,3],['role',type,2]])
    geo.setAttribute(key,new T.Float32BufferAttribute(arr,n));
  geo.setIndex(faces);geo.computeVertexNormals();
  const turn={value:0},curtain={value:-1};
  const mat=new T.ShaderMaterial({
    uniforms:{turn,curtain,spill:materials.uniforms.spill,reply:materials.uniforms.reply,cue:materials.uniforms.cue},side:T.DoubleSide,
    vertexShader:`
      attribute vec3 dye;
      attribute vec2 role;
      uniform float turn,curtain;
      varying vec3 N,P,col,loc;
      varying float part;
      mat2 spin(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
      void main(){
        vec3 p=position,n=normal;
        float id=role.y;
        float waist=smoothstep(.70,1.09,p.y),head=smoothstep(1.05,1.15,p.y);
        float tilt=turn*(1.-id);
        float roll=mix(-.045,.011,id)-.172*tilt;
        float yaw=mix(.13,.293,id)-.77*tilt;
        float pitch=.036+tilt*.119;
        // Two independent responses. Lean in as the drapes part, follow
        // the boat, then look up at the lighthouse in the last movement.
        if(curtain>=0.){
          float t=max(0.,curtain-.37*id);
          float rise=smoothstep(.55,2.4,t)-smoothstep(3.1,5.4,t);
          float gaze=smoothstep(3.0,9.3,t)-smoothstep(10.,12.8,t);
          float sky=smoothstep(9.9,11.8,t)-smoothstep(13.2,15.,t);
          yaw+=.36*rise-.38*gaze+.31*sky;
          pitch+=-.09*rise-.10*gaze+.24*sky;
          p.z-=.09*waist*rise;
          roll+=.049*sin(t*1.2+id)*gaze;
        }
        p.y-=1.09;
        p.yz=spin(pitch*head)*p.yz;
        p.y+=1.09;
        n.yz=spin(pitch*head)*n.yz;
        mat2 swivel=spin(-yaw*(.16+.84*head));
        p.xz=swivel*p.xz;n.xz=swivel*n.xz;
        p.y-=.78;
        p.xy=spin(roll*waist)*p.xy;n.xy=spin(roll*waist)*n.xy;
        p.y+=.78;
        p.x+=.057*tilt*waist;
        p.y*=mix(.973,1.022,id);
        p.z+=.023*waist;
        P=p+vec3(mix(1.015,1.744,id),.113,mix(4.56,4.523,id));
        N=n;part=role.x;loc=position;col=dye;
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      }`,
    fragmentShader:`
      varying vec3 N,P,col,loc;
      varying float part;
      uniform float cue,curtain;uniform vec3 reply;uniform vec4 spill;
      void main(){
        vec3 n=normalize(N),v=normalize(cameraPosition-P);
        float lit=max(0.,dot(n,normalize(vec3(-.72,.87,-.57))));
        float rim=pow(clamp(1.-abs(dot(n,v)),0.,1.),2.);
        float pile=fract(sin(dot(floor(loc.xy*530.),vec2(12.99,76.12)))*4142.);
        float hair=step(3.5,part)*(1.-step(5.5,part));
        float strands=.5+.5*cos(loc.x*800.+81.*loc.y+loc.z*69.);
        float weave=mix(pile,.23*pile+.77*strands,hair);
        vec3 glow=vec3(1.,.58,.26);
        vec3 c=col*(.39+.73*lit+.074*weave);
        c+=glow*(.59*rim+.18*lit*lit+.022*hair)*(.56+.44*lit)*(.78+.36*weave);
        if(curtain>=0.) {
          float night=smoothstep(6.4,10.3,curtain);
          c=c*mix(vec3(1.,.89,.85),vec3(.46,.59,.88),night)
             +mix(vec3(.44,.16,.03),vec3(.08,.27,.39),night)*rim*lit;
        }
        if(spill.x>0.){
          float key=clamp(dot(n,normalize(vec3(.47,.91,-.92))),0.,1.);
          float shoulder=smoothstep(.83,1.05,loc.y);
          float seam=(rim*.40+key*.42+.16*key*key)*shoulder;
          vec3 back=mix(vec3(1.,.59,.23),vec3(.15,.55,1.),spill.y);
          c+=spill.x*seam*(.32*back+.15*reply*spill.z)*(.8+.34*weave);
        }
        c*=mix(.35,1.,smoothstep(.88,1.08,loc.y))*(.45+.55*cue);
        gl_FragColor=vec4(c,1.);
      }`
  });
  const mesh=new T.Mesh(geo,mat);
  mesh.name='audience';
  mesh.frustumCulled=false;mesh.renderOrder=10;
  return {mesh,turn,curtain};
}

export async function build(scene,materials,lite){
  const suffix=lite?'-lite.glb':'.glb';
  const state={hall:null,foyer:null,loading:false,error:null,requests:0,instances:0};
  const hall=await loadModel('hall'+suffix,materials);
  state.hall=hall.root.userData;
  state.instances=hall.parts.chair.count;
  hall.root.add(lights(materials.light,false));scene.add(hall.root);
  const seats=audience(materials,lite);
  hall.root.add(seats.mesh);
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
  return {state,open,select,lobby,seats,parts:hall.parts,mic:hall.parts.talk,deck:hall.parts.afisha,projection:hall.parts.cinema};
}
