'use strict';
const check=(ok,message)=>{if(!ok)throw new Error(message)};
const text=(v,len=500)=>typeof v==='string' && v===v.trim() && v.length>0 && v.length<=len && !/[<>\x00-\x1f]|https?:|www\./i.test(v);
const keys=(obj,fields,label)=>check(obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).sort().join(' ')===fields.split(' ').sort().join(' '),'Неверный набор полей · '+label);
const date=v=>typeof v==='string'&&/^20\d\d-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const time=v=>typeof v==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const minutes=n=>Number.isInteger(n)&&n>=1&&n<=720;
const slot=q=>q.date_local+'T'+q.time_local;
function validate(d,previous){
 keys(d,'meta events sessions','файл');
 keys(d.meta,'schema as_of timezone city demo','описание');
 const m=d.meta;
 check(m.schema===6&&m.demo===true&&m.timezone==='Europe/Moscow'&&m.city==='Анапа'&&date(m.as_of),'Проверьте версию, дату, город и режим демо');
 check(['events','sessions'].every(k=>Array.isArray(d[k])&&d[k].length>0),'Пустая программа');
 const events=new Map(),sessions=new Map(),occupied=new Set();
 for(const e of d.events){
  keys(e,'id title genre description age_min duration_min duration_range_min speaker family caption','событие');
  check(typeof e.id==='string'&&/^E\d{2,8}$/.test(e.id)&&!events.has(e.id),'Неверный или повторный код события');
  check(text(e.title,100)&&text(e.description,1500)&&text(e.genre,50)&&(e.caption===''||text(e.caption,90))&&(e.speaker===null||text(e.speaker,100)),e.id+' · описание');
  check([0,6,12,16,18].includes(e.age_min)&&typeof e.family==='boolean',e.id+' · возраст или семейная программа');
  const r=e.duration_range_min;
  check((r===null&&minutes(e.duration_min))||(e.duration_min===null&&Array.isArray(r)&&r.length===2&&r.every(minutes)&&r[0]<r[1]),e.id+' · длительность');
  events.set(e.id,e);
 }
 for(const q of d.sessions){
  keys(q,'id event_id date_local time_local participation venue status old_slot','сеанс');
  check(typeof q.id==='string'&&/^S\d{2,8}$/.test(q.id)&&!sessions.has(q.id)&&events.has(q.event_id),'Повторный код или неизвестное событие');
  check(date(q.date_local)&&time(q.time_local),q.id+' · проверьте дату и время');
  check(q.old_slot===''||(typeof q.old_slot==='string'&&q.old_slot.length===16&&date(q.old_slot.slice(0,10))&&q.old_slot[10]==='T'&&time(q.old_slot.slice(11))&&q.old_slot!==slot(q)),q.id+' · проверьте прежнюю дату');
  check(['cancelled','listed','closed','check'].includes(q.status)&&['paid','free_registration'].includes(q.participation)&&q.venue==='Культурный центр «Среда», Анапа, ул. Ленина, 3',q.id+' · статус, адрес или участие');
  if(q.status!=='cancelled'){
   check(!occupied.has(slot(q)),q.id+' · в зале уже есть сеанс в это время');
   occupied.add(slot(q));
  }
  sessions.set(q.id,q);
 }
 for(const id of events.keys())check(d.sessions.some(q=>q.event_id===id),id+' · нет сеансов');
 if(previous){
  check(m.as_of>=previous.meta.as_of,'Выгрузка устарела');
  for(const old of previous.sessions){
   const q=sessions.get(old.id);
   check(q&&q.event_id===old.event_id,old.id+' · сохраните код и событие, для отмены используйте cancelled');
   check(q.old_slot===(slot(q)===slot(old)?old.old_slot:slot(old)),q.id+' · при переносе укажите точное прежнее время, иначе сохраните old_slot');
  }
 }
 return d;
}
module.exports=validate;
