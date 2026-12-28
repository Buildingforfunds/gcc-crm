/* c.js: forms (sheets), uploads, events, rendering, boot */
{
/* ---------- sheet ---------- */
const wrap=$('#sheetWrap');
window.sheet=function(ttl,html,onSubmit,ok='Save'){
 $('#sheetTitle').textContent=ttl;
 $('#sheetBody').innerHTML=`<form id="sf" novalidate>${html}<p class="err" id="serr"></p><div class="sbar"><button type="button" class="ghost" data-act="close">Cancel</button>${onSubmit?`<button class="primary" type="submit">${ok}</button>`:''}</div></form>`;
 S.onSubmit=onSubmit;wrap.hidden=false;document.body.style.overflow='hidden';
 const f=$('#sf').querySelector('input:not([type=hidden]):not([type=checkbox]):not([type=file]),textarea,select');if(f&&matchMedia('(min-width:761px)').matches)f.focus()};
function closeSheet(){wrap.hidden=true;document.body.style.overflow='';S.onSubmit=null;render()}
document.addEventListener('submit',async e=>{
 if(e.target.id==='inqForm'){e.preventDefault();return submitInquiry(e.target)}
 if(e.target.id!=='sf')return;e.preventDefault();const form=e.target;
 const fd=Object.fromEntries(new FormData(form));form.querySelectorAll('input[type=checkbox][name]').forEach(c=>fd[c.name]=c.checked);
 const btn=form.querySelector('button[type=submit]');btn.disabled=true;$('#serr').textContent='';
 try{const r=await S.onSubmit(fd,form);if(typeof r==='string'){$('#serr').textContent=r;btn.disabled=false}else closeSheet()}
 catch(err){$('#serr').textContent='Could not save. '+(err?.message||'');btn.disabled=false}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!wrap.hidden)closeSheet()});

/* ---------- uploads ---------- */
async function shrink(file){if(!/^image\/(jpeg|png|webp)/.test(file.type))return file;
 try{const bmp=await createImageBitmap(file);const k=Math.min(1,1800/Math.max(bmp.width,bmp.height));if(k===1&&file.size<1.5e6)return file;
  const c=document.createElement('canvas');c.width=Math.round(bmp.width*k);c.height=Math.round(bmp.height*k);c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);
  return await new Promise(r=>c.toBlob(b=>r(b||file),'image/jpeg',.82))}catch{return file}}
async function uploadFiles(list,meta,status){if(!S.assets){toast('File uploads are not available in this view.');return[]}
 const ids=[];let i=0;for(const file of list){i++;if(status)status.textContent=`Uploading ${i} of ${list.length}…`;
  try{const blob=await shrink(file);const a=await S.assets.upload(blob);
   const id=await create('files',{...meta,name:file.name||'Photo',assetId:a.id,url:a.url||'',ct:a.contentType||blob.type||file.type,size:a.sizeBytes||blob.size,at:nowIso(),by:me()});ids.push(id)}
  catch(e){toast(`Upload failed for ${file.name}: ${e?.message||e}`)}}
 if(status)status.textContent=ids.length?`${ids.length} uploaded.`:'';return ids}
window.uploadFiles=uploadFiles;
const uplBox=(id,label,accept,multi)=>`<div class="upl"><label class="btn primary" for="${id}">${label}</label><input id="${id}" type="file" ${accept?`accept="${accept}"`:''} ${multi?'multiple':''}><div class="small muted mt8" id="${id}St">${accept==='image/*'?'Take a photo or choose from your library. Large photos are resized before upload.':'PDF, spreadsheet, image or document, up to 20 MB.'}</div></div>`;

/* ---------- lead intake ---------- */
function leadForm(linked){const c=cfg();const lc=linked&&S.contacts[linked];
 const props=lc?Object.values(S.properties).filter(p=>(p.contactIds||[]).includes(lc.id)):[];
 return `<input type="hidden" name="contactId" value="${lc?esc(lc.id):''}"><div id="linkBox">${lc?linkedBox(lc):''}</div>
 <div id="nameFields"${lc?' hidden':''}>${fld('Homeowner name *','name',lc?.name||'','text','autocomplete="off" data-dup')}
 <div class="fr">${fld('Phone','phone','','tel','inputmode="tel" autocomplete="off" data-dup')}${fld('Email','email','','email','inputmode="email" autocomplete="off" data-dup')}</div>
 <div class="dups" id="dups"></div></div>
 <div class="fr">${sel('Lead source','source',[['','Choose…'],...c.sources],'')}${fld('Referred by (person or company)','referrer')}</div>
 <div class="fr">${sel('Project type','type',TYPES,'Kitchen remodel')}${fld('City','city','','text','list="cityList"')}</div>
 <datalist id="cityList">${c.areas.flatMap(a=>String(a.cities).split(',')).map(x=>`<option value="${esc(x.trim())}">`).join('')}</datalist>
 ${txa('What they want (scope summary)','scope','',2,'Tap the microphone on your phone keyboard to dictate.')}
 <details class="more"${lc?' open':''}><summary>More details (fill in now or after the first conversation)</summary>
 <div id="propPick">${props.length?sel('Property','propertyId',[...props.map(p=>[p.id,p.address+', '+p.city]),['','New address…']],props[0].id):''}</div>
 ${fld('Project address','address')}
 <div class="fr">${sel('Budget range','budget',BUDGETS.map(b=>[b[0],b[1]]),'')}${fld('Est. construction value ($)','value','','text','inputmode="numeric"')}</div>
 <div class="fr">${sel('Financing','financing',FIN,'Unknown')}${fld('Desired start window','startWindow','','text','placeholder="e.g. Spring 2027"')}</div></details>
 <div class="fr mt8">${sel('Assigned owner','ownerId',teamOpts(['admin','sales']),isSales()?me():'')}${fld('Follow-up date','nextDue',addDays(today(),1),'date')}</div>
 ${fld('Next action','nextAction','First conversation / qualify')}`}
const linkedBox=c=>`<div class="linked"><b>Existing contact:</b> ${esc(c.name)} · ${esc(c.phone||c.email||'')}. A new opportunity will be added to this contact. <button type="button" class="sm ghost" data-act="unlink">Use a new contact instead</button></div>`;
window.addLeadSheet=function(linked){
 sheet(linked?'New opportunity':'Add lead',leadForm(linked),async fd=>{
  if(fd.contactId&&!fd.name)fd.name=S.contacts[fd.contactId]?.name;
  const r=await createLead(fd,'staff');if(typeof r==='string')return r;setTimeout(()=>{location.hash='opp-'+r.id},30)},'Save lead');
 if(!linked)setTimeout(()=>$('#sf [name=name]')?.focus(),40)};
