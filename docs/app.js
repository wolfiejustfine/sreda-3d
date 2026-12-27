(() => {
'use strict';
const $=q=>document.querySelector(q), $$=q=>Array.from(document.querySelectorAll(q));
const program=JSON.parse($('#data').textContent),{events,sessions}=program;
const F=SredaProgram, {day,date,duration,esc:safe}=F;
const available=()=>F.upcoming(sessions);
const isFamily=id=>!!byId(id)&&event(byId(id)).family;
const shows=predicate=>available().filter(a=>predicate(event(a)));
const lectures=()=>shows(e=>e.genre==='Лекция');
const families=()=>shows(e=>e.family);
const primary=rows=>F.feature(rows)?.id||'';
const lead=(page,prev='',age='')=>{
 const choices=page==='talk'?lectures():families().filter(q=>!age||event(q).age_min<=Number(age));
 return page==='family'&&choices.some(a=>a.id===prev)?prev:primary(choices);
};
const mark=F.stamp(program.meta.as_of);
const version=(()=>{let n=0;for(const c of $('#data').textContent)n=(Math.imul(n,31)+c.charCodeAt(0))|0;return n})();

const byId=id=>sessions.find(s=>s.id===id);
const event=s=>events.find(e=>e.id===s.event_id);
const week=s=>new Date(s.date_local+'T12:00:00+03:00').toLocaleDateString('ru-RU',{weekday:'long',timeZone:'Europe/Moscow'}).replace(/^./,c=>c.toUpperCase());
const icon=(key,k='')=>'<svg aria-hidden="true" class="'+k+'"><use href="#'+key+'"/></svg>';
const star=()=>icon('star','spark');
const btn=(id,act,text,css='',other='')=>'<button id="'+id+'" data-do="'+act+'" class="'+css+'" '+other+'>'+text+'</button>';
const entries=[
  ['afisha','Сцена','Афиша'],['cinema','Экран','Кино и театр в кино'],['talk','Микрофон','Лекции и встречи'],
  ['about','Стеллаж','О центре'],['family','Мастерская','Детям'],['tickets','Касса','Билеты'],['contact','Дверь','Контакты']
];
const listPages=['afisha','cinema','lectures','times'];
const root=$('#space'), body=document.body, route=$('#route'), main=$('#main'), canvas=$('#hall');
const motionPref=matchMedia('(prefers-reduced-motion: reduce)');
// The audio graph is created only inside a gesture. Cached audio is independent of route data.
const pref={
 get(key){try{return localStorage.getItem('sreda.'+key)==='1'}catch{return false}},
 set(key,value){try{localStorage.setItem('sreda.'+key,value?'1':'0')}catch{}}
};
const roomAudio=(()=>{
 const sources={hall:'assets/hall.wav',seat:'assets/seat.wav',projector:'assets/projector.wav',paper:'assets/paper.wav'};
 const Context=window.AudioContext||window.webkitAudioContext;
 const cache=new Map();
 let ctx=null,on=!!Context&&pref.get('sound'),intent=0,live=null,timer=0,queued='',occurrences=0,failures=0;
 let entitled=false,previous='',pose=null,latest=null,expired=0;
 // Anchor sounds to the existing second row, booth and worktable. Treat the
 // ticket like a prop held by the visitor, and keep the original stereo hall.
 const anchors={seat:[1.65,1.04,4.52],projector:[-2.20,3.01,8.52],paper:[3.84,1.46,10.96]};
 function locationOf(key,cam){
   if(key==='ticket')return [.22,-.31,-.54];
   if(!anchors[key])return [0,0,-1];
   // Do not play a new source from the previous room during the fade.
   if(!cam||Boolean(cam[7])!==(key==='paper'))return {seat:[1.65,-.95,3.8],paper:[-.72,-.44,-2.62],projector:[-2.20,1.58,2.48]}[key];
   const [x,y,z]=anchors[key],dx=x-cam[8],dz=z-cam[1],co=Math.cos(cam[7]),si=Math.sin(cam[7]);
   return [co*dx-si*dz,y-cam[0],si*dx+co*dz];
 }
 function spatial(bus,key,cam,snap){
   if(key==='hall')return;
   const [x,y,z]=locationOf(key,cam),d=Math.hypot(x,y,z),t=bus.ctx.currentTime;
   const amp=1/(1+.092*Math.max(0,d-.75)),cut=Math.min(13500,14700/(1+.14*d));
   const adjust=(param,value)=>snap?param.setValueAtTime(value,t):param.setTargetAtTime(value,t,.042);
   const p=bus.source;
   if(p.positionX){adjust(p.positionX,x);adjust(p.positionY,y);adjust(p.positionZ,z)}
   else p.setPosition(x,y,z);
   adjust(bus.range.gain,amp);
   adjust(bus.filter.frequency,cut);
   bus.xyz=[x,y,z];bus.distance=d;bus.dry=amp;
 }
 function graph(engine,key,b,dest,cam){
   const parts=[];
   const put=obj=>{parts.push(obj);return obj};
   const volume=v=>{const g=put(engine.createGain());g.gain.value=v;return g};
   const node=put(engine.createBufferSource()),env=volume(0),bus={ctx:engine,key,node,env,xyz:null};
   const total=volume(({hall:.61,seat:.91,projector:1.04,paper:1.06,ticket:1.12})[key]);
   const cleanup=()=>{for(const n of parts)n.disconnect()};
   bus.cleanup=cleanup;
   node.buffer=b;node.connect(env);total.connect(dest);
   if(key==='hall')env.connect(total);
   else{
     // A point source has no built-in stereo width. Fold its two input
     // channels down before spatialisation, then reflect from both walls.
     const mono=volume(1);
     mono.channelCount=1;mono.channelCountMode='explicit';env.connect(mono);
     const filter=bus.filter=put(engine.createBiquadFilter());
     filter.type='lowpass';filter.Q.value=-2;
     const dry=bus.range=volume(1);
     mono.connect(filter);filter.connect(dry);
     function position(){
       const n=put(engine.createPanner());n.panningModel='equalpower';
       n.distanceModel='inverse';n.rolloffFactor=0;return n;
     }
     const direct=bus.source=position();dry.connect(direct);direct.connect(total);
     spatial(bus,key,cam,true);
     // Reflected paths arrive later and carry less high-frequency energy.
     const short=key==='ticket'||key==='paper';
     for(const side of [-1,1]){
       const echo=put(engine.createDelay(.09)),wall=position(),soft=put(engine.createBiquadFilter());
       soft.type='lowpass';soft.frequency.value=side<0?3150:2350;soft.Q.value=-3;
       echo.delayTime.value=(side<0?.024:.042)*(short?.56:1);
       const wet=volume((side<0?.143:.104)*(short?.65:1));
       wall.setPosition(side*2.9,.45,-1.7);
       filter.connect(echo);echo.connect(soft);soft.connect(wet);wet.connect(wall);wall.connect(total);
     }
   }
   const offset=key==='ticket'?.187:0;
   const seconds=key==='ticket'?Math.min(.52,b.duration-offset):b.duration;
   bus.play=()=>{
     const t=engine.currentTime,gate=env.gain;
     gate.setValueAtTime(0,t);
     gate.linearRampToValueAtTime(1,t+(key==='ticket'?.009:.016));
     gate.setValueAtTime(1,t+seconds-(key==='ticket'?.102:.080));
     gate.linearRampToValueAtTime(0,t+seconds-.006);
     node.start(t,offset,seconds);
   };
   return bus;
 }
 function track(next){
   pose=next;
   if(live&&live.key!=='hall')spatial(live,live.key,next,false);
 }
 const report=()=>({on,ready:entitled,context:ctx?.state||'idle',current:live?.key||'',queued,starts:occurrences,failures,expired,
   loaded:[...cache.keys()],source:live?.xyz||null,distance:live?.distance||0,latest});
 function sync(){
  for(const el of $$('[data-do=sound]')){
   el.disabled=!Context;
   el.setAttribute('aria-checked',String(on));
   el.title=!Context?'Звук недоступен в этом браузере':on?'Выключить звук':'Включить звук';
  }
  body.dataset.sound=on?'on':'off';
 }
 function stop(now=false){
  clearTimeout(timer);intent++;queued='';
  if(live){
   const bus=live;live=null;
   const t=ctx.currentTime,g=bus.env.gain;
   if(g.cancelAndHoldAtTime)g.cancelAndHoldAtTime(t);
   else{const v=g.value;g.cancelScheduledValues(t);g.setValueAtTime(v,t)}
   g.linearRampToValueAtTime(0,t+.021);
   try{bus.node.stop(now?t:t+.025)}catch{}
   if(now)bus.cleanup();
  }
 }
 function block(message){
  stop(true);on=false;entitled=false;failures++;
  pref.set('sound',false);sync();
  $('#sound-message').textContent=message;
 }
 function unlock(){
  if(!on||document.hidden||!Context)return;
  try{
   if(!ctx)ctx=new Context();
   if(ctx.state!=='running')ctx.resume().catch(()=>{if(on&&!document.hidden)block('Разрешите звук в браузере и включите его снова.')});
   entitled=true;
  }catch{block('Браузер не разрешил воспроизведение звука.')}
 }
 async function load(src){
   if(src.startsWith('data:')){
     const raw=atob(src.slice(src.indexOf(',')+1)),bytes=new Uint8Array(raw.length);
     for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
     return bytes.buffer;
   }
   const r=await fetch(src,{credentials:'omit'});
   if(!r.ok)throw Error('audio');return r.arrayBuffer();
 }
 function buffer(key){
  if(!cache.has(key)){
   const promise=load(sources[key]).then(data=>ctx.decodeAudioData(data)).catch(e=>{cache.delete(key);throw e});
   cache.set(key,promise);
  }
  return cache.get(key);
 }
 // Once sound is allowed, prepare paper as soon as the ticket button is available.
 // A slow first download must not produce a late sound after closing the dialog.
 function prepareTicket(){
   if(on&&entitled&&ctx&&!document.hidden&&s.page==='card'&&$('#preview-choice')){
     buffer('paper').catch(()=>{});
   }
 }
 function play(key,delay=95,direct=false){
  stop();
  if(!on||!entitled||!key||document.hidden||!ctx)return;
  const stamp=intent,asked=performance.now();queued=key;
  const request=buffer(key==='ticket'?'paper':key);
  request.catch(()=>{}); // A cancelled gesture may leave a failed request behind.
  timer=setTimeout(async()=>{
   try{
    const b=await request;
    if(stamp!==intent||!on||document.hidden||!entitled)return;
    queued='';
    // Only an explicit switch-on may wait longer for a cold connection.
    // A changed intent, mute, blur or another room cancels the request above.
    const limit=direct?8000:key==='ticket'?420:1600;
    if(performance.now()-asked>limit||ctx.state!=='running'){expired++;return}
    const bus=graph(ctx,key,b,ctx.destination,flat||failed?null:pose);
    bus.node.onended=()=>{
      if(live===bus)live=null;
      setTimeout(bus.cleanup,68);
    };
    live=bus;bus.play();occurrences++;
    latest={key,source:bus.xyz,distance:bus.distance||0,wait:Math.round(performance.now()-asked)};
   }catch{if(stamp===intent)block('Не удалось воспроизвести звук. Зал доступен без звука.')}
  },delay);
 }
 function cue(){
  if(s.page==='menu'||s.page==='tour'||s.page==='seats')return '';
  return ({cinema:'projector',talk:'seat',family:'paper'})[climate()]||'hall';
 }
 function change(){
  const key=cue();
  if(!key){stop(true);previous='';return}
  if(previous!==key)play(key);
  prepareTicket();
  previous=key;
 }
 function toggle(){
  on=!on;pref.set('sound',on);sync();
  $('#sound-message').textContent=on?'Звук включён':'Звук выключен';
  if(on){unlock();play(cue()||'hall',35,true);prepareTicket()}
  else pause();
 }
 function pause(){
  stop(true);entitled=false;
  if(ctx&&ctx.state!=='closed')ctx.suspend().catch(()=>{});
 }
 function gesture(e){
  if(!e.isTrusted||!on||e.target.closest?.('[data-do=sound]'))return;
  if(!entitled||ctx?.state!=='running')unlock();
 }
 document.addEventListener('click',gesture,true);
 document.addEventListener('keydown',e=>{if(['Enter',' ','Escape','ArrowLeft','ArrowRight'].includes(e.key))gesture(e)},true);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
 window.addEventListener('pagehide',pause);
 window.addEventListener('blur',pause);
 return {sync,report,toggle,change,stop,track,ticket:()=>play('ticket',0),
  endTicket:()=>{if(queued==='ticket'||live?.key==='ticket')stop()}};
})();
let manualQuiet=pref.get('still');
let quiet=motionPref.matches||manualQuiet,flat=pref.get('flat'),failed='',view=null,loaded=false,busy=false;
const skip=$('#skip');
let replay=false;
const intro={phase:'off',progress:0,frames:0,starts:0,ms:0};
let cueStart=0;
function introControl(){
 skip.hidden=!(s.page==='home'&&!flat&&!failed&&!quiet&&['pending','playing'].includes(intro.phase));
 const again=$('#replay');
 if(again)again.hidden=quiet||!loaded||!!failed||flat;
}
function onIntro(t,n){
 if(intro.phase!=='playing')return;
 intro.progress=t;intro.frames=n;
 if(t===0)cueStart=performance.now();
 intro.ms=Math.round(performance.now()-cueStart);
 skip.style.setProperty('--t',String(t));
 if(t>=1)endIntro('ended',false);
}
function endIntro(reason,snap=true){
 if(!['pending','playing'].includes(intro.phase))return;
 const focused=document.activeElement===skip;
 intro.phase=reason;
 if(view)view.finishIntro(snap);
 planAir();
 introControl();
 if(focused&&s.page==='home')$('#start').focus({preventScroll:true});
}
function beginIntro(repeat){
 intro.phase='playing';planAir();intro.progress=0;intro.frames=0;intro.starts++;
 skip.style.setProperty('--t','0');introControl();
 if(!(repeat?view.startIntro():view.enable(true,true)))endIntro('off',false);
}
// One 51 s recording. No audio context or request before the visitor enables the guide.
const narrator=(()=>{
 const Context=window.AudioContext||window.webkitAudioContext;
 let engine,track,promise,source,enabled=false,detail='',count=0;
 function status(){return {enabled,speaking:!!source,ready:!!track,starts:count,loading:enabled&&!track}}
 function sync(){
  const button=$('#guide-voice');
  if(!button)return;
  button.setAttribute('aria-checked',String(enabled));
  button.title=enabled?'Выключить голос гида':'Включить голос гида';
  $('#voice-note').textContent=detail;
 }
 function stop(){
  if(!source)return;
  source.onended=null;
  try{source.stop()}catch{}
  source.disconnect();source=null;
 }
 function leave(){stop();enabled=false;detail='';if(engine)engine.suspend().catch(()=>{})}
 async function fetchTrack(){
  const uri='assets/guide.wav';
  let bytes;
  if(uri.startsWith('data:')){
   const raw=atob(uri.slice(uri.indexOf(',')+1));
   bytes=Uint8Array.from(raw,c=>c.charCodeAt(0)).buffer;
  }else{
   const response=await fetch(uri,{credentials:'omit'});
   if(!response.ok)throw Error('guide');
   bytes=await response.arrayBuffer();
  }
  const audio=await engine.decodeAudioData(bytes);
  if(audio.duration<50.9)throw Error('guide');
  return audio;
 }
 function failed(){
  if(!enabled)return;
  leave();detail='Запись недоступна. Экскурсия продолжается с субтитрами.';sync();
 }
 function start(part,offset){
  stop();
  if(!enabled||!track||document.hidden)return;
  try{
   const node=source=engine.createBufferSource();
   node.buffer=track;node.connect(engine.destination);
   node.onended=()=>{node.disconnect();if(source===node)source=null};
   node.start(0,s.stopIndex*17+offset/1000,Math.max(0,17-offset/1000));count++;
  }catch{failed()}
 }
 function toggle(){
  if(enabled){leave();sync();return false}
  enabled=true;
  try{
   if(!engine)engine=new Context();
   engine.resume().catch(failed);
   if(!track){
    detail='Загружаем голос гида…';
    if(!promise)promise=fetchTrack().then(data=>{track=data;detail='';sync()}).catch(()=>{promise=null;failed()});
   }
   sync();return true;
  }catch{failed();return false}
 }
 function sample(){
   if(!engine)engine=new Context();
   const unlock=engine.resume();
   if(!promise)promise=fetchTrack().then(data=>{track=data}).catch(err=>{promise=null;throw err});
   return Promise.all([unlock,promise]).then(()=>[engine,track]);
 }
 function rest(){if(engine&&!enabled)engine.suspend().catch(()=>{})}
 return {status,stop,start,sync,toggle,leave,sample,rest};
})();
// The three stops share one history entry. Changing stops never changes the chosen showing.
const chapters17=[
 {name:'Сцена',title:'У микрофона',material:'Металл',cam:'K2',text:'Взгляните на микрофон. В самом центре сияет маленькая звезда. Между блестящими полосками металла её легко пропустить. Запомните, как расходятся лучи. В мастерской мы встретим их снова.'},
 {name:'Мастерская',title:'Складки бумаги',material:'Бумага',cam:'F5',text:'На столе, рядом с лампой, стоит большая бумажная звезда. Посмотрите на сгибы. Свет ложится на одну грань, а соседняя остаётся в тени. Так у плоского листа появляется объём.'},
 {name:'Дверь',title:'Над дверью',material:'Дерево',cam:'F7',text:'А теперь посмотрите наверх. В узоре из дерева спряталась ещё одна звезда. А где вы видели первую? Вернитесь к микрофону или выберите сеанс в афише.'}
];
const tour=(()=>{
 const span=17000, total=3*span;
 let elapsed=0,playing=false,stamp=0,frame=0,shown=-1,revealed=false,waiting=false;
 const active=()=>s.page==='tour';
 const part=()=>chapters17[s.stopIndex];
 const time=v=>'0:'+String(Math.floor(v/1000)).padStart(2,'0');
 const report=()=>active()?{stop:s.stopIndex+1,elapsed,playing,waiting,revealed,voice:narrator.status()}:null;
 function locate(){
  const ring=$('#finder');
  if(!active()||!ring||!revealed)return;
  const {width:w,height:h}=$('.walkFrame').getBoundingClientRect();
  const i=s.stopIndex;
  let unit=[Math.min(h*1.13,w*1.24)/.746,Math.min(h/2.33,w/2.47),Math.min(h/3.26,w/2.63)][i];
  let x=w/2+[-.022,-.033,-.014][i]*unit;
  let y=h/2+[-.014,-.055,-.575][i]*unit;
  let d=[.101,.80,.52][i]*unit;
  if(body.dataset.mode==='flat'){
    const k=Math.max(h,w*900/850);
    x=w/2+[-.028,-.016,-.004][i]*k;
    y=h/2+[-.032,-.048,-.213][i]*k;
    d=[.146,.421,.176][i]*k;
  }
  Object.assign(ring.style,{width:Math.max(39,d)+'px',left:x+'px',top:y+'px'});
 }
 window.addEventListener('resize',locate);
 function html(){
  const q=byId(s.sel);
  return '<section class="walk" aria-label="Экскурсия «Три звезды»">'+
   '<div class="walkFrame"><div class="walkTop">'+btn('leave-walk','leave-walk',icon('cross')+'Выйти','','aria-label="Выйти из экскурсии"')+
   '<span>Среда</span>'+btn('guide-voice','guide-voice',icon('silent','mutedIcon')+icon('speaker','playingIcon')+'<span>Голос гида</span>','listen','role="switch" aria-label="Голос гида" aria-checked="false"')+'</div>'+
   '<div id="finder" hidden aria-hidden="true"></div>'+
   btn('reveal-star','reveal-star',icon('star')+'<span>Показать звезду</span>','','aria-pressed="false"')+'</div>'+
   '<div class="walkPaper scroll"><div class="walkName">'+star()+'Три звезды <span>Экскурсия</span></div>'+
   '<div class="walkStory" aria-live="polite" aria-atomic="true"><div id="substance"></div><h2 tabindex="-1"></h2><p id="subtitle"></p></div>'+
   '<div class="walkFoot"><div class="walkChapters" role="group" aria-label="Остановки">'+chapters17.map((o,i)=>btn('station-'+i,'station',o.name+'<i></i>','','data-id="'+i+'"')).join('')+'</div>'+
   '<div class="transport">'+btn('walk-prev','walk-prev',icon('next','back'),'','aria-label="Предыдущая остановка"')+
   btn('walk-pause','walk-pause','')+btn('walk-next','walk-next',icon('next'),'','aria-label="Следующая остановка"')+
   '<span class="time"><b></b> / 0:51</span></div><div class="walkLinks">'+
   (q?btn('walk-return','walk-return',icon('ticket')+'<span>К сеансу<br><b>'+day(q)+' · '+q.time_local+'</b></span>'):btn('walk-home','home',icon('arrow','back')+'В зал'))+
   btn('walk-poster','walk-poster','Афиша'+icon('arrow'),'pill')+'</div>'+
   '<div id="voice-note" role="status"></div></div></div></section>';
 }
 function display(){
  const i=s.stopIndex;
  $('#substance').textContent='0'+(i+1)+'   /   '+part().material;
  $('.walkStory h2').textContent=part().title;
  $('#subtitle').textContent=part().text;
  $$('.walkChapters button').forEach((b,j)=>b.setAttribute('aria-current',j===i?'step':'false'));
  $('#walk-prev').disabled=i===0;
  $('#walk-next').disabled=i===2;
  $('#reveal-star').setAttribute('aria-pressed',String(revealed));
  $('#reveal-star span').textContent=revealed?'Скрыть подсказку':'Показать звезду';
  $('#finder').hidden=!revealed;locate();
  const end=elapsed>=total;
  const title=end?'Сначала':playing?'Пауза':'Продолжить';
  const sw=$('#walk-pause');
  sw.innerHTML='<i class="'+(playing?'pauseMark':'playMark')+'"></i><span>'+title+'</span>';
  sw.setAttribute('aria-label',title);
  sw.title=title;
  narrator.sync();progress();
 }
 function progress(){
  for(let j=0;j<3;j++)$('#station-'+j+' i').style.transform='scaleX('+Math.min(1,Math.max(0,elapsed/span-j))+')';
  const label=time(elapsed);
  if($('.time b').textContent!==label)$('.time b').textContent=label;
 }
 function halt(){
  playing=false;waiting=false;cancelAnimationFrame(frame);frame=0;stamp=0;narrator.stop();
 }
 function pause(){
  if(!active()||!playing)return;
  halt();view?.finishMove();display();savePosition();
 }
 function savePosition(){
  s.at=Math.round(elapsed);
  if(owns(history.state))save();
 }
 function select(i,run,from=0){
  halt();s.stopIndex=i;elapsed=Math.min(total,i*span+from);revealed=false;shown=i;
  if(run&&elapsed===total){s.stopIndex=shown=0;elapsed=0}
  playing=run&&!document.hidden;
  waiting=playing;
  body.dataset.cam=camera();stillFrame();show3d();settle();display();pageTitle(false);
  savePosition();
  if(playing)frame=requestAnimationFrame(tick);
 }
 function tick(now){
  if(!active()||!playing)return;
  if(document.hidden){pause();return}
  if(waiting){
   if(narrator.status().loading||body.dataset.mode==='loading'||(body.dataset.mode==='live'&&view?.obs().running)){
    frame=requestAnimationFrame(tick);return;
   }
   waiting=false;stamp=now;narrator.start(part(),elapsed%span);
  }
  elapsed=Math.min(total,elapsed+Math.max(0,now-stamp));stamp=now;
  if(elapsed>=total){pause();return}
  if(elapsed>=(shown+1)*span){select(shown+1,true);return}
  const second=Math.floor(elapsed/1000);
  if(second!==Math.floor((s.at||0)/1000))s.at=Math.floor(elapsed);
  progress();frame=requestAnimationFrame(tick);
 }
 function enter(restore){
  const at=Math.min(total,Math.max(0,s.at||0));
  const index=Math.min(2,Math.floor(at/span));
  select(index,!restore&&at<total,at-index*span);
 }
 function exit(){
  halt();narrator.leave();shown=-1;revealed=false;
 }
 function act(action,el){
  if(!active())return false;
  switch(action){
   case 'leave-walk':pause();back();break;
   case 'walk-return':pause();if(s.previous==='card'&&s.depth&&s.originSid===s.sel)back();else go('card',el,s.sel);break;
   case 'walk-poster':pause();go('afisha',el,null,{jump:s.sel});break;
   case 'walk-prev':case 'walk-next':case 'station':{
    const j=action==='station'?Number(el.dataset.id):s.stopIndex+(action==='walk-next'?1:-1);
    if(j>=0&&j<3)select(j,playing||elapsed===total);
    if(el.disabled)$('#walk-pause').focus({preventScroll:true});
    break;
   }
   case 'walk-pause':
    if(playing)pause();
    else if(elapsed>=total)select(0,true);
    else{playing=true;waiting=true;stamp=0;display();frame=requestAnimationFrame(tick)}
    break;
   case 'reveal-star':revealed=!revealed;display();break;
   case 'guide-voice':if(narrator.toggle())select(s.stopIndex,playing);break;
   default:return false;
  }
  return true;
 }
 window.addEventListener('blur',pause);
 window.addEventListener('pagehide',pause);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
 return {html,enter,exit,pause,act,part,report,locate};
})();

// Home hover is a short preview. Explicit control captures only the visible
// stage. Outside the stage, navigation and native scrolling remain intact.
// A colour belongs to this visit. Only a deliberate selection carries to the seats.
let chosenTint=-1;
const lightDesk=(()=>{
 const iconLamp='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 4.5h11l1 8h-13zM10 2h4M7 16l-3 5m8-5v6m5-6 3 5"/></svg>';
 const gels=['Янтарный','Лунный','Розовый'];
 const tools=prefix=>'<div class="beamTools" id="'+prefix+'-desk" role="group" aria-label="Управление софитом">'+
   btn(prefix+'-beam','light-hand',iconLamp+'<span>Свет</span>','beamKey','aria-label="Управлять светом" aria-pressed="false" aria-expanded="false" aria-controls="'+prefix+'-colours" title="Управлять светом"')+
   '<div class="gels" id="'+prefix+'-colours" hidden>'+gels.map((label,i)=>
   btn(prefix+'-gel-'+i,'light-colour','<i></i>','gel','data-gel="'+i+'" aria-pressed="false" title="'+label+'" aria-label="'+label+' свет"')).join('')+'</div></div>';
 main.insertAdjacentHTML('beforeend',tools('home'));
 main.insertAdjacentHTML('beforebegin','<div id="beamPad" hidden><span aria-hidden="true">Ведите по сцене</span></div><div id="lamp-readout" role="status" class="sr"></div>');
 const pad=$('#beamPad');
 const clamp=n=>Math.min(1,Math.max(0,n));
 let manual=false,gel=0,u=.5,v=.52,id=null,raf=0,live=false;
 let last=0,gather=0,flare=0,phase=0,star=0,spray=0,dx=0,dy=0,alpha=0;
 const stage=()=>s.page==='stage';
 const owner=()=>$(stage()?'#show-desk':'#home-desk');
 const ready=()=>view&&loaded&&body.dataset.mode==='live'&&(stage()||s.page==='home'&&skip.hidden)&&!document.hidden;
 const info=()=>({manual,live,gel,u,v,star,spray,alpha,tracking:id!==null,animating:!!raf});
 function panel(){
   const bar=owner();
   if(!bar)return;
   body.dataset.desk=manual?'on':'off';
   pad.hidden=!manual;
   bar.querySelector('.gels').hidden=!manual;
   const key=bar.querySelector('.beamKey');
   key.setAttribute('aria-pressed',String(manual));key.setAttribute('aria-expanded',String(manual));
   const label=manual?'Вернуть автоматический свет':'Управлять светом';
   key.setAttribute('aria-label',label);key.title=label;
   key.innerHTML=manual?icon('cross')+'<span>Авто</span>':iconLamp+'<span>Свет</span>';
   bar.querySelectorAll('.gel').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===gel)));
 }
 function place(){
   if(!manual)return;
   const b=view?.lightBounds();
   if(!b){pad.hidden=true;return}
   pad.hidden=false;
   Object.assign(pad.style,{left:b.left+'px',top:b.top+'px',width:b.w+'px',height:b.h+'px'});
 }
 function push(moving){
   view?.directLight(live?{u,v,gel,alpha,phase,star,spray,dx,dy}:null,moving,stage()&&theatre.report().playing);
 }
 function end(draw=true){
   const was=live||manual;
   cancelAnimationFrame(raf);raf=0;id=null;manual=live=false;
   star=spray=alpha=phase=dx=dy=flare=last=0;
   pad.hidden=true;body.dataset.desk='off';
   if(was){
     panel();
     if(draw)push(false);
     $('#lamp-readout').textContent='';
   }
 }
 function advance(now){
   raf=0;
   if(!live||!ready()){end(false);return}
   const age=Math.max(0,now-last),burst=Math.max(0,now-flare);
   const easing=n=>{const x=clamp(n);return x*x*(3-2*x)};
   alpha=manual?1:1-easing((age-1120)/490);
   if(alpha===0){end();return}
   spray=flare?(1-easing(burst/555)):0;
   star=quiet?0:easing((now-gather-80)/530)*(1-spray);
   if(!quiet)phase=now/1000;
   const moving=!quiet&&(!manual||age<640||spray>0);
   push(moving);
   if(moving&&live)raf=requestAnimationFrame(advance);
 }
 function schedule(){
   if(!raf)raf=requestAnimationFrame(advance);
 }
 function aim(a,b,burst=true){
   const now=performance.now(),h=clamp(a),k=clamp(b);
   const vx=(h-u)*1.95,vy=v-k,distance=Math.hypot(vx,vy);
   if(!live)gather=now;
   if(live&&!quiet&&burst&&distance>.014&&distance/Math.max(12,now-last)>.0022){
     gather=flare=now;dx=vx/distance;dy=vy/distance;
   }
   u=h;v=k;last=now;live=true;alpha=1;
   schedule();
 }
 function track(e){
   const bounds=view?.lightBounds();
   if(!bounds)return;
   const r=canvas.getBoundingClientRect();
   const x=(e.clientX-r.left-bounds.left)/bounds.w;
   const y=(e.clientY-r.top-bounds.top)/bounds.h;
   if(!manual&&(x<0||x>1||y<0||y>1))return;
   if(manual)pad.firstChild.hidden=true;
   aim(x,y);
 }
 canvas.addEventListener('pointermove',e=>{
   if(!manual&&!quiet&&s.page==='home'&&ready()&&e.pointerType==='mouse'&&!e.buttons)track(e);
 });
 pad.addEventListener('pointerdown',e=>{
   if(!manual||!e.isPrimary||e.button!==0||id!==null)return;
   id=e.pointerId;pad.setPointerCapture(id);track(e);
 });
 pad.addEventListener('pointermove',e=>{
   if(manual&&(id===e.pointerId||e.pointerType==='mouse'&&id===null))track(e);
 });
 pad.addEventListener('pointerup',e=>{if(id===e.pointerId){track(e);id=null}});
 for(const name of ['pointercancel','lostpointercapture'])pad.addEventListener(name,e=>{if(id===e.pointerId)id=null});
 function announce(){
   $('#lamp-readout').textContent=gels[gel]+' свет. По горизонтали '+Math.round(u*100)+'%, по вертикали '+Math.round(v*100)+'% от верха.';
 }
 function act(action,el){
   if(action!=='light-hand'&&action!=='light-colour')return false;
   if(!ready())return true;
   if(action==='light-hand'&&manual){chosenTint=-1;end();return true}
   if(action==='light-hand'){
     if(!view.lightBounds())view.finishMove();
     if(!view.lightBounds())return true;
     hover(null);
     manual=true;live=false;flare=0;gel=0;chosenTint=gel;pad.firstChild.hidden=false;panel();place();
     aim(stage()?.42:.34,stage()?.48:.62,false);
     $('#lamp-readout').textContent='Ведите по сцене пальцем, мышью или стрелками. Escape вернёт автоматический свет.';
   }else if(manual){
     gel=Number(el.dataset.gel);chosenTint=gel;panel();announce();schedule();
   }
   return true;
 }
 document.addEventListener('keydown',e=>{
   if(!manual||e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey)return;
   if(e.key==='Escape'){
     e.preventDefault();chosenTint=-1;end();owner()?.querySelector('.beamKey').focus({preventScroll:true});return;
   }
   if(e.target.matches('input,select,textarea')||e.target.closest('.playCues,.playTransport'))return;
   const axis={ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
   if(!axis)return;
   e.preventDefault();pad.firstChild.hidden=true;const step=e.shiftKey?.1:.035;
   aim(u+axis[0]*step,v+axis[1]*step*1.6,false);
   announce();
 },true);
 function freeze(){
   id=null;
   if(!manual){end();return}
   cancelAnimationFrame(raf);raf=0;flare=spray=0;star=quiet?0:1;push(false);
 }
 window.addEventListener('blur',freeze);window.addEventListener('pagehide',freeze);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)freeze()});
 window.addEventListener('resize',()=>{if(manual){id=null;requestAnimationFrame(()=>requestAnimationFrame(place))}});
 function sync(){
    if(!live)return;
    if(!ready()){end(false);return}
    if(quiet)freeze();
    place();
 }
 // Restore only the steady spot. A pointer capture or a particle burst
 // belongs to the old gesture and must never be replayed by navigation.
 function bookmark(){return manual?{gel,u,v,phase}:null}
 function recall(spot){
   if(!spot||!ready()||!stage()||!Number.isInteger(spot.gel)||!gels[spot.gel]||
      !Number.isFinite(spot.u)||!Number.isFinite(spot.v))return;
   gel=spot.gel;chosenTint=gel;u=clamp(spot.u);v=clamp(spot.v);
   phase=!quiet&&Number.isFinite(spot.phase)?spot.phase:0;
   manual=live=true;alpha=1;star=quiet?0:1;gather=performance.now()-640;
   pad.firstChild.hidden=true;panel();place();push(false);announce();
 }
 return {info,tools,sync,act,end,place,bookmark,recall};
})();

