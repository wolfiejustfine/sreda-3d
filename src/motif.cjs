'use strict';
// An old event ID alone must never transfer an illustration to a new title.
const registry=require('./motifs.json');
const supported=new Set('winter puppet arc paper painting language road calm opening house'.split(' '));
for(const [id,r] of Object.entries(registry)){
 if(!/^E\d{2,8}$/.test(id)||!supported.has(r.motif))throw Error('Проверьте мотив '+id);
}
module.exports=e=>{
 const r=registry[e.id];
 return r&&r.title===e.title&&r.genre===e.genre&&r.family===e.family?r.motif:'house';
};
