globalThis.SredaProgram=(()=>{
 const months='января февраля марта апреля мая июня июля августа сентября октября ноября декабря'.split(' ');
 const names='Январь Февраль Март Апрель Май Июнь Июль Август Сентябрь Октябрь Ноябрь Декабрь'.split(' ');
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const now=()=>new Date(Date.now()+10800000).toISOString().slice(0,16);
 const slot=q=>q.date_local+'T'+q.time_local;
 const day=q=>Number(q.date_local.slice(8))+' '+months[Number(q.date_local.slice(5,7))-1];
 const date=q=>day(q)+', '+q.time_local;
 const caption=d=>names[Number(d.slice(5,7))-1]+' '+d.slice(0,4);
 const stamp=s=>s.split('-').reverse().join('.');
 const duration=e=>{
   if(e.duration_range_min){
     const [a,b]=e.duration_range_min;
     return a%60===0&&b%60===0?a/60+'–'+b/60+(b/60>=2&&b/60<=4?' часа':' ч'):a+'–'+b+' мин';
   }
   const n=e.duration_min;
   if(n>=95)return Math.floor(n/60)+' ч'+(n%60?' '+n%60+' мин':'');
   return n+' '+(n%10===1&&n%100!==11?'минута':n%10>=2&&n%10<=4&&!(n%100>=12&&n%100<=14)?'минуты':'минут');
 };
 const status=(q,at=now())=>q.status==='cancelled'?'Сеанс отменён':slot(q)<=at?'Сеанс прошёл':
   q.status==='closed'?'Продажи завершены':q.status==='check'?'Уточните в центре':'';
 const sorted=rows=>[...rows].sort((a,b)=>slot(a).localeCompare(slot(b))||a.id.localeCompare(b.id));
 const upcoming=(rows,at=now())=>sorted(rows.filter(q=>q.status!=='cancelled'&&slot(q)>at));
 const feature=(rows,at=now())=>upcoming(rows,at).find(q=>q.status==='listed')||upcoming(rows,at)[0];
 const change=(q,at=now())=>status(q,at)||(q.old_slot?'Перенос':'');
 const full=q=>day(q)+' '+q.date_local.slice(0,4)+' · '+q.time_local;
 function hero(d,at=now()){
   const q=feature(d.sessions,at),e=q&&d.events.find(x=>x.id===q.event_id);
   const empty=!q;
   const notice=q&&change(q,at);
   const title=e?.title||'Афиша обновляется';
   return '<div class="eyebrow"><svg><use href="#star"/></svg>'+(empty?'Культурный центр':'Ближайший показ')+'</div>'+
    '<h1 class="'+(title.length>28?'extraLong':title.length>12?'wrapTitle':'')+'">'+esc(title)+'</h1>'+
    '<div class="details">'+(q?'<strong>'+(notice?notice+' · ':'')+date(q)+'</strong><span>'+esc(e.genre)+' <i></i> '+e.age_min+'+ <i></i> '+duration(e)+'</span>':'<strong>Новые даты появятся здесь.</strong>')+'</div>'+
    '<p class="flatOnly">'+esc(e?.description||'Уточнить программу можно в центре.')+'</p>'+
    '<div class="actions"><button id="start" data-do="'+(q?'card':'contact')+'" data-id="'+(q?.id||'')+'" class="pill mainbtn">'+(q?(status(q,at)?'Подробнее':'Выбрать сеанс'):'Контакты')+'<svg><use href="#arrow"/></svg></button>'+
    '<button id="poster" data-do="afisha" class="pill ghost"><svg><use href="#calendar"/></svg>Афиша</button></div>'+
    '<div class="flatOnly mobileLinks"><button id="flat-tick" data-do="tickets"><svg><use href="#ticket"/></svg>Билеты</button><button id="flat-contact" data-do="contact"><svg><use href="#pin"/></svg>Как добраться</button></div>'+
    '<div class="fast front"><b>Демо</b><span>Продажа и регистрация отключены</span></div>';
 }
 return {esc,now,slot,day,date,caption,stamp,duration,status,change,full,sorted,upcoming,feature,hero};
})();
