/* local.js: on-device storage for Gai Custom Construction CRM.
   Records and photos live in this browser's IndexedDB on this phone or computer. Nothing is sent to a server.
   Provides the same small API the app uses (db, user, assets, downloads) plus backup, restore and folder sync. */
window.LOCAL=(()=>{
const DBN='gcc-crm',VER=1,DATA_FILE='gcc-crm-data.json',APP_V='20261208054522';
let idb=null;const docs=new Map(),tomb=new Map(),urls=new Map(),L=[],meta={};let ready,dirHandle=null,folderState='none',syncTimer=0,syncing=false;
const info={persisted:null,usage:0,quota:0};
const clone=x=>x==null?x:JSON.parse(JSON.stringify(x));
const now=()=>new Date().toISOString();
const colOf=p=>p.split('/').slice(0,-1).join('/');
const rid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const esc2=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---- IndexedDB ---- */
function open(){return new Promise((res,rej)=>{const r=indexedDB.open(DBN,VER);r.onupgradeneeded=()=>{const d=r.result;for(const s of['docs','blobs','meta'])if(!d.objectStoreNames.contains(s))d.createObjectStore(s)};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
function run(store,mode,fn){return new Promise((res,rej)=>{const t=idb.transaction(store,mode);const r=fn(t.objectStore(store));let out;if(r)r.onsuccess=()=>{out=r.result};t.oncomplete=()=>res(out);t.onerror=t.onabort=()=>rej(t.error)})}
function readAll(store){return new Promise((res,rej)=>{const out=new Map();const c=idb.transaction(store).objectStore(store).openCursor();c.onsuccess=()=>{const cur=c.result;if(cur){out.set(cur.key,cur.value);cur.continue()}else res(out)};c.onerror=()=>rej(c.error)})}
const putMeta=(k,v)=>{meta[k]=v;return run('meta','readwrite',s=>s.put(v,k))};

async function init(){
 idb=await open();
 for(const[k,v]of await readAll('docs'))docs.set(k,v);
 const m=await readAll('meta');for(const[k,v]of m)meta[k]=v;
 for(const[k,v]of Object.entries(meta.tomb||{}))tomb.set(k,v);
 for(const[k,v]of await readAll('blobs'))if(v&&v.blob)urls.set(k,URL.createObjectURL(v.blob));
 if(!meta.me)await putMeta('me','member-'+rid());
 try{info.persisted=await navigator.storage?.persisted?.();if(!info.persisted)info.persisted=await navigator.storage?.persist?.()}catch{}
 refreshEstimate();
 if(meta.dir){dirHandle=meta.dir;try{const p=await dirHandle.queryPermission({mode:'readwrite'});folderState=p==='granted'?'ok':'reconnect';if(p==='granted')syncNow(true)}catch{folderState='reconnect'}}
 document.addEventListener('visibilitychange',()=>{checkVersion();if(folderState==='ok'&&document.visibilityState==='visible')syncNow(true)});
 setInterval(checkVersion,300000);setTimeout(checkVersion,5000);
 setInterval(()=>{if(folderState==='ok'&&document.visibilityState==='visible')syncNow(true)},120000);
}
/* auto-update: when a newer version is published, reload once nothing is being edited */
async function checkVersion(){if(APP_V==='dev'||location.protocol!=='https:')return;try{const v=(await (await fetch('version.json',{cache:'no-store'})).json()).v;
 if(!v||v===APP_V||syncing)return;const w=document.getElementById('sheetWrap');if((w&&!w.hidden)||document.activeElement?.matches?.('input,textarea,select'))return;
 if(Date.now()-Number(sessionStorage.getItem('gcc-upd')||0)<600000)return;sessionStorage.setItem('gcc-upd',Date.now());location.reload()}catch{}}
async function refreshEstimate(){try{const e=await navigator.storage?.estimate?.();if(e){info.usage=e.usage||0;info.quota=e.quota||0}}catch{}}

/* ---- documents ---- */
function merge(a,b){for(const[k,v]of Object.entries(b)){if(v&&typeof v==='object'&&!Array.isArray(v)&&a[k]&&typeof a[k]==='object'&&!Array.isArray(a[k]))merge(a[k],v);else a[k]=clone(v)}return a}
const pending=new Set();let nt=0;
function notify(col){pending.add(col);if(nt)return;nt=setTimeout(()=>{nt=0;const cs=[...pending];pending.clear();for(const l of L)if(cs.includes(l.col))l.fn(snap(l.col))},0)}
function snap(col){const out=[];for(const[p,d]of docs)if(colOf(p)===col)out.push({id:p.split('/').pop(),exists:true,data:()=>d,metadata:{fromCache:false,hasPendingWrites:false}});return{docs:out,size:out.length,empty:!out.length,metadata:{fromCache:false,hasPendingWrites:false},docChanges:()=>[]}}
async function write(p,d,keepStamp){if(!keepStamp)d._u=now();docs.set(p,d);if(tomb.has(p)){tomb.delete(p);await putMeta('tomb',Object.fromEntries(tomb))}await run('docs','readwrite',s=>s.put(d,p));notify(colOf(p));if(!keepStamp)scheduleSync()}
async function remove(p,stamp){docs.delete(p);tomb.set(p,stamp||now());await run('docs','readwrite',s=>s.delete(p));await putMeta('tomb',Object.fromEntries(tomb));notify(colOf(p));if(!stamp)scheduleSync()}
const ref=p=>({id:p.split('/').pop(),path:p,
 get:async()=>({id:p.split('/').pop(),exists:docs.has(p),data:()=>docs.get(p),metadata:{fromCache:false}}),
 set:async d=>write(p,clone(d)),
 update:async d=>{if(!docs.has(p))throw{code:'invalid_argument',message:'That record no longer exists.'};return write(p,merge(clone(docs.get(p)),d))},
 delete:async()=>remove(p),
 onSnapshot(fn){fn({id:p.split('/').pop(),exists:docs.has(p),data:()=>docs.get(p),metadata:{fromCache:false}});return()=>{}},
 collection:c=>col(p+'/'+c)});
const col=c=>({path:c,doc:id=>ref(c+'/'+(id||rid())),get:async()=>snap(c),add:async d=>{const r=ref(c+'/'+rid());await r.set(d);return r},
 where(){return this},orderBy(){return this},limit(){return this},
 onSnapshot(fn){const l={col:c,fn};L.push(l);setTimeout(()=>fn(snap(c)));return()=>{const i=L.indexOf(l);if(i>=0)L.splice(i,1)}}});
const db={doc:ref,collection:col};

/* ---- photos & files ---- */
const assets={upload:async blob=>{const id='f'+rid();await run('blobs','readwrite',s=>s.put({blob,type:blob.type||'application/octet-stream',at:now()},id));urls.set(id,URL.createObjectURL(blob));refreshEstimate();scheduleSync();return{id,url:'',contentType:blob.type,sizeBytes:blob.size}}};
function saveFile(name,blob){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000)}
const downloads={save:async({filename,data})=>saveFile(filename,data instanceof Blob?data:new Blob([data],{type:/\.html?$/.test(filename)?'text/html':'application/octet-stream'}))};
const user={id:async()=>meta.me,isOwner:async()=>true,canEdit:async()=>true,me:async()=>({id:meta.me,name:meta.myName||'Owner'}),profiles:async()=>({}),search:async()=>[]};
const toDataURL=b=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(r.error);r.readAsDataURL(b)});
const fromDataURL=async u=>(await fetch(u)).blob();

/* ---- backup & merge ---- */
async function buildBackup(withPhotos){const o={app:'gcc-crm',format:1,exportedAt:now(),docs:Object.fromEntries(docs),tombstones:Object.fromEntries(tomb),blobs:{}};
 if(withPhotos)for(const[id,v]of await readAll('blobs'))if(v?.blob)o.blobs[id]={type:v.type,data:await toDataURL(v.blob)};
 return o}
async function mergeIn(o,mode){if(!o||o.app!=='gcc-crm'||!o.docs)throw new Error('This file is not a Gai Custom Construction CRM backup.');
 const st={added:0,updated:0,deleted:0,photos:0,kept:0};
 if(mode==='replace'){for(const p of[...docs.keys()])if(!(p in o.docs)){docs.delete(p);await run('docs','readwrite',s=>s.delete(p))}tomb.clear()}
 for(const[p,d]of Object.entries(o.docs)){const cur=docs.get(p);const t=tomb.get(p);
  if(mode==='replace'||(!cur&&(!t||String(d._u||'')>t))){if(!cur)st.added++;else st.updated++;await write(p,d,true)}
  else if(cur&&String(d._u||'')>String(cur._u||'')){st.updated++;await write(p,d,true)}else st.kept++}
 if(mode!=='replace')for(const[p,t]of Object.entries(o.tombstones||{})){const cur=docs.get(p);if(cur&&t>String(cur._u||'')){await remove(p,t);st.deleted++}else if(!cur&&!tomb.has(p))tomb.set(p,t)}
 for(const[id,b]of Object.entries(o.blobs||{}))if(!urls.has(id)){try{const blob=await fromDataURL(b.data);await run('blobs','readwrite',s=>s.put({blob,type:b.type,at:now()},id));urls.set(id,URL.createObjectURL(blob));st.photos++}catch{}}
 await putMeta('tomb',Object.fromEntries(tomb));
 for(const c of new Set([...docs.keys()].map(colOf).concat(['contacts','properties','opps','proposals','visits','files','acts','team','settings'])))notify(c);
 refreshEstimate();return st}
async function exportBackup(withPhotos){const o=await buildBackup(withPhotos);const name=`gcc-crm-backup-${ymd2(new Date())}.json`;
 const file=new File([JSON.stringify(o)],name,{type:'application/json'});
 await putMeta('lastBackup',now());
 if(navigator.canShare&&matchMedia('(pointer:coarse)').matches&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file],title:'CRM backup'});return'shared'}catch(e){if(e?.name==='AbortError')return'cancelled'}}
 saveFile(name,file);return'downloaded'}
