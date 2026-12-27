import * as T from './vendor/three.js';
import {palette,followShader} from './materials.js?v=1843';
import {build} from './hall.js?v=1843';

// Shift the optical axis into the portion of the image left free by the text.
// In order: eye Y, Z, focal length in CSS px, principal point X/Y, film,
// close-up light, yaw and X. Keep all verticals plumb.
const foyerViews={
 F4:[[-2.39,1.788,8.625],[-3.46,1.63,11.295],2.96,1.67],
 F5:[[2.162,1.907,8.673],[3.389,1.692,11.185],2.96,2.4],
 F6:[[-.568,1.88,9.371],[-1.372,1.631,12.737],2.97,2.45],
 F7:[[.559,1.875,9.89],[1.524,1.987,13.283],3.54,1.98]
};
const inFoyer=k=>k.startsWith('F');
function pose(name,w,h,panel,route='home'){
 if(name==='BADGE'){
   // An on-axis insert. Preserve room for the caption in short layouts.
   const frame=document.querySelector('.seatWindow').getBoundingClientRect();
   const high=frame.height,y=frame.top+high*.445;
   const fill=Math.min(w*.135,high*.205);
   return [2.066,.53,fill*(.53-.087)/.0272,w/2,y,0,1,0,-.01964];
 }
 if(route==='stage'){
   const rect=document.querySelector('.playWindow')?.getBoundingClientRect();
   const span=Math.min((rect?.width||w)/7.6,(rect?.height||h)/4.59);
   return [2.26,7.45,7.28*span,w/2,(rect?rect.top+rect.height/2:h/2)+.32*span,0,0,0,0];
 }
 if(route==='tour'){
   const box=document.querySelector('.walkFrame').getBoundingClientRect();
   const W=box.width,H=box.height,C=W/2,D=H/2;
   if(name==='K2'){
    const f=Math.min(H*1.13,W*1.24);
    return [1.958,.746,f,C,D+.109*f/.746,0,1,0,0];
   }
   const [[x,y,z],[tx,,tz]]=foyerViews[name],dist=Math.hypot(tx-x,tz-z);
   const target=name==='F7'?2.37:1.75;
   const f=Math.min(H/(name==='F7'?3.26:2.33),W/(name==='F7'?2.63:2.47))*dist;
   return [y,z,f,C,D+(target-y)*f/dist,0,0,Math.PI+Math.atan2(tx-x,tz-z),x];
 }
 const phone=w<=760;
 if(name==='K1'&&w>=500&&h<=540)return [2.19,9.30,Math.min(w*.675,h*1.083),w*.56,h*.28,0,0,0,0];
 if(name==='K1')return [2.19,9.30,phone?Math.min(w*.956,h*.57):Math.min(w*.675,h*1.083),w/2,phone?Math.min(h*.262,(h-352)*.48):h*.258,0,0,0,0];
 if(name==='F')return [2.16,7.99,Math.min(w*.318,h*.69),w*.50,h*(phone?.328:.368),0,0,Math.PI,0];
 const viewport=document.getElementById('space').clientHeight;
 const slot=phone&&route==='afisha'?Math.max(128,Math.min(186,viewport*.20)):phone?(viewport<=470?132:Math.max(156,Math.min(248,viewport*.256))):Math.min(h,viewport);
 const top=phone?53:(slot<=670?60:98),base=phone?slot-6:slot-(slot<=670?68:Math.min(125,slot*.15));
 const col=phone?w:route==='talk'?w-Math.min(w*.44,620)-Math.min(68,w*.04167):w-panel;
 const mid=col/2,cy=(top+base)/2,span=base-top;
 if(inFoyer(name)){
   const [[x,y,z],[tx,ty,tz],v,u]=foyerViews[name];
   if(phone&&name==='F7'){
     const d=Math.hypot(tx-x,tz-z),yaw=Math.PI+Math.atan2(tx-x,tz-z);
     const f=Math.min(span/1.74,(col-245)/1.15+.18*span)*d;
     return [y,z,Math.max(24,f),mid,cy+(2.01-y)*Math.max(24,f)/d,0,0,yaw,x];
   }
   if(phone&&name==='F5'&&(route==='family'||route==='card')){
     // Bring the front edge of the table into reach without occluding navigation.
     const tx=3.43,tz=10.772,ty=1.635,d=Math.hypot(tx-x,tz-z);
     const f=Math.min(span/1.20,(col-117)/1.92)*d;
     return [y,z,f,mid,cy+(ty-y)*f/d,0,0,Math.PI+Math.atan2(tx-x,tz-z),x];
   }
   const dist=Math.hypot(tx-x,tz-z), yaw=Math.PI+Math.atan2(tx-x,tz-z);
   const f=Math.min(span/v*(phone?1.06:1),col*(phone?.66:.87)/u)*dist;
   return [y,z,f,mid,cy+(ty-y)*f/dist,0,0,yaw,x];
 }
 if(name==='K2'){
   const f=Math.min(span*1.96,col*1.38,h*1.03),eye=phone?2.001:1.958,z=phone?.726:.746;
   return [eye,z,f,mid,cy+(2.067-eye)*f/z,0,1,0,0];
 }
 if(name==='ST'){
   const f=Math.min(col*.714,span*1.89);
   return [1.645,6.04,f,mid,cy,0,0,0,0];
 }
 const eye=phone?1.427:1.442;
 const f=Math.min(col*(phone?.81:1.055),span*1.85,h*.985);
 return [eye,6.04,f,mid,cy+(2.55-eye)*f/7.73,1,0,0,0];
}
export async function makeView(canvas,gl,{getTint,onPose,detailClick,change,failed,ready,onIntro,settled,hover}){
  let lost=false,error=null;
  const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:false,antialias:false});
  renderer.debug.onShaderError=(gl,p,vs,fs)=>{
    error=new Error(gl.getProgramInfoLog(p)+' '+gl.getShaderInfoLog(vs)+' '+gl.getShaderInfoLog(fs));
    console.error(error.message);
  };
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(45,1,.04,35);
  scene.background=new T.Color(0x18120e);
  const debug=gl.getExtension('WEBGL_debug_renderer_info');
  const stats={version:T.REVISION,renderer:debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),
    mode:'WebGL2',runs:[],lastHit:null,loaded:0};
  const software=/swiftshader|llvmpipe|softpipe|software/i.test(stats.renderer);
  // The model is selected once. During a flight only the pixel budget changes.
  const touch=matchMedia('(pointer:coarse)').matches;
  const small=innerWidth<=760||touch&&Math.min(innerHeight,innerWidth)<=540;
  const save=!!navigator.connection?.saveData;
  const limited=software||save||gl.getParameter(gl.MAX_TEXTURE_SIZE)<4096||
    (navigator.deviceMemory||8)<=4||(navigator.hardwareConcurrency||8)<=4;
  const preset=new URLSearchParams(location.search).get('quality');
  const profile=['full','balanced','economy'].includes(preset)?preset:
    limited?'economy':small||touch?'balanced':'full';
  const lite=profile!=='full';
  const budget={
    full:    {pixels:3400000,dpr:1.65,flight:1650000,air:24},
    balanced:{pixels:1080000,dpr:1.48,flight:415000,air:12},
    economy: {pixels:810000,dpr:1.24,flight:208000,air:5}
  }[profile];
  Object.assign(stats,{profile,software,particles:budget.air,auto:profile!==preset,lite});
  const materials=palette(), assets=await build(scene,materials,lite);
  const {mic,deck,projection,lobby}=assets;
  // R0…R49 are instanced chairs, in the same order in both GLBs.
  // Read the seat axis from the model. The backrest lies behind the eyes.
  const inside = k => /^R\d+$/.test(k);
  const listener=new T.Vector3(), chairMatrix=new T.Matrix4();
  let seatTime=5.8;
  // Find one visible seam. Reuse it until the projection changes.
  let echoKey='',echoIndex=-1;
  function foreground(){
    const key=[aim,width,height].join('/');
    if(key===echoKey)return echoIndex;
    echoKey=key;echoIndex=-1;
    let score=Infinity;
    const bottom=height<=540&&width>height?-.63:-.50;
    for(let i=0;i<50;i++){
      if(i===11||i===13)continue;
      assets.parts.chair.getMatrixAt(i,chairMatrix);
      listener.set(0,.928,.035).applyMatrix4(chairMatrix);
      const dz=camera.position.z-listener.z;
      if(dz<.54||dz>3.1)continue;
      listener.project(camera);
      if(Math.abs(listener.x)>.88||listener.y<bottom||listener.y>.08||listener.z>1)continue;
      const weight=Math.abs(listener.x)*.91+Math.abs(listener.y+.38)*1.25+dz*.17;
      if(weight<score){score=weight;echoIndex=i}
    }
    return echoIndex;
  }
  function seated(k){
    assets.parts.chair.getMatrixAt(Number(k.slice(1)),chairMatrix);
    const {x,y,z}=listener.set(0,1.307,-.27).applyMatrix4(chairMatrix);
    const box=document.querySelector('.seatWindow')?.getBoundingClientRect();
    const high=box?.height||height*.65,top=box?.top||0;
    const d=Math.hypot(x,z+.30), yaw=Math.atan2(x,z+.30);
    const f=Math.min(width*.875,high*1.275, d*width/4.15);
    return [y,z,f,width*.5,top+high*.485+(1.92-y)*f/d,0,0,yaw,x];
  }
  // Only allocate the table stationery on the first visit. Reuse its textures.
  const cards=[];
  let layoutKey='',currentRows=[];
  function tableSetup(rows){
    const signature=JSON.stringify(rows);
    if(signature===layoutKey)return false;
    layoutKey=signature;currentRows=rows;
    while(cards.length<rows.length){
      const paper=document.createElement('canvas');
      const ratio=lite?.5:1;
      paper.width=512*ratio;paper.height=320*ratio;
      paper.getContext('2d').scale(ratio,ratio);
      const map=new T.CanvasTexture(paper);
      map.colorSpace=T.SRGBColorSpace;
      const card=new T.Mesh(new T.PlaneGeometry(.438,.274),new T.MeshBasicMaterial({map}));
      card.rotation.set(-.25,Math.PI+.10,0,'YXZ');
      cards.push(card);scene.add(card);
    }
    for(const [i,card] of cards.entries()){
      const q=rows[i];card.visible=!!q;
      if(!q)continue;
      card.name=q.id;
      card.position.set(3.43+((rows.length-1)/2-i)*.504,1.437,10.772);
      const map=card.material.map,ctx=map.image.getContext('2d');
      ctx.fillStyle=q.selected?'#8f3727':'#f4dfb7';ctx.fillRect(0,0,512,320);
      ctx.strokeStyle=q.selected?'#e7b876':'#af8554';ctx.lineWidth=7;
      ctx.strokeRect(13,13,486,294);
      ctx.fillStyle=q.selected?'#fff3d4':'#40261c';ctx.textAlign='center';
      ctx.font='bold 80px Arial, sans-serif';ctx.fillText(q.label,256,115,447);
      ctx.font='bold 115px Arial, sans-serif';ctx.fillText(q.locked?'—':q.time,256,254,416);
      map.needsUpdate=true;
    }
    return true;
  }
  // A single key and a single interpolation timeline, shared with the camera.
  const moods={neutral:[0,0,0],cinema:[1,0,0],talk:[0,1,0],family:[0,0,1]};
  let lighting='neutral';
  const power=materials.uniforms.mood.value;
  // The chosen plate and a single GPU sampler belong to this session view.
  let plate=null, texture=null, bound='', epoch=0;
  assets.state.plate='idle';
  function resetSampler(){
    materials.uniforms.forest.value=materials.uniforms.grain.value;
    if(texture)texture.dispose();
    texture=null;bound='';
    materials.uniforms.screenKind.value=0;
  }
  function screenFallback(id){
    if(id!==epoch||pending!=='K3')return;
    bound=plate.key;assets.state.plate='fallback';
    materials.uniforms.screenKind.value=-1;
    materials.uniforms.tint.value.set(206,154,90);
    waitFor(null);
    if(active&&!lost&&!running&&aim==='K3'){draw(destination());settled()}
  }
  function startPlate(id){
    resetSampler();
    const chosen=plate;
    assets.state.plate='loading';
    materials.uniforms.tint.value.fromArray(chosen.tone);
    new T.TextureLoader().loadAsync(chosen.src).then(tex=>{
      if(id!==epoch||pending!=='K3'){tex.dispose();return}
      texture=tex;bound=chosen.key;
      materials.uniforms.forest.value=tex;
      materials.uniforms.screenKind.value=bound==='winter'?1:2;
      assets.state.plate='ready';
      waitFor(null);
      if(active&&!lost&&!running&&aim==='K3'){draw(destination());settled()}
    },()=>screenFallback(id)).catch(fail);
  }
  let pending=null,watchdog;
  function waitFor(key){
    epoch++;
    pending=key;clearTimeout(watchdog);
    if(!key){delete canvas.dataset.wait;return}
    const id=epoch;
    canvas.dataset.wait=inFoyer(key)?'foyer':'screen';
    watchdog=setTimeout(()=>{
      if(active&&!lost&&aim===key&&id===epoch){
        if(key==='K3')screenFallback(id);
        else fail(Error('Истекло время ожидания модели'));
      }
    },12000);
  }
  function need(key){
    return inFoyer(key)&&!lobby.length||key==='K3'&&bound!==plate.key;
  }
  function ensure(key){
    if(pending===key)return;
    waitFor(key);
    const id=epoch;
    if(key==='K3'){startPlate(id);return}
    assets.open().then(()=>{
      if(id!==epoch)return;
      waitFor(null);
      if(active&&!lost&&!running&&aim===key){draw(destination());settled()}
    }).catch(()=>{
      if(id!==epoch)return;
      waitFor(null);
      if(active&&!lost&&aim===key)fail(Error('Не загружено фойе'));
    });
  }
  const pickables=[mic,deck,projection],rc=new T.Raycaster();
  let active=false, running=false, raf=0, aim='K1', current, width,height,panel, frames=0,flight,quality=0;
  let sync=null,opening=null,refineTimer=null;
  const introLength=2800;
  let reduce=false, selectedRoute='home',valid=false;
  function flightRatio(intro=false){
    const limit=software?(intro?165000:66000):budget.flight;
    return Math.min(quality,Math.sqrt(limit/(width*height)));
  }
  function scale(ratio){
    if(renderer.getPixelRatio()!==ratio){lastSurface='';renderer.setPixelRatio(ratio)}
  }
  // На медленных GPU не накапливаем очередь устаревших положений камеры.
  function release(){
    if(sync&&!lost)gl.deleteSync(sync);
    sync=null;
  }
  const targets={afisha:[-1.32,.427,.8],cinema:[-1.38,3.148,-1.69],talk:[0,2.067,0],
    about:[-3.49,1.923,11.12],family:[3.29,1.82,10.94],tickets:[-1.38,1.239,12.41],contact:[1.52,1.82,13.20]};
  function project(v){
    const p=new T.Vector3(...v).project(camera);
    return {x:(1+p.x)*width/2,y:(1-p.y)*height/2};
  }
  function probe(){
    return Object.fromEntries(Object.entries(targets).map(([k,v])=>[k,project(v)]));
  }
  const obs=()=>({...stats,stage:performanceState,lamp:lampInfo,frames,aim,lighting,levels:power.toArray(),running:running||!!pending,models:assets.state,plate:aim==='K3'?bound:'',topic:materials.uniforms.topic.value,active,lost,valid,width,height,quality,refining:refineTimer!==null,actualRatio:renderer.getPixelRatio(),cue:materials.uniforms.cue.value,
    cards:cards.filter(o=>o.visible).map(o=>({id:o.name,...project(o.position.toArray())})),
    shelves:aim==='F4'?[0,1,2,3,4].map(i=>project([-3.51,2.434-i*.403,11.115])):[],
    position:camera.position.toArray(), focal:current?.[2], projection:current?.[5],pose:current,goal:width?destination():null,pending,objects:probe(),
    render:{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles},
    audience:assets.seats.mesh.visible?2:0,turn:assets.seats.turn.value,geometry:renderer.info.memory.geometries, textures:renderer.info.memory.textures});
  let measuredDpr;
  function measure(){
    measuredDpr=devicePixelRatio;
    width=Math.max(1,canvas.clientWidth);height=Math.max(1,canvas.clientHeight);
    panel=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--panel-px'))||590;
    panel=Math.min(panel,width*.50);
    const dpr=Math.min(devicePixelRatio||1,budget.dpr,width<=760?1.65:1.35,
      Math.sqrt(budget.pixels/(width*height)));
    if(quality!==dpr)renderer.setPixelRatio(quality=dpr);
    lastSurface='';renderer.setSize(width,height,false);
  }
  let lastSurface='';
  let rig=null,performanceState=null,playhead=0;
  let locked=null,inMotion=false;
  let focus=null,lamp=null,lampInfo=null;
  function lightBounds(){
    if(!current||!active||lost||running||opening||!['home','stage'].includes(selectedRoute))return null;
    const play=selectedRoute==='stage';
    const [eye,z,f,cx,cy,,,,x]=current;
    const k=f/(z-(play?.78:-.17));
    const w=(play?6.86:8.02)*k,h=(play?3.30:3.72)*k;
    return {left:cx-x*k-w/2,top:cy+(.0+eye-.74)*k-h,w,h};
  }
  function directLight(data,dragging,clockRunning=false){
    focus=data;
    if(!data)materials.uniforms.focusLamp.value.w=0;
    if(!active||lost||running||opening||!['home','stage'].includes(selectedRoute))return;
    if(selectedRoute==='stage'){
      if(!clockRunning)perform(playhead,dragging);
      return;
    }
    try{
      if(dragging&&sync&&gl.clientWaitSync(sync,0,0)===gl.TIMEOUT_EXPIRED)return;
      release();
      const budgetNow=software?188000:Math.max(budget.flight,480000);
      scale(dragging?Math.min(quality,Math.sqrt(budgetNow/(width*height))):quality);
      draw(destination());
      if(dragging){sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush()}
    }catch(e){fail(e)}
  }
  const highlights=scene.getObjectByName('highlights');
  function fromSeat(t,playing){
    if(selectedRoute!=='seats'||!active||lost)return;
    seatTime=t;inMotion=playing;
    if(running)return;
    try{
      if(playing&&sync&&gl.clientWaitSync(sync,0,0)===gl.TIMEOUT_EXPIRED)return;
      cancelDetail();release();
      scale(playing?Math.min(quality,Math.sqrt((software?167000:Math.max(budget.flight,480000))/(width*height))):quality);
      draw(destination());
      if(playing){sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush()}
    }catch(e){fail(e)}
  }
  function perform(seconds,moving){
    if(selectedRoute!=='stage'||!active||lost)return;
    try{
      if(moving&&sync&&gl.clientWaitSync(sync,0,0)===gl.TIMEOUT_EXPIRED)return;
      release();playhead=seconds;inMotion=moving;
      const limit=software?165000:Math.max(budget.flight,480000);
      scale(moving?Math.min(quality,Math.sqrt(limit/(width*height))):quality);
      draw(destination());
      if(moving){sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush()}
    }catch(e){fail(e)}
  }
  function draw(state,light=1,curtainIntro=1){
    materials.uniforms.cue.value=light;
    if(!active||lost)return;
    if(inFoyer(aim)&&!lobby.length){
      if(valid&&current&&current[7]===0&&lastSurface===width+':'+height)return;
      state=pose('K1',width,height,panel);
    }
    materials.uniforms.travel.value=lite&&renderer.getPixelRatio()<quality?1:0;
    current=state;onPose(state);
    const [eye,z,f,cx,cy,film,close,yaw,x]=state;
    camera.position.set(x,eye,z);camera.rotation.y=yaw;
    camera.fov=360/Math.PI*Math.atan(height/(2*f));
    camera.setViewOffset(width,height,width/2-cx,height/2-cy,width,height);
    camera.updateMatrixWorld(true);
    assets.select(Math.abs(yaw)>1.65);
    // Only the establishing view contains seats. Let the conversation
    // finish as the stage light comes up, with no idle animation loop.
    const seatedView=selectedRoute==='seats';
    assets.seats.mesh.visible=(z>8.3&&yaw===0&&aim==='K1')||(seatedView&&z>4.65);
    assets.seats.curtain.value=seatedView?seatTime:-1;
    const gaze=Math.max(0,Math.min(1,(light-.11)/.83));
    assets.seats.turn.value=1-gaze*gaze*(3-2*gaze);
    cards.forEach((card,i)=>{card.visible=!!currentRows[i]&&yaw!==0&&aim==='F5'});
    const playing=selectedRoute==='stage'||(seatedView&&aim!=='BADGE'&&seatTime>=0);
    const useLamp=focus&&(playing||selectedRoute==='home')&&curtainIntro===1&&!running;
    if(useLamp&&!lamp)lamp=followspot(scene,lite,materials,canvas);
    lampInfo=lamp?.(useLamp?focus:null,playing,state,renderer.getPixelRatio())||null;
    if((playing||curtainIntro<1)&&!rig)rig=paperTheatre(scene,lite,materials);
    const when=seatedView?seatTime:playhead;
    // The operator can move the lamp during the answer without changing
    // the colour mid-sweep. Scrubbing back or choosing Auto releases the cue.
    const choice=getTint();
    if(!playing||when<12.68||choice<0||!inMotion)locked=null;
    if(playing&&when>=12.68&&inMotion&&choice>=0&&locked===null)locked=choice;
    performanceState=rig?.(playing,when,curtainIntro,lampInfo,seatedView,locked??choice,reduce)||null;
    if(playing){
      const onChair=seatedView&&inside(aim)&&!running?foreground():-1;
      materials.uniforms.spill.value.w=onChair;
      performanceState.reflectionSeat=onChair;
    }
    mic.visible=!playing;
    if(highlights)highlights.visible=!playing;
    mic.position.x=film*3.98;mic.position.z=-film*1.24;
    materials.uniforms.show.value=bound?film:0;
    materials.uniforms.closeUp.value=close;
    const crop=selectedRoute==='card'||selectedRoute==='family'||['afisha','cinema','lectures','times','about','contact'].includes(selectedRoute);
    if(crop&&width<=760&&height>270)renderer.setScissor(0,height-270,width,270);
    else if(crop)renderer.setScissor(0,0,width-panel,height);
    renderer.setScissorTest(crop);
    renderer.render(scene,camera);
    renderer.setScissorTest(false);
    if(error)throw error;
    if(!valid){
      if(!renderer.info.render.triangles||gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('Первый кадр не готов');
      valid=true;
    }
    lastSurface=width+':'+height;
    frames++;
  }
  const ease=t=>t*t*t*(10+t*(-15+6*t));
  // Position, focal length and the optical shift are separate controls.
  // Stick to the original end poses, including the limits on a narrow phone.
  function dolly(a,b,t){
    const u=ease(t),v=ease(Math.min(1,t*1.08));
    const q=b.map((value,i)=>a[i]+(value-a[i])*u);
    const bell=16*t*t*(1-t)*(1-t);
    const lobbyShot=Math.abs(a[7])>1.65;
    const dx=b[8]-a[8],dz=b[1]-a[1],metres=Math.hypot(dx,dz);
    const bend=Math.min(1,metres/2.5)*bell;
    // In the foyer, step back from furniture while following the line of
    // the displays. In the auditorium the camera stays within the aisle.
    if(inside(aim)&&inside(flight?.from)){
      // Short changes lead with the gaze. Avoid the old standing-height arc.
      const lead=ease(Math.min(1,t*1.12));
      q[7]=a[7]+(b[7]-a[7])*lead;
      q[0]+=bell*Math.min(.10,.024+Math.abs(dz)*.075);
      q[2]=Math.exp(Math.log(a[2])*(1-u)+Math.log(b[2])*u);
      return q;
    }
    if(lobbyShot){
      q[1]-=bend*Math.min(.36,Math.abs(dx)*.086+.054);
      q[8]+=bend*dz*.035;
    }else{
      q[8]+=.124*bend;
    }
    q[0]+=bend*(lobbyShot?.062:.052);
    // Stand before crossing a row. Do not glide through the two visitors.
    if(!lobbyShot&&(inside(aim)||flight?.from.startsWith('R'))){
      q[0]+=bell*Math.min(.70,metres*.31);
      q[8]-=.124*bend;
    }
    q[2]=Math.exp(Math.log(a[2])*(1-u)+Math.log(b[2])*u)*(1-.038*bend);
    q[3]=a[3]+(b[3]-a[3])*v;
    q[4]=a[4]+(b[4]-a[4])*v;
    if(lobbyShot)q[7]+=.029*bend*Math.sign(dx);
    return q;
  }
  // Fade through the room's dark background at a doorway. Only the WebGL
  // canvas fades, leaving all text, focus and controls immediately available.
  function dim(alpha){
    if(alpha<1){
      canvas.style.transition='none';
      canvas.style.opacity=String(alpha);
    }else{
      canvas.style.removeProperty('opacity');
      canvas.style.removeProperty('transition');
    }
  }
  function entrance(t){
    const end=pose('K1',width,height,panel);
    const offset=1-ease(t),arc=16*t*t*(1-t)*(1-t);
    end[1]+=offset*(width<=760?1.13:1.55);
    end[0]+=offset*.17-.047*arc;
    end[8]+=offset*(width<=760?-.136:-.219)+.037*arc;
    end[2]*=1-.042*offset;
    end[4]-=offset*(width<=760?10:17);
    const u=Math.min(1,Math.max(0,(t-.0625)/.76));
    const light=u*u*(3-2*u);
    draw(end,light,t);
  }
  function finishIntro(snap=true){
    if(!opening)return;
    cancelAnimationFrame(raf);release();opening=null;
    if(snap&&active&&!lost){scale(quality);entrance(1)}
  }
  function startIntro(){
    if(!active||lost||selectedRoute!=='home'||reduce)return false;
    stop();waitFor(null);
    aim='K1';
    scale(flightRatio(true));
    const op=opening={begin:null,n:0};
    entrance(0);
    function frame(stamp){
      if(opening!==op||!active||lost)return;
      try{
        if(op.begin===null)op.begin=stamp;
        const t=Math.min(1,(stamp-op.begin)/introLength);
        if(t===1){finishIntro();onIntro(t,++op.n);return}
        if(!sync||gl.clientWaitSync(sync,0,0)!==gl.TIMEOUT_EXPIRED){
          release();entrance(t);
          sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();
          onIntro(t,++op.n);
        }
        raf=requestAnimationFrame(frame);
      }catch(e){fail(e)}
    }
    raf=requestAnimationFrame(frame);return true;
  }
  // During a burst of navigation on a software renderer, avoid a full-size
  // redraw of a stop that has already been abandoned. The final pose is exact
  // on the last flight frame. Restore native detail once input has settled.
  function cancelDetail(){
    clearTimeout(refineTimer);refineTimer=null;
  }
  function refine(record){
    if(renderer.getPixelRatio()===quality)return;
    cancelDetail();
    refineTimer=setTimeout(()=>{
      refineTimer=null;
      if(!active||lost||running||flight!==record||opening||aim!==record.to)return;
      try{
        scale(quality);
        draw(destination());
      }catch(e){fail(e)}
    },software?130:70);
  }
  function stop(rescale=true){
    dim(1);
    cancelDetail();
    finishIntro(false);
    release();
    if(rescale&&!lost&&quality)scale(quality);
    cancelAnimationFrame(raf);
    if(running)flight.interrupted=true;
    running=false;
  }
  function fail(e){
    stop();waitFor(null);valid=false;active=false;
    failed(e.message);
  }
  function finishMove(){
    if(!active||lost||!running)return;
    stop();power.fromArray(moods[lighting]);draw(destination());settled();
  }
  function destination(){
    if(inside(aim))return seated(aim);
    const a=pose(aim,width,height,panel,selectedRoute);
    if(selectedRoute==='stage'){
      // Track the paper boat, keeping the back of the stage in the frame.
      const t=playhead/15,bell=Math.sin(t*Math.PI);
      a[8]=-.19*Math.sin(t*2*Math.PI)*bell;
      a[3]+=a[8]*a[2]/8.48;
      a[1]-=.158*bell;
    }
    return a;
  }
  function move(next,quiet=false,instant=false,route='home',rows=currentRows,mood=lighting,art=plate,firstFrame){
    const refresh=plate?.key!==art?.key;
    const topic=art?.topic||0;
    const changed=tableSetup(next==='F5'?rows:[])||refresh||materials.uniforms.topic.value!==topic;
    if(refresh&&pending==='K3')waitFor(null);
    if(aim!=='K3'&&next==='K3'&&assets.state.plate==='fallback')bound='';
    plate=art;
    materials.uniforms.topic.value=topic;
    const different=mood!==lighting;
    lighting=mood;
    const origin=power.clone(),target=new T.Vector3(...moods[mood]);
    const prev=selectedRoute,last=aim;
    materials.uniforms.chairGlow.value=-1;
    if(prev!==route&&route==='seats'){seatTime=firstFrame??5.8;if(next==='BADGE')instant=true}
    if(prev==='seats'&&route!=='seats')instant=true;
    if(prev!==route){locked=null;inMotion=false;focus=null;lampInfo=null;materials.uniforms.focusLamp.value.w=0}
    if(prev==='stage'||route==='stage')instant=true;
    if(prev!=='stage'&&route==='stage')playhead=firstFrame??0;
    selectedRoute=route;reduce=quiet;
    if(opening){finishIntro(false);instant=true}
    aim=next;
    if(!active||lost)return;
    // Compact home and the inspection route may have different canvas heights.
    if(width!==canvas.clientWidth||height!==canvas.clientHeight){
      stop(false);measure();instant=true;
    }
    if(pending&&pending!==aim)waitFor(null);
    if(need(aim))ensure(aim);
    const dest=destination();
    if(!changed&&!different&&last===aim&&prev===route&&!instant&&(!quiet||!running)&&current&&materials.uniforms.cue.value===1)return;
    const wasMoving=running;
    stop(false);
    canvas.style.cursor='';hover(null);
    const cross=!!current&&(Math.abs(current[7])>1.65)!==inFoyer(aim);
    // A cut at the threshold keeps the spectator out of the wall and avoids a 180° spin.
    const cut=last===aim&&!wasMoving&&!cross;
    if(!current||instant||quiet||cut&&!different||need(aim)&&inFoyer(aim)||document.hidden){
      power.copy(target);
      scale(quality);
      draw(dest);settled();return;
    }
    const start=cut?dest.slice():current.slice(),fromLight=materials.uniforms.cue.value;
    const travel=Math.hypot(start[8]-dest[8],start[1]-dest[1],start[0]-dest[0]);
    const insert=prev==='seats'&&route==='seats'&&(aim==='BADGE'||last==='BADGE'||start[6]>.5);
    const jump=prev==='seats'&&route==='seats'&&inside(aim)&&inside(last)&&
      (travel>2.65||Math.abs(start[7]-dest[7])>.52||
       (Math.max(start[1],dest[1])>4.5&&Math.min(start[1],dest[1])<4.7&&Math.max(start[8],dest[8])>.53));
    const pushIn=insert&&aim==='BADGE';
    const dip=insert||jump;
    const duration=dip?(pushIn?740:240):cross?(wasMoving?240:330):cut?405:Math.round(Math.min(wasMoving?390:625,375+travel*39));
    const record=flight={kind:insert?'insert':jump?'seat-cut':cross?'threshold':cut?'light':'dolly',from:last,to:aim,dt:[],duration,interrupted:false,start,end:dest};
    if(stats.runs.length>=50)stats.runs.shift();stats.runs.push(record);
    let begun;
    running=true;
    function animate(now){
      if(flight!==record||!running||!active||lost)return;
      try{
        if(begun===undefined){
          begun=now;
          // Changing the backing buffer clears the canvas. Do it in the frame that draws it.
          if(!cross&&!dip)scale(flightRatio());
        }
        if(sync&&now-begun<duration&&gl.clientWaitSync(sync,0,0)===gl.TIMEOUT_EXPIRED){
          raf=requestAnimationFrame(animate);return;
        }
        release();
        if(record.prev===now){raf=requestAnimationFrame(animate);return}
        if(record.prev!==undefined)record.dt.push(now-record.prev);
        record.prev=now;
        const t=record.progress=Math.min((now-begun)/duration,1),k=ease(t);
        if(dip){
          // Change the point of view under a brief dip. Only the canvas fades.
          const ms=t*duration,mid=102;
          dim(ms<mid?1-ease(ms/mid):ease(Math.min(1,(ms-mid)/138)));
          if(ms>=mid&&(!record.swapped||pushIn||t===1)){
            const face=dest.slice();power.copy(target);
            if(pushIn){
              const away=1-ease((ms-mid)/(duration-mid));
              face[1]+=.088*away;
              face[8]-=.003*away;
            }
            scale(t===1||!pushIn?quality:flightRatio());
            draw(face);record.swapped=true;
          }
        }else if(cross){
          dim(t<.42?1-ease(t/.42):ease((t-.42)/.58));
          if(t>=.42&&!record.swapped){
            power.copy(target);scale(quality);draw(dest);record.swapped=true;
          }
        }else{
          if(t===1&&!lite&&!software)scale(quality);
          power.lerpVectors(origin,target,k);
          draw(t===1?dest:dolly(start,dest,t),fromLight+(1-fromLight)*k);
        }
        if(t<1){
          if(!cross&&(!dip||pushIn&&record.swapped)){sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush()}
          raf=requestAnimationFrame(animate);
        }else{running=false;dim(1);delete record.prev;refine(record);settled()}
      }catch(e){fail(e)}
    }
    raf=requestAnimationFrame(animate);
  }
  function resize(){
    if(!active||lost)return;
    stop(false);measure();move(aim,reduce,true,selectedRoute);
  }
  // The models lean in the vertex shader. Test the narrow occupied area
  // at seat depth before picking the stage, which is several metres behind.
  function inSeat(){
    if(!assets.seats.mesh.visible)return false;
    const {origin:o,direction:d}=rc.ray;
    if(d.z>=0)return false;
    const tilt=assets.seats.turn.value;
    for(let i=0;i<2;i++){
      const depth=((i?4.523:4.56)-o.z)/d.z;
      const x=o.x+d.x*depth-(i?1.744:1.015);
      const y=(o.y+d.y*depth-.113)/(i?1.022:.973);
      const lean=i?-.005:.025+tilt*.129;
      if(((x-lean)/.124)**2+((y-1.222)/.141)**2<1)return true;
      if(y>.72&&((x-lean*.61)/.257)**2+((y-.866)/.244)**2<1)return true;
    }
    return false;
  }
  function ray(x,y){
    if(!active||lost||running||pending||(!['home','explore','foyer','about','family'].includes(selectedRoute)&&!(selectedRoute==='card'&&aim==='F5')))return;
    rc.setFromCamera(new T.Vector2(x/width*2-1,1-y/height*2),camera);
    if(inSeat())return null;
    // Raycast the actual upholstered geometry only in the seating area.
    if(aim==='K1'&&y>project([0,.98,3.8]).y-8){
      const chair=rc.intersectObject(assets.parts.chair,false)[0];
      if(chair){
        const id=chair.instanceId;
        if(id===11||id===13)return null;
        return {kind:'seat',id};
      }
    }
    if(aim==='F5'){
      const hit=rc.intersectObjects(cards.filter(card=>card.visible),false)[0];
      return hit?{kind:'paper',id:hit.object.name}:null;
    }
    if(selectedRoute==='about'){
      const hit=rc.intersectObjects(lobby,false)[0];
      if(hit?.object.name!=='about')return;
      // The bookcase in both GLBs has a 403 mm shelf pitch, top row first.
      const {x:wx,y:wy,z:wz}=hit.point, index=Math.round((2.434-wy)/.403);
      if(Math.abs(wx+3.51)<.64&&wz<11.38&&index>=0&&index<5)return {kind:'shelf',index};
      return;
    }
    const hall=aim==='K1';
    const hit=rc.intersectObjects(hall?pickables:lobby,false)[0];
    if(hall){
      if(hit?.object===projection&&(hit.point.y<.89||hit.point.y>4.22))return;
      // Расширение луча для тонкой решётки до 44 CSS px, не на всю высоту стойки.
      const centre=project(targets.talk);
      if(Math.hypot(x-centre.x,y-centre.y)<=22&&hit?.object!==mic){
        return {key:'talk',kind:'head-pad'};
      }
    }
    return hit?{key:hit.object.name,kind:'mesh',distance:hit.distance}:null;
  }
  function warmChair(id=-1){
    const glow=materials.uniforms.chairGlow;
    if(glow.value===id)return;
    glow.value=id;
    if(!running&&!opening&&active&&!lost&&current){
      try{draw(current)}catch(err){fail(err)}
    }
  }
  function pointer(e){
    const r=canvas.getBoundingClientRect();
    const result=ray(e.clientX-r.left,e.clientY-r.top);
    if(e.type==='pointermove'){
      canvas.style.cursor=result?'pointer':'default';
      warmChair(result?.kind==='seat'&&e.pointerType!=='touch'&&document.body.dataset.desk!=='on'?result.id:-1);
      if(e.pointerType!=='touch'&&!opening&&result?.kind==='seat')hover('seats',{x:e.clientX-r.left,y:e.clientY-r.top,id:result.id});
      else if(e.pointerType!=='touch'&&!opening&&result?.key)hover(result?.key,result&&project(targets[result.key]));
      else if(!result)hover(null);
      return;
    }
    if(result){
      stats.lastHit={...result,x:e.clientX-r.left,y:e.clientY-r.top,pointer:e.pointerType};
      if(result.key)change(result.key,canvas);else detailClick(result);
    }
  }
  canvas.addEventListener('pointermove',pointer);
  canvas.addEventListener('pointerleave',()=>{warmChair();hover(null)});
  canvas.addEventListener('click',pointer);
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();lost=true;fail(Error('Контекст WebGL потерян'));
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    lost=false;ready('restored');
  });
  let resizeFrame=0;
  window.addEventListener('resize',()=>{
    if(!active||lost||resizeFrame)return;
    resizeFrame=requestAnimationFrame(()=>{
      resizeFrame=0;
      if(canvas.clientWidth===width&&canvas.clientHeight===height&&devicePixelRatio===measuredDpr)return;
      try{resize()}catch(e){fail(e)}
    });
  });
  function enable(on,intro=false){
    power.fromArray(moods[lighting]);
    active=on&&!lost;
    if(!active){focus=null;lampInfo=null}
    if(!active){ waitFor(null);stop();return false; }
    if(intro){measure();if(startIntro())return true;}
    resize();return false;
  }
  if(lost)throw Error('Контекст недоступен');
  return {move,enable,resize,perform,fromSeat,seatPose:id=>seated('R'+id),directLight,lightBounds,obs,ray,project,startIntro,finishIntro,finishMove};
}


