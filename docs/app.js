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
const lead=(page,prev='')=>{
 const choices=page==='talk'?lectures():families();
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
let quiet=motionPref.matches,flat=false,failed='',view=null,loaded=false,busy=false;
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
 introControl();
 if(focused&&s.page==='home')$('#start').focus({preventScroll:true});
}
function beginIntro(repeat){
 intro.phase='playing';intro.progress=0;intro.frames=0;intro.starts++;
 skip.style.setProperty('--t','0');introControl();
 if(!(repeat?view.startIntro():view.enable(true,true)))endIntro('off',false);
}
const timings={afisha:null,first3d:null,instances:0};
const diagnostic=()=>({...timings,intro:{...intro},mode:body.dataset.mode,page:s.page,place:placeOf(s),date:s.sel,error:failed,quiet,scene:view?.obs()});
Object.defineProperty(window,'sredaStatus',{value:diagnostic});
const keys=entries.map(([key])=>key);
const linkTo=state=>state.page==='card'?(state.directEvent?'#event/'+state.directEvent:'#session/'+state.sel):state.page==='times'?'#tickets':'#'+state.page;
const base={page:'home',place:'',day:'',genre:'',sel:'',focus:'',scroll:0,outer:0,depth:0,previous:'',sreda:7,version,age:'',calendar:false,month:'',directEvent:''};
const placeOf=state=>state.place||({times:'tickets',lectures:'talk'}[state.page])||
  (keys.includes(state.page)?state.page:state.page==='card'?(event(byId(state.sel)).genre==='Лекция'?'talk':'cinema'):'');
