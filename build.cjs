// Сборка статической страницы. Все данные и модули находятся в репозитории.
const fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
require('./src/format.js');
const F=globalThis.SredaProgram;
const d=JSON.parse(read('src/program.json'));
require('./src/validate.cjs')(d);
const motif=require("./src/motif.cjs");
for(const e of d.events)e.motif=motif(e);
const events=new Map(d.events.map(e=>[e.id,e]));
const {pages,head}=require('./src/pages.cjs');
d.sessions=F.sorted(d.sessions);
const at=(d.meta.as_of>'2026-12-27'?d.meta.as_of:'2026-12-27')+'T00:00';
const rows=F.upcoming(d.sessions,at);
const text=q=>(q.old_slot?'Перенос · ':'')+F.date(q)+' · '+F.esc(events.get(q.event_id).title)+' · '+events.get(q.event_id).age_min+'+ · '+(F.status(q,at)||(q.participation==='paid'?'По билету':'Бесплатная регистрация'));
const tags={DATA:JSON.stringify(d).replace(/</g,'\\u003c'),FORMAT:read('src/format.js'),STAMP:F.stamp(d.meta.as_of),HERO:F.hero(d,at),ROWS:F.sorted(d.sessions).filter(q=>F.slot(q)>at).map(q=>'<li>'+text(q)+'</li>').join(''),FAMILY:rows.filter(q=>events.get(q.event_id).family).map(text).join('<br>')||'Программа обновляется.',PLAINLINK:'Демонстрационная версия. Продажа билетов и регистрация отключены.'};
// Sealed list of outbound visitor actions. No form, checkout or remote media.
const links=JSON.parse(read('src/centre.json'));
const allowed=/^(?:https:\/\/(?:center-sreda\.ru\/(?:#(?:about|afisha|kids|contacts)|page46570(2709|6709|8109)\.html)?|vk\.ru\/club243971318|t\.me\/center_sreda|yandex\.ru\/maps\/\?rtext=~Анапа%2C%20улица%20Ленина%2C%203&rtt=auto))$/;
for(const url of Object.values(links))if(!allowed.test(url))throw Error('Проверьте ссылку центра');
function link(k,label){
 if(!Object.hasOwn(links,k))throw Error(k);
 return '<a href="'+F.esc(links[k])+'" rel="noopener noreferrer"'+(links[k].startsWith('https:')?' target="_blank"':'')+'>'+label+'</a>';
}
tags.CENTRE=JSON.stringify(links);
tags.CONTACTS=[['route','Построить маршрут'],['contacts','Связаться с центром'],['vk','ВКонтакте'],['telegram','Telegram'],['subscribe','Подписка на сайте центра']].map(([k,l])=>link(k,l)).join(' · ');
tags.DOCS=[['rules','Правила посещения'],['privacy','Политика конфиденциальности'],['terms','Пользовательское соглашение']].map(([k,l])=>link(k,l)).join('<br>');
tags.ARCHIVE=[['about','О центре и фотогалерея'],['kids','Детская программа'],['afisha','Афиша центра'],['contacts','По вопросам сотрудничества']].map(([k,l])=>link(k,l)).join(' · ');
const asset=name=>name+'?v='+require('node:crypto').createHash('sha256').update(read('docs/'+name)).digest('hex').slice(0,12);
const html=read('src/template.html').replace('href="app.js"','href="'+asset('app.js')+'"').replace('src="app.js"','src="'+asset('app.js')+'"').replace('href="style.css"','href="'+asset('style.css')+'"').replace(/@@([A-Z]+)@@/g,(_,k)=>{if(!Object.hasOwn(tags,k))throw Error(k);return tags[k]});
let audit=html+read('docs/app.js')+read('docs/scene.js')+read('docs/reels.js')+read('docs/style.css');
for(const url of Object.values(links))audit=audit.replaceAll(url,'').replaceAll(F.esc(url),'');
if(/https?:\/\/|tickets_url|<form\b|<iframe\b|timepad\.ru|sendBeacon\(|XMLHttpRequest/i.test(audit.replaceAll('http://www.w3.org/2000/svg','')))throw Error('Обнаружена посторонняя ссылка или форма');
const rootHead=head('Среда 3D · Демонстрация зала в Анапе','Интерактивный зал, афиша и путь до культурного центра. Демонстрационная версия без продажи билетов и регистрации.');
pages(d,JSON.parse(read('src/legacy.json')),at,path.join(__dirname,'docs'));
fs.writeFileSync(path.join(__dirname,'docs/index.html'),html.replace('<!-- HEAD -->',()=>rootHead));
