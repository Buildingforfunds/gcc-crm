/* a.js: constants, state, helpers, data layer, domain logic */
const STAGES=['New Inquiry','Qualified','Site Visit','Design / Feasibility','Proposal Sent','Decision Pending','Signed','Production Handoff'];
const STATUSES=['Active','Deferred','Lost','Referred Out'];
const TYPES=['Kitchen remodel','Bathroom remodel','Full-home renovation','ADU / DADU feasibility','Other'];
const BUDGETS=[['','Unknown',0],['<35','Under $35k',25000],['35-60','$35k–60k',47500],['60-100','$60k–100k',80000],['100-250','$100k–250k',175000],['250-500','$250k–500k',375000],['500+','$500k+',600000]];
const FIN=['Unknown','Cash','Pre-approved loan','HELOC / refinance','Needs financing'];
const CONTACT_TYPES=['Call','Email summary','Meeting','Text message','Site visit'];
const ACT_TYPES=['Call','Email summary','Meeting','Text message','Note','Client commitment'];
const ROLES={admin:'Admin',sales:'Sales / Estimating',production:'Production'};
const FILE_KINDS=['Photo','Estimate','Proposal','Design agreement','Signed agreement','Drawing / plan','Other'];
const DEF_CFG={areas:[{name:'Eastside',cities:'Sammamish, Issaquah, Bellevue, Redmond, Kirkland, Woodinville, Newcastle, Mercer Island, Bothell, Fall City, Snoqualmie, North Bend, Preston, Carnation, Duvall'}],
 rules:[{area:'Eastside',type:'Kitchen remodel',min:60000},{area:'Eastside',type:'Bathroom remodel',min:35000}],
 sources:['Website','Phone call','Email','Referral – past client','Referral – designer','Realtor','Houzz','Google search','Showroom','Yard sign','Other'],
 lostReasons:['Budget mismatch','Chose another contractor','Timing / postponed indefinitely','No response','Project too small','Outside service area','Not a fit for our services'],
 webOwner:''};
const CHECKLIST=[['contacts','Client contacts and decision-makers confirmed'],['agreement','Signed construction agreement on file'],['proposal','Accepted proposal attached; scope, allowances and exclusions reviewed'],['commitments','Client commitments reviewed with production'],['site','Site photos, notes and access/staging details reviewed'],['finishes','Finish selections reviewed; open items have an owner and due date'],['deposit','Deposit received'],['lead','Production lead assigned and target start confirmed'],['kickoff','Internal sales-to-production kickoff held']];

/* ---- appearance (per device) ---- */
const LOOKS=[
 ['carrara','Carrara','Clean and minimal: white header, black type, square corners and a red accent.',{top:'#ffffff',bg:'#f2f2f2',ink:'#0e0e12',acc:'#d5001c',line:'#d8d8db'}],
 ['silver','GT Silver','Silver-grey page with a graphite header and red accent.',{top:'#24272b',bg:'#e6e8eb',ink:'#24272b',acc:'#d5001c',line:'#cfd3d8'}],
 ['chalk','Chalk & Bronze','Warm off-white with ink type and a bronze accent.',{top:'#fffdf9',bg:'#f3efe8',ink:'#1d1b18',acc:'#9c6a2e',line:'#ddd6ca'}],
 ['fir','Fir (original)','The original fir green and orange, always light.',{top:'#1f3d36',bg:'#eef0ed',ink:'#1f3d36',acc:'#e0622a',line:'#d9dfdb'}]];
const LOOK_FONTS={fir:'family=Archivo:wght@500;600;700&family=Public+Sans:wght@400;500;600',x:'family=Hanken+Grotesk:wght@400;500;600;700'};
function setLook(k,save){const L=LOOKS.find(l=>l[0]===k)||LOOKS[0];k=L[0];document.documentElement.dataset.look=k;
 let f=document.getElementById('lookfont');if(!f){f=document.createElement('link');f.id='lookfont';f.rel='stylesheet';document.head.appendChild(f)}
 const href=`https://fonts.googleapis.com/css2?${LOOK_FONTS[k]||LOOK_FONTS.x}&display=swap`;if(f.href!==href)f.href=href;
 const m=document.querySelector('meta[name=theme-color]');if(m)m.content=L[3].top;
 if(save)try{localStorage.setItem('gcc-look',k)}catch{}}
function curLook(){return document.documentElement.dataset.look||'carrara'}
{let k='carrara';try{k=localStorage.getItem('gcc-look')||k}catch{}setLook(k)}

