/* b.js: views */
const fld=(label,name,val='',type='text',extra='')=>`<label class="f"><span>${label}</span><input name="${name}" type="${type}" value="${esc(val??'')}" ${extra}></label>`;
const txa=(label,name,val='',rows=3,hint='')=>`<label class="f"><span>${label}</span><textarea name="${name}" rows="${rows}">${esc(val??'')}</textarea>${hint?`<small>${hint}</small>`:''}</label>`;
const sel=(label,name,opts,val,extra='')=>`<label class="f"><span>${label}</span><select name="${name}" ${extra}>${opts.map(o=>{const[v,t]=Array.isArray(o)?o:[o,o];return `<option value="${esc(v)}"${String(v)===String(val??'')?' selected':''}>${esc(t)}</option>`}).join('')}</select></label>`;
const cbx=(label,name,on)=>`<label class="cb"><input type="checkbox" name="${name}" value="1"${on?' checked':''}> ${label}</label>`;
const fopt=(arr,v,all)=>[['',all],...arr].map(o=>{const[k,t]=Array.isArray(o)?o:[o,o];return `<option value="${esc(k)}"${String(k)===String(v??'')?' selected':''}>${esc(t)}</option>`}).join('');

/* ---------- My Day ---------- */
function vMyDay(){
 if(role()==='production')return vProdDay();
 const t=today(),scope=S.f.scope||(opps().some(o=>o.ownerId===me()&&o.status==='Active')?'mine':'team'),mine=o=>scope==='team'||o.ownerId===me();
 const act=opps().filter(o=>o.status==='Active'&&mine(o)),all=opps().filter(mine);
 const sections=[
  {k:'review',t:'Needs qualification review',h:'Below a review threshold or outside the service area. Choose the outcome.',items:act.filter(o=>o.reviewFlag==='pending'),flag:1},
  {k:'unanswered',t:'Unanswered inquiries',h:'New inquiries with no logged call, email, text or meeting yet.',items:act.filter(o=>o.stage==='New Inquiry'&&!o.firstResponseAt&&o.reviewFlag!=='pending')},
  {k:'deferred',t:'Deferred leads due for follow-up',h:'Deferred opportunities whose follow-up date has arrived.',items:all.filter(o=>o.status==='Deferred'&&o.nextDue&&o.nextDue<=t)},
  {k:'overdue',t:'Overdue follow-ups',h:'Next action date has passed.',items:act.filter(o=>o.nextDue&&o.nextDue<t&&!(o.stage==='New Inquiry'&&!o.firstResponseAt)&&o.reviewFlag!=='pending')},
  {k:'today',t:'Due today',items:act.filter(o=>o.nextDue===t&&!(o.stage==='New Inquiry'&&!o.firstResponseAt)&&o.reviewFlag!=='pending')},
  {k:'visits',t:'Upcoming site visits',h:'Scheduled in the next 14 days, plus past visits still missing notes.',visits:Object.values(S.visits).filter(v=>v.status==='Scheduled'&&v.date<=addDays(t,14)&&S.opps[v.oppId]&&mine(S.opps[v.oppId])).sort((a,b)=>(a.date+(a.time||'')).localeCompare(b.date+(b.time||'')))},
  {k:'proposals',t:'Proposals awaiting a decision',items:act.filter(o=>['Proposal Sent','Decision Pending'].includes(o.stage)).sort((a,b)=>daysIn(b)-daysIn(a))},
  {k:'handoff',t:'Signed: ready for production handoff',items:act.filter(o=>o.stage==='Signed')}];
 for(const s of sections)if(s.items)s.items.sort((a,b)=>String(a.nextDue||'9').localeCompare(String(b.nextDue||'9')));
 const n=s=>(s.items||s.visits).length;
 return `<div class="head"><div><h1>My Day</h1><p class="sub">${new Date().toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})} · ${scope==='team'?'Whole team':'Assigned to '+esc(nm(me()))}</p></div>
 <div class="seg" role="group" aria-label="Whose work"><button data-act="scope" data-v="mine" class="${scope==='mine'?'on':''}">Mine</button><button data-act="scope" data-v="team" class="${scope==='team'?'on':''}">Team</button></div></div>
 <div class="chips">${sections.map(s=>`<a class="chip${n(s)&&['review','unanswered','overdue','deferred'].includes(s.k)?' hot':''}" href="#${s.k}-sec" data-act="jump" data-v="${s.k}"><b>${n(s)}</b>${esc(s.t.split(':')[0])}</a>`).join('')}</div>
 ${sections.map(s=>`<section class="sec" id="${s.k}-sec"><h2>${esc(s.t)} <span class="n">${n(s)}</span></h2>${s.h?`<p class="muted small" style="margin:-4px 0 10px">${esc(s.h)}</p>`:''}
  <div class="items">${n(s)?(s.visits?s.visits.map(visitItem).join(''):s.items.map(o=>dayItem(o,s)).join('')):`<div class="empty">Nothing here${scope==='mine'?' for you. Switch to Team to see everyone’s.':'.'}</div>`}</div></section>`).join('')}`}
function dayItem(o,s){const d=dueInfo(o.nextDue);const p=propOf(o);
 const cls=s.flag?'flag':(o.nextDue&&o.nextDue<today()?'over':o.nextDue===today()?'today':'');
 const extra=s.k==='proposals'?` · ${daysIn(o)} days in ${esc(o.stage)}`:'';
 return `<article class="item ${cls}"><div class="main"><a class="t" href="#opp-${o.id}">${esc(title(o))}</a>${sampleTag(o)}${statusTag(o)}
  <div class="meta">${esc([cityOf(o),first(o.ownerId),o.stage].filter(Boolean).join(' · '))} · ${money(estValue(o)||null)}${extra} · last contact ${fmtD(o.lastContact)}</div>
  ${s.flag?`<div class="nx">${(o.reviewReasons||[]).map(esc).join('<br>')}</div>`:`<div class="nx"><b>Next:</b> ${esc(o.nextAction||'—')} · ${dueTag(o.nextDue)}</div>`}</div>
  <div class="acts">${s.flag?`<button class="acc sm" data-act="review" data-id="${o.id}">Decide outcome</button>`:`<button class="primary sm" data-act="done" data-id="${o.id}">Done + next</button>`}<a class="btn sm" href="#opp-${o.id}">Open</a></div></article>`}
function visitItem(v){const o=S.opps[v.oppId];const p=propOf(o);const past=v.date<today();
 return `<article class="item ${past?'over':v.date===today()?'today':''}"><div class="main"><a class="t" href="#opp-${o.id}">${esc(title(o))}</a>${sampleTag(o)}
 <div class="meta">${esc(fmtD(v.date))}${v.time?' at '+esc(v.time):''} · ${esc(p?p.address+', '+p.city:cityOf(o)||'No address yet')} · ${esc(first(o.ownerId))}</div>
 ${past?'<div class="nx"><span class="due over">Visit date passed – add notes</span></div>':''}</div>
 <div class="acts"><button class="primary sm" data-act="visitnotes" data-id="${v.id}">Visit notes &amp; photos</button></div></article>`}