function refreshDups(){const f=$('#sf');if(!f||!f.querySelector('#dups'))return;
 const E=n=>f.elements.namedItem(n);const m=dupMatches({name:E('name').value,phone:E('phone').value,email:E('email').value});
 $('#dups').innerHTML=m.length?`<b>Possible existing contact${m.length>1?'s':''}</b>${m.map(({c,why})=>`<div class="row"><span>${esc(c.name)} · ${esc(c.phone||c.email||'')} <span class="muted small">(${esc(why.join(', '))})</span></span><button type="button" class="sm" data-act="uselinked" data-id="${c.id}">Use this contact</button></div>`).join('')}`:''}
function linkContact(id){const f=$('#sf');const E=n=>f.elements.namedItem(n);const c=S.contacts[id];E('contactId').value=id;E('name').value=c.name;$('#linkBox').innerHTML=linkedBox(c);$('#nameFields').hidden=true;
 const props=Object.values(S.properties).filter(p=>(p.contactIds||[]).includes(id));
 $('#propPick').innerHTML=props.length?sel('Property','propertyId',[...props.map(p=>[p.id,p.address+', '+p.city]),['','New address…']],props[0].id):'';
 const ci=E('city');if(props[0]&&ci&&!ci.value)ci.value=props[0].city||''}

async function submitInquiry(form){const fd=Object.fromEntries(new FormData(form));const err=$('#inqErr');err.textContent='';
 if(!S.db){err.textContent='The form is unavailable right now. Please call or email us instead.';return}
 const m=dupMatches({name:fd.name,phone:fd.phone,email:fd.email}).find(x=>x.why.some(w=>w!=='similar name'&&w!=='same name'));
 if(m)fd.contactId=m.c.id;fd.ownerId=cfg().webOwner||'';fd.nextDue=today();
 if(fd.source==='Website / online')fd.source='Website';
 form.querySelector('button').disabled=true;
 try{const r=await createLead(fd,'web');if(typeof r==='string'){err.textContent=r;form.querySelector('button').disabled=false;return}
  $('#main').innerHTML=`<div class="pub"><div class="card"><h1>Thank you, ${esc(fd.name.split(' ')[0])}.</h1><p>We received your inquiry and will be in touch within one business day.</p><p class="muted">Gai Custom Construction · Sammamish, WA</p>${role()?'<p><a href="#my-day">Staff: go to My Day</a></p>':''}</div></div>`}
 catch(e){err.textContent='We could not send your inquiry. Please try again, or call us.';form.querySelector('button').disabled=false}}

/* ---------- follow-up ---------- */
window.doneSheet=function(o){const d=o.status==='Deferred';
 sheet('Complete task & schedule next',`<p class="muted" style="margin-top:0"><b>${esc(title(o))}</b> · current: ${esc(o.nextAction||'no next action')} (${esc(dueInfo(o.nextDue).txt)})</p>
 <div class="fr">${sel('What happened','type',[...CONTACT_TYPES.filter(t=>t!=='Site visit'),'Note'],'Call')}${fld('Date','date',today(),'date')}</div>
 ${txa('Notes','text','',3,'Phone keyboard dictation works here.')}
 ${cbx(`Mark “${esc(o.nextAction||'current task')}” complete`,'complete',true)}
 ${d?cbx('Reactivate this deferred lead','reactivate',true):''}
 <div class="fr">${fld('Next action *','nextAction','')}${fld('Due *','nextDue',addDays(today(),3),'date')}</div>
 <div class="fr">${sel('Owner','ownerId',teamOpts(['admin','sales']),o.ownerId)}${sel('Move to stage','stage',[['','Keep: '+o.stage],...STAGES.filter(s=>s!==o.stage&&s!=='Production Handoff')],'')}</div>`,
 async fd=>{if(!fd.nextAction.trim()||!fd.nextDue)return'Set the next action and its due date.';
  const txt=[fd.complete&&o.nextAction?`Completed: ${o.nextAction}`:'',fd.text].filter(Boolean).join('\n');
  await logAct(o.id,fd.type,txt||'(no notes)',{date:fd.date});
  const p={nextAction:fd.nextAction.trim(),nextDue:fd.nextDue,ownerId:fd.ownerId};
  if(d&&fd.reactivate){p.status='Active';p.statusAt=nowIso();p.history=[...(S.opps[o.id].history||[]),{status:'Active',at:nowIso(),by:me()}]}
  await upd('opps/'+o.id,p);if(d&&fd.reactivate)await logAct(o.id,'Status change','Deferred → Active');
  if(fd.stage)await moveStage(S.opps[o.id],fd.stage);toast('Saved. Next: '+fd.nextAction)},'Save')};
window.logSheet=function(o,type){
 sheet(type==='Client commitment'?'Client commitment':'Log activity',`<div class="fr">${sel('Type','type',ACT_TYPES,type||'Call')}${fld('Date','date',today(),'date')}</div>
 ${txa('Summary','text','',4,'Call notes, email summary, meeting notes or the commitment itself. Dictation works.')}
 <div class="fr">${sel('Commitment by','party',['Client','Gai Custom Construction'],'Client')}${fld('Commitment due','due','','date')}</div><p class="small muted" style="margin-top:-6px">Commitment fields are used only when Type is Client commitment.</p>`,
 async fd=>{if(!fd.text.trim())return'Add a summary.';const ex={date:fd.date};if(fd.type==='Client commitment'){ex.party=fd.party;ex.due=fd.due||'';ex.done=false}
  await logAct(o.id,fd.type,fd.text.trim(),ex);toast('Logged.')})};

/* ---------- opportunity edits ---------- */
window.editOppSheet=function(o){const c=cfg();
 sheet('Edit opportunity',`<div class="fr">${sel('Project type','type',TYPES,o.type)}${sel('Owner','ownerId',teamOpts(['admin','sales']),o.ownerId)}</div>
 ${txa('Scope summary','scope',o.scope,3)}
 <div class="fr">${sel('Budget range','budget',BUDGETS.map(b=>[b[0],b[1]]),o.budget||'')}${fld('Est. construction value ($)','value',o.value??'','text','inputmode="numeric"')}</div>
 <div class="fr">${sel('Financing','financing',FIN,o.financing)}${fld('Desired start window','startWindow',o.startWindow)}</div>
 <div class="fr">${sel('Lead source','source',[['','—'],...c.sources],o.source)}${fld('Referred by','referrer',o.referrer)}</div>
 ${propOf(o)?'':fld('City (no property address yet)','city',o.city)}
 <div class="fr">${fld('Next action','nextAction',o.nextAction)}${fld('Follow-up date','nextDue',o.nextDue,'date')}</div>`,
 async fd=>{const p={type:fd.type,ownerId:fd.ownerId,scope:fd.scope,budget:fd.budget,value:num(fd.value),financing:fd.financing,startWindow:fd.startWindow,source:fd.source,referrer:fd.referrer,nextAction:fd.nextAction,nextDue:fd.nextDue};
  if('city'in fd)p.city=fd.city;
  if(o.reviewFlag!=='decided'&&o.reviewFlag!=='cleared'){const r=qualCheck({...o,...p});if(r.length){p.reviewFlag='pending';p.reviewReasons=r}else if(o.reviewFlag==='pending'){p.reviewFlag='cleared';p.reviewReasons=[]}}
  await upd('opps/'+o.id,p);if(p.reviewFlag==='pending'&&o.reviewFlag!=='pending')toast('Flagged for review: '+p.reviewReasons[0])})};