// Театр «Бумажное море». Единицы сцены — метры. Вся механика вычисляется
// из положения ленты, поэтому перемотка не накапливает физическую ошибку.
const gels=[[1,.704,.324],[.33,.79,1],[1,.34,.49]];
function paperTheatre(scene,lite,materials){
 const {focusLamp,lampGel,spill,reply}=materials.uniforms;
 let follow=null;
 const root=new T.Group();scene.add(root);
 const pi=Math.PI,sin=Math.sin,cos=Math.cos;
 const clock={value:0},travel={value:0},night={value:0},house={value:0};
 const ramp=(a,b,x)=>{const u=Math.max(0,Math.min(1,(x-a)/(b-a)));return u*u*(3-2*u)};
 const vertex=`varying vec2 v;
 void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
 const common=followShader+`varying vec2 v;
 uniform float t,dusk,openFold,home;
 uniform vec4 spill;uniform vec3 reply;
 float grain(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z)-.5;}
 float pool(vec2 p,float s){
    if(s<0.&&focusLamp.w>=1.)return 0.;
    vec2 k=vec2(s*(.55+1.79*cos(.76*t+.52*s)),1.9+.74*sin(1.34*t+s));
    vec2 d=(p-k)*vec2(.90,.77);
    return (1.-(s<0.?focusLamp.w:.22*focusLamp.w))*(exp(-1.5*dot(d,d))+.36*(1.-smoothstep(.85,1.02,length(d))));
 }`;
 function mesh(parent,g,m,x=0,y=0,z=0){
   const o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o;
 }
 function shader(frag,vert=vertex,extra={},add=false){
   return new T.ShaderMaterial({vertexShader:vert,fragmentShader:common+frag,side:T.DoubleSide,
     uniforms:{focusLamp,lampGel,spill,reply,t:clock,dusk:night,openFold:travel,home:house,...extra},transparent:add,depthWrite:!add,
     blending:add?T.AdditiveBlending:T.NormalBlending});
 }
 // Two independent pleated cloth surfaces. The trucks move first, then
 // the hems follow and overshoot. Each pleat thickens as the cloth stacks.
 const velvet=`
 varying vec3 fold;
 void main(){
   float a=fold.x;
   float shadow=.46+.42*cos(a-.64)+.09*sin(2.*a)+.06*cos(a*3.);
   float sheen=pow(max(0.,cos(a-.13)),10.);
   float p=pool(fold.yz,-1.),q=pool(fold.yz,1.);
   vec3 tint=vec3(.69,.118,.089)*(.32+shadow)+vec3(.094,.037,.018)*sheen;
   float edge=min(v.x,1.-v.x);
   float h=fold.z-.52;
   if(home>.5 && grain(gl_FragCoord.xy)+.5<smoothstep(.61,.91,openFold))discard;
   float trim=max(1.-smoothstep(.006,.011,abs(h-.104)),1.-smoothstep(.003,.006,abs(h-.16)));
   trim=max(trim,(1.-smoothstep(.004,.006,abs(v.x-.026)))+.5*(1.-smoothstep(.002,.003,abs(v.x-.043))));
   vec2 knot=vec2(fract(v.x*23.)-.5,(h-.226)*5.);
   trim=max(trim,1.-smoothstep(.14,.20,abs(knot.x)+abs(knot.y)));
   tint=mix(tint,vec3(.97,.68,.30)*(.4+.56*shadow),min(1.,trim));
   tint*=.53+.22*sin(v.y*3.14)+p*vec3(.48,.64,1.24)+q*vec3(.32,.68,1.42);
   tint+=vec3(.064,.049,.036)*p+vec3(.015,.056,.11)*q;
   tint*=1.-.52*smoothstep(.83,1.,v.x);
   // The inner pleats catch the warm horizon, then the blue footlight.
   float sideLight=exp(-5.4*v.x)*(.32+.68*sheen)*(.48+.52*(1.-v.y));
   tint=mix(tint,tint*mix(vec3(.79,.66,.58),vec3(.39,.52,.78),dusk)
      +sideLight*mix(vec3(.54,.24,.073),vec3(.145,.265,.47),dusk)
      +reply*sideLight*.22*spill.z,spill.x);
   tint+=grain(v*vec2(512.,706.))*.024;
   if(focusLamp.w>0.)tint=strike(tint,vec3(fold.yz,.77),1.03);
   gl_FragColor=vec4(tint*(1.-home*(.72*(1.-smoothstep(.0,.32,t))+.4*smoothstep(.7,1.,openFold))),1.);
 }`;
 const clothVertex=`uniform float t,openFold,home,hand;
 varying vec2 v;varying vec3 fold;
 void main(){
   v=uv;float u=v.x,f=1.-v.y;
   float k=clamp(openFold*1.24-.24*f,0.,1.);
   float pull=k*k*(3.-2.*k);
   float wave=sin(pull*3.14159);
   float start=-.048+(2.246+1.804*home)*pull+.11*sin(f*3.94)*pull-.11*f*wave;
   float x=hand*mix(start,3.8+.78*home*pull,u);
   float a=u*62.832+.49*f*sin(u*10.+t*2.)*wave+f*(.65*sin(17.*u)+.62*pull);
   float y=.519+4.57*v.y+f*(.014*cos(a)+.13*pull*(1.-u)+.038*sin(8.*u+t*5.)*wave);
   float z=.77+.038*hand+(.092+.013*pull)*sin(a)+.043*f*sin(u*3.14);
   fold=vec3(a,x,y);gl_Position=projectionMatrix*modelViewMatrix*vec4(x,y,z,1.);
 }`;
 const grid=new T.PlaneGeometry(1,1,lite?160:200,lite?14:28);
 [-1,1].forEach(side=>{
   const m=mesh(root,grid,shader(velvet,clothVertex,{hand:{value:side}}));
   m.frustumCulled=false;return m;
 });
 let set=null,poseSet=null,wings=null;
 function scenery(){
   set=new T.Group();root.add(set);
   // Cardstock flats are assembled once. Every moving unit is one batch
   // of triangles, including its coloured bevels and brass trimmings.
   const ink=new T.ShaderMaterial({vertexColors:true,side:T.DoubleSide,uniforms:{focusLamp,lampGel,spill,reply,dusk:night,t:clock},
    vertexShader:`varying vec3 pigment;varying vec3 point;varying vec3 local;varying float layer;
     void main(){local=position;layer=modelMatrix[3].z;pigment=color;vec4 p=modelMatrix*vec4(position,1.);point=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader:common.replace('varying vec2 v;','')+`
      varying vec3 pigment;varying vec3 point;varying vec3 local;varying float layer;
      void main(){
       if(point.z<.72 && (abs(point.x)>3.27 || point.y<.515))discard;
       vec3 c=pigment;
       if(point.y<1.53 && c.b>c.r){
         float band=point.x-.55+.28*sin(point.y*15.+t*1.6);
         float foam=.5+.5*cos(point.x*29.+t*3.+floor(point.y*47.)*14.);
         c+=vec3(.39,.24,.085)*exp(-4.*band*band)*foam*(1.-dusk);
         c*=.81+.21*smoothstep(.52,.96,point.y);
       }
       float gold=smoothstep(.74,.97,c.r)*smoothstep(.56,.82,c.g);
       c*=mix(vec3(1.,.95,.89),vec3(.68,.81,1.),dusk*(1.-gold));
       c*=.93+.09*pool(point.xy,1.)+.12*pool(point.xy,-1.);
       // Each cutout receives its own key. The back of the hull casts
       // a moving contact shadow on the paper beneath it.
       if(abs(layer+.236)<.001){
         float hem=smoothstep(.04,.13,local.x)*(1.-smoothstep(.15,.43,local.x));
         float cloth=step(.27,local.y)*step(.65,pigment.r)*step(.47,pigment.g);
         float lit=smoothstep(-.30,.43,local.x);
         c*=mix(vec3(.88,.77,.66),vec3(.48,.62,.86),dusk)+lit*vec3(.16,.18,.18);
         c+=cloth*(vec3(.12,.083,.045)*(1.-dusk)+reply*(.057+.35*spill.z)*(.25+.75*hem));
         c+=vec3(.23,.081,.026)*step(.68,pigment.r)*(1.-cloth);
       }else if(abs(layer+.857)<.001){
         float edge=smoothstep(-.30,.19,local.x);
         float ledge=exp(-32.*abs(local.y-2.307));
         c*=mix(vec3(.95,.97,1.),vec3(.39,.50,.66),edge)*(.99-.59*ledge);
         if(local.y>2.495&&local.y<2.88)c+=reply*(.18+.54*spill.z)*step(.57,pigment.r);
         c+=vec3(.095,.18,.25)*exp(-15.*abs(local.x+.253))*dusk;
       }else if(point.y<1.78 && layer>-.7 && layer<.52){
         float x=point.x;
         float sail=-4.18+3.24*smoothstep(2.08,6.1,t)+1.62*smoothstep(6.1,10.22,t)-1.15*smoothstep(10.22,15.2,t);
         float keel=exp(-2.2*(x-sail)*(x-sail)-17.*abs(point.y-1.10));
         float band=x-mix(.58,1.67,dusk)+.13*sin(21.*point.y+2.*t);
         float ripples=point.y*72.+1.33*sin(x*11.+layer*17.)+t*2.35;
         float ribbon=exp(-3.9*band*band)*smoothstep(.17,.97,cos(ripples))*(.46+.54*sin(13.*x+layer*16.+t));
         float under=1.-smoothstep(-.132,-.016,local.y);
         c*=mix(vec3(.87,.86,.82),vec3(.54,.73,.92),dusk)*(1.-.33*under-.42*keel);
         c+=ribbon*mix(vec3(.49,.26,.055),reply*(.17+.235*spill.z),dusk);
       }
       c+=.032*grain(point.xy*350.);
       if(focusLamp.w>0.)c=strike(c,point,.87);
       gl_FragColor=vec4(c,1.);
      }`});
   function batch(build){
     const xyz=[],rgb=[],idx=[];
     function append(g,col,x=0,y=0,z=0,rx=0,ry=0,rz=0){
       const at=xyz.length/3,colour=new T.Color(col).convertLinearToSRGB();
       if(rx)g.rotateX(rx);if(ry)g.rotateY(ry);if(rz)g.rotateZ(rz);
       g.translate(x,y,z);
       const {position:p,normal:n}=g.attributes;
       for(let j=0;j<p.count;j++){
         xyz.push(p.getX(j),p.getY(j),p.getZ(j));
         const shade=.68+.29*n.getZ(j)-.25*n.getX(j)+.32*n.getY(j);
         rgb.push(colour.r*shade,colour.g*shade,colour.b*shade);
       }
       if(g.index)for(const i of g.index.array)idx.push(at+i);
       else for(let j=0;j<p.count;j++)idx.push(at+j);
       g.dispose();
     }
     function cut(pts,c,z=0,depth=.016){
       const path=new T.Shape(pts.map(([x,y])=>new T.Vector2(x,y)));
       append(new T.ExtrudeGeometry(path,{depth,bevelEnabled:false,steps:1}),c,0,0,z);
     }
     const box=(x,y,w,h,c,z=0,d=.02,r=0)=>append(new T.BoxGeometry(w,h,d),c,x,y,z,0,0,r);
     const disc=(x,y,r,c,z=0)=>append(new T.CircleGeometry(r,36),c,x,y,z);
     const rod=(a,b,w,c,z=0)=>box((a[0]+b[0])/2,(a[1]+b[1])/2,w,Math.hypot(b[0]-a[0],b[1]-a[1]),c,z,w,Math.atan2(a[0]-b[0],b[1]-a[1]));
     build({append,box,cut,disc,rod});
     const geo=new T.BufferGeometry();
     geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
     geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
     geo.setIndex(idx);return mesh(set,geo,ink);
   }
   const brass=0xffce73, ivory=0xfff0cc, midnight=0x202c42,red=0xe45139;
   // Backcloth, radiating foil printing, sunset and pinpricks of light.
   const sky=mesh(set,new T.PlaneGeometry(6.34,4.5),shader(`
    void main(){
      vec2 p=v*vec2(6.34,4.5)-vec2(3.17,0.);
      float y=smoothstep(.15,.98,v.y);
      vec3 day=mix(vec3(1.,.59,.32),vec3(.23,.115,.26),y);
      day+=vec3(.23,.1,.02)*exp(-pow(abs(v.y-.51)*5.,2.));
      vec3 c=mix(day,mix(vec3(.092,.42,.50),vec3(.014,.036,.13),y),dusk);
      vec2 d=p-vec2(.59-.55*dusk,2.1-.55*smoothstep(2.,7.,t)-1.4*dusk);
      float r=length(d);
      c+=vec3(.11,.088,.05)*(1.-dusk)*(.5+.5*cos(30.*atan(d.y,d.x)+.17*t))*(1.-smoothstep(.62,2.7,r));
      c+=vec3(.27,.29,.135)*exp(-r*r*.88);
      c=mix(c,vec3(1.,.942,.638),1.-smoothstep(.611,.625,r));
      c+=vec3(.16,.27,.15)*(1.-smoothstep(.001,.008,abs(r-.681)))*(1.-dusk);
      vec2 g=p*8.;vec2 j=floor(g);
      float k=grain(j);vec2 f=fract(g)-vec2(.5)-vec2(k,grain(j.yx+2.))*.72;
      c+=dusk*step(.22,k)*(1.-smoothstep(.003,.052,length(f)))*(.58+.27*sin(t*3.+k*82.));
      c*=1.-.61*smoothstep(1.95,3.18,abs(p.x));
      c*=mix(vec3(1.,.945,.905),vec3(.73,.82,.95),dusk);
      vec2 penumbra=(p-vec2(1.77,1.43))*vec2(2.35,.72);
      c*=1.-.49*dusk*exp(-dot(penumbra,penumbra));
      c+=dusk*vec3(.045,.15,.235)*exp(-1.84*length(p-vec2(-1.19,3.06)));
      c+=grain(p*330.)*.036;
      if(focusLamp.w>0.)c=strike(c,vec3(p.x,p.y+.52,-1.62),.82);
      gl_FragColor=vec4(c,1.);
    }`),0,2.77,-1.62);
   // The paper cyclorama returns along both sides of the stage. Its
   // folds are visible from oblique seats, outside the centre framing.
   function extend(){
     wings=new T.Group();set.add(wings);
     for(const side of [-1,1]){
       const g=new T.PlaneGeometry(2.18,4.5);
       const {position,uv}=g.attributes;
       for(let i=0;i<position.count;i++){
         const k=uv.getX(i);
         position.setXYZ(i,side*(3.165+.058*k),position.getY(i),2.18*k);
         uv.setX(i,.5+side*(.5+k*2.18/6.34));
       }
       mesh(wings,g,sky.material,0,2.77,-1.62);
     }
   }
   set.userData.extend=extend;
   const clouds=[1,-1,1,-1].map((s,i)=>batch(({disc,box})=>{
      const c=[0xffb769,0xc56552,0xffcb89,0xe68c64][i];
      for(const [x,r] of [[-.36,.09],[-.18,.19],[.04,.26],[.31,.17],[.48,.08]])disc(x,r*.19,r,c);
      box(.03,-.076,1.52,.04,c,.031);
      box(.26,-.148,1.19,.018,brass,.032);
   }));
   // The coastal headland carries the eight-sided black-and-ivory beacon.
   const rock=batch(({cut,append,rod,box,disc})=>{
     cut([[-1.42,0],[-1.21,.49],[-.76,.70],[-.59,.95],[-.23,1.01],[.55,1.03],[1,.85],[1.53,.81],[1.6,0]],0x313247);
     cut([[-1.38,.19],[-.76,.70],[-.59,.95],[-.28,.985],[-.72,.23]],0x94544b,.019);
     cut([[-.77,.25],[-.28,.985],[.09,1.02],[-.23,.17]],0x693f42,.018);
     cut([[-.09,.1],[.25,.84],[.58,.87],[.21,.35]],0x49405a,.024);
     cut([[-.71,.86],[-.58,.99],[.47,1.05],[1.61,.80],[.95,.82],[.43,.97],[-.57,.935]],brass,.046);
     function tower(y,h,a,b,c){
       const g=new T.CylinderGeometry(b,a,h,8);g.deleteAttribute('normal');const faceted=g.toNonIndexed();faceted.computeVertexNormals();
       append(faceted,c,0,y+h/2,0,0,.3927);g.dispose();
     }
     for(let i=0;i<5;i++)tower(1+i*.265,.265,.321-i*.023,.298-i*.023,i%2?midnight:ivory);
     tower(.96,.105,.36,.33,midnight);tower(2.31,.108,.205,.327,midnight);
     tower(2.417,.043,.34,.34,brass);tower(2.46,.06,.24,.22,midnight);
     for(let j=0;j<3;j++)box(0,1.153+j*.53,.069,.119,midnight,.298-j*.043);
     for(let i=0;i<10;i++){
       let a=i*2*pi/10;
       box(.295*sin(a),2.544,.013,.17,midnight,.295*cos(a));
       box(.161*sin(a),2.683,.019,.34,midnight,.161*cos(a));
     }
     tower(2.62,.017,.32,.32,midnight);tower(2.83,.036,.223,.223,brass);
     tower(2.865,.177,.235,.034,0x964336);tower(3.042,.14,.012,.008,brass);
     disc(0,3.177,.036,brass);tower(2.508,.316,.145,.145,0xffda73);
     box(0,2.667,.125,.203,0xfffac1,.166);
     for(let k=0;k<5;k++)rod([.38+k*.18,1.02-.026*k],[.38+k*.18,1.18-.026*k],.016,midnight,.05);
     rod([.38,1.17],[1.1,1.066],.018,midnight,.05);
   });
   const boat=batch(({cut,box,rod,disc})=>{
     // Split facets and offset hems keep the sails readable at phone scale.
     rod([.01,.05],[.015,1.69],.033,0x632f27);rod([-.64,.16],[.73,.27],.027,brass,.022);
     cut([[-.029,1.51],[-.32,1.025],[-.615,.324],[-.042,.275]],0xffe6b3,.01);
     cut([[-.029,1.51],[-.32,1.025],[-.615,.324],[-.232,.451]],0xe3aa74,.032);
     cut([[-.03,1.51],[-.23,.45],[-.042,.275]],0xfff9d5,.051);
     cut([[.066,1.435],[.72,.353],[.064,.309]],ivory,.027);
     cut([[.065,1.421],[.711,.354],[.48,.389]],0xeab57e,.046);
     cut([[.062,1.431],[.054,.304],[.19,.36]],0xf8c888,.059);
     cut([[.01,1.653],[-.388,1.552],[-.25,1.52],[-.34,1.407],[.01,1.468]],red,.04);
     cut([[-.84,.186],[.881,.26],[.53,-.154],[-.546,-.18]],red,.043,.068);
     cut([[-.826,.15],[.849,.22],[.792,.154],[-.785,.086]],brass,.118);
     cut([[-.653,-.059],[.67,.008],[.51,-.161],[-.53,-.179]],midnight,.118);
     for(let i=-1;i<=1;i++){disc(.25*i,.07+.013*i,.051,brass,.132);disc(.25*i,.07+.013*i,.029,midnight,.135)}
     disc(.014,1.68,.041,brass,.08);
   });
   const waves=[0x3f8285,0x225b75,0x33949d,0x184961,0x267481,0x112f49].map((c,j)=>batch(({cut,rod})=>{
     const h=x=>.078*sin(x*5+.71*j)+.032*sin(x*10.+1.42*j);
     const line=Array.from({length:161},(_,i)=>[-4+i*.05,h(-4+i*.05)]);
     cut([[-4,-1.6],...line,[4,-1.6]],c);
     cut([...line,...line.slice().reverse().map(([x,y])=>[x,y-.017])],j%2?0x93c6b8:0xffdc92,.02);
     for(let i=-6;i<6;i++)for(let k=0;k<2;k++){
       const x=i*.611+.18*k,h1=h(x)-.096-.053*k;
       rod([x,h1],[x+.13+.03*k,h1+.018],.011,k?0x80b9ac:0xf9cb84,.043);
     }
   }));
   const hang=[[-1.19,3.58,.51],[-2.25,3.75,.15],[-1.94,2.89,.113],[-.42,4.01,.123],[.22,3.25,.213],[.91,3.92,.109],[2.12,4.18,.118],[-.716,3.241,.083]];
   const mobiles=hang.map(([x,y,r],i)=>batch(({cut,box,disc})=>{
     box(0,1.36+r,.018,2.78,0xb89767);
     if(!i){
       const edge=[];
       for(let j=0;j<=56;j++){
         const a=(.302+1.396*j/56)*pi;edge.push([cos(a)*r,sin(a)*r]);
       }
       for(let j=0;j<=48;j++){
         const a=(-.5-j/48)*pi;edge.push([(.583+.813*cos(a))*r,sin(a)*r*.813]);
       }
       cut(edge,0xffda83);disc(.088,.032,.036,ivory,.034);
     }else{
       const points=Array.from({length:16},(_,k)=>{
         const a=k*pi/8,w=r*(k%2?.28:k%4?.60:1);return [sin(a)*w,cos(a)*w];
       });
       for(let j=0;j<16;j++)cut([[0,0],points[j],points[(j+1)%16]],j%2?ivory:brass);
     }
   }));
   const birds=[0,1,2].map(()=>batch(({cut})=>{
     cut([[-.21,.054],[-.117,.079],[-.041,.055],[0,.008],[.094,.083],[.208,.062],[.101,.049],[0,-.041],[-.11,.044]],midnight);
   }));
   const ray=mesh(set,new T.PlaneGeometry(4.79,1.85),shader(`
     void main(){
       float d=abs(v.y-.5)/(.024+.47*v.x);
       float a=(1.-smoothstep(.86,1.,d))*(1.-smoothstep(.03,1.,v.x));
       gl_FragColor=vec4(mix(vec3(1.,.795,.49),reply,spill.z)*a*(.22+.19*spill.z+.47*exp(-6.*v.x))*dusk,1.);
     }`,vertex,{},true));
   const flash=mesh(set,new T.PlaneGeometry(1.87,1.87),shader(`
     void main(){
       vec2 p=v-.5;
       float a=.34*exp(-10.*length(p))+1.23*exp(-37.*length(p));
       gl_FragColor=vec4(mix(vec3(1.,.8,.42),reply,spill.z)*a*(.87+.85*spill.z)*dusk,1.);
     }`,vertex,{},true));
   // Spotlights are aimed at the deck. Rotate the housings, the light shafts
   // and the footprints from the same vector, leaving the central picture clear.
   // A shadowed pelmet conceals the fly system above the moving flats.
   mesh(set,new T.PlaneGeometry(7.7,.82),shader(`
     void main(){
       float u=v.x*7.,k=fract(u);
       float edge=.169+.15*pow(abs(2.*k-1.),2.);
       if(v.y<edge)discard;
       float h=v.y-edge;
       float l=.12+.4*pow(.5+.5*cos(u*50.2655+1.86*h),1.85);
       vec3 col=vec3(.69,.139,.106)*l;
       col+=vec3(.58,.42,.19)*(1.-smoothstep(.007,.021,abs(h-.044)));
       col+=vec3(.31,.22,.11)*(1.-smoothstep(.005,.016,abs(h-.1)));
       col*=.78-.57*smoothstep(.09,.79,v.y);
       gl_FragColor=vec4(col,1.);
     }`),0,4.634,.954);
   batch(({box,disc})=>{
     for(const side of [-1,1]){
       box(side*2.14,4.725,.029,.738,midnight,.99);
       disc(side*2.14,4.61,.043,brass,1.02);
     }
   });
   const beams=[-1,1].map(side=>{
     const metal=batch(({box,disc,rod})=>{
        box(0,.01,.25,.33,midnight);box(0,.012,.156,.25,0x354151,.02);
        box(0,-.142,.3,.06,0x111823,.06);box(0,-.176,.224,.022,ivory,.07);
        disc(0,.03,.044,brass,.06);
        rod([-.107,-.17],[-.17,-.26],.016,midnight);rod([.107,-.17],[.17,-.26],.016,midnight);
     });
     const mat=shader(`
       void main(){
        float x=abs(v.x-.5)/(.049+.45*(1.-v.y));
        float a=(1.-smoothstep(.61,1.,x))*(.056+.197*pow(v.y,3.)+.32*pow(v.y,16.));
        a*=.94+grain(v*vec2(290.,750.))*.18;
        vec2 g=v*vec2(9.,19.)+vec2(.18*sin(t+v.y*4.),.48*t);
        float dust=step(.251,grain(floor(g)))*(1.-smoothstep(.0,.049,length(fract(g)-.5)));
        a*=1.+5.*dust;
        gl_FragColor=vec4(SHADE*a,1.);
       }`.replace('SHADE',side>0?'vec3(.55,.79,1.)':'vec3(1.,.73,.38)'),vertex,{},true);
     const beam=mesh(set,new T.PlaneGeometry(1.91,1),mat);
     const foot=mesh(set,new T.PlaneGeometry(2.96,1.65),shader(`
       void main(){vec2 p=v-.5;gl_FragColor=vec4(mix(vec3(1.,.65,.32),vec3(.14,.37,.69),dusk)*exp(-18.*dot(p,p))*.43,1.);}
     `,vertex,{},true));foot.rotation.x=-pi/2;
     return {metal,beam,foot,side};
   });
   return t=>{
     clouds.forEach((m,i)=>{
       m.position.set((i%2?-1:1)*(.33+(i%2?1.52:.95)+.28*i+.11*sin(t*.4+i)+4.3*ramp(6+i*.24,10,t)),[3.58,2.72,2.46,3.97][i],-1.54+.04*i);
       m.scale.set(1+.16*i,.63+i*.038,1);
     });
     birds.forEach((m,i)=>{
       m.position.set(3.88-.75*t+.44*i,3.35+.48*sin(.75*t)+.21*i,-1.24);
       m.scale.y=.74+.48*sin(6*t+i);m.rotation.z=.21*sin(t+.6*i);
     });
     const lx=1.708+3.01*(1-ramp(5.5,9.3,t));
     rock.position.set(lx,.631,-.857);
     const sweep=ramp(11.9,13.22,t)*(1-ramp(13.64,15.,t));
     const theta=pi+.32*sin(1.47*t-.91)*(1-sweep)+sweep*(.49-.094*(t-13.4));
     ray.rotation.z=theta;ray.position.set(lx+2.395*cos(theta),3.298+2.395*sin(theta),-.558);
     flash.position.set(lx,3.298,-.543);
     boat.position.set(-4.18+3.24*ramp(2.08,6.1,t)+1.62*ramp(6.1,10.22,t)-1.15*ramp(10.22,15.2,t),
          1.277+.05*sin(t*2.15),-.236);
     boat.rotation.z=.089*sin(t*2.15-.84);boat.rotation.y=.165*sin(.93*t);
     waves.forEach((m,i)=>m.position.set(.222*sin(1.48*t+i*1.18),1.525-i*.153+.04*cos(t*2+i),[-.637,-.44,-.035,.13,.30,.49][i]));
     mobiles.forEach((m,i)=>{
       const [x,y]=hang[i],start=7.21+.23*i;
       const a=.063*sin(t*1.82+i*3);
       m.position.set(x+sin(a)*(4.89-y),y+2.47*(1-ramp(start,start+2.59,t))+.017*sin(3*t+i),-1.13+i*.016);
       m.rotation.z=(i?a*1.8:.19+a);m.rotation.y=.36*sin(1.95*t+i);
     });
     beams.forEach(({side:s,beam,metal,foot})=>{
       const x=s*2.14,y=4.362;
       const to=s*(.42+1.84*cos(t*.81+.56*s)),theta=Math.atan2(to-x,y-.54);
       const operated=follow&&s===-1;
       beam.visible=foot.visible=!operated;
       metal.position.set(x,y,1.031);metal.rotation.z=operated?follow.angle:theta;
       beam.scale.y=Math.hypot(x-to,y-.54)-.18;
       beam.position.set((x+to)/2+.09*sin(theta),(y+.54)/2-.09*cos(theta),1.104);
       beam.rotation.z=theta;foot.position.set(to,.522,.84);
     });
   };
 }
 return function update(active,t,intro,light,fromChair,tint,still){
    follow=light;
    root.visible=active||intro<1;
    spill.value.set(0,0,0,0);
    if(!root.visible)return null;
    if(active&&!set)poseSet=scenery();
    clock.value=active?t:intro*2.8;
    night.value=active?ramp(6.4,10.3,t):0;
    travel.value=active?Math.min(1,Math.max(0,(t-.39)/2.69)):ramp(.07,.96,intro);
    house.value=active?0:1;
    // A single, continuous sweep. The whole effect is a function of show time.
    const answer=active?(still?ramp(10.3,12.7,t):ramp(12.68,13.4,t)*(1-ramp(13.4,14.57,t))):0;
    spill.value.set(active?ramp(.7,3.8,t):0,night.value,answer,fromChair?1:0);
    reply.value.fromArray(gels[tint]||[1,.836,.54]);
    if(set)set.visible=active;
    if(active&&fromChair&&!wings)set.userData.extend();
    if(wings)wings.visible=!!fromChair;
    if(active)poseSet(t);
    return {time:clock.value,curtain:travel.value,night:night.value,show:active,answer,tint};
 };
}