function prodTasks(uid){const out=[];
 for(const o of opps()){const h=o.handoff||{};if(!h)continue;
  for(const[k,lbl]of CHECKLIST){const c=(h.checklist||{})[k]||{};if(!c.done&&(c.ownerId===uid))out.push({o,k,lbl,kind:'check',due:c.due})}
  for(const[k,f]of Object.entries(h.finishes||{}))if(f.status==='Open'&&f.ownerId===uid)out.push({o,k,lbl:'Finish selection: '+f.item,kind:'finish',due:f.due,f})}
 return out.sort((a,b)=>String(a.due||'9').localeCompare(String(b.due||'9')))}
function vProdDay(){const u=me();const tasks=prodTasks(u);const proj=opps().filter(o=>o.handoff?.prodLeadId===u);
 return `<div class="head"><div><h1>My Day</h1><p class="sub">Handoff items assigned to ${esc(nm(u))}</p></div></div>
 <section class="sec"><h2>My open handoff items <span class="n">${tasks.length}</span></h2><div class="items">${tasks.length?tasks.map(t=>`<article class="item ${t.due&&t.due<today()?'over':''}"><div class="main"><a class="t" href="#opp-${t.o.id}">${esc(title(t.o))}</a>${sampleTag(t.o)}<div class="nx">${esc(t.lbl)} · ${dueTag(t.due)}</div></div>
  <div class="acts">${t.kind==='finish'?`<button class="primary sm" data-act="finish" data-id="${t.o.id}" data-k="${esc(t.k)}">Record decision</button>`:`<button class="primary sm" data-act="checkdone" data-id="${t.o.id}" data-k="${esc(t.k)}">Mark done</button>`}</div></article>`).join(''):'<div class="empty">No open items assigned to you.</div>'}</div></section>
 <section class="sec"><h2>Projects where I’m production lead <span class="n">${proj.length}</span></h2><div class="items">${proj.length?proj.map(o=>`<article class="item"><div class="main"><a class="t" href="#opp-${o.id}">${esc(title(o))}</a>${sampleTag(o)}<div class="meta">${esc(o.stage)} · target start ${esc(o.handoff?.targetStart||'—')} · handoff ${o.handoff?.completedAt?'completed '+fmtD(o.handoff.completedAt):'in progress'}</div></div><div class="acts"><a class="btn sm" href="#opp-${o.id}">Open handoff</a><a class="btn sm" href="#summary-${o.id}">Summary</a></div></article>`).join(''):'<div class="empty">None yet.</div>'}</div></section>`}

/* ---------- Pipeline ---------- */
function pipeFiltered(){const f=S.f;return opps().filter(o=>(f.status==='All'||o.status===(f.status||'Active'))&&(!f.owner||o.ownerId===f.owner)&&(!f.type||o.type===f.type)&&(!f.source||o.source===f.source)&&matchesSearch(o,f.q))}
function vPipeline(){const f=S.f,list=pipeFiltered(),counts=Object.fromEntries(STATUSES.map(s=>[s,opps().filter(o=>o.status===s).length]));
 const filters=`<div class="filters"><input type="search" id="fq" data-f="q" placeholder="Search name, phone, email, address" value="${esc(f.q||'')}" aria-label="Search">
 <select data-f="owner" aria-label="Owner">${fopt(teamOpts(['admin','sales']).slice(1),f.owner,'All owners')}</select>
 <select data-f="type" aria-label="Project type">${fopt(TYPES,f.type,'All project types')}</select>
 <select data-f="source" aria-label="Lead source">${fopt(cfg().sources,f.source,'All sources')}</select>
 <select data-f="status" aria-label="Status">${STATUSES.concat('All').map(s=>`<option${(f.status||'Active')===s?' selected':''}>${s}</option>`).join('')}</select></div>`;
 const body=f.view==='list'||f.status!=='Active'?pipeList(list):`<div class="board">${STAGES.map(st=>{const cs=list.filter(o=>o.stage===st).sort((a,b)=>String(a.nextDue||'9').localeCompare(String(b.nextDue||'9')));
  return `<section class="col" data-stage="${esc(st)}"><header><h3>${esc(st)} <span class="muted">${cs.length}</span></h3><p>${money(cs.reduce((s,o)=>s+estValue(o),0))}</p></header>${cs.map(kCard).join('')||'<p class="muted small" style="padding:6px">Drop here</p>'}</section>`}).join('')}</div>`;
 return `<div class="head"><div><h1>Pipeline</h1><p class="sub">${list.length} ${esc((f.status||'Active').toLowerCase())} opportunities · ${money(list.reduce((s,o)=>s+estValue(o),0))} estimated construction value</p></div>
 <div class="seg"><button data-act="pview" data-v="board" class="${f.view!=='list'?'on':''}">Board</button><button data-act="pview" data-v="list" class="${f.view==='list'?'on':''}">List</button></div></div>${filters}${body}
 <div class="statusrow">${STATUSES.map(s=>`<button class="sm${(f.status||'Active')===s?' primary':''}" data-act="pstatus" data-v="${s}">${s} · ${counts[s]}</button>`).join('')}</div>
 <p class="muted small mt">Drag a card to another column (desktop), or open it and pick a stage. Design / Feasibility can be skipped by moving straight to Proposal Sent.</p>`}
function kCard(o){return `<article class="kc" draggable="true" data-id="${o.id}"><a href="#opp-${o.id}">${esc(title(o))}</a>${sampleTag(o)}${o.reviewFlag==='pending'?' <span class="tag acc">Review</span>':''}
 <div class="r"><span>${esc(first(o.ownerId))}</span><span class="num">${money(estValue(o)||null)}</span></div>
 <div class="r"><span>${daysIn(o)}d in stage</span><span>last ${fmtD(o.lastContact)}</span></div>
 <div class="nx">${esc(o.nextAction||'No next action')} · ${dueTag(o.nextDue)}</div></article>`}
function pipeList(list){list=[...list].sort((a,b)=>String(a.nextDue||'9').localeCompare(String(b.nextDue||'9')));
 if(!list.length)return'<div class="empty">No opportunities match these filters.</div>';
 return `<div class="scroll"><table class="stack"><thead><tr><th>Opportunity</th><th>Stage / status</th><th>Owner</th><th class="num">Est. value</th><th class="num">Days in stage</th><th>Last contact</th><th>Next action</th><th>Due</th></tr></thead><tbody>
 ${list.map(o=>`<tr><td><a href="#opp-${o.id}">${esc(title(o))}</a>${sampleTag(o)}<div class="muted small">${esc(cityOf(o))}${o.source?' · '+esc(o.source):''}</div></td><td>${esc(o.stage)}${statusTag(o)}${o.closeReason?`<div class="muted small">${esc(o.closeReason)}</div>`:''}</td><td>${esc(first(o.ownerId))}</td><td class="num">${money(estValue(o)||null)}</td><td class="num">${daysIn(o)}</td><td class="nw">${fmtD(o.lastContact)}</td><td>${esc(o.nextAction||'—')}</td><td>${dueTag(o.nextDue)}</td></tr>`).join('')}</tbody></table></div>`}