// One finite performance. The same three stops also work as an illustrated
// programme when WebGL is unavailable. No second canvas, audio or timer.
const theatre=(()=>{
 const duration=15,unfolded=3.08;
 let grip=null,returnSpot=null;
 const cues=[
   [0,'Занавес','Два софита освещают складки красного занавеса.','assets/play-curtain.webp'],
   [5.8,'Парусник','Белый парусник выходит в море на фоне закатного солнца.','assets/play-sail.webp'],
   [13.4,'Маяк','Опускаются звёзды и месяц. Маяк на скале освещает парусник.','assets/play-beacon.webp']
 ];
 const prints=['assets/beacon-amber.webp','assets/beacon-moon.webp','assets/beacon-rose.webp'];
 function flatPalette(){
   const picker=$('#flat-tones');picker.hidden=mode!=='flat'||cue!==2;
   if(picker.hidden)return;
   for(const b of picker.children)b.setAttribute('aria-pressed',String(Number(b.dataset.tint)===chosenTint));
   const src=prints[chosenTint]||cues[2][3];
   const image=$('#play-print');
   if(image.getAttribute('src')!==src)image.src=src;
   image.alt=cues[2][2]+' '+picker.querySelector('[aria-pressed=true]').title+'.';
 }
 let active=false,playing=false,position=0,frame=0,epoch=0,mode='',cue=-1,automatic=false;
 const time=x=>'0:'+String(Math.floor(x)).padStart(2,'0');
 function html(){
   return '<section class="performance" aria-labelledby="play-name">'+
     '<div class="playHead">'+btn('return-stage','home',icon('arrow','back')+'В зал')+
     '<h2 id="play-name" tabindex="-1">Бумажное море</h2>'+btn('poster-stage','afisha','Афиша'+icon('arrow'))+'</div>'+
     '<div class="playWindow" role="img"><span class="tug-note" hidden>Потяните занавес в сторону</span><img id="play-print" hidden alt=""></div>'+
     '<div class="playDesk"><div class="playConsole">'+
     '<div class="showLine"><div class="lampRow">'+lightDesk.tools('show')+
     '<div id="flat-tones" class="beamTools" role="group" aria-label="Свет маяка" hidden>'+['Авторский свет','Янтарный свет','Лунный свет','Розовый свет'].map((label,i)=>btn('print-tone-'+i,'print-tone',i?'<i></i>':'Авто',i?'gel':'toneAuto','data-tint="'+(i-1)+'" data-gel="'+(i-1)+'" title="'+label+'" aria-label="'+label+'"')).join('')+'</div>'+'<div class="showLabel">'+star()+'<span>Живая сцена</span></div></div>'+
     '<div role="group" class="playCues" aria-label="Выбор картины">'+
     cues.map((c,i)=>btn('cue-'+i,'cue',c[1],'','data-no="'+i+'"')).join('')+'</div></div>'+
     '<div class="playTransport">'+btn('curtain-go','perform','Начать')+
     '<input id="play-time" type="range" min="0" max="15" step="0.05" value="0" aria-label="Ход спектакля">'+
     '<span class="timeCode" aria-hidden="true"><b id="play-now">0:00</b> / 0:15</span>'+
     btn('rewind-stage','rewind','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10a8.4 8.4 0 1 1 1.8 7M4 4v6h6"/></svg>','','aria-label="Сначала" title="Сначала"')+'</div>'+
     '<div class="printsOnly">Три картины спектакля · Без 3D</div><div id="play-status" class="sr" role="status"></div></div></div></section>';
 }
 function display(force=false){
   const index=position<2.1?0:position<8.64?1:2;
   if(force||index!==cue){
     cue=index;
     const c=cues[cue];
     $$('.playCues button').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===cue)));
     $('.playWindow').setAttribute('aria-label',c[2]);
     const photo=$('#play-print');photo.hidden=mode!=='flat';
     if(!photo.hidden&&cue!==2){photo.src=c[3];photo.alt=c[2]}
     flatPalette();
   }
   const canPull=mode==='live'&&(!!grip||position<unfolded);
   $('.playWindow').classList.toggle('movable',canPull);
   $('.tug-note').hidden=!canPull||!!grip||playing||position>.5;
   const field=$('#play-time');
   field.value=position;field.style.setProperty('--pos',position/duration*100+'%');
   const now=time(position);
   if($('#play-now').textContent!==now)$('#play-now').textContent=now;
   field.setAttribute('aria-valuetext',now+' из 0:15');
   if(force){
     const label=playing?'Пауза':position===duration?'Повторить':position===0?'Начать':'Продолжить';
     showLink($('#poster-stage'),mode==='flat'?cue===2:position===duration);
     const run=$('#curtain-go');run.disabled=mode!=='live';
     run.innerHTML='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="'+(playing?'M4 3h4v14H4zM12 3h4v14h-4z':'M4 2l13 8-13 8z')+'"/></svg>'+label;
     $('#play-status').textContent=playing?'Идёт спектакль':position===duration?'Конец спектакля. Повторить или '+$('#poster-stage').getAttribute('aria-label'):cues[cue][2];
   }
 }
 function render(force=false){
   display(force);
   if(mode==='live')view.perform(position,playing||!!grip);
 }
 function tick(stamp){
   if(!active||!playing)return;
   if(!epoch)epoch=stamp-position*1000;
   position=Math.min(duration,Math.max(0,(stamp-epoch)/1000));
   if(position===duration){pause();return}
   render();
   if(playing)frame=requestAnimationFrame(tick);
 }
 function pause(){
   automatic=false;
   if(!playing&&!grip)return;
   grip=null;
   playing=false;cancelAnimationFrame(frame);render(true);
 }
 function play(){
   if(!active||mode!=='live'||document.hidden)return;
   grip=null;cancelAnimationFrame(frame);
   if(position===duration)position=0;
   epoch=0;playing=true;render(true);
   if(playing)frame=requestAnimationFrame(tick);
 }
 function seek(next){
   grip=null;automatic=false;cancelAnimationFrame(frame);playing=false;
   position=Math.max(0,Math.min(duration,next));
   render(true);
 }
 function sync(){
   if(!active)return;
   if(mode!==body.dataset.mode){
     mode=body.dataset.mode;
     if(mode==='flat'){
       grip=null;automatic=false;playing=false;cancelAnimationFrame(frame);
       if(cue>=0)position=cues[cue][0];
     }
     if(mode==='live'&&automatic&&!quiet&&!document.hidden)play();
     else render(true);
   }
   if(returnSpot&&mode==='live'&&!document.hidden){
     const spot=returnSpot;returnSpot=null;lightDesk.recall(spot);
   }
   if(quiet&&automatic)pause();
 }
 // The cloth itself is a second handle for the first 3.08 seconds.
 // Releasing either leaf holds the exact pose, even with reduced motion.
 function connectCloth(){
   const cloth=$('.playWindow');
   cloth.addEventListener('pointerdown',e=>{
     if(e.button!==0||!e.isPrimary||grip||position>=unfolded||mode!=='live')return;
     const r=cloth.getBoundingClientRect();
     const scale=Math.min(r.width/7.6,r.height/4.59);
     if(Math.abs(e.clientY-r.y-r.height/2)>2.58*scale||Math.abs(e.clientX-r.x-r.width/2)>4.12*scale)return;
     cloth.setPointerCapture(e.pointerId);
     grip={id:e.pointerId,x:e.clientX,scale:2.23*scale,at:position,dir:0};
     automatic=playing=false;cancelAnimationFrame(frame);
     display(true);
   });
   function drag(e){
     if(!grip||grip.id!==e.pointerId)return;
     const dx=e.clientX-grip.x;
     if(!grip.dir&&Math.abs(dx)<3)return;
     if(!grip.dir)grip.dir=Math.sign(dx);
     position=Math.max(0,Math.min(unfolded,grip.at+dx*grip.dir*unfolded/grip.scale));
   }
   cloth.addEventListener('pointermove',e=>{
     if(!grip||grip.id!==e.pointerId)return;
     drag(e);cancelAnimationFrame(frame);
     frame=requestAnimationFrame(()=>{if(active&&grip)render()});
   });
   cloth.addEventListener('pointerup',e=>{if(grip?.id===e.pointerId){drag(e);pause()}});
   for(const name of ['pointercancel','lostpointercapture']){
     cloth.addEventListener(name,e=>{if(grip?.id===e.pointerId)pause()});
   }
 }
 function bookmark(){return {time:position,spot:lightDesk.bookmark()||returnSpot}}
 function enter(hold){
   active=true;
   position=hold?hold.time:quiet||body.dataset.mode==='flat'?cues[1][0]:0;
   returnSpot=hold?.spot||null;
   automatic=!hold&&!quiet&&!document.hidden;mode='';cue=-1;
   connectCloth();
   $('#play-time').addEventListener('input',e=>seek(e.target.valueAsNumber));
   sync();
 }
 function exit(){grip=returnSpot=null;active=playing=automatic=false;cancelAnimationFrame(frame);mode=''}
 function act(action,el){
   if(!active)return false;
   if(action==='print-tone'&&mode==='flat'&&cue===2){chosenTint=Number(el.dataset.tint);flatPalette()}
   else if(action==='perform'){automatic=false;if(playing)pause();else play()}
   else if(action==='rewind'){seek(0);play()}
   else if(action==='cue')seek(cues[Number(el.dataset.no)][0]);
   else return false;
   return true;
 }
 document.addEventListener('keydown',e=>{
   if(!active||e.defaultPrevented||e.metaKey||e.altKey||e.ctrlKey||(e.target.matches('input')&&e.key!==' '))return;
   if(e.key===' '&&!e.target.closest('button')&&mode==='live'){
     e.preventDefault();if(!e.repeat)$('#curtain-go').click();
   }else if(['ArrowRight','ArrowLeft'].includes(e.key)){
     e.preventDefault();if(!e.repeat)seek(cues[(cue+(e.key==='ArrowRight'?1:2))%3][0]);
   }
 });
 window.addEventListener('blur',pause);window.addEventListener('pagehide',pause);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();else if(returnSpot)sync()});
 return {html,enter,exit,sync,act,pause,bookmark,report:()=>({active,playing,position,mode,cue})};
})();