const ymd2=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;

/* ---- folder sync (Chrome / Edge on a computer) ---- */
const canFolder=()=>typeof window.showDirectoryPicker==='function';
async function pickFolder(){dirHandle=await showDirectoryPicker({id:'gcc-crm',mode:'readwrite'});await putMeta('dir',dirHandle);folderState='ok';await syncNow(false)}
async function reconnect(){if(!dirHandle)return;const p=await dirHandle.requestPermission({mode:'readwrite'});folderState=p==='granted'?'ok':'reconnect';if(folderState==='ok')await syncNow(false)}
async function disconnect(){dirHandle=null;folderState='none';await run('meta','readwrite',s=>s.delete('dir'));delete meta.dir}
function scheduleSync(){if(folderState!=='ok')return;clearTimeout(syncTimer);syncTimer=setTimeout(()=>syncNow(true),8000)}
async function readInbox(){const ib=await dirHandle.getDirectoryHandle('inbox',{create:true});const done=await ib.getDirectoryHandle('done',{create:true});const fs=[];
 for await(const[n,h]of ib.entries())if(h.kind==='file'&&/\.json$/i.test(n))fs.push([n,h]);fs.sort((a,b)=>a[0]<b[0]?-1:1);
 for(const[n,h]of fs){let res;try{res=await window.INBOX.run(JSON.parse(await (await h.getFile()).text()),n)}catch(e){res={file:n,error:'Could not read this request: '+(e?.message||e)}}
  if(res?.defer){checkVersion();continue}res.appVersion=APP_V;
  const w=await (await done.getFileHandle(n,{create:true})).createWritable();await w.write(JSON.stringify(res,null,1));await w.close();await ib.removeEntry(n)}}