const S={db:null,user:null,assets:null,dl:null,uid:null,isOwner:false,ready:false,loaded:new Set(),
 contacts:{},properties:{},opps:{},proposals:{},visits:{},files:{},acts:{},team:{},settings:{},deals:{},listings:{},showings:{},offers:{},mode:"con",
 prof:{},f:{scope:'',view:'board',status:'Active',rfrom:'2026-01-01',rto:''},tab:{},viewAs:null,wq:{},onSubmit:null,drawn:''};
const COLS=['contacts','properties','opps','proposals','visits','files','acts','team','settings','deals','listings','showings','offers'];

const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const today=()=>ymd(new Date());
const parseD=s=>{const[y,m,d]=String(s).slice(0,10).split('-').map(Number);return new Date(y,(m||1)-1,d||1)};
const dOf=v=>!v?'':(String(v).length===10?v:ymd(new Date(v)));
const addDays=(s,n)=>{const d=parseD(s);d.setDate(d.getDate()+n);return ymd(d)};
const daysBetween=(a,b)=>Math.round((parseD(dOf(b))-parseD(dOf(a)))/864e5);
const nowIso=()=>new Date().toISOString();
const fmtD=v=>{if(!v)return'—';const d=parseD(dOf(v));return d.toLocaleDateString(undefined,{month:'short',day:'numeric',year:d.getFullYear()!==new Date().getFullYear()?'numeric':undefined})};
const fmtDT=v=>{if(!v)return'—';const d=new Date(v);return d.toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})};
const money=n=>(n||n===0)&&n!==''?'$'+Math.round(Number(n)).toLocaleString():'—';
const num=v=>{const n=Number(String(v??'').replace(/[$,\s]/g,''));return isFinite(n)&&String(v??'').trim()!==''?n:null};
const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const digits=s=>String(s||'').replace(/\D/g,'').slice(-10);
const httpsOnly=u=>/^https:\/\//i.test(String(u||''))?u:'';
const blobUrl=id=>{if(window.LOCAL)return LOCAL.url(id);const f=Object.values(S.files).find(x=>x.assetId===id);return /^(https:|\/_blob\/)/.test(f?.url||"")?f.url:"/_blob/"+encodeURIComponent(id)};
function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),2800)}

/* ---- identity & roles ---- */
const me=()=>S.viewAs?.uid||S.uid;
function role(){if(S.viewAs)return S.viewAs.role;const t=S.team[S.uid];if(t&&t.active!==false)return t.role;return S.isOwner?'admin':null}
const isSales=()=>['admin','sales'].includes(role());
const isAdmin=()=>role()==='admin';
function nm(id){if(!id)return'Unassigned';const t=S.team[id];const p=S.prof[id];return (p&&p.name)||t?.name||'Former member'}
const first=id=>id?nm(id).split(/\s+/)[0]:'Unassigned';
function teamList(roles){return Object.values(S.team).filter(t=>t.active!==false&&(!roles||roles.includes(t.role))).sort((a,b)=>nm(a.id).localeCompare(nm(b.id)))}
const teamOpts=(roles,blank='Unassigned')=>[['',blank],...teamList(roles).map(t=>[t.id,nm(t.id)+(t.sample?' (sample)':'')])];
function cfg(){const s=S.settings.main||{};return {...DEF_CFG,...s,areas:s.areas||DEF_CFG.areas,rules:s.rules||DEF_CFG.rules,sources:s.sources||DEF_CFG.sources,lostReasons:s.lostReasons||DEF_CFG.lostReasons}}