const timings={afisha:null,first3d:null,instances:0};
// The artwork is a separate control. The original row still opens the exact session.
const playbill=(()=>{
 const duration=8;
 const poses={winter:2.08,puppet:2.5,arc:5.7,paper:6.7,painting:5.52,language:4.4,road:2.52,calm:3.64,opening:5.7};
 const symbols={
   play:'M6 4L21 12L6 20Z',pause:'M5 4H10V20H5ZM14 4H19V20H14Z',
   replay:'M3 4v7h7L7 8a7 7 0 1 1-1 8l-3 1a10 10 0 1 0 2-11Z'
 };
 let show=null,token=0,frame=0,delay=0,hoverWait=0,observer=null;
 const valid=e=>Object.hasOwn(poses,e.motif);
 const glyph=phase=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+symbols[phase]+'"/></svg>';
 function row(mark,q,e){
   if(s.page!=='afisha'||!valid(e))return mark;
   const label='Оживить афишу «'+e.title+'», '+F.full(q);
   return '<div class="billRow" data-sid="'+q.id+'">'+mark+
    btn('clip-'+q.id,'clip','<i>'+glyph('play')+'</i>','clipKey','hidden data-id="'+q.id+'" aria-label="'+safe(label)+'" title="Оживить афишу"')+'</div>';
 }
 function info(){
   return show?{id:show.q.id,motif:show.motif,time:show.t,playing:show.playing,frames:show.frames,duration,source:show.source}:null;
 }
 function stop(){
   clearTimeout(delay);clearTimeout(hoverWait);cancelAnimationFrame(frame);frame=0;
   if(show)show.playing=false;
 }
 function leave(){
   ++token;stop();observer?.disconnect();observer=null;show=null;
   delete body.dataset.mini;
 }
 function update(){
   const a=show;
   if(!a)return;
   const end=a.t>=duration;
   const text=a.playing?'Пауза':end?'Повторить':a.source==='still'?'Смотреть':'Продолжить';
   const label=text+' · '+event(a.q).title;
   a.key.innerHTML=glyph(a.playing?'pause':end?'replay':'play');
   a.mount.querySelector('#bill-toggle').setAttribute('aria-label',label);a.key.setAttribute('aria-label',label);a.key.title=label+' · ← → перемотка';
   a.mount.dataset.play=a.playing?'on':'off';
 }
 function paintFrame(){
   const a=show;
   a.draw(a.motif,a.t);
   a.frames++;
   a.progress.style.transform='scaleX('+(a.source==='still'?0:a.t/duration)+')';
   const n=a.source==='still'?0:Math.floor(a.t);
   if(a.sec!==n){a.sec=n;a.now.textContent='0:0'+n}
 }
 function pause(){
   stop();update();
 }
 function loop(now){
   const a=show;
   if(!a?.playing)return;
   if(document.hidden){pause();return}
   if(a.start===null)a.start=now-a.t*1000;
   a.t=Math.min(duration,Math.max(0,(now-a.start)/1000));
   if(now-a.last>=32||a.t===duration){paintFrame();a.last=now}
   if(a.t===duration){pause();return}
   frame=requestAnimationFrame(loop);
 }
 function play(){
   if(!show||document.hidden)return;
   stop();
   if(show.t>=duration||show.source==='still')show.t=0;
   if(show.source==='still')show.source='explicit';
   show.start=null;show.last=-100;show.playing=true;
   update();frame=requestAnimationFrame(loop);
 }
 function select(id,source){
   const a=show,q=byId(id),key=$('#clip-'+id);
   if(!a||!q||!key)return;
   stop();
   const e=event(q);
   a.mount.dataset.motif=e.motif;
   a.q=q;a.source=source;a.motif=e.motif;
   a.t=source==='still'?poses[e.motif]:0;
   a.mount.querySelector('.billTitle').textContent=e.title;
   a.mount.querySelector('.billDate').textContent=day(q)+' · '+q.time_local;
   const link=a.mount.querySelector('#bill-session');
   link.dataset.id=id;link.setAttribute('aria-label','Открыть сеанс «'+e.title+'», '+F.full(q));link.title=e.title;
   a.canvas.setAttribute('aria-label','Миниатюра «'+e.title+'»');
   for(const b of $$('.billRow')){
     const chosen=b.dataset.sid===id;
     b.classList.toggle('onAir',chosen);
     const k=b.querySelector('.clipKey');
     if(chosen)k.setAttribute('aria-current','true');else k.removeAttribute('aria-current');
   }
   paintFrame();update();
   if(source!=='still')play();
 }
 function act(action,el){
   if(!show)return false;
   if(action==='clip'){select(el.dataset.id,'explicit');return true}
   if(action==='reel-toggle'){show.playing?pause():play();return true}
   return false;
 }
 function layout(){
   if(!show)return;
   const a=show,area=a.mount.getBoundingClientRect();
   const w=area.width,h=area.height,mobile=innerWidth<=760;
   if(w<5||h<5)return;
   const compact=h<=490&&!mobile;
   const head=mobile?48:h<=670?60:98,foot=mobile?4:h<=670?68:Math.min(125,h*.15);
   const free=h-head-foot;
   const width=mobile?Math.max(98,Math.min(w-112,free*960/520)):Math.max(110,Math.min(w*.76,(free-(compact?20:95))*960/520));
   const height=width*520/960;
   const top=mobile?head+(free-height)*.5:head+Math.max(3,free*.49-height*.5-Math.min(width*.085,49));
   Object.assign(a.window.style,{top:top+'px',width:width+'px',height:height+'px'});
   a.mount.classList.toggle('shortBill',compact);
   const scale=Math.min(1.6,window.devicePixelRatio||1);
   const size=Math.max(360,Math.min(1440,Math.round(width*scale)));
   if(size!==a.canvas.width){a.canvas.width=size;a.canvas.height=Math.round(size*520/960);paintFrame()}
 }
 function bindScrub(a){
   const el=a.mount.querySelector('#bill-toggle');
   const help='Проведите по картинке для перемотки. Стрелки на кнопке воспроизведения меняют время.';
   el.title=help;
   a.key.setAttribute('aria-description',help);
   a.key.setAttribute('aria-keyshortcuts','ArrowLeft ArrowRight Home End');
   let grip=null,suppress=false;
   function seek(t){
     if(show!==a)return;
     stop();a.source='scrub';a.t=Math.max(0,Math.min(duration,t));
     paintFrame();update();
   }
   function track(e){
     if(!grip||grip.id!==e.pointerId)return;
     if(!grip.moved&&Math.abs(e.clientX-grip.x)<6)return;
     grip.moved=true;
     seek(duration*(e.clientX-grip.left)/grip.width);
   }
   el.addEventListener('pointerdown',e=>{
     if(e.button!==0||!e.isPrimary||grip)return;
     const r=el.getBoundingClientRect();
     suppress=false;grip={id:e.pointerId,x:e.clientX,left:r.left,width:r.width};
     el.setPointerCapture(e.pointerId);
   });
   el.addEventListener('pointermove',track);
   el.addEventListener('pointerup',e=>{
     if(grip?.id!==e.pointerId)return;
     track(e);suppress=!!grip.moved;grip=null;
   });
   for(const name of ['pointercancel','lostpointercapture'])el.addEventListener(name,e=>{if(grip?.id===e.pointerId)grip=null});
   el.addEventListener('click',e=>{
     if(suppress&&e.detail){e.preventDefault();e.stopPropagation()}
     suppress=false;
   });
   a.key.addEventListener('keydown',e=>{
     if(e.altKey||e.ctrlKey||e.metaKey)return;
     const next={ArrowLeft:a.t-.5,ArrowRight:a.t+.5,Home:0,End:duration}[e.key];
     if(next!==undefined){e.preventDefault();seek(next)}
   });
 }
 async function enter(){
   if(s.page!=='afisha'||!$('.billRow'))return;
   const serial=++token;
   let makeReel;
   try{({makeReel}=await import('./reels.js?v=184'))}catch{return}
   if(serial!==token)return;
   const mount=document.createElement('section');mount.id='playbill';
   mount.setAttribute('aria-label','Живая афиша');
   mount.innerHTML='<div class="billWindow">'+
    btn('bill-toggle','reel-toggle','<canvas role="img"></canvas><i class="billProgress"></i>','billPicture','tabindex="-1"')+
    '<div class="billInfo">'+btn('bill-control','reel-toggle','','billKey')+
    btn('bill-session','card','<span><small class="billDate"></small><b class="billTitle"></b></span>'+icon('arrow'),'billLink')+
    '<span class="billClock" aria-hidden="true"><span>0:00</span> / 0:08</span></div></div>';
   const art=mount.querySelector('canvas'),windowEl=mount.firstElementChild;
   let draw;
   try{draw=makeReel(art)}catch{return}
   route.prepend(mount);
   body.dataset.mini='ready';
   const first=$('.billRow').dataset.sid;
   const previous=s.sel||s.focus?.replace(/^(row|clip)-/,'');
   const initial=$$('.billRow').some(el=>el.dataset.sid===previous)?previous:first;
   const q=byId(initial);
   show={q,motif:event(q).motif,t:0,canvas:art,draw,mount,window:windowEl,key:mount.querySelector('#bill-control'),
     progress:mount.querySelector('.billProgress'),now:mount.querySelector('.billClock span'),frames:0};
   $$('.clipKey').forEach(el=>{el.hidden=false});
   bindScrub(show);select(initial,'still');layout();
   if(window.ResizeObserver){observer=new ResizeObserver(layout);observer.observe(mount)}
   for(const item of $$('.billRow')){
     item.addEventListener('pointerenter',ev=>{
       clearTimeout(hoverWait);
       if(quiet||ev.pointerType!=='mouse'||!show||item.dataset.sid===show.q.id)return;
       hoverWait=setTimeout(()=>{
         if(serial===token&&item.matches(':hover')&&!quiet&&!document.hidden)select(item.dataset.sid,'hover');
       },280);
     });
     item.addEventListener('pointerleave',()=>clearTimeout(hoverWait));
   }
   if(!quiet&&!document.hidden)delay=setTimeout(()=>{
     if(serial===token&&show.source==='still'&&!quiet&&!document.hidden)select(initial,'auto');
   },480);
 }
 let lastQuiet=false;
 function sync(){if(quiet&&!lastQuiet&&show?.playing)pause();lastQuiet=quiet}
 function suspend(){if(show)pause()}
 window.addEventListener('resize',layout);
 window.addEventListener('blur',suspend);
 window.addEventListener('pagehide',suspend);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()});
 return {row,act,enter,leave,info,sync};
})();