/* ---------- Clients ---------- */
function vClients(){const q=(S.f.cq||'').toLowerCase(),qd=digits(q);
 /* people who are only on real estate deals stay on the Real Estate side unless "Everyone" is chosen */
 const all=S.f.ccall==='all',conIds=new Set([...opps(),...Object.values(S.properties)].flatMap(x=>x.contactIds||[])),reIds=new Set(Object.values(S.deals||{}).flatMap(d=>d.contactIds||[]));
 const mine=Object.values(S.contacts).filter(c=>conIds.has(c.id)||!reIds.has(c.id));
 let cs=(all?Object.values(S.contacts):mine).filter(c=>{if(!q)return true;const props=Object.values(S.properties).filter(p=>(p.contactIds||[]).includes(c.id));
  return [c.name,c.email,...props.map(p=>p.address+' '+p.city)].join(' ').toLowerCase().includes(q)||(qd.length>=4&&digits(c.phone).includes(qd))}).sort((a,b)=>lastName(a.name).localeCompare(lastName(b.name)));
 return `<div class="head"><div><h1>Clients</h1><p class="sub">${mine.length} construction contact${mine.length===1?'':'s'} · ${Object.keys(S.properties).length} properties</p></div>
 <div class="row"><div class="seg"><button data-act="ccall" data-v="con" class="${all?'':'on'}">Construction</button><button data-act="ccall" data-v="all" class="${all?'on':''}">Everyone</button></div><button class="acc" data-act="addlead">+ Add lead</button></div></div>
 <div class="filters"><input type="search" id="cq" data-f="cq" placeholder="Search homeowner name, phone, email or property address" value="${esc(S.f.cq||'')}" aria-label="Search clients"></div>
 ${cs.length?`<div class="scroll"><table class="stack"><thead><tr><th>Contact</th><th>Phone</th><th>Email</th><th>Properties</th><th>Opportunities</th></tr></thead><tbody>${cs.slice(0,200).map(c=>{const props=Object.values(S.properties).filter(p=>(p.contactIds||[]).includes(c.id));const os=opps().filter(o=>(o.contactIds||[]).includes(c.id));
 return `<tr><td><a href="#contact-${c.id}">${esc(c.name)}</a>${sampleTag(c)}</td><td class="nw">${esc(c.phone||'—')}</td><td>${esc(c.email||'—')}</td><td>${props.map(p=>esc(p.address+', '+p.city)).join('<br>')||'—'}</td><td>${os.map(o=>`<a href="#opp-${o.id}">${esc(o.type)}</a> <span class="muted small">${esc(o.status==='Active'?o.stage:o.status)}</span>`).join('<br>')||'—'}</td></tr>`}).join('')}</tbody></table></div>`:'<div class="empty">No contacts match. Try part of a phone number or street name.</div>'}`}
function vContact(id){const c=S.contacts[id];if(!c)return notFound('Contact');
 const props=Object.values(S.properties).filter(p=>(p.contactIds||[]).includes(id));const os=opps().filter(o=>(o.contactIds||[]).includes(id));
 return `<a class="back" href="#clients">← Clients</a><div class="head"><div><h1>${esc(c.name)}${sampleTag(c)}</h1><p class="sub">${esc([c.phone,c.email].filter(Boolean).join(' · ')||'No contact method yet')}</p></div>
 <div class="row"><button data-act="editcontact" data-id="${id}">Edit contact</button><button class="acc" data-act="newopp" data-id="${id}">+ New opportunity</button></div></div>
 ${c.notes?`<p>${esc(c.notes)}</p>`:''}
 <div class="grid2"><section><h2>Properties</h2><div class="mt8">${props.map(p=>`<div class="prop"><b>${esc(p.address)}</b><div class="muted">${esc(p.city)}</div>${p.notes?`<p class="small">${esc(p.notes)}</p>`:''}<button class="sm mt8" data-act="editprop" data-id="${p.id}">Edit</button></div>`).join('')||'<div class="empty">No property yet.</div>'}
 <button class="sm" data-act="addprop" data-id="${id}">+ Add property</button></div></section>
 <section><h2>Opportunities</h2><div class="mt8">${os.map(o=>`<div class="prop"><a href="#opp-${o.id}"><b>${esc(o.type)}</b></a>${statusTag(o)}<div class="muted small">${esc(propOf(o)?.address||cityOf(o)||'')} · ${esc(o.stage)} · ${esc((o.contactRoles||{})[id]||'Decision-maker')}</div><div class="small">Owner ${esc(first(o.ownerId))} · ${money(estValue(o)||null)}</div></div>`).join('')||'<div class="empty">None.</div>'}</div>${window.RE?RE.contactBlock(id):''}</section></div>`}
const notFound=w=>S.ready?`<div class="empty big">${w} not found. It may have been removed.</div>`:'<div class="empty big">Loading…</div>';

/* ---------- Opportunity ---------- */
const OTABS=[['timeline','Timeline'],['people','People & property'],['visits','Site visits'],['design','Design & proposals'],['agreement','Agreement & deposit'],['handoff','Handoff'],['files','Files']];
function prodCanSee(o){const u=me(),h=o.handoff||{};return h.prodLeadId===u||Object.values(h.checklist||{}).some(c=>c.ownerId===u)||Object.values(h.finishes||{}).some(f=>f.ownerId===u)}
function vOpp(id){const o=S.opps[id];if(!o)return notFound('Opportunity');
 const prod=role()==='production';if(prod&&!prodCanSee(o))return `<div class="empty big">This project isn’t assigned to you.</div>`;
 const tabs=prod?OTABS.filter(t=>t[0]==='handoff'):OTABS;let tab=S.tab[id]||(prod?'handoff':'timeline');if(!tabs.some(t=>t[0]===tab))tab=tabs[0][0];
 const p=propOf(o),cs=contactsOf(o),si=stageIdx(o),hist=new Set((o.history||[]).map(h=>h.stage));
 const head=`<a class="back" href="#${prod?'my-day':'pipeline'}">← ${prod?'My Day':'Pipeline'}</a>
 <div class="ohead"><div><h1>${esc(title(o))}${sampleTag(o)}${statusTag(o)}</h1><p class="sub">${esc(cs.map(c=>c.name).join(', '))} · ${esc(p?p.address+', '+p.city:cityOf(o)||'No address yet')}</p></div>
 ${prod?'':`<label class="f" style="margin:0;min-width:210px"><span>Stage</span><select data-stagefor="${id}">${STAGES.map(s=>`<option${s===o.stage?' selected':''}>${s}</option>`).join('')}</select></label>`}</div>
 <div class="stagebar" aria-hidden="true">${STAGES.map((s,i)=>`<div class="${i===si?'cur':i<si?(s==='Design / Feasibility'&&!hist.has(s)?'skip':'done'):''}"></div>`).join('')}</div><div class="stagelbl" aria-hidden="true">${STAGES.map(s=>`<span>${s}</span>`).join('')}</div>`;
 if(prod)return head+`<div class="tabs"></div>`+tHandoff(o);
 const facts=[['Owner',nm(o.ownerId)],['Project type',o.type],['Est. construction value',money(estValue(o)||null)],['Budget range',budgetLbl(o.budget)],['Financing',o.financing||'Unknown'],['Source',o.source+(o.referrer?' – '+o.referrer:'')],['Desired start',o.startWindow||'—'],['Days in stage',daysIn(o)],['Last contact',fmtD(o.lastContact)],['Inquiry date',fmtD(o.inquiryAt)]];
 const rv=o.reviewFlag==='pending'?`<div class="review"><b>Flagged for qualification review</b><ul>${(o.reviewReasons||[]).map(r=>`<li>${esc(r)}</li>`).join('')}</ul><div class="row"><button class="primary sm" data-act="rv" data-v="qualify" data-id="${id}">Qualify</button><button class="sm" data-act="rv" data-v="Deferred" data-id="${id}">Defer</button><button class="sm" data-act="rv" data-v="Referred Out" data-id="${id}">Refer out</button><button class="sm danger" data-act="rv" data-v="Lost" data-id="${id}">Close / decline</button></div></div>`:
  (o.reviewDecision?`<p class="small muted">Review: ${esc(o.reviewDecision.outcome)} by ${esc(nm(o.reviewDecision.by))} on ${fmtD(o.reviewDecision.at)}</p>`:'');
 const closed=o.status!=='Active'?`<div class="review"><b>${esc(o.status)}</b> ${o.statusAt?'on '+fmtD(o.statusAt):''}${o.closeReason?' – '+esc(o.closeReason):''}${o.referredTo?' · referred to '+esc(o.referredTo):''}${o.closeDetail?`<div class="small">${esc(o.closeDetail)}</div>`:''}${o.status==='Deferred'?`<div class="small">Follow-up ${dueTag(o.nextDue)}</div>`:''}</div>`:'';
 return head+`<div class="facts">${facts.map(([k,v])=>`<div><span>${k}</span><b>${esc(v)}</b></div>`).join('')}</div>
 ${o.scope?`<p style="white-space:pre-wrap">${esc(o.scope)}</p>`:''}
 <div class="nextbox"><span class="lbl">Next</span><span style="flex:1 1 200px">${esc(o.nextAction||'No next action set')} · ${dueTag(o.nextDue)} · ${esc(first(o.ownerId))}</span><button class="primary sm" data-act="done" data-id="${id}">Done + next</button><button class="sm" data-act="log" data-id="${id}">Log activity</button></div>
 ${rv}${closed}
 <div class="row mt8"><button class="sm" data-act="editopp" data-id="${id}">Edit details</button>${o.status==='Active'?`<button class="sm" data-act="status" data-v="Deferred" data-id="${id}">Defer</button><button class="sm" data-act="status" data-v="Referred Out" data-id="${id}">Refer out</button><button class="sm danger" data-act="status" data-v="Lost" data-id="${id}">Mark lost</button>`:`<button class="sm primary" data-act="status" data-v="Active" data-id="${id}">Reactivate</button>`}</div>
 <div class="tabs" role="tablist">${tabs.map(([k,l])=>`<button role="tab" aria-selected="${k===tab}" class="${k===tab?'on':''}" data-act="tab" data-id="${id}" data-v="${k}">${l}</button>`).join('')}</div>
 ${({timeline:tTimeline,people:tPeople,visits:tVisits,design:tDesign,agreement:tAgreement,handoff:tHandoff,files:tFiles})[tab](o)}`}