window.statusSheet=function(o,status,fromReview){const c=cfg();
 const body={Deferred:`${fld('Follow-up date *','nextDue',addDays(today(),60),'date')}${fld('Next action','nextAction','Re-check timing and budget')}${txa('Why deferred','detail','',2)}`,
  Lost:`${sel('Reason *','reason',[['','Choose…'],...c.lostReasons],'')}${txa('Details','detail','',2)}`,
  'Referred Out':`${fld('Referred to *','to','','text','placeholder="Company or person"')}${sel('Reason *','reason',[['','Choose…'],...c.lostReasons,'Outside our services'],'')}${txa('Details','detail','',2)}`,
  Active:`${sel('Return to stage','stage',STAGES.filter(s=>s!=='Production Handoff'),o.stage)}<div class="fr">${fld('Next action *','nextAction','Follow up')}${fld('Due *','nextDue',today(),'date')}</div>`}[status];
 sheet({Deferred:'Defer opportunity',Lost:fromReview?'Close / decline':'Mark lost','Referred Out':'Refer out',Active:'Reactivate'}[status],`<p class="muted" style="margin-top:0">${esc(title(o))}</p>${body}`,async fd=>{
  if(status==='Deferred'&&!fd.nextDue)return'A follow-up date is required for deferred opportunities.';
  if((status==='Lost'||status==='Referred Out')&&!fd.reason)return'Record the reason.';
  if(status==='Referred Out'&&!fd.to?.trim())return'Who was it referred to?';
  if(status==='Active'&&(!fd.nextAction||!fd.nextDue))return'Set the next action and date.';
  const at=nowIso();const p={status,statusAt:at,history:[...(o.history||[]),{status,at,by:me()}]};
  if(status==='Deferred'){p.nextDue=fd.nextDue;p.nextAction=fd.nextAction||'Follow up on deferred lead';p.closeDetail=fd.detail||''}
  if(status==='Lost'||status==='Referred Out'){p.closeReason=fd.reason;p.closeDetail=fd.detail||'';p.nextAction='';p.nextDue='';if(fd.to)p.referredTo=fd.to}
  if(status==='Active'){p.nextAction=fd.nextAction;p.nextDue=fd.nextDue;p.closeReason='';p.closeDetail='';p.referredTo=''}
  if(fromReview){p.reviewFlag='decided';p.reviewDecision={outcome:{Deferred:'Deferred',Lost:'Closed / declined','Referred Out':'Referred out'}[status],by:me(),at}}
  await upd('opps/'+o.id,p);
  await logAct(o.id,'Status change',`${o.status} → ${status}${fd.reason?' – '+fd.reason:''}${fd.to?' (to '+fd.to+')':''}${status==='Deferred'?' – follow up '+fmtD(fd.nextDue):''}${fd.detail?'\n'+fd.detail:''}`);
  if(status==='Active'&&fd.stage!==o.stage)await moveStage(S.opps[o.id],fd.stage)},'Save')};
async function reviewQualify(o){const at=nowIso();
 await upd('opps/'+o.id,{reviewFlag:'decided',reviewDecision:{outcome:'Qualified',by:me(),at}});
 await moveStage(S.opps[o.id],'Qualified','Qualified after review: '+(o.reviewReasons||[]).join('; '));toast('Qualified.')}

/* ---------- people & property ---------- */
window.contactSheet=function(c){sheet('Edit contact',`${fld('Name *','name',c.name)}<div class="fr">${fld('Phone','phone',c.phone,'tel','inputmode="tel"')}${fld('Email','email',c.email,'email','inputmode="email"')}</div>
 ${sel('Preferred contact method','pref',['','Phone','Text','Email'],c.pref||'')}${txa('Notes','notes',c.notes,2)}`,async fd=>{if(!fd.name.trim())return'Name is required.';
 await upd('contacts/'+c.id,{name:fd.name.trim(),phone:fd.phone,email:fd.email,pref:fd.pref,notes:fd.notes})})};
window.propSheet=function(p,contactId,oppId){sheet(p?'Edit property':'Add property',`${fld('Street address *','address',p?.address)}${fld('City *','city',p?.city)}
 ${txa('Property notes (access, parking, HOA, year built…)','notes',p?.notes,3)}`,async fd=>{if(!fd.address.trim()||!fd.city.trim())return'Address and city are required.';
 if(p)return void await upd('properties/'+p.id,{address:fd.address.trim(),city:fd.city.trim(),notes:fd.notes});
 const id=await create('properties',{address:fd.address.trim(),city:fd.city.trim(),notes:fd.notes,contactIds:[contactId]});
 if(oppId){await upd('opps/'+oppId,{propertyId:id,city:fd.city.trim()});await logAct(oppId,'Note','Property set: '+fd.address)}})};
window.setPropSheet=function(o){const cid=(o.contactIds||[])[0];const props=Object.values(S.properties).filter(p=>(o.contactIds||[]).some(c=>(p.contactIds||[]).includes(c)));
 if(!props.length)return propSheet(null,cid,o.id);
 sheet('Property for this opportunity',sel('Choose property','pid',[...props.map(p=>[p.id,p.address+', '+p.city]),['new','+ Add a new property…']],o.propertyId||props[0].id),async fd=>{
  if(fd.pid==='new'){setTimeout(()=>propSheet(null,cid,o.id),30);return}
  await upd('opps/'+o.id,{propertyId:fd.pid,city:S.properties[fd.pid].city})})};
window.addDmSheet=function(o){
 sheet('Add decision-maker',`<input type="hidden" name="contactId" value=""><div id="linkBox"></div><div id="nameFields">${fld('Name *','name','','text','data-dup autocomplete="off"')}<div class="fr">${fld('Phone','phone','','tel','data-dup inputmode="tel"')}${fld('Email','email','','email','data-dup inputmode="email"')}</div><div class="dups" id="dups"></div></div>
 ${sel('Role on this project','role',['Decision-maker','Spouse / partner','Co-owner','Property manager','Architect / designer','Other'],'Decision-maker')}<div id="propPick" hidden></div><input type="hidden" name="city">`,
 async fd=>{let cid=fd.contactId;if(!cid){if(!fd.name.trim())return'Enter a name.';cid=await create('contacts',{name:fd.name.trim(),phone:fd.phone,email:fd.email,notes:''})}
  if((o.contactIds||[]).includes(cid))return'Already on this opportunity.';
  await upd('opps/'+o.id,{contactIds:[...(o.contactIds||[]),cid],contactRoles:{[cid]:fd.role}});
  const p=propOf(o);if(p&&!(p.contactIds||[]).includes(cid))await upd('properties/'+p.id,{contactIds:[...(p.contactIds||[]),cid]});
  await logAct(o.id,'Note',`Added ${S.contacts[cid]?.name||fd.name} as ${fd.role}`)},'Add')};