// Вид из зала. Seat ids are model instance indices, never checkout data.
const seating=(()=>{
 const presets=[2,20,45],labels=['У сцены','В середине','Сзади'];
 const chair='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 10V6Q5 3 8 3H16Q19 3 19 6V10M5 19v2m14-2v2"/><path d="M6 14v-2a2 2 0 0 0-4 0v4q0 3 3 3h14q3 0 3-3v-4a2 2 0 0 0-4 0v2Z"/></svg>';
 const playIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5L20 12 6 20.5Z" fill="currentColor"/></svg>';
 const pauseIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14" stroke-width="4"/></svg>';
 const micArt=['assets/mic-near.webp','assets/mic-middle.webp','assets/mic-far.webp'];
 const flatArt=['assets/seat-near.webp','assets/seat-middle.webp','assets/seat-far.webp'];
 const open=()=>s.page==='seats';
 const available=id=>Number.isInteger(id)&&id>=0&&id<50&&id!==11&&id!==13;
 const row=id=>1+Math.floor(id/10);
 const column=id=>id%2?6+Math.floor(id%10/2):5-id%10/2;
 const title=id=>'Ряд '+row(id)+' · место '+column(id);
 const current=()=>available(s.chair)?s.chair:45;
 const flatView=()=>body.dataset.mode==='flat';
 let detail=false,listenerPose=null;
 let t=5.8,played=false,playing=false,stamp=0,frame=0,active=false,reading=false,speaking=false;
 let waiting=false,token=0,sound=null,dsp=null,notice='';
 const index=()=>flatView()?presets[(row(current())-1)>>1]:current();
 const info=()=>open()?{id:index(),row:row(index()),column:column(index()),time:t,playing,reading,speaking,waiting,dsp,notice,detail}:null;
 function dots(id){
   let a='<svg class="planSign" viewBox="0 0 88 47" aria-hidden="true"><path d="M19 4Q44 -1 69 4" stroke-width="2"/>';
   for(let i=0;i<50;i++){
     const x=4+(column(i)-1)*8+(i%2)*8,y=11+(row(i)-1)*8;
     a+='<circle cx="'+x+'" cy="'+y+'" r="'+(i===id?3.7:2.48)+'" fill="'+(i===id?'#ffe5a8':available(i)?'#a88262':'#583b33')+'" stroke="none"/>';
   }
   return a+'</svg>';
 }
 function map(){
   const block=[8,6,4,2,0,1,3,5,7,9];
   let out='';
   for(let j=0;j<5;j++){
     out+='<div class="seatRow">';
     for(const k of block){
       const id=j*10+k;
       if(k===1)out+='<span aria-hidden="true">'+(j+1)+'</span>';
       out+=btn('chair-'+id,'sit',chair,'seatDot','data-chair="'+id+'" title="'+title(id)+'" aria-label="'+title(id)+(available(id)?'':' · сидит зритель')+'"'+(available(id)?'':' disabled'));
     }
     out+='</div>';
   }
   return '<dialog id="seat-map" aria-labelledby="seat-map-title"><div class="seatMapHead"><h2 id="seat-map-title">Схема зала</h2>'+
      btn('map-return','map-close',icon('cross'),'','aria-label="Закрыть схему"')+'</div>'+
      '<p>Выберите кресло, чтобы увидеть сцену с этого места.</p><div class="seatArch">Сцена</div>'+out+
      '<div class="seatLegend"><span>Ваше место</span><span>Зрители</span></div><p class="seatDemo">Виртуальный зал · Без бронирования</p></dialog>';
 }
 function html(){
   return '<section class="boxSeats"><header class="seatHead">'+btn('seat-back','back',icon('arrow','back')+'Назад')+
    '<h2 tabindex="-1">Вид из зала<small>Без бронирования</small></h2>'+btn('seat-poster','poster','Афиша'+icon('arrow'))+'</header>'+
    '<div class="seatWindow"><img id="seat-print" hidden alt="">'+
    btn('seat-star','seat-star',star()+'<span>Рассмотреть звезду</span>','seatStar','aria-pressed="false"')+
    '<div id="seat-caption" hidden></div></div>'+
    '<div class="seatBottom"><div class="seatActions">'+
    btn('seat-show','seat-show','','seatPlay')+btn('seat-guide','seat-guide','','seatVoice')+'</div>'+
    '<div class="seatRail">'+btn('seat-plan','seat-map','','seatPlan','aria-haspopup="dialog" aria-controls="seat-map"')+
    '<div class="seatPresets" role="group" aria-label="Три ракурса">'+presets.map((id,i)=>btn('seat-view-'+i,'sit',
    '<small>Ряд '+row(id)+'</small><span>'+labels[i]+'</span>','seatPreset','data-chair="'+id+'"')).join('')+'</div>'+
    '<div class="seatInfo"><b>Сравните звучание</b><span>Акустика смоделирована</span></div></div>'+
    '<div id="seat-status" class="sr" role="status"></div></div>'+map()+'</section>';
 }
 function update(){
   if(!active||!open())return;
   const id=index(),fallback=flatView();
   const b=$('#seat-plan');
   b.innerHTML=dots(id)+'<span><b>'+title(id)+'</b><small>Схема зала '+icon('next')+'</small></span>';
   b.disabled=fallback;
   $$('.seatPreset,.seatDot').forEach(el=>el.setAttribute('aria-pressed',String(Number(el.dataset.chair)===id)));
   showLink($('#seat-poster'),!fallback&&played&&!reading&&t>=15);
   const go=$('#seat-show'),talk=$('#seat-guide');
   talk.disabled=!loaded&&!fallback;go.hidden=fallback;go.disabled=!loaded;go.setAttribute("aria-label",playing?"Пауза":reading||!played?"Смотреть спектакль «Бумажное море»":t>=15?"Повторить спектакль":"Продолжить спектакль");
   go.innerHTML=playing?pauseIcon+'Пауза':playIcon+(reading||!played?'Спектакль':t>=15?'Повторить':'Продолжить');
   go.setAttribute('aria-pressed',String(playing));
   talk.innerHTML=(speaking||waiting?icon('silent'):icon('speaker'))+(waiting?'Загрузка…':speaking?'Остановить':'Голос гида');
   talk.setAttribute("aria-label",speaking||waiting?"Остановить голос гида":"Послушать голос гида");talk.setAttribute("aria-pressed",String(speaking||waiting));
   const zoom=$('#seat-star');
   zoom.disabled=!loaded&&!fallback;
   zoom.setAttribute('aria-pressed',String(detail));
   zoom.querySelector('span').textContent=detail?'Вернуться в кресло':'Рассмотреть звезду';
   zoom.closest('.seatWindow').classList.toggle('hasDetail',detail);
   const img=$('#seat-print');
   img.hidden=!fallback;
   if(fallback){
     const n=presets.indexOf(id);
     const mic=reading&&(speaking||waiting||!!notice),key=detail?'star':(mic?'mic-':'play-')+id;
     if(img.dataset.id!==key){
       img.dataset.id=key;img.src=detail?'assets/badge.webp':(mic?micArt:flatArt)[n];
       img.alt=detail?'Восьмилучевая звезда на микрофоне':(mic?'Микрофон. ':'Бумажное море. ')+title(id)
     }
   }
   const caption=$('#seat-caption');
   caption.textContent=notice||(reading&&(!fallback||speaking||waiting)?chapters17[0].text:'');caption.hidden=!caption.textContent;
   $('#seat-status').textContent=(detail?'Восьмилучевая звезда на микрофоне. ':'')+title(id)+(notice?' · '+notice:'')+($('#seat-poster').classList.contains('finalLink')?'. Конец спектакля. Повторить или '+$('#seat-poster').getAttribute('aria-label'):'');
 }
 function inspect(value,focus=true){
   if(detail===value)return;
   if(value){pause();view?.finishMove()}
   detail=value;update();body.dataset.cam=camera();show3d();
   if(focus)$('#seat-star').focus({preventScroll:true});
 }
 function select(id){
   if(!available(id)||(flatView()&&!presets.includes(id)))return;
   detail=false;s.chair=id;body.dataset.cam=camera();save();
   update();show3d();
   if(flatView()||!loaded)track(null);
 }
 function draw(){if(active&&loaded&&!flatView())view?.fromSeat(reading?-1:t,playing)}
 function tick(now){
   if(!active||!playing)return;
   if(stamp)t=Math.min(15,t+Math.max(0,now-stamp)/1000);
   stamp=now;
   if(t>=15){playing=false;frame=0;update()}
   draw();
   if(playing)frame=requestAnimationFrame(tick);
 }
 function pause(){
   if(!playing)return;
   cancelAnimationFrame(frame);frame=0;stamp=0;playing=false;draw();update();
 }
 function start(){
   if(playing){pause();return}
   if(flatView()||!loaded)return;
   if(reading||!played||t>=15)t=0;
   stopVoice();narrator.rest();reading=false;notice='';playing=played=true;stamp=0;
   update();draw();frame=requestAnimationFrame(tick);
 }
 // Short, unequal first reflections and a diffuse stereo tail. All positions
 // share the visitor's one existing recording. No new sample or extra player.
 let tail;
 function graph(ctx,track){
   const parts=[];
   const add=n=>{parts.push(n);return n};
   const src=add(ctx.createBufferSource());src.buffer=track;
   const filter=add(ctx.createBiquadFilter());filter.type='lowpass';filter.Q.value=-.8;
   const direct=add(ctx.createGain()),pan=add(ctx.createStereoPanner());
   const wet=add(ctx.createGain()),verb=add(ctx.createConvolver());
   if(!tail){
     tail=ctx.createBuffer(2,Math.round(ctx.sampleRate*.78),ctx.sampleRate);
     for(let c=0;c<2;c++){
       let seed=93+c;
       const data=tail.getChannelData(c);
       for(let i=Math.ceil(.027*ctx.sampleRate);i<data.length;i++){
         seed=(Math.imul(seed,1664525)+1013904223)>>>0;
         data[i]=(seed/2147483648-1)*Math.exp(-8.1*i/ctx.sampleRate)*.028;
       }
       for(const [ms,vol] of [[11,.42],[18,.29],[33,.23],[51,.16]])
         data[Math.floor((ms+1.6*c)*ctx.sampleRate/1000)]+=vol;
     }
   }
   verb.normalize=false;verb.buffer=tail;
   src.connect(filter);filter.connect(direct).connect(pan).connect(ctx.destination);
   filter.connect(verb).connect(wet).connect(ctx.destination);
   return {src,ctx,direct,wet,filter,pan,dispose(){src.onended=null;try{src.stop()}catch{}for(const n of parts)n.disconnect()}};
 }
 function track(pose){
   if(!active)return;
   // The camera is inspecting the badge. The listener remains in the chair.
   if(detail&&pose)return;
   if(pose)listenerPose=pose;
   else if(!flatView()&&loaded)pose=listenerPose||view?.seatPose(index());
   const id=index(),r=row(id)-1,j=Math.floor(id%10/2);
   const x=pose?pose[8]:(id%2?1:-1)*(1.015+.729*j),z=pose?pose[1]:3.67+.89*r-.009*j*j;
   const d=Math.hypot(x,z),k=Math.max(0,Math.min(1,(d-3.8)/4.3));
   dsp={distance:d,pan:-.48*x/d,direct:.93-.49*k,wet:.13+.29*k,cut:12100-7100*k};
   if(!sound)return;
   const now=sound.ctx.currentTime;
   const set=(param,v)=>pose?param.setTargetAtTime(v,now,.04):param.setValueAtTime(v,now);
   set(sound.direct.gain,dsp.direct);set(sound.wet.gain,dsp.wet);set(sound.pan.pan,dsp.pan);set(sound.filter.frequency,dsp.cut);
 }
 function stopVoice(){
   token++;waiting=speaking=false;
   if(sound){sound.dispose();sound=null}
 }
 async function listen(){
   if(speaking||waiting){stopVoice();narrator.rest();update();return}
   pause();reading=true;notice='';waiting=true;const mine=++token;
   update();draw();
   try{
     const [ctx,recording]=await narrator.sample();
     if(!active||token!==mine)return;
     sound=graph(ctx,recording);track(null);
     sound.src.onended=()=>{if(token===mine){stopVoice();narrator.rest();update()}};
     sound.src.start(0,0,17);waiting=false;speaking=true;
   }catch{
     if(token!==mine)return;
     stopVoice();notice='Голос недоступен. '+chapters17[0].text;
   }
   update();
 }
 function suspend(){
   if(!active)return;
   pause();stopVoice();narrator.rest();update();
 }
 function leave(){
   if(!active)return;
   active=false;detail=false;listenerPose=null;cancelAnimationFrame(frame);frame=0;playing=reading=played=false;
   t=5.8;stamp=0;notice='';stopVoice();narrator.rest();
   $('#seat-map')?.close();
 }
 function bookmark(){return {time:t,played,reading,detail}}
 function enter(hold){
   active=true;
   if(hold){
     t=hold.time;played=hold.played===true;reading=hold.reading===true;detail=hold.detail===true;
   }
   body.dataset.cam=camera();track(null);update();
 }
 function sync(){
   if(!active)return;
   if(flatView()||quiet)pause();
   if(flatView()){$('#seat-map')?.close();track(null)}
   update();
 }
 function act(action,el){
   if(!open())return false;
   const dialog=$('#seat-map');
   switch(action){
    case 'seat-star':inspect(!detail);break;
    case 'back':if(!detail)return false;inspect(false);break;
    case 'seat-map':
      if(!flatView()){pause();dialog.showModal();$('#chair-'+current()).focus({preventScroll:true})}
      break;
    case 'map-close':dialog.close();break;
    case 'sit':if(dialog.open)dialog.close();select(Number(el.dataset.chair));break;
    case 'seat-guide':listen();break;
    case 'seat-show':inspect(false,false);start();break;
    default:return false;
   }
   return true;
 }
 document.addEventListener('keydown',e=>{
   if(!active||e.ctrlKey||e.altKey||e.metaKey||e.defaultPrevented)return;
   const dir=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;
   const map=$('#seat-map');
   if(map.open){
     if(e.key==='Escape'){e.preventDefault();map.close();return}
     const keys=$$('.seatDot'),here=keys.indexOf(document.activeElement);
     const shift=dir||(e.key==='ArrowDown'?10:e.key==='ArrowUp'?-10:0);
     if(shift&&here>=0){
       e.preventDefault();let next=here+shift;
       while(keys[next]?.disabled)next+=shift;
       keys[next]?.focus();
     }
     return;
   }
   if(detail&&e.key==='Escape'){e.preventDefault();inspect(false);return}
   if(dir){
     e.preventDefault();
     let i=presets.indexOf(index());
     if(i<0)i=(row(current())-1)>>1;
     const n=(i+dir+3)%3;select(presets[n]);$('#seat-view-'+n).focus({preventScroll:true});
   }
 });
 window.addEventListener('blur',suspend);window.addEventListener('pagehide',suspend);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()});
 return {html,current,title,enter,leave,info,inspecting:()=>detail,track,sync,act,chair,bookmark,frameTime:()=>reading?-1:t};
})();

const diagnostic=()=>({...timings,seats:seating.info(),reel:playbill.info(),light:lightDesk.info(),stage:theatre.report(),tour:tour.report(),release:$('meta[name="sreda-release"]').content,sound:roomAudio.report(),lighting:climate(),intro:{...intro},mode:body.dataset.mode,page:s.page,place:placeOf(s),date:s.sel,error:failed,quiet,passage:passage.report(),scene:view?.obs()});
Object.defineProperty(window,'sredaStatus',{value:diagnostic});
$('#home-desk').insertAdjacentHTML('afterbegin',btn('home-seats','seats',seating.chair+'<span>Кресла</span>','seatKey','aria-label="Вид из зала · Кресла" title="Вид из кресла"'));
const keys=entries.map(([key])=>key);
const linkTo=state=>state.page==='about'&&state.book!=='mission'?'#about/'+state.book:state.page==='card'?(state.directEvent?'#event/'+state.directEvent:'#session/'+state.sel):state.page==='times'?'#tickets':'#'+state.page;
const base={page:'home',picked:'',pickedDay:'',chair:45,stopIndex:0,at:0,place:'',day:'',genre:'',sel:'',focus:'',scroll:0,outer:0,depth:0,previous:'',sreda:11,book:'mission',slide:0,familyAge:'',version,age:'',calendar:false,month:'',directEvent:'',filterOpen:false};
const placeOf=state=>state.place||({times:'tickets',lectures:'talk'}[state.page])||
  (keys.includes(state.page)?state.page:state.page==='card'?(event(byId(state.sel)).family?'family':event(byId(state.sel)).genre==='Лекция'?'talk':'cinema'):'');
function fromURL(){
  const raw=location.hash.slice(1);
  const fragment=raw==='contacts'||raw==='road'?'contact':raw==='kids'?'family':raw;
  const book=fragment.match(/^about\/(history|gallery|partners|documents)$/)?.[1];
  if(book)return {...base,page:'about',book};
  const id=fragment.match(/^session\/(S\d{2,8})$/)?.[1];
  const eid=fragment.match(/^event\/(E\d{2,8})$/)?.[1];
  if(eid){
    const same=sessions.filter(a=>a.event_id===eid);
    if(same.length)return {...base,page:'card',sel:primary(same)||same.at(-1).id,directEvent:eid};
  }
  if(byId(id))return {...base,page:'card',picked:id,sel:id};
  if(/^(session|event)(\/|$)/.test(fragment))return {...base,page:'afisha',missing:true};
  const page=fragment==='tickets'?'times':
    [...keys,'stage','seats','tour','times','lectures','menu','explore','foyer'].includes(fragment)?fragment:'home';
  return {...base,page,sel:['talk','family'].includes(page)?lead(page):'',startHome:page==='home'};
}
const owns=entry=>entry?.sreda===11&&entry.version===version&&location.hash===linkTo(entry);
const restored=owns(history.state);
let s=restored?{...history.state}:fromURL();
// The fragment is sufficient for direct entry. History adds focus, filters and scroll.
if(!history.state&&!location.hash&&!flat&&!quiet&&s.page==='home'&&!document.hidden){
 let first=true;
 try{
  first=sessionStorage.getItem('sreda-intro-v10')!=='seen';
  sessionStorage.setItem('sreda-intro-v10','seen');
 }catch{}
 if(first)intro.phase='pending';
}
history.scrollRestoration='manual';
// A performance bookmark belongs to a single history entry, never to a URL.
// popstate arrives after the browser switched entries. Keep the outgoing
// pose in memory until Forward, without calling replaceState every frame.
const departed=new Map();
let visitNumber=0;
function identifyShow(entry){
  if((entry.page==='stage'||entry.page==='seats')&&!entry.visit)
    entry.visit=performance.timeOrigin+'-'+(++visitNumber);
}
function captureShow(){
  if(s.page==='stage')s.hold=theatre.bookmark();
  if(s.page==='seats')s.hold=seating.bookmark();
}
function showHold(){
  const time=s.hold?.time;
  return Number.isFinite(time)&&time>=0&&time<=15?s.hold:null;
}
function save(){
  identifyShow(s);
  // Do not write identical history entries on scroll, focus or pagehide.
  if(!owns(history.state)||JSON.stringify(history.state)!==JSON.stringify(s)){
    history.replaceState(s,'',linkTo(s));
  }
}
function canReturn(steps){
  if(!steps||steps>=history.length)return false;
  // A bounded browser history may have dropped the hall already.
  const index=window.navigation?.currentEntry?.index;
  return !(index>=0&&steps>index);
}

