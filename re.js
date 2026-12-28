/* re.js: Real Estate side: deals (buyers, sellers, investors), listings, showings, offers, transactions, closings */
(function(){'use strict';
const RS=['New Lead','Consultation','Searching / Listed','Offer','Under Contract','Closed'];
const DT=['Buyer','Seller','Buyer & seller','Investor / land acquisition','Lease'];
const LST=['Coming soon','Active','Pending','Sold','Off market','Expired'];
const PT=['Single family','Condo','Townhome','Land / lot','Multi-family','Commercial'];
const OST=['Draft','Submitted','Countered','Accepted','Rejected','Withdrawn'];
const FINS=['Cash','Conventional','FHA','VA','Jumbo','Other'];
const RSRC=['Past client','Sphere / referral','Construction client','Zillow / online','Open house','Sign call','Website','Other'];
const LOSTR=['Chose another agent','Stopped searching','Could not get financing','Priced out','Listing expired','No response','Other'];
const PROLES=['Client','Co-buyer / co-seller','Lender','Escrow / title','Other agent','Inspector','Attorney','Other'];
const FK=['Photo','Purchase & sale agreement','Addendum / counteroffer','Seller disclosure','Inspection report','Pre-approval letter','Closing statement','Other'];
const KEYD=[['mutual','Mutual acceptance'],['emDue','Earnest money due'],['inspDue','Inspection contingency ends'],['finDue','Financing contingency ends'],['apprDue','Appraisal due'],['closing','Closing'],['possession','Possession']];
const TXCL=[['psa','Purchase & sale agreement fully signed'],['em','Earnest money receipted by escrow'],['title','Preliminary title report reviewed'],['disc','Seller disclosure statement delivered'],['insp','Inspection done and response sent'],['appr','Appraisal completed at or above price'],['loan','Loan approved / financing contingency waived'],['hoa','HOA / resale documents reviewed (if any)'],['walk','Final walk-through'],['sign','Closing documents signed'],['keys','Recorded, funded and keys delivered']];
const TOP={con:['my-day','pipeline','clients','reports'],re:['re-day','re-pipeline','re-listings','re-contacts','re-reports']};

/* ---------- helpers ---------- */
const deals=()=>Object.values(S.deals||{});
const listings=()=>Object.values(S.listings||{});
const dContacts=d=>(d.contactIds||[]).map(i=>S.contacts[i]).filter(Boolean);
const dTitle=d=>{const c=S.contacts[(d.contactIds||[])[0]];return `${c?lastName(c.name):'Unnamed'} – ${d.kind||'Deal'}`};
const dList=d=>S.listings[d.listingId];
const lTitle=l=>l?`${l.address}${l.city?', '+l.city:''}`:'—';
const dValue=d=>num(d.closed?.price)||num(d.txn?.price)||num(d.value)||num(dList(d)?.price)||num(d.priceMax)||0;
const dRate=d=>num(d.commissionPct)??num(cfg().reCommission)??2.5;
const grossGci=d=>num(d.closed?.gci)??Math.round(dValue(d)*dRate(d)/100);
const refFee=d=>{const p=num(d.referralPct);return p!=null?Math.round(grossGci(d)*p/100):(num(d.referralAmt)||0)};
const gci=d=>grossGci(d)-refFee(d);
const refLabel=d=>{const p=num(d.referralPct);return `Referral fee${d.referralTo?' to '+d.referralTo:''}${p!=null?' ('+p+'% of commission)':''}`};
const commLine=d=>refFee(d)?`${money(gci(d)||null)} net (${dRate(d)}% = ${money(grossGci(d))} gross − ${money(refFee(d))} ${d.referralTo?d.referralTo+' ':''}referral)`:`${money(gci(d)||null)} (${dRate(d)}%)`;
const refFields=d=>`<div class="fr">${fld('Referral fee (% of commission)','referralPct',d.referralPct??'','text','inputmode="decimal" placeholder="e.g. 30"')}${fld('Referral paid to','referralTo',d.referralTo||'','text','placeholder="e.g. Upnest"')}</div>${fld('Or flat referral fee ($, used when % is blank)','referralAmt',d.referralAmt??'','text','inputmode="numeric"')}`;
const refSave=fd=>({referralPct:num(fd.referralPct),referralTo:(fd.referralTo||'').trim(),referralAmt:num(fd.referralAmt)});
const dIdx=d=>RS.indexOf(d.stage);
const dDays=d=>d.stageSince?daysBetween(d.stageSince,today()):0;
const dom=l=>l.listDate?Math.max(0,daysBetween(l.listDate,l.status==='Sold'&&l.soldDate?l.soldDate:today())):null;
const inDays=v=>{const n=daysBetween(today(),v);return n<0?`${-n} day${n===-1?'':'s'} overdue`:n===0?'today':`in ${n} day${n===1?'':'s'}`};
const byDue=(a,b)=>String(a.nextDue||'9').localeCompare(String(b.nextDue||'9'));
const byWhen=(a,b)=>(a.date+(a.time||'')).localeCompare(b.date+(b.time||''));
const dActs=id=>Object.values(S.acts).filter(a=>a.dealId===id).sort((a,b)=>String(b.at).localeCompare(String(a.at)));
const showsFor=d=>Object.values(S.showings||{}).filter(s=>s.dealId===d.id||(d.listingId&&/Seller/.test(d.kind)&&s.listingId===d.listingId)).sort(byWhen).reverse();
const offersFor=d=>Object.values(S.offers||{}).filter(o=>o.dealId===d.id||(d.listingId&&/Seller/.test(d.kind)&&o.listingId===d.listingId)).sort((a,b)=>String(b.date||b.createdAt).localeCompare(String(a.date||a.createdAt)));
const lShows=id=>Object.values(S.showings||{}).filter(s=>s.listingId===id).sort(byWhen).reverse();
const lOffers=id=>Object.values(S.offers||{}).filter(o=>o.listingId===id).sort((a,b)=>String(b.date||b.createdAt).localeCompare(String(a.date||a.createdAt)));
const lPhotos=id=>Object.values(S.files).filter(f=>f.listingId===id&&f.assetId&&/^image/.test(f.ct||'')).sort((a,b)=>String(a.at).localeCompare(String(b.at)));
const dFiles=id=>Object.values(S.files).filter(f=>f.dealId===id).sort((a,b)=>String(b.at).localeCompare(String(a.at)));
const dStatus=d=>d.status==='Active'?'':` <span class="tag ${d.status==='Lost'?'bad':'warn'}">${esc(d.status)}</span>`;
const lTag=l=>`<span class="tag ${{Active:'ok',Pending:'warn',Sold:'acc','Coming soon':''}[l.status]||''}">${esc(l.status||'—')}</span>`;
const priceRange=d=>d.priceMin||d.priceMax?(d.priceMin&&d.priceMax?`${money(d.priceMin)}–${money(d.priceMax)}`:money(d.priceMax||d.priceMin)):'—';
const srcs=()=>cfg().reSources||RSRC;
const listOpts=(blank)=>[['',blank],...listings().filter(l=>!['Sold','Off market','Expired'].includes(l.status)).sort((a,b)=>lTitle(a).localeCompare(lTitle(b))).map(l=>[l.id,lTitle(l)+(l.ours?' (our listing)':'')])];
const buyerOpts=(blank)=>[['',blank],...deals().filter(d=>/Buyer|Investor|Lease/.test(d.kind)&&d.status==='Active'&&d.stage!=='Closed').sort((a,b)=>dTitle(a).localeCompare(dTitle(b))).map(d=>[d.id,dTitle(d)])];
const keyDates=t=>[...KEYD.filter(([k])=>t[k]).map(([k,l])=>[k,l,t[k]]),...Object.entries(t.extra||{}).filter(([,x])=>x&&x.date).map(([k,x])=>[k,x.l,x.date])].sort((a,b)=>String(a[2]).localeCompare(String(b[2])));
const remindOn=(t,date)=>t.remind>0?addDays(date,-t.remind):'';
const deadlines=d=>{const t=d.txn||{};if(d.stage!=='Under Contract'||d.status!=='Active')return[];return keyDates(t).filter(([k])=>k!=='mutual'&&!(t.met||{})[k]).map(([k,l,date])=>({d,k,l,date,rem:remindOn(t,date)}))};
function lastRoutes(){try{return{con:'my-day',re:'re-day',...JSON.parse(localStorage.getItem('gcc-last')||'{}')}}catch{return{con:'my-day',re:'re-day'}}}
function saveRoute(m,r){try{const L=lastRoutes();L[m]=r;localStorage.setItem('gcc-last',JSON.stringify(L))}catch{}}

/* ---------- data ---------- */
async function reLog(dealId,type,text,extra={}){const date=extra.date||today();
 await create('acts',{dealId,type,text,at:nowIso(),by:me(),...extra,date});
 const d=S.deals[dealId];if(d&&CONTACT_TYPES.includes(type)&&(!d.lastContact||date>=d.lastContact))await upd('deals/'+dealId,{lastContact:date})}
async function reMove(d,stage,note){if(!d||d.stage===stage)return;const at=nowIso(),from=d.stage;
 const p={stage,stageSince:at,history:[...(d.history||[]),{stage,at,by:me()}]};if(d.status!=='Active')p.status='Active';
 await upd('deals/'+d.id,p);await reLog(d.id,'Stage change',`${from||'—'} → ${stage}${note?'\n'+note:''}`);
 if(stage==='Under Contract'&&!d.txn?.mutual)setTimeout(()=>{const x=S.deals[d.id];if(x&&!x.txn?.mutual&&$('#sheetWrap').hidden)txnSheet(x)},700);
 if(stage==='Closed'&&!d.closed?.date)setTimeout(()=>{const x=S.deals[d.id];if(x&&!x.closed?.date&&$('#sheetWrap').hidden)closingSheet(x)},700)}
async function contactFrom(fd){const name=(fd.name||'').trim(),phone=(fd.phone||'').trim(),email=(fd.email||'').trim();let cid=fd.contactId;
 if(cid){const c=S.contacts[cid];const p={};if(phone&&!c.phone)p.phone=phone;if(email&&!c.email)p.email=email;if(Object.keys(p).length)await upd('contacts/'+cid,p);return cid}
 return create('contacts',{name,phone,email,notes:''})}
async function createDeal(fd){
 if(!(fd.name||'').trim())return'Enter the client name.';
 if(!(fd.phone||'').trim()&&!(fd.email||'').trim()&&!fd.contactId)return'Enter a phone number or email.';
 const cid=await contactFrom(fd);const at=nowIso(),id=newId();
 const d={kind:fd.kind||'Buyer',contactIds:[cid],contactRoles:{[cid]:'Client'},stage:'New Lead',status:'Active',stageSince:at,leadAt:at,history:[{stage:'New Lead',at,by:me()}],
  source:fd.source||'',referrer:fd.referrer||'',priceMin:num(fd.priceMin),priceMax:num(fd.priceMax),areas:fd.areas||fd.city||'',timeframe:fd.timeframe||'',notes:fd.notes||'',
  ownerId:fd.ownerId||'',nextAction:fd.nextAction||'First conversation',nextDue:fd.nextDue||today(),listingId:''};
 const addr=(fd.address||'').trim();
 if(addr){const seller=/Seller/.test(d.kind);d.listingId=await create('listings',{address:addr,city:(fd.city||'').trim(),status:seller?'Coming soon':'Active',ours:seller,price:num(fd.priceMax),ptype:'Single family',ownerId:d.ownerId,sellerDealId:seller?id:'',contactIds:seller?[cid]:[]})}
 await setDoc('deals/'+id,{...d,createdAt:at,createdBy:me()});S.deals[id]={id,...d};
 await create('acts',{dealId:id,type:'Inquiry',text:`${d.kind} lead${d.source?' · '+d.source:''}${d.referrer?' – referred by '+d.referrer:''}${d.notes?'\n'+d.notes:''}`,date:today(),at,by:me()});
 return{id}}

/* ---------- My Day ---------- */
function vDay(){const t=today(),t7=addDays(t,7);const scope=S.f.escope||(deals().some(d=>d.ownerId===me()&&d.status==='Active')?'mine':'team');
 const mine=d=>d&&(scope==='team'||d.ownerId===me());const act=deals().filter(d=>d.status==='Active'&&d.stage!=='Closed'&&mine(d));
 const shows=Object.values(S.showings||{}).filter(s=>s.status==='Scheduled'&&s.date<=t7&&(scope==='team'||mine(S.deals[s.dealId])||mine(S.deals[S.listings[s.listingId]?.sellerDealId])||S.listings[s.listingId]?.ownerId===me())).sort(byWhen);
 const dls=act.flatMap(deadlines).filter(x=>x.date<=t7).sort((a,b)=>a.date.localeCompare(b.date));
 const rems=act.flatMap(deadlines).filter(x=>x.rem&&x.rem<=t).sort((a,b)=>a.date.localeCompare(b.date));
 const offs=Object.values(S.offers||{}).filter(o=>['Submitted','Countered'].includes(o.status)&&(scope==='team'||mine(S.deals[o.dealId])||mine(S.deals[S.listings[o.listingId]?.sellerDealId])));
 const S7=[
  {k:'new',t:'New leads to contact',h:'No call, text, email or meeting logged yet.',items:act.filter(d=>d.stage==='New Lead'&&!d.lastContact),hot:1},
  {k:'reminders',t:'Reminders',h:'Contract dates whose reminder day has arrived and that are not yet marked met.',dl:rems,hot:1},
  {k:'deadlines',t:'Contract deadlines (next 7 days)',h:'Contingency, earnest money, appraisal and closing dates on deals under contract that are not yet marked met.',dl:dls,hot:1},
  {k:'overdue',t:'Overdue follow-ups',items:deals().filter(d=>mine(d)&&['Active','On hold'].includes(d.status)&&d.stage!=='Closed'&&d.nextDue&&d.nextDue<t&&!(d.stage==='New Lead'&&!d.lastContact)),hot:1},
  {k:'today',t:'Due today',items:act.filter(d=>d.nextDue===t&&!(d.stage==='New Lead'&&!d.lastContact))},
  {k:'offers',t:'Offers awaiting a response',offers:offs},
  {k:'showings',t:'Showings & open houses',h:'Scheduled in the next 7 days, plus past ones still missing feedback.',shows},
  {k:'closings',t:'Closing in the next 30 days',items:act.filter(d=>d.stage==='Under Contract'&&d.txn?.closing&&d.txn.closing<=addDays(t,30)).sort((a,b)=>a.txn.closing.localeCompare(b.txn.closing))}];
 for(const s of S7)if(s.items&&s.k!=='closings')s.items.sort(byDue);
 const n=s=>(s.items||s.dl||s.offers||s.shows).length;
 const body=s=>s.dl?s.dl.map(dlItem).join(''):s.offers?s.offers.map(offerItem).join(''):s.shows?s.shows.map(showItem).join(''):s.items.map(x=>dealItem(x,s.k)).join('');
 return `<div class="head"><div><h1>My Day <span class="tag re">Real Estate</span></h1><p class="sub">${new Date().toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})} · ${scope==='team'?'Whole team':'Assigned to '+esc(nm(me()))}</p></div>
 <div class="seg" role="group" aria-label="Whose work"><button data-act="rescope" data-v="mine" class="${scope==='mine'?'on':''}">Mine</button><button data-act="rescope" data-v="team" class="${scope==='team'?'on':''}">Team</button></div></div>
 <div class="chips">${S7.map(s=>`<a class="chip${n(s)&&s.hot?' hot':''}" href="#${s.k}-sec" data-act="jump" data-v="${s.k}"><b>${n(s)}</b>${esc(s.t.replace(/ \(.*\)/,''))}</a>`).join('')}</div>
 ${S7.map(s=>`<section class="sec" id="${s.k}-sec"><h2>${esc(s.t)} <span class="n">${n(s)}</span></h2>${s.h?`<p class="muted small" style="margin:-4px 0 10px">${esc(s.h)}</p>`:''}<div class="items">${n(s)?body(s):`<div class="empty">Nothing here${scope==='mine'?' for you. Switch to Team to see everyone’s.':'.'}</div>`}</div></section>`).join('')}`}
function dealItem(d,k){const l=dList(d);const cls=d.nextDue&&d.nextDue<today()?'over':d.nextDue===today()?'today':'';
 const extra=k==='closings'?` · <b>closes ${esc(fmtD(d.txn.closing))}</b>`:'';
 return `<article class="item ${k==='new'?'flag':cls}"><div class="main"><a class="t" href="#re-deal-${d.id}">${esc(dTitle(d))}</a>${sampleTag(d)}${dStatus(d)}
 <div class="meta">${esc([l?lTitle(l):d.areas,first(d.ownerId),d.stage].filter(Boolean).join(' · '))} · ${money(dValue(d)||null)}${extra} · last contact ${fmtD(d.lastContact)}</div>
 <div class="nx"><b>Next:</b> ${esc(d.nextAction||'—')} · ${dueTag(d.nextDue)}</div></div>
 <div class="acts"><button class="primary sm" data-act="redone" data-id="${d.id}">Done + next</button><a class="btn sm" href="#re-deal-${d.id}">Open</a></div></article>`}
function dlItem(x){const n=daysBetween(today(),x.date);
 return `<article class="item ${n<0?'over':n===0?'today':''}"><div class="main"><a class="t" href="#re-deal-${x.d.id}">${esc(dTitle(x.d))}</a>${sampleTag(x.d)}
 <div class="meta">${esc(lTitle(dList(x.d)))} · ${esc(first(x.d.ownerId))}</div><div class="nx"><b>${esc(x.l)}</b> · ${dueTag(x.date)}</div></div>
 <div class="acts"><button class="primary sm" data-act="remet" data-id="${x.d.id}" data-k="${x.k}">Mark met</button><button class="sm" data-act="retab" data-id="${x.d.id}" data-v="txn">Transaction</button></div></article>`}
function offerItem(o){const l=S.listings[o.listingId],d=S.deals[o.dealId];
 return `<article class="item ${o.expires&&o.expires<=today()?'over':''}"><div class="main"><a class="t" href="#re-listing-${o.listingId}">${esc(lTitle(l))}</a>${sampleTag(o)} <span class="tag warn">${esc(o.status)}</span>
 <div class="meta">${esc(o.side==='Received'?'Offer received from '+(o.party||'buyer'):'Our buyer: '+(d?dTitle(d):'—'))} · <b>${money(o.price)}</b> · ${esc(o.financing||'')}${o.expires?' · respond by '+esc(fmtD(o.expires)):''}</div></div>
 <div class="acts"><button class="primary sm" data-act="reoffer" data-id="${o.id}">Update</button></div></article>`}
function showItem(s){const l=S.listings[s.listingId],d=S.deals[s.dealId];const past=s.date<today();
 return `<article class="item ${past?'over':s.date===today()?'today':''}"><div class="main"><a class="t" href="#re-listing-${s.listingId}">${esc(lTitle(l))}</a>${sampleTag(s)} <span class="tag">${esc(s.type||'Showing')}</span>
 <div class="meta">${esc(fmtD(s.date))}${s.time?' at '+esc(s.time):''}${d?' · with '+esc(dTitle(d)):''}</div>${past?'<div class="nx"><span class="due over">Date passed – add feedback</span></div>':''}</div>
 <div class="acts"><button class="primary sm" data-act="refeedback" data-id="${s.id}">Feedback</button></div></article>`}

/* ---------- Deals (pipeline) ---------- */
function filtered(){const f=S.f,q=(f.eq||'').toLowerCase(),qd=digits(q);
 return deals().filter(d=>(f.estatus==='All'||d.status===(f.estatus||'Active'))&&(!f.eowner||d.ownerId===f.eowner)&&(!f.ekind||d.kind===f.ekind)&&(!q||[dTitle(d),d.areas,d.notes,lTitle(dList(d)),...dContacts(d).flatMap(c=>[c.name,c.email])].join(' ').toLowerCase().includes(q)||(qd.length>=4&&dContacts(d).some(c=>digits(c.phone).includes(qd)))))}
function vDeals(){const f=S.f,list=filtered(),st=f.estatus||'Active';const counts=Object.fromEntries(['Active','On hold','Lost'].map(s=>[s,deals().filter(d=>d.status===s).length]));
 const filters=`<div class="filters"><input type="search" id="eq" data-f="eq" placeholder="Search name, phone, email, address" value="${esc(f.eq||'')}" aria-label="Search deals">
 <select data-f="eowner" aria-label="Agent">${fopt(teamOpts(['admin','sales']).slice(1),f.eowner,'All agents')}</select><select data-f="ekind" aria-label="Deal type">${fopt(DT,f.ekind,'All deal types')}</select>
 <select data-f="estatus" aria-label="Status">${['Active','On hold','Lost','All'].map(s=>`<option${st===s?' selected':''}>${s}</option>`).join('')}</select></div>`;
 const body=f.eview==='list'||st!=='Active'?dealTable(list):`<div class="board">${RS.map(s=>{const cs=list.filter(d=>d.stage===s).sort(s==='Closed'?(a,b)=>String(b.closed?.date).localeCompare(String(a.closed?.date)):byDue);
  return `<section class="col" data-stage="${esc(s)}"><header><h3>${esc(s)} <span class="muted">${cs.length}</span></h3><p>${money(cs.reduce((a,d)=>a+dValue(d),0))} · Net ${money(cs.reduce((a,d)=>a+gci(d),0))}</p></header>${cs.map(card).join('')||'<p class="muted small" style="padding:6px">Drop here</p>'}</section>`}).join('')}</div>`;
 return `<div class="head"><div><h1>Deals</h1><p class="sub">${list.length} ${esc(st.toLowerCase())} deals · ${money(list.filter(d=>d.stage!=='Closed').reduce((a,d)=>a+dValue(d),0))} open volume · ${money(list.filter(d=>d.stage!=='Closed').reduce((a,d)=>a+gci(d),0))} projected net commission</p></div>
 <div class="row"><div class="seg"><button data-act="reboard" data-v="board" class="${f.eview!=='list'?'on':''}">Board</button><button data-act="reboard" data-v="list" class="${f.eview==='list'?'on':''}">List</button></div><button class="acc" data-act="readd">+ Deal</button></div></div>${filters}${body}
 <div class="statusrow">${['Active','On hold','Lost'].map(s=>`<button class="sm${st===s?' primary':''}" data-act="restatus-f" data-v="${s}">${s} · ${counts[s]}</button>`).join('')}</div>
 <p class="muted small mt">Drag a card to another column (desktop), or open the deal and pick a stage. Projected commission is net: each deal’s commission rate minus any referral fee.</p>`}
function card(d){const l=dList(d);const dl=deadlines(d).sort((a,b)=>a.date.localeCompare(b.date))[0];
 return `<article class="kc" draggable="true" data-id="${d.id}"><a href="#re-deal-${d.id}">${esc(dTitle(d))}</a>${sampleTag(d)}
 <div class="r"><span>${esc(first(d.ownerId))}</span><span class="num">${money(dValue(d)||null)}</span></div>
 <div class="r"><span class="small">${esc(l?l.address:d.areas||'')}</span><span>${dDays(d)}d</span></div>
 ${dl?`<div class="nx"><b>${esc(dl.l)}</b> · ${dueTag(dl.date)}</div>`:d.stage==='Closed'?`<div class="nx">Closed ${esc(fmtD(d.closed?.date))}</div>`:`<div class="nx">${esc(d.nextAction||'No next action')} · ${dueTag(d.nextDue)}</div>`}</article>`}
function dealTable(list){list=[...list].sort(byDue);if(!list.length)return'<div class="empty">No deals match these filters.</div>';
 return `<div class="scroll"><table class="stack"><thead><tr><th>Deal</th><th>Stage / status</th><th>Agent</th><th class="num">Price</th><th class="num">Commission</th><th>Last contact</th><th>Next action</th><th>Due</th></tr></thead><tbody>
 ${list.map(d=>`<tr><td data-l="Deal"><a href="#re-deal-${d.id}">${esc(dTitle(d))}</a>${sampleTag(d)}<div class="muted small">${esc(dList(d)?lTitle(dList(d)):d.areas||'')}${d.source?' · '+esc(d.source):''}</div></td><td data-l="Stage">${esc(d.stage)}${dStatus(d)}${d.lostReason?`<div class="muted small">${esc(d.lostReason)}</div>`:''}</td><td data-l="Agent">${esc(first(d.ownerId))}</td><td data-l="Price" class="num">${money(dValue(d)||null)}</td><td data-l="Commission" class="num">${money(gci(d)||null)}</td><td data-l="Last contact" class="nw">${fmtD(d.lastContact)}</td><td data-l="Next">${esc(d.nextAction||'—')}</td><td data-l="Due">${dueTag(d.nextDue)}</td></tr>`).join('')}</tbody></table></div>`}

/* ---------- Deal page ---------- */
function vDeal(id){const d=S.deals[id];if(!d)return notFound('Deal');
 const seller=/Seller/.test(d.kind)&&d.kind==='Seller';const tabs=[['timeline','Timeline'],['people','People'],['property',seller?'Listing':'Search & property'],['showings','Showings'],['offers','Offers'],['txn','Transaction'],['files','Files']];
 let tab=S.tab[id]||'timeline';if(!tabs.some(t=>t[0]===tab))tab='timeline';
 const cs=dContacts(d),l=dList(d),si=dIdx(d);const con=d.conOppId&&S.opps[d.conOppId];
 const facts=[['Agent',nm(d.ownerId)],['Deal type',d.kind],[d.stage==='Closed'?'Sold price':seller?'List / expected price':'Price range',d.stage==='Closed'||d.txn?.price||seller?money(dValue(d)||null):priceRange(d)],['Commission',commLine(d)],['Source',(d.source||'—')+(d.referrer?' – '+d.referrer:'')],['Timeframe',d.timeframe||'—'],['Days in stage',dDays(d)],['Last contact',fmtD(d.lastContact)],['Lead date',fmtD(d.leadAt||d.createdAt)]];
 if(!seller)facts.splice(5,0,['Pre-approval',d.preapproved?`${d.lender||'Yes'}${d.preAmount?' · '+money(d.preAmount):''}`:'Not yet']);
 const closed=d.status!=='Active'?`<div class="review"><b>${esc(d.status)}</b>${d.statusAt?' on '+fmtD(d.statusAt):''}${d.lostReason?' – '+esc(d.lostReason):''}${d.statusNote?`<div class="small">${esc(d.statusNote)}</div>`:''}${d.status==='On hold'?`<div class="small">Follow-up ${dueTag(d.nextDue)}</div>`:''}</div>`:'';
 const conBox=con?`<div class="xlink">🔨 Construction project: <a href="#opp-${con.id}">${esc(title(con))}</a> · ${esc(con.status==='Active'?con.stage:con.status)}</div>`:
  ((d.stage==='Closed'&&/Buyer|Investor/.test(d.kind))||d.remodel)?`<div class="xlink"><span>${d.stage==='Closed'?'New owners often remodel.':'Client mentioned remodel or build plans.'}</span><button class="sm" data-act="recon" data-id="${id}">Start construction project</button></div>`:'';
 return `<a class="back" href="#re-pipeline">← Deals</a>
 <div class="ohead"><div><h1>${esc(dTitle(d))}${sampleTag(d)}${dStatus(d)}</h1><p class="sub">${esc(cs.map(c=>c.name).join(', '))} · ${l?`<a href="#re-listing-${l.id}">${esc(lTitle(l))}</a>`:esc(d.areas||'No property yet')}</p></div>
 <label class="f" style="margin:0;min-width:210px"><span>Stage</span><select data-restagefor="${id}">${RS.map(s=>`<option${s===d.stage?' selected':''}>${s}</option>`).join('')}</select></label></div>
 <div class="stagebar" style="grid-template-columns:repeat(${RS.length},minmax(0,1fr))" aria-hidden="true">${RS.map((s,i)=>`<div class="${i===si?'cur':i<si?'done':''}"></div>`).join('')}</div><div class="stagelbl" style="grid-template-columns:repeat(${RS.length},minmax(0,1fr))" aria-hidden="true">${RS.map(s=>`<span>${s}</span>`).join('')}</div>
 <div class="facts">${facts.map(([k,v])=>`<div><span>${k}</span><b>${esc(v)}</b></div>`).join('')}</div>
 ${d.notes?`<p style="white-space:pre-wrap">${esc(d.notes)}</p>`:''}${conBox}
 ${d.stage==='Closed'?'':`<div class="nextbox"><span class="lbl">Next</span><span style="flex:1 1 200px">${esc(d.nextAction||'No next action set')} · ${dueTag(d.nextDue)} · ${esc(first(d.ownerId))}</span><button class="primary sm" data-act="redone" data-id="${id}">Done + next</button><button class="sm" data-act="relog" data-id="${id}">Log activity</button></div>`}
 ${closed}
 <div class="row mt8"><button class="sm" data-act="reedit" data-id="${id}">Edit details</button>${d.status==='Active'?(d.stage==='Closed'?'':`<button class="sm" data-act="restat" data-v="On hold" data-id="${id}">Put on hold</button><button class="sm danger" data-act="restat" data-v="Lost" data-id="${id}">Mark lost</button>`):`<button class="sm primary" data-act="restat" data-v="Active" data-id="${id}">Reactivate</button>`}</div>
 <div class="tabs" role="tablist">${tabs.map(([k,lb])=>`<button role="tab" aria-selected="${k===tab}" class="${k===tab?'on':''}" data-act="retab" data-id="${id}" data-v="${k}">${lb}</button>`).join('')}</div>
 ${({timeline:tTime,people:tPeople,property:tProp,showings:tShows,offers:tOffers,txn:tTxn,files:tFiles2})[tab](d)}`}
function tTime(d){const a=dActs(d.id);
 return `<div class="row"><button class="primary sm" data-act="relog" data-id="${d.id}">+ Log call, email, meeting or note</button><button class="sm" data-act="reupload" data-id="${d.id}">+ Document / photo</button></div>
 <h3 class="mt">Activity</h3><ul class="tl">${a.map(x=>`<li><div class="d">${fmtD(x.date||x.at)}<br>${esc(first(x.by)||'')}</div><div><span class="ty">${esc(x.type)}</span><p>${esc(x.text||'')}</p></div></li>`).join('')||'<li><div></div><div class="muted">No activity yet.</div></li>'}</ul>`}
function tPeople(d){const cs=dContacts(d);const others=deals().filter(x=>x.id!==d.id&&(x.contactIds||[]).some(c=>(d.contactIds||[]).includes(c)));const cons=opps().filter(o=>(o.contactIds||[]).some(c=>(d.contactIds||[]).includes(c)));
 return `<div class="grid2"><section><h2>People on this deal</h2><div class="mt8">${cs.map(c=>`<div class="prop"><div class="row"><b>${esc(c.name)}</b><span class="tag">${esc((d.contactRoles||{})[c.id]||'Client')}</span>${sampleTag(c)}</div><div class="small">${esc(c.phone||'')}${c.phone&&c.email?' · ':''}${esc(c.email||'')}</div><div class="row mt8"><button class="sm" data-act="editcontact" data-id="${c.id}">Edit</button><a class="btn sm" href="#re-contact-${c.id}">Profile</a>${d.contactIds[0]!==c.id?`<button class="sm ghost danger" data-act="rermparty" data-id="${d.id}" data-v="${c.id}">Remove</button>`:''}</div></div>`).join('')}
 <button class="sm" data-act="reparty" data-id="${d.id}">+ Add person (co-buyer, lender, escrow, other agent…)</button></div></section>
 <section><h2>Other real estate deals</h2><div class="mt8">${others.map(x=>`<div class="prop"><a href="#re-deal-${x.id}"><b>${esc(dTitle(x))}</b></a>${dStatus(x)}<div class="small muted">${esc(x.stage)} · ${money(dValue(x)||null)}</div></div>`).join('')||'<p class="muted">None.</p>'}</div>
 <h2 class="mt">Construction projects</h2><div class="mt8">${cons.map(o=>`<div class="prop"><a href="#opp-${o.id}"><b>${esc(title(o))}</b></a>${statusTag(o)}<div class="small muted">${esc(o.stage)} · ${money(estValue(o)||null)}</div></div>`).join('')||'<p class="muted">None.</p>'}
 <button class="sm" data-act="recon" data-id="${d.id}">+ Start construction project for this client</button></div></section></div>`}
function listingCard(l){if(!l)return'';const ph=lPhotos(l.id)[0];
 return `<a class="lcard" href="#re-listing-${l.id}"><div class="ph">${ph?`<img src="${blobUrl(ph.assetId)}" alt="" loading="lazy">`:'<span>No photo</span>'}</div><div class="bd"><div class="row"><span class="pr">${money(l.soldPrice||l.price||null)}</span><span class="sp"></span>${lTag(l)}</div>
 <div><b>${esc(l.address)}</b>${sampleTag(l)}</div><div class="small muted">${esc(l.city||'')} · ${esc([l.beds&&l.beds+' bd',l.baths&&l.baths+' ba',l.sqft&&num(l.sqft).toLocaleString()+' sq ft',l.ptype].filter(Boolean).join(' · '))}</div>
 <div class="small muted">${l.ours?'Our listing':'Other brokerage'}${dom(l)!=null?' · '+dom(l)+' days on market':''} · ${lShows(l.id).length} showings · ${lOffers(l.id).length} offers</div></div></a>`}
function tProp(d){const l=dList(d);const seller=d.kind==='Seller';
 const crit=seller?'':`<section class="card"><div class="row"><h2>Search criteria</h2><span class="sp"></span><button class="sm" data-act="reedit" data-id="${d.id}">Edit</button></div>
 <dl class="kv"><dt>Price range</dt><dd>${esc(priceRange(d))}</dd><dt>Areas</dt><dd>${esc(d.areas||'—')}</dd><dt>Bedrooms / baths</dt><dd>${esc([d.beds&&d.beds+'+ bd',d.baths&&d.baths+'+ ba'].filter(Boolean).join(' · ')||'—')}</dd><dt>Must-haves</dt><dd>${esc(d.musts||'—')}</dd><dt>Timeframe</dt><dd>${esc(d.timeframe||'—')}</dd><dt>Pre-approval</dt><dd>${d.preapproved?esc((d.lender||'Yes')+(d.preAmount?' · '+money(d.preAmount):'')):'Not yet'}</dd><dt>Remodel plans</dt><dd>${d.remodel?'Yes – open to a fixer or planning to renovate':'No'}</dd></dl></section>`;
 return `<div class="grid2">${crit}<section><div class="row"><h2>${seller?'Listing':'Subject property'}</h2><span class="sp"></span><button class="sm" data-act="repick" data-id="${d.id}">${l?'Change':'Set'} property</button>${l?`<button class="sm" data-act="relisting" data-id="${l.id}">Edit listing</button>`:''}</div>
 <div class="mt8">${l?`<div class="lgrid one">${listingCard(l)}</div>`:`<div class="empty">${seller?'No listing yet. Add the property to start the listing.':'No property chosen yet. Set one once the client is writing an offer or under contract.'}</div>`}</div></section></div>`}
function showRow(s,ctx){const l=S.listings[s.listingId],d=S.deals[s.dealId];
 return `<div class="prop mt8"><div class="row"><b>${esc(fmtD(s.date))}${s.time?' · '+esc(s.time):''}</b><span class="tag">${esc(s.type||'Showing')}</span><span class="tag ${s.status==='Completed'?'ok':s.status==='Cancelled'?'bad':''}">${esc(s.status)}</span>${s.interest?`<span class="tag ${s.interest==='Hot'?'acc':''}">${esc(s.interest)}</span>`:''}<span class="sp"></span><button class="sm primary" data-act="refeedback" data-id="${s.id}">${s.status==='Scheduled'?'Feedback':'Edit'}</button></div>
 <div class="small muted">${ctx==='listing'?(d?'Buyer: <a href="#re-deal-'+d.id+'">'+esc(dTitle(d))+'</a>':esc(s.party||'No specific buyer')):`<a href="#re-listing-${s.listingId}">${esc(lTitle(l))}</a>${l?' · '+money(l.price):''}`}${s.visitors?' · '+esc(s.visitors)+' visitors':''}</div>${s.feedback?`<p class="small" style="white-space:pre-wrap;margin:6px 0 0">${esc(s.feedback)}</p>`:''}</div>`}
function tShows(d){const ss=showsFor(d);
 return `<div class="row"><button class="primary sm" data-act="reshow" data-id="${d.id}">+ Schedule ${d.kind==='Seller'?'showing or open house':'showing'}</button></div>${ss.map(s=>showRow(s,d.kind==='Seller'?'listing':'deal')).join('')||'<div class="empty mt8">No showings yet.</div>'}`}
function offerRow(o){const l=S.listings[o.listingId],d=S.deals[o.dealId];const c=o.cont||{};
 return `<div class="prop mt8 ${o.status==='Accepted'?'acc':['Rejected','Withdrawn'].includes(o.status)?'old':''}"><div class="row"><b>${money(o.price)}</b><span class="tag ${o.status==='Accepted'?'ok':['Rejected','Withdrawn'].includes(o.status)?'bad':['Submitted','Countered'].includes(o.status)?'warn':''}">${esc(o.status)}</span><span class="tag">${o.side==='Received'?'Received':'Our buyer'}</span>${sampleTag(o)}<span class="sp"></span>
 ${['Submitted','Countered'].includes(o.status)?`<button class="sm acc" data-act="reaccept" data-id="${o.id}">Mutual acceptance</button>`:''}<button class="sm" data-act="reoffer" data-id="${o.id}">Edit</button></div>
 <div class="small muted">${esc(fmtD(o.date))} · <a href="#re-listing-${o.listingId}">${esc(lTitle(l))}</a> · ${o.side==='Received'?esc(o.party||'Buyer'):d?'<a href="#re-deal-'+d.id+'">'+esc(dTitle(d))+'</a>':''}</div>
 <dl class="kv"><dt>Terms</dt><dd>${esc([o.financing,o.downPct?o.downPct+'% down':'',o.em?money(o.em)+' earnest money':'',o.closeDate?'close '+fmtD(o.closeDate):''].filter(Boolean).join(' · ')||'—')}</dd><dt>Contingencies</dt><dd>${esc(Object.entries({insp:'Inspection',fin:'Financing',appr:'Appraisal',sale:'Sale of buyer’s home'}).filter(([k])=>c[k]).map(x=>x[1]).join(', ')||'None (waived)')}</dd>${o.escalation?`<dt>Escalation</dt><dd>${esc(o.escalation)}</dd>`:''}${o.expires?`<dt>Response deadline</dt><dd>${esc(fmtD(o.expires))}</dd>`:''}${o.notes?`<dt>Notes</dt><dd>${esc(o.notes)}</dd>`:''}</dl></div>`}
function tOffers(d){const os=offersFor(d);
 return `<div class="row"><button class="primary sm" data-act="reoffernew" data-id="${d.id}">+ ${d.kind==='Seller'?'Record an offer received':'Write an offer'}</button></div>${os.map(offerRow).join('')||'<div class="empty mt8">No offers yet.</div>'}`}
function tTxn(d){const t=d.txn||{},cl=t.checklist||{},met=t.met||{};const doneN=TXCL.filter(([k])=>cl[k]?.done).length;
 if(dIdx(d)<4&&!t.mutual)return `<div class="empty">The transaction file opens when the deal goes under contract. Accept an offer on the Offers tab, or set the stage to Under Contract.</div><div class="row mt8"><button class="sm" data-act="retxn" data-id="${d.id}">Enter contract details now</button></div>`;
 return `<div class="grid2"><section class="card"><div class="row"><h2>Contract</h2><span class="sp"></span><button class="sm" data-act="retxn" data-id="${d.id}">Edit</button></div>
 <dl class="kv"><dt>Property</dt><dd>${esc(lTitle(dList(d)))}</dd><dt>Contract price</dt><dd><b>${money(t.price)}</b></dd><dt>Earnest money</dt><dd>${money(t.em)}</dd>${t.credit?`<dt>Seller credit to buyer</dt><dd>${money(t.credit)}</dd>`:''}<dt>Escrow / title</dt><dd>${esc(t.escrow||'—')}</dd><dt>Lender</dt><dd>${esc(t.lender||d.lender||'—')}</dd><dt>Other agent</dt><dd>${esc(t.otherAgent||'—')}</dd><dt>Gross commission</dt><dd>${dRate(d)}% · ${money(grossGci(d))}</dd>${refFee(d)?`<dt>${esc(refLabel(d))}</dt><dd>− ${money(refFee(d))}</dd>`:''}<dt>Net commission to you</dt><dd><b>${money(gci(d))}</b></dd></dl></section>
 <section class="card"><h2>Key dates</h2>${t.remind>0?`<p class="small muted" style="margin:-4px 0 8px">Reminders ${t.remind} day${t.remind==1?'':'s'} before each date, on My Day.</p>`:''}${keyDates(t).map(([k,lb,dt])=>dt?`<div class="check"><input type="checkbox" data-act="remetbox" data-id="${d.id}" data-k="${k}"${met[k]||k==='mutual'?' checked':''}${k==='mutual'?' disabled':''} aria-label="${esc(lb)} met"><div class="lb">${esc(lb)}<div class="hint">${esc(fmtD(dt))}${met[k]||k==='mutual'?' · met':' · '+esc(inDays(dt))+(remindOn(t,dt)?' · reminder '+esc(fmtD(remindOn(t,dt))):'')}</div></div></div>`:'').join('')||'<p class="muted">No dates entered.</p>'}</section></div>
 <div class="row mt"><h3>Transaction checklist</h3><span class="tag">${doneN} of ${TXCL.length} done</span><span class="sp"></span>${d.stage==='Closed'?`<span class="tag ok">Closed ${esc(fmtD(d.closed?.date))} · ${money(d.closed?.price)}</span>`:`<button class="acc sm" data-act="reclose" data-id="${d.id}">Record closing</button>`}</div>
 ${TXCL.map(([k,lb])=>{const c=cl[k]||{};return `<div class="check"><input type="checkbox" data-act="recheck" data-id="${d.id}" data-k="${k}"${c.done?' checked':''} aria-label="${esc(lb)}"><div class="lb">${esc(lb)}<div class="hint">${c.done?'Done by '+esc(nm(c.by))+' '+fmtD(c.at):'Open'}</div></div></div>`}).join('')}`}
function tFiles2(d){const fs=dFiles(d.id);
 return `<div class="row"><button class="primary sm" data-act="reupload" data-id="${d.id}">+ Upload or link a document</button></div>${photoGrid(fs.filter(f=>f.assetId&&/^image/.test(f.ct||'')))}<div class="mt">${fs.map(fileRow).join('')||'<div class="empty">No documents yet.</div>'}</div>`}

/* ---------- Listings ---------- */
function vListings(){const f=S.f,q=(f.lq||'').toLowerCase(),st=f.lstat||'Current',who=f.lwho||'all';
 const ls=listings().filter(l=>(st==='All'||(st==='Current'?!['Sold','Off market','Expired'].includes(l.status):l.status===st))&&(who==='all'||(who==='ours')===!!l.ours)&&(!q||[l.address,l.city,l.mls,l.notes].join(' ').toLowerCase().includes(q))).sort((a,b)=>LST.indexOf(a.status)-LST.indexOf(b.status)||String(b.listDate).localeCompare(String(a.listDate)));
 const ours=listings().filter(l=>l.ours&&['Active','Coming soon','Pending'].includes(l.status));
 return `<div class="head"><div><h1>Listings</h1><p class="sub">${ours.length} current listings of ours · ${money(ours.reduce((a,l)=>a+(num(l.price)||0),0))} list volume</p></div>
 <div class="row"><div class="seg"><button data-act="relwho" data-v="all" class="${who==='all'?'on':''}">All</button><button data-act="relwho" data-v="ours" class="${who==='ours'?'on':''}">Ours</button><button data-act="relwho" data-v="other" class="${who==='other'?'on':''}">Other brokerages</button></div><button class="acc" data-act="relisting">+ Listing</button></div></div>
 <div class="filters"><input type="search" id="lq" data-f="lq" placeholder="Search address, city, MLS #" value="${esc(f.lq||'')}" aria-label="Search listings"><select data-f="lstat" aria-label="Status">${['Current',...LST,'All'].map(s=>`<option${st===s?' selected':''}>${s}</option>`).join('')}</select></div>
 ${ls.length?`<div class="lgrid">${ls.map(listingCard).join('')}</div>`:'<div class="empty">No listings match. Add your own listings and properties your buyers are considering.</div>'}`}
function vListing(id){const l=S.listings[id];if(!l)return notFound('Listing');const ph=lPhotos(id);
 const ds=deals().filter(d=>d.listingId===id);const sd=S.deals[l.sellerDealId];
 return `<a class="back" href="#re-listings">← Listings</a><div class="ohead"><div><h1>${esc(l.address)}${sampleTag(l)}</h1><p class="sub">${esc(l.city||'')} · ${l.ours?'Our listing':'Listed by another brokerage'}${l.mls?' · MLS #'+esc(l.mls):''}</p></div>
 <label class="f" style="margin:0;min-width:180px"><span>Status</span><select data-relstat="${id}">${LST.map(s=>`<option${s===l.status?' selected':''}>${s}</option>`).join('')}</select></label></div>
 <div class="facts">${[['List price',money(l.price||null)],...(l.status==='Sold'?[['Sold price',money(l.soldPrice||null)],['Sold date',fmtD(l.soldDate)]]:[]),['Type',l.ptype||'—'],['Beds / baths',[l.beds,l.baths].filter(Boolean).join(' / ')||'—'],['Living area',l.sqft?num(l.sqft).toLocaleString()+' sq ft':'—'],['Lot',l.lot||'—'],['Year built',l.year||'—'],['Listed',fmtD(l.listDate)],['Days on market',dom(l)??'—'],['Agent',nm(l.ownerId)],...(sd?[['Seller',dContacts(sd).map(c=>c.name).join(', ')]]:[])].map(([k,v])=>`<div><span>${k}</span><b>${esc(v)}</b></div>`).join('')}</div>
 ${l.notes?`<p style="white-space:pre-wrap">${esc(l.notes)}</p>`:''}
 <div class="row"><button class="sm" data-act="relisting" data-id="${id}">Edit listing</button>${httpsOnly(l.link)?`<a class="btn sm" href="${esc(l.link)}" target="_blank" rel="noopener">Open listing page</a>`:''}${sd?`<a class="btn sm" href="#re-deal-${sd.id}">Seller deal</a>`:''}</div>
 <h2 class="mt">Photos</h2>${S.assets?`<div class="upl mt8"><label class="btn primary" for="lph">Add photos</label><input id="lph" type="file" accept="image/*" multiple data-listing="${id}"><div class="small muted mt8" id="lphSt">Large photos are resized before saving.</div></div>`:''}${photoGrid(ph)||'<p class="muted">No photos yet.</p>'}
 <div class="grid2 mt"><section><div class="row"><h2>Showings</h2><span class="sp"></span><button class="sm primary" data-act="reshowl" data-id="${id}">+ Showing / open house</button></div>${lShows(id).map(s=>showRow(s,'listing')).join('')||'<div class="empty mt8">No showings yet.</div>'}</section>
 <section><div class="row"><h2>Offers</h2><span class="sp"></span><button class="sm primary" data-act="reofferl" data-id="${id}">+ Offer</button></div>${lOffers(id).map(offerRow).join('')||'<div class="empty mt8">No offers yet.</div>'}</section></div>
 <h2 class="mt">Deals linked to this property</h2><div class="mt8">${ds.map(d=>`<div class="prop"><a href="#re-deal-${d.id}"><b>${esc(dTitle(d))}</b></a>${dStatus(d)}<div class="small muted">${esc(d.stage)} · ${esc(first(d.ownerId))}</div></div>`).join('')||'<p class="muted">None.</p>'}</div>`}

/* ---------- Contacts ---------- */
function vContacts(){const q=(S.f.ecq||'').toLowerCase(),qd=digits(q),all=S.f.ecall==='all';
 const reIds=new Set(deals().flatMap(d=>d.contactIds||[]));
 const cs=Object.values(S.contacts).filter(c=>(all||reIds.has(c.id))&&(!q||[c.name,c.email].join(' ').toLowerCase().includes(q)||(qd.length>=4&&digits(c.phone).includes(qd)))).sort((a,b)=>lastName(a.name).localeCompare(lastName(b.name)));
 return `<div class="head"><div><h1>Contacts</h1><p class="sub">${reIds.size} people on real estate deals · ${Object.keys(S.contacts).length} contacts shared with Construction</p></div>
 <div class="row"><div class="seg"><button data-act="recall" data-v="re" class="${all?'':'on'}">Real estate</button><button data-act="recall" data-v="all" class="${all?'on':''}">Everyone</button></div><button class="acc" data-act="readd">+ Deal</button></div></div>
 <div class="filters"><input type="search" id="ecq" data-f="ecq" placeholder="Search name, phone or email" value="${esc(S.f.ecq||'')}" aria-label="Search contacts"></div>
 ${cs.length?`<div class="scroll"><table class="stack"><thead><tr><th>Contact</th><th>Phone</th><th>Email</th><th>Real estate</th><th>Construction</th></tr></thead><tbody>${cs.slice(0,250).map(c=>{const ds=deals().filter(d=>(d.contactIds||[]).includes(c.id));const os=opps().filter(o=>(o.contactIds||[]).includes(c.id));
 return `<tr><td data-l="Contact"><a href="#re-contact-${c.id}">${esc(c.name)}</a>${sampleTag(c)}</td><td data-l="Phone" class="nw">${esc(c.phone||'—')}</td><td data-l="Email">${esc(c.email||'—')}</td><td data-l="Real estate">${ds.map(d=>`<a href="#re-deal-${d.id}">${esc(d.kind)}</a> <span class="muted small">${esc(d.status==='Active'?d.stage:d.status)}</span>`).join('<br>')||'—'}</td><td data-l="Construction">${os.map(o=>`<a href="#opp-${o.id}">${esc(o.type)}</a>`).join('<br>')||'—'}</td></tr>`}).join('')}</tbody></table></div>`:'<div class="empty">No contacts match.</div>'}`}
function vContact(id){const c=S.contacts[id];if(!c)return notFound('Contact');const ds=deals().filter(d=>(d.contactIds||[]).includes(id));const os=opps().filter(o=>(o.contactIds||[]).includes(id));
 return `<a class="back" href="#re-contacts">← Contacts</a><div class="head"><div><h1>${esc(c.name)}${sampleTag(c)}</h1><p class="sub">${esc([c.phone,c.email].filter(Boolean).join(' · ')||'No contact method yet')}</p></div>
 <div class="row"><button data-act="editcontact" data-id="${id}">Edit contact</button><button class="acc" data-act="readd" data-id="${id}">+ New deal</button></div></div>${c.notes?`<p>${esc(c.notes)}</p>`:''}
 <div class="grid2"><section><h2>Real estate deals</h2><div class="mt8">${ds.map(d=>`<div class="prop"><a href="#re-deal-${d.id}"><b>${esc(d.kind)}</b></a>${dStatus(d)} <span class="tag">${esc((d.contactRoles||{})[id]||'Client')}</span><div class="small muted">${esc(dList(d)?lTitle(dList(d)):d.areas||'')} · ${esc(d.stage)} · ${money(dValue(d)||null)}</div></div>`).join('')||'<div class="empty">None.</div>'}</div></section>
 <section><h2>Construction projects</h2><div class="mt8">${os.map(o=>`<div class="prop"><a href="#opp-${o.id}"><b>${esc(o.type)}</b></a>${statusTag(o)}<div class="small muted">${esc(o.stage)} · ${money(estValue(o)||null)}</div></div>`).join('')||'<div class="empty">None.</div>'}
 ${isSales()?`<button class="sm" data-act="newopp" data-id="${id}">+ Construction opportunity</button>`:''}</div></section></div>`}

/* ---------- Reports ---------- */
function vReports(){const f=S.f,from=f.rfrom||'',to=f.rto||'';const inR=v=>{v=dOf(v);return v&&(!from||v>=from)&&(!to||v<=to)};
 const base=deals().filter(d=>(!f.eowner||d.ownerId===f.eowner)&&(!f.ekind||d.kind===f.ekind));
 const coh=base.filter(d=>inR(d.leadAt||d.createdAt));const closed=base.filter(d=>d.closed?.date&&inR(d.closed.date));
 const uc=base.filter(d=>d.status==='Active'&&d.stage==='Under Contract');const act=base.filter(d=>d.status==='Active'&&d.stage!=='Closed');
 const reached=(d,s)=>dIdx(d)>=RS.indexOf(s)||(d.history||[]).some(h=>RS.indexOf(h.stage)>=RS.indexOf(s));
 const ours=listings().filter(l=>l.ours&&['Active','Pending'].includes(l.status));const doms=ours.map(dom).filter(x=>x!=null);
 const sold=listings().filter(l=>l.ours&&l.status==='Sold'&&inR(l.soldDate));const ratio=sold.filter(l=>num(l.soldPrice)&&num(l.price));
 const shows=Object.values(S.showings||{}).filter(s=>s.status==='Completed'&&inR(s.date));
 const conRef=base.filter(d=>d.conOppId&&S.opps[d.conOppId]);const pct=(a,b)=>b?Math.round(a/b*100)+'%':'–';
 const small=n=>n<5?' <span class="tag warn" title="Fewer than 5 records">small n</span>':'';
 const kpi=(l,v,s)=>`<div class="kpi"><span>${l}</span><b>${v}</b><small>${s}</small></div>`;
 const srcList=[...new Set(coh.map(d=>d.source||'Unknown'))].sort();
 const rows=srcList.map(s=>{const g=coh.filter(d=>(d.source||'Unknown')===s);const u=g.filter(d=>reached(d,'Under Contract')),c=g.filter(d=>d.closed?.date);return{s,n:g.length,u:u.length,c:c.length,v:c.reduce((a,d)=>a+gci(d),0)}}).sort((a,b)=>b.n-a.n);
 const tot={n:coh.length,u:coh.filter(d=>reached(d,'Under Contract')).length,c:coh.filter(d=>d.closed?.date).length,v:coh.filter(d=>d.closed?.date).reduce((a,d)=>a+gci(d),0)};
 const lost=coh.filter(d=>d.status==='Lost');const reasons={};lost.forEach(d=>reasons[d.lostReason||'No reason recorded']=(reasons[d.lostReason||'No reason recorded']||0)+1);const rmax=Math.max(1,...Object.values(reasons));
 return `<div class="head"><div><h1>Real estate reports</h1><p class="sub">Lead counts use the lead date; closed volume and commission use the closing date.</p></div></div>
 <div class="filters"><label class="small">From <input type="date" data-f="rfrom" value="${esc(from)}"></label><label class="small">To <input type="date" data-f="rto" value="${esc(to)}"></label>
 <select data-f="eowner" aria-label="Agent">${fopt(teamOpts(['admin','sales']).slice(1),f.eowner,'All agents')}</select><select data-f="ekind" aria-label="Deal type">${fopt(DT,f.ekind,'All deal types')}</select></div>
 <div class="kpis">${kpi('New leads',coh.length,'in date range')}${kpi('Active deals',act.length,money(act.reduce((a,d)=>a+dValue(d),0))+' volume')}${kpi('Under contract',uc.length,money(uc.reduce((a,d)=>a+dValue(d),0))+' · '+money(uc.reduce((a,d)=>a+gci(d),0))+' pending net commission')}
 ${kpi('Closed volume',money(closed.reduce((a,d)=>a+dValue(d),0)),`${closed.length} closing${closed.length===1?'':'s'} in range`)}${kpi('Net commission earned',money(closed.reduce((a,d)=>a+gci(d),0)),'closed in range')}
 ${kpi('Our active listings',ours.length,doms.length?`avg ${Math.round(doms.reduce((a,b)=>a+b,0)/doms.length)} days on market`:'—')}${kpi('Sale-to-list ratio',ratio.length?Math.round(ratio.reduce((a,l)=>a+num(l.soldPrice)/num(l.price),0)/ratio.length*1000)/10+'%':'–',`${ratio.length} of our listings sold in range`)}
 ${kpi('Showings completed',shows.length,'in date range')}${kpi('Construction referrals',conRef.length,money(conRef.reduce((a,d)=>a+estValue(S.opps[d.conOppId]),0))+' est. construction value')}</div>
 <h2>Lead sources</h2><div class="scroll mt8"><table class="stack"><thead><tr><th>Source</th><th class="num">Leads</th><th class="num">Reached contract</th><th class="num">Closed</th><th class="num">Commission</th></tr></thead><tbody>
 ${rows.map(r=>`<tr><td data-l="Source">${esc(r.s)}${small(r.n)}</td><td data-l="Leads" class="num">${r.n}</td><td data-l="Contract" class="num">${r.u} of ${r.n} · ${pct(r.u,r.n)}</td><td data-l="Closed" class="num">${r.c} of ${r.n} · ${pct(r.c,r.n)}</td><td data-l="Commission" class="num">${money(r.v)}</td></tr>`).join('')}
 <tr class="total"><td>All sources</td><td class="num">${tot.n}</td><td class="num">${tot.u} of ${tot.n} · ${pct(tot.u,tot.n)}</td><td class="num">${tot.c} of ${tot.n} · ${pct(tot.c,tot.n)}</td><td class="num">${money(tot.v)}</td></tr></tbody></table></div>
 <div class="grid2 mt"><section class="card"><h2>Active deals by stage</h2>${RS.slice(0,5).map(s=>{const g=act.filter(d=>d.stage===s);const mx=Math.max(1,...RS.map(x=>act.filter(d=>d.stage===x).length));return `<div class="bar"><span>${s}</span><span class="tr"><i style="width:${g.length/mx*100}%"></i></span><span class="num">${g.length} · ${money(g.reduce((a,d)=>a+dValue(d),0)).replace('$0','–')}</span></div>`}).join('')}</section>
 <section class="card"><h2>Why deals were lost</h2><p class="muted small">${lost.length} lost in range${small(lost.length)}</p>${Object.entries(reasons).sort((a,b)=>b[1]-a[1]).map(([r,n])=>`<div class="bar"><span>${esc(r)}</span><span class="tr"><i style="width:${n/rmax*100}%"></i></span><span class="num">${n} · ${pct(n,lost.length)}</span></div>`).join('')||'<p class="muted">No lost deals in this range.</p>'}</section></div>
 <h2 class="mt">Closings in range</h2>${closed.length?`<div class="scroll mt8"><table class="stack"><thead><tr><th>Deal</th><th>Property</th><th>Closed</th><th>Agent</th><th class="num">Price</th><th class="num">Net commission</th></tr></thead><tbody>${closed.map(d=>`<tr><td data-l="Deal"><a href="#re-deal-${d.id}">${esc(dTitle(d))}</a>${sampleTag(d)}</td><td data-l="Property">${esc(lTitle(dList(d)))}</td><td data-l="Closed">${fmtD(d.closed.date)}</td><td data-l="Agent">${esc(first(d.ownerId))}</td><td data-l="Price" class="num">${money(dValue(d))}</td><td data-l="Commission" class="num">${money(gci(d))}</td></tr>`).join('')}<tr class="total"><td>Total</td><td></td><td></td><td></td><td class="num">${money(closed.reduce((a,d)=>a+dValue(d),0))}</td><td class="num">${money(closed.reduce((a,d)=>a+gci(d),0))}</td></tr></tbody></table></div>`:'<div class="empty mt8">No closings in this range.</div>'}`}

/* ---------- sheets ---------- */
function dealSheet(lcid){const lc=lcid&&S.contacts[lcid];
 sheet('New real estate deal',`<input type="hidden" name="contactId" value="${lc?esc(lc.id):''}"><div id="linkBox">${lc?`<div class="linked"><b>Existing contact:</b> ${esc(lc.name)} · ${esc(lc.phone||lc.email||'')}</div>`:''}</div>
 <div id="nameFields"${lc?' hidden':''}>${fld('Client name *','name',lc?.name||'','text','autocomplete="off" data-dup')}<div class="fr">${fld('Phone','phone','','tel','inputmode="tel" autocomplete="off" data-dup')}${fld('Email','email','','email','inputmode="email" autocomplete="off" data-dup')}</div><div class="dups" id="dups"></div></div><div id="propPick" hidden></div>
 <div class="fr">${sel('Deal type','kind',DT,'Buyer')}${sel('Lead source','source',[['','Choose…'],...srcs()],'')}</div>${fld('Referred by','referrer')}
 <div class="fr">${fld('Price from ($)','priceMin','','text','inputmode="numeric"')}${fld('Price to / expected sale price ($)','priceMax','','text','inputmode="numeric"')}</div>
 <div class="fr">${fld('Areas','areas','','text','placeholder="e.g. Sammamish, Issaquah"')}${fld('Timeframe','timeframe','','text','placeholder="e.g. Spring 2027"')}</div>
 <details class="more"><summary>Selling a property? Add its address (it becomes a listing)</summary><div class="fr">${fld('Property address','address')}${fld('City','city')}</div></details>
 ${txa('Notes / what they want','notes','',2,'Dictation works here.')}
 <div class="fr mt8">${sel('Agent','ownerId',teamOpts(['admin','sales']),isSales()?me():'')}${fld('Follow-up date','nextDue',addDays(today(),1),'date')}</div>${fld('Next action','nextAction','First conversation')}`,
 async fd=>{if(fd.contactId&&!fd.name)fd.name=S.contacts[fd.contactId]?.name;const r=await createDeal(fd);if(typeof r==='string')return r;setTimeout(()=>{location.hash='re-deal-'+r.id},30)},'Save deal');
 if(!lc)setTimeout(()=>$('#sf [name=name]')?.focus(),40)}
function editSheet(d){const seller=d.kind==='Seller';
 sheet('Edit deal',`<div class="fr">${sel('Deal type','kind',DT,d.kind)}${sel('Agent','ownerId',teamOpts(['admin','sales']),d.ownerId)}</div>
 <div class="fr">${fld('Price from ($)','priceMin',d.priceMin??'','text','inputmode="numeric"')}${fld(seller?'Expected sale price ($)':'Price to ($)','priceMax',d.priceMax??'','text','inputmode="numeric"')}</div>
 <div class="fr">${fld('Areas','areas',d.areas)}${fld('Timeframe','timeframe',d.timeframe)}</div>
 <div class="fr">${fld('Min. bedrooms','beds',d.beds??'','text','inputmode="numeric"')}${fld('Min. baths','baths',d.baths??'','text','inputmode="decimal"')}</div>
 ${txa('Must-haves','musts',d.musts,2)}
 ${cbx('Pre-approved for a loan (or paying cash)','preapproved',!!d.preapproved)}<div class="fr">${fld('Lender','lender',d.lender)}${fld('Pre-approval amount ($)','preAmount',d.preAmount??'','text','inputmode="numeric"')}</div>
 ${cbx('Plans to remodel or build (construction opportunity)','remodel',!!d.remodel)}
 <div class="fr">${sel('Lead source','source',[['','—'],...srcs()],d.source)}${fld('Referred by','referrer',d.referrer)}</div>
 <div class="fr">${fld('Commission rate (%)','commissionPct',d.commissionPct??dRate(d),'text','inputmode="decimal"')}${fld('Expected price override ($)','value',d.value??'','text','inputmode="numeric"')}</div>${refFields(d)}
 ${txa('Notes','notes',d.notes,3)}<div class="fr">${fld('Next action','nextAction',d.nextAction)}${fld('Follow-up date','nextDue',d.nextDue,'date')}</div>`,
 async fd=>{await upd('deals/'+d.id,{kind:fd.kind,ownerId:fd.ownerId,priceMin:num(fd.priceMin),priceMax:num(fd.priceMax),areas:fd.areas,timeframe:fd.timeframe,beds:num(fd.beds),baths:num(fd.baths),musts:fd.musts,preapproved:!!fd.preapproved,lender:fd.lender,preAmount:num(fd.preAmount),remodel:!!fd.remodel,source:fd.source,referrer:fd.referrer,commissionPct:num(fd.commissionPct),...refSave(fd),value:num(fd.value),notes:fd.notes,nextAction:fd.nextAction,nextDue:fd.nextDue})})}
function doneSheet(d){const hold=d.status==='On hold';
 sheet('Complete task & schedule next',`<p class="muted" style="margin-top:0"><b>${esc(dTitle(d))}</b> · current: ${esc(d.nextAction||'no next action')} (${esc(dueInfo(d.nextDue).txt)})</p>
 <div class="fr">${sel('What happened','type',['Call','Text message','Email summary','Meeting','Note'],'Call')}${fld('Date','date',today(),'date')}</div>${txa('Notes','text','',3,'Dictation works here.')}
 ${cbx(`Mark “${esc(d.nextAction||'current task')}” complete`,'complete',true)}${hold?cbx('Reactivate this deal','reactivate',true):''}
 <div class="fr">${fld('Next action *','nextAction','')}${fld('Due *','nextDue',addDays(today(),3),'date')}</div>
 <div class="fr">${sel('Agent','ownerId',teamOpts(['admin','sales']),d.ownerId)}${sel('Move to stage','stage',[['','Keep: '+d.stage],...RS.filter(s=>s!==d.stage&&s!=='Closed')],'')}</div>`,
 async fd=>{if(!fd.nextAction.trim()||!fd.nextDue)return'Set the next action and its due date.';
  await reLog(d.id,fd.type,[fd.complete&&d.nextAction?'Completed: '+d.nextAction:'',fd.text].filter(Boolean).join('\n')||'(no notes)',{date:fd.date});
  const p={nextAction:fd.nextAction.trim(),nextDue:fd.nextDue,ownerId:fd.ownerId};if(hold&&fd.reactivate){p.status='Active';p.statusAt=nowIso()}
  await upd('deals/'+d.id,p);if(fd.stage)await reMove(S.deals[d.id],fd.stage);toast('Saved. Next: '+fd.nextAction)},'Save')}
function logSheet(d){sheet('Log activity',`<div class="fr">${sel('Type','type',[...ACT_TYPES.filter(t=>t!=='Client commitment')],'Call')}${fld('Date','date',today(),'date')}</div>${txa('Summary','text','',4,'Dictation works here.')}`,
 async fd=>{if(!fd.text.trim())return'Add a summary.';await reLog(d.id,fd.type,fd.text.trim(),{date:fd.date});toast('Logged.')})}
function statusSheet(d,st){const body={'On hold':`${fld('Follow-up date *','nextDue',addDays(today(),60),'date')}${fld('Next action','nextAction','Check back in')}${txa('Why on hold','note','',2)}`,
 Lost:`${sel('Reason *','reason',[['','Choose…'],...LOSTR],'')}${txa('Details','note','',2)}`,
 Active:`${sel('Return to stage','stage',RS.filter(s=>s!=='Closed'),d.stage==='Closed'?'Consultation':d.stage)}<div class="fr">${fld('Next action *','nextAction','Follow up')}${fld('Due *','nextDue',today(),'date')}</div>`}[st];
 sheet({'On hold':'Put deal on hold',Lost:'Mark deal lost',Active:'Reactivate deal'}[st],`<p class="muted" style="margin-top:0">${esc(dTitle(d))}</p>${body}`,async fd=>{
  if(st==='On hold'&&!fd.nextDue)return'A follow-up date is required.';if(st==='Lost'&&!fd.reason)return'Record the reason.';if(st==='Active'&&(!fd.nextAction||!fd.nextDue))return'Set the next action and date.';
  const p={status:st,statusAt:nowIso(),statusNote:fd.note||''};if(st==='On hold'){p.nextDue=fd.nextDue;p.nextAction=fd.nextAction||'Check back in'}
  if(st==='Lost'){p.lostReason=fd.reason;p.nextAction='';p.nextDue=''}if(st==='Active'){p.nextAction=fd.nextAction;p.nextDue=fd.nextDue;p.lostReason=''}
  await upd('deals/'+d.id,p);await reLog(d.id,'Status change',`${d.status} → ${st}${fd.reason?' – '+fd.reason:''}${fd.note?'\n'+fd.note:''}`);if(st==='Active'&&fd.stage!==d.stage)await reMove(S.deals[d.id],fd.stage)},'Save')}
function partySheet(d){
 sheet('Add person to deal',`<input type="hidden" name="contactId" value=""><div id="linkBox"></div><div id="nameFields">${fld('Name *','name','','text','data-dup autocomplete="off"')}<div class="fr">${fld('Phone','phone','','tel','data-dup inputmode="tel"')}${fld('Email','email','','email','data-dup inputmode="email"')}</div><div class="dups" id="dups"></div></div><div id="propPick" hidden></div>
 ${sel('Role on this deal','role',PROLES.slice(1),'Co-buyer / co-seller')}`,async fd=>{let cid=fd.contactId;if(!cid){if(!fd.name.trim())return'Enter a name.';cid=await create('contacts',{name:fd.name.trim(),phone:fd.phone,email:fd.email,notes:''})}
  if((d.contactIds||[]).includes(cid))return'Already on this deal.';await upd('deals/'+d.id,{contactIds:[...(d.contactIds||[]),cid],contactRoles:{...(d.contactRoles||{}),[cid]:fd.role}});await reLog(d.id,'Note',`Added ${S.contacts[cid]?.name||fd.name} as ${fd.role}`)},'Add')}
function listingSheet(l,dealId){const d=dealId&&S.deals[dealId];const ours=l?!!l.ours:(d?d.kind==='Seller':true);
 sheet(l?'Edit listing':'Add listing / property',`${fld('Street address *','address',l?.address)}<div class="fr">${fld('City *','city',l?.city||(d?.areas||'').split(',')[0]||'')}${fld('MLS #','mls',l?.mls)}</div>
 ${cbx('Our listing (we represent the seller)','ours',ours)}
 <div class="fr">${fld('List price ($)','price',l?.price??d?.priceMax??'','text','inputmode="numeric"')}${sel('Status','status',LST,l?.status||(ours?'Coming soon':'Active'))}</div>
 <div class="fr">${sel('Property type','ptype',PT,l?.ptype||'Single family')}${fld('List date','listDate',l?.listDate||'','date')}</div>
 <div class="fr">${fld('Beds','beds',l?.beds??'','text','inputmode="numeric"')}${fld('Baths','baths',l?.baths??'','text','inputmode="decimal"')}${fld('Living area (sq ft)','sqft',l?.sqft??'','text','inputmode="numeric"')}</div>
 <div class="fr">${fld('Lot size','lot',l?.lot,'text','placeholder="e.g. 0.25 ac"')}${fld('Year built','year',l?.year??'','text','inputmode="numeric"')}</div>
 ${fld('Listing page link (https://…)','link',l?.link||'','url')}${sel('Listing agent','ownerId',teamOpts(['admin','sales'],'—'),l?.ownerId||d?.ownerId||me())}
 ${txa('Notes (showing instructions, HOA, condition, remodel potential…)','notes',l?.notes,3)}`,
 async fd=>{if(!fd.address.trim()||!fd.city.trim())return'Address and city are required.';if(fd.link&&!httpsOnly(fd.link))return'Links must start with https://';
  const p={address:fd.address.trim(),city:fd.city.trim(),mls:fd.mls,ours:!!fd.ours,price:num(fd.price),status:fd.status,ptype:fd.ptype,listDate:fd.listDate||(fd.status==='Active'&&!l?.listDate?today():l?.listDate||''),beds:num(fd.beds),baths:num(fd.baths),sqft:num(fd.sqft),lot:fd.lot,year:num(fd.year),link:fd.link,ownerId:fd.ownerId,notes:fd.notes};
  if(l){await upd('listings/'+l.id,p);if(l.status!==fd.status&&l.sellerDealId)await reLog(l.sellerDealId,'Note',`Listing status: ${l.status} → ${fd.status}`);return}
  if(d&&d.kind==='Seller'){p.sellerDealId=d.id;p.contactIds=d.contactIds||[]}
  const id=await create('listings',p);if(d){await upd('deals/'+d.id,{listingId:id});await reLog(d.id,'Note','Property set: '+p.address)}else setTimeout(()=>{location.hash='re-listing-'+id},30)},l?'Save':'Add')}
function pickSheet(d){const opts=listOpts('');opts.shift();
 if(!opts.length)return listingSheet(null,d.id);
 sheet('Property for this deal',sel('Choose property','lid',[...opts,['new','+ Add a new property…']],d.listingId||opts[0][0]),async fd=>{
  if(fd.lid==='new'){setTimeout(()=>listingSheet(null,d.id),30);return}
  await upd('deals/'+d.id,{listingId:fd.lid});if(d.kind==='Seller'&&!S.listings[fd.lid].sellerDealId)await upd('listings/'+fd.lid,{sellerDealId:d.id,ours:true});await reLog(d.id,'Note','Property set: '+lTitle(S.listings[fd.lid]))})}
function showingSheet(ctx){const d=ctx.dealId&&S.deals[ctx.dealId];const lid=ctx.listingId||(d?.listingId)||'';const seller=d&&d.kind==='Seller';
 sheet('Schedule showing',`${sel('Property *','listingId',listOpts('Choose…').concat([['new','+ Add a property first…']]),lid)}
 ${seller||ctx.listingId?sel('Buyer (our client)','dealId',buyerOpts('Another agent’s buyer / open house'),''):`<input type="hidden" name="dealId" value="${esc(ctx.dealId||'')}">`}
 <div class="fr">${sel('Type','type',['Private showing','Open house','Broker preview','Second showing'],seller?'Open house':'Private showing')}${fld('Date *','date',addDays(today(),1),'date')}${fld('Time','time','13:00','time')}</div>
 ${fld('Buyer / agent (if not our client)','party')}${txa('Notes','notes','',2)}`,async fd=>{
  if(fd.listingId==='new'){setTimeout(()=>listingSheet(null,d&&!seller?d.id:''),30);return}
  if(!fd.listingId)return'Choose the property.';if(!fd.date)return'Pick a date.';
  await create('showings',{listingId:fd.listingId,dealId:fd.dealId||'',type:fd.type,date:fd.date,time:fd.time,party:fd.party,notes:fd.notes,status:'Scheduled'});
  const l=S.listings[fd.listingId];const txt=`${fd.type} scheduled: ${lTitle(l)} · ${fmtD(fd.date)} ${fd.time||''}`.trim();
  for(const id of new Set([fd.dealId,l?.sellerDealId].filter(Boolean))){await reLog(id,'Note',txt);const x=S.deals[id];if(x&&dIdx(x)<2)await reMove(x,'Searching / Listed')}
  if(fd.dealId)await upd('deals/'+fd.dealId,{nextAction:'Showing: '+(l?.address||''),nextDue:fd.date})},'Schedule')}
function feedbackSheet(s){const l=S.listings[s.listingId];
 sheet('Showing feedback',`<p class="muted" style="margin-top:0"><b>${esc(lTitle(l))}</b> · ${esc(s.type||'Showing')} ${esc(fmtD(s.date))}</p>
 <div class="fr">${sel('Status','status',['Scheduled','Completed','Cancelled'],s.status==='Scheduled'?'Completed':s.status)}${sel('Buyer interest','interest',['','Hot','Warm','Cold','Not interested'],s.interest||'')}${fld('Visitors (open house)','visitors',s.visitors??'','text','inputmode="numeric"')}</div>
 <div class="fr">${fld('Date','date',s.date,'date')}${fld('Time','time',s.time,'time')}</div>
 ${txa('Feedback (price, condition, layout, likes / dislikes)','feedback',s.feedback,4,'Dictation works here.')}`,async fd=>{
  await upd('showings/'+s.id,{status:fd.status,interest:fd.interest,visitors:num(fd.visitors),date:fd.date,time:fd.time,feedback:fd.feedback,updatedAt:nowIso()});
  if(fd.status==='Completed'&&s.status!=='Completed'){const txt=`${s.type||'Showing'} at ${lTitle(l)}${fd.interest?' – '+fd.interest:''}${fd.feedback?'\n'+fd.feedback:''}`;
   if(s.dealId)await reLog(s.dealId,'Meeting',txt,{date:fd.date});if(l?.sellerDealId&&l.sellerDealId!==s.dealId)await reLog(l.sellerDealId,'Note','Showing feedback: '+txt,{date:fd.date})}},'Save')}
function offerSheet(o,ctx={}){const d=S.deals[o?.dealId||ctx.dealId];const lid=o?.listingId||ctx.listingId||d?.listingId||'';const l=S.listings[lid];
 const recv=o?o.side==='Received':(l?.ours||d?.kind==='Seller');const c=o?.cont||{insp:true,fin:true,appr:true};
 sheet(o?'Edit offer':'New offer',`${sel('Property *','listingId',listOpts('Choose…').concat(o&&l&&['Sold','Off market','Expired'].includes(l.status)?[[l.id,lTitle(l)]]:[]),lid)}
 ${sel('Offer from','side',[['Ours','Our buyer'],['Received','A buyer through another agent (received on our listing)']],recv?'Received':'Ours')}
 <div class="fr">${sel('Our buyer’s deal','dealId',buyerOpts('—'),recv?'':(o?.dealId||ctx.dealId||''))}${fld('Buyer / agent name (received offers)','party',o?.party)}</div>
 <div class="fr">${fld('Offer price ($) *','price',o?.price??l?.price??'','text','inputmode="numeric"')}${fld('Earnest money ($)','em',o?.em??'','text','inputmode="numeric"')}</div>
 <div class="fr">${sel('Financing','financing',FINS,o?.financing||'Conventional')}${fld('Down payment (%)','downPct',o?.downPct??'','text','inputmode="decimal"')}${fld('Closing date','closeDate',o?.closeDate||addDays(today(),30),'date')}</div>
 <p class="f" style="margin-bottom:4px"><span>Contingencies</span></p>${cbx('Inspection','c_insp',c.insp)}${cbx('Financing','c_fin',c.fin)}${cbx('Appraisal','c_appr',c.appr)}${cbx('Sale of buyer’s home','c_sale',c.sale)}
 ${fld('Escalation clause','escalation',o?.escalation,'text','placeholder="e.g. $5,000 over best offer up to $1,250,000"')}
 <div class="fr">${fld('Offer date','date',o?.date||today(),'date')}${fld('Response deadline','expires',o?.expires||addDays(today(),2),'date')}${sel('Status','status',OST,o?.status||'Submitted')}</div>${txa('Notes','notes',o?.notes,2)}`,
 async fd=>{const price=num(fd.price);if(!fd.listingId)return'Choose the property.';if(price==null)return'Enter the offer price.';
  const dealId=fd.side==='Received'?(S.listings[fd.listingId]?.sellerDealId||''):fd.dealId;
  const p={listingId:fd.listingId,side:fd.side,dealId,party:fd.party,price,em:num(fd.em),financing:fd.financing,downPct:num(fd.downPct),closeDate:fd.closeDate,cont:{insp:!!fd.c_insp,fin:!!fd.c_fin,appr:!!fd.c_appr,sale:!!fd.c_sale},escalation:fd.escalation,date:fd.date,expires:fd.expires,status:fd.status,notes:fd.notes};
  let id=o?.id;if(o)await upd('offers/'+o.id,p);else id=await create('offers',p);
  const l2=S.listings[fd.listingId];const txt=`Offer ${o?'updated':fd.side==='Received'?'received':'written'}: ${money(price)} on ${lTitle(l2)} – ${fd.status}`;
  for(const x of new Set([dealId,l2?.sellerDealId].filter(Boolean))){await reLog(x,'Note',txt);const dd=S.deals[x];if(!o&&dd&&dIdx(dd)<3)await reMove(dd,'Offer')}
  if(fd.status==='Accepted'&&o?.status!=='Accepted')await acceptOffer({id,...p},true)})}
async function acceptOffer(o,silent){const l=S.listings[o.listingId];
 if(!silent)await upd('offers/'+o.id,{status:'Accepted'});
 for(const x of lOffers(o.listingId))if(x.id!==o.id&&['Submitted','Countered','Draft'].includes(x.status))await upd('offers/'+x.id,{status:'Rejected'});
 const m=today();const txn={mutual:m,price:o.price,em:o.em,closing:o.closeDate||addDays(m,30),emDue:addDays(m,3)};if(o.cont?.insp)txn.inspDue=addDays(m,10);if(o.cont?.fin)txn.finDue=addDays(m,21);if(o.cont?.appr)txn.apprDue=addDays(m,17);
 if(l&&l.status!=='Pending')await upd('listings/'+l.id,{status:'Pending'});
 for(const id of new Set([o.dealId,l?.sellerDealId].filter(Boolean))){const d=S.deals[id];if(!d)continue;
  await upd('deals/'+id,{txn:{...(d.txn||{}),...txn},listingId:d.listingId||o.listingId,nextAction:'Earnest money & inspection',nextDue:txn.emDue});
  await reLog(id,'Note',`Mutual acceptance: ${money(o.price)} on ${lTitle(l)}. Closing ${fmtD(txn.closing)}.`);
  if(d.stage!=='Under Contract')await reMove(S.deals[id],'Under Contract')}
 toast('Under contract. Key dates were set from the offer; check them on the Transaction tab.')}
function txnSheet(d){const t=d.txn||{};
 sheet('Contract details',`<div class="fr">${fld('Contract price ($)','price',t.price??dValue(d)??'','text','inputmode="numeric"')}${fld('Earnest money ($)','em',t.em??'','text','inputmode="numeric"')}</div>
 <div class="fr">${KEYD.map(([k,l])=>fld(l,k,t[k]||(k==='mutual'?today():''),'date')).join('')}${Object.entries(t.extra||{}).map(([k,x])=>fld(x.l,'x_'+k,x.date,'date')).join('')}</div>
 <div class="fr">${fld('Seller credit to buyer ($)','credit',t.credit??'','text','inputmode="numeric"')}${fld('Remind me (days before each date)','remind',t.remind??'','text','inputmode="numeric"')}</div>
 <div class="fr">${fld('Escrow / title company','escrow',t.escrow)}${fld('Lender','lender',t.lender||d.lender)}</div>${fld('Other side’s agent','otherAgent',t.otherAgent)}
 ${fld('Commission rate (%)','commissionPct',d.commissionPct??dRate(d),'text','inputmode="decimal"')}${refFields(d)}
 ${dIdx(d)<4?cbx('Move deal to Under Contract','move',true):''}`,async fd=>{
  const p={price:num(fd.price),em:num(fd.em),escrow:fd.escrow,lender:fd.lender,otherAgent:fd.otherAgent};for(const[k]of KEYD)p[k]=fd[k];p.credit=num(fd.credit);p.remind=num(fd.remind);if(t.extra){p.extra={};for(const[k,x]of Object.entries(t.extra))p.extra[k]={...x,date:fd['x_'+k]||''}}
  await upd('deals/'+d.id,{txn:{...(d.txn||{}),...p},commissionPct:num(fd.commissionPct),...refSave(fd)});await reLog(d.id,'Note',`Contract details: ${money(p.price)}, closing ${fmtD(p.closing)}`);
  if(fd.move)await reMove(S.deals[d.id],'Under Contract')})}
function closingSheet(d){const t=d.txn||{};const price=num(d.closed?.price)||num(t.price)||dValue(d);
 sheet('Record closing',`<p class="muted" style="margin-top:0">${esc(dTitle(d))} · ${esc(lTitle(dList(d)))}</p>
 <div class="fr">${fld('Closing date *','date',d.closed?.date||t.closing||today(),'date')}${fld('Final sale price ($) *','price',price||'','text','inputmode="numeric"')}</div>
 <div class="fr">${fld('Commission rate (%)','pct',dRate(d),'text','inputmode="decimal"')}${fld('Gross commission ($, leave blank to calculate)','gci',d.closed?.gci??'','text','inputmode="numeric"')}</div>${refFields(d)}${txa('Notes','notes','',2)}`,
 async fd=>{const p=num(fd.price);if(!fd.date||p==null)return'Closing date and price are required.';const pct=num(fd.pct)??dRate(d);const g=num(fd.gci)??Math.round(p*pct/100);
  await upd('deals/'+d.id,{closed:{date:fd.date,price:p,gci:g},commissionPct:pct,...refSave(fd),nextAction:'Post-closing check-in',nextDue:addDays(fd.date,30)});
  const l=dList(d);if(l&&l.status!=='Sold')await upd('listings/'+l.id,{status:'Sold',soldDate:fd.date,soldPrice:p});
  await reLog(d.id,'Note',`Closed ${fmtD(fd.date)} at ${money(p)} · commission ${money(g)}${refFee(S.deals[d.id])?` · ${refLabel(S.deals[d.id])} ${money(refFee(S.deals[d.id]))} · net ${money(gci(S.deals[d.id]))}`:''}${fd.notes?'\n'+fd.notes:''}`);
  if(l?.sellerDealId&&l.sellerDealId!==d.id){const s=S.deals[l.sellerDealId];if(s&&!s.closed?.date){await upd('deals/'+s.id,{closed:{date:fd.date,price:p,gci:Math.round(p*dRate(s)/100)}});if(s.stage!=='Closed')await reMove(s,'Closed')}}
  if(d.stage!=='Closed')await reMove(S.deals[d.id],'Closed');toast('Closing recorded.')},'Save closing')}
function uploadSheet(d){
 sheet('Add document',`${sel('Kind','kind',FK,'Purchase & sale agreement')}${S.assets?`<div class="upl"><label class="btn primary" for="rufile">Choose files</label><input id="rufile" type="file" multiple><div class="small muted mt8" id="rufileSt">PDF, image or document.</div></div>`:''}
 <p class="muted small" style="text-align:center">or link a file kept elsewhere (DocuSign, transaction platform, Google Drive…)</p>${fld('Link (https://…)','link','','url')}${fld('Name for the link','name','')}`,
 async fd=>{const files=[...($('#rufile')?.files||[])];if(!files.length&&!fd.link)return'Choose a file or paste a link.';if(fd.link&&!httpsOnly(fd.link))return'Links must start with https://';
  const ids=files.length?await uploadFiles(files,{dealId:d.id,kind:fd.kind},$('#rufileSt')):[];
  if(fd.link)ids.push(await create('files',{dealId:d.id,kind:fd.kind,name:fd.name||fd.link,link:fd.link,at:nowIso(),by:me()}));
  await reLog(d.id,'Document',`${fd.kind}: ${ids.map(i=>S.files[i]?.name||fd.name||'file').join(', ')||fd.name}`)},'Save')}
function conSheet(d){const c=S.contacts[(d.contactIds||[])[0]];const l=dList(d);
 sheet('Start construction project',`<p class="muted" style="margin-top:0">Creates an opportunity on the Construction side for <b>${esc(c?.name||'this client')}</b>, linked to this deal.</p>
 <div class="fr">${sel('Project type','type',TYPES,'Full-home renovation')}${fld('City','city',l?.city||(d.areas||'').split(',')[0]||'')}</div>${fld('Project address','address',l?.address||'')}
 ${txa('Scope summary','scope',d.musts||'',3)}<div class="fr">${sel('Estimator / owner','ownerId',teamOpts(['admin','sales']),d.ownerId)}${fld('Follow-up date','nextDue',addDays(today(),2),'date')}</div>`,
 async fd=>{const r=await createLead({contactId:c?.id,name:c?.name,type:fd.type,city:fd.city,address:fd.address,scope:fd.scope,ownerId:fd.ownerId,nextDue:fd.nextDue,nextAction:'First conversation / qualify',source:'Realtor',referrer:'Our real estate team – '+dTitle(d)},'staff');
  if(typeof r==='string')return r;await upd('deals/'+d.id,{conOppId:r.id});await reLog(d.id,'Note','Construction opportunity started: '+fd.type);toast('Construction opportunity created.')},'Create')}

/* ---------- events ---------- */
async function act(a,b){const id=b.dataset.id,v=b.dataset.v,k=b.dataset.k;const d=S.deals[id];
 switch(a){
 case'readd':dealSheet(id&&S.contacts[id]?id:'');return true;
 case'rescope':S.f.escope=v;render();return true;
 case'reboard':S.f.eview=v;if(v==='board')S.f.estatus='Active';render();return true;
 case'restatus-f':S.f.estatus=v;render();return true;
 case'relwho':S.f.lwho=v;render();return true;
 case'recall':S.f.ecall=v;render();return true;
 case'retab':S.tab[id]=v;if(location.hash!=='#re-deal-'+id)location.hash='re-deal-'+id;else render();return true;
 case'redone':doneSheet(d);return true;
 case'relog':logSheet(d);return true;
 case'reedit':editSheet(d);return true;
 case'restat':statusSheet(d,v);return true;
 case'reparty':partySheet(d);return true;
 case'rermparty':await upd('deals/'+id,{contactIds:d.contactIds.filter(x=>x!==v)});await reLog(id,'Note','Removed '+(S.contacts[v]?.name||'contact'));return true;
 case'relisting':listingSheet(id?S.listings[id]:null);return true;
 case'repick':pickSheet(d);return true;
 case'reshow':showingSheet({dealId:id});return true;
 case'reshowl':showingSheet({listingId:id});return true;
 case'refeedback':feedbackSheet(S.showings[id]);return true;
 case'reoffer':offerSheet(S.offers[id]);return true;
 case'reoffernew':offerSheet(null,{dealId:id});return true;
 case'reofferl':offerSheet(null,{listingId:id});return true;
 case'reaccept':{const o=S.offers[id];sheet('Mutual acceptance',`<p>Mark the <b>${money(o.price)}</b> offer on <b>${esc(lTitle(S.listings[o.listingId]))}</b> as accepted by both sides?</p><p class="muted">The deal${S.listings[o.listingId]?.sellerDealId&&o.dealId?'s move':' moves'} to Under Contract, the listing becomes Pending, other open offers on it are marked Rejected, and key dates are set from the offer (inspection 10 days, appraisal 17, financing 21). You can adjust them after.</p>`,()=>acceptOffer(o),'Accept offer');return true}
 case'retxn':txnSheet(d);return true;
 case'reclose':closingSheet(d);return true;
 case'reupload':uploadSheet(d);return true;
 case'recon':conSheet(d);return true;
 case'remet':await upd('deals/'+id,{txn:{...(d.txn||{}),met:{...(d.txn?.met||{}),[k]:true}}});await reLog(id,'Note',(keyDates(d.txn||{}).find(x=>x[0]===k)||[])[1]+' met');toast('Marked met.');return true;
 }return false}
document.addEventListener('change',async e=>{const t=e.target;
 if(t.dataset.restagefor){const d=S.deals[t.dataset.restagefor];const v=t.value;t.value=d.stage;return reMove(d,v)}
 if(t.dataset.relstat){const l=S.listings[t.dataset.relstat];const v=t.value;const p={status:v};if(v==='Active'&&!l.listDate)p.listDate=today();if(v==='Sold'&&!l.soldDate)p.soldDate=today();await upd('listings/'+l.id,p);if(l.sellerDealId)await reLog(l.sellerDealId,'Note',`Listing status: ${l.status} → ${v}`);return}
 if(t.dataset.act==='recheck'){const d=S.deals[t.dataset.id];const cl={...(d.txn?.checklist||{})};cl[t.dataset.k]={done:t.checked,by:t.checked?me():'',at:t.checked?nowIso():''};return upd('deals/'+d.id,{txn:{...(d.txn||{}),checklist:cl}})}
 if(t.dataset.act==='remetbox'){const d=S.deals[t.dataset.id];return upd('deals/'+d.id,{txn:{...(d.txn||{}),met:{...(d.txn?.met||{}),[t.dataset.k]:t.checked}}})}
 if(t.id==='lph'&&t.dataset.listing){const files=[...t.files];t.value='';await uploadFiles(files,{listingId:t.dataset.listing,kind:'Photo'},$('#lphSt'));render()}});

/* ---------- public API used by c.js ---------- */
window.RE={
 on:r=>r.startsWith('re-')||(r==='settings'&&S.mode==='re'),
 track(reM,r){if(r!=='settings')S.mode=reM?'re':'con';const m=reM?'re':'con';if(TOP[m].includes(r))saveRoute(m,r)},
 toggle(reM){const L=lastRoutes();return `<div class="modesw" role="group" aria-label="Switch CRM"><a href="#${esc(L.con)}" class="${reM?'':'on'}" aria-current="${!reM}">Construction</a><a href="#${esc(L.re)}" class="${reM?'on':''}" aria-current="${reM}">Real Estate</a></div>`},
 nav:rl=>[['re-day','My Day'],['re-pipeline','Deals'],['re-listings','Listings'],['re-contacts','Contacts'],['re-reports','Reports'],['settings',rl==='admin'?'Settings':window.LOCAL?'Device':'Appearance']],
 cur:r=>r.startsWith('re-deal-')?'re-pipeline':r.startsWith('re-listing-')?'re-listings':r.startsWith('re-contact-')?'re-contacts':r,
 wide:r=>r==='re-pipeline'&&S.f.eview!=='list'&&(S.f.estatus||'Active')==='Active',
 view(r){if(r==='re-pipeline')return vDeals();if(r==='re-listings')return vListings();if(r==='re-contacts')return vContacts();if(r==='re-reports')return vReports();
  if(r.startsWith('re-deal-'))return vDeal(r.slice(8));if(r.startsWith('re-listing-'))return vListing(r.slice(11));if(r.startsWith('re-contact-'))return vContact(r.slice(11));return vDay()},
 drop(id,stage){const d=S.deals[id];if(d&&RS.includes(stage))reMove(d,stage);return!!d},
 contactBlock(id){const ds=deals().filter(d=>(d.contactIds||[]).includes(id));return ds.length?`<h2 class="mt">Real estate</h2><div class="mt8">${ds.map(d=>`<div class="prop"><a href="#re-deal-${d.id}"><b>${esc(d.kind)}</b></a>${dStatus(d)}<div class="small muted">${esc(dList(d)?lTitle(dList(d)):d.areas||'')} · ${esc(d.stage)} · ${money(dValue(d)||null)}</div></div>`).join('')}</div>`:''},
 act,createDeal,reMove,reLog,RS,acceptOffer,keyDates,KEYD,LST,PT};
})();
