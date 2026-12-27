// Один редактор, локальная копия. Публикация и сетевые обращения отсутствуют.
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {spawnSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const validate=require('./src/validate.cjs');
const root=__dirname, source='src/program.json',history=path.join(root,'.history');
const get=(dir,key)=>path.join(dir,key);
const read=name=>JSON.parse(fs.readFileSync(name,'utf8').replace(/^\uFEFF/,''));
const copy=(from,to)=>fs.cpSync(from,to,{recursive:true});
const move=(from,to)=>fs.renameSync(from,to);
const check=(v,why)=>{if(!v)throw Error(why)};
function hash(dir){
 const h=createHash('sha256');
 function add(key){
  const filename=get(dir,key),st=fs.lstatSync(filename);
  if(st.isDirectory())return fs.readdirSync(filename).sort().forEach(x=>add(key+'/'+x));
  check(st.isFile(),'Недопустимый файл');
  h.update(JSON.stringify([key,st.size])).update(fs.readFileSync(filename));
 }
 add(source);add('docs');
 return h.digest('hex');
}
function install(stage){
 const saved=get(stage,'previous');
 fs.mkdirSync(get(saved,'src'),{recursive:true});
 const moved=[];
 function shift(a,b){
  move(a,b);moved.push([b,a]);
 }
 try{
  for(const name of [source,'docs']){
   shift(get(root,name),get(saved,name));
   shift(get(stage,name),get(root,name));
  }
 }catch(err){
  try{for(const [a,b] of moved.reverse())move(a,b)}
  catch(second){err.preserve=true;err.message+=' · сохраните каталог '+stage+' для восстановления'}
  throw err;
 }
}
function preview(old,next){
 const motif=require('./src/motif.cjs');
 const when=q=>q.date_local.split('-').reverse().join('.')+' '+q.time_local;
 const label={listed:'в программе',cancelled:'отменён',closed:'продажи завершены',check:'уточнить в центре'};
 for(const e of next.events){
  const was=old.events.find(a=>a.id===e.id);
  if(JSON.stringify(was)!==JSON.stringify(e)||motif(e)==='house')
   console.log(e.id,e.title,'·',motif(e)==='house'?'нет афиши, нейтральная обложка':motif(e));
 }
 for(const q of next.sessions){
  const was=old.sessions.find(x=>x.id===q.id);
  if(JSON.stringify(was)===JSON.stringify(q))continue;
  const title=next.events.find(e=>e.id===q.event_id).title;
  const changes=[];
  if(!was)changes.push('добавлен');
  else{
   if(when(was)!==when(q))changes.push('перенос '+when(was)+' →');
   if(was.participation!==q.participation)changes.push('изменён способ участия');
   if(was.status!==q.status)changes.push(label[was.status]+' →');
  }
  console.log(q.id,title,'·',...changes,when(q),'·',label[q.status]);
 }
}
function run(action,input){
 check((['apply','check'].includes(action)&&input)||(!input&&action==='rollback'),'node editor.cjs check FILE | apply FILE | rollback');
 const current=get(root,source),origin=hash(root);
 let next,folder;
 if(action==='rollback'){
  const last=fs.existsSync(history)&&fs.readdirSync(history).filter(n=>/^\d{6}$/.test(n)).sort().at(-1);
  check(last,'Нет сохранённого состояния');
  folder=get(history,last);
  const rec=read(get(folder,'record.json'));
  check(rec.after===origin,'После обновления файлы изменились. Сохраните правки и проверьте копию');
  check(hash(folder)===rec.before,'Повреждён резервный комплект');
  validate(read(get(folder,source)));
 }else{
  check(fs.realpathSync(input)!==fs.realpathSync(current),'Редактируйте копию вне src и docs');
  next=validate(read(input),read(current));
 }
 const stage=fs.mkdtempSync(get(root,'.prepare-'));
 let keep=false;
 try{
  if(action==='rollback'){
   copy(get(folder,'docs'),get(stage,'docs'));
   copy(get(folder,source),get(stage,source));
   check(hash(stage)===read(get(folder,'record.json')).before,'Неверная копия');
  }else{
   for(const name of ['src','docs','build.cjs'])copy(get(root,name),get(stage,name));
   fs.writeFileSync(get(stage,source),JSON.stringify(next,null,2)+'\n');
   const b=spawnSync(process.execPath,['build.cjs'],{cwd:stage,encoding:'utf8'});
   check(b.status===0,b.stderr||'Ошибка сборки');
   console.log('Проверено · событий '+next.events.length+', сеансов '+next.sessions.length);
   preview(read(current),next);
   if(action==='check')return;
   const after=hash(stage);
   check(after!==origin,'Нет изменений');
   fs.mkdirSync(history,{recursive:true});
   const names=fs.readdirSync(history).filter(n=>/^\d{6}$/.test(n)).sort();
   folder=get(history,String(Number(names.at(-1)||0)+1).padStart(6,'0'));
   const reserve=get(stage,'reserve');
   for(const name of [source,'docs'])copy(get(root,name),get(reserve,name));
   check(hash(reserve)===origin,'Ошибка копирования');
   fs.writeFileSync(get(reserve,'record.json'),JSON.stringify({before:origin,after}));
   move(reserve,folder);
  }
  try{
   check(hash(root)===origin,'Файлы изменились во время проверки');
   install(stage);
  }catch(err){
   if(action!=='rollback'&&!err.preserve)fs.rmSync(folder,{recursive:true});
   throw err;
  }
  if(action==='rollback')fs.rmSync(folder,{recursive:true});
  console.log(action==='rollback'?'Восстановлена предыдущая афиша':'Локальная афиша обновлена. Резервная копия в .history');
 }catch(err){keep=err.preserve;throw err}
 finally{if(!keep)fs.rmSync(stage,{recursive:true,force:true})}
}
try{run(process.argv[2],process.argv[3])}
catch(e){console.error(e.message);process.exitCode=1}