async function syncNow(silent){if(!dirHandle||syncing)return;syncing=true;let st=null;
 try{if((await dirHandle.queryPermission({mode:'readwrite'}))!=='granted'){folderState='reconnect';return}
  try{const fh=await dirHandle.getFileHandle(DATA_FILE);const txt=await (await fh.getFile()).text();if(txt.trim())st=await mergeIn(JSON.parse(txt),'merge')}catch(e){if(e?.name!=='NotFoundError')throw e}
  if(window.INBOX?.ready())await readInbox();
  const photos=await dirHandle.getDirectoryHandle('photos',{create:true});
  const have=new Set();for await(const[n]of photos.entries())have.add(n);
  const blobs=await readAll('blobs');
  for(const[id,v]of blobs)if(!have.has(id)&&v?.blob){const w=await (await photos.getFileHandle(id,{create:true})).createWritable();await w.write(v.blob);await w.close()}
  for(const n of have)if(!blobs.has(n)){try{const f=await (await photos.getFileHandle(n)).getFile();await run('blobs','readwrite',s=>s.put({blob:f,type:f.type,at:now()},n));urls.set(n,URL.createObjectURL(f))}catch{}}
  const o={app:'gcc-crm',format:1,exportedAt:now(),docs:Object.fromEntries(docs),tombstones:Object.fromEntries(tomb),blobs:{}};
  const w=await (await dirHandle.getFileHandle(DATA_FILE,{create:true})).createWritable();await w.write(JSON.stringify(o));await w.close();
  await putMeta('lastSync',now());folderState='ok';if(!silent)toast('Synced with folder'+(st&&(st.added+st.updated+st.deleted)?`: ${st.added} added, ${st.updated} updated, ${st.deleted} removed`:'.'))}
 catch(e){if(!silent)toast('Folder sync failed: '+(e?.message||e))}
 finally{syncing=false;window.render?.()}}