function tTimeline(o){const a=actsOf(o.id);const commits=a.filter(x=>x.type==='Client commitment');
 return `<div class="row"><button class="primary sm" data-act="log" data-id="${o.id}">+ Log call, email, meeting or note</button><button class="sm" data-act="log" data-id="${o.id}" data-v="Client commitment">+ Client commitment</button><button class="sm" data-act="upload" data-id="${o.id}">+ Photo / document</button></div>
 ${commits.length?`<h3 class="mt">Commitments</h3>${commits.map(c=>`<div class="check"><input type="checkbox" data-act="commit" data-id="${c.id}"${c.done?' checked':''} aria-label="Commitment done"><div class="lb">${esc(c.text)}<div class="hint">${esc(c.party||'Client')} · due ${esc(fmtD(c.due))}${c.done?' · done':''}</div></div></div>`).join('')}`:''}
 <h3 class="mt">Activity</h3><ul class="tl">${a.map(x=>{const f=x.fileId?S.files[x.fileId]:null;return `<li><div class="d">${fmtD(x.date||x.at)}<br>${esc(first(x.by)||'')}</div><div><span class="ty">${esc(x.type)}</span>${x.party?` <span class="tag">${esc(x.party)}${x.due?' · due '+esc(fmtD(x.due)):''}</span>`:''}<p>${esc(x.text||'')}</p>${f&&f.assetId&&/^image/.test(f.ct||'')?`<div class="photos"><a href="${blobUrl(f.assetId)}" target="_blank" rel="noopener"><img src="${blobUrl(f.assetId)}" alt="${esc(f.name)}" loading="lazy"></a></div>`:''}</div></li>`}).join('')||'<li><div></div><div class="muted">No activity yet.</div></li>'}</ul>`}
function tPeople(o){const p=propOf(o);const cs=contactsOf(o);const others=opps().filter(x=>x.id!==o.id&&(x.contactIds||[]).some(c=>(o.contactIds||[]).includes(c)));
 return `<div class="grid2"><section><h2>Decision-makers</h2><div class="mt8">${cs.map(c=>`<div class="prop"><div class="row"><b>${esc(c.name)}</b><span class="tag">${esc((o.contactRoles||{})[c.id]||'Decision-maker')}</span>${sampleTag(c)}</div><div class="small">${esc(c.phone||'')}${c.phone&&c.email?' · ':''}${esc(c.email||'')}</div>${c.pref?`<div class="small muted">Prefers ${esc(c.pref)}</div>`:''}<div class="row mt8"><button class="sm" data-act="editcontact" data-id="${c.id}">Edit</button><a class="btn sm" href="#contact-${c.id}">All projects</a>${cs.length>1&&o.contactIds[0]!==c.id?`<button class="sm ghost danger" data-act="rmdm" data-id="${o.id}" data-v="${c.id}">Remove</button>`:''}</div></div>`).join('')}
 <button class="sm" data-act="adddm" data-id="${o.id}">+ Add decision-maker</button></div></section>
 <section><h2>Property</h2><div class="mt8">${p?`<div class="prop"><b>${esc(p.address)}</b><div class="muted">${esc(p.city)}</div>${p.notes?`<p class="small" style="white-space:pre-wrap">${esc(p.notes)}</p>`:''}<button class="sm mt8" data-act="editprop" data-id="${p.id}">Edit property</button></div>`:`<div class="empty">No property address yet${o.city?' ('+esc(o.city)+')':''}.</div>`}
 <button class="sm" data-act="setprop" data-id="${o.id}">${p?'Change':'Add'} property</button></div>
 <h2 class="mt">Other opportunities for this client</h2><div class="mt8">${others.map(x=>`<div class="prop"><a href="#opp-${x.id}"><b>${esc(title(x))}</b></a>${statusTag(x)}<div class="small muted">${esc(propOf(x)?.address||cityOf(x))} · ${esc(x.stage)}</div></div>`).join('')||'<p class="muted">None.</p>'}
 <button class="sm" data-act="newopp" data-id="${(o.contactIds||[])[0]}">+ New opportunity for this client</button></div></section></div>`}
