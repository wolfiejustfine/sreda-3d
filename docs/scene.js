import * as T from './vendor/three.js';
import {palette} from './materials.js';
import {build} from './hall.js';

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
 const phone=w<=760;
 if(name==='K1')return [2.19,9.30,phone?Math.min(w*.956,h*.57):Math.min(w*.675,h*1.083),w/2,phone?Math.min(h*.262,(h-352)*.48):h*.258,0,0,0,0];
 if(name==='F')return [2.16,7.99,Math.min(w*.318,h*.69),w*.50,h*(phone?.328:.368),0,0,Math.PI,0];
 const viewport=document.getElementById('space').clientHeight;
 const slot=phone?(viewport<=470?132:Math.max(156,Math.min(248,viewport*.256))):Math.min(h,viewport);
 const top=phone?53:(slot<=670?60:98),base=phone?slot-6:slot-(slot<=670?68:Math.min(125,slot*.15));
 const col=phone?w:route==='talk'?w-Math.min(w*.44,620)-Math.min(68,w*.04167):w-panel;
 const mid=col/2,cy=(top+base)/2,span=base-top;
 if(inFoyer(name)){
   const [[x,y,z],[tx,ty,tz],v,u]=foyerViews[name];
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
export async function makeView(canvas,{change,failed,ready,onIntro,settled,hover}){
  let lost=false,error=null;
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance'});
  if(!gl)throw Error('WebGL 2 недоступен');
  const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:false,antialias:false});
  renderer.debug.onShaderError=(gl,p,vs,fs)=>{
    error=new Error(gl.getProgramInfoLog(p)+' '+gl.getShaderInfoLog(vs)+' '+gl.getShaderInfoLog(fs));
    console.error(error.message);
  };
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(45,1,.04,35);
  scene.background=new T.Color(0x18120e);
  const lite=innerWidth<=760 || !!navigator.connection?.saveData;
  const materials=palette(), assets=await build(scene,materials,lite);
  const {mic,deck,projection,lobby}=assets;
  let winter=null;
  assets.state.winter='idle';
  function filmTexture(){
    if(!winter){
      assets.state.winter='loading';
      winter=new T.TextureLoader().loadAsync('./assets/winter.webp').then(tex=>{
        materials.uniforms.forest.value=tex;
        assets.state.winter='ready';
      }).catch(e=>{assets.state.winter='error';winter=null;throw e;});
    }
    return winter;
  }
  let pending=null,watchdog;
  function waitFor(key){
    pending=key;clearTimeout(watchdog);
    if(!key){delete canvas.dataset.wait;return}
    canvas.dataset.wait=inFoyer(key)?'foyer':'screen';
    watchdog=setTimeout(()=>{
      if(active&&!lost&&aim===key)fail(Error('Истекло время ожидания модели'));
    },12000);
  }
  function need(key){
    return inFoyer(key)&&!lobby.length||key==='K3'&&assets.state.winter!=='ready';
  }
  function ensure(key){
    if(pending===key)return;
    waitFor(key);
    (inFoyer(key)?assets.open():filmTexture()).then(()=>{
      if(pending!==key)return;
      waitFor(null);
      if(active&&!lost&&!running&&aim===key){draw(destination());settled()}
    }).catch(()=>{
      if(pending!==key)return;
      waitFor(null);
      if(active&&!lost&&aim===key)fail(Error(inFoyer(key)?'Не загружено фойе':'Не загружена проекция'));
    });
  }
  const pickables=[mic,deck,projection],rc=new T.Raycaster();
  let active=false, running=false, raf=0, aim='K1', current, width,height,panel, frames=0,flight,quality=0;
  let sync=null,opening=null,refineTimer=null;
  const introLength=2800;
  let reduce=false, selectedRoute='home',valid=false;
  const debug=gl.getExtension('WEBGL_debug_renderer_info');
  const stats={version:T.REVISION,renderer:debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),
    mode:'WebGL2',runs:[],lastHit:null,loaded:0};
  const software=/swiftshader|llvmpipe|softpipe|software/i.test(stats.renderer);
  function scale(ratio){
    if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio)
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
  const obs=()=>({...stats,frames,aim,running:running||!!pending,models:assets.state,active,lost,valid,width,height,quality,refining:refineTimer!==null,actualRatio:renderer.getPixelRatio(),cue:materials.uniforms.cue.value,
    position:camera.position.toArray(), focal:current?.[2], projection:current?.[5],pose:current,goal:width?destination():null,pending,objects:probe(),
    render:{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles},
    geometry:renderer.info.memory.geometries, textures:renderer.info.memory.textures});
  function measure(){
    width=Math.max(1,canvas.clientWidth);height=Math.max(1,canvas.clientHeight);
    panel=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--panel-px'))||590;
    panel=Math.min(panel,width*.50);
    const dpr=Math.min(devicePixelRatio||1,width<=760?1.65:1.35);
    if(quality!==dpr)renderer.setPixelRatio(quality=dpr);
    renderer.setSize(width,height,false);
  }
  function draw(state,light=1){
    materials.uniforms.cue.value=light;
    if(!active||lost)return;
    if(inFoyer(aim)&&!lobby.length){
      state=pose('K1',width,height,panel);
    }
    current=state;
    const [eye,z,f,cx,cy,film,close,yaw,x]=state;
    camera.position.set(x,eye,z);camera.rotation.y=yaw;
    camera.fov=360/Math.PI*Math.atan(height/(2*f));
    camera.setViewOffset(width,height,width/2-cx,height/2-cy,width,height);
    camera.updateMatrixWorld(true);
    assets.select(yaw!==0);
    mic.position.x=film*3.98;mic.position.z=-film*1.24;
    materials.uniforms.show.value=assets.state.winter==='ready'?film:0;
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
    frames++;
  }
  // Движение по огням прохода. Поворота и увеличения картинки нет.
  // Оптический центр меняется с высотой взгляда, геометрия остаётся на месте.
  function entrance(t){
    const end=pose('K1',width,height,panel);
    const smooth=t*t*t*(10.+t*(-15.+6.*t));
    const offset=1-smooth;
    end[1]+=offset*(width<=760?1.13:1.55);
    end[0]+=offset*.17-.035*Math.sin(t*Math.PI);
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
    if(software)scale(Math.min(quality,616/width,636/height));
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
    if(!software||renderer.getPixelRatio()===quality)return;
    cancelDetail();
    refineTimer=setTimeout(()=>{
      refineTimer=null;
      if(!active||lost||running||flight!==record||opening||aim!==record.to)return;
      try{
        scale(quality);
        draw(destination());
      }catch(e){fail(e)}
    },160);
  }
  function stop(rescale=true){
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
    stop();draw(destination());settled();
  }
  function destination(){return pose(aim,width,height,panel,selectedRoute)}
  function move(next,quiet=false,instant=false,route='home'){
    const prev=selectedRoute,last=aim;
    selectedRoute=route;reduce=quiet;
    if(opening){finishIntro(false);instant=true}
    aim=next;
    if(!active||lost)return;
    if(pending&&pending!==aim)waitFor(null);
    if(need(aim))ensure(aim);
    const dest=destination();
    if(last===aim&&prev===route&&!instant&&(!quiet||!running)&&current&&materials.uniforms.cue.value===1)return;
    const wasMoving=running;
    stop(false);
    canvas.style.cursor='';hover(null);
    const cross=inFoyer(last)!==inFoyer(aim)||current&&Boolean(current[7])!==inFoyer(aim);
    // A cut at the threshold keeps the spectator out of the wall and avoids a 180° spin.
    if(!current||instant||quiet||last===aim||cross||need(aim)&&inFoyer(aim)||document.hidden){
      scale(quality);
      draw(dest);settled();return;
    }
    const start=current.slice(),fromLight=materials.uniforms.cue.value;
    const travel=Math.hypot(start[8]-dest[8],start[1]-dest[1],start[0]-dest[0]);
    const duration=Math.round(Math.min(wasMoving?405:625,355+travel*32));
    const record=flight={from:last,to:aim,dt:[],duration,interrupted:false,start,end:dest};
    if(stats.runs.length>=50)stats.runs.shift();stats.runs.push(record);
    let begun;
    running=true;
    function animate(now){
      if(flight!==record||!running||!active||lost)return;
      try{
        if(begun===undefined){
          begun=now;
          // Changing the backing buffer clears the canvas. Do it in the frame that draws it.
          if(software)scale(Math.min(quality,430/width,400/height));
        }
        if(sync&&now-begun<duration&&gl.clientWaitSync(sync,0,0)===gl.TIMEOUT_EXPIRED){
          raf=requestAnimationFrame(animate);return;
        }
        release();
        if(record.prev===now){raf=requestAnimationFrame(animate);return}
        if(record.prev!==undefined)record.dt.push(now-record.prev);
        record.prev=now;
        const t=Math.min((now-begun)/duration,1),k=t*t*(3-2*t);
        if(t===1&&!software)scale(quality);
        draw(t===1?dest:dest.map((value,i)=>start[i]+(value-start[i])*k),fromLight+(1-fromLight)*k);
        if(t<1){
          sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();
          raf=requestAnimationFrame(animate);
        }else{running=false;delete record.prev;refine(record);settled()}
      }catch(e){fail(e)}
    }
    raf=requestAnimationFrame(animate);
  }
  function resize(){
    if(!active||lost)return;
    stop();measure();move(aim,reduce,true,selectedRoute);
  }
  function ray(x,y){
    if(!active||lost||running||pending||!['home','explore','foyer'].includes(selectedRoute))return;
    rc.setFromCamera(new T.Vector2(x/width*2-1,1-y/height*2),camera);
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
      if(e.pointerType!=='touch'&&!opening)hover(result?.key,result&&project(targets[result.key]));
      return;
    }
    if(result){
      stats.lastHit={...result,x:e.clientX-r.left,y:e.clientY-r.top,pointer:e.pointerType};
      change(result.key,canvas);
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
  window.addEventListener('resize',resize);
  function enable(on,intro=false){
    active=on&&!lost;
    if(!active){ waitFor(null);stop();return false; }
    if(intro){measure();if(startIntro())return true;}
    resize();return false;
  }
  if(lost)throw Error('Контекст недоступен');
  return {move,enable,resize,obs,ray,startIntro,finishIntro,finishMove};
}