const scroller=()=>$('#route .scroll')||root;
function remember(el){
  captureShow();
  s.focus=el?.id||document.activeElement?.id||'';s.scroll=scroller().scrollTop;s.outer=root.scrollTop;save();
}
function go(page,el,sel,extras={}){
  endIntro('choice',false);
  remember(el===canvas?document.getElementById('point-'+page)||$('#look'):el);
  const old=s.page;
  if(page==='seats'&&extras.chair===undefined)extras={...extras,chair:45};
  if(page==='tour')extras={...extras,at:0,stopIndex:0,originSid:s.sel};
  const homeFocus=old==='home'?s.focus:s.homeFocus;
  const stepping=el?.classList.contains('step');
  s={...s,page,missing:false,directEvent:'',place:'',focus:'',scroll:0,outer:0,previous:old,depth:s.depth+1,homeFocus,...extras};
  delete s.visit;delete s.hold;
  identifyShow(s);
  if(sel)s.sel=sel;
  if(page==='about')s.book='mission';
  if(page==='talk'||page==='family')s.sel=lead(page,s.sel,s.familyAge);
  if(page==='tickets'){
    s.place='tickets';
    s.page=s.sel?'card':'times';
  }
  if(s.page==='card'){s.picked=s.sel;s.pickedDay=''}
  if(listPages.includes(s.page)){s.day=s.genre=s.age=s.month='';s.calendar=false;s.filterOpen=false;if(extras.age)s.age=extras.age;
    if(extras.day){s.day=extras.day;s.sel=''}
  }
  history.pushState(s,'',linkTo(s));
  paint(false,stepping?el.id:'');
}
function hall(){
  if(s.startHome&&canReturn(s.depth)){history.go(-s.depth);return}
  s={...base,sel:s.sel,picked:s.picked,pickedDay:s.pickedDay,focus:s.homeFocus||'start',startHome:true};save();paint(true);
}
function back(){if(s.depth&&canReturn(1))history.back();else hall()}
// Only an explicit session or calendar choice gives the show a return address.
function chooseDay(value){
  s.day=s.pickedDay=value;s.picked='';s.sel='';
}
function destination(){
  const rows=available();
  const slot=rows.find(q=>q.id===s.picked);
  if(slot)return {slot,jump:slot.id,caption:date(slot)};
  const first=rows.find(q=>q.date_local===s.pickedDay);
  return first?{day:first.date_local,jump:first.id,caption:day(first)}:{};
}
function showLink(el,final){
  const was=el.classList.contains('finalLink');
  if(!final&&!was)return;
  const {caption,slot}=final?destination():{};
  const label=caption?'К афише, '+caption+(slot?' · '+event(slot).title:''):final?'К афише':'Афиша';
  if(was===final&&el.getAttribute('aria-label')===label)return;
  el.classList.toggle('finalLink',final);
  el.setAttribute('aria-label',label);
  el.dataset.do=final?'final-programme':el.id==='seat-poster'?'poster':'afisha';
  el.innerHTML=final?'<span>К афише'+icon('arrow')+'</span>'+(caption?'<small>'+safe(caption)+'</small>':''):'Афиша'+icon('arrow');
}
function programme(el){
  if(listPages.includes(s.previous)&&s.depth){back();return}
  go('afisha',el,null,{jump:s.sel});
}
function restore(entry){
  endIntro('history');
  const was=s;
  if(was.visit){
    captureShow();
    departed.set(was.visit,{hold:was.hold,focus:document.activeElement?.id||was.focus});
    if(departed.size>32)departed.delete(departed.keys().next().value);
  }
  s=owns(entry)?{...entry}:fromURL();
  if(departed.has(s.visit)){
    Object.assign(s,departed.get(s.visit));departed.delete(s.visit);
  }
  if(owns(entry)&&was.depth>s.depth&&!s.visit&&s.page!=='card'){
    s.picked=was.picked;s.pickedDay=was.pickedDay;
    if(!was.sel)s.sel='';
  }
  if(owns(entry)&&was.depth>s.depth&&was.sel){
    // Keep a selected showing on return, but never mix dates for unrelated events.
    if(!['talk','family','card'].includes(s.page)||(s.page==='family'&&isFamily(was.sel)))s.sel=was.sel;
  }
  if(['talk','family'].includes(s.page))s.sel=lead(s.page,s.sel,s.familyAge);
  if(s.directEvent)s.sel=primary(sessions.filter(q=>q.event_id===s.directEvent))||s.sel;
  save();paint(true);
}
window.addEventListener('popstate',e=>restore(e.state));
window.addEventListener('hashchange',()=>{if(!owns(history.state))restore(history.state)});
// Keep the currently visible entry useful after a reload or browser Forward.
let scrollTimer;
function snapshot(){
 if(!owns(history.state))return;
 remember();
}
root.addEventListener('scroll',()=>{
  clearTimeout(scrollTimer);
  const entry=s;
  scrollTimer=setTimeout(()=>{if(s===entry)snapshot()},100);
},true);
window.addEventListener('pagehide',snapshot);
const switches=prefix=>btn(prefix+'-motion','motion','<i></i>Без движения','switch','role="switch"')+
  btn(prefix+'-flat','flat','<i></i>Без 3D','switch','role="switch"');
function problem(){
  if(!failed)return '';
  if(/WebGL 2 недоступен/.test(failed))return 'WebGL 2 недоступен в этом браузере';
  if(/Контекст/.test(failed))return 'Прервалась работа WebGL';
  if(/module|import/i.test(failed))return 'Не удалось загрузить модуль 3D';
  if(/GLB|модел|фойе|проекци|fetch|Load failed|network/i.test(failed))return 'Не удалось загрузить ресурсы зала';
  return 'Не удалось отрисовать зал';
}
function modes(){
  introControl();
  const mode=flat||failed?'flat':loaded?'live':'loading';
  body.dataset.mode=mode;body.dataset.motion=quiet?"still":"live";
  roomAudio.sync();stillFrame();planAir();tour.locate();theatre.sync();lightDesk.sync();playbill.sync();
 if(mode!=='live')hover(null);
  if(mode!=='live'&&$('.shelfTags,.doorTag'))$('.shelfTags,.doorTag').hidden=true;
  $$('.switch').forEach(el=>{
    if(el.dataset.do==='sound')return;
    const f=el.dataset.do==='flat';
    el.setAttribute('aria-checked',String(f?mode==='flat':quiet));
    el.disabled=f?!!failed:motionPref.matches;
    el.title=el.disabled?(f?problem()+'. Афиша работает без 3D.':'Включено ограничение движения в системе'):'';
  });
  const stamp=$('#stamp');
  stamp.textContent=(failed?'3D недоступно · ':'')+'Тестовая афиша · '+mark;
  $('#look').hidden=mode==='flat';seating.sync();
  $('#status').textContent=failed?problem()+'. Афиша и выбор сеанса работают без 3D.':'';
}
const acoustic=()=>btn('r-sound','sound',icon('silent','mutedIcon')+icon('speaker','playingIcon')+'<span>Звук</span>','listen','role="switch" aria-checked="false" aria-label="Звук зала"');
const top=(right='contact')=>'<div class="topbar">'+btn('to-hall','home',icon('arrow','back')+'В зал')+acoustic()+
  (right==='contact'?btn('to-contact','contact',icon('pin')+'Как добраться','wide'):
   btn('to-poster','poster',icon('calendar')+'К афише'))+btn('open-menu','menu',icon('bars')+'<span>Меню</span>','barMenu','aria-label="Меню"')+'</div>';
const close=()=>btn('close','back',icon('cross'),'close','aria-label="Закрыть"');
const meta=()=>'<small class="note">Демо · афиша от '+mark+' · Время Анапы, UTC+3</small>';
const foot=()=>'<div class="footnote">'+btn('visit','contact',icon('pin')+'Как добраться')+meta()+'</div>';
const panel=(inside,cls='')=>'<article class="panel scroll '+cls+'" tabindex="-1">'+inside+'</article>';
const headline=(title,level='')=>'<div class="headline"><h2 tabindex="-1" '+level+'>'+title+'</h2>'+star()+'</div>';
const backline=(poster=false)=>'<div class="panelNav">'+btn('panel-return',poster?'poster':'back',icon('arrow','back')+(poster?'К афише':s.previous==='menu'?'В меню':'Назад'))+btn('mob-return','home','В зал','mob-return')+close()+'</div>';
const num=k=>'0'+(entries.findIndex(a=>a[0]===k)+1);
const routeLink=(id,key,text,css='',attr='')=>
 '<a id="'+id+'" href="#'+key+'" data-do="'+key+'" class="'+css+'" '+attr+'>'+text+'</a>';
function menu(){
 return '<div class="curtain"></div>'+panel('<div class="panelNav">'+btn('m-home','home',icon('arrow','back')+'В зал')+close()+'</div>'+
  headline('Меню')+btn('menu-stage','stage',star()+'Живая сцена · Бумажное море'+icon('arrow'),'goTour')+btn('menu-seats','seats',seating.chair+'Вид из зала'+icon('arrow'),'goTour')+btn('menu-tour','tour',star()+'Три звезды · Экскурсия'+icon('arrow'),'goTour')+'<nav class="sections" aria-label="Разделы">'+entries.map(([key,obj,title])=>
    routeLink('menu-'+key,key,'<small>'+num(key)+'</small><span>'+title+'</span><em>'+obj+'</em>'+icon('next'))).join('')+
  '</nav><div class="sideModes"><div class="eyebrow">Звук и изображение</div>'+btn('m-sound','sound','<i></i>Звук зала','switch','role="switch" aria-checked="false"')+switches('m')+btn('replay','replay',icon('compass')+'Смотреть вступление','again')+'</div>'+meta(),'menu');
}
function explore(foyer){
 const pin=([key,obj,title])=>routeLink('point-'+key,key,'<span class="number">'+num(key)+'</span><span class="pinText"><span>'+obj+'</span><b>'+title+'</b></span>'+icon('next'),'marker p-'+key,'aria-label="'+obj+' · '+title+'"');
 const other=([key,obj,title])=>routeLink('link-'+key,key,'<small>'+num(key)+'</small><span>'+title+'</span>'+icon('arrow'));
 return top()+'<section class="markers" aria-label="'+(foyer?'Предметы фойе':'Предметы зала')+'"><svg id="leaders" aria-hidden="true"></svg>'+
  (foyer?entries.slice(3):entries.slice(0,3)).map(pin).join('')+
  '</section><div class="choices"><div class="choiceTop"><h2 tabindex="-1">'+(foyer?'Фойе':'Зал')+'</h2>'+
  btn('turn',foyer?'explore':'foyer',icon('compass')+(foyer?'К сцене':'В фойе'),'pill ghost')+'</div>'+
  '<nav aria-label="'+(foyer?'Перейти в зал':'Перейти в фойе')+'">'+(foyer?entries.slice(0,3):entries.slice(3)).map(other).join('')+'</nav><div class="smallModes">'+switches('x')+'</div></div>';
}
function navigatorBar(place){
 const k=keys.indexOf(place);
 if(k===-1)return '';
 function step(dir){
  const [key,obj,title]=entries[(k+dir+keys.length)%keys.length];
  const label=(dir>0?'Далее, ':'Назад, ')+obj+' · '+title;
  return routeLink(dir>0?'next-stop':'prev-stop',key,icon('next'),dir>0?'step nextStop':'step prevStop',
    'aria-label="'+label+'" title="'+label+'"');
 }
 return '<nav class="stops" aria-label="Предметы зала и фойе">'+step(-1)+
  '<div class="objectName" aria-live="polite"><small>'+num(place)+' <span>/ 07</span></small><strong>'+entries[k][1]+'</strong></div>'+step(1)+'</nav>';
}
let pinFrame=0;
function markPin(key){
  if(key)body.dataset.hover=key;else delete body.dataset.hover;
  for(const item of $$('.marker,#leaders g'))item.classList.toggle('hot',!!key&&(item.dataset.do||item.dataset.key)===key)
}
function positionDetails(){
 const group=$('.shelfTags,.doorTag');
 if(!group)return;
 group.hidden=true;
 if(!view||body.dataset.mode!=='live')return;
 const scene=view.obs();
 if(scene.running||scene.aim!==camera()||!scene.models.foyer)return;
 if(s.page==='about'){
  const tags=$$('.shelfTag');
  if(innerWidth<=760||innerHeight<495)return;
  tags.forEach((el,i)=>{
   const pt=view.project([-3.95,2.434-i*.403,11.10]);
   el.style.left=Math.min(pt.x+44,innerWidth-$('.panel').offsetWidth-165)+'px';
   el.style.top=pt.y+'px';
  });
 }else{
  const phone=innerWidth<=760;
  const pt=view.project([1.521,phone?1.98:.935,13.16]);
  if(!phone)pt.y=Math.max(pt.y,view.project([.98,1.39,13.16]).y+40);
  if(phone){
    const edge=view.project([.983,1.98,13.16]);
    pt.x=Math.min(innerWidth-90,edge.x+35);
    group.querySelector('a').setAttribute('aria-label','Построить маршрут до Ленина, 3');
  }
  group.style.left=pt.x+'px';group.style.top=pt.y+'px';
 }
 group.hidden=false;
}
function planPins(){
 if(s.page==='about'||s.page==='contact'){positionDetails();return}
 if(pinFrame||!['explore','foyer'].includes(s.page))return;
 pinFrame=requestAnimationFrame(()=>{
  pinFrame=0;
  const svg=$('#leaders');
  if(!svg||!view||body.dataset.mode!=='live')return;
  const scene=view.obs(),floor=canvas.getBoundingClientRect();
  if(scene.running||scene.aim!==(s.page==='foyer'?'F':'K1')){svg.replaceChildren();return}
  const active=$$('.marker');
  const lines=active.map(el=>{
    const key=el.dataset.do, b=el.getBoundingClientRect(), pt=scene.objects[key];
    const x=pt.x+floor.left,y=pt.y+floor.top;
    const px=Math.max(b.left+20,Math.min(x,b.right-20));
    const py=Math.max(b.top+14,Math.min(y,b.bottom-14));
    const len=Math.hypot(px-x,py-y);
    if(len<12)return '';
    const trim=Math.min(len-10,key==='talk'?(scene.width<=760?12:19):6);
    const tx=x+(px-x)*trim/len,ty=y-floor.top+(py-y)*trim/len;
    return '<g data-key="'+key+'"><path d="M'+px+' '+(py-floor.top)+'L'+tx+' '+ty+'"/>'+
       '<circle cx="'+tx+'" cy="'+ty+'" r="5"/><circle cx="'+tx+'" cy="'+ty+'" r="2"/></g>'
  });
  svg.innerHTML=lines.join('');markPin(body.dataset.hover);
 });
}
const hint=$('#objectHint');
function hover(key,pt){
 if(!key||!pt||body.dataset.mode!=='live'||!['home','explore','foyer'].includes(s.page)){
   hint.hidden=true;if(body.dataset.hover)markPin(null);return
 }
 markPin(key);
 if(s.page!=='home'){hint.hidden=true;return}
 const [,obj,title]=key==='seats'?['',seating.title(pt.id),'Вид из кресла']:entries[keys.indexOf(key)];
 if(hint.dataset.key!==key||key==='seats'){
   hint.dataset.key=key;
   hint.innerHTML='<small>'+obj+'</small><b>'+title+'</b>'+icon('next');
 }
 hint.hidden=false;
 const x=Math.min(canvas.clientWidth-hint.offsetWidth-12,Math.max(12,pt.x-hint.offsetWidth/2));
 hint.style.left=x+'px';
 hint.style.top=(pt.y>190?pt.y-hint.offsetHeight-25:pt.y+25)+'px';
}
function camera(){
 if(s.page==='seats')return seating.inspecting()?'BADGE':'R'+seating.current();
 if(s.page==='stage')return 'LIVE';
 if(s.page==='tour')return tour.part().cam;
 if(s.page==='foyer')return 'F';
 return {afisha:'ST',cinema:'K3',talk:'K2',about:'F4',family:'F5',tickets:'F6',contact:'F7'}[placeOf(s)]||'K1';
}
const joinMeta=e=>'<div class="facts">'+safe(e.genre)+' <i></i> '+e.age_min+'+ <i></i> '+duration(e)+'</div>';
const choose=(sid,label='Выбрать сеанс')=>btn('continue','card',label+icon('arrow'),'pill olive full','data-id="'+sid+'"');
// Poster miniatures contain no dates or lettering. They also work offline.
const prints={
 winter:['#183251','#719bbc','#ffe3aa','<circle cx="32" cy="33" r="22" fill="currentColor"/><path d="M25 14h14l3 15H22zM21 31h22v3H21zM20 70l3-20 9-5 9 5 3 20z" fill="#aa4737"/><path d="M25 34v9l7 5 7-5v-9M22 30h20M25 23h14M32 50v18M26 56h12M26 61h12" stroke="#ffe3aa" stroke-width="2"/><circle cx="29" cy="38" r="1.5"/><circle cx="35" cy="38" r="1.5"/>'],
 puppet:['#813423','#282029','#ffc783','<path d="M13 21l38-9M19 11l25 12M14 21l3 32M32 17v18M50 13l-2 28" stroke="currentColor" stroke-width="1.5"/><circle cx="32" cy="40" r="8" fill="currentColor"/><path d="M23 38l4-16 13 13zM19 66l12-20 8 2 6 18z"/><path d="M17 51l14 3 10-1 7-11M26 64l-7 7M38 64l6 8" stroke="currentColor" stroke-width="4"/>'],
 arc:['#95bdc6','#1b3946','#fff0ca','<circle cx="40" cy="26" r="14" fill="currentColor"/><path d="M10 62V20L41 9v49l-6 2V23L16 29v34z"/><path d="M41 9l13 12v41l-13-4zM16 29l8 5v25l-8 4z" fill="#faf0db"/><path d="M12 67l40-3M18 71l29-2" stroke="#1b3946"/>'],
 paper:['#406455','#973d30','#ffdfa0','<path d="M9 34q13-4 23 5 10-9 23-5v26q-13-3-23 5-11-8-23-5z" fill="currentColor"/><path d="M32 14l3 8 9 1-7 6 2 9-7-5-7 5 2-9-7-6 9-1zM31 43h2v20h-2z"/><path d="M14 42l11 4M14 49l11 4M50 42l-11 4M50 49l-11 4" stroke="#a27940"/>'],
 painting:['#482840','#a55241','#ffe0a2','<path d="M12 67V34a20 20 0 0 1 40 0v33z" stroke="currentColor" stroke-width="2"/><circle cx="32" cy="36" r="12" fill="currentColor"/><path d="M17 64Q32 17 47 64Z"/><path d="M11 68l18-21 17 13 7 8Z" fill="#233b46"/>'],
 language:['#304648','#d26749','#ffebbf','<path d="M9 19h36v22H27L16 50v-9H9z" fill="currentColor"/><path d="M24 39h31v22h-8v8l-10-8H24z"/><path d="M16 31h21" stroke="#304648" stroke-width="3"/><path d="M31 49h17m-17 5h10" stroke="currentColor" stroke-width="2"/>'],
 road:['#562d2a','#20272b','#fbc276','<circle cx="32" cy="31" r="17" fill="currentColor"/><path d="M4 48l16-10 15 6 14-9 14 12v31H4z"/><path d="M32 43Q57 49 35 56T48 72H16Q7 63 29 56T32 43" fill="currentColor"/>'],
 calm:['#103c43','#8fcabc','#ffdb9c','<circle cx="32" cy="40" r="22" stroke="currentColor" stroke-width="1.5" fill="none"/><circle cx="32" cy="40" r="16" stroke="currentColor" fill="none"/><path d="M5 41q9-22 26 0t28 0" fill="none" stroke="#a8d7c6" stroke-width="3"/><circle cx="32" cy="40" r="6" fill="currentColor"/>'],
 opening:['#254c45','#ac4d36','#ffe6ab','<path d="M11 69V29L32 14l21 15v40H40V34H24v35z" fill="currentColor"/><path d="M24 34l13 7v32l-13-4z"/><circle cx="34" cy="54" r="2" fill="currentColor"/>'],
 house:['#543631','#eac98e','#eac98e','<path d="M32 14L36 34 52 24 40 40 53 53 36 46 32 67 28 46 11 53 24 40 12 24 28 34Z"/>']
};
function printMark(e){
 const [bg,ink,light,shape]=prints[e.motif]||prints.house;
 return '<svg class="printMark" aria-hidden="true" viewBox="0 0 64 80" data-motif="'+e.motif+'" style="color:'+light+'"><rect width="64" height="80" fill="'+bg+'"/><g fill="'+ink+'">'+shape+'</g><rect x="4" y="4" width="56" height="72" fill="none" stroke="currentColor" stroke-width=".8" opacity=".65"/></svg>';
}