function photoGrid(list){return list.length?`<div class="photos">${list.map(f=>`<a href="${blobUrl(f.assetId)}" target="_blank" rel="noopener" title="${esc(f.name)}"><img src="${blobUrl(f.assetId)}" alt="${esc(f.name)}" loading="lazy"></a>`).join('')}</div>`:''}
function tVisits(o){const vs=visitsOf(o.id);
 return `<div class="row"><button class="primary sm" data-act="schedvisit" data-id="${o.id}">+ Schedule site visit</button></div>
 ${vs.map(v=>{const ph=Object.values(S.files).filter(f=>f.visitId===v.id&&f.assetId);return `<div class="prop mt8"><div class="row"><b>${esc(fmtD(v.date))}${v.time?' · '+esc(v.time):''}</b><span class="tag ${v.status==='Completed'?'ok':''}">${esc(v.status)}</span><span class="sp"></span><button class="sm primary" data-act="visitnotes" data-id="${v.id}">${v.status==='Completed'?'Edit notes':'Visit notes & photos'}</button></div>
 <dl class="kv">${[['Attendees',v.attendees],['Scope priorities',v.priorities],['Existing conditions',v.conditions],['Access & staging',v.access],['Decisions made',v.decisions],['Unresolved questions',v.questions],['Other notes',v.notes]].filter(x=>x[1]).map(([k,x])=>`<dt>${k}</dt><dd>${esc(x)}</dd>`).join('')}</dl>${photoGrid(ph)}</div>`}).join('')||'<div class="empty mt8">No site visits yet.</div>'}`}
function tDesign(o){const d=o.design||{};const ps=propsOf(o.id);const cur=currentProposal(o.id);const acc=acceptedProposal(o);const ests=filesOf(o.id,'Estimate');
 return `<div class="grid2"><section class="card"><div class="row"><h2>Paid design / feasibility</h2><span class="sp"></span><button class="sm" data-act="design" data-id="${o.id}">${d.applies?'Edit':'Set up'}</button></div>
 ${d.applies?`<dl class="kv"><dt>Scope</dt><dd>${esc(d.scope||'—')}</dd><dt>Fee</dt><dd>${money(d.fee)}</dd><dt>Agreement</dt><dd>${esc(d.agreement||'Not sent')}${d.agreementDate?' · '+fmtD(d.agreementDate):''}</dd><dt>Payment</dt><dd>${esc(d.payment||'Unpaid')}${d.paid?' · '+money(d.paid)+' received':''}</dd></dl><p class="small muted">Tracked separately from construction revenue.</p>`:'<p class="muted">Not used on this project. Design / Feasibility can be skipped in the pipeline.</p>'}</section>
 <section class="card"><div class="row"><h2>Estimates</h2><span class="sp"></span><button class="sm" data-act="upload" data-id="${o.id}" data-v="Estimate">+ Link or upload</button></div>
 ${ests.map(fileRow).join('')||'<p class="muted">Link your estimating spreadsheet or upload an estimate file.</p>'}</section></div>
 <div class="row mt"><h2>Proposals</h2><span class="sp"></span><button class="primary sm" data-act="proposal" data-id="${o.id}">+ New revision</button></div>
 ${ps.map(p=>{const isC=cur&&p.id===cur.id,isA=acc&&p.id===acc.id;const fl=p.fileId?S.files[p.fileId]:null;
 return `<div class="prop mt8 ${isA?'acc':isC?'cur':p.status==='Superseded'?'old':''}"><div class="row"><b>Version ${p.version}</b><span class="num"><b>${money(p.amount)}</b></span><span class="tag ${p.status==='Accepted'?'ok':p.status==='Declined'?'bad':''}">${esc(p.status)}</span>${isC&&!isA?'<span class="tag acc">Current</span>':''}${isA?'<span class="tag ok">Client accepted</span>':''}<span class="sp"></span>
 ${p.status!=='Accepted'?`<button class="sm" data-act="accept" data-id="${p.id}">Mark accepted</button>`:''}<button class="sm" data-act="proposal" data-id="${o.id}" data-v="${p.id}">Edit</button></div>
 <div class="small muted">Issued ${fmtD(p.issued)}${fl?` · <a href="${fl.assetId?blobUrl(fl.assetId):esc(httpsOnly(fl.link))}" target="_blank" rel="noopener">${esc(fl.name)}</a>`:''}${httpsOnly(p.link)?` · <a href="${esc(p.link)}" target="_blank" rel="noopener">Open link</a>`:''}</div>
 <dl class="kv">${[['Scope',p.scope],['Allowances',p.allowances],['Exclusions',p.exclusions]].filter(x=>x[1]).map(([k,x])=>`<dt>${k}</dt><dd>${esc(x)}</dd>`).join('')}</dl></div>`}).join('')||'<div class="empty mt8">No proposals yet.</div>'}`}
function fileRow(f){const href=f.assetId?blobUrl(f.assetId):httpsOnly(f.link);return `<div class="row small" style="padding:6px 0;border-bottom:1px solid var(--line)"><span class="tag">${esc(f.kind)}</span>${href?`<a href="${esc(href)}" target="_blank" rel="noopener">${esc(f.name)}</a>`:esc(f.name)}<span class="sp"></span><span class="muted">${fmtD(f.at)} · ${esc(first(f.by))}</span></div>`}
function tAgreement(o){const c=o.contract||{};const fl=c.fileId?S.files[c.fileId]:null;const acc=acceptedProposal(o);
 return `<section class="card"><div class="row"><h2>Construction agreement</h2><span class="sp"></span><button class="primary sm" data-act="agreement" data-id="${o.id}">${c.signedDate?'Edit':'Record signed agreement'}</button></div>
 ${c.signedDate?`<dl class="kv"><dt>Signed</dt><dd>${fmtD(c.signedDate)}</dd><dt>Contract value</dt><dd><b>${money(c.value)}</b></dd><dt>Accepted proposal</dt><dd>${acc?'Version '+acc.version+' · '+money(acc.amount):'None marked'}</dd><dt>Agreement file</dt><dd>${fl?`<a href="${fl.assetId?blobUrl(fl.assetId):esc(httpsOnly(fl.link))}" target="_blank" rel="noopener">${esc(fl.name)}</a>`:httpsOnly(c.link)?`<a href="${esc(c.link)}" target="_blank" rel="noopener">Open link</a>`:'—'}</dd>
 <dt>Deposit</dt><dd>${money(c.deposit)} · <b>${esc(c.depositStatus||'Not invoiced')}</b>${c.depositDate?' · '+fmtD(c.depositDate):''}</dd></dl>`:'<p class="muted">No signed agreement recorded yet.</p>'}</section>`}
