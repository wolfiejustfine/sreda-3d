'use strict';
const fs=require('node:fs'),path=require('node:path');
const base='https://wolfiejustfine.github.io/sreda-3d/';
const image='preview.jpg';
const plain='Демонстрационная афиша. Продажа и регистрация отключены.';
const esc=s=>globalThis.SredaProgram.esc(s);
function head(title,description,route=''){
 const url=base+route;
 return [
 '<title>'+esc(title)+'</title>',
 '<meta name="description" content="'+esc(description)+'">',
 '<link rel="canonical" href="'+url+'">',
 '<meta property="og:type" content="website">',
 '<meta property="og:locale" content="ru_RU">',
 '<meta property="og:site_name" content="Среда 3D">',
 '<meta property="og:url" content="'+url+'">',
 '<meta property="og:title" content="'+esc(title)+'">',
 '<meta property="og:description" content="'+esc(description)+'">',
 '<meta property="og:image" content="'+base+image+'">',
 '<meta property="og:image:alt" content="Сцена и красные кресла в 3D-зале «Среды»">',
 '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">',
 '<meta name="twitter:card" content="summary_large_image">'
 ].join('\n');
}
function pages(d,legacy,at,dir){
 const F=globalThis.SredaProgram;
 const out=new Map();
 if(!fs.existsSync(path.join(dir,image)))throw Error('Нет изображения зала');
 function add(route,target,title,desc,canonical=route){
  const prefix='../'.repeat(route.split('/').length-1),href=prefix+'#'+target;
  const html=['<!doctype html><html lang="ru"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width,initial-scale=1">',
    '<meta name="robots" content="noindex,nofollow">',
    '<meta name="sreda-release" content="1.0.0-stage.17">',head(title,desc,canonical),
    '<style>body{background:#211916;color:#fff4db;font:1.15rem/1.5 system-ui;margin:9vh auto;max-width:38em;padding:1.25rem}h1{font:2rem Georgia,serif}a{color:#f5dc8c;padding:.6em 0;display:block}</style>',
    '</head><body><main><h1>'+esc(title)+'</h1><p>'+esc(desc)+'</p>',
    '<p>Анапа, улица Ленина, 3. Вход со стороны ресторана «Луи Пастер».</p>',
    '<a href="'+href+'">Открыть в зале</a><a href="'+prefix+'#afisha">Вся афиша</a>',
    '<a href="'+prefix+'#contacts">Контакты центра</a></main>',
    '<script>location.replace('+JSON.stringify(href)+')</script></body></html>'].join('\n');
  out.set(route,html);
 }
 const full=q=>F.day(q)+' '+q.date_local.slice(0,4)+' · '+q.time_local;
 for(const e of d.events){
  add('event/'+e.id+'/','event/'+e.id,'Демо · '+e.title+' · Среда в Анапе',e.genre+' · '+e.age_min+'+. '+plain+' '+e.description);
 }
 for(const q of d.sessions){
  const e=d.events.find(e=>e.id===q.event_id);
  const title='Демо · '+e.title+' · '+full(q)+' · Среда в Анапе';
  const notice=[F.status(q,at),q.old_slot?'Перенос с '+F.stamp(q.old_slot.slice(0,10))+' в '+q.old_slot.slice(11):''].filter(Boolean).join('. ');
  const desc=(notice?notice+'. ':'')+e.genre+' · '+e.age_min+'+. '+plain+' '+e.description;
  const key='session/'+q.id;
  add(key+'/',key,title,desc);
  for(const [old,id] of Object.entries(legacy))if(id===q.id)add(old.slice(1)+'/',key,title,desc,key+'/');
 }
 for(const [old,id] of Object.entries(legacy)){
  if(!/^\/tpost\/[a-z0-9-]+$/.test(old)||!d.sessions.some(q=>q.id===id))throw Error('Некорректный прежний путь');
 }
 add('tickets/','tickets','Билеты и регистрация · Среда в Анапе',plain);
 for(const [route,html] of out){
  const folder=path.join(dir,route);
  fs.mkdirSync(folder,{recursive:true});
  fs.writeFileSync(path.join(folder,'index.html'),html);
 }
}
module.exports={head,pages};
