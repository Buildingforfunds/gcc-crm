/* inbox.js: applies change requests that Claude drops into the sync folder's "inbox" subfolder.
   Each request runs through the CRM's own actions (new lead, stage change, note, field update), so history and activity stay complete.
   The result of each file is written to inbox/done/ so Claude can confirm what happened. */
window.INBOX=(()=>{
const lc=v=>String(v||'').trim().toLowerCase();
const cname=x=>S.contacts[(x.contactIds||[])[0]]?.name||'';
const side=c=>/^re|real|deal/i.test(c.side||'')||c.do==='newDeal'?'re':'con';
function target(c){const re=side(c)==='re',col=re?'deals':'opps',all=Object.values(S[col]);
 if(c.id){const x=S[col][c.id];if(!x)throw new Error(`No ${re?'deal':'project'} with id ${c.id}.`);return x}
 const q=lc(c.client||c.name);if(!q)throw new Error('Give an id or a client name.');
 let m=all.filter(x=>lc(cname(x))===q);if(!m.length)m=all.filter(x=>lc(cname(x)).includes(q));
 if(m.length>1){const act=m.filter(x=>x.status==='Active');if(act.length)m=act}
 if(!m.length)throw new Error(`No ${re?'deal':'project'} found for "${c.client||c.name}".`);
 if(m.length>1)throw new Error(`"${c.client||c.name}" matches ${m.length} ${re?'deals':'projects'}: ${m.map(x=>x.id+' ('+cname(x)+', '+x.stage+')').join('; ')}. Use the id.`);
 return m[0]}
const LOCKED=['id','history','createdAt','createdBy','contactIds','contactRoles','stage','stageSince'];
async function one(c){const re=side(c)==='re';
 switch(c.do){
  case'newLead':{const r=await createLead({...c,scope:c.scope||c.notes||''});if(typeof r==='string')throw new Error(r);return{id:r.id,text:'Construction lead added'}}
  case'newDeal':{const r=await RE.createDeal(c);if(typeof r==='string')throw new Error(r);return{id:r.id,text:'Real estate deal added'}}
  case'stage':{const x=target(c),L=re?RE.RS:STAGES;if(!re&&c.stage==='Production Handoff')throw new Error('Production Handoff needs the handoff checklist: open the project in the CRM.');if(!L.includes(c.stage))throw new Error(`Stage must be one of: ${L.join(', ')}.`);
   if(re)await RE.reMove(x,c.stage,c.note||'');else await moveStage(x,c.stage,c.note||'');return{id:x.id,text:`${cname(x)} → ${c.stage}`}}
  case'note':{const x=target(c),type=c.type||'Note';if(!(c.text||'').trim())throw new Error('Add the note text.');
   if(re)await RE.reLog(x.id,type,c.text,c.date?{date:c.date}:{});else await logAct(x.id,type,c.text,c.date?{date:c.date}:{});return{id:x.id,text:`${type} logged for ${cname(x)}`}}
  case'update':{const x=target(c),p={};for(const[k,v]of Object.entries(c.set||{}))if(!LOCKED.includes(k))p[k]=v;
   if(!Object.keys(p).length)throw new Error('Nothing to update (stage and contacts change through "stage" and the app).');
   await upd((re?'deals/':'opps/')+x.id,p);return{id:x.id,text:`Updated ${Object.keys(p).join(', ')} for ${cname(x)}`}}
  default:throw new Error(`Unknown request "${c.do}". Use newLead, newDeal, stage, note or update.`)}}
const seen=()=>{try{return JSON.parse(localStorage.getItem('gcc-inbox')||'[]')}catch{return[]}};
async function run(o,file){const key=o.requestId||file;const done=seen();
 if(done.includes(key))return{file,requestId:key,skipped:'Already applied earlier.'};
 const list=Array.isArray(o)?o:o.changes||[o];const results=[];
 for(const c of list){try{results.push({do:c.do,ok:true,...await one(c)})}catch(e){results.push({do:c.do,ok:false,error:String(e?.message||e)})}}
 try{localStorage.setItem('gcc-inbox',JSON.stringify([...done,key].slice(-500)))}catch{}
 const ok=results.filter(r=>r.ok).length;toast(`Claude: ${ok} of ${results.length} change${results.length===1?'':'s'} applied`+(ok<results.length?' (see inbox/done)':''));
 return{file,requestId:key,appliedAt:new Date().toISOString(),results}}
return{ready:()=>!!S.db&&S.loaded.size===COLS.length,run}})();