// A single travelling followspot. The volume is a camera-facing slice of
// the cone. The gel, lit surfaces and dust share the same world target.
function followspot(scene,lite,materials,canvas){
 const group=new T.Group();scene.add(group);group.visible=false;
 const {focusLamp,lampGel}=materials.uniforms;
 const uniforms={focusLamp,lampGel,phase:{value:0},scatter:{value:0},shape:{value:0},
    ratio:{value:1},alpha:{value:0},dir:{value:new T.Vector2()},inShow:{value:0}};
 const add={uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.FrontSide};
 const basic=`varying vec2 v;
 void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
 const params=`uniform vec3 lampGel;
 uniform float alpha,phase,shape,scatter;
 varying vec2 v;`;
 function sheet(body,order){
  const mat=new T.ShaderMaterial({...add,vertexShader:basic,fragmentShader:params+body});
  const m=new T.Mesh(new T.PlaneGeometry(1,1),mat);m.renderOrder=order;
  group.add(m);return m;
 }
 const shaft=sheet(`
 void main(){
   float w=mix(.445,.051,v.y);
   float d=abs(v.x-.5)/w;
   float strength=(1.-smoothstep(.72,1.04,d))*(.063+.163*v.y+.26*pow(v.y,5.));
   strength*=smoothstep(.0,.32,v.y)*(.74+.22*exp(-d*d*3.));
   float streak=.5+.5*sin((v.x-.5)/w*36.+sin((v.x-.5)/w*12.+phase*.24));
   gl_FragColor=vec4(lampGel*strength*alpha*(.94+.10*streak),1.);
 }`,35);
 const glow=sheet(`
 void main(){
   vec2 p=v-.5;
   float r=length(p);
   float rays=exp(-r*10.)*(.46+.47*pow(abs(cos(atan(p.y,p.x+.00001)*4.)),12.));
   float glow=exp(-r*11.)+.57*exp(-r*r*169.);
   gl_FragColor=vec4((lampGel*.65+.35)*(glow+.72*rays)*alpha,1.);
 }`,36);
 const pool=sheet(`
 void main(){
   vec2 p=v-.5;
   float k=.12*exp(-dot(p,p)*14.);
   gl_FragColor=vec4(lampGel*alpha*k,1.);
 }`,37);
 const num=lite?100:180,points=[],layout=[];
 let seed=182;
 const rnd=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296};
 for(let i=0;i<num;i++){
   // Four long and four short points follow the star on the hall's panels.
   const n=i%16,a=n*Math.PI/8,b=a+Math.PI/8,t=Math.floor(i/16)/Math.ceil((num*.74-n)/16);
   const length=i=>i%2?.105:i%4?.233:.354;
   points.push((1-t)*Math.sin(a)*length(n)+t*Math.sin(b)*length(n+1),
     (1-t)*Math.cos(a)*length(n)+t*Math.cos(b)*length(n+1),rnd());
   layout.push(rnd(),rnd(),rnd(),i<num*.74?1:0);
 }
 const cloud=new T.BufferGeometry();
 cloud.setAttribute('position',new T.Float32BufferAttribute(points,3));
 cloud.setAttribute('seeds',new T.Float32BufferAttribute(layout,4));
 const dust=new T.Points(cloud,new T.ShaderMaterial({...add,
   vertexShader:`
    uniform float phase,scatter,shape,ratio,alpha;
    uniform vec2 dir;
    attribute vec4 seeds;
    varying float bright;
    void main(){
      float a=6.283185*seeds.x+phase*(.16+.42*seeds.y);
      vec2 randomPoint=vec2(cos(a),sin(a))*(.15+.68*seeds.y);
      vec2 p=mix(randomPoint,position.xy,seeds.w*shape);
      p+=.021*vec2(sin(phase*1.04+4.*seeds.z),cos(phase*1.22+5.*seeds.y))*(1.-shape*seeds.w);
      p+=scatter*(randomPoint*.92-dir*(.18+1.23*seeds.z));
      bright=(.44+.56*seeds.z)*alpha*(.73+.27*cos(3.2*phase+position.z*9.));
      bright*=.63+.58*seeds.w*shape;
      vec4 mv=modelViewMatrix*vec4(p,.065*position.z,1.);
      gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp(ratio*(2.15+3.45*seeds.z+1.15*shape),1.6,14.);
    }`,
   fragmentShader:`
     uniform vec3 lampGel;
     varying float bright;
     void main(){
       vec2 p=gl_PointCoord-.5;float q=dot(p,p);
       float a=exp(-q*43.)+.37*exp(-q*13.);
       gl_FragColor=vec4((lampGel*.71+.29)*a*bright,1.);
     }`}));
 dust.frustumCulled=false;dust.renderOrder=38;group.add(dust);

 return function update(d,stage,state,pixelRatio){
   if(!d){group.visible=false;focusLamp.value.w=0;return null}
   const [eye,z,f,cx,cy,film,close,yaw,x]=state;
   const height=stage?3.30:3.72,span=stage?6.86:8.02;
   const tx=(d.u-.5)*span,ty=.74+(1-d.v)*height;
   const targetZ=stage?.78:-.17,frontZ=stage?1.12:.9;
   // Project the head and the pool onto the same transparent slice.
   const persp=(z-frontZ)/(z-targetZ);
   const bx=x+(tx-x)*persp,by=eye+(ty-eye)*persp;
   const origin=stage?[-2.14,4.362,1.031]:[3.32,4.92,.98];
   const startScale=(z-frontZ)/(z-origin[2]);
   const ax=x+(origin[0]-x)*startScale,ay=eye+(origin[1]-eye)*startScale;
   const angle=Math.atan2(bx-ax,ay-by),spanY=Math.hypot(ax-bx,ay-by);
   lampGel.value.fromArray(gels[d.gel]);
   const pixels=f*pixelRatio/(z-targetZ);
   focusLamp.value.set(cx*pixelRatio+(tx-x)*pixels,canvas.height-cy*pixelRatio+(ty-eye)*pixels,1/pixels,d.alpha);
   group.visible=true;
   uniforms.alpha.value=d.alpha;uniforms.phase.value=d.phase;
   uniforms.ratio.value=pixelRatio*Math.min(1.3,Math.max(.70,f/(z-targetZ)/100));
   uniforms.scatter.value=d.spray;uniforms.shape.value=d.star;
   uniforms.dir.value.set(d.dx,d.dy);
   const neck=stage?.17:.015;
   shaft.rotation.z=angle;
   shaft.position.set((ax+bx+neck*Math.sin(angle))*.5,(ay+by-neck*Math.cos(angle))*.5,frontZ);
   shaft.scale.set(1.74*persp,Math.max(.012,spanY-neck),1);
   shaft.visible=spanY>.24;
   glow.position.set(ax+neck*Math.sin(angle),ay-neck*Math.cos(angle),frontZ+.016);
   glow.scale.setScalar(stage?.93:1.13);
   pool.position.set(bx,by,frontZ+.02);pool.scale.setScalar(2.74*persp);
   dust.position.set(bx,by,frontZ+.045);dust.scale.setScalar(persp);
   return {angle,point:[tx,ty,targetZ],gel:d.gel,star:d.star,spray:d.spray,alpha:d.alpha,particles:num};
 };
}