/* ---------- site visits ---------- */
window.schedVisitSheet=function(o){sheet('Schedule site visit',`<div class="fr">${fld('Date *','date',addDays(today(),2),'date')}${fld('Time','time','10:00','time')}</div>
 ${fld('Attendees','attendees',[nm(o.ownerId),...contactsOf(o).map(c=>c.name)].join(', '))}${txa('Prep notes','notes','',2)}
 ${stageIdx(o)<2?cbx('Move opportunity to Site Visit stage','move',true):''}
 <div class="fr">${fld('Next action','nextAction','Site visit')}</div>`,async fd=>{if(!fd.date)return'Pick a date.';
 await create('visits',{oppId:o.id,date:fd.date,time:fd.time,attendees:fd.attendees,notes:fd.notes,status:'Scheduled'});
 await upd('opps/'+o.id,{nextAction:fd.nextAction||'Site visit',nextDue:fd.date});
 await logAct(o.id,'Meeting',`Site visit scheduled for ${fmtD(fd.date)} ${fd.time||''}`.trim(),{date:today()});
 if(fd.move)await moveStage(S.opps[o.id],'Site Visit')},'Schedule')};
window.visitNotesSheet=function(v){const o=S.opps[v.oppId];const ph=()=>photoGrid(Object.values(S.files).filter(f=>f.visitId===v.id&&f.assetId));
 sheet('Site visit notes',`<p class="muted" style="margin-top:0"><b>${esc(title(o))}</b> · ${esc(propOf(o)?.address||cityOf(o))}</p>
 ${uplBox('vph','Add site photos','image/*',true)}<div id="vphGrid">${ph()}</div>
 <div class="fr">${fld('Date','date',v.date,'date')}${fld('Time','time',v.time,'time')}</div>${fld('Attendees','attendees',v.attendees)}
 ${txa('Scope priorities','priorities',v.priorities,3,'Dictation works in every box.')}${txa('Existing conditions','conditions',v.conditions,3)}
 ${txa('Access & staging constraints','access',v.access,2)}${txa('Decisions made','decisions',v.decisions,2)}${txa('Unresolved questions','questions',v.questions,2)}${txa('Other notes','notes',v.notes,2)}
 ${sel('Visit status','status',['Scheduled','Completed','Cancelled'],v.status==='Scheduled'?'Completed':v.status)}
 <div class="fr">${fld('Next action','nextAction',v.status==='Completed'?o.nextAction:'Prepare design / proposal')}${fld('Due','nextDue',v.status==='Completed'?o.nextDue:addDays(today(),5),'date')}</div>`,
 async fd=>{const {nextAction,nextDue,...rest}=fd;delete rest.vph;await upd('visits/'+v.id,{...rest,updatedAt:nowIso(),by:me()});
  if(fd.status==='Completed'&&v.status!=='Completed'){await logAct(o.id,'Site visit',[fd.priorities&&'Priorities: '+fd.priorities,fd.decisions&&'Decisions: '+fd.decisions,fd.questions&&'Open questions: '+fd.questions].filter(Boolean).join('\n')||'Site visit completed',{date:fd.date})}
  if(nextAction)await upd('opps/'+o.id,{nextAction,nextDue})},'Save notes');
 $('#vph').addEventListener('change',async e=>{const files=[...e.target.files];e.target.value='';await uploadFiles(files,{oppId:o.id,visitId:v.id,kind:'Photo'},$('#vphSt'));setTimeout(()=>{const g=$('#vphGrid');if(g)g.innerHTML=ph()},300)})};

/* ---------- design, estimates, proposals, agreement ---------- */
window.designSheet=function(o){const d=o.design||{};
 sheet('Paid design / feasibility',`${cbx('This project has a paid design or feasibility phase','applies',d.applies??true)}
 ${txa('Design / feasibility scope','scope',d.scope,3)}<div class="fr">${fld('Fee ($)','fee',d.fee??'','text','inputmode="numeric"')}${fld('Amount received ($)','paid',d.paid??'','text','inputmode="numeric"')}</div>
 <div class="fr">${sel('Agreement status','agreement',['Not sent','Sent','Signed','Declined'],d.agreement||'Not sent')}${fld('Agreement signed date','agreementDate',d.agreementDate,'date')}</div>
 ${sel('Payment status','payment',['Unpaid','Invoiced','Partially paid','Paid'],d.payment||'Unpaid')}${uplBox('dfile','Attach design agreement','',false)}`,
 async fd=>{const fileIds=await uploadFiles([...$('#dfile').files],{oppId:o.id,kind:'Design agreement'},$('#dfileSt'));
  const p={applies:!!fd.applies,scope:fd.scope,fee:num(fd.fee),paid:num(fd.paid),agreement:fd.agreement,agreementDate:fd.agreementDate||(fd.agreement==='Signed'?today():''),payment:fd.payment};if(fileIds[0])p.fileId=fileIds[0];
  await upd('opps/'+o.id,{design:p});
  await logAct(o.id,'Note',`Design / feasibility: ${p.agreement}, fee ${money(p.fee)}, ${p.payment}`);
  if(p.applies&&p.agreement==='Signed'&&stageIdx(o)<3)await moveStage(S.opps[o.id],'Design / Feasibility')})};
window.uploadSheet=function(o,kind){
 sheet(kind==='Estimate'?'Add estimate':'Add file',`${sel('Kind','kind',FILE_KINDS,kind||'Photo')}${uplBox('ufile','Choose files','',true)}
 <p class="muted small" style="text-align:center">or link a file kept elsewhere (Google Sheets, OneDrive, Dropbox…)</p>${fld('Link (https://…)','link','','url')}${fld('Name for the link','name','')}${txa('Note for the timeline','note','',2)}`,
 async fd=>{const files=[...$('#ufile').files];if(!files.length&&!fd.link)return'Choose a file or paste a link.';
  if(fd.link&&!httpsOnly(fd.link))return'Links must start with https://';
  const ids=await uploadFiles(files,{oppId:o.id,kind:fd.kind},$('#ufileSt'));
  if(fd.link)ids.push(await create('files',{oppId:o.id,kind:fd.kind,name:fd.name||fd.link,link:fd.link,at:nowIso(),by:me()}));
  await logAct(o.id,fd.kind==='Photo'?'Photo':'Document',`${fd.kind}: ${ids.map(i=>S.files[i]?.name||fd.name||'file').join(', ')||fd.name}${fd.note?'\n'+fd.note:''}`,{fileId:ids[0]||''})},'Save')};