function tHandoff(o){const h=o.handoff||{},prod=role()==='production',u=me(),cl=h.checklist||{},fin=Object.entries(h.finishes||{});
 const auto={agreement:!!o.contract?.signedDate,proposal:!!acceptedProposal(o),deposit:o.contract?.depositStatus==='Received',lead:!!h.prodLeadId,site:visitsOf(o.id).some(v=>v.status==='Completed'),finishes:fin.every(([,f])=>f.status!=='Open'||(f.ownerId&&f.due))};
 const canAll=!prod||h.prodLeadId===u;const doneN=CHECKLIST.filter(([k])=>cl[k]?.done).length;
 return `<div class="row"><h2>Production handoff</h2>${h.completedAt?`<span class="tag ok">Completed ${fmtD(h.completedAt)} by ${esc(nm(h.completedBy))}</span>`:`<span class="tag">${doneN} of ${CHECKLIST.length} done</span>`}<span class="sp"></span>
 ${prod?'':`<button class="sm" data-act="handoffset" data-id="${o.id}">Production lead &amp; start</button>`}<a class="btn sm" href="#summary-${o.id}">Printable summary</a></div>
 <dl class="kv"><dt>Production lead</dt><dd>${esc(nm(h.prodLeadId))}</dd><dt>Target start</dt><dd>${esc(h.targetStart||o.startWindow||'—')}</dd>${h.notes?`<dt>Notes</dt><dd>${esc(h.notes)}</dd>`:''}</dl>
 <h3 class="mt">Checklist</h3>${CHECKLIST.map(([k,l])=>{const c=cl[k]||{};const can=canAll||c.ownerId===u;return `<div class="check"><input type="checkbox" data-act="check" data-id="${o.id}" data-k="${k}"${c.done?' checked':''}${can?'':' disabled'} aria-label="${esc(l)}"><div class="lb">${esc(l)}<div class="hint">${auto[k]===true?'✓ On file in CRM · ':auto[k]===false?'Not yet in CRM · ':''}${c.done?'Done by '+esc(nm(c.by))+' '+fmtD(c.at):(c.ownerId?'Assigned to '+esc(nm(c.ownerId))+' · due '+esc(fmtD(c.due)):'Unassigned')}</div></div>${prod&&!canAll?'':`<button class="sm ghost" data-act="assign" data-id="${o.id}" data-k="${k}">Assign</button>`}</div>`}).join('')}
 <div class="row mt"><h3>Finish selections</h3><span class="sp"></span>${prod&&!canAll?'':`<button class="sm" data-act="finish" data-id="${o.id}">+ Add selection</button>`}</div>
 ${fin.length?fin.map(([k,f])=>`<div class="check"><span class="tag ${f.status==='Open'?'warn':'ok'}">${esc(f.status)}</span><div class="lb"><b>${esc(f.item)}</b>${f.decision?` – ${esc(f.decision)}`:''}<div class="hint">${f.status==='Open'?'Awaiting decision · owner '+esc(nm(f.ownerId))+' · due '+esc(fmtD(f.due)):'Decided'}</div></div>${canAll||f.ownerId===u?`<button class="sm" data-act="finish" data-id="${o.id}" data-k="${esc(k)}">Update</button>`:''}</div>`).join(''):'<p class="muted">No finish selections recorded.</p>'}
 ${prod||h.completedAt?'':`<div class="nextbox mt"><span style="flex:1 1 240px">When every checklist item is done and each open selection has an owner and due date, complete the handoff.</span><button class="acc" data-act="completehandoff" data-id="${o.id}">Complete handoff</button></div>`}`}
function tFiles(o){const fs=filesOf(o.id);
 return `<div class="row"><button class="primary sm" data-act="upload" data-id="${o.id}">+ Upload or link a file</button></div>
 ${photoGrid(fs.filter(f=>f.assetId&&/^image/.test(f.ct||'')))}<div class="mt">${fs.map(fileRow).join('')||'<div class="empty">No files yet.</div>'}</div>`}

/* ---------- Summary (printable) ---------- */
function vSummary(id){const o=S.opps[id];if(!o)return notFound('Project');if(role()==='production'&&!prodCanSee(o))return `<div class="empty big">Not assigned to you.</div>`;
 const p=propOf(o),c=o.contract||{},h=o.handoff||{},acc=acceptedProposal(o),cl=h.checklist||{};
 const commits=actsOf(o.id).filter(a=>a.type==='Client commitment');const vs=visitsOf(o.id).filter(v=>v.status==='Completed');
 const photos=filesOf(o.id).filter(f=>f.assetId&&/^image/.test(f.ct||''));
 return `<div class="row noprint" style="max-width:900px;margin:0 auto 12px"><a class="back" href="#opp-${id}">← Back to project</a><span class="sp"></span><button class="primary" data-act="dlsummary" data-id="${id}">Download printable copy</button></div>
 <article class="doc" id="summaryDoc"><p class="muted small">Gai Custom Construction · Production handoff summary · generated ${esc(new Date().toLocaleDateString())}${isSample(o)?' · SAMPLE RECORD':''}</p>
 <h1>${esc(title(o))}</h1><p>${esc(p?p.address+', '+p.city+', WA':cityOf(o))}</p>
 <h2>Client contacts</h2>${contactsOf(o).map(x=>`<p><b>${esc(x.name)}</b> (${esc((o.contactRoles||{})[x.id]||'Decision-maker')}) · ${esc(x.phone||'')} · ${esc(x.email||'')}</p>`).join('')}
 <h2>Agreement &amp; deposit</h2><dl class="kv"><dt>Signed</dt><dd>${fmtD(c.signedDate)}</dd><dt>Contract value</dt><dd>${money(c.value)}</dd><dt>Deposit</dt><dd>${money(c.deposit)} · ${esc(c.depositStatus||'Not invoiced')}${c.depositDate?' · '+fmtD(c.depositDate):''}</dd><dt>Target start</dt><dd>${esc(h.targetStart||o.startWindow||'—')}</dd><dt>Production lead</dt><dd>${esc(nm(h.prodLeadId))}</dd><dt>Sales owner</dt><dd>${esc(nm(o.ownerId))}</dd></dl>
 <h2>Accepted proposal</h2>${acc?`<p><b>Version ${acc.version} · ${money(acc.amount)}</b> · issued ${fmtD(acc.issued)}</p><dl class="kv"><dt>Scope</dt><dd>${esc(acc.scope||'—')}</dd><dt>Allowances</dt><dd>${esc(acc.allowances||'—')}</dd><dt>Exclusions</dt><dd>${esc(acc.exclusions||'—')}</dd></dl>`:'<p>No accepted proposal marked.</p>'}
 <h2>Client commitments</h2>${commits.map(a=>`<p>${a.done?'☑':'☐'} ${esc(a.text)} <span class="muted">(${esc(a.party||'Client')}, due ${esc(fmtD(a.due))})</span></p>`).join('')||'<p>None recorded.</p>'}
 <h2>Site notes &amp; access</h2>${vs.map(v=>`<p><b>Visit ${fmtD(v.date)}</b></p><dl class="kv">${[['Access & staging',v.access],['Existing conditions',v.conditions],['Scope priorities',v.priorities],['Decisions made',v.decisions],['Open questions',v.questions]].filter(x=>x[1]).map(([k,x])=>`<dt>${k}</dt><dd>${esc(x)}</dd>`).join('')}</dl>`).join('')||'<p>No completed site visit notes.</p>'}
 ${p?.notes?`<p>${esc(p.notes)}</p>`:''}${photoGrid(photos)}
 <h2>Finish selections</h2>${Object.values(h.finishes||{}).map(f=>`<p>${f.status==='Open'?'☐ <b>Awaiting:</b>':'☑'} ${esc(f.item)}${f.decision?' – '+esc(f.decision):''}${f.status==='Open'?` <span class="muted">(owner ${esc(nm(f.ownerId))}, due ${esc(fmtD(f.due))})</span>`:''}</p>`).join('')||'<p>None recorded.</p>'}
 <h2>Handoff checklist</h2>${CHECKLIST.map(([k,l])=>`<p>${cl[k]?.done?'☑':'☐'} ${esc(l)}${cl[k]?.done?` <span class="muted">(${esc(nm(cl[k].by))}, ${fmtD(cl[k].at)})</span>`:''}</p>`).join('')}
 <p class="mt"><b>Handoff ${h.completedAt?'completed by '+esc(nm(h.completedBy))+' on '+fmtD(h.completedAt):'not yet completed'}</b></p></article>`}