const moved=a=>a.status!=='cancelled'&&a.old_slot&&a.old_slot!==F.slot(a)?'<p class="moved">Перенос с '+F.stamp(a.old_slot.slice(0,10))+' в '+a.old_slot.slice(11)+'. Новое время — '+F.full(a)+'.</p>':'';
const sign=q=>q.participation==='free_registration'?'Бесплатная регистрация':'По билету';
const repeated=q=>sessions.some(other=>other.event_id===q.event_id&&other.id!==q.id);
const warning=q=>repeated(q)?'Timepad откроет все даты события. Выберите ещё раз '+day(q)+' в '+q.time_local+'.':'Время указано по Анапе.';
const review=$('#review');
const closeReview=()=>{if(review.open)review.close()};
function showReview(){
 roomAudio.stop();
 const q=byId(s.sel);
 if(!q||F.status(q)){refresh(true);return}
 const free=q.participation==='free_registration';
 $('.review-kind').textContent=free?'Бесплатная регистрация':'Платный показ';
 $('#review-title').textContent=event(q).title;
 $('.review-slot').textContent=F.full(q);
 $('.review-venue').textContent=q.venue;
 $('.review-note').textContent=warning(q);
 $('.review-block').textContent=free?'Запись отключена. Регистрация не создана.':'Продажа отключена. Места не забронированы.';
 review.showModal();roomAudio.ticket();
 $('#review-return').focus({preventScroll:true});
}
review.addEventListener('close',roomAudio.endTicket);
$('#review-close').onclick=$('#review-return').onclick=closeReview;
review.addEventListener('click',ev=>{
 if(ev.target!==review)return;
 const b=review.getBoundingClientRect();
 if(ev.clientX<b.left||ev.clientX>b.right||ev.clientY<b.top||ev.clientY>b.bottom)closeReview();
});
function ticket(q){
  const free=q.participation==='free_registration',status=F.status(q);
  const lead=moved(q)+'<div class="demo"><i></i>Демонстрация · '+(free?'запись отключена':'продажа отключена')+'</div>';
  if(status){
   const next=F.upcoming(sessions).find(t=>t.event_id===q.event_id&&!F.status(t));
   return lead+'<p class="unavailable" role="status">'+status+' · '+F.full(q)+'</p>'+
    (next?btn('next-show','date','Другой сеанс · '+date(next)+icon('arrow'),'textLink','data-id="'+next.id+'"'):'')+
    btn('check-contact','contact','Связаться с центром','pill olive full');
  }
  return lead+'<div class="confirm" aria-live="polite"><strong>Вы выбрали '+date(q)+'.</strong> <span>'+warning(q)+'</span></div>'+
   '<p class="network" role="status" hidden>Нет соединения. Выбранная дата сохранена. Контакты центра доступны ниже.</p>'+
   btn('preview-choice','review',(free?'Регистрация':'Билет')+' · демо'+icon('ticket'),'pill olive full','aria-haspopup="dialog"')+
   '<div class="help">'+btn('help','contact','Контакты центра')+'</div>';
}
const period=rows=>{
  const first=rows[0]?.date_local,last=rows.at(-1)?.date_local;
  return !first?'':F.caption(first)+(first.slice(0,7)===last.slice(0,7)?'':' — '+F.caption(last));
};
const permalink=key=>location.protocol==='file:'?'#'+key:'./'+key+'/';
function card(){
 const q=byId(s.sel),e=event(q), dates=sessions.filter(a=>a.event_id===q.event_id);
 const long=e.title.length>20,years=new Set(dates.map(a=>a.date_local.slice(0,4)));
 const rows=dates.map(a=>btn('date-'+a.id,'date','<span class="radio">'+icon('check')+'</span>'+
   '<b>'+day(a)+(years.size>1?' '+a.date_local.slice(0,4):'')+'</b><span>'+(F.change(a)||(a===q?'Выбрано':week(a)))+'</span><strong>'+a.time_local+'</strong>','date'+(F.status(a)?' muted':''),'data-id="'+a.id+'" aria-pressed="'+(a===q)+'"')).join('');
 return top('poster')+panel(backline(true)+'<div class="eyebrow type">'+printMark(e)+safe(e.caption||e.genre)+'</div>'+
   headline(safe(e.title),'class="'+(long?'long':'')+'"')+joinMeta(e)+(e.speaker?'<p class="speaker">'+safe(e.speaker)+' · '+sign(q)+'</p>':'')+
   '<p class="desc">'+safe(e.description)+'</p><div class="month"><b>'+period(dates)+'</b><span>Время Анапы</span></div>'+
   '<div class="dates">'+rows+'</div>'+ticket(q)+
   btn('card-stage','stage','<svg aria-hidden="true" viewBox="0 0 20 20"><path d="M4 2l13 8-13 8z"/></svg>Смотреть «Бумажное море»<small class="durationHint">15 с</small><small class="printHint">3 картины</small>'+icon('arrow'),'goTour')+
   btn('card-tour','tour',star()+'Экскурсия по залу'+icon('arrow'),'goTour')+'<details class="information"><summary>О событии и месте показа</summary><p class="mobile-description">'+safe(e.description)+'</p><p>'+safe(q.venue)+'</p>'+
   '<a class="permalink" data-do="permalink" data-id="event/'+e.id+'" href="'+permalink('event/'+e.id)+'">Все даты события '+icon('arrow')+'</a><a class="permalink" data-do="permalink" data-id="session/'+q.id+'" href="'+permalink('session/'+q.id)+'">Ссылка на сеанс '+icon('arrow')+'</a></details>'+foot(),'card');
}
function filters(){
 const screenings=pool(),days=[...new Set(screenings.map(a=>a.date_local))],genres=[...new Set(screenings.map(a=>event(a).genre))];
 const selector=(id,caption,items,format,label=caption)=>'<select id="'+id+'" aria-label="'+label+'" class="'+(s[id]?'on':'')+'"><option value="">'+caption+'</option>'+
   items.map(k=>'<option value="'+safe(k)+'" '+(k===s[id]?'selected':'')+'>'+format(k)+'</option>').join('')+'</select>';
 const active=[s.age,s.genre].filter(Boolean).length;
 const summary=[s.genre,s.age?({'0':'0–5 лет','6':'6–11 лет','12':'12–15 лет','16':'16–17 лет','18':'18 лет и старше'})[s.age]:''].filter(Boolean).join(' · ');
 const opener=btn('more-filters','filters',icon('sliders')+'Фильтры'+(active?' · '+active:''),'moreFilters','aria-controls="filter-options" aria-expanded="'+!!s.filterOpen+'"');
 return '<div class="filters'+(s.filterOpen?' expanded':'')+'">'+selector('day','Все даты',days,k=>day({date_local:k})+(days[0].slice(0,4)!==days.at(-1).slice(0,4)?' '+k.slice(0,4):''))+
   opener+'<div id="filter-options">'+selector('genre','Все жанры',genres,safe)+selector('age','Возраст',['0','6','12','16','18'],k=>({'0':'0–5 лет','6':'6–11 лет','12':'12–15 лет','16':'16–17 лет','18':'18 лет и старше'})[k],'Возраст зрителя')+'</div></div>'+(summary&&!s.filterOpen?'<div class="applied">'+safe(summary)+'</div>':'');
}
function pool(){
  return available().filter(a=>s.page==='cinema'?['Кино','Театр в кино'].includes(event(a).genre):s.page==='lectures'?event(a).genre==='Лекция':true)
}
const ageOK=q=>!s.age||event(q).age_min<=Number(s.age);
const matches=q=>ageOK(q)&&(!s.genre||s.genre===event(q).genre);
function calendar(all){
 const ms=[...new Set(all.map(q=>q.date_local.slice(0,7)))];
 if(!ms.length)return '';
 const m=ms.includes(s.month)?s.month:ms[0],n=ms.indexOf(m),[y,b]=m.split('-').map(Number);
 const offset=(new Date(Date.UTC(y,b-1,1)).getUTCDay()+6)%7,total=new Date(Date.UTC(y,b,0)).getUTCDate();
 const arrow=(name,dir)=>btn('month-'+name,'month',icon('next'),'monthStep '+name,'aria-label="'+(dir<0?'Предыдущий месяц':'Следующий месяц')+'" data-id="'+(ms[n+dir]||'')+'" '+(ms[n+dir]?'':'disabled'));
 const counts={};
 for(const a of all.filter(matches))counts[a.date_local]=(counts[a.date_local]||0)+1;
 let cells=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(h=>'<small>'+h+'</small>').join('')+'<i></i>'.repeat(offset);
 for(let i=1;i<=total;i++){
   const k=m+'-'+String(i).padStart(2,'0'),v=counts[k]||0;
   cells+=v?btn('day-'+k,'calday',i+'<span aria-hidden="true">'+'•'.repeat(Math.min(v,3))+'</span>','calCell','data-id="'+k+'" aria-pressed="'+(k===s.day)+'" aria-label="'+day({date_local:k})+', сеансов '+v+'"'):'<span class="calBlank">'+i+'</span>';
 }
 return '<div class="monthGrid"><div class="monthNav">'+arrow('prev',-1)+'<b>'+F.caption(m+'-01')+'</b>'+arrow('next',1)+'</div><div class="dateGrid">'+cells+'</div></div>';
}
function blank(title='Программа обновляется'){
 return '<div class="blank">'+headline(title)+'<p>Новые даты появятся здесь. Узнать расписание можно в центре.</p>'+
   btn('ask','contact','Контакты центра','pill olive full')+'</div>';
}
function alternative(all){
 const distance=q=>Math.abs(Date.parse(q.date_local)-Date.parse(s.day));
 const near=arr=>!s.day?arr[0]:[...arr].sort((a,b)=>distance(a)-distance(b)||b.date_local.localeCompare(a.date_local)||a.time_local.localeCompare(b.time_local))[0];
 const q=near(all.filter(matches))||near(all.filter(ageOK));
 return '<div class="noHits"><p>По этим условиям сеансов нет.</p>'+(q?'<small>Ближайшая альтернатива</small>'+btn('suggest','card',
   '<strong>'+safe(event(q).title)+'</strong><span>'+date(q)+' · '+safe(event(q).genre)+' · '+event(q).age_min+'+</span>','suggest','data-id="'+q.id+'"'):
    '<p>Подходящих по возрасту показов пока нет.</p>')+'</div>';
}
function changes(){
 if(!['afisha','times'].includes(s.page))return '';
 const at=F.now();
 const changed=sessions.filter(q=>F.slot(q)>at&&(q.status==='cancelled'||q.old_slot)&&
   matches(q)&&(!s.day||q.date_local===s.day||q.old_slot.slice(0,10)===s.day));
 if(!changed.length)return '';
 return '<details class="changes"><summary>Изменения в афише · '+changed.length+'</summary>'+
  changed.map(q=>btn('change-'+q.id,'card','<span><b>'+safe(event(q).title)+'</b><small>'+
   (q.status==='cancelled'?'Сеанс отменён · ':'Перенос · ')+F.full(q)+'</small></span>'+icon('next'),'changeLine','data-id="'+q.id+'"')).join('')+'</details>';
}
function list(){
 const title={afisha:'Афиша',cinema:'Кино и театр в кино',times:'Билеты',lectures:'Лекции и встречи'}[s.page];
 const all=pool(),src=all.filter(a=>(!s.day||a.date_local===s.day)&&matches(a));
 if(!all.length)return top()+panel(backline()+headline(title)+changes()+blank()+foot(),'programme');
 let current='',rows='';
 for(const a of src){
  const e=event(a),chosen=s.sel===a.id;
  if(!s.day&&a.date_local!==current){
    current=a.date_local;rows+='<h3 class="day">'+day(a)+' · '+week(a)+'</h3>';
  }
  rows+=playbill.row(btn('row-'+a.id,'card',printMark(e)+'<span><span class="line"><strong>'+a.time_local+'</strong><span>'+e.age_min+'+</span>'+
    (chosen?'<b>'+icon('check')+'Выбрано</b>':'')+'</span><span class="row-title">'+safe(e.title)+'</span><span class="category">'+safe(e.genre)+(a.participation==='free_registration'?' · Бесплатная регистрация':'')+(F.change(a)?' <b class="notice">'+F.change(a)+'</b>':'')+'</span></span>'+icon('next'),'entry '+(chosen?'chosen':''),'data-id="'+a.id+'"' ),a,e);

 }
 const count=new Set(src.map(a=>a.event_id)).size;
 const toggle=btn('calendar-toggle','calendar',icon('calendar')+(s.calendar?'Список':'Календарь'),'calToggle','aria-expanded="'+s.calendar+'"');
 const reset=btn('reset','reset','Сбросить фильтры','resetFilters');
 return top()+panel(backline()+headline(title)+(s.missing?'<p role="status" class="moved">По этой ссылке показ не найден. Выберите сеанс из афиши или уточните дату в центре.</p>'+btn('unknown-contact','contact','Контакты центра','textLink'):'')+(s.page==='times'?'<p>Выберите сеанс для просмотра. В демо нет продажи и регистрации.</p>':'')+
  '<div class="month dateHead"><b>'+period(all)+'</b>'+toggle+'</div>'+filters()+(s.calendar?calendar(all):'')+
  '<div class="tally"><span role="status">Событий '+count+' · Сеансов '+src.length+'</span>'+((s.day||s.genre||s.age)?reset:'<small>Время Анапы</small>')+'</div>'+
  changes()+'<div id="list">'+(rows||alternative(all))+'</div>'+foot(),'programme');
}
function talk(){
 const a=byId(s.sel);
 if(!a||event(a).genre!=='Лекция')return top('poster')+panel(backline()+blank('Лекции и встречи')+meta(),'talk');
 const e=event(a);
 return top('poster')+'<div class="talkTitle">'+star()+'Лекции и встречи</div>'+panel(backline()+
 '<div class="eyebrow">'+safe(e.genre)+' · '+e.age_min+'+ · '+duration(e)+'</div>'+headline(safe(e.title))+
 '<dl>'+(e.speaker?'<dt>Ведущая</dt><dd>'+safe(e.speaker)+'</dd>':'')+'<dt>Участие</dt><dd>'+sign(a)+'</dd></dl>'+
 '<div class="talkAct"><strong>'+(F.change(a)?F.change(a)+' · ':'')+date(a)+'</strong>'+choose(a.id,F.status(a)?'Подробнее':'Выбрать сеанс')+'</div>'+btn('all-lectures','lectures','Все лекции'+icon('arrow'),'textLink')+meta(),'talk');
}
const links=JSON.parse($('#centre').textContent);
const address='Анапа, улица Ленина, 3';
const chapters=[
 ['mission','Миссия'],['history','История'],['gallery','Галерея'],['partners','Партнёры'],['documents','Документы']
];
const portraits=[
 ['assets/centre-1.jpg','Зал перед показом'],
 ['assets/centre-2.jpg','Зимняя проекция'],
 ['assets/centre-3.jpg','Микрофон в луче света'],
 ['assets/centre-4.jpg','Бумажная звезда в мастерской'],
 ['assets/centre-5.jpg','Вход из фойе']
];
function outside(name,text,css='serviceLink',id=''){
 const href=links[name],external=href.startsWith('https:');
 return '<a '+(id?'id="'+id+'" ':'')+'class="'+css+'" href="'+safe(href)+'" '+
  (external?'target="_blank" rel="noopener noreferrer"':'')+'>'+text+(external?icon('external'):'')+'</a>';
}
const docs=()=>'<nav aria-label="Документы центра" class="docLinks">'+outside('rules','Правила посещения')+
 outside('privacy','Политика конфиденциальности')+outside('terms','Пользовательское соглашение')+'</nav>';
const album=$('#album');
function picture(index){
 s.slide=(index+portraits.length)%portraits.length;
 const [src,title]=portraits[s.slide];
 $('#large-photo').src=src;$('#large-photo').alt=title;
 $('#album-caption').innerHTML='<small>'+(s.slide+1)+' / '+portraits.length+'</small>'+title;
 $$('.print').forEach((el,i)=>el.setAttribute('aria-current',String(i===s.slide)));
 save();
}
function enlarge(i){
 roomAudio.stop();
 picture(i);album.showModal();
}
$('#leave-album').onclick=()=>album.close();
album.addEventListener('click',ev=>{
 if(ev.target===album)album.close();
});
let swipe;
album.addEventListener('touchstart',ev=>{swipe=ev.touches.length===1?ev.touches[0]:null},{passive:true});
album.addEventListener('touchend',ev=>{
 if(!swipe||ev.touches.length||ev.changedTouches.length!==1)return;
 const t=ev.changedTouches[0],dx=t.clientX-swipe.clientX,dy=t.clientY-swipe.clientY;
 swipe=null;
 if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.5)picture(s.slide-Math.sign(dx));
},{passive:true});
const shot=i=>btn('shot-'+i,'zoom','<img src="'+portraits[i][0]+'" alt="'+portraits[i][1]+'"><span>0'+(i+1)+'</span>',
 'print','data-id="'+i+'" aria-haspopup="dialog" aria-current="'+(s.slide===i)+'" aria-label="Увеличить. '+portraits[i][1]+'"');