/* ---- sample data ---- */
function shiftDates(v,days){if(typeof v==='string'&&/^\d{4}-\d{2}-\d{2}/.test(v)){if(v.length===10){const[y,m,d]=v.split('-').map(Number);const x=new Date(y,m-1,d+days);return ymd2(x)}const t=new Date(v);if(!isNaN(t))return new Date(t.getTime()+days*864e5).toISOString()}
 if(Array.isArray(v))return v.map(x=>shiftDates(x,days));if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,shiftDates(x,days)]));return v}
async function loadSample(){const SEED=window.SEED;if(!SEED)return toast('Sample data file is missing.');const days=Math.round((new Date(new Date().toDateString())-new Date(2026,11,5))/864e5);
 for(const op of SEED){const d=shiftDates(clone(op.data),days);if(op.path==='settings/main'){const cur=docs.get(op.path);if(cur&&cur.webOwner)continue;await write(op.path,merge(clone(cur||{}),d));continue}await write(op.path,d)}
 toast('Sample data loaded.')}

/* ---- UI pieces used by the app ---- */
const fmtSize=n=>n>1e9?(n/1e9).toFixed(1)+' GB':n>1e6?(n/1e6).toFixed(1)+' MB':Math.round(n/1e3)+' KB';
const ago=t=>{if(!t)return'never';const d=Math.floor((Date.now()-new Date(t))/864e5);return d<=0?'today':d===1?'yesterday':d+' days ago'};
function needsWelcome(){return!meta.welcomed}
function welcome(){return `<div class="pub"><div class="head"><div><h1>Set up this device</h1><p class="sub">This CRM keeps every record and photo on this ${matchMedia('(pointer:coarse)').matches?'phone':'computer'}. Nothing is sent to a server.</p></div></div>
 <div class="card"><label class="f"><span>Your name</span><input id="wname" autocomplete="name" placeholder="e.g. Greg Gai"></label>
 <p class="small muted">You’ll be the Admin on this device. You can add teammates later so work can be assigned to them.</p>
 <div class="row mt8"><button class="primary" data-act="w-sample">Start with sample data</button><button data-act="w-empty">Start empty</button></div>
 <h3 class="mt">Already using the CRM on another device?</h3><p class="small muted">Restore a backup file, or connect the shared sync folder (computer only).</p>
 <div class="row"><button data-act="w-restore">Restore from a backup file</button>${canFolder()?'<button data-act="w-folder">Connect sync folder</button>':''}</div></div></div>`}
