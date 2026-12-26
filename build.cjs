// Сборка статической страницы. Все данные и модули находятся в репозитории.
const fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
require('./src/format.js');
const F=globalThis.SredaProgram;
const d=JSON.parse(read('src/program.json'));
if(!d.meta.demo||d.meta.timezone!=='Europe/Moscow')throw Error('Ожидается тестовый набор');
const events=new Map(d.events.map(e=>[e.id,e]));
const codes=new Set();
for(const q of d.sessions){
 if(!events.has(q.event_id)||codes.has(q.id)||!/^S\d+$/.test(q.id)||!(q.status==='listed'||['cancelled','closed','check'].includes(q.status)))throw Error('Проверьте '+q.id);
 codes.add(q.id);
}
d.sessions=F.sorted(d.sessions);
const at='2026-12-27T00:00';
const rows=F.upcoming(d.sessions,at);
const text=q=>F.date(q)+' · '+F.esc(events.get(q.event_id).title)+' · '+events.get(q.event_id).age_min+'+ · '+(F.status(q,at)||(q.participation==='paid'?'По билету':'Бесплатная регистрация'));
const tags={DATA:JSON.stringify(d).replace(/</g,'\\u003c'),FORMAT:read('src/format.js'),STAMP:F.stamp(d.meta.as_of),HERO:F.hero(d,at),ROWS:rows.map(q=>'<li>'+text(q)+'</li>').join(''),FAMILY:rows.filter(q=>events.get(q.event_id).family).map(text).join('<br>')||'Программа обновляется.',PLAINLINK:'Демонстрационная версия. Продажа билетов и регистрация отключены.'};
const asset=name=>name+'?v='+require('node:crypto').createHash('sha256').update(read('docs/'+name)).digest('hex').slice(0,12);
const html=read('src/template.html').replace('src="app.js"','src="'+asset('app.js')+'"').replace('href="style.css"','href="'+asset('style.css')+'"').replace(/@@([A-Z]+)@@/g,(_,k)=>{if(!Object.hasOwn(tags,k))throw Error(k);return tags[k]});
if(/https?:\/\/|tickets_url|<form\b/i.test((html+read('docs/app.js')).replaceAll('http://www.w3.org/2000/svg','')))throw Error('Обнаружена внешняя ссылка или форма');
fs.writeFileSync(path.join(__dirname,'docs/index.html'),html);