function chapter(){
 switch(s.book){
  case 'history':
   return '<h3>Как начиналась «Среда»</h3><p>Команда центра задумала в Анапе место, куда можно прийти на спектакль или лекцию и задержаться ради разговора с другими зрителями.</p>'+
    '<div class="chronicle"><div><b>5 января 2027</b><p>Январская афиша начинается с «Щелкунчика». На экране — балет Дрезденской оперы.</p></div>'+
    '<div><b>17 января 2027</b><p>На праздничное открытие запланированы знакомство с программой центра, показ «Июльского дождя» и обсуждение фильма.</p></div></div>'+
    '<small class="sourceLabel">По программе центра от '+mark+'</small>'+outside('afisha','Афиша на сайте центра');
  case 'gallery':
   return '<h3>Галерея</h3><div class="albumGrid">'+portraits.map((_,i)=>shot(i)).join('')+'</div>'+
    '<p class="finePrint">Выберите снимок, чтобы рассмотреть его целиком. Здесь показана 3D-концепция интерьера. Фотографии центра доступны на его сайте.</p>'+outside('about','Фотогалерея на сайте центра');
  case 'partners':
   return '<h3>Сотрудничество</h3><p>Хотите провести в «Среде» лекцию, творческую встречу или показ? Опишите идею, для кого она и какой формат вы предлагаете.</p>'+
    outside('contacts','Контакты центра '+icon('arrow'),'pill olive full','write-project')+
    '<h3>При поддержке</h3><ul class="credits"><li>Отель «Анапа Океан»</li><li>LaVeranda</li><li>«Мацони»</li><li>ASIA рядом</li><li>5-HT club serotonin</li></ul>'+
    '<h3>Партнёры</h3><p>Арт-резиденция «Маскага»</p>'+outside('site','Сайт культурного центра');
  case 'documents':
   return '<h3>Перед посещением</h3><p>В центре просят приходить за 15–20 минут до начала, учитывать возрастную маркировку и присматривать за детьми.</p>'+docs()+
    '<p class="finePrint">Документы откроются на сайте центра в новой вкладке.</p>';
  default:
   return '<h3>Миссия</h3><p class="introCopy">«Среда» собирает в Анапе людей, которым хочется вместе смотреть, слушать и обсуждать искусство.</p>'+
    '<p>Здесь можно увидеть балет на большом экране, послушать лекцию о живописи или прийти всей семьёй на мюзикл. А после показа остаться и поговорить о том, что задело каждого.</p>'+
    '<p class="byline">Руководитель центра · <b>Ольга Иевлева</b></p>'+
    btn('to-gallery','book','<span class="contactSheet">'+portraits.slice(0,3).map(([src])=>'<img alt="" src="'+src+'">').join('')+'</span><span>Зал в деталях<small>5 видов</small></span>'+icon('arrow'),'albumLink','data-id="gallery"')+
    btn('go-calendar','afisha',icon('calendar')+'Афиша','pill olive full');
 }
}
function bookControl([key,title],i,pin=false){
 return btn((pin?'shelf-':'book-')+key,'book',(pin?'<small>0'+(i+1)+'</small>':'')+title,pin?'shelfTag':'bookTab',
  'data-id="'+key+'" aria-controls="spread" aria-pressed="'+(s.book===key)+'"');
}
function about(){
 return top('poster')+'<div class="shelfTags" hidden>'+chapters.map((item,i)=>bookControl(item,i,true)).join('')+'</div>'+
  panel(backline()+'<div class="eyebrow">Культурный центр · Анапа</div>'+headline('О центре')+
  '<nav class="bookIndex" aria-label="Разделы о центре">'+chapters.map((item,i)=>bookControl(item,i)).join('')+'</nav>'+
  '<section id="spread" aria-live="polite">'+chapter()+'</section>'+foot(),'about');
}
function readChapter(key,focus){
 if(s.page!=='about'||!chapters.some(item=>item[0]===key))return;
 s.book=key;
 $('#spread').innerHTML=chapter();
 $$('.bookTab,.shelfTag').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.id===key)));
 scroller().scrollTop=0;root.scrollTop=0;
 const target=focus?.isConnected?focus:document.getElementById('book-'+key);
 target?.focus({preventScroll:true});remember(target);
}
const ageBands={'0':'0–5 лет','6':'6–11 лет','12':'12–15 лет','16':'16–17 лет'};
function family(){
 const a=byId(s.sel),eligible=families().filter(q=>!s.familyAge||event(q).age_min<=Number(s.familyAge));
 const head=backline()+'<div class="familyLine"><div class="eyebrow">'+star()+'Детям</div>'+
  '<select id="child-age" aria-label="Возраст ребёнка"><option value="">Все возрасты</option>'+
  Object.entries(ageBands).map(([v,title])=>'<option value="'+v+'" '+(v===s.familyAge?'selected':'')+'>'+title+'</option>').join('')+'</select></div>';
 const more='<div class="extraFamily"><h3>Вместе с детьми</h3><p>Посмотреть спектакль, обсудить героев с ребёнком и вместе придумать свой финал. В «Среде» поощряют любопытство и дают возможность пробовать и ошибаться.</p>'+
  outside('kids','Детская галерея центра')+outside('rules','Правила посещения')+'</div>'+foot();
 if(!a||!eligible.includes(a)){
  const limited=families().length&&s.familyAge;
  return top('poster')+panel(head+headline('Семейная программа')+
   '<p role="status">'+(limited?'Для этого возраста в семейной подборке пока нет сеансов. В общей афише можно посмотреть другие события с подходящей маркировкой.':'Ближайшие семейные встречи пока не объявлены.')+'</p>'+
   btn('by-age','by-age',limited?'Афиша по возрасту':'Вся афиша','pill olive full')+
   btn('ask','contact','Спросить в центре','pill ghost full')+more,'family');
 }
 const e=event(a),times=eligible.filter(q=>q.event_id===a.event_id);
 const choices=[...new Set(eligible.map(q=>q.event_id))].filter(id=>id!==e.id).map(id=>eligible.find(q=>q.event_id===id));
 const dates=times.map(q=>btn('family-'+q.id,'family-date','<span>'+day(q)+'</span><strong>'+q.time_local+'</strong>'+
   (F.change(q)?'<small>'+F.change(q)+'</small>':''),'sessionSlip','aria-pressed="'+(a===q)+'" data-id="'+q.id+'"')).join('');
 return top('poster')+panel(head+headline(safe(e.title))+
  '<div class="facts"><b>'+safe(e.caption||e.genre)+'</b> <i></i> '+e.age_min+'+ <i></i> '+duration(e)+'</div><p class="kidDesc">'+safe(e.description)+'</p>'+
  '<div class="month"><b>'+period(times)+'</b><span>Время Анапы</span></div><div class="sessionList" role="group" aria-label="Выберите время">'+dates+'</div>'+
  '<p class="adultInfo">За детьми должен присматривать взрослый. Нужен ли ему отдельный билет, уточните в центре.</p>'+
  ticket(a)+btn('other','card','Карточка показа'+icon('arrow'),'pill ghost full','data-id="'+a.id+'"')+
  (choices.length?'<h3 class="moreFamily">Ещё для семьи</h3>'+choices.map(q=>btn('family-'+q.id,'family-date','<strong>'+safe(event(q).title)+'</strong><span>'+date(q)+' · '+event(q).age_min+'+</span>','suggest','data-id="'+q.id+'"')).join(''):'')+more,'family');
}
function contact(){
 return top('poster')+'<div class="doorTag" hidden>'+outside('route',icon('pin')+'Ленина, 3','doorLink','map-door')+'</div>'+
  panel(backline()+'<div class="eyebrow">Контакты</div>'+headline('Как добраться')+
  '<div class="destination"><div class="eyebrow">'+icon('pin')+'Анапа</div><strong>улица Ленина, 3</strong>'+
  '<p>Вход со стороны ресторана «Луи Пастер».</p>'+outside('route','Построить маршрут','pill full','map-route')+
  '<div class="routeTools"><span>Яндекс Карты</span>'+btn('copy','copy','Скопировать адрес')+'</div><div class="feedback" aria-live="polite"></div></div>'+
  '<div class="visitHours"><b>Ежедневно</b><span>10:00 — 22:00</span></div><p class="finePrint">Приходите за 15–20 минут до начала. Если нужен вход без ступеней, уточните путь в центре.</p>'+
  '<nav class="reach" aria-label="Связаться с центром">'+outside('contacts',icon('phone')+'Связаться с центром','phoneLink','call')+
  '<div class="socials">'+outside('vk','ВКонтакте')+outside('telegram','Telegram')+'</div></nav>'+
  '<h3>Письма о событиях</h3><p>Подписаться на новости можно в разделе контактов на сайте центра.</p>'+
  outside('subscribe','Перейти к форме подписки','pill ghost full','subscribe')+
  '<p class="finePrint">Если форма недоступна, следите за афишей во ВКонтакте или Telegram. Адрес и ориентир для входа указаны выше.</p><h3>Документы</h3>'+docs()+meta(),'contact');
}
// Reduced mode uses locally rendered, date-free views. There are no GLB requests on a saved flat visit.
// Programme art is local to this edition. Unknown events use the house emblem.
// No network address can enter the renderer via programme JSON.
const plates={
  winter:['winter','assets/winter.webp',[108,159,218]],
  puppet:['puppet','assets/plate-puppet.webp',[237,115,74]],
  arc:['arc','assets/plate-arc.webp',[139,182,205]],
  road:['road','assets/plate-road.webp',[237,170,102]],
  opening:['opening','assets/plate-opening.webp',[108,186,154]]
};
const house=['house','assets/plate-house.webp',[227,176,112]];
function artwork(){
 const q=byId(s.sel),motif=q&&event(q).motif;
 const [key,src,tone]=s.page==='card'&&plates[motif]||house;
 const topic=s.page!=='tour'&&camera()==='K2'?({painting:1,language:2,calm:3})[motif]||0:0;
 return {key,src,tone,topic};
}
const stills={
 ST:['assets/still-stage.jpg','assets/still-stage-m.jpg'],
 K2:['assets/still-talk.jpg','assets/still-talk-m.jpg'],
 language:['assets/still-language.jpg','assets/still-language-m.jpg'],
 calm:['assets/still-calm.jpg','assets/still-calm-m.jpg'],
 K3:['assets/still-film.jpg','assets/still-film-m.jpg'],
 F4:['assets/still-books.jpg','assets/still-books-m.jpg'],
 F5:['assets/still-desk.jpg','assets/still-desk-m.jpg'],
 F6:['assets/still-tickets.jpg','assets/still-tickets-m.jpg'],
 F7:['assets/still-door.jpg','assets/still-door-m.jpg'],
 F:['assets/still-foyer.jpg','assets/still-foyer-m.jpg']
};
$('#still').addEventListener('error',()=>{
 // Keep the original cover on a lost connection, and retry on the next visit.
 const im=$('#still');
 if(im.classList.contains('programmePrint')&&im.dataset.view&&!im.dataset.view.endsWith('house')){
   im.dataset.view='K3house';im.src=house[1];return;
 }
 $('#still').hidden=true;delete $('#still').dataset.view;
});
window.addEventListener('online',()=>{if(body.dataset.mode==='flat')stillFrame()});
function stillFrame(){
 const image=$('#still'),cam=camera();
 const frame=cam==='K2'?({2:'language',3:'calm'}[artwork().topic]||cam):cam;
 const key=body.dataset.mode==='flat'&&stills[frame]?frame:'';
 image.hidden=!key;
 if(!key)return;
 const aspect=s.page==='tour'?0:innerWidth<=760?1:0;
 const plate=key==='K3'?artwork():null;
 const tag=key+aspect+(plate?.key||'');
 if(image.dataset.view===tag)return;
 image.dataset.view=tag;
 image.classList.toggle('programmePrint',!!plate&&plate.key!=='winter');
 image.src=plate&&plate.key!=='winter'?plate.src:stills[key][aspect];
}
function climate(){
 if(s.page==='seats'&&seating.inspecting())return 'talk';
 if(s.page==='tour')return ['talk','family','neutral'][s.stopIndex];
 const place=placeOf(s);
 return ['cinema','talk','family'].includes(place)?place:'neutral';
}
// A passing shadow is light transmitted by the twelve door panes. Project
// their actual world corners once at rest. The small alpha layer has no
// pointer, keyboard, raycast or audio target. WebGL can stay asleep.
const passage=(()=>{
 const layer=$('#passage');
 const state={phase:'idle',starts:0,ends:0,progress:0,frames:0,at:''};
 let frame=0,timer=0,stamp='',origin=0,brush=null;
 const duration=2350;
 const allowed=()=>!quiet&&!document.hidden&&!flat&&!failed&&loaded&&view&&
    body.dataset.mode==='live'&&(s.page==='foyer'||s.page==='contact');
 function clear(){
   cancelAnimationFrame(frame);clearTimeout(timer);frame=timer=0;
   layer.hidden=true;brush=null;
 }
 function stop(leave=false){
   clear();
   if(leave){stamp='';state.at='';state.progress=0;state.phase='idle'}
   else if(state.phase==='playing'||state.phase==='waiting')state.phase='stopped';
 }
 function prepare(){
   if(!window.Path2D)return null;
   // Dimensions taken from the door frame in both GLBs. The projecting
   // faces of the wooden mullions sit a few cm in front of the glass.
   const xs=[[1.002,1.240],[1.272,1.505],[1.537,1.77],[1.802,2.04]];
   const ys=[[1.409,1.755],[1.787,2.133],[2.165,2.511]];
   const pt=(x,y)=>view.project([x,y,13.175]);
   const corners=xs.flatMap(([l,r])=>ys.map(([b,t])=>[pt(l,b),pt(r,b),pt(r,t),pt(l,t)]));
   const bounds=corners.flat(),xx=bounds.map(p=>p.x),yy=bounds.map(p=>p.y);
   const left=Math.min(...xx),top=Math.min(...yy),w=Math.max(...xx)-left,h=Math.max(...yy)-top;
   if(!(w>6&&h>6&&w<2000&&h<2200))return null;
   Object.assign(layer.style,{left:left+'px',top:top+'px',width:w+'px',height:h+'px'});
   const ratio=Math.min(2.5,460/w,492/h);
   layer.width=Math.ceil(w*ratio);layer.height=Math.ceil(h*ratio);
   const out=layer.getContext('2d');
   if(!out)return null;
   const panes=new Path2D();
   for(const corners4 of corners){
     corners4.forEach(({x,y},i)=>panes[i?'lineTo':'moveTo']((x-left)*layer.width/w,(y-top)*layer.height/h));
     panes.closePath();
   }
   out.clip(panes);
   // Profile in millimetres. The crown, jaw, scarf, bent arm and programme
   // follow separate pivots. A step moves the shoulders twice per stride.
   const head=new Path2D('M-65 288 L-57 206 Q-84 178 -91 143 C-123 68 -66 13 -2 17 Q79 13 96 87 L98 111 117 143 99 150 102 161 97 169 99 177 94 197 Q89 211 54 207 L47 267Z');
   const cap=new Path2D('M-86 146 Q-126 127 -126 89 C-176 48 -85 -3 -20 1 C40 0 90 14 107 58 L121 63 Q133 71 123 75 Q-36 68 -86 146Z');
   const coat=new Path2D('M-63 208 Q-96 205 -111 228 L-98 266 Q-156 309 -148 426 L-164 718 -203 1040 163 1040 122 639 Q185 468 135 373 L62 266 86 237 Q76 212 36 218Z');
   const wrap=new Path2D('M-93 213 Q-147 232 -166 294 Q-202 359 -248 376 L-222 415 Q-162 398 -133 344 L-60 270Z');
   const sleeve=new Path2D('M-53 -10 Q-7 -74 46 -20 Q74 15 61 88 L48 310 Q21 372 -50 307 Q-72 181 -53 -10Z');
   const ink=document.createElement('canvas');
   ink.width=190;ink.height=200;
   const g=ink.getContext('2d');
   if(!g)return null;
   // Small diffusion kernel approximates the broad penumbra on frosted glass.
   const taps=[[0,0,.54]];
   for(let j=0;j<8;j++){
     const a=j*Math.PI/4;
     taps.push([4*Math.cos(a),4*Math.sin(a),.067],[9*Math.cos(a),9*Math.sin(a),.025]);
   }
   return u=>{
     const x=1.521+(.5-u)*2.12;
     const stride=2*Math.PI*2.12*u/1.18,arm=Math.sin(stride);
     const lift=.016*Math.cos(2*stride-.27);
     const pos=pt(x,2.283+lift);
     const unit=(pt(x,1.283+lift).y-pos.y)*ink.height/(h*1000);
     g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,190,200);
     g.setTransform(unit,0,0,unit,(pos.x-left)*190/w,(pos.y-top)*200/h);
     g.fillStyle='#281922';
     g.save();g.translate(-73,343);g.rotate(-.43*arm);
     g.fill(sleeve);g.translate(0,267);g.rotate(-.46);g.fillRect(-36,0,79,328);g.restore();
     g.fill(coat);
     g.save();g.translate(-80,235);g.rotate(.15*Math.cos(stride-.35));g.translate(80,-235);g.fill(wrap);g.restore();
     g.save();g.translate(12,219);g.rotate(.035*Math.cos(2*stride)-.064);g.translate(0,-219);
     g.fill(head);g.fill(cap);g.restore();
     g.save();g.translate(-14,332);g.rotate(.095*arm);
     g.fill(sleeve);g.translate(2,286);g.rotate(-1.93+.064*arm);
     g.fillRect(-51,-19,101,249);g.beginPath();g.ellipse(0,241,35,60,-.15,0,Math.PI*2);g.fill();
     g.translate(-34,223);g.rotate(2.27);g.fillRect(-13,-152,116,209);g.restore();
     out.clearRect(0,0,layer.width,layer.height);
     for(const [dx,dy,a] of taps){
       out.globalAlpha=a;
       out.drawImage(ink,dx*layer.width/190,dy*layer.height/200,layer.width,layer.height);
     }
   };
 }
 function tick(now){
   frame=0;
   if(!allowed()||s.page!==state.at||!brush){stop();return}
   if(!origin)origin=now;
   const u=Math.min(1,Math.max(0,(now-origin)/duration));
   state.progress=u;
   if(u===1){state.phase='done';state.ends++;clear();return}
   try{brush(u)}catch{stop();return}
   layer.hidden=false;
   state.frames++;
   frame=requestAnimationFrame(tick);
 }
 function plan(){
   if(!allowed()){
     stop(s.page!==state.at||flat||quiet||failed||!loaded);return;
   }
   const a=view.obs();
   if(a.running||a.aim!==camera()||!a.models.foyer){if(s.page!==state.at)stop(true);return}
   const key=s.page+'-'+a.width+'-'+a.height+'-'+a.focal;
   if(key===stamp)return;
   if(state.at===s.page&&state.phase!=='idle'){
     // During rotation keep the same walk, or leave a finished walk at rest.
     stamp=key;
     if(state.phase==='playing'){
       try{brush=prepare()}catch{stop()}
       if(!brush)stop();
     }
     return;
   }
   clear();stamp=key;state.at=s.page;state.phase='waiting';state.progress=state.frames=0;
   timer=setTimeout(()=>{
     timer=0;
     if(!allowed()||s.page!==state.at||view.obs().running){stop();return}
     try{brush=prepare()}catch{brush=null}
     if(!brush){stop();return}
     state.phase='playing';origin=0;state.starts++;frame=requestAnimationFrame(tick);
   },s.page==='foyer'?700:890);
 }
 window.addEventListener('pagehide',()=>stop());
 window.addEventListener('blur',()=>stop());
 return {plan,report:()=>({...state})};
})();