/* ---- record helpers ---- */
const opps=()=>Object.values(S.opps);
const contactsOf=o=>(o.contactIds||[]).map(id=>S.contacts[id]).filter(Boolean);
const primary=o=>S.contacts[(o.contactIds||[])[0]];
const propOf=o=>S.properties[o.propertyId];
function lastName(n){const p=String(n||'').trim().split(/\s+/);return p.length>1?p[p.length-1]:(p[0]||'Unnamed')}
function title(o){const c=primary(o);return `${c?lastName(c.name):'Unnamed'} – ${o.type||'Project'}`}
const cityOf=o=>propOf(o)?.city||o.city||'';
const budgetMid=b=>(BUDGETS.find(x=>x[0]===b)||[])[2]||0;
const budgetLbl=b=>(BUDGETS.find(x=>x[0]===(b||''))||BUDGETS[0])[1];
const estValue=o=>num(o.value)||budgetMid(o.budget)||0;
const stageIdx=o=>STAGES.indexOf(o.stage);
const daysIn=o=>o.stageSince?daysBetween(o.stageSince,today()):0;
const actsOf=id=>Object.values(S.acts).filter(a=>a.oppId===id).sort((a,b)=>String(b.at).localeCompare(String(a.at)));
const visitsOf=id=>Object.values(S.visits).filter(v=>v.oppId===id).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
const filesOf=(id,kind)=>Object.values(S.files).filter(f=>f.oppId===id&&(!kind||f.kind===kind)).sort((a,b)=>String(b.at).localeCompare(String(a.at)));
const propsOf=id=>Object.values(S.proposals).filter(p=>p.oppId===id).sort((a,b)=>(b.version||0)-(a.version||0));
function currentProposal(id){return propsOf(id).find(p=>p.status!=='Draft'&&p.status!=='Declined')||null}
function acceptedProposal(o){return S.proposals[o.acceptedProposalId]||propsOf(o.id).find(p=>p.status==='Accepted')||null}
const reachedQualified=o=>stageIdx(o)>=1||(o.history||[]).some(h=>STAGES.indexOf(h.stage)>=1);
const isSigned=o=>!!o.contract?.signedDate||stageIdx(o)>=6;
const isSample=r=>!!r?.sample;
const sampleTag=r=>isSample(r)?' <span class="tag sample" title="Sample record for testing">Sample</span>':'';
function dueInfo(d){if(!d)return{cls:'',txt:'No date'};const n=daysBetween(today(),d);if(n<0)return{cls:'over',txt:`${-n} day${n===-1?'':'s'} overdue`};if(n===0)return{cls:'today',txt:'Due today'};if(n===1)return{cls:'soon',txt:'Tomorrow'};return{cls:'soon',txt:fmtD(d)}}
const dueTag=d=>{const i=dueInfo(d);return `<span class="due ${i.cls}">${esc(i.txt)}</span>`};
function statusTag(o){if(o.status==='Active')return'';const c={Deferred:'warn',Lost:'bad','Referred Out':''}[o.status]||'';return ` <span class="tag ${c}">${esc(o.status)}</span>`}
function matchesSearch(o,q){if(!q)return true;q=q.toLowerCase();const qd=digits(q);const p=propOf(o);const hay=[title(o),o.scope,p?.address,p?.city,o.city,...contactsOf(o).flatMap(c=>[c.name,c.email])].join(' ').toLowerCase();return hay.includes(q)||(qd.length>=4&&contactsOf(o).some(c=>digits(c.phone).includes(qd)))}

/* ---- qualification ---- */
function areaFor(city){const c=String(city||'').trim().toLowerCase();if(!c)return null;return cfg().areas.find(a=>String(a.cities).split(',').map(s=>s.trim().toLowerCase()).includes(c))||false}
function qualCheck(o){const st=cfg();const r=[];const city=cityOf(o);const area=areaFor(city);
 if(area===false)r.push(`${city} is not in a listed service area`);
 const val=estValue(o);
 const rule=st.rules.find(x=>x.type===o.type&&area&&x.area===area.name)||st.rules.find(x=>x.type===o.type&&x.area==='Any')||(!area?st.rules.find(x=>x.type===o.type):null);
 if(rule&&val&&val<Number(rule.min))r.push(`Estimated ${money(val)} is below the ${money(rule.min)} review threshold for ${o.type.toLowerCase()}s${rule.area!=='Any'?' ('+rule.area+')':''}`);
 return r}

/* ---- duplicates ---- */
function dupMatches({name,phone,email},excl){const out=[];const pd=digits(phone),em=String(email||'').trim().toLowerCase(),n=String(name||'').trim().toLowerCase();
 for(const c of Object.values(S.contacts)){if(c.id===excl)continue;const why=[];
  if(pd.length>=7&&digits(c.phone)===pd)why.push('same phone');
  if(em&&String(c.email||'').toLowerCase()===em)why.push('same email');
  const cn=String(c.name||'').toLowerCase();
  if(n.length>=3){if(cn===n)why.push('same name');else if(n.includes(' ')&&lastName(cn)===lastName(n)&&cn[0]===n[0])why.push('similar name');}
  if(why.length)out.push({c,why})}
 return out.slice(0,5)}

/* ---- data layer ---- */
function chain(path,fn){const run=async()=>{try{return await fn()}catch(e){if(e&&e.code==='unavailable'){await new Promise(r=>setTimeout(r,400+Math.random()*700));return fn()}throw e}};
 const p=(S.wq[path]||Promise.resolve()).then(run);S.wq[path]=p.catch(()=>{});
 return p.catch(e=>{const m=e?.code==='invalid_argument'?'You do not have permission to change this record.':(e?.message||String(e));toast('Not saved: '+m);throw e})}