function fromURL(){
  const fragment=location.hash.slice(1);
  const id=fragment.match(/^session\/(S\d{2,8})$/)?.[1];
  const eid=fragment.match(/^event\/(E\d{2,8})$/)?.[1];
  if(eid){
    const same=sessions.filter(a=>a.event_id===eid);
    if(same.length)return {...base,page:'card',sel:primary(same)||same.at(-1).id,directEvent:eid};
  }
  if(byId(id))return {...base,page:'card',sel:id};
  const page=fragment==='tickets'?'times':
    [...keys,'times','lectures','menu','explore','foyer'].includes(fragment)?fragment:'home';
  return {...base,page,sel:['talk','family'].includes(page)?lead(page):'',startHome:page==='home'};
}
const owns=entry=>entry?.sreda===7&&entry.version===version&&location.hash===linkTo(entry);
const restored=owns(history.state);
let s=restored?{...history.state}:fromURL();
// The fragment is sufficient for direct entry. History adds focus, filters and scroll.
if(!history.state&&!location.hash&&!quiet&&s.page==='home'&&!document.hidden){
 let first=true;
 try{
  first=sessionStorage.getItem('sreda-intro-v7')!=='seen';
  sessionStorage.setItem('sreda-intro-v7','seen');
 }catch{}
 if(first)intro.phase='pending';
}
history.scrollRestoration='manual';
function save(){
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
  s.focus=el?.id||document.activeElement?.id||'';s.scroll=scroller().scrollTop;s.outer=root.scrollTop;save();
}
function go(page,el,sel,extras={}){
  endIntro('choice',false);
  remember(el===canvas?document.getElementById('point-'+page)||$('#look'):el);
  const old=s.page;
  const homeFocus=old==='home'?s.focus:s.homeFocus;
  const stepping=el?.classList.contains('step');
  s={...s,page,directEvent:'',place:'',focus:'',scroll:0,outer:0,previous:old,depth:s.depth+1,homeFocus,...extras};
  if(sel)s.sel=sel;
  if(page==='talk'||page==='family')s.sel=lead(page,s.sel);
  if(page==='tickets'){
    s.place='tickets';
    s.page=s.sel?'card':'times';
  }
  if(listPages.includes(s.page)){s.day=s.genre=s.age=s.month='';s.calendar=false}
  history.pushState(s,'',linkTo(s));
  paint(false,stepping?el.id:'');
}
function hall(){
  if(s.startHome&&canReturn(s.depth)){history.go(-s.depth);return}
  s={...base,sel:s.sel,focus:s.homeFocus||'start',startHome:true};save();paint(true);
}
function back(){if(s.depth&&canReturn(1))history.back();else hall()}
function programme(el){
  if(listPages.includes(s.previous)&&s.depth){back();return}
  go('afisha',el,null,{jump:s.sel});
}
function restore(entry){
  endIntro('history');
  const was=s;
  s=owns(entry)?{...entry}:fromURL();
  if(owns(entry)&&was.depth>s.depth&&was.sel){
    // Keep a selected showing on return, but never mix dates for unrelated events.
    if(!['talk','family','card'].includes(s.page)||(s.page==='family'&&isFamily(was.sel)))s.sel=was.sel;
  }
  if(['talk','family'].includes(s.page))s.sel=lead(s.page,s.sel);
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
  body.dataset.mode=mode;
 if(mode!=='live')hover(null);
  $$('.switch').forEach(el=>{
    const f=el.dataset.do==='flat';
    el.setAttribute('aria-checked',String(f?mode==='flat':quiet));
    el.disabled=f?!!failed:motionPref.matches;
    el.title=el.disabled?(f?problem()+'. Афиша работает без 3D.':'Включено ограничение движения в системе'):'';
  });
  const stamp=$('#stamp');
  stamp.textContent=(failed?'3D недоступно · ':'')+'Тестовая афиша · '+mark;
  $('#look').hidden=mode==='flat';
  $('#status').textContent=failed?problem()+'. Афиша и выбор сеанса работают без 3D.':'';
}
const top=(right='contact')=>'<div class="topbar">'+btn('to-hall','home',icon('arrow','back')+'В зал')+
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
  headline('Меню')+'<nav class="sections" aria-label="Разделы">'+entries.map(([key,obj,title])=>
    routeLink('menu-'+key,key,'<small>'+num(key)+'</small><span>'+title+'</span><em>'+obj+'</em>'+icon('next'))).join('')+
  '</nav><div class="sideModes"><div class="eyebrow">Отображение</div>'+switches('m')+btn('replay','replay',icon('compass')+'Смотреть вступление','again')+'</div>'+meta(),'menu');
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
function planPins(){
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
 const [,obj,title]=entries[keys.indexOf(key)];
 if(hint.dataset.key!==key){
   hint.dataset.key=key;
   hint.innerHTML='<small>'+obj+'</small><b>'+title+'</b>'+icon('next');
 }
 hint.hidden=false;
 const x=Math.min(canvas.clientWidth-hint.offsetWidth-12,Math.max(12,pt.x-hint.offsetWidth/2));
 hint.style.left=x+'px';
 hint.style.top=(pt.y>190?pt.y-hint.offsetHeight-25:pt.y+25)+'px';
}
function camera(){
 if(s.page==='foyer')return 'F';
 return {afisha:'ST',cinema:'K3',talk:'K2',about:'F4',family:'F5',tickets:'F6',contact:'F7'}[placeOf(s)]||'K1';
}
const joinMeta=e=>'<div class="facts">'+safe(e.genre)+' <i></i> '+e.age_min+'+ <i></i> '+duration(e)+'</div>';
const choose=(sid,label='Выбрать сеанс')=>btn('continue','card',label+icon('arrow'),'pill olive full','data-id="'+sid+'"');
const moved=a=>a.old_slot&&a.old_slot!==F.slot(a)?'<p class="moved">Перенос с '+F.stamp(a.old_slot.slice(0,10))+' в '+a.old_slot.slice(11)+'. Новое время — '+date(a)+'.</p>':'';
const sign=q=>q.participation==='free_registration'?'Бесплатная регистрация':'По билету';
const repeated=q=>sessions.some(other=>other.event_id===q.event_id&&other.id!==q.id);
const warning=q=>repeated(q)?'В Timepad потребуется повторно выбрать эту дату.':'Время указано по Анапе.';
const review=$('#review');
const closeReview=()=>{if(review.open)review.close()};
function showReview(){
 const q=byId(s.sel);
 if(!q||F.status(q)){refresh(true);return}
 const free=q.participation==='free_registration';
 $('.review-kind').textContent=free?'Бесплатная регистрация':'Платный показ';
 $('#review-title').textContent=event(q).title;
 $('.review-slot').textContent=day(q)+' '+q.date_local.slice(0,4)+' · '+q.time_local;
 $('.review-venue').textContent=q.venue;
 $('.review-note').textContent=warning(q);
 $('.review-block').textContent=free?'Запись отключена. Регистрация не создана.':'Продажа отключена. Места не забронированы.';
 review.showModal();
 $('#review-return').focus({preventScroll:true});
}
$('#review-close').onclick=$('#review-return').onclick=closeReview;
review.addEventListener('click',ev=>{
 if(ev.target!==review)return;
 const b=review.getBoundingClientRect();
 if(ev.clientX<b.left||ev.clientX>b.right||ev.clientY<b.top||ev.clientY>b.bottom)closeReview();
});
function ticket(q){
  const free=q.participation==='free_registration',status=F.status(q);
  const lead=moved(q)+'<div class="demo"><i></i>Демонстрация · '+(free?'запись отключена':'продажа отключена')+'</div>';
  if(status)return lead+'<p class="unavailable" role="status">'+status+' · '+date(q)+'</p>'+
    btn('check-contact','contact','Связаться с центром','pill olive full');
  return lead+'<div class="confirm" aria-live="polite"><strong>Вы выбрали '+date(q)+'.</strong> <span>'+warning(q)+'</span></div>'+
   '<p class="network" role="status" hidden>Нет соединения. Выбранная дата сохранена. Контакты центра доступны ниже.</p>'+
   btn('preview-choice','review',(free?'Регистрация':'Билет')+' · демо'+icon('ticket'),'pill olive full','aria-haspopup="dialog"')+
   '<div class="help">'+btn('help','contact','Контакты центра')+'</div>';
}
const period=rows=>{
  const first=rows[0]?.date_local,last=rows.at(-1)?.date_local;
  return !first?'':F.caption(first)+(first.slice(0,7)===last.slice(0,7)?'':' — '+F.caption(last));
};
function card(){
 const q=byId(s.sel),e=event(q), dates=sessions.filter(a=>a.event_id===q.event_id);
 const long=e.title.length>20,years=new Set(dates.map(a=>a.date_local.slice(0,4)));
 const rows=dates.map(a=>btn('date-'+a.id,'date','<span class="radio">'+icon('check')+'</span>'+
   '<b>'+day(a)+(years.size>1?' '+a.date_local.slice(0,4):'')+'</b><span>'+(F.status(a)||(a===q?'Выбрано':week(a)))+'</span><strong>'+a.time_local+'</strong>','date'+(F.status(a)?' muted':''),'data-id="'+a.id+'" aria-pressed="'+(a===q)+'"')).join('');
 return top('poster')+panel(backline(true)+'<div class="eyebrow type">'+safe(e.caption||e.genre)+'</div>'+
   headline(safe(e.title),'class="'+(long?'long':'')+'"')+joinMeta(e)+(e.speaker?'<p class="speaker">'+safe(e.speaker)+' · '+sign(q)+'</p>':'')+
   '<p class="desc">'+safe(e.description)+'</p><div class="month"><b>'+period(dates)+'</b><span>Время Анапы</span></div>'+
   '<div class="dates">'+rows+'</div>'+ticket(q)+
   '<details class="information"><summary>О событии и месте показа</summary><p class="mobile-description">'+safe(e.description)+'</p><p>'+safe(q.venue)+'</p>'+
   '<a class="permalink" href="#event/'+e.id+'">Все даты события '+icon('arrow')+'</a><a class="permalink" href="#session/'+q.id+'">Ссылка на сеанс '+icon('arrow')+'</a></details>'+foot(),'card');
}
function filters(){
 const screenings=pool(),days=[...new Set(screenings.map(a=>a.date_local))],genres=[...new Set(screenings.map(a=>event(a).genre))];
 const selector=(id,caption,items,format,label=caption)=>'<select id="'+id+'" aria-label="'+label+'" class="'+(s[id]?'on':'')+'"><option value="">'+caption+'</option>'+
   items.map(k=>'<option value="'+safe(k)+'" '+(k===s[id]?'selected':'')+'>'+format(k)+'</option>').join('')+'</select>';
 return '<div class="filters">'+selector('day','Все даты',days,k=>day({date_local:k})+(days[0].slice(0,4)!==days.at(-1).slice(0,4)?' '+k.slice(0,4):''))+
   selector('genre','Все жанры',genres,safe)+selector('age','Возраст',['0','6','12','16','18'],k=>({'0':'0–5 лет','6':'6–11 лет','12':'12–15 лет','16':'16–17 лет','18':'18 лет и старше'})[k],'Возраст зрителя')+'</div>';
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
function list(){
 const title={afisha:'Афиша',cinema:'Кино и театр в кино',times:'Билеты',lectures:'Лекции и встречи'}[s.page];
 const all=pool(),src=all.filter(a=>(!s.day||a.date_local===s.day)&&matches(a));
 if(!all.length)return top()+panel(backline()+headline(title)+blank()+foot(),'programme');
 let current='',rows='';
 for(const a of src){
  const e=event(a),chosen=s.sel===a.id;
  if(!s.day&&a.date_local!==current){
    current=a.date_local;rows+='<h3 class="day">'+day(a)+' · '+week(a)+'</h3>';
  }
  rows+=btn('row-'+a.id,'card','<span><span class="line"><strong>'+a.time_local+'</strong><span>'+e.age_min+'+</span>'+
    (chosen?'<b>'+icon('check')+'Выбрано</b>':'')+'</span><span class="row-title">'+safe(e.title)+'</span><span class="category">'+safe(e.genre)+(a.participation==='free_registration'?' · Бесплатная регистрация':'')+(a.old_slot&&a.old_slot!==F.slot(a)?' · Перенос':'')+(F.status(a)?' · '+F.status(a):'')+'</span></span>'+icon('next'),'entry '+(chosen?'chosen':''),'data-id="'+a.id+'"' );

 }
 const count=new Set(src.map(a=>a.event_id)).size;
 const toggle=btn('calendar-toggle','calendar',icon('calendar')+(s.calendar?'Список':'Календарь'),'calToggle','aria-expanded="'+s.calendar+'"');
 const reset=btn('reset','reset','Сбросить фильтры','resetFilters');
 return top()+panel(backline()+headline(title)+(s.page==='times'?'<p>Выберите сеанс для просмотра. В демо нет продажи и регистрации.</p>':'')+
  '<div class="month dateHead"><b>'+period(all)+'</b>'+toggle+'</div>'+filters()+(s.calendar?calendar(all):'')+
  '<div class="tally"><span role="status">Событий '+count+' · Сеансов '+src.length+'</span>'+((s.day||s.genre||s.age)?reset:'<small>Время Анапы</small>')+'</div>'+
  '<div id="list">'+(rows||alternative(all))+'</div>'+foot(),'programme');
}
function talk(){
 const a=byId(s.sel);
 if(!a||event(a).genre!=='Лекция')return top('poster')+panel(backline()+blank('Лекции и встречи')+meta(),'talk');
 const e=event(a);
 return top('poster')+'<div class="talkTitle">'+star()+'Лекции и встречи</div>'+panel(backline()+
 '<div class="eyebrow">'+safe(e.genre)+' · '+e.age_min+'+ · '+duration(e)+'</div>'+headline(safe(e.title))+
 '<dl>'+(e.speaker?'<dt>Ведущая</dt><dd>'+safe(e.speaker)+'</dd>':'')+'<dt>Участие</dt><dd>'+sign(a)+'</dd></dl>'+
 '<div class="talkAct"><strong>'+date(a)+'</strong>'+choose(a.id)+'</div>'+btn('all-lectures','lectures','Все лекции'+icon('arrow'),'textLink')+meta(),'talk');
}
function family(){
 const a=byId(s.sel);
 if(!a||!isFamily(a.id))return top('poster')+panel(backline()+blank('Семейная программа обновляется')+meta(),'family');
 const e=event(a);
 const choices=[...new Set(families().map(q=>q.event_id))].map(id=>families().find(q=>q.event_id===id)).filter(q=>q.event_id!==e.id);
 return top('poster')+panel(backline()+'<div class="eyebrow">'+star()+'Детям</div>'+headline(safe(e.title))+
 '<div class="facts"><b>'+safe(e.caption||e.genre)+'</b> <i></i> '+e.age_min+'+ <i></i> '+duration(e)+'</div><p class="familyTime"><b>'+date(a)+'</b> · '+a.date_local.slice(0,4)+'</p>'+
 '<img class="studio" src="assets/studio.webp" alt="Бумажная звезда на столе мастерской">'+ticket(a)+btn('other','card','Другие сеансы'+icon('arrow'),'pill ghost full','data-id="'+a.id+'"')+
 (choices.length?'<h3 class="moreFamily">Ещё для семьи</h3>'+choices.map(q=>btn('family-'+q.id,'family-date','<strong>'+safe(event(q).title)+'</strong><span>'+date(q)+' · '+event(q).age_min+'+</span>','suggest','data-id="'+q.id+'"')).join(''):'')+foot(),'family');
}
const address='Анапа, улица Ленина, 3';
function contact(){
 return top('poster')+panel(backline()+'<div class="eyebrow">Контакты</div>'+headline('Как добраться')+
 '<div class="plaque">'+icon('pin')+'Анапа<strong>улица Ленина, 3</strong></div>'+
 '<h3>Где вход</h3><p>Со стороны ресторана «Луи Пастер». Этот ориентир указан в Timepad.</p>'+
 '<h3>Перед визитом</h3><p>Позвоните, чтобы уточнить путь до двери и возможность пройти без ступеней.</p>'+
 '<a id="call" class="pill olive full" href="tel:+79166504726">'+icon('phone')+'+7 (916) 650-47-26</a>'+
 btn('copy','copy','Скопировать адрес','pill ghost full')+'<p class="feedback" aria-live="polite"></p>'+meta(),'contact');
}
function about(){
 return top('poster')+panel(backline()+'<div class="eyebrow">Анапа</div>'+headline('О центре')+
 '<p class="lead">В «Среде» можно увидеть спектакль на большом экране, посмотреть кино и обсудить искусство на встрече с лектором.</p>'+
 '<h3>Галерея</h3><p>Здесь появятся фотографии зала и мастерской после согласования с центром. Сейчас зал показан таким, каким мы его представили.</p>'+
 '<h3>Партнёры</h3><p>Список организаций и ссылки опубликуем после подтверждения центра.</p>'+
 btn('go-calendar','afisha',icon('calendar')+'Афиша','pill olive full')+foot(),'about');
}
let lastCam=camera();
function show3d(force=false){
 if(s.page!=='menu')lastCam=camera();
 if(view&&loaded&&!flat&&!failed){
   try{view.move(lastCam,quiet,force,s.page)}
   catch(e){failure(e.message)}
 }
}
function paint(restore=false,stay=''){
 closeReview();
 const home=s.page==='home';
 hover(null);
 body.dataset.place=placeOf(s);
 body.dataset.page=s.page;body.dataset.cam=camera();
 main.hidden=!home;route.hidden=home;
 const oldTop=stay?scroller().scrollTop:0;
 route.innerHTML=home?'':s.page==='menu'?menu():s.page==='explore'||s.page==='foyer'?explore(s.page==='foyer'):
  listPages.includes(s.page)?list():s.page==='talk'?talk():s.page==='family'?family():s.page==='contact'?contact():s.page==='about'?about():card();
 if(!home)route.insertAdjacentHTML('beforeend',navigatorBar(placeOf(s)));
 document.title='Демо · '+(home?'Среда · Культурный центр':(route.querySelector('h2')?.textContent||'Среда')+' · Среда')+' в Анапе';
 modes();show3d();network();planPins();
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
     if(r.top<0||r.bottom>innerHeight)focus.scrollIntoView({block:'nearest'});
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
   view.move(lastCam,quiet,true,s.page);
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
   const {makeView}=await import('./scene.js');
   if(flat)return;
   view=await makeView(canvas,{onIntro,hover,settled:planPins,change:(key,el)=>go(key,el),failed:failure,ready:()=>{failed='';reveal();modes()}});
   timings.instances++;
   if(flat)view.enable(false);else reveal();
 }catch(e){failure(e.message)}
 finally{busy=false}
}
function toggleMotion(value){if(value)endIntro('reduced');quiet=value;modes();show3d(quiet)}
motionPref.addEventListener('change',ev=>toggleMotion(ev.matches));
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
 switch(act){
   case 'review':showReview();break;
   case 'skip':endIntro('skip');$('#start').focus({preventScroll:true});break;
   case 'replay':replay=true;hall();break;
   case 'back':back();break;
   case 'home':endIntro('choice');if(s.page!=='home')hall();break;
   case 'poster':programme(el);break;
   case 'date':s.directEvent='';s.sel=el.dataset.id;save();paint(false,el.id);break;
   case 'copy':copy();break;
   case 'motion':toggleMotion(!quiet);break;
   case 'flat':
     endIntro('flat',false);flat=!flat;
     if(flat){view?.enable(false);loaded=false}
     else if(view)reveal();else init();
     modes();break;
   case 'reset':s.day=s.genre=s.age=s.month='';s.calendar=false;save();paint(false,'day');scroller().scrollTop=0;break;
   case 'month':s.month=el.dataset.id;save();paint(false,el.id);break;
   case 'calendar':s.calendar=!s.calendar;save();paint(false,el.id);break;
   case 'calday':s.day=el.dataset.id;s.calendar=false;save();paint(false,'calendar-toggle');scroller().scrollTop=0;break;
   case 'family-date':s.sel=el.dataset.id;save();paint(false,el.id);scroller().scrollTop=0;break;
   default:go(act,el,el.dataset.id);
 }
});
document.addEventListener('change',ev=>{
 const el=ev.target;
 if(!['day','genre','age'].includes(el.id))return;
 if(el.id==='day')s.month=el.value.slice(0,7);
 s[el.id]=el.value;save();paint(false,el.id);
});
document.addEventListener('keydown',e=>{
 if(review.open||e.defaultPrevented||e.metaKey||e.altKey||e.ctrlKey)return;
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
  const token=available().map(a=>a.id).join(',');
  if(!force&&visibleSlots===token)return;
  const initial=visibleSlots===undefined;
  visibleSlots=token;
  if(!initial)remember();
  $('#announce').innerHTML=F.hero(program);
  if(['talk','family'].includes(s.page))s.sel=lead(s.page,s.sel);
  if(s.directEvent)s.sel=primary(sessions.filter(q=>q.event_id===s.directEvent))||s.sel;
  if(!initial){save();paint(true)}
}
refresh();
setInterval(()=>{if(!document.hidden)refresh()},15000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
if(s.page==='home')s.startHome=true;
if(s.page==='tickets')s.page='times';
save();paint(restored);
window.addEventListener('resize',()=>{hover(null);planPins()});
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