/* ---------- Reports ---------- */
function vReports(){const f=S.f,from=f.rfrom||'',to=f.rto||'';const inR=d=>{d=dOf(d);return d&&(!from||d>=from)&&(!to||d<=to)};
 const base=opps().filter(o=>(!f.rowner||o.ownerId===f.rowner)&&(!f.rtype||o.type===f.rtype)&&(!f.rsource||o.source===f.rsource));
 const coh=base.filter(o=>inR(o.inquiryAt||o.createdAt)),t=today();
 const signedIn=base.filter(o=>o.contract?.signedDate&&inR(o.contract.signedDate));
 const sv=signedIn.reduce((s,o)=>s+(num(o.contract.value)||0),0);
 const aging=base.filter(o=>o.status==='Active'&&['Proposal Sent','Decision Pending'].includes(o.stage)&&daysIn(o)>14);
 const overdue=base.filter(o=>['Active','Deferred'].includes(o.status)&&o.nextDue&&o.nextDue<t);
 const vis=Object.values(S.visits).filter(v=>v.status==='Scheduled'&&v.date>=t&&v.date<=addDays(t,7)&&base.some(o=>o.id===v.oppId));
 const pend=base.filter(o=>o.status==='Active'&&o.stage==='Signed'&&!o.handoff?.completedAt);
 const des=base.filter(o=>o.design?.applies&&o.design.agreement==='Signed'&&inR(o.design.agreementDate||o.createdAt));
 const pct=(a,b)=>b?Math.round(a/b*100)+'%':'–';
 const srcs=[...new Set(coh.map(o=>o.source||'Unknown'))].sort();
 const rows=srcs.map(s=>{const g=coh.filter(o=>(o.source||'Unknown')===s);const q=g.filter(reachedQualified),sg=g.filter(isSigned);return{s,n:g.length,q:q.length,sg:sg.length,v:sg.reduce((a,o)=>a+(num(o.contract?.value)||0),0)}}).sort((a,b)=>b.n-a.n);
 const tot={n:coh.length,q:coh.filter(reachedQualified).length,sg:coh.filter(isSigned).length,v:coh.filter(isSigned).reduce((a,o)=>a+(num(o.contract?.value)||0),0)};
 const lost=coh.filter(o=>o.status==='Lost');const reasons={};lost.forEach(o=>reasons[o.closeReason||'No reason recorded']=(reasons[o.closeReason||'No reason recorded']||0)+1);
 const rmax=Math.max(1,...Object.values(reasons));
 const small=n=>n<5?' <span class="tag warn" title="Fewer than 5 records: treat the rate with caution">small n</span>':'';
 const kpi=(l,v,s,href)=>`<div class="kpi"><span>${l}</span><b>${v}</b><small>${s}</small></div>`;
 return `<div class="head"><div><h1>Reports</h1><p class="sub">Conversion counts use opportunities whose inquiry date falls in the range; signed value uses the signature date.</p></div></div>
 <div class="filters"><label class="small">From <input type="date" data-f="rfrom" value="${esc(from)}"></label><label class="small">To <input type="date" data-f="rto" value="${esc(to)}"></label>
 <select data-f="rowner" aria-label="Owner">${fopt(teamOpts(['admin','sales']).slice(1),f.rowner,'All owners')}</select><select data-f="rtype" aria-label="Project type">${fopt(TYPES,f.rtype,'All project types')}</select><select data-f="rsource" aria-label="Lead source">${fopt(cfg().sources,f.rsource,'All sources')}</select></div>
 <div class="kpis">${kpi('New inquiries',coh.length,'in date range')}${kpi('Overdue follow-ups',overdue.length,'as of today')}${kpi('Aging proposals',aging.length,'over 14 days awaiting decision')}${kpi('Site visits',vis.length,'next 7 days')}${kpi('Signed construction value',money(sv),`${signedIn.length} agreement${signedIn.length===1?'':'s'} signed in range`)}${kpi('Pending handoffs',pend.length,'signed, handoff not complete')}${kpi('Design / feasibility fees',money(des.reduce((s,o)=>s+(num(o.design.fee)||0),0)),`${des.length} signed · ${money(des.reduce((s,o)=>s+(num(o.design.paid)||0),0))} collected · not in construction revenue`)}</div>
 <h2>Lead sources</h2><div class="scroll mt8"><table class="stack"><thead><tr><th>Source</th><th class="num">Inquiries</th><th class="num">Qualified</th><th class="num">Signed</th><th class="num">Signed value</th></tr></thead><tbody>
 ${rows.map(r=>`<tr><td>${esc(r.s)}${small(r.n)}</td><td class="num">${r.n}</td><td class="num">${r.q} of ${r.n} · ${pct(r.q,r.n)}</td><td class="num">${r.sg} of ${r.n} · ${pct(r.sg,r.n)}</td><td class="num">${money(r.v)}</td></tr>`).join('')}
 <tr class="total"><td>All sources</td><td class="num">${tot.n}</td><td class="num">${tot.q} of ${tot.n} · ${pct(tot.q,tot.n)}</td><td class="num">${tot.sg} of ${tot.n} · ${pct(tot.sg,tot.n)}</td><td class="num">${money(tot.v)}</td></tr></tbody></table></div>
 <p class="muted small">Qualified = reached the Qualified stage or later at any point (including leads later lost). Signed = a signed construction agreement. Each rate shows its count so small samples are easy to spot.</p>
 <div class="grid2 mt"><section class="card"><h2>Why deals were lost</h2><p class="muted small">${lost.length} lost opportunit${lost.length===1?'y':'ies'} in range${small(lost.length)}</p>
 ${Object.entries(reasons).sort((a,b)=>b[1]-a[1]).map(([r,n])=>`<div class="bar"><span>${esc(r)}</span><span class="tr"><i style="width:${n/rmax*100}%"></i></span><span class="num">${n} · ${pct(n,lost.length)}</span></div>`).join('')||'<p class="muted">No lost opportunities in this range.</p>'}
 <p class="small muted mt8">Also in range: ${coh.filter(o=>o.status==='Referred Out').length} referred out, ${coh.filter(o=>o.status==='Deferred').length} deferred.</p></section>
 <section class="card"><h2>Active pipeline by stage</h2>${STAGES.map(s=>{const g=base.filter(o=>o.status==='Active'&&o.stage===s);const mx=Math.max(1,...STAGES.map(x=>base.filter(o=>o.status==='Active'&&o.stage===x).length));return `<div class="bar"><span>${s}</span><span class="tr"><i style="width:${g.length/mx*100}%"></i></span><span class="num">${g.length} · ${money(g.reduce((a,o)=>a+estValue(o),0)).replace('$0','–')}</span></div>`}).join('')}</section></div>
 <h2 class="mt">Signed agreements in range</h2>${signedIn.length?`<div class="scroll mt8"><table class="stack"><thead><tr><th>Project</th><th>Signed</th><th>Owner</th><th>Source</th><th class="num">Contract value</th><th>Deposit</th></tr></thead><tbody>${signedIn.map(o=>`<tr><td><a href="#opp-${o.id}">${esc(title(o))}</a>${sampleTag(o)}</td><td>${fmtD(o.contract.signedDate)}</td><td>${esc(first(o.ownerId))}</td><td>${esc(o.source)}</td><td class="num">${money(o.contract.value)}</td><td>${esc(o.contract.depositStatus||'—')}</td></tr>`).join('')}<tr class="total"><td>Total</td><td></td><td></td><td></td><td class="num">${money(sv)}</td><td></td></tr></tbody></table></div>`:'<div class="empty mt8">No agreements signed in this range.</div>'}`}