const setDoc=(path,data)=>chain(path,()=>S.db.doc(path).set(data));
const upd=(path,data)=>chain(path,()=>S.db.doc(path).update(data));
const delDoc=path=>chain(path,()=>S.db.doc(path).delete());
async function create(col,data){const id=newId();await setDoc(`${col}/${id}`,{...data,createdAt:nowIso(),createdBy:me()});return id}

async function logAct(oppId,type,text,extra={}){
 const date=extra.date||today();
 await create('acts',{oppId,type,text,date,at:extra.at||nowIso(),by:me(),...extra,date});
 const o=S.opps[oppId];
 if(o&&CONTACT_TYPES.includes(type)){const p={};if(!o.lastContact||date>=o.lastContact)p.lastContact=date;if(!o.firstResponseAt)p.firstResponseAt=nowIso();if(Object.keys(p).length)await upd('opps/'+oppId,p)}}

async function moveStage(o,stage,note){
 if(!o||o.stage===stage)return;
 if(stage==='Production Handoff'&&!o.handoff?.completedAt){S.tab[o.id]='handoff';location.hash='opp-'+o.id;toast('Complete the handoff checklist to move this project to Production Handoff.');return}
 const at=nowIso(),from=o.stage;const skipped=from&&STAGES.indexOf(from)<3&&STAGES.indexOf(stage)>3&&!(o.history||[]).some(h=>h.stage==='Design / Feasibility');
 const patch={stage,stageSince:at,history:[...(o.history||[]),{stage,at,by:me()}]};
 if(o.status!=='Active')patch.status='Active';
 await upd('opps/'+o.id,patch);
 await logAct(o.id,'Stage change',`${from||'—'} → ${stage}${skipped?' (Design / Feasibility skipped)':''}${note?'\n'+note:''}`);
 if(stage==='Signed')setTimeout(()=>{const x=S.opps[o.id];if(x&&!x.contract?.signedDate&&$('#sheetWrap').hidden)agreementSheet(x)},700)}

async function createLead(fd,src){
 const name=(fd.name||'').trim(),phone=(fd.phone||'').trim(),email=(fd.email||'').trim();
 if(!name)return'Enter the homeowner name.';
 if(!phone&&!email&&!fd.contactId)return'Enter at least one contact method: phone or email.';
 const at=nowIso();let cid=fd.contactId;
 if(cid){const c=S.contacts[cid];const p={};if(phone&&!c.phone)p.phone=phone;if(email&&!c.email)p.email=email;if(Object.keys(p).length)await upd('contacts/'+cid,p)}
 else cid=await create('contacts',{name,phone,email,notes:''});
 let pid=fd.propertyId||'';const address=(fd.address||'').trim(),city=(fd.city||'').trim();
 if(!pid&&address){pid=await create('properties',{address,city,contactIds:[cid],notes:''})}
 const o={contactIds:[cid],contactRoles:{[cid]:'Primary'},propertyId:pid,city:pid?(S.properties[pid]?.city||city):city,type:fd.type||'Other',scope:fd.scope||'',startWindow:fd.startWindow||'',
  budget:fd.budget||'',value:num(fd.value),financing:fd.financing||'Unknown',source:fd.source||(src==='web'?'Website':''),referrer:fd.referrer||'',
  ownerId:fd.ownerId??'',nextAction:fd.nextAction||(src==='web'?'Respond to website inquiry':'First conversation / qualify'),nextDue:fd.nextDue||today(),
  stage:'New Inquiry',status:'Active',stageSince:at,inquiryAt:at,history:[{stage:'New Inquiry',at,by:src==='web'?'':me()}],web:src==='web'};
 const reasons=qualCheck(o);if(reasons.length){o.reviewFlag='pending';o.reviewReasons=reasons}
 const oid=newId();await setDoc('opps/'+oid,{...o,createdAt:at,createdBy:src==='web'?'website':me()});
 S.opps[oid]={id:oid,...o};
 await create('acts',{oppId:oid,type:'Inquiry',text:`${o.source||'Unknown source'} inquiry${o.referrer?' – referred by '+o.referrer:''}${o.scope?'\n'+o.scope:''}`,date:today(),at,by:src==='web'?'':me()});
 if(reasons.length&&src!=='web')toast('Saved and flagged for review: '+reasons[0]);
 return {id:oid}}
