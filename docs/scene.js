import * as T from './vendor/three.js';
import {palette} from './materials.js?v=17';
import {build} from './hall.js?v=17';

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
export async function makeView(canvas,gl,{onPose,detailClick,change,failed,ready,onIntro,settled,hover}){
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
  const obs=()=>({...stats,frames,aim,lighting,levels:power.toArray(),running:running||!!pending,models:assets.state,plate:aim==='K3'?bound:'',topic:materials.uniforms.topic.value,active,lost,valid,width,height,quality,refining:refineTimer!==null,actualRatio:renderer.getPixelRatio(),cue:materials.uniforms.cue.value,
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
  function draw(state,light=1){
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
    assets.select(yaw!==0);
    // Only the establishing view contains seats. Let the conversation
    // finish as the stage light comes up, with no idle animation loop.
    assets.seats.mesh.visible=z>8.3&&yaw===0&&aim==='K1';
    const gaze=Math.max(0,Math.min(1,(light-.11)/.83));
    assets.seats.turn.value=1-gaze*gaze*(3-2*gaze);
    cards.forEach((card,i)=>{card.visible=!!currentRows[i]&&yaw!==0&&aim==='F5'});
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
    const lobbyShot=a[7]!==0;
    const dx=b[8]-a[8],dz=b[1]-a[1],metres=Math.hypot(dx,dz);
    const bend=Math.min(1,metres/2.5)*bell;
    // In the foyer, step back from furniture while following the line of
    // the displays. In the auditorium the camera stays within the aisle.
    if(lobbyShot){
      q[1]-=bend*Math.min(.36,Math.abs(dx)*.086+.054);
      q[8]+=bend*dz*.035;
    }else{
      q[8]+=.124*bend;
    }
    q[0]+=bend*(lobbyShot?.062:.052);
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
    draw(end,light);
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
  function destination(){return pose(aim,width,height,panel,selectedRoute)}
  function move(next,quiet=false,instant=false,route='home',rows=currentRows,mood=lighting,art=plate){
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
    const cross=!!current&&Boolean(current[7])!==inFoyer(aim);
    // A cut at the threshold keeps the spectator out of the wall and avoids a 180° spin.
    const cut=last===aim&&!wasMoving&&!cross;
    if(!current||instant||quiet||cut&&!different||need(aim)&&inFoyer(aim)||document.hidden){
      power.copy(target);
      scale(quality);
      draw(dest);settled();return;
    }
    const start=cut?dest.slice():current.slice(),fromLight=materials.uniforms.cue.value;
    const travel=Math.hypot(start[8]-dest[8],start[1]-dest[1],start[0]-dest[0]);
    const duration=cross?(wasMoving?240:330):cut?405:Math.round(Math.min(wasMoving?390:625,375+travel*39));
    const record=flight={kind:cross?'threshold':cut?'light':'dolly',from:last,to:aim,dt:[],duration,interrupted:false,start,end:dest};
    if(stats.runs.length>=50)stats.runs.shift();stats.runs.push(record);
    let begun;
    running=true;
    function animate(now){
      if(flight!==record||!running||!active||lost)return;
      try{
        if(begun===undefined){
          begun=now;
          // Changing the backing buffer clears the canvas. Do it in the frame that draws it.
          if(!cross)scale(flightRatio());
        }
        if(sync&&now-begun<duration&&gl.clientWaitSync(sync,0,0)===gl.TIMEOUT_EXPIRED){
          raf=requestAnimationFrame(animate);return;
        }
        release();
        if(record.prev===now){raf=requestAnimationFrame(animate);return}
        if(record.prev!==undefined)record.dt.push(now-record.prev);
        record.prev=now;
        const t=record.progress=Math.min((now-begun)/duration,1),k=ease(t);
        if(cross){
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
          if(!cross){sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush()}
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
  function pointer(e){
    const r=canvas.getBoundingClientRect();
    const result=ray(e.clientX-r.left,e.clientY-r.top);
    if(e.type==='pointermove'){
      canvas.style.cursor=result?'pointer':'default';
      if(e.pointerType!=='touch'&&!opening&&result?.key)hover(result?.key,result&&project(targets[result.key]));
      else if(!result)hover(null);
      return;
    }
    if(result){
      stats.lastHit={...result,x:e.clientX-r.left,y:e.clientY-r.top,pointer:e.pointerType};
      if(result.key)change(result.key,canvas);else detailClick(result);
    }
  }
  canvas.addEventListener('pointermove',pointer);
  canvas.addEventListener('pointerleave',()=>hover(null));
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
    if(!active){ waitFor(null);stop();return false; }
    if(intro){measure();if(startIntro())return true;}
    resize();return false;
  }
  if(lost)throw Error('Контекст недоступен');
  return {move,enable,resize,obs,ray,project,startIntro,finishIntro,finishMove};
}