async function finishWelcome(){const n=(document.getElementById('wname')?.value||'').trim()||'Owner';await putMeta('myName',n);
 const t=docs.get('team/'+meta.me);await write('team/'+meta.me,{...(t||{}),name:n,role:t?.role||'admin',active:true});await putMeta('welcomed',true)}
function backupDue(){const last=meta.lastSync&&folderState==='ok'?meta.lastSync:meta.lastBackup;if(!docs.size)return false;if(!last)return true;return(Date.now()-new Date(last))/864e5>=7}
function banner(){if(folderState==='reconnect')return `<span>The sync folder needs permission again.</span><button class="sm" data-act="reconnect">Reconnect folder</button>`;
 if(backupDue())return `<span><b>Back up this device.</b> Your CRM data lives only here; last backup ${ago(meta.lastBackup)}.</span><button class="sm" data-act="backup">Back up now</button>`;return''}
function settingsCard(){const nb=urls.size,nd=[...docs.keys()].filter(p=>!p.startsWith('settings/')).length;
 return `<section class="card"><div class="row"><h2>Data on this device</h2><span class="sp"></span>${info.persisted?'<span class="tag ok">Protected from automatic clearing</span>':'<span class="tag warn">Browser may clear this data</span>'}</div>
 <p class="small muted">Records and photos are stored in this browser on this ${matchMedia('(pointer:coarse)').matches?'phone':'computer'} only. Other devices have their own copy until you restore a backup or sync a folder.</p>
 <dl class="kv"><dt>Stored here</dt><dd>${nd} records · ${nb} photos/files · ${fmtSize(info.usage)} used${info.quota?' of '+fmtSize(info.quota)+' available':''}</dd><dt>Last backup file</dt><dd>${ago(meta.lastBackup)}</dd>${canFolder()?`<dt>Sync folder</dt><dd>${dirHandle?esc2(dirHandle.name)+' · '+(folderState==='ok'?'synced '+ago(meta.lastSync):'needs reconnecting'):'not connected'}</dd>`:''}</dl>
 <div class="row"><button class="primary" data-act="backup">Back up now</button><button data-act="restore">Restore / merge a backup…</button></div>
 ${canFolder()?`<div class="row mt8">${dirHandle?(folderState==='ok'?'<button data-act="syncnow">Sync now</button>':'<button class="acc" data-act="reconnect">Reconnect folder</button>')+'<button class="ghost" data-act="unfolder">Disconnect folder</button>':'<button data-act="pickfolder">Connect a sync folder…</button>'}</div>
 <p class="small muted">Pick a folder inside iCloud Drive, OneDrive, Dropbox or Google Drive. The CRM saves to it automatically a few seconds after each change and picks up changes from other computers using the same folder (every 2 minutes, or when you press Sync now). If two computers change the same record between syncs, the later edit wins.</p>`:
 `<p class="small muted mt8">Automatic folder sync needs Chrome or Edge on a computer. On this device, use <b>Back up now</b> (save it to Files, iCloud Drive or OneDrive) and <b>Restore</b> on the other device.</p>`}</section>`}