/* ---------- Settings ---------- */
function lookCard(){return `<section class="card"><h2>Appearance</h2><p class="small muted">Choose a color scheme for this device. Each person can pick their own.</p>
 <div class="looks">${LOOKS.map(([k,n,d,c])=>`<button class="look${curLook()===k?' on':''}" data-act="look" data-v="${k}" aria-pressed="${curLook()===k}"><span class="sw" style="background:${c.bg}"><i style="background:${c.top};border-bottom:1px solid ${c.line}"></i><b style="background:${c.ink}"></b><em style="background:${c.ink}"></em><u style="background:${c.acc}"></u></span><span class="tx"><strong>${esc(n)}${curLook()===k?' ✓':''}</strong><small>${esc(d)}</small></span></button>`).join('')}</div></section>`}
function vSettings(){if(!isAdmin())return window.LOCAL?`<div class="head"><div><h1>Device &amp; appearance</h1><p class="sub">Team and qualification settings are managed by an Admin.</p></div></div>${lookCard()}<div class="mt"></div>${LOCAL.settingsCard()}`:`<div class="head"><div><h1>Appearance</h1><p class="sub">Team and qualification settings are managed by an Admin.</p></div></div>${lookCard()}`;const c=cfg();
 const nSample=COLS.reduce((s,k)=>s+Object.values(S[k]).filter(isSample).length,0);
 const L=window.LOCAL;
 return `<div class="head"><div><h1>Settings</h1><p class="sub">${L?'Device data, team, ':'Team access, '}qualification criteria and lists.</p></div></div>
 ${lookCard()}<div class="mt"></div>
 ${L?L.settingsCard()+'<div class="mt"></div>':''}
 <section class="card"><div class="row"><h2>Team</h2><span class="sp"></span><button class="sm primary" data-act="addmember">+ Add team member</button></div>
 <p class="small muted">${L?'Team members can be assigned leads, visits and handoff items. On a teammate’s own device, restore a backup (or connect the sync folder), then press <b>This is me</b> next to their name so the CRM shows their role and their work.':'Roles control what each person sees and can change in the CRM. People also need the artifact shared with them at <b>Contributor</b> (Sales, Production) or <b>Editor</b> (Admin) level from the Share menu on claude.ai.'}</p>
 <div class="scroll"><table class="stack"><thead><tr><th>Name</th><th>Role</th><th>Status</th><th></th></tr></thead><tbody>${teamList().concat(Object.values(S.team).filter(t=>t.active===false)).map(t=>`<tr><td>${esc(nm(t.id))}${t.sample?' <span class="tag sample">Sample</span>':''}${t.id===S.uid?' <span class="tag">You</span>':''}</td><td><select data-role="${esc(t.id)}" aria-label="Role">${Object.entries(ROLES).map(([k,v])=>`<option value="${k}"${t.role===k?' selected':''}>${v}</option>`).join('')}</select></td><td>${t.active===false?'Inactive':'Active'}</td><td><button class="sm" data-act="togglemember" data-id="${esc(t.id)}">${t.active===false?'Reactivate':'Deactivate'}</button> <button class="sm" data-act="viewas" data-id="${esc(t.id)}">Preview as</button>${window.LOCAL&&t.id!==S.uid&&!t.sample?` <button class="sm" data-act="iam" data-id="${esc(t.id)}">This is me</button>`:''}</td></tr>`).join('')}</tbody></table></div></section>
 <section class="card mt"><div class="row"><h2>Qualification criteria</h2><span class="sp"></span><button class="sm primary" data-act="editqual">Edit</button></div>
 <p class="small muted">Inquiries estimated below a threshold, or in a city outside the listed service areas, are flagged for human review on My Day.</p>
 ${c.areas.map(a=>`<p><b>${esc(a.name)}</b>: ${esc(a.cities)}</p>`).join('')}
 <table class="mt8"><thead><tr><th>Service area</th><th>Project type</th><th class="num">Review below</th></tr></thead><tbody>${c.rules.map(r=>`<tr><td>${esc(r.area)}</td><td>${esc(r.type)}</td><td class="num">${money(r.min)}</td></tr>`).join('')}</tbody></table></section>
 <section class="card mt"><div class="row"><h2>Lists &amp; website form</h2><span class="sp"></span><button class="sm primary" data-act="editlists">Edit</button></div>
 <dl class="kv"><dt>Lead sources</dt><dd>${esc(c.sources.join(', '))}</dd><dt>Lost / decline reasons</dt><dd>${esc(c.lostReasons.join(', '))}</dd><dt>Website inquiries go to</dt><dd>${esc(nm(c.webOwner))}</dd></dl>
 <p class="small">${L?'Inquiry form: <a href="#inquire">open the inquiry form</a>. On this device-only version it saves to this device, so it suits a home show or showroom tablet, not your public website.':'Public inquiry form: <a href="#inquire">open the website inquiry form</a> (append <code>#inquire</code> to this page’s link).'}</p></section>
 <section class="card mt"><h2>Sample data</h2><p>${nSample} sample records are loaded (contacts, properties, opportunities, proposals, visits, activities and sample team members), each marked <span class="tag sample">Sample</span>.</p>
 <div class="row"><button class="danger" data-act="clearsample"${nSample?'':' disabled'}>Delete all sample records…</button>${L&&!nSample?'<button data-act="loadsample">Load sample data</button>':''}</div></section>`}

/* ---------- Public inquiry ---------- */
function vInquire(){const c=cfg();
 return `<div class="pub"><div class="head"><div><h1>Start your project</h1><p class="sub">Tell us about your home and what you have in mind. We serve Sammamish and the Eastside and reply within one business day.</p></div></div>
 <form class="card" id="inqForm" novalidate>
 <div class="fr">${fld('Your name *','name','','text','autocomplete="name" required')}${fld('Phone','phone','','tel','autocomplete="tel" inputmode="tel"')}</div>
 ${fld('Email','email','','email','autocomplete="email" inputmode="email"')}<p class="small muted" style="margin-top:-6px">Phone or email is required.</p>
 <div class="fr">${fld('Project address','address','','text','autocomplete="street-address"')}${fld('City','city','','text','autocomplete="address-level2"')}</div>
 <div class="fr">${sel('Project type','type',TYPES,'Kitchen remodel')}${sel('Budget range','budget',BUDGETS.map(b=>[b[0],b[1]==='Unknown'?'Not sure yet':b[1]]),'')}</div>
 ${txa('Describe your project','scope','',4)}
 <div class="fr">${fld('Desired start','startWindow','','text','placeholder="e.g. Spring 2027"')}${sel('How did you hear about us?','source',c.sources.filter(s=>s!=='Phone call'&&s!=='Email').map(s=>[s,s==='Website'?'Website / online':s]),'Website')}</div>
 ${fld('Referred by (optional)','referrer')}
 <p class="err" id="inqErr"></p><button class="acc" type="submit" style="width:100%;justify-content:center">Send inquiry</button></form></div>`}