window.proposalSheet=function(o,pid){const p=pid?S.proposals[pid]:null;const prev=currentProposal(o.id);const v=p?p.version:(Math.max(0,...propsOf(o.id).map(x=>x.version||0))+1);const src=p||prev||{};
 sheet(p?`Edit proposal v${v}`:`New proposal revision (v${v})`,`<div class="fr">${fld('Amount ($) *','amount',src.amount??'','text','inputmode="numeric"')}${fld('Issue date','issued',p?p.issued:today(),'date')}</div>
 ${sel('Status','status',['Draft','Issued','Superseded','Accepted','Declined'],p?p.status:'Issued')}
 ${txa('Scope summary','scope',src.scope,3)}${txa('Allowances','allowances',src.allowances,3)}${txa('Exclusions','exclusions',src.exclusions,3)}
 ${fld('Link to proposal (https://…)','link',p?.link||'','url')}${uplBox('pfile','Attach proposal file','',false)}
 ${!p&&stageIdx(o)<4?cbx('Move opportunity to Proposal Sent','move',true):''}${!p?`<div class="fr">${fld('Next action','nextAction','Follow up on proposal')}${fld('Due','nextDue',addDays(today(),5),'date')}</div>`:''}`,
 async fd=>{const amount=num(fd.amount);if(amount==null)return'Enter the proposal amount.';if(fd.link&&!httpsOnly(fd.link))return'Links must start with https://';
  const fl=await uploadFiles([...$('#pfile').files],{oppId:o.id,kind:'Proposal'},$('#pfileSt'));
  const d={oppId:o.id,version:v,amount,issued:fd.issued,status:fd.status,scope:fd.scope,allowances:fd.allowances,exclusions:fd.exclusions,link:fd.link};if(fl[0])d.fileId=fl[0];
  let id=pid;if(p)await upd('proposals/'+pid,d);else id=await create('proposals',d);
  if(['Issued','Accepted'].includes(fd.status))for(const x of propsOf(o.id))if(x.id!==id&&x.status==='Issued'&&(x.version||0)<v)await upd('proposals/'+x.id,{status:'Superseded'});
  if(fd.status==='Accepted')await acceptProposal(S.proposals[id]||{id,...d},true);
  if(!p){await logAct(o.id,'Document',`Proposal v${v} ${fd.status.toLowerCase()}: ${money(amount)}`);if(fd.nextAction)await upd('opps/'+o.id,{nextAction:fd.nextAction,nextDue:fd.nextDue});if(fd.move)await moveStage(S.opps[o.id],'Proposal Sent')}})};
window.acceptProposal=async function(p,silent){const o=S.opps[p.oppId];
 for(const x of propsOf(o.id))if(x.id!==p.id&&['Issued','Accepted'].includes(x.status))await upd('proposals/'+x.id,{status:'Superseded'});
 if(!silent)await upd('proposals/'+p.id,{status:'Accepted'});
 await upd('opps/'+o.id,{acceptedProposalId:p.id,value:num(p.amount)});
 await logAct(o.id,'Note',`Client accepted proposal v${p.version} (${money(p.amount)})`);toast(`Proposal v${p.version} marked as accepted.`)};
window.agreementSheet=function(o){if(!o)return;const c=o.contract||{};const acc=acceptedProposal(o);
 sheet('Signed construction agreement',`<div class="fr">${fld('Signature date *','signedDate',c.signedDate||today(),'date')}${fld('Signed contract value ($) *','value',c.value??acc?.amount??'','text','inputmode="numeric"')}</div>
 ${fld('Link to signed agreement (https://…)','link',c.link||'','url')}${uplBox('afile','Upload signed agreement','',false)}
 <div class="fr">${fld('Deposit amount ($)','deposit',c.deposit??'','text','inputmode="numeric"')}${sel('Deposit status','depositStatus',['Not invoiced','Invoiced','Received'],c.depositStatus||'Invoiced')}</div>
 ${fld('Deposit received date','depositDate',c.depositDate,'date')}
 ${stageIdx(o)<6?cbx('Move opportunity to Signed','move',true):''}`,
 async fd=>{const value=num(fd.value);if(!fd.signedDate||value==null)return'Signature date and contract value are required.';if(fd.link&&!httpsOnly(fd.link))return'Links must start with https://';
  const fl=await uploadFiles([...$('#afile').files],{oppId:o.id,kind:'Signed agreement'},$('#afileSt'));
  const d={signedDate:fd.signedDate,value,link:fd.link,deposit:num(fd.deposit),depositStatus:fd.depositStatus,depositDate:fd.depositDate||(fd.depositStatus==='Received'?today():'')};if(fl[0])d.fileId=fl[0];else if(c.fileId)d.fileId=c.fileId;
  await upd('opps/'+o.id,{contract:d,nextAction:'Production handoff',nextDue:addDays(today(),3)});
  await logAct(o.id,'Document',`Construction agreement signed ${fmtD(d.signedDate)} – ${money(value)}. Deposit ${money(d.deposit)}: ${d.depositStatus}`);
  if(fd.move)await moveStage(S.opps[o.id],'Signed')})};

/* ---------- handoff ---------- */
window.handoffSetSheet=function(o){const h=o.handoff||{};
 sheet('Production lead & start',`${sel('Production lead','prodLeadId',teamOpts(['production','admin']),h.prodLeadId)}${fld('Target start window','targetStart',h.targetStart||o.startWindow)}${txa('Handoff notes','notes',h.notes,3)}`,
 async fd=>{await upd('opps/'+o.id,{handoff:{prodLeadId:fd.prodLeadId,targetStart:fd.targetStart,notes:fd.notes}});if(fd.prodLeadId!==h.prodLeadId)await logAct(o.id,'Note','Production lead: '+nm(fd.prodLeadId))})};
window.assignSheet=function(o,k){const c=(o.handoff?.checklist||{})[k]||{};const l=CHECKLIST.find(x=>x[0]===k)[1];
 sheet('Assign checklist item',`<p style="margin-top:0">${esc(l)}</p><div class="fr">${sel('Owner','ownerId',teamOpts(),c.ownerId)}${fld('Due','due',c.due||addDays(today(),3),'date')}</div>`,
 async fd=>{await upd('opps/'+o.id,{handoff:{checklist:{[k]:{ownerId:fd.ownerId,due:fd.due}}}})})};
window.finishSheet=function(o,k){const f=k?(o.handoff?.finishes||{})[k]:null;const prod=role()==='production'&&o.handoff?.prodLeadId!==me();
 sheet(f?'Finish selection':'Add finish selection',`${prod?`<p><b>${esc(f.item)}</b></p>`:fld('Item *','item',f?.item,'text','placeholder="e.g. Kitchen backsplash tile"')}
 ${sel('Status','status',['Open','Decided'],f?.status||'Open')}${fld('Decision / selection','decision',f?.decision)}
 ${prod?'':`<div class="fr">${sel('Owner (for open items)','ownerId',teamOpts(),f?.ownerId)}${fld('Decision due','due',f?.due||addDays(today(),7),'date')}</div>`}`,
 async fd=>{if(!prod&&!fd.item?.trim())return'Name the item.';if(fd.status==='Decided'&&!fd.decision.trim())return'Record the decision.';
  const key=k||newId();const d={status:fd.status,decision:fd.decision};if(!prod){d.item=fd.item.trim();d.ownerId=fd.ownerId;d.due=fd.due}
  await upd('opps/'+o.id,{handoff:{finishes:{[key]:d}}});await logAct(o.id,'Note',`Finish selection – ${d.item||f.item}: ${fd.status}${fd.decision?' ('+fd.decision+')':''}`)})};
