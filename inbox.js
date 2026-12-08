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
  case'contract':return contract(c);
  default:throw new Error(`Unknown request "${c.do}". Use newLead, newDeal, stage, note, update or contract.`)}}
async function contract(c){if(side({...c,side:c.side||'re'})!=='re')throw new Error('Contracts are for real estate deals (side "re").');
 const d=target({...c,side:'re'});const offs=Object.values(S.offers||{}).filter(o=>o.dealId===d.id);
 let o=c.offerId?S.offers[c.offerId]:offs.filter(o=>['Submitted','Countered','Draft','Accepted'].includes(o.status)).sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')))[0];
 if(c.offerId&&!o)throw new Error('No offer with id '+c.offerId+'.');
 if(o){await upd('offers/'+o.id,{status:'Accepted',...(c.price?{price:num(c.price)}:{}),...(c.credit?{credit:num(c.credit)}:{})});if(o.status!=='Accepted')await RE.acceptOffer(S.offers[o.id],true)}
 const x=S.deals[d.id],t={...(x.txn||{})};if(c.mutual)t.mutual=c.mutual;if(!t.mutual)t.mutual=today();
 if(c.price)t.price=num(c.price);if(c.credit!=null)t.credit=num(c.credit);if(c.em!=null)t.em=num(c.em);
 if(c.replaceDates){for(const[k]of RE.KEYD)if(k!=='mutual')t[k]='';for(const k of Object.keys(t.extra||{}))t.extra[k]=null}
 for(const[k,v]of Object.entries(c.dates||{})){if(!RE.KEYD.some(([q])=>q===k))throw new Error(`Unknown date "${k}". Use ${RE.KEYD.map(q=>q[0]).join(', ')}, or put it in "extra".`);t[k]=v}
 if(c.extra){t.extra={...(t.extra||{})};for(const e of c.extra){const k='x_'+String(e.l||e.label).toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');t.extra[k]={l:e.l||e.label,date:e.date}}}
 if(c.remind!=null)t.remind=num(c.remind);
 for(const k of['escrow','lender','otherAgent'])if(c[k])t[k]=c[k];
 const nxt=RE.keyDates(t).filter(([k,,dt])=>k!=='mutual'&&dt>=today()&&!(t.met||{})[k])[0];
 await upd('deals/'+d.id,{txn:t,...(nxt?{nextAction:nxt[1],nextDue:nxt[2]}:{})});
 if(S.deals[d.id].stage!=='Under Contract')await RE.reMove(S.deals[d.id],'Under Contract');
 await RE.reLog(d.id,'Note',(c.note?c.note+'\n':'')+'Key dates: '+RE.keyDates(t).map(([,l,dt])=>l+' '+fmtD(dt)).join('; ')+(t.remind?`. Reminders ${t.remind} days before each.`:''));
 return{id:d.id,text:`${cname(d)} under contract at ${money(t.price)}; ${RE.keyDates(t).length} key dates set`}}
const seen=()=>{try{return JSON.parse(localStorage.getItem('gcc-inbox')||'[]')}catch{return[]}};
const OPS=['newLead','newDeal','stage','note','update','contract'];
async function run(o,file){const key=o.requestId||file;const done=seen();
 if((Array.isArray(o)?o:o.changes||[o]).some(c=>!OPS.includes(c.do)))return{defer:true};
 if(done.includes(key))return{file,requestId:key,skipped:'Already applied earlier.'};
 const list=Array.isArray(o)?o:o.changes||[o];const results=[];
 for(const c of list){try{results.push({do:c.do,ok:true,...await one(c)})}catch(e){results.push({do:c.do,ok:false,error:String(e?.message||e)})}}
 try{localStorage.setItem('gcc-inbox',JSON.stringify([...done,key].slice(-500)))}catch{}
 const ok=results.filter(r=>r.ok).length;toast(`Claude: ${ok} of ${results.length} change${results.length===1?'':'s'} applied`+(ok<results.length?' (see inbox/done)':''));
 return{file,requestId:key,appliedAt:new Date().toISOString(),results}}
return{ready:()=>!!S.db&&S.loaded.size===COLS.length,run}})();