// Project dust from the lit volume once per settled pose. The compositor
// animates tiny points without redrawing the WebGL canvas while idle.
let airFrame=0;
function planAir(){
 passage.plan();
 const air=$('#air');
 if(airFrame)cancelAnimationFrame(airFrame);
 airFrame=0;
 const remove=()=>{air.replaceChildren();delete air.dataset.pose};
 if(quiet||document.hidden||body.dataset.mode!=='live'||!view||s.page==='tour'||s.page==='stage'||s.page==='seats'||s.page==='menu'||intro.phase==='playing'){remove();return}
 airFrame=requestAnimationFrame(()=>{
  airFrame=0;
  if(quiet||document.hidden||body.dataset.mode!=='live'||!view||intro.phase==='playing'){remove();return}
  const a=view.obs(),key=a.aim;
  if(a.running||!['K1','K2','K3','F5'].includes(key)){remove();return}
  const tag=key+'-'+a.width+'-'+a.height+'-'+a.focal+'-'+s.page;
  if(air.dataset.pose===tag)return;
  remove();air.dataset.pose=tag;
  const count=Math.min(a.particles,innerWidth<=760?13:24);
  let seed=3814;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  for(let i=0;i<count;i++){
   const h=random(),side=random()-.5;
   let pt;
   if(key==='K1')pt=[.22+h*2.36+side*.85,1.12+h*3.1,.19+random()*.42];
   if(key==='K3')pt=[side*(3.25+3.1*h),4.4-3.1*h,-1.2+random()*.96];
   if(key==='K2')pt=[side*.47+(h-.5)*.24,1.74+h*.65,.042+random()*.17];
   if(key==='F5')pt=[3.49+side*.94,1.32+h*.78,10.59+random()*.16];
   const p=view.project(pt),q=view.project([pt[0]+(random()-.5)*.067,pt[1]+(key==='K2'?.018:.107),pt[2]+.012]);
   if(p.x<0||p.y<0||p.x>a.width||p.y>a.height)continue;
   if(key==='K2'&&Math.abs(pt[0])<.079&&pt[1]<2.21)continue;
   const t=document.createElement('i'),size=.9+random()*1.45,lifetime=5.1+random()*6;
   t.style.cssText='left:'+p.x+'px;top:'+p.y+'px;width:'+size+'px;height:'+size+'px;--dx:'+(q.x-p.x)+'px;--dy:'+(q.y-p.y)+'px;animation-duration:'+lifetime+'s;animation-delay:-'+random()*lifetime+'s';
   air.appendChild(t);
  }
 });
}
function settle(){planPins();planAir();lightDesk.place()}
let lastCam=camera();
function deskData(){
 if(!['family','card'].includes(s.page)||climate()!=='family'||!byId(s.sel))return [];
 const q=byId(s.sel),pool=families().filter(a=>a.event_id===q.event_id);
 if(!pool.includes(q))return [];
 const start=Math.floor(pool.indexOf(q)/3)*3;
 return pool.slice(start,start+3).map(a=>({id:a.id,label:day(a),time:a.time_local,selected:a.id===s.sel,locked:!!F.status(a)}));
}
function detailClick(hit){
 if(hit.kind==='seat'&&!lightDesk.info().manual&&['home','explore'].includes(s.page)){
   go('seats',s.page==='home'?$('#home-seats'):canvas,null,{chair:hit.id});return
 }
 if(hit.kind==='shelf'&&s.page==='about')readChapter(chapters[hit.index][0]);
 if(hit.kind==='paper')document.getElementById((s.page==='family'?'family-':'date-')+hit.id)?.click();
}
function firstFrame(){
 return s.page==='seats'?seating.frameTime():s.page==='stage'?showHold()?.time:undefined;
}
function show3d(force=false){
 if(s.page!=='menu')lastCam=camera();
 if(view&&loaded&&!flat&&!failed){
   try{view.move(lastCam,quiet,force,s.page,deskData(),climate(),artwork(),firstFrame())}
   catch(e){failure(e.message)}
 }
}
const defaultDesc=$('meta[name="description"]').content;
const baseURL=$('link[rel="canonical"]')?.href;
function pageTitle(home){
 const q=s.page==='card'?byId(s.sel):null;
 const stamp=q&&!s.directEvent?' · '+(F.change(q)?F.change(q)+' · ':'')+F.full(q):'';
 const name=route.querySelector('h2')?.textContent||'Среда';
 document.title=home?'Среда 3D · Демонстрация зала в Анапе':'Демо · '+name+stamp+' · Среда в Анапе';
 const desc=q?[F.status(q),event(q).genre,event(q).age_min+'+','Демо без продажи и регистрации',event(q).description].filter(Boolean).join(' · '):defaultDesc;
 $('meta[name="description"]').content=desc;
 if(baseURL){
   const url=baseURL+(q?linkTo(s).slice(1)+'/':s.page==='times'?'tickets/':'');
   $('link[rel="canonical"]').href=url;
   for(const [key,value] of Object.entries({url,title:document.title,description:desc}))$('meta[property="og:'+key+'"]').content=value;
 }
}
function paint(restore=false,stay=''){
 closeReview();if(album.open)album.close();
 const home=s.page==='home';
 playbill.leave();lightDesk.end(false);seating.leave();tour.exit();theatre.exit();
 hover(null);
 body.dataset.place=placeOf(s);
 body.dataset.page=s.page;body.dataset.cam=camera();

 main.hidden=!home;route.hidden=home;
 const oldTop=stay?scroller().scrollTop:0;
 route.innerHTML=home?'':s.page==='seats'?seating.html():s.page==='stage'?theatre.html():s.page==='tour'?tour.html():s.page==='menu'?menu():s.page==='explore'||s.page==='foyer'?explore(s.page==='foyer'):
  listPages.includes(s.page)?list():s.page==='talk'?talk():s.page==='family'?family():s.page==='contact'?contact():s.page==='about'?about():card();
 if(!home)route.insertAdjacentHTML('beforeend',navigatorBar(placeOf(s)));
 if(s.page==='seats')seating.enter(showHold());
 if(s.page==='tour'){roomAudio.change();modes();tour.enter(restore)}
 else{pageTitle(home);modes();show3d();network();settle();roomAudio.change()}
 if(s.page==='stage')theatre.enter(showHold());
 if(s.page==='afisha')playbill.enter();
 if(home&&replay){
   replay=false;
   if(view&&loaded&&!flat&&!failed&&!quiet)beginIntro(true);
 }
 const wanted=stay|| (restore?s.focus:'');
 const target=(wanted&&document.getElementById(wanted))||(!home?route.querySelector('.marker,h2'):(restore?$('#start'):null));
 if(restore||!home||stay){
   root.scrollTop=restore?s.outer||0:0;
   scroller().scrollTop=restore?s.scroll:oldTop;
   const focus=target?.getClientRects().length?target:home?$('#start'):route.querySelector('h2');
   focus?.focus({preventScroll:true});
   if(restore&&focus?.matches('button,a,select')){
     const r=focus.getBoundingClientRect();
     if(r.top<scroller().getBoundingClientRect().top||r.bottom>innerHeight)focus.scrollIntoView({block:'nearest'});
   }
 }
 if(s.jump&&listPages.includes(s.page)){
   const row=document.getElementById('row-'+s.jump);
   row?.scrollIntoView({block:'center'});row?.focus({preventScroll:true});
   delete s.jump;save();
 }
}
function network(){
 const line=$('.network');
 if(line)line.hidden=navigator.onLine;

}
window.addEventListener('offline',network);window.addEventListener('online',network);
function failure(why){
 endIntro('unavailable',false);
 failed=why||'Не удалось загрузить ресурсы зала';loaded=false;
 console.warn('Среда 3D · '+problem(),String(failed).slice(0,200));
 modes();
}
function reveal(){
 if(!view||flat||failed)return;
 try{
   view.move(lastCam,quiet,true,s.page,deskData(),climate(),artwork(),firstFrame());
   if(intro.phase==='pending'&&s.page==='home'&&!quiet&&!document.hidden)beginIntro(false);
   else view.enable(true);
   if(!view.obs().valid)throw Error('Кадр не готов');
   loaded=true;
   // Включаем сцену только после успешной команды render и проверки WebGL.
   requestAnimationFrame(()=>{
    if(flat||failed)return;
    modes();planPins();
    if(timings.first3d===null){timings.first3d=performance.now();performance.mark('sreda-3d')}
   });
 }catch(e){failure(e.message)}
}
async function init(){
 if(busy||view||flat)return;
 busy=true;
 try{
   // Probe the actual canvas. Reuse this context in Three.js, skip its entire graph if unsupported.
   // WebKit can discard the stopped frame before compositing a previously hidden canvas.
   // Preserve it only on this engine. Idle views must not require a perpetual redraw.
   const keepFrame=navigator.vendor==='Apple Computer, Inc.';
   const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:keepFrame});
   if(!gl)throw Error('WebGL 2 недоступен');
   const {makeView}=await import('./scene.js?v=1843');
   if(flat)return;
   view=await makeView(canvas,gl,{getTint:()=>chosenTint,onPose:pose=>{roomAudio.track(pose);seating.track(pose)},detailClick,onIntro,hover,settled:settle,change:(key,el)=>go(key,el),failed:failure,ready:()=>{failed='';reveal();modes()}});
   timings.instances++;
   if(flat)view.enable(false);else reveal();
 }catch(e){failure(e.message)}
 finally{busy=false}
}
function toggleMotion(value,manual=true){
 if(manual){manualQuiet=value;pref.set('still',value)}
 quiet=manualQuiet||motionPref.matches;
 if(quiet){endIntro('reduced');theatre.pause();lightDesk.end()}
 modes();show3d(quiet);planAir();
}
motionPref.addEventListener('change',ev=>toggleMotion(ev.matches,false));
async function copy(){
 const result=$('.feedback');if(!result)return;
 try{await navigator.clipboard.writeText(address);result.textContent='Адрес скопирован'}
 catch{const input=document.createElement('input');input.value=address;input.readOnly=true;
   result.textContent='Скопируйте выделенный адрес';result.append(input);input.select();
   try{if(document.execCommand('copy'))result.textContent='Адрес скопирован'}catch{}
 }
}
document.addEventListener('click',ev=>{
 const el=ev.target.closest('button[data-do],a[data-do]');
 if(el?.tagName==='A'){
   if(ev.ctrlKey||ev.metaKey||ev.shiftKey||ev.altKey||ev.button!==0)return;
   ev.preventDefault();
 }
 if(!el)return;
 const act=el.dataset.do;
 if(seating.act(act,el)||playbill.act(act,el)||lightDesk.act(act,el)||theatre.act(act,el)||tour.act(act,el))return;
 switch(act){
   case 'permalink':location.hash=el.dataset.id;break;
   case 'book':readChapter(el.dataset.id,el);break;
   case 'zoom':enlarge(Number(el.dataset.id));break;
   case 'photo-forward':picture(s.slide+1);break;
   case 'photo-back':picture(s.slide-1);break;
   case 'by-age':go('afisha',el,null,{age:s.familyAge});break;
   case 'review':showReview();break;
   case 'skip':endIntro('skip');$('#start').focus({preventScroll:true});break;
   case 'replay':replay=true;hall();break;
   case 'back':back();break;
   case 'home':endIntro('choice');if(s.page!=='home')hall();break;
   case 'poster':programme(el);break;
   case 'final-programme':{
     const {slot,day,jump}=destination();
     go('afisha',el,null,{sel:slot?.id||'',day:day||'',jump:jump||''});break;
   }
   case 'date':s.directEvent='';s.picked=s.sel=el.dataset.id;s.pickedDay='';save();paint(false,'date-'+s.sel);break;
   case 'copy':copy();break;
   case 'sound':roomAudio.toggle();break;
   case 'motion':toggleMotion(!quiet);break;
   case 'flat':
     lightDesk.end(false);endIntro('flat',false);flat=!flat;pref.set('flat',flat);
     if(flat){view?.enable(false);loaded=false}
     else if(view)reveal();else init();
     modes();break;
   case 'filters':s.filterOpen=!s.filterOpen;save();paint(false,el.id);break;
   case 'reset':s.filterOpen=false;chooseDay('');s.genre=s.age=s.month='';s.calendar=false;save();paint(false,'day');scroller().scrollTop=0;break;
   case 'month':s.month=el.dataset.id;save();paint(false,el.id);break;
   case 'calendar':s.calendar=!s.calendar;save();paint(false,el.id);break;
   case 'calday':chooseDay(el.dataset.id);s.calendar=false;save();paint(false,'calendar-toggle');scroller().scrollTop=0;break;
   case 'family-date':s.picked=s.sel=el.dataset.id;s.pickedDay='';save();paint(false,el.id);scroller().scrollTop=0;break;
   default:go(act,el,el.dataset.id);
 }
});
document.addEventListener('change',ev=>{
 const el=ev.target;
 if(el.id==='child-age'){
   s.familyAge=el.value;s.sel=lead('family',s.sel,s.familyAge);
   save();paint(false,el.id);scroller().scrollTop=0;return;
 }
 if(!['day','genre','age'].includes(el.id))return;
 if(el.id==='day'){chooseDay(el.value);s.month=el.value.slice(0,7)}
 s[el.id]=el.value;save();paint(false,el.id);
});
document.addEventListener('keydown',e=>{
 if(album.open){
   if(['ArrowRight','ArrowLeft'].includes(e.key)&&!e.metaKey&&!e.ctrlKey&&!e.altKey){
    e.preventDefault();picture(s.slide+(e.key==='ArrowRight'?1:-1));
   }
   return;
 }
 if(review.open||e.defaultPrevented||e.metaKey||e.altKey||e.ctrlKey)return;
 if(s.page==='tour'&&['ArrowLeft','ArrowRight',' '].includes(e.key)){
   if(e.key===' '&&e.target.closest?.('button'))return;
   e.preventDefault();if(!e.repeat)$(e.key===' '?'#walk-pause':e.key==='ArrowRight'?'#walk-next':'#walk-prev').click();
   return;
 }
 if(e.key===' '&&e.target.closest?.('a[data-do]')){e.preventDefault();if(!e.repeat)e.target.closest('a[data-do]').click();return}
 if(!e.target.matches?.('input,select,textarea,[contenteditable]')&&['ArrowLeft','ArrowRight'].includes(e.key)){
   const step=document.getElementById(e.key==='ArrowRight'?'next-stop':'prev-stop');
   if(step){e.preventDefault();step.click();return}
 }
 if(e.key==='Escape'&&!skip.hidden){e.preventDefault();endIntro('escape');$('#start').focus({preventScroll:true});return}
 if(e.key==='Escape'&&s.page!=='home'){e.preventDefault();if(!e.repeat)back()}
});
window.addEventListener('resize',()=>{if(intro.phase==='playing') endIntro('resize',false)});
document.addEventListener('visibilitychange',()=>{if(document.hidden){endIntro('hidden');if(view&&loaded)view.finishMove();snapshot()}});
window.addEventListener('pagehide',()=>endIntro('hidden'));
let visibleSlots;
function refresh(force=false){
  const at=F.now(),token=sessions.filter(q=>F.slot(q)>at).map(a=>a.id).join(',');
  if(!force&&visibleSlots===token)return;
  const initial=visibleSlots===undefined;
  visibleSlots=token;
  if(!initial)remember();
  $('#announce').innerHTML=F.hero(program);
  const link=$('.finalLink');
  if(link)showLink(link,true);
  if(['talk','family'].includes(s.page))s.sel=lead(s.page,s.sel,s.familyAge);
  if(s.directEvent)s.sel=primary(sessions.filter(q=>q.event_id===s.directEvent))||s.sel;
  if(!initial){save();if(!['stage','seats','tour'].includes(s.page))paint(true)}
}
refresh();
setInterval(()=>{if(!document.hidden)refresh()},15000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();planAir()});
if(s.page==='home')s.startHome=true;
if(s.page==='tickets')s.page='times';
save();paint(restored);
window.addEventListener('resize',()=>{hover(null);stillFrame();settle()});
document.fonts.ready.then(planPins);
document.addEventListener('focusin',e=>{
 const pin=e.target.closest?.('.marker');
 if(pin)markPin(pin.dataset.do);
 else hover(null);
});
document.addEventListener('pointerover',e=>{
 const pin=e.target.closest?.('.marker');
 if(pin)markPin(pin.dataset.do);
});
document.addEventListener('pointerout',e=>{
 const pin=e.target.closest?.('.marker');
 if(pin&&!pin.contains(e.relatedTarget))markPin(document.querySelector('.marker:focus-visible')?.dataset.do);
});
requestAnimationFrame(()=>{
 const b=$('#poster').getBoundingClientRect();
 if(b.height&&document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)?.closest('#poster')){
   timings.afisha=performance.now();performance.mark('sreda-afisha');
 }
 requestAnimationFrame(init);
});
})();