async function toggleCheck(o,k,done){await upd('opps/'+o.id,{handoff:{checklist:{[k]:{done,by:done?me():'',at:done?nowIso():''}}}})}
window.completeHandoff=async function(o){const h=o.handoff||{},cl=h.checklist||{};
 const miss=CHECKLIST.filter(([k])=>!cl[k]?.done).map(x=>x[1]);const open=Object.values(h.finishes||{}).filter(f=>f.status==='Open'&&(!f.ownerId||!f.due));
 if(miss.length||open.length||!h.prodLeadId){sheet('Handoff not ready',`<p>Before completing the handoff:</p><ul>${!h.prodLeadId?'<li>Assign a production lead.</li>':''}${miss.map(m=>`<li>${esc(m)}</li>`).join('')}${open.map(f=>`<li>Give “${esc(f.item)}” an owner and due date.</li>`).join('')}</ul>`,null);return}
 const nOpen=Object.values(h.finishes||{}).filter(f=>f.status==='Open').length;
 sheet('Complete production handoff',`<p>Hand <b>${esc(title(o))}</b> to ${esc(nm(h.prodLeadId))}. ${nOpen?`${nOpen} finish selection${nOpen>1?'s remain':' remains'} open and assigned.`:''}</p><p class="muted">The sales history stays on this record.</p>`,
 async()=>{const at=nowIso();await upd('opps/'+o.id,{handoff:{completedAt:at,completedBy:me()},nextAction:'',nextDue:''});
  await logAct(o.id,'Note',`Production handoff completed by ${nm(me())} to ${nm(h.prodLeadId)}`);
  const at2=nowIso();await upd('opps/'+o.id,{stage:'Production Handoff',stageSince:at2,history:[...(S.opps[o.id].history||[]),{stage:'Production Handoff',at:at2,by:me()}]});
  await logAct(o.id,'Stage change','Signed → Production Handoff');toast('Handoff complete.')},'Complete handoff')};

/* ---------- settings ---------- */
window.addMemberSheet=async function(){
 sheet('Add team member',`<p class="small muted" style="margin-top:0">Search people in your organization who can open this CRM, or add a name only (for someone who doesn’t sign in yet; they can still be assigned work).</p>
 ${fld('Search organization','q','','search','autocomplete="off" id="mq"')}<div id="mres"></div><input type="hidden" name="uid">
 ${fld('Display name *','name')}${sel('Role','role',Object.entries(ROLES),'sales')}`,async fd=>{if(!fd.name.trim())return'Enter a name.';
  const id=fd.uid||('member-'+newId());if(S.team[id])return'Already on the team.';await setDoc('team/'+id,{name:fd.name.trim(),role:fd.role,active:true,real:!!fd.uid})},'Add');
 const run=async()=>{const q=$('#mq')?.value||'';let hits=[];try{const r=await S.user?.search?.(q);hits=Array.isArray(r)?r:(r?.results||r?.people||[])}catch{}
  const box=$('#mres');if(!box)return;box.innerHTML=hits.slice(0,8).map(h=>`<div class="row small" style="padding:4px 0"><span>${esc(h.name||'Unnamed')}${h.guest?' <span class="tag">Guest</span>':''}</span><span class="sp"></span><button type="button" class="sm" data-act="pickmember" data-id="${esc(h.id)}" data-v="${esc(h.name||'')}">Choose</button></div>`).join('')||'<p class="small muted">No matches (or search is unavailable).</p>'};
 $('#mq').addEventListener('input',()=>{clearTimeout(run.t);run.t=setTimeout(run,250)});run()};
window.qualSheet=function(){const c=cfg();
 sheet('Qualification criteria',`<h3>Service areas</h3><p class="small muted">One area per line: <code>Name: City, City, City</code></p>
 ${txa('Areas','areas',c.areas.map(a=>`${a.name}: ${a.cities}`).join('\n'),5)}
 <h3>Review thresholds</h3><p class="small muted">One per line: <code>Area | Project type | Minimum $</code>. Use <code>Any</code> as the area to apply everywhere. Project types: ${esc(TYPES.join(', '))}.</p>
 ${txa('Thresholds','rules',c.rules.map(r=>`${r.area} | ${r.type} | ${r.min}`).join('\n'),5)}`,async fd=>{
  const areas=fd.areas.split('\n').map(l=>l.trim()).filter(Boolean).map(l=>{const i=l.indexOf(':');return i<0?null:{name:l.slice(0,i).trim(),cities:l.slice(i+1).trim()}});
  if(areas.some(a=>!a||!a.name))return'Each area line needs a name, a colon, then cities.';
  const rules=fd.rules.split('\n').map(l=>l.trim()).filter(Boolean).map(l=>{const[a,t,m]=l.split('|').map(s=>s?.trim());return{area:a,type:t,min:num(m)}});
  const bad=rules.find(r=>!r.area||!TYPES.includes(r.type)||r.min==null);if(bad)return`Check this threshold line: ${bad.area} | ${bad.type} | ${bad.min}`;
  await setDoc('settings/main',{...(S.settings.main||{}),areas,rules,updatedAt:nowIso(),updatedBy:me()})})};
window.listsSheet=function(){const c=cfg();
 sheet('Lists & website form',`${txa('Lead sources (one per line)','sources',c.sources.join('\n'),6)}${txa('Lost / decline reasons (one per line)','lost',c.lostReasons.join('\n'),6)}${sel('Assign website inquiries to','webOwner',teamOpts(['admin','sales']),c.webOwner)}`,
 async fd=>{const L=s=>s.split('\n').map(x=>x.trim()).filter(Boolean);await setDoc('settings/main',{...(S.settings.main||{}),sources:L(fd.sources),lostReasons:L(fd.lost),webOwner:fd.webOwner,updatedAt:nowIso(),updatedBy:me()})})};
window.clearSampleSheet=function(){const n=COLS.reduce((s,k)=>s+Object.values(S[k]).filter(isSample).length,0);
 sheet('Delete sample records',`<p>This permanently deletes <b>${n}</b> records marked Sample, including their activity, proposals, visits and sample team members. Records you entered yourself are kept. Uploaded files you attached to sample records stay in storage but are no longer linked.</p><p><b>This cannot be undone.</b></p><p id="clrSt" class="muted"></p>`,async()=>{
  let i=0;for(const k of COLS)for(const r of Object.values(S[k]).filter(isSample)){i++;$('#clrSt').textContent=`Deleting ${i} of ${n}…`;await delDoc(`${k}/${r.id}`)}toast('Sample records deleted.')},'Delete permanently')};