function restoreSheet(){window.sheet('Restore or merge a backup',`<div class="upl"><label class="btn primary" for="rfile">Choose backup file</label><input id="rfile" type="file" accept=".json,application/json"><div class="small muted mt8" id="rfileSt">A .json file made with Back up now, or ${DATA_FILE} from a sync folder.</div></div>
 <label class="cb"><input type="radio" name="mode" value="merge" checked> Merge: keep the newest version of each record from both</label>
 <label class="cb"><input type="radio" name="mode" value="replace"> Replace: make this device an exact copy of the backup (records not in the backup are removed)</label>`,async fd=>{
  const f=document.getElementById('rfile').files[0];if(!f)return'Choose a backup file.';let o;try{o=JSON.parse(await f.text())}catch{return'That file could not be read as a backup.'}
  try{const st=await mergeIn(o,fd.mode);await putMeta('welcomed',true);toast(`Restored: ${st.added} added, ${st.updated} updated, ${st.deleted} removed, ${st.photos} photos.`);
   if(!docs.has('team/'+meta.me))setTimeout(whoSheet,400);S.drawn=''}catch(e){return e.message}},'Restore')}
function whoSheet(){const team=[...docs.entries()].filter(([p,d])=>p.startsWith('team/')&&!d.sample&&d.active!==false).map(([p,d])=>[p.slice(5),d.name+' ('+({admin:'Admin',sales:'Sales / Estimating',production:'Production'}[d.role]||d.role)+')']);
 window.sheet('Who uses this device?',`<p style="margin-top:0">Choose your name so My Day shows your work and your role.</p>
 <label class="f"><span>I am</span><select name="who">${team.map(([id,n])=>`<option value="${esc2(id)}">${esc2(n)}</option>`).join('')}<option value="">Someone new…</option></select></label>
 <label class="f"><span>Name (if new)</span><input name="name"></label><label class="f"><span>Role (if new)</span><select name="role"><option value="sales">Sales / Estimating</option><option value="production">Production</option><option value="admin">Admin</option></select></label>`,
 async fd=>{if(fd.who){await putMeta('me',fd.who);await putMeta('myName',docs.get('team/'+fd.who)?.name||'');location.reload();return}
  if(!fd.name.trim())return'Enter your name.';await putMeta('myName',fd.name.trim());await write('team/'+meta.me,{name:fd.name.trim(),role:fd.role,active:true})},'Continue')}
async function act(a,b){
 switch(a){
 case'backup':{const r=await exportBackup(true);if(r!=='cancelled')toast(r==='shared'?'Backup ready to save.':'Backup downloaded.');return render()}
 case'restore':return restoreSheet();
 case'pickfolder':case'w-folder':try{await pickFolder();if(a==='w-folder'){await putMeta('welcomed',true);S.drawn='';if(!docs.has('team/'+meta.me)){if([...docs.keys()].some(p=>p.startsWith('team/')))setTimeout(whoSheet,300);else await finishWelcome()}}}catch(e){if(e?.name!=='AbortError')toast('Could not use that folder: '+e.message)}return render();
 case'syncnow':return syncNow(false);
 case'reconnect':try{await reconnect()}catch{}return render();
 case'unfolder':await disconnect();return render();
 case'loadsample':await loadSample();return render();
 case'w-sample':await finishWelcome();await loadSample();S.drawn='';return render();
 case'w-empty':await finishWelcome();S.drawn='';return render();
 case'w-restore':return restoreSheet();
 case'iam':await putMeta('me',b.dataset.id);const t=docs.get('team/'+b.dataset.id);if(t)await putMeta('myName',t.name);location.reload();return;
 }}
function url(id){return urls.get(id)||''}
async function inlineImages(root){for(const img of root.querySelectorAll('img')){try{img.src=await toDataURL(await (await fetch(img.src)).blob())}catch{}}for(const a of root.querySelectorAll('a[href^="blob:"]'))a.removeAttribute('href')}

ready=init().catch(e=>{console.error(e);document.getElementById('main').innerHTML='<div class="empty big">This browser blocked on-device storage (private browsing can do this). Open the CRM in a normal window.</div>'});
window.claude={use:async n=>{await ready;if(!idb)return null;return{db,user,assets,downloads}[n]||null}};
return{needsWelcome,welcome,banner,settingsCard,act,url,inlineImages,meta,canFolder,syncNow,get folderState(){return folderState}};
})();