/* ---------- downloads ---------- */
async function dlSummary(id){const o=S.opps[id];const doc=$('#summaryDoc');if(!doc)return;
 const css=`body{font:15px/1.5 system-ui,sans-serif;color:#111;max-width:860px;margin:30px auto;padding:0 20px}h1{font-size:28px;margin:4px 0}h2{font-size:18px;border-bottom:2px solid #2c574d;padding-bottom:3px;margin-top:22px}.muted{color:#666}.kv{display:grid;grid-template-columns:160px 1fr;gap:3px 12px}.kv dt{color:#666}.kv dd{margin:0;white-space:pre-wrap}.photos{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}.photos img{width:100%;aspect-ratio:1;object-fit:cover}.photos a{display:block}`;
 let inner=doc.innerHTML;if(window.LOCAL){const c=doc.cloneNode(true);await LOCAL.inlineImages(c);inner=c.innerHTML}
 const html=`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Handoff summary – ${esc(title(o))}</title><style>${css}</style></head><body>${inner.replaceAll('src="/_blob/',`src="${location.origin}/_blob/`).replaceAll('href="/_blob/',`href="${location.origin}/_blob/`)}<script>window.onload=()=>setTimeout(()=>print(),400)<\/script></body></html>`;
 if(!S.dl){toast('Downloads are not available here. Use your browser’s print command on this page.');return}
 try{await S.dl.save({filename:`handoff-${lastName(primary(o)?.name)}-${today()}.html`,data:html});toast('Saved. Open the file to print it.')}catch{toast('Download was cancelled or blocked.')}}

/* ---------- events ---------- */
document.addEventListener('click',async e=>{const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act,id=b.dataset.id,v=b.dataset.v,k=b.dataset.k;const o=S.opps[id];
 if(b.tagName==='INPUT')return;
 switch(a){
 case'close':return closeSheet();
 case'look':setLook(v,true);S.drawn='';return render();
 case'scope':S.f.scope=v;return render();
 case'ccall':S.f.ccall=v;return render();
 case'jump':e.preventDefault();document.getElementById(v+'-sec')?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});return;
 case'pview':S.f.view=v;if(v==='board')S.f.status='Active';return render();
 case'pstatus':S.f.status=v;return render();
 case'addlead':return addLeadSheet();
 case'uselinked':return linkContact(id);
 case'unlink':{const f=$('#sf');f.elements.namedItem('contactId').value='';$('#linkBox').innerHTML='';$('#nameFields').hidden=false;$('#propPick').innerHTML='';return}
 case'done':return doneSheet(o);
 case'log':return logSheet(o,v);
 case'review':S.tab[id]='timeline';location.hash='opp-'+id;return;
 case'rv':return v==='qualify'?reviewQualify(o):statusSheet(o,v,true);
 case'status':return statusSheet(o,v);
 case'editopp':return editOppSheet(o);
 case'tab':S.tab[id]=v;return render();
 case'editcontact':return contactSheet(S.contacts[id]);
 case'editprop':return propSheet(S.properties[id]);
 case'addprop':return propSheet(null,id);
 case'setprop':return setPropSheet(o);
 case'adddm':return addDmSheet(o);
 case'rmdm':{const ids=o.contactIds.filter(x=>x!==v);await upd('opps/'+id,{contactIds:ids});return logAct(id,'Note','Removed '+(S.contacts[v]?.name||'contact')+' from this opportunity')}
 case'newopp':return addLeadSheet(id);
 case'schedvisit':return schedVisitSheet(o);
 case'visitnotes':return visitNotesSheet(S.visits[id]);
 case'design':return designSheet(o);
 case'upload':return uploadSheet(o,v);
 case'proposal':return proposalSheet(o,v);
 case'accept':{const p=S.proposals[id];return sheet('Mark proposal accepted',`<p>Mark <b>version ${p.version} (${money(p.amount)})</b> as the proposal the client accepted? Other issued versions become Superseded. The estimated construction value updates to this amount.</p>`,()=>acceptProposal(p),'Mark accepted')}
 case'agreement':return agreementSheet(o);
 case'handoffset':return handoffSetSheet(o);
 case'assign':return assignSheet(o,k);
 case'finish':return finishSheet(o,k);
 case'checkdone':await toggleCheck(o,k,true);return toast('Marked done.');
 case'completehandoff':return completeHandoff(o);
 case'dlsummary':return dlSummary(id);
 case'addmember':return addMemberSheet();
 case'pickmember':{const f=$('#sf');f.elements.namedItem('uid').value=id;f.elements.namedItem('name').value=v;return}
 case'togglemember':{const t=S.team[id];if(id===S.uid&&t.active!==false)return toast('You can’t deactivate yourself.');return upd('team/'+id,{active:t.active===false})}
 case'viewas':{const t=S.team[id];if(id===S.uid){S.viewAs=null}else S.viewAs={uid:id,role:t.role};location.hash='my-day';return render()}
 case'exitpreview':S.viewAs=null;return render();
 case'editqual':return qualSheet();
 case'editlists':return listsSheet();
 case'clearsample':return clearSampleSheet();
 default:if(window.RE&&await RE.act(a,b))return;if(window.LOCAL)return LOCAL.act(a,b);
 }});
document.addEventListener('change',async e=>{const t=e.target;
 if(t.dataset.stagefor){const o=S.opps[t.dataset.stagefor];const v=t.value;t.value=o.stage;return moveStage(o,v)}
 if(t.dataset.role){if(t.dataset.role===S.uid&&t.value!=='admin'&&!S.isOwner)return toast('Ask another Admin to change your own role.');return upd('team/'+t.dataset.role,{role:t.value})}
 if(t.dataset.act==='check'){const o=S.opps[t.dataset.id];return toggleCheck(o,t.dataset.k,t.checked)}
 if(t.dataset.act==='commit'){return upd('acts/'+t.dataset.id,{done:t.checked})}
 if(t.dataset.f&&t.type!=='search'){S.f[t.dataset.f]=t.value;render()}});
document.addEventListener('input',e=>{const t=e.target;if(t.dataset.f&&t.type==='search'){S.f[t.dataset.f]=t.value;render()}if(t.hasAttribute('data-dup'))refreshDups()});
/* drag & drop on the board */
document.addEventListener('dragstart',e=>{const c=e.target.closest?.('.kc');if(c){e.dataTransfer.setData('text/plain',c.dataset.id);e.dataTransfer.effectAllowed='move'}});
document.addEventListener('dragover',e=>{const col=e.target.closest?.('.col');if(col){e.preventDefault();document.querySelectorAll('.col.drop').forEach(x=>x!==col&&x.classList.remove('drop'));col.classList.add('drop')}});
document.addEventListener('dragleave',e=>{const col=e.target.closest?.('.col');if(col&&!col.contains(e.relatedTarget))col.classList.remove('drop')});
document.addEventListener('drop',e=>{const col=e.target.closest?.('.col');if(!col)return;e.preventDefault();col.classList.remove('drop');const id=e.dataTransfer.getData('text/plain');const o=S.opps[id];if(o)moveStage(o,col.dataset.stage);else if(window.RE)RE.drop(id,col.dataset.stage)});

/* ---------- render ---------- */
let rq=0;window.render=function(){if(rq)return;rq=requestAnimationFrame(()=>{rq=0;draw()})};
function modeEl(){let m=$('#mode');if(!m){m=document.createElement('div');m.id='mode';$('.top .brand').after(m)}return m}
function route(){const h=decodeURIComponent(location.hash.slice(1));return h||'my-day'}
function draw(){const r=route();
 if(r==='inquire'){document.body.classList.add('pubmode');modeEl().innerHTML='';$('#nav').innerHTML='';$('#tabbar').innerHTML='';$('#who').innerHTML='';$('#banner').innerHTML='';
  if(S.drawn!=='inquire'){S.drawn='inquire';$('#main').innerHTML=vInquire()}return}
 if(!S.db){S.drawn=r;$('#main').innerHTML=`<div class="empty big">${S.ready?(window.LOCAL?'On-device storage is unavailable in this browser window.':'Sign in to claude.ai with an account this CRM is shared with to use it.'):'Loading…'}</div>`;return}
 if(window.LOCAL&&LOCAL.needsWelcome()){modeEl().innerHTML='';$('#nav').innerHTML='';$('#tabbar').innerHTML='';$('#who').innerHTML='';$('#banner').innerHTML='';if(S.drawn!=='welcome'){S.drawn='welcome';$('#main').innerHTML=LOCAL.welcome()}return}
 S.drawn=r;
 const rl=role();
 if(!rl){$('#nav').innerHTML='';$('#tabbar').innerHTML='';$('#main').innerHTML=`<div class="empty big">You’re signed in, but not on the Gai Custom Construction team yet.<br>Ask an Admin to add you in Settings → Team.</div>`;return}
 const reM=!!(window.RE&&rl!=='production'&&RE.on(r));document.body.classList.toggle('re',reM);if(window.RE&&rl!=='production')RE.track(reM,r);
 modeEl().innerHTML=window.RE&&rl!=='production'?RE.toggle(reM):'';
 const items=reM?RE.nav(rl):rl==='production'?[['my-day','My Day'],['settings',window.LOCAL?'Device':'Appearance']]:[['my-day','My Day'],['pipeline','Pipeline'],['clients','Clients'],['reports','Reports'],['settings',rl==='admin'?'Settings':window.LOCAL?'Device':'Appearance']];
 const cur=reM?RE.cur(r):r.startsWith('opp-')||r.startsWith('summary-')?(rl==='production'?'my-day':'pipeline'):r.startsWith('contact-')?'clients':r;
 const navH=items.map(([k,l])=>`<a href="#${k}" class="${cur===k?'on':''}">${l}</a>`).join('');
 $('#nav').innerHTML=navH;$('#tabbar').innerHTML=navH;$('#tabbar').style.setProperty('--n',items.length);
 $('#who').innerHTML=`${isSales()?`<button class="addbtn" data-act="${reM?'readd':'addlead'}">+ ${reM?'Deal':'Lead'}</button>`:''}<span class="nm">${esc(nm(me()))} · ${esc(ROLES[rl])}</span>`;
 const nS=Object.values(S.opps).filter(isSample).length;
 const lb=window.LOCAL?LOCAL.banner():'';
 $('#banner').innerHTML=S.viewAs?`<span class="pv">Previewing as ${esc(nm(S.viewAs.uid))} (${esc(ROLES[S.viewAs.role])}).</span><span>${window.LOCAL?'Preview only.':'The database still uses your own access level.'}</span><button class="sm" data-act="exitpreview">Exit preview</button>`:lb||
  (nS?`<span>${nS} sample opportunities (marked <span class="tag sample">Sample</span>) are loaded for testing.</span>${rl==='admin'?'<a href="#settings">Remove them in Settings</a>':''}`:'');
 const ae=document.activeElement;const fid=ae&&ae.id&&$('#main').contains(ae)?ae.id:null;const sel0=fid&&ae.selectionStart;
 let html;if(reM&&r!=='settings')html=RE.view(r);else if(r==='my-day')html=vMyDay();else if(r==='pipeline'&&isSales())html=vPipeline();else if(r==='clients'&&isSales())html=vClients();else if(r==='reports'&&isSales())html=vReports();else if(r==='settings')html=vSettings();
 else if(r.startsWith('opp-'))html=vOpp(r.slice(4));else if(r.startsWith('contact-')&&isSales())html=vContact(r.slice(8));else if(r.startsWith('summary-'))html=vSummary(r.slice(8));else html=vMyDay();
 $('#main').className=(r==='pipeline'&&S.f.view!=='list')||(reM&&RE.wide(r))?'wide':'';
 $('#main').innerHTML=html;
 if(fid){const el=document.getElementById(fid);if(el){el.focus();try{el.setSelectionRange(sel0,sel0)}catch{}}}}
addEventListener('hashchange',()=>{if(!wrap.hidden)closeSheet();S.drawn='';if(route()!=='inquire')document.body.classList.remove('pubmode');draw();scrollTo(0,0)});

/* ---------- boot ---------- */
async function boot(){render();
 const use=n=>window.claude?.use?window.claude.use(n).catch(()=>null):Promise.resolve(null);
 const [db,user,assets,dl]=await Promise.all([use('db'),use('user'),use('assets'),use('downloads')]);
 S.db=db;S.user=user;S.assets=assets;S.dl=dl;S.ready=true;
 if(user){try{S.uid=await user.id()}catch{}try{S.isOwner=!!(await user.isOwner())}catch{}}
 if(!db){draw();return}
 const timer=setTimeout(()=>{if(S.loaded.size<COLS.length)toast('Still connecting to the database…')},10000);
 for(const c of COLS)db.collection(c).onSnapshot(snap=>{const m={};for(const d of snap.docs)m[d.id]={id:d.id,...d.data()};S[c]=m;
  if(!snap.metadata.fromCache)S.loaded.add(c);if(S.loaded.size===COLS.length){clearTimeout(timer);if(!S.inboxKick&&window.LOCAL?.folderState==="ok"){S.inboxKick=1;setTimeout(()=>LOCAL.syncNow(true),1500)}}
  if(c==='team')loadProfiles();if(c==='team'&&S.loaded.has('team'))ensureOwner();render()},err=>{toast('Database error: '+(err?.message||err.code))});}
let ownerChecked=false;
async function ensureOwner(){if(ownerChecked||!S.isOwner||!S.uid)return;if(window.LOCAL)return;ownerChecked=true;if(S.team[S.uid])return;
 let name='Owner';try{const p=await S.user.me();name=p?.name||name}catch{}
 try{await setDoc('team/'+S.uid,{name,role:'admin',active:true,real:true})}catch{}}
async function loadProfiles(){if(!S.user?.profiles)return;const ids=Object.values(S.team).filter(t=>t.real).map(t=>t.id).filter(id=>!(id in S.prof));if(!ids.length)return;
 try{const ps=await S.user.profiles(ids);for(const id of ids)S.prof[id]=ps?.[id]||{};render()}catch{}}
boot();
}
