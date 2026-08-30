// v18.15: login repair. Direct-to-login startup. Tokens are not auto-restored on launch.
let token = '';
let me = null;
let modules = JSON.parse(localStorage.getItem('dpn_modules') || '{}');
let current='dashboard';
const $ = s => document.querySelector(s);
const clearanceText={Green:'Visitor / escorted access only',Yellow:'Standard staff operational access',Red:'Management and security operations',Purple:'Executive / CEO critical infrastructure'};
const api=async(path,opts={})=>{opts.headers=Object.assign({'Content-Type':'application/json'},opts.headers||{},token?{Authorization:'Bearer '+token}:{}) ;const res=await fetch('/api'+path,opts);if(!res.ok){let t=await res.text();try{const j=JSON.parse(t);throw new Error(j.error||t||('HTTP '+res.status));}catch(e){if(e.message)throw e;throw new Error(t||('HTTP '+res.status));}}return res.json();};
const esc=(x='')=>String(x??'').replace(/[&<>'"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[m]));
function toast(t){const d=document.createElement('div');d.className='toast';d.textContent=t;document.body.appendChild(d);setTimeout(()=>d.remove(),3500)}
function clearanceClass(v){return 'clearance-'+String(v||'Green').toLowerCase()}
function clearanceBadge(v){return `<span class="pill ${clearanceClass(v)}">${esc(v||'Green')}</span>`}
function badge(v,col=''){let s=esc(v??''); if(/clearance/i.test(col)||['Green','Yellow','Red','Purple'].includes(String(v))) return clearanceBadge(s||'Green'); let c=/offline|high|critical|emergency|revoked|locked|denied|pending/i.test(s)?'bad':/w\.i\.p|config|warning|yellow|queued/i.test(s)?'warn':/online|active|operational|closed|unlocked|secured|granted|running/i.test(s)?'good':/purple/i.test(s)?'purple':/red/i.test(s)?'bad':'';return c?`<span class="pill ${c}">${s}</span>`:s}
function clearanceSelect(id='clearance_required',val='Green'){return `<select id="${id}" class="accessSelect">${['Green','Yellow','Red','Purple'].map(c=>`<option ${c===val?'selected':''}>${c}</option>`).join('')}</select>`}
function kpi(t,n,c='good'){return `<div class="card kpi"><small>${t}</small><br><b class="${c}">${n}</b></div>`}
function clearanceCards(){return `<div class="clearanceBar">${['Green','Yellow','Red','Purple'].map(c=>`<div class="clearanceCard ${clearanceClass(c)}"><b>${c} Clearance</b><span>${clearanceText[c]}</span></div>`).join('')}</div>`}
function renderTable(rows,cols,action='delete'){return `<div class="tableWrap"><table><thead><tr>${cols.map(c=>`<th>${esc(c)}</th>`).join('')}${action?'<th>Action</th>':''}</tr></thead><tbody>${rows.map(r=>`<tr>${cols.map(c=>`<td>${badge(r[c],c)}</td>`).join('')}${action?`<td class="inlineActions">${actionsFor(r,action)}</td>`:''}</tr>`).join('')}</tbody></table></div>`}
function actionsFor(r,action){ if(action==='server') return `<button onclick="power(${r.id},'restart')">Restart</button><button class="danger" onclick="power(${r.id},'shutdown')">Shutdown</button><button onclick="power(${r.id},'start')">Start</button><button class="danger" onclick="del('servers',${r.id})">Delete</button>`; if(action==='inventory') return `<button onclick="editInventory(${r.id})">Edit</button><button class="danger" onclick="del('inventory',${r.id})">Remove</button>`; if(action==='user') return `<button onclick="permEditor(${r.id})">Permissions</button><button class="danger" onclick="revokeUser(${r.id})">Revoke</button><button class="danger" onclick="del('users',${r.id})">Delete</button>`; if(action==='rfid') return `<button onclick="rfidAccess('${esc(r.card_uid)}')">Door Access</button><button class="danger" onclick="del('rfid_cards',${r.id})">Delete</button>`; if(action==='cctvDelete') return `<button class="danger" onclick="removeCctv(${r.id},'${esc(r.name)}')">Remove Camera</button>`; if(action==='doorDelete') return `<button class="danger" onclick="removeDoor(${r.id},'${esc(r.name)}')">Remove Door</button>`; if(action==='delete') return `<button class="danger" onclick="del('${current}',${r.id})">Delete</button>`; return ''}
async function login(){try{const email=($('#email')?.value||'').trim();const remember=!!$('#rememberUsername')?.checked;const r=await api('/login',{method:'POST',body:JSON.stringify({email,password:$('#password').value})});token=r.token;me=r.user;sessionStorage.setItem('dpn_token',token);sessionStorage.setItem('dpn_me',JSON.stringify(me));localStorage.setItem('dpn_me',JSON.stringify(me));if(remember){localStorage.setItem('dpn_remember_email',email)}else{localStorage.removeItem('dpn_remember_email')}await loadMe();boot();}catch(e){toast(e.message||'Login failed')}}
async function loadMe(){try{const r=await api('/me');me=r.user;modules=r.modules;localStorage.setItem('dpn_me',JSON.stringify(me));localStorage.setItem('dpn_modules',JSON.stringify(modules));}catch(e){}}
function logout(){sessionStorage.removeItem('dpn_token');sessionStorage.removeItem('dpn_me');localStorage.removeItem('dpn_token');localStorage.removeItem('dpn_modules');localStorage.removeItem('dpn_me');location.reload()}
function navButtons(){document.querySelectorAll('aside button').forEach(b=>{let txt=b.textContent.toLowerCase();let map={servers:'servers',monitoring:'agent_hosts',integrations:'integrations',doors:'doors',users:'users',rfid:'rfid_cards',inventory:'inventory',documents:'company_documents',email:'emails',alerts:'alerts',audit:'audit_logs',webhook:'webhook_events'};for(let k in map){if(txt.includes(k) && modules[map[k]]===false) b.style.display='none'}})}
async function boot(){if(!token)return;$('#login').classList.add('hidden');$('#app').classList.remove('hidden');await loadMe();renderSocUser();navButtons();await updateHeaderStatus();show('dashboard')}
async function refreshAll(){show(current)}
async function show(name){
  current=name;
  {const t=$('#title'); if(t) t.textContent=name.replaceAll('_',' ').toUpperCase();}
  try{
    // v17.2 hard route fix: Company Documents must render its own explorer, never fall back to dashboard.
    if(name==='company_documents' || name==='documents' || name==='company-documents') return companyDocumentsPanel();
    if(name==='dashboard')return dashboard(); if(name==='servers')return servers(); if(name==='agent_hosts')return agents(); if(name==='integrations')return integrations(); if(name==='doors')return doors(); if(name==='users')return usersPanel(); if(name==='rfid_cards')return rfidCards(); if(name==='clearance_matrix')return clearanceMatrix(); if(name==='inventory')return inventoryPanel(); if(name==='email')return emailPanel('inbox'); if(name==='alerts')return tablePanel('alerts',['source','severity','title','message','status','clearance_required','created'],false); if(name==='door_events')return tablePanel('door_events',['door_id','card_uid','decision','reason','created'],false); if(name==='webhook_events')return tablePanel('webhook_events',['source','event_type','payload','status','created'],false); if(name==='audit_logs')return auditPanel();}catch(e){$('#view').innerHTML=`<div class="card bad">${esc(e.message)}</div>`}}
async function tablePanel(table,cols,delit=true){let rows=await api('/'+table);$('#view').innerHTML=renderTable(rows,cols,delit?'delete':'')}
async function auditPanel(){
  const q={
    user:document.getElementById('audit_user')?.value||'',
    role:document.getElementById('audit_role')?.value||'',
    clearance:document.getElementById('audit_clearance')?.value||'',
    event:document.getElementById('audit_event')?.value||'',
    server:document.getElementById('audit_server')?.value||'',
    door:document.getElementById('audit_door')?.value||'',
    rfid:document.getElementById('audit_rfid')?.value||'',
    cctv:document.getElementById('audit_cctv')?.value||'',
    executive_order:document.getElementById('audit_eo')?.value||'',
    ert:document.getElementById('audit_ert')?.value||'',
    status:document.getElementById('audit_status')?.value||'active'
  };
  const qs=new URLSearchParams(Object.fromEntries(Object.entries(q).filter(([k,v])=>v))).toString();
  const rows=await api('/audit_logs'+(qs?'?'+qs:''));
  $('#view').innerHTML=`<div class="card"><h3>v14.12 Audit Log Management</h3><div class="form">
    <input id="audit_user" placeholder="User" value="${esc(q.user)}">
    <input id="audit_role" placeholder="Role" value="${esc(q.role)}">
    ${auditClearanceSelect(q.clearance)}
    <select id="audit_status"><option value="active" ${q.status==='active'?'selected':''}>Active / Reviewed</option><option value="OPEN" ${q.status==='OPEN'?'selected':''}>Open Only</option><option value="ACKNOWLEDGED" ${q.status==='ACKNOWLEDGED'?'selected':''}>Acknowledged</option><option value="ARCHIVED" ${q.status==='ARCHIVED'?'selected':''}>Archive</option><option value="ALL" ${q.status==='ALL'?'selected':''}>All Except Deleted</option><option value="DELETED" ${q.status==='DELETED'?'selected':''}>Deleted Markers</option></select>
    <input id="audit_event" placeholder="Event Type / Action" value="${esc(q.event)}">
    <input id="audit_server" placeholder="Server ID / Name" value="${esc(q.server)}">
    <input id="audit_door" placeholder="Door ID / Name" value="${esc(q.door)}">
    <input id="audit_rfid" placeholder="RFID Card UID" value="${esc(q.rfid)}">
    <input id="audit_cctv" placeholder="CCTV Event / Camera" value="${esc(q.cctv)}">
    <input id="audit_eo" placeholder="Executive Order" value="${esc(q.executive_order)}">
    <input id="audit_ert" placeholder="ERT Event" value="${esc(q.ert)}">
  </div><div class="toolbar">
    <button onclick="auditPanel()">Apply Filters</button><button onclick="show('audit_logs')">Reset</button>
    <button onclick="auditClearSelected()">Clear Selected</button><button onclick="auditArchiveSelected()">Archive Selected</button>
    <button onclick="auditClearAll()">Clear All Open</button><button onclick="auditArchiveAll()">Archive All Active</button>
    <button class="danger" onclick="auditDeleteArchived()">CEO Delete Archived</button>
  </div><p>Clear marks logs as <b>ACKNOWLEDGED</b>. Archive removes them from active view while keeping searchable history. Delete archived marks archived records as deleted and is CEO/Purple only.</p></div>
  ${renderAuditTable(rows)}`;
}
function renderAuditTable(rows){
  if(!rows.length)return '<div class="card">No audit logs match this filter.</div>';
  const cols=['id','audit_status','actor_name','actor_email','actor_role','actor_clearance','actor_clearance_level','event_type','entity_type','entity_id','action','details','reviewed_by','reviewed_at','archived_by','archived_at','created'];
  return `<table><thead><tr><th><input type="checkbox" onchange="document.querySelectorAll('.auditPick').forEach(c=>c.checked=this.checked)"></th>${cols.map(c=>`<th>${c}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr><td><input class="auditPick" type="checkbox" value="${r.id}"></td>${cols.map(c=>`<td>${badge(r[c],c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
function selectedAuditIds(){return Array.from(document.querySelectorAll('.auditPick:checked')).map(x=>Number(x.value)).filter(Boolean)}
async function auditClearSelected(){let ids=selectedAuditIds(); if(!ids.length)return toast('Select audit logs first'); await api('/audit_logs/selected/clear',{method:'POST',body:JSON.stringify({ids})}); toast('Audit logs cleared'); auditPanel(); updateBadges?.()}
async function auditArchiveSelected(){let ids=selectedAuditIds(); if(!ids.length)return toast('Select audit logs first'); await api('/audit_logs/selected/archive',{method:'POST',body:JSON.stringify({ids})}); toast('Audit logs archived'); auditPanel(); updateBadges?.()}
async function auditClearAll(){if(!confirm('Clear all open audit logs? They will be acknowledged, not deleted.'))return; await api('/audit_logs/all/clear',{method:'POST',body:'{}'}); toast('Open audit logs cleared'); auditPanel(); updateBadges?.()}
async function auditArchiveAll(){if(!confirm('Archive all active/acknowledged audit logs?'))return; await api('/audit_logs/all/archive',{method:'POST',body:'{}'}); toast('Audit logs archived'); auditPanel(); updateBadges?.()}
async function auditDeleteArchived(){if(!confirm('CEO only: mark all archived audit logs as deleted?'))return; await api('/audit_logs/delete_archived',{method:'POST',body:'{}'}); toast('Archived logs deleted from active/archive views'); auditPanel(); updateBadges?.()}
function auditClearanceSelect(val=''){
  return `<select id="audit_clearance"><option value="">Any Clearance</option>${['Green','Yellow','Red','Purple'].map(c=>`<option value="${c}" ${c===val?'selected':''}>${c}</option>`).join('')}</select>`
}

async function dashboard(){let [servers,doors,users,inventory,alerts,agents]=await Promise.all([api('/servers'),api('/doors'),api('/users').catch(()=>[]),api('/inventory'),api('/alerts'),api('/agent_hosts').catch(()=>[])]);$('#view').innerHTML=`${clearanceCards()}<div class="grid">${kpi('Servers',servers.length,'warn')}${kpi('Agents',agents.length,'good')}${kpi('RFID Doors',doors.length)}${kpi('Users',users.length,'purple')}${kpi('Inventory Assets',inventory.length)}${kpi('Open Alerts',alerts.filter(a=>a.status!=='Closed').length,'bad')}</div><br><div class="grid"><div class="card"><h3>CEO Master Controls</h3><button class="danger" onclick="ceoLockdown()">ERT Code Red Lockdown</button><button onclick="ceoCodePurple()">ERT Code Purple ISP/WAN Isolation</button><button onclick="monitorCheck()">Run Server/System Check</button><button onclick="backup()">Export Backup JSON</button></div><div class="card"><h3>Enterprise v10</h3><p>Server power command queue, monitored-system client hooks, per-user module visibility, advanced email inbox, inventory CRUD, RFID per-door rules, and webhook rules.</p></div></div>`}
async function servers(){let rows=await api('/servers');$('#view').innerHTML=`<div class="toolbar"><button onclick="monitorCheck()">Run TCP Check</button></div><h3>Add Server/System to Monitor</h3><div class="form"><input id="name" placeholder="DPN-###"><input id="host" placeholder="IP/Host"><input id="port" placeholder="Port" value="80"><input id="agent_id" placeholder="Agent ID from client app"><input id="role" placeholder="Role">${clearanceSelect('clearance_required','Purple')}<input id="status" placeholder="Status"><input id="notes" placeholder="Notes"></div><button onclick="addServer()">Add Server</button><h3>Server Power Controls</h3>${renderTable(rows,['id','name','host','port','agent_id','role','clearance_required','status','power_state','cpu','ram','latency_ms','last_check'],'server')}`}
async function agents(){let rows=await api('/agent_hosts');$('#view').innerHTML=`<div class="card"><h3>Monitored-System Client Application</h3><p>Install <b>agents/dpn_server_client_v10.py</b> on each monitored server. It reports CPU/RAM/disk and polls queued restart/shutdown/start commands.</p><pre>python agents/dpn_server_client_v10.py --server http://YOUR-DPN-CONTROL:8080 --agent-id DPN-118 --key DPN-AGENT-CHANGE-ME</pre></div>${renderTable(rows,['agent_id','hostname','ip','os','version','status','cpu','ram','disk','uptime','services','last_seen'],'')}`}
async function integrations(){let [ints,rules,cmds]=await Promise.all([api('/integrations'),api('/webhook_rules'),api('/agent_commands')]);$('#view').innerHTML=`<h3>Advanced Webhook Receiver</h3><div class="card"><p>Send POST alerts to <b>/api/webhook/SOURCE</b> with header <b>X-DPN-Agent-Key</b>. Critical/High events become alerts automatically.</p><pre>{"type":"ups","severity":"Critical","title":"UPS Battery Low","message":"Runtime under threshold"}</pre></div><h3>Webhook Rules</h3>${renderTable(rules,['name','source','event_type','min_severity','action','enabled','created'],'delete')}<h3>Integrations</h3>${renderTable(ints,['name','type','endpoint','api_key','status','notes','created'],'')}<h3>Queued Agent Commands</h3>${renderTable(cmds,['agent_id','server_id','command','status','issued_by','result','created','completed'],'')}`}
async function inventoryPanel(){let rows=await api('/inventory');$('#view').innerHTML=`<h3>Add / Remove / Assign Inventory</h3><div class="form"><input id="asset_tag" placeholder="Asset Tag"><input id="name" placeholder="Name"><input id="category" placeholder="Category"><input id="serial" placeholder="Serial"><input id="assigned_to" placeholder="Assigned To"><input id="location" placeholder="Location"><input id="quantity" type="number" value="1" placeholder="Qty"><input id="vendor" placeholder="Vendor"><input id="purchase_date" placeholder="Purchase Date"><input id="warranty_date" placeholder="Warranty Date">${clearanceSelect('clearance_required','Yellow')}<input id="status" placeholder="Status"><input id="notes" placeholder="Notes"></div><button onclick="addInventory()">Add Asset</button>${renderTable(rows,['id','asset_tag','name','category','serial','quantity','assigned_to','location','vendor','purchase_date','warranty_date','clearance_required','status','notes'],'inventory')}`}
async function doors(){let rows=await api('/doors');let cards=rows.map(r=>`<div class="card"><div class="sectionTitle"><b>${esc(r.name)}</b>${clearanceBadge(r.clearance_required)}</div><p>ID ${r.id} • State: ${badge(r.state)}</p><button onclick="doorCommand(${r.id},'lock')">Lock</button><button onclick="doorCommand(${r.id},'unlock')">Unlock</button><button onclick="doorCommand(${r.id},'secure')">Secure</button><button class="danger" onclick="removeDoor(${r.id},'${esc(r.name)}')">Remove Door</button></div>`).join('');$('#view').innerHTML=`<div class="grid">${cards}</div><h3>Add RFID Door</h3><div class="form"><input id="name" placeholder="Door Name"><input id="controller_url" placeholder="Controller URL optional">${clearanceSelect('clearance_required','Red')}<input id="state" value="Secured"><input id="status" value="Online"></div><button onclick="addDoor()">Add Door</button><h3>RFID Test Scan</h3><div class="form"><input id="card_uid" placeholder="Card UID"><input id="door_id" placeholder="Door ID"></div><button onclick="rfidScan()">Run RFID Scan</button><h3>RFID Door Records</h3>${renderTable(rows,['id','name','clearance_required','state','status','last_event'],'delete')}`}
async function rfidCards(){let [rows,access,doors]=await Promise.all([api('/rfid_cards'),api('/rfid_access'),api('/doors')]);window._doors=doors;$('#view').innerHTML=`<h3>Issue RFID Card</h3><div class="form"><input id="card_uid" placeholder="Card UID"><input id="assigned_user_id" placeholder="User ID">${clearanceSelect('clearance','Green')}<input id="status" value="Active"></div><button onclick="addRfidCard()">Issue Card</button><h3>Card Door Permissions</h3>${renderTable(access,['card_uid','door_id','allow','notes','created'],'delete')}<h3>RFID Cards</h3>${renderTable(rows,['id','card_uid','assigned_user_id','clearance','status','issued'],'rfid')}`}
async function usersPanel(){let rows=await api('/users');$('#view').innerHTML=`<h3>Add User / Clearance Control</h3><div class="form"><input id="name" placeholder="Name"><input id="role" placeholder="Role">${clearanceSelect('clearance','Green')}<input id="email" placeholder="Email"><input id="extension" placeholder="Extension"><input id="rfid" placeholder="RFID"><input id="password" placeholder="Password"><input id="permissions_json" placeholder='Permissions JSON, optional'></div><button onclick="addUser()">Add User</button>${renderTable(rows,['id','name','role','clearance','email','extension','rfid','status','is_ceo','permissions_json'],'user')}`}
function clearanceMatrix(){$('#view').innerHTML=`${clearanceCards()}<div class="card"><h3>Software Permission Model</h3><p>CEO/Purple can control everything. Other users are filtered by clearance and optional permissions JSON.</p><pre>{"servers":{"view":true},"inventory":{"view":true,"add":true,"edit":true},"emails":{"view":true,"send":true}}</pre></div>`}
async function emailPanel(tab='inbox'){let rows=await api(tab==='sent'?'/emails/sent':'/emails/inbox');$('#view').innerHTML=`<div class="toolbar"><button onclick="emailPanel('inbox')">Inbox</button><button onclick="emailPanel('sent')">Sent</button><button onclick="emailPanel('compose')">Compose</button></div>${tab==='compose'?composeEmail():renderTable(rows,['id','sender','recipient','subject','priority','clearance_required','folder','is_read','status','created'],'')}`}
function composeEmail(){return `<div class="card"><h3>Compose Company Email</h3><input id="recipient" placeholder="Recipient"><input id="subject" placeholder="Subject"><select id="priority"><option>Normal</option><option>High</option><option>Critical</option></select>${clearanceSelect('clearance_required','Yellow')}<textarea id="body" rows="10" placeholder="Message"></textarea><button onclick="sendMail()">Send / Log Email</button><p>SMTP live sending can be enabled using DPN_SMTP_HOST, DPN_SMTP_USER, and DPN_SMTP_PASS.</p></div>`}
async function post(path,obj){await api(path,{method:'POST',body:JSON.stringify(obj)});toast('Saved');show(current)}
async function addServer(){let obj={};['name','host','port','agent_id','role','clearance_required','status','notes'].forEach(f=>obj[f]=$('#'+f).value);obj.port=Number(obj.port||80);post('/servers',obj)}
async function addDoor(){post('/doors',{name:$('#name').value,controller_url:$('#controller_url').value,clearance_required:$('#clearance_required').value,state:$('#state').value,status:$('#status').value})}
async function addInventory(){let obj={};['asset_tag','name','category','serial','assigned_to','location','quantity','vendor','purchase_date','warranty_date','clearance_required','status','notes'].forEach(f=>obj[f]=$('#'+f).value);obj.quantity=Number(obj.quantity||1);post('/inventory',obj)}
async function addUser(){let obj={};['name','role','clearance','email','extension','rfid','password','permissions_json'].forEach(f=>obj[f]=$('#'+f).value);post('/users',obj)}
async function addRfidCard(){post('/rfid_cards',{card_uid:$('#card_uid').value,assigned_user_id:Number($('#assigned_user_id').value||0),clearance:$('#clearance').value,status:$('#status').value})}
async function del(table,id){if(!confirm('Delete this record?'))return;await api('/'+table+'/'+id,{method:'DELETE'});toast('Deleted');show(current)}
async function removeCctv(id,name=''){if(!confirm('Remove CCTV camera '+(name||('#'+id))+' from the system?'))return;await api('/cctv_cameras/'+id,{method:'DELETE'});toast('CCTV camera removed');show('cctv')}
async function removeDoor(id,name=''){if(!confirm('Remove RFID door '+(name||('#'+id))+' from the system?'))return;await api('/doors/'+id,{method:'DELETE'});toast('RFID door removed');show('doors')}

async function editInventory(id){let qty=prompt('New quantity?'); if(qty===null)return; let status=prompt('New status?')||'Operational'; await api('/inventory/'+id+'/update',{method:'POST',body:JSON.stringify({quantity:Number(qty),status})});toast('Inventory updated');show('inventory')}
async function permEditor(id){let txt=prompt('Permissions JSON for this user:', '{"inventory":{"view":true,"add":true,"edit":true},"emails":{"view":true,"send":true}}'); if(!txt)return; await api('/users/'+id+'/permissions',{method:'POST',body:txt});toast('Permissions updated');show('users')}
async function rfidAccess(card_uid){let door_id=prompt('Door ID to allow for '+card_uid); if(!door_id)return; await api('/rfid/access',{method:'POST',body:JSON.stringify({card_uid,door_id:Number(door_id),allow:1,notes:'Dashboard permission'})});toast('Door access added');show('rfid_cards')}
async function power(id,command){if(!confirm(command.toUpperCase()+' server? This queues a command to the monitored-system client.'))return;let r=await api('/servers/'+id+'/power',{method:'POST',body:JSON.stringify({command})});toast(r.message);show('servers')}
async function monitorCheck(){let r=await api('/monitor/check',{method:'POST'});toast('Checked '+r.length+' systems');show(current)}
async function ceoLockdown(){if(!confirm('Activate CEO ERT Code Red Lockdown?'))return;let r=await api('/ceo/lockdown',{method:'POST'});toast(r.message);show('dashboard')}
async function ceoCodePurple(){let r=await api('/ceo/code-purple',{method:'POST'});toast(r.message);show('alerts')}
async function revokeUser(id){if(!confirm('Revoke this user?'))return;await api('/ceo/revoke/'+id,{method:'POST'});toast('User revoked');show('users')}
async function rfidScan(){await api('/rfid/scan',{method:'POST',body:JSON.stringify({card_uid:$('#card_uid').value,door_id:Number($('#door_id').value)})});toast('RFID scan processed');show('doors')}
async function doorCommand(id,command){await api('/doors/'+id+'/command',{method:'POST',body:JSON.stringify({command})});toast('Door '+command+' sent');show('doors')}
async function sendMail(){await api('/email/send',{method:'POST',body:JSON.stringify({recipient:$('#recipient').value,subject:$('#subject').value,body:$('#body').value,clearance_required:$('#clearance_required').value,priority:$('#priority').value})});toast('Email sent/logged');emailPanel('sent')}
async function backup(){let data=await api('/backup');let blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='dpn-backup-'+Date.now()+'.json';a.click();URL.revokeObjectURL(a.href)}

/* ===== DPN v11 Enterprise Control Overrides ===== */
const PERMISSION_MATRIX={
  dashboard:['view'],servers:['view','add','edit','delete','power','configure'],agent_hosts:['view'],integrations:['view','add','edit','delete'],doors:['view','add','edit','delete','lock','unlock'],rfid_cards:['view','add','edit','delete'],rfid_access:['view','edit'],inventory:['view','add','edit','delete','assign'],emails:['view','send','delete'],alerts:['view','close'],audit_logs:['view'],webhook_events:['view'],webhook_rules:['view','add','edit','delete'],cctv_cameras:['view','add','edit','delete','control'],cctv_events:['view']
};
function checkbox(name,label,checked=false){return `<label class="check"><input type="checkbox" name="${esc(name)}" ${checked?'checked':''}> ${esc(label)}</label>`}
function permissionChecklist(id='permBox',current={}){return `<div id="${id}" class="permGrid">${Object.entries(PERMISSION_MATRIX).map(([mod,acts])=>`<div class="permCard"><b>${mod.replaceAll('_',' ')}</b>${acts.map(a=>checkbox(`${mod}.${a}`,a,!!(current[mod]&&current[mod][a]))).join('')}</div>`).join('')}</div>`}
function readPermissionChecklist(id='permBox'){let out={};document.querySelectorAll(`#${id} input[type=checkbox]`).forEach(cb=>{let [m,a]=cb.name.split('.');out[m]=out[m]||{};out[m][a]=cb.checked});return out}
function doorChecklist(doors,allowed=[]){let set=new Set(allowed.map(x=>String(x.door_id)));return `<div id="doorPermBox" class="permGrid">${doors.map(d=>`<div class="permCard"><b>${esc(d.name)}</b><span>${clearanceBadge(d.clearance_required)}</span>${checkbox('door.'+d.id,'Allow this card',set.has(String(d.id)))}</div>`).join('')}</div>`}
function readDoorChecklist(){let ids=[];document.querySelectorAll('#doorPermBox input[type=checkbox]').forEach(cb=>{if(cb.checked)ids.push(Number(cb.name.split('.')[1]))});return ids}
const oldShow=show;
show=async function(name){current=name;{const t=$('#title'); if(t) t.textContent=name.replaceAll('_',' ').toUpperCase();}try{ if(name==='dashboard')return dashboardV11(); if(name==='servers')return serversV11(); if(name==='users')return usersPanelV11(); if(name==='rfid_cards')return rfidCardsV11(); if(name==='inventory')return inventoryPanelV11(); if(name==='email')return emailPanelV11('inbox'); if(name==='cctv')return cctvPanel(); return oldShow(name);}catch(e){$('#view').innerHTML=`<div class="card bad">${esc(e.message)}</div>`}}
async function dashboardV11(){let [servers,doors,users,inventory,alerts,agents,cams]=await Promise.all([api('/servers'),api('/doors'),api('/users').catch(()=>[]),api('/inventory'),api('/alerts'),api('/agent_hosts').catch(()=>[]),api('/cctv_cameras').catch(()=>[])]);$('#view').innerHTML=`${clearanceCards()}<div class="grid">${kpi('Servers',servers.length,'warn')}${kpi('Live Agents',agents.filter(a=>a.status==='Online').length,'good')}${kpi('RFID Doors',doors.length)}${kpi('CCTV Cameras',cams.length,'purple')}${kpi('Users',users.length,'purple')}${kpi('Inventory Assets',inventory.length)}${kpi('Open Alerts',alerts.filter(a=>a.status!=='Closed').length,'bad')}</div><br><div class="grid"><div class="card"><h3>CEO Command Center</h3><button class="danger" onclick="ceoLockdown()">ERT Code Red Lockdown</button><button onclick="ceoCodePurple()">ERT Code Purple ISP/WAN Isolation</button><button onclick="monitorCheck()">Run Server/System Check</button><button onclick="allCctv('record_on')">Enable All CCTV Recording</button><button onclick="allCctv('record_off')">Disable All CCTV Recording</button><button onclick="backup()">Export Full Backup</button></div><div class="card"><h3>Overall Control</h3><p>v13 adds checklist permissions, live monitor configuration, RFID per-door checklists, clickable inventory details, cleaner email, advanced CCTV, and command controls.</p><div class="miniList"><span>Server commands queue to the monitored-system client.</span><span>CCTV can receive webhook events.</span><span>RFID access can be assigned per card and per door.</span></div></div></div><h3>Critical Alerts</h3>${renderTable(alerts.slice(0,8),['source','severity','title','status','created'],'')}`}
async function serversV11(){let rows=await api('/servers');$('#view').innerHTML=`<div class="toolbar"><button onclick="monitorCheck()">Run TCP Check</button></div><h3>Add Server/System to Monitor</h3><div class="form"><input id="name" placeholder="DPN-###"><input id="host" placeholder="IP/Host"><input id="port" placeholder="Port" value="80"><input id="agent_id" placeholder="Agent ID from client app"><select id="monitor_protocol"><option>agent</option><option>tcp</option><option>http</option><option>snmp</option></select><input id="monitor_endpoint" placeholder="Live endpoint /health optional"><input id="api_key" placeholder="Server API Key optional"><input id="check_interval" type="number" value="30" placeholder="Check interval seconds"><input id="cpu_warn" type="number" value="85" placeholder="CPU warning %"><input id="ram_warn" type="number" value="85" placeholder="RAM warning %"><input id="disk_warn" type="number" value="90" placeholder="Disk warning %"><input id="role" placeholder="Role">${clearanceSelect('clearance_required','Purple')}<input id="status" placeholder="Status"><input id="notes" placeholder="Notes"></div><button onclick="addServerV11()">Add Monitored Server</button><div class="card"><h3>Monitored-System Client Setup</h3><p>Install the client on each monitored system and use the same Agent ID configured below.</p><pre>python agents/dpn_server_client_v10.py --server http://YOUR-DPN-CONTROL:8080 --agent-id DPN-118 --key DPN-AGENT-CHANGE-ME</pre></div>${renderTable(rows,['id','name','host','port','agent_id','monitor_protocol','monitor_endpoint','live_enabled','cpu','ram','latency_ms','power_state','clearance_required','status','last_check'],'serverV11')}`}
const oldActionsFor=actionsFor;
actionsFor=function(r,action){if(action==='serverV11')return `<button onclick="serverConfig(${r.id})">Config</button><button onclick="power(${r.id},'restart')">Restart</button><button class="danger" onclick="power(${r.id},'shutdown')">Shutdown</button><button onclick="power(${r.id},'start')">Start</button><button class="danger" onclick="del('servers',${r.id})">Delete</button>`; if(action==='inventoryV11')return `<button onclick="viewInventory(${r.id})">View/Edit</button><button class="danger" onclick="del('inventory',${r.id})">Remove</button>`; return oldActionsFor(r,action)}
async function addServerV11(){let obj={};['name','host','port','agent_id','monitor_protocol','monitor_endpoint','api_key','check_interval','cpu_warn','ram_warn','disk_warn','role','clearance_required','status','notes'].forEach(f=>obj[f]=$('#'+f).value);obj.port=Number(obj.port||80);obj.live_enabled=1;post('/servers',obj)}
async function serverConfig(id){let rows=await api('/servers');let r=rows.find(x=>x.id===id); if(!r)return; $('#view').innerHTML=`<button onclick="show('servers')">Back to Servers</button><div class="card"><h3>Live Data Configuration: ${esc(r.name)}</h3><div class="form"><input id="host" value="${esc(r.host)}" placeholder="IP/Host"><input id="port" value="${esc(r.port)}"><input id="agent_id" value="${esc(r.agent_id||r.name)}"><select id="monitor_protocol">${['agent','tcp','http','snmp'].map(p=>`<option ${p===(r.monitor_protocol||'agent')?'selected':''}>${p}</option>`).join('')}</select><input id="monitor_endpoint" value="${esc(r.monitor_endpoint||'')}" placeholder="/health or URL"><input id="api_key" value="${esc(r.api_key||'')}" placeholder="API key"><input id="check_interval" type="number" value="${esc(r.check_interval||30)}"><input id="cpu_warn" type="number" value="${esc(r.cpu_warn||85)}"><input id="ram_warn" type="number" value="${esc(r.ram_warn||85)}"><input id="disk_warn" type="number" value="${esc(r.disk_warn||90)}"><select id="live_enabled"><option value="1" ${r.live_enabled!=0?'selected':''}>Live Enabled</option><option value="0" ${r.live_enabled==0?'selected':''}>Disabled</option></select><input id="notes" value="${esc(r.notes||'')}" placeholder="Notes"></div><button onclick="saveServerConfig(${id})">Save Server Configuration</button></div>`}
async function saveServerConfig(id){let obj={};['host','port','agent_id','monitor_protocol','monitor_endpoint','api_key','check_interval','cpu_warn','ram_warn','disk_warn','live_enabled','notes'].forEach(f=>obj[f]=$('#'+f).value);await api('/servers/'+id+'/config',{method:'POST',body:JSON.stringify(obj)});toast('Server live configuration saved');show('servers')}
async function usersPanelV11(){let rows=await api('/users');$('#view').innerHTML=`<h3>Add User / Clearance Control</h3><div class="form"><input id="name" placeholder="Name"><input id="role" placeholder="Role">${clearanceSelect('clearance','Green')}<input id="email" placeholder="Email"><input id="extension" placeholder="Extension"><input id="rfid" placeholder="RFID"><input id="password" placeholder="Password"></div><h3>Permission Checklist</h3>${permissionChecklist('newPermBox')}<button onclick="addUserV11()">Add User With Permissions</button>${renderTable(rows,['id','name','role','clearance','email','extension','rfid','status','is_ceo'],'user')}`}
async function addUserV11(){let obj={};['name','role','clearance','email','extension','rfid','password'].forEach(f=>obj[f]=$('#'+f).value);obj.permissions_json=JSON.stringify(readPermissionChecklist('newPermBox'));post('/users',obj)}
async function permEditor(id){let rows=await api('/users');let u=rows.find(x=>x.id===id);let curr={};try{curr=JSON.parse(u.permissions_json||'{}')}catch(e){} $('#view').innerHTML=`<button onclick="show('users')">Back to Users</button><div class="card"><h3>Checklist Permissions for ${esc(u.name)}</h3><p>${esc(u.role)} • ${clearanceBadge(u.clearance)}</p>${permissionChecklist('permBox',curr)}<button onclick="savePerms(${id})">Save Permission Checklist</button></div>`}
async function savePerms(id){await api('/users/'+id+'/permissions',{method:'POST',body:JSON.stringify({permissions:readPermissionChecklist('permBox')})});toast('Permissions saved');show('users')}
async function rfidCardsV11(){let [rows,access,doors]=await Promise.all([api('/rfid_cards'),api('/rfid_access'),api('/doors')]);$('#view').innerHTML=`<h3>Issue RFID Card</h3><div class="form"><input id="card_uid" placeholder="Card UID"><input id="assigned_user_id" placeholder="User ID">${clearanceSelect('clearance','Green')}<input id="status" value="Active"></div><button onclick="addRfidCard()">Issue Card</button><h3>RFID Cards</h3>${renderTable(rows,['id','card_uid','assigned_user_id','clearance','status','issued'],'rfid')}<h3>Existing Door Access Rules</h3>${renderTable(access,['card_uid','door_id','allow','notes','created'],'delete')}`}
async function rfidAccess(card_uid){let [doors,access]=await Promise.all([api('/doors'),api('/rfid_access')]);let allowed=access.filter(x=>x.card_uid===card_uid&&x.allow);$('#view').innerHTML=`<button onclick="show('rfid_cards')">Back to RFID Cards</button><div class="card"><h3>Door Access Checklist: ${esc(card_uid)}</h3>${doorChecklist(doors,allowed)}<button onclick="saveRfidDoorChecklist('${esc(card_uid)}')">Save Door Access Checklist</button></div>`}
async function saveRfidDoorChecklist(card_uid){let [doors]=await Promise.all([api('/doors')]);let ids=readDoorChecklist();for(let d of doors){await api('/rfid/access',{method:'POST',body:JSON.stringify({card_uid,door_id:d.id,allow:ids.includes(d.id)?1:0,notes:'Checklist permission'})})}toast('RFID door permissions saved');show('rfid_cards')}
async function inventoryPanelV11(){let rows=await api('/inventory');$('#view').innerHTML=`<h3>Advanced Inventory</h3><div class="form"><input id="asset_tag" placeholder="Asset Tag"><input id="name" placeholder="Name"><input id="category" placeholder="Category"><input id="serial" placeholder="Serial"><input id="assigned_to" placeholder="Assigned To"><input id="location" placeholder="Location"><input id="quantity" type="number" value="1"><input id="vendor" placeholder="Vendor"><input id="purchase_date" placeholder="Purchase Date"><input id="warranty_date" placeholder="Warranty Date">${clearanceSelect('clearance_required','Yellow')}<input id="status" placeholder="Status"><input id="notes" placeholder="Notes"></div><button onclick="addInventory()">Add Asset</button>${renderTable(rows,['id','asset_tag','name','category','serial','quantity','assigned_to','location','vendor','warranty_date','clearance_required','status'],'inventoryV11')}`}
async function viewInventory(id){let r=await api('/inventory/'+id);$('#view').innerHTML=`<button onclick="show('inventory')">Back to Inventory</button><div class="card"><h3>Inventory Detail: ${esc(r.asset_tag)}</h3><div class="form"><input id="asset_tag" value="${esc(r.asset_tag)}"><input id="name" value="${esc(r.name)}"><input id="category" value="${esc(r.category)}"><input id="serial" value="${esc(r.serial)}"><input id="assigned_to" value="${esc(r.assigned_to)}"><input id="location" value="${esc(r.location)}"><input id="quantity" type="number" value="${esc(r.quantity||1)}"><input id="vendor" value="${esc(r.vendor||'')}"><input id="purchase_date" value="${esc(r.purchase_date||'')}"><input id="warranty_date" value="${esc(r.warranty_date||'')}">${clearanceSelect('clearance_required',r.clearance_required||'Yellow')}<input id="status" value="${esc(r.status)}"><textarea id="notes" rows="5">${esc(r.notes)}</textarea></div><button onclick="saveInventoryDetail(${id})">Save Inventory Changes</button></div>`}
async function saveInventoryDetail(id){let obj={};['asset_tag','name','category','serial','assigned_to','location','quantity','vendor','purchase_date','warranty_date','clearance_required','status','notes'].forEach(f=>obj[f]=$('#'+f).value);await api('/inventory/'+id+'/update',{method:'POST',body:JSON.stringify(obj)});toast('Inventory item saved');show('inventory')}
async function emailPanelV11(tab='inbox'){let rows=await api(tab==='sent'?'/emails/sent':'/emails/inbox'); if(tab==='compose'){ $('#view').innerHTML=composeEmailV11(); return;} let cards=rows.map(m=>`<div class="mailRow ${m.is_read?'read':'unread'}" onclick="openMail(${m.id})"><div><b>${esc(m.subject||'(No subject)')}</b><small>${esc(m.sender)} → ${esc(m.recipient)}</small></div><div>${badge(m.priority)} ${clearanceBadge(m.clearance_required)}</div><small>${esc(m.created)}</small></div>`).join('')||'<div class="card">No messages.</div>';$('#view').innerHTML=`<div class="mailShell"><div class="mailSide"><button onclick="emailPanelV11('inbox')">Inbox</button><button onclick="emailPanelV11('sent')">Sent</button><button onclick="emailPanelV11('compose')">Compose</button></div><div class="mailList">${cards}</div></div>`}
function composeEmailV11(){return `<div class="mailCompose card"><h3>Compose Company Email</h3><div class="form"><input id="recipient" placeholder="To"><input id="subject" placeholder="Subject"><select id="priority"><option>Normal</option><option>High</option><option>Critical</option></select>${clearanceSelect('clearance_required','Yellow')}</div><textarea id="body" rows="14" placeholder="Write company email here..."></textarea><button onclick="sendMail()">Send / Log Email</button><p>For live SMTP: set DPN_SMTP_HOST, DPN_SMTP_USER, and DPN_SMTP_PASS before running.</p></div>`}
async function openMail(id){let rows=[...(await api('/emails/inbox')),...(await api('/emails/sent'))];let m=rows.find(x=>x.id===id); if(!m)return; await api('/emails/'+id+'/read',{method:'POST'}).catch(()=>{}); $('#view').innerHTML=`<button onclick="show('email')">Back to Email</button><div class="card"><h3>${esc(m.subject)}</h3><p><b>From:</b> ${esc(m.sender)}<br><b>To:</b> ${esc(m.recipient)}<br><b>Priority:</b> ${badge(m.priority)} ${clearanceBadge(m.clearance_required)}<br><b>Date:</b> ${esc(m.created)}</p><hr><pre class="mailBody">${esc(m.body)}</pre></div>`}
async function cctvPanel(){let [cams,events]=await Promise.all([api('/cctv_cameras'),api('/cctv_events').catch(()=>[])]);let cards=cams.map(c=>`<div class="card cam"><div class="sectionTitle"><b>${esc(c.name)}</b>${clearanceBadge(c.clearance_required)}</div><div class="cameraView">NO LIVE VIDEO<br><small>${esc(c.stream_url||'Configure RTSP/HTTP stream')}</small></div><p>${esc(c.location)} • Channel ${esc(c.nvr_channel)} • ${badge(c.status)} • Recording: ${badge(c.recording)}</p><button onclick="cctvCommand(${c.id},'record_on')">Record On</button><button onclick="cctvCommand(${c.id},'record_off')">Record Off</button><button onclick="cctvCommand(${c.id},'enable')">Enable</button><button class="danger" onclick="cctvCommand(${c.id},'disable')">Disable</button><button class="danger" onclick="removeCctv(${c.id},'${esc(c.name)}')">Remove Camera</button></div>`).join('');$('#view').innerHTML=`<h3>CCTV Security System</h3><div class="grid">${cards}</div><h3>Add Camera / NVR Channel</h3><div class="form"><input id="name" placeholder="Camera Name"><input id="location" placeholder="Location"><input id="stream_url" placeholder="RTSP/HTTP Stream URL"><input id="nvr_channel" placeholder="NVR Channel"><input id="status" value="Online"><input id="recording" value="Enabled"><input id="motion_status" value="Clear">${clearanceSelect('clearance_required','Red')}<input id="notes" placeholder="Notes"></div><button onclick="addCctv()">Add CCTV Camera</button><h3>CCTV Camera Records</h3>${renderTable(cams,['id','name','location','nvr_channel','status','recording','clearance_required'],'cctvDelete')}<h3>CCTV Events</h3>${renderTable(events,['camera_id','event_type','severity','message','clip_url','status','created'],'')}`}
async function addCctv(){let obj={};['name','location','stream_url','nvr_channel','status','recording','motion_status','clearance_required','notes'].forEach(f=>obj[f]=$('#'+f).value);post('/cctv_cameras',obj)}
async function cctvCommand(id,command){await api('/cctv/'+id+'/command',{method:'POST',body:JSON.stringify({command})});toast('CCTV '+command);show('cctv')}
async function allCctv(command){let cams=await api('/cctv_cameras');for(let c of cams){await api('/cctv/'+c.id+'/command',{method:'POST',body:JSON.stringify({command})})}toast('All CCTV command complete');show('dashboard')}


/* ===== DPN v13 SOC/NOC Header Upgrade ===== */
function renderSocUser(){
  const c=me?.clearance||'Purple';
  const box=$('#me');
  if(!box) return;
  box.innerHTML=`<div class="userLine"><span class="userClearanceDot ${clearanceClass(c)}"></span><div><b>${esc(me?.name||'CEO')}</b><small>${esc(me?.role||'Chief Executive Officer')} • ${clearanceBadge(c)}</small></div></div>`;
}
async function updateHeaderStatus(){
  if(!token) return;
  try{
    const [servers,alerts]=await Promise.all([api('/servers').catch(()=>[]),api('/alerts').catch(()=>[])]);
    const counts={Purple:0,Red:0,Yellow:0,Green:0};
    servers.forEach(s=>{let c=s.clearance_required||s.clearance||'Green'; counts[c]=(counts[c]||0)+1;});
    const ids={Purple:'purpleCount',Red:'redCount',Yellow:'yellowCount',Green:'greenCount'};
    Object.entries(ids).forEach(([k,id])=>{const el=document.getElementById(id); if(el) el.textContent=counts[k]||0;});
    const open=alerts.filter(a=>String(a.status||'Open').toLowerCase()!=='closed').length;
    const badge=document.getElementById('alertBadge'); if(badge) badge.textContent=open;
    await updateSectionBadges().catch(()=>{});
  }catch(e){}
}
async function refreshAll(){await updateHeaderStatus();show(current)}
const SEARCH_MODULES=[
  {name:'Employees',path:'/users',show:'users',fields:['name','role','clearance','email','extension','rfid','status']},
  {name:'Servers',path:'/servers',show:'servers',fields:['name','host','agent_id','role','status','power_state','clearance_required']},
  {name:'RFID Cards',path:'/rfid_cards',show:'rfid_cards',fields:['card_uid','assigned_user_id','clearance','status']},
  {name:'Inventory',path:'/inventory',show:'inventory',fields:['asset_tag','name','category','serial','assigned_to','location','status','vendor']},
  {name:'Emails',path:'/emails/inbox',show:'email',fields:['sender','recipient','subject','priority','clearance_required','status']},
  {name:'Company Documents',path:'/company_documents',show:'company_documents',fields:['title','category','filename','description','clearance_required','version','uploaded_by']},
  {name:'CCTV Cameras',path:'/cctv_cameras',show:'cctv',fields:['name','location','stream_url','nvr_channel','status','recording','clearance_required']}
];
let searchTimer=null;
function globalSearch(q){
  clearTimeout(searchTimer);
  const panel=document.getElementById('searchResults');
  if(!panel) return;
  q=String(q||'').trim().toLowerCase();
  if(q.length<2){panel.classList.add('hidden');panel.innerHTML='';return;}
  panel.classList.remove('hidden');panel.innerHTML='<div class="searchGroup">Searching DPN records...</div>';
  searchTimer=setTimeout(()=>runGlobalSearch(q),180);
}
async function runGlobalSearch(q){
  const panel=document.getElementById('searchResults');
  let html='';
  for(const mod of SEARCH_MODULES){
    let rows=[]; try{rows=await api(mod.path)}catch(e){rows=[]}
    const hits=rows.filter(r=>mod.fields.some(f=>String(r[f]??'').toLowerCase().includes(q))).slice(0,6);
    if(hits.length){
      html+=`<div class="searchGroup">${esc(mod.name)}</div>`;
      html+=hits.map(r=>{
        const title=r.name||r.asset_tag||r.card_uid||r.subject||r.host||('Record #'+r.id);
        const detail=mod.fields.map(f=>r[f]).filter(Boolean).slice(0,4).join(' • ');
        return `<button class="searchHit" onclick="selectSearch('${mod.show}')"><b>${esc(title)}</b><small>${esc(detail)}</small></button>`;
      }).join('');
    }
  }
  panel.innerHTML=html||'<div class="searchGroup">No matching DPN records found</div>';
}
function selectSearch(moduleName){
  const input=document.getElementById('globalSearch'); const panel=document.getElementById('searchResults');
  if(input) input.value=''; if(panel){panel.classList.add('hidden');panel.innerHTML='';}
  show(moduleName);
}
document.addEventListener('click',e=>{const wrap=document.querySelector('.searchWrap'); if(wrap&&!wrap.contains(e.target)){const p=document.getElementById('searchResults'); if(p)p.classList.add('hidden');}});
const _oldShowV13=show;
show=async function(name){await updateHeaderStatus();return _oldShowV13(name)};

/* ===== DPN v14 Command Center Enhancement ===== */
function serverStatusCard(s){
  const online=/online|operational|active|running/i.test(String(s.status||s.power_state||''));
  const state=s.power_state||s.status||'Unknown';
  return `<div class="ccServerCard ${online?'online':'offline'}">
    <div class="sectionTitle"><b>${esc(s.name||('Server #'+s.id))}</b>${clearanceBadge(s.clearance_required||s.clearance||'Red')}</div>
    <div class="ccStatusLine">${badge(state)} <small>${esc(s.host||s.agent_id||'No live host configured')}</small></div>
    <div class="ccMetrics">
      <span>CPU <b>${esc(s.cpu_percent??s.cpu??'--')}%</b></span>
      <span>RAM <b>${esc(s.ram_percent??s.memory_percent??'--')}%</b></span>
      <span>Disk <b>${esc(s.disk_percent??'--')}%</b></span>
      <span>Ping <b>${esc(s.ping_ms??'--')} ms</b></span>
    </div>
    <div class="inlineActions"><button onclick="power(${s.id},'restart')">Restart</button><button class="danger" onclick="power(${s.id},'shutdown')">Shutdown</button><button onclick="power(${s.id},'start')">Start</button></div>
    <small>Last Check-In: ${esc(s.last_checkin||s.last_seen||'Waiting for client')}</small>
  </div>`;
}
function commandDoorCard(d){
  return `<div class="ccDoorRow">
    <div><b>${esc(d.name)}</b><small>${clearanceBadge(d.clearance_required||'Red')} Last: ${esc(d.last_event||'No scan yet')}</small></div>
    <div>${badge(d.state||d.status||'Unknown')}</div>
    <div class="inlineActions"><button onclick="doorCommand(${d.id},'lock')">Lock</button><button onclick="doorCommand(${d.id},'unlock')">Unlock</button><button class="danger" onclick="doorCommand(${d.id},'secure')">Secure</button></div>
  </div>`;
}
function commandCctvCard(c){
  const label=c.stream_url?'LIVE STREAM CONFIGURED':'NO LIVE VIDEO';
  return `<div class="ccCamTile">
    <div class="cameraView compact">${label}<br><small>${esc(c.name)} • ${esc(c.location||'Unassigned')}</small></div>
    <div class="sectionTitle"><b>${esc(c.name)}</b>${badge(c.status||'Unknown')}</div>
    <small>Recording: ${esc(c.recording||'Unknown')} • Motion: ${esc(c.motion_status||'Clear')}</small>
    <div class="inlineActions"><button onclick="cctvCommand(${c.id},'record_on')">Record</button><button onclick="cctvCommand(${c.id},'snapshot')">Snapshot</button><button class="danger" onclick="cctvCommand(${c.id},'disable')">Disable</button></div>
  </div>`;
}
async function dashboardV11(){
  let [servers,doors,users,inventory,alerts,agents,cams,doorEvents,cctvEvents,audit]=await Promise.all([
    api('/servers').catch(()=>[]),api('/doors').catch(()=>[]),api('/users').catch(()=>[]),api('/inventory').catch(()=>[]),api('/alerts').catch(()=>[]),api('/agent_hosts').catch(()=>[]),api('/cctv_cameras').catch(()=>[]),api('/door_events').catch(()=>[]),api('/cctv_events').catch(()=>[]),api('/audit_logs').catch(()=>[])
  ]);
  const openAlerts=dedupeAlertsV1822(alerts);
  const onlineServers=servers.filter(s=>/online|operational|active|running/i.test(String(s.status||s.power_state||''))).length;
  const securedDoors=doors.filter(d=>/locked|secured/i.test(String(d.state||d.status||''))).length;
  const onlineCams=cams.filter(c=>/online|active/i.test(String(c.status||''))).length;
  const liveAgents=agents.filter(a=>/online|active/i.test(String(a.status||''))).length;
  const activity=[...audit.slice(0,5).map(x=>({type:'Audit',text:`${x.actor_name||x.actor||'System'} • ${x.action||x.event_type||'Event'} • ${x.entity_id||x.details||''}`,time:x.created})),...doorEvents.slice(0,4).map(x=>({type:'Door',text:`Door ${x.door_id} • ${x.card_uid||'RFID'} • ${x.decision||x.reason||'Event'}`,time:x.created})),...cctvEvents.slice(0,4).map(x=>({type:'CCTV',text:`Camera ${x.camera_id} • ${x.event_type||'Event'} • ${x.message||''}`,time:x.created}))].slice(0,10);
  $('#view').innerHTML=`
    ${clearanceCards()}
    <div class="executiveStatusBar card">
      <div><b>CEO:</b> ${esc(me?.name||'Aaron Sherk')} <span>${clearanceBadge(me?.clearance||'Purple')}</span></div>
      <div><b>Executive Override:</b> ${badge('ENABLED')}</div>
      <div><b>Servers Online:</b> ${onlineServers}/${servers.length}</div>
      <div><b>Doors Secured:</b> ${securedDoors}/${doors.length}</div>
      <div><b>Cameras Online:</b> ${onlineCams}/${cams.length}</div>
      <div><b>Alerts:</b> ${openAlerts.length}</div>
    </div>
    <div class="grid">${kpi('Servers',servers.length,'warn')}${kpi('Live Agents',liveAgents,'good')}${kpi('RFID Doors',doors.length)}${kpi('CCTV Cameras',cams.length,'purple')}${kpi('Users',users.length,'purple')}${kpi('Inventory Assets',inventory.length)}${kpi('Open Alerts',openAlerts.length,'bad')}</div>
    <div class="commandCenterGrid">
      <div class="card commandWide"><div class="sectionTitle"><h3>Server Status Command Center</h3><button onclick="commandCenterToast('Server controls are already active here.')">Inline Controls</button></div><div class="ccServerGrid">${servers.map(serverStatusCard).join('')||'<p>No servers configured.</p>'}</div></div>
      <div class="card"><div class="sectionTitle"><h3>Door Control Center</h3><button onclick="commandCenterToast('Door controls are already active here.')">Inline Controls</button></div><div class="ccDoorList">${doors.map(commandDoorCard).join('')||'<p>No doors configured.</p>'}</div><div class="inlineActions"><button class="danger" onclick="ceoLockdown()">CEO Full Lockdown</button><button onclick="commandCenterToast('Use the RFID module from the left menu for full door-rule editing.')">Door Rules Info</button></div></div>
      <div class="card"><div class="sectionTitle"><h3>CCTV Operations Window</h3><button onclick="commandCenterToast('CCTV controls are already active here.')">Inline Controls</button></div><div class="ccCctvGrid">${cams.slice(0,6).map(commandCctvCard).join('')||'<p>No CCTV cameras configured.</p>'}</div></div>
      <div class="card"><h3>Executive Operations</h3><div class="commandButtons"><button class="danger" onclick="ceoLockdown()">CEO Full Lockdown</button><button onclick="ceoCodePurple()">Code Purple ISP/WAN Isolation</button><button onclick="monitorCheck()">Run System Check</button><button onclick="allCctv('record_on')">Enable All CCTV Recording</button><button onclick="allCctv('record_off')">Disable All CCTV Recording</button><button onclick="backup()">Export Full Backup</button></div></div>
      <div class="card"><h3>Active Alerts</h3>${renderTable(openAlerts.slice(0,6),['source','severity','title','status','created'],'')}</div>
      <div class="card commandWide"><h3>Live Activity Feed</h3><div class="activityFeed">${activity.map(a=>`<div><span>${esc(a.type)}</span><b>${esc(a.text)}</b><small>${esc(a.time||'')}</small></div>`).join('')||'<p>No recent command activity.</p>'}</div></div>
    </div>`;
}


/* ===== DPN v14.1 repaired final router ===== */
async function commandCenterDashboard(){
  return dashboardV11();
}
show = async function(name){
  current=name;
  const title=document.getElementById('title');
  if(title) title.textContent=String(name).replaceAll('_',' ').toUpperCase();
  try{
    await updateHeaderStatus();
    if(name==='dashboard') return commandCenterDashboard();
    if(name==='servers') return serversV11();
    if(name==='agent_hosts') return agents();
    if(name==='integrations') return integrations();
    if(name==='doors') return doors();
    if(name==='users') return usersPanelV11();
    if(name==='rfid_cards') return rfidCardsV11();
    if(name==='clearance_matrix') return clearanceMatrix();
    if(name==='inventory') return inventoryPanelV11();
    if(name==='email') return emailPanelV11('inbox');
    if(name==='cctv') return cctvPanel();
    if(name==='alerts') return tablePanel('alerts',['source','severity','title','message','status','clearance_required','created'],false);
    if(name==='door_events') return tablePanel('door_events',['door_id','card_uid','decision','reason','created'],false);
    if(name==='webhook_events') return tablePanel('webhook_events',['source','event_type','payload','status','created'],false);
    if(name==='audit_logs') return auditPanel();
    return commandCenterDashboard();
  }catch(e){
    const view=document.getElementById('view');
    if(view) view.innerHTML=`<div class="card bad"><h3>Module Error</h3><p>${esc(e.message||e)}</p><button onclick="refreshAll()">Retry</button></div>`;
    console.error(e);
  }
};

// boot delayed until final v18.4 stability patch so only one router/timer is active.


/* ===== DPN v14.2 Command Center Inline Action Fix ===== */
function commandCenterToast(message){ toast(message || 'Command Center action available inline.'); }
async function refreshCommandCenterOnly(){
  if(current === 'dashboard'){
    await updateHeaderStatus().catch(()=>{});
    return commandCenterDashboard();
  }
  return show(current);
}

// Override action handlers so Command Center buttons do NOT route to Servers, Doors, CCTV, or Alerts.
power = async function(id,command){
  if(!confirm(command.toUpperCase()+' server? This queues a command to the monitored-system client.')) return;
  let r = await api('/servers/'+id+'/power',{method:'POST',body:JSON.stringify({command})});
  toast(r.message || ('Server '+command+' queued'));
  await refreshCommandCenterOnly();
};

doorCommand = async function(id,command){
  await api('/doors/'+id+'/command',{method:'POST',body:JSON.stringify({command})});
  toast('Door '+command+' sent');
  await refreshCommandCenterOnly();
};

cctvCommand = async function(id,command){
  await api('/cctv/'+id+'/command',{method:'POST',body:JSON.stringify({command})});
  toast('CCTV '+command+' sent');
  await refreshCommandCenterOnly();
};

allCctv = async function(command){
  let cams = await api('/cctv_cameras').catch(()=>[]);
  for(let c of cams){
    await api('/cctv/'+c.id+'/command',{method:'POST',body:JSON.stringify({command})});
  }
  toast('All CCTV command complete');
  await refreshCommandCenterOnly();
};

ceoLockdown = async function(){
  if(!confirm('Activate CEO Full Lockdown? This locks all doors and queues server/network isolation through monitored agents.')) return;
  let r = await api('/ceo/lockdown',{method:'POST'});
  toast(r.message || 'CEO lockdown activated');
  await refreshCommandCenterOnly();
};

ceoCodePurple = async function(){
  if(!confirm('Activate Code Purple ISP/WAN isolation? This queues isolate_wan to configured Gateway/Router agents.')) return;
  let r = await api('/ceo/code-purple',{method:'POST'});
  toast(r.message || 'Code Purple ISP/WAN isolation queued');
  await refreshCommandCenterOnly();
};

monitorCheck = async function(){
  let r = await api('/monitor/check',{method:'POST'});
  toast('Checked '+(Array.isArray(r)?r.length:0)+' systems');
  await refreshCommandCenterOnly();
};

/* ===== DPN v14.4 Server/System Type Classification ===== */
const DPN_SYSTEM_TYPES = [
  ['Gateway','🌐','purple'],['Router','📡','purple'],['Firewall','🛡️','bad'],['Core Switch','🔀','bad'],['Access Switch','🔀','warn'],['Server','🖥️','good'],['Virtual Machine','📦','good'],['Workstation','💻','good'],['Laptop','💼','good'],['CCTV NVR','📹','warn'],['CCTV Camera','🎥','warn'],['RFID Controller','🚪','warn'],['Door Reader','🔑','warn'],['UPS','🔋','purple'],['Printer','🖨️',''],['VoIP System','☎️','good'],['Access Point','📶','good'],['PC','🖥️','good']
];
function systemTypeMeta(t){return DPN_SYSTEM_TYPES.find(x=>x[0]===t)||['Server','🖥️','good'];}
function systemTypeSelect(id='system_type',val='Server'){
  return `<select id="${id}">${DPN_SYSTEM_TYPES.map(([n,ic])=>`<option value="${esc(n)}" ${n===(val||'Server')?'selected':''}>${ic} ${esc(n)}</option>`).join('')}</select>`;
}
function systemTypeBadge(t){const [name,icon,cls]=systemTypeMeta(t||'Server'); return `<span class="pill ${cls}">${icon} ${esc(name)}</span>`;}
function typeCounts(rows){let counts={}; rows.forEach(r=>{let t=r.system_type||'Server'; counts[t]=(counts[t]||0)+1;}); return counts;}
function systemTypeSummary(rows){let counts=typeCounts(rows); return `<div class="systemTypeStrip">${DPN_SYSTEM_TYPES.filter(([n])=>counts[n]).map(([n])=>`<span>${systemTypeBadge(n)} <b>${counts[n]}</b></span>`).join('')||'<span>No classified systems yet.</span>'}</div>`;}

serverStatusCard = function(s){
  const online=/online|operational|active|running/i.test(String(s.status||s.power_state||''));
  const state=s.power_state||s.status||'Unknown';
  return `<div class="ccServerCard ${online?'online':'offline'}">
    <div class="sectionTitle"><b>${systemTypeBadge(s.system_type)} ${esc(s.name||('System #'+s.id))}</b>${clearanceBadge(s.clearance_required||s.clearance||'Red')}</div>
    <div class="ccStatusLine">${badge(state)} <small>${esc(s.host||s.agent_id||'No live host configured')}</small></div>
    <div class="miniList"><span>Role: ${esc(s.role||'Unassigned')}</span><span>Location: ${esc(s.location||'Unassigned')}</span><span>Parent: ${esc(s.parent_device||'None')}</span></div>
    <div class="ccMetrics">
      <span>CPU <b>${esc(s.cpu_percent??s.cpu??'--')}%</b></span>
      <span>RAM <b>${esc(s.ram_percent??s.memory_percent??'--')}%</b></span>
      <span>Disk <b>${esc(s.disk_percent??'--')}%</b></span>
      <span>Ping <b>${esc(s.ping_ms??s.latency_ms??'--')} ms</b></span>
    </div>
    <div class="inlineActions"><button onclick="power(${s.id},'restart')">Restart</button><button class="danger" onclick="power(${s.id},'shutdown')">Shutdown</button><button onclick="power(${s.id},'start')">Start</button>${['Gateway','Router','Firewall'].includes(s.system_type)?`<button class="danger" onclick="power(${s.id},'isolate_wan')">Isolate WAN</button>`:''}${['Server','PC','Workstation','Laptop','Virtual Machine','VM'].includes(s.system_type)?`<button class="danger" onclick="power(${s.id},'isolate_network')">Isolate Network</button>`:''}</div>
    <small>Last Check-In: ${esc(s.last_checkin||s.last_seen||s.last_check||'Waiting for client')}</small>
  </div>`;
};

serversV11 = async function(){
  let rows=await api('/servers');
  $('#view').innerHTML=`<div class="toolbar"><button onclick="monitorCheck()">Run Live Check</button><button onclick="ceoCodePurple()">Code Purple WAN Isolation</button></div>
  <h3>Add Server/System to Monitor</h3>
  <div class="form">
    <input id="name" placeholder="Asset Name / DPN-###">
    ${systemTypeSelect('system_type','Server')}
    <input id="host" placeholder="IP/Host">
    <input id="port" placeholder="Port" value="80">
    <input id="hostname" placeholder="Hostname">
    <input id="mac_address" placeholder="MAC Address">
    <input id="operating_system" placeholder="Operating System">
    <input id="agent_id" placeholder="Agent ID from client app">
    <select id="monitor_protocol"><option>agent</option><option>tcp</option><option>http</option><option>snmp</option></select>
    <input id="monitor_endpoint" placeholder="Live endpoint /health optional">
    <input id="api_key" placeholder="Server API Key optional">
    <input id="check_interval" type="number" value="30" placeholder="Check interval seconds">
    <input id="cpu_warn" type="number" value="85" placeholder="CPU warning %">
    <input id="ram_warn" type="number" value="85" placeholder="RAM warning %">
    <input id="disk_warn" type="number" value="90" placeholder="Disk warning %">
    <input id="role" placeholder="Role / Purpose">
    <input id="location" placeholder="Location" value="Server Room">
    <input id="owner" placeholder="Owner" value="DPN Technology">
    <input id="parent_device" placeholder="Parent Device / Upstream">
    ${clearanceSelect('clearance_required','Purple')}
    <input id="status" placeholder="Status" value="Unknown">
    <input id="notes" placeholder="Notes">
  </div>
  <button onclick="addServerV11()">Add Monitored System</button>
  <div class="card"><h3>System Type Classification</h3>${systemTypeSummary(rows)}<p>Gateways/Routers/Firewalls are targeted by Code Purple WAN isolation. CEO Full Lockdown also locks all doors and queues internal network isolation for Servers, PCs, Workstations, Laptops, and VMs through their monitored-system client.</p></div>
  <div class="card"><h3>Monitored-System Client Setup</h3><p>Install the client on each monitored system and use the same Agent ID configured below.</p><pre>python agents/dpn_server_client_v10.py --server http://YOUR-DPN-CONTROL:8080 --agent-id DPN-118 --key DPN-AGENT-CHANGE-ME</pre></div>
  ${renderTable(rows,['id','name','system_type','host','port','hostname','agent_id','monitor_protocol','cpu','ram','latency_ms','power_state','clearance_required','status','location','parent_device','last_check'],'serverV11')}`;
};

addServerV11 = async function(){
  let obj={};
  ['name','system_type','host','port','hostname','mac_address','operating_system','agent_id','monitor_protocol','monitor_endpoint','api_key','check_interval','cpu_warn','ram_warn','disk_warn','role','location','owner','parent_device','clearance_required','status','notes'].forEach(f=>obj[f]=$('#'+f).value);
  obj.port=Number(obj.port||80); obj.live_enabled=1;
  await post('/servers',obj);
};

serverConfig = async function(id){
  let rows=await api('/servers');let r=rows.find(x=>x.id===id); if(!r)return;
  $('#view').innerHTML=`<button onclick="show('servers')">Back to Servers</button><div class="card"><h3>Live Data + Asset Configuration: ${systemTypeBadge(r.system_type)} ${esc(r.name)}</h3>
  <div class="form">
    ${systemTypeSelect('system_type',r.system_type||'Server')}
    <input id="host" value="${esc(r.host)}" placeholder="IP/Host">
    <input id="port" value="${esc(r.port)}">
    <input id="hostname" value="${esc(r.hostname||'')}" placeholder="Hostname">
    <input id="mac_address" value="${esc(r.mac_address||'')}" placeholder="MAC Address">
    <input id="operating_system" value="${esc(r.operating_system||'')}" placeholder="Operating System">
    <input id="agent_id" value="${esc(r.agent_id||r.name)}" placeholder="Agent ID">
    <select id="monitor_protocol">${['agent','tcp','http','snmp'].map(p=>`<option ${p===(r.monitor_protocol||'agent')?'selected':''}>${p}</option>`).join('')}</select>
    <input id="monitor_endpoint" value="${esc(r.monitor_endpoint||'')}" placeholder="/health or URL">
    <input id="api_key" value="${esc(r.api_key||'')}" placeholder="API key">
    <input id="check_interval" type="number" value="${esc(r.check_interval||30)}">
    <input id="cpu_warn" type="number" value="${esc(r.cpu_warn||85)}">
    <input id="ram_warn" type="number" value="${esc(r.ram_warn||85)}">
    <input id="disk_warn" type="number" value="${esc(r.disk_warn||90)}">
    <select id="live_enabled"><option value="1" ${r.live_enabled!=0?'selected':''}>Live Enabled</option><option value="0" ${r.live_enabled==0?'selected':''}>Disabled</option></select>
    <input id="location" value="${esc(r.location||'Server Room')}" placeholder="Location">
    <input id="owner" value="${esc(r.owner||'DPN Technology')}" placeholder="Owner">
    <input id="parent_device" value="${esc(r.parent_device||'')}" placeholder="Parent Device / Upstream">
    <input id="notes" value="${esc(r.notes||'')}" placeholder="Notes">
  </div>
  <div class="inlineActions"><button onclick="saveServerConfig(${id})">Save System Configuration</button>${['Gateway','Router','Firewall'].includes(r.system_type)?`<button class="danger" onclick="power(${id},'isolate_wan')">Test WAN Isolation Queue</button>`:''}</div></div>`;
};

saveServerConfig = async function(id){
  let obj={};
  ['host','port','agent_id','monitor_protocol','monitor_endpoint','api_key','check_interval','cpu_warn','ram_warn','disk_warn','live_enabled','system_type','hostname','mac_address','operating_system','location','owner','parent_device','notes'].forEach(f=>obj[f]=$('#'+f).value);
  await api('/servers/'+id+'/config',{method:'POST',body:JSON.stringify(obj)});
  toast('System classification and live configuration saved');
  show('servers');
};

// Refresh final router so the new server/system panel is used.
const _v144Show = show;
show = async function(name){
  current=name;
  const title=document.getElementById('title');
  if(title) title.textContent=String(name).replaceAll('_',' ').toUpperCase();
  try{
    await updateHeaderStatus().catch(()=>{});
    if(name==='servers') return serversV11();
    if(name==='dashboard') return commandCenterDashboard();
    return _v144Show(name);
  }catch(e){
    const view=document.getElementById('view');
    if(view) view.innerHTML=`<div class="card bad"><h3>Module Error</h3><p>${esc(e.message||e)}</p><button onclick="refreshAll()">Retry</button></div>`;
    console.error(e);
  }
};

/* ===== DPN v14.6 Secure Login + Advanced Email ===== */
async function fileAttachmentsFromInput(inputId='mailFiles'){
  const el=document.getElementById(inputId);
  const files=Array.from(el?.files||[]);
  const maxBytes=2*1024*1024;
  const out=[];
  for(const f of files){
    if(f.size>maxBytes){ toast(`${f.name} skipped: max 2 MB per file in local mode`); continue; }
    const data=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result).split(',')[1]||'');r.onerror=rej;r.readAsDataURL(f);});
    out.push({filename:f.name,mime_type:f.type||'application/octet-stream',size_bytes:f.size,data_base64:data});
  }
  return out;
}
function emailSidebar(active='inbox'){
  return `<div class="emailFolders"><h3>Company Email</h3>
    <button class="${active==='inbox'?'primary':''}" onclick="emailPanelV146('inbox')">📥 Inbox</button>
    <button class="${active==='sent'?'primary':''}" onclick="emailPanelV146('sent')">📤 Sent</button>
    <button class="${active==='compose'?'primary':''}" onclick="emailPanelV146('compose')">✍ Compose</button>
    <button onclick="emailPanelV146('inbox')">⟳ Refresh Mail</button>
    <small>Messages are stored in the DPN local database. SMTP can be enabled from environment settings.</small>
  </div>`;
}
async function emailPanelV146(tab='inbox'){
  if(tab==='compose'){
    document.getElementById('view').innerHTML=`<div class="emailPro">${emailSidebar('compose')}<div>${composeEmailV146()}</div></div>`; return;
  }
  const rows=await api(tab==='sent'?'/emails/sent':'/emails/inbox');
  const cards=rows.map(m=>`<div class="mailRow ${m.is_read?'read':'unread'}" onclick="openMailV146(${m.id})">
    <div><b>${esc(m.subject||'(No subject)')}</b><small>${esc(m.sender)} → ${esc(m.recipient)}</small></div>
    <div>${badge(m.priority||'Normal')} ${clearanceBadge(m.clearance_required||'Yellow')}</div>
    <small>${esc(m.created||'')}</small>
  </div>`).join('')||'<div class="card">No messages in this folder.</div>';
  document.getElementById('view').innerHTML=`<div class="emailPro">${emailSidebar(tab)}<div><div class="mailToolbar"><h3>${tab==='sent'?'Sent Mail':'Inbox'}</h3><input class="mailSearch" placeholder="Search visible mail..." oninput="filterMailRows(this.value)"></div><div id="mailRows">${cards}</div></div></div>`;
}
function filterMailRows(v){v=String(v||'').toLowerCase();document.querySelectorAll('#mailRows .mailRow').forEach(r=>r.style.display=r.textContent.toLowerCase().includes(v)?'grid':'none')}
function composeEmailV146(prefill={}){
  return `<div class="card"><h3>${prefill.mode==='reply'?'Reply':'Compose Email'}</h3><div class="form">
    <input id="mto" placeholder="To" value="${esc(prefill.to||'')}">
    <input id="msub" placeholder="Subject" value="${esc(prefill.subject||'')}">
    <select id="mpriority"><option>Normal</option><option>High</option><option>Critical</option></select>
    ${clearanceSelect('mclearance',prefill.clearance||'Yellow')}
    <textarea id="mbody" rows="10" placeholder="Write your message...">${esc(prefill.body||'')}</textarea>
    <div class="fileInput"><b>Attachments</b><br><input id="mailFiles" type="file" multiple><small> Local app mode supports stored attachments up to 2 MB each.</small></div>
  </div><div class="emailActions"><button onclick="sendEmailV146(${Number(prefill.reply_to_id||0)},${Number(prefill.forwarded_from_id||0)},'${esc(prefill.thread_id||'')}')">Send Email</button><button onclick="emailPanelV146('inbox')">Cancel</button></div></div>`;
}
async function sendEmailV146(replyTo=0,forwardedFrom=0,threadId=''){
  const attachments=await fileAttachmentsFromInput();
  await api('/email/send',{method:'POST',body:JSON.stringify({recipient:document.getElementById('mto').value,subject:document.getElementById('msub').value,body:document.getElementById('mbody').value,priority:document.getElementById('mpriority').value,clearance_required:document.getElementById('mclearance').value,attachments,reply_to_id:replyTo,forwarded_from_id:forwardedFrom,thread_id:threadId})});
  toast('Email sent/logged'); emailPanelV146('sent');
}
async function openMailV146(id){
  const m=await api('/emails/'+id);
  const atts=(m.attachments||[]).map(a=>`<span class="attachmentChip">📎 ${esc(a.filename)} <small>${Math.ceil((a.size_bytes||0)/1024)} KB</small></span>`).join('')||'<small>No attachments</small>';
  document.getElementById('view').innerHTML=`<div class="emailPro">${emailSidebar(m.folder==='Sent'?'sent':'inbox')}<div class="card">
    <div class="mailDetailHeader"><div><h3>${esc(m.subject||'(No subject)')}</h3><p><b>From:</b> ${esc(m.sender||'')}<br><b>To:</b> ${esc(m.recipient||'')}<br><b>Date:</b> ${esc(m.created||'')}</p></div><div>${badge(m.priority||'Normal')} ${clearanceBadge(m.clearance_required||'Yellow')} ${badge(m.folder||'Mail')}</div></div>
    <div class="mailBodyView">${esc(m.body||'')}</div>
    <h4>Attachments</h4><div class="attachmentList">${atts}</div>
    <div class="emailActions"><button onclick="replyMailV146(${m.id})">Reply</button><button onclick="forwardMailV146(${m.id})">Forward</button><button onclick="emailPanelV146('${m.folder==='Sent'?'sent':'inbox'}')">Back</button></div>
  </div></div>`;
}
async function replyMailV146(id){
  const m=await api('/emails/'+id);
  const html=composeEmailV146({mode:'reply',to:m.sender,subject:(String(m.subject||'').startsWith('RE:')?m.subject:'RE: '+(m.subject||'')),body:'\n\n--- Original Message ---\nFrom: '+(m.sender||'')+'\nDate: '+(m.created||'')+'\n\n'+(m.body||''),clearance:m.clearance_required||'Yellow',reply_to_id:m.id,thread_id:m.thread_id||''});
  document.getElementById('view').innerHTML='<div class="emailPro">'+emailSidebar('compose')+'<div>'+html+'</div></div>';
}
async function forwardMailV146(id){
  const m=await api('/emails/'+id);
  const html=composeEmailV146({mode:'forward',subject:(String(m.subject||'').startsWith('FW:')?m.subject:'FW: '+(m.subject||'')),body:'\n\n--- Forwarded Message ---\nFrom: '+(m.sender||'')+'\nTo: '+(m.recipient||'')+'\nDate: '+(m.created||'')+'\n\n'+(m.body||''),clearance:m.clearance_required||'Yellow',forwarded_from_id:m.id,thread_id:m.thread_id||''});
  document.getElementById('view').innerHTML='<div class="emailPro">'+emailSidebar('compose')+'<div>'+html+'</div></div>';
}

const _v146ShowBase = show;
show = async function(name){
  current=name;
  const title=document.getElementById('title'); if(title) title.textContent=String(name).replaceAll('_',' ').toUpperCase();
  try{
    await updateHeaderStatus().catch(()=>{});
    if(name==='email') return emailPanelV146('inbox');
    return _v146ShowBase(name);
  }catch(e){
    const view=document.getElementById('view'); if(view) view.innerHTML=`<div class="card bad"><h3>Module Error</h3><p>${esc(e.message||e)}</p><button onclick="refreshAll()">Retry</button></div>`;
    console.error(e);
  }
};

/* ===== DPN v14.7 Better Company Email UI ===== */
let _emailV147Cache={tab:'inbox',rows:[],selected:null};
function initialsFromEmail(v){v=String(v||'?');let n=v.split('@')[0].replace(/[^a-zA-Z0-9]/g,' ');return (n.trim().split(/\s+/).map(x=>x[0]).join('').slice(0,2)||v[0]||'?').toUpperCase();}
function shortPreview(v,n=92){v=String(v||'').replace(/\s+/g,' ').trim();return v.length>n?v.slice(0,n-1)+'…':v;}
function emailSidebarV147(active='inbox',rows=[]){
  const unread=rows.filter(m=>!m.is_read).length;
  const high=rows.filter(m=>String(m.priority||'').toLowerCase()==='high'||String(m.priority||'').toLowerCase()==='critical').length;
  return `<div class="emailNav">
    <h3>Company Email</h3>
    <button class="composeBtn primary" onclick="emailPanelV147('compose')">✍ Compose New Email</button>
    <button class="${active==='inbox'?'active':''}" onclick="emailPanelV147('inbox')"><span class="folderName">📥 Inbox</span><b>${active==='inbox'?rows.length:''}</b></button>
    <button class="${active==='sent'?'active':''}" onclick="emailPanelV147('sent')"><span class="folderName">📤 Sent Mail</span><b>${active==='sent'?rows.length:''}</b></button>
    <button onclick="emailPanelV147(activeEmailTabV147())"><span class="folderName">⟳ Refresh</span></button>
    <div class="mailStat"><div><b>${unread}</b><span>Unread</span></div><div><b>${high}</b><span>Priority</span></div></div>
    <div class="emailHint"><b>DPN Mail Controls</b><br>Click a message to preview it on the right. Use Reply or Forward without leaving the mail center. Attachments are stored in local app mode.</div>
  </div>`;
}
function activeEmailTabV147(){return _emailV147Cache.tab||'inbox'}
async function emailPanelV147(tab='inbox',selectedId=null){
  _emailV147Cache.tab=tab;
  if(tab==='compose'){
    document.getElementById('view').innerHTML=`<div class="emailModern"><div>${emailSidebarV147('compose',[])}</div><div style="grid-column:span 2">${composeEmailV147()}</div></div>`; return;
  }
  const rows=await api(tab==='sent'?'/emails/sent':'/emails/inbox');
  _emailV147Cache.rows=rows;
  const selected= selectedId ? rows.find(x=>Number(x.id)===Number(selectedId)) : (rows[0]||null);
  _emailV147Cache.selected=selected;
  document.getElementById('view').innerHTML=`<div class="emailModern">${emailSidebarV147(tab,rows)}<div class="emailListPanel">${emailListV147(tab,rows,selected?.id)}</div><div class="emailReaderPanel" id="mailReaderV147">${selected?mailReaderV147(selected):mailReaderEmptyV147()}</div></div>`;
}
function emailListV147(tab,rows,selectedId){
  const title=tab==='sent'?'Sent Mail':'Inbox';
  const cards=rows.map(m=>mailItemV147(m,selectedId)).join('')||'<div class="mailEmpty">No messages in this folder.</div>';
  return `<div class="mailToolbarModern"><div class="mailToolbarTop"><h3>${title}</h3><button onclick="emailPanelV147('compose')">Compose</button></div><div class="mailFilters"><input class="mailSearchModern" placeholder="Search sender, recipient, subject, or message..." oninput="filterMailRowsV147(this.value)"><select onchange="filterMailPriorityV147(this.value)"><option value="">All Priorities</option><option>Normal</option><option>High</option><option>Critical</option></select></div></div><div class="mailRowsModern" id="mailRowsV147">${cards}</div>`;
}
function mailItemV147(m,selectedId){
  const who=_emailV147Cache.tab==='sent'?(m.recipient||'Unknown'):(m.sender||'Unknown');
  const attach=(m.attachments||[]).length?`<span class="miniBadge">📎 ${(m.attachments||[]).length}</span>`:'';
  return `<div class="mailItem ${m.is_read?'read':'unread'} ${Number(m.id)===Number(selectedId)?'active':''}" data-priority="${esc(m.priority||'Normal')}" onclick="selectMailV147(${m.id})"><div class="mailAvatar">${esc(initialsFromEmail(who))}</div><div class="mailMeta"><div class="mailLine"><span class="mailFrom">${esc(who)}</span><span class="mailDate">${esc(m.created||'')}</span></div><div class="mailSubject">${esc(m.subject||'(No subject)')}</div><div class="mailPreview">${esc(shortPreview(m.body||''))}</div><div class="mailTags"><span class="miniBadge">${esc(m.priority||'Normal')}</span><span class="miniBadge">${esc(m.clearance_required||'Yellow')}</span>${attach}</div></div></div>`;
}
async function selectMailV147(id){
  const m=await api('/emails/'+id);
  _emailV147Cache.selected=m;
  await api('/emails/'+id+'/read',{method:'POST'}).catch(()=>{});
  document.querySelectorAll('#mailRowsV147 .mailItem').forEach(el=>el.classList.remove('active'));
  const items=[...document.querySelectorAll('#mailRowsV147 .mailItem')];
  const idx=(_emailV147Cache.rows||[]).findIndex(x=>Number(x.id)===Number(id)); if(items[idx]) items[idx].classList.add('active');
  const reader=document.getElementById('mailReaderV147'); if(reader) reader.innerHTML=mailReaderV147(m);
}
function mailReaderEmptyV147(){return `<div class="mailReaderEmpty"><div><h3>No Email Selected</h3><p>Select a message from the list to view it here.</p></div></div>`}
function mailReaderV147(m){
  const atts=(m.attachments||[]).map(a=>`<span class="attachmentChip">📎 ${esc(a.filename)} <small>${Math.ceil((a.size_bytes||0)/1024)} KB</small></span>`).join('')||'<small>No attachments</small>';
  return `<div class="mailReaderHead"><h2>${esc(m.subject||'(No subject)')}</h2><div class="mailReaderMeta"><span><b>From:</b> ${esc(m.sender||'')}</span><span><b>To:</b> ${esc(m.recipient||'')}</span><span><b>Date:</b> ${esc(m.created||'')}</span><span>${badge(m.priority||'Normal')} ${clearanceBadge(m.clearance_required||'Yellow')} ${badge(m.folder||'Mail')}</span></div></div><div class="mailReaderActions"><button onclick="replyMailV147(${m.id})">↩ Reply</button><button onclick="forwardMailV147(${m.id})">↪ Forward</button><button onclick="emailPanelV147('${m.folder==='Sent'?'sent':'inbox'}')">Back to ${m.folder==='Sent'?'Sent':'Inbox'}</button></div><div class="mailReaderBody">${esc(m.body||'')}</div><div class="attachmentBlock"><h4>Attachments</h4><div class="attachmentList">${atts}</div></div>`;
}
function filterMailRowsV147(v){v=String(v||'').toLowerCase();document.querySelectorAll('#mailRowsV147 .mailItem').forEach(r=>r.style.display=r.textContent.toLowerCase().includes(v)?'grid':'none')}
function filterMailPriorityV147(v){v=String(v||'').toLowerCase();document.querySelectorAll('#mailRowsV147 .mailItem').forEach(r=>r.style.display=!v||String(r.dataset.priority||'').toLowerCase()===v?'grid':'none')}
function composeEmailV147(prefill={}){
  return `<div class="card composeModern"><div class="composeHeader"><h3>${prefill.mode==='reply'?'Reply to Email':prefill.mode==='forward'?'Forward Email':'Compose Company Email'}</h3><button onclick="emailPanelV147('${_emailV147Cache.tab==='sent'?'sent':'inbox'}')">Close</button></div><div class="composeGrid"><input id="mto" placeholder="To" value="${esc(prefill.to||'')}"><input id="msub" placeholder="Subject" value="${esc(prefill.subject||'')}"><select id="mpriority"><option>Normal</option><option>High</option><option>Critical</option></select>${clearanceSelect('mclearance',prefill.clearance||'Yellow')}</div><br><textarea id="mbody" placeholder="Write your message...">${esc(prefill.body||'')}</textarea><div class="fileInputModern"><b>Attachments</b><br><input id="mailFiles" type="file" multiple><small> Attach documents, images, PDFs, or logs. Local app mode stores attachment metadata and file data in the database.</small></div><div class="emailActions"><button class="primary" onclick="sendEmailV147(${Number(prefill.reply_to_id||0)},${Number(prefill.forwarded_from_id||0)},'${esc(prefill.thread_id||'')}')">Send Email</button><button onclick="emailPanelV147('${_emailV147Cache.tab==='sent'?'sent':'inbox'}')">Cancel</button></div></div>`;
}
async function sendEmailV147(replyTo=0,forwardedFrom=0,threadId=''){
  const attachments=await fileAttachmentsFromInput();
  await api('/email/send',{method:'POST',body:JSON.stringify({recipient:document.getElementById('mto').value,subject:document.getElementById('msub').value,body:document.getElementById('mbody').value,priority:document.getElementById('mpriority').value,clearance_required:document.getElementById('mclearance').value,attachments,reply_to_id:replyTo,forwarded_from_id:forwardedFrom,thread_id:threadId})});
  toast('Email sent/logged'); emailPanelV147('sent');
}
async function replyMailV147(id){
  const m=await api('/emails/'+id);
  const html=composeEmailV147({mode:'reply',to:m.sender,subject:(String(m.subject||'').startsWith('RE:')?m.subject:'RE: '+(m.subject||'')),body:'\n\n--- Original Message ---\nFrom: '+(m.sender||'')+'\nDate: '+(m.created||'')+'\n\n'+(m.body||''),clearance:m.clearance_required||'Yellow',reply_to_id:m.id,thread_id:m.thread_id||''});
  document.getElementById('view').innerHTML=`<div class="emailModern">${emailSidebarV147('compose',[])}<div style="grid-column:span 2">${html}</div></div>`;
}
async function forwardMailV147(id){
  const m=await api('/emails/'+id);
  const html=composeEmailV147({mode:'forward',subject:(String(m.subject||'').startsWith('FW:')?m.subject:'FW: '+(m.subject||'')),body:'\n\n--- Forwarded Message ---\nFrom: '+(m.sender||'')+'\nTo: '+(m.recipient||'')+'\nDate: '+(m.created||'')+'\n\n'+(m.body||''),clearance:m.clearance_required||'Yellow',forwarded_from_id:m.id,thread_id:m.thread_id||''});
  document.getElementById('view').innerHTML=`<div class="emailModern">${emailSidebarV147('compose',[])}<div style="grid-column:span 2">${html}</div></div>`;
}
const _v147ShowBase = show;
show = async function(name){
  current=name;
  const title=document.getElementById('title'); if(title) title.textContent=String(name).replaceAll('_',' ').toUpperCase();
  try{
    await updateHeaderStatus().catch(()=>{});
    if(name==='email') return emailPanelV147('inbox');
    return _v147ShowBase(name);
  }catch(e){
    const view=document.getElementById('view'); if(view) view.innerHTML=`<div class="card bad"><h3>Module Error</h3><p>${esc(e.message||e)}</p><button onclick="refreshAll()">Retry</button></div>`;
    console.error(e);
  }
};


/* ===== DPN v14.9 Clearance Matrix + Advanced Inventory Sections ===== */
const CLEARANCE_MATRIX_V149={
  Purple:{level:4,title:'Executive / CEO Critical Infrastructure',summary:'Full executive override, company-wide command, all logs, all clearances, all systems.',modules:['CEO Command Center','Users & Permissions','Servers & Network Isolation','RFID Door Override','CCTV Administration','Audit Logs','Executive Orders','ERT Events','Inventory Control','Company Email'],doors:['All Doors','Server Room','CEO Suite','Operations Center','Security Office'],restrictions:'CEO / authorized Purple clearance only.'},
  Red:{level:3,title:'Management / Security Operations',summary:'Security, operations, server monitoring, RFID/CCTV management where assigned.',modules:['Servers View/Control when permitted','RFID Doors','CCTV','Alerts','Inventory','Company Email','Webhook Events'],doors:['Operations Center','Security Office','Laboratories','Assigned Server Areas with CEO approval'],restrictions:'Cannot override CEO controls, Purple audit logs, or CEO-only lockdown without permission.'},
  Yellow:{level:2,title:'Standard Staff Operational Access',summary:'Normal staff access to assigned inventory, emails, and permitted work areas.',modules:['Dashboard View','Inventory View/Add if permitted','Company Email','Assigned Alerts'],doors:['Staff Areas','Laboratory Areas if assigned','Production Studio','Break Room'],restrictions:'No server isolation, no executive logs, no user admin, no unrestricted CCTV/RFID control.'},
  Green:{level:1,title:'Visitor / Escorted Access',summary:'Visitor or limited temporary access only.',modules:['Limited Dashboard','Assigned Guest Records only'],doors:['Green/Public Areas only'],restrictions:'Escort required unless in Green area; no command, monitoring, email admin, RFID/CCTV, or inventory control.'}
};
function clearanceMatrix(){
  const rows=Object.entries(CLEARANCE_MATRIX_V149).reverse().map(([c,m])=>`<div class="matrixRow ${clearanceClass(c)}"><div><h3>${esc(c)} Clearance <span class="levelBadge">Level ${m.level}</span></h3><p><b>${esc(m.title)}</b><br>${esc(m.summary)}</p></div><div><b>Software Access</b><ul>${m.modules.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div><div><b>Door / Facility Access</b><ul>${m.doors.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div><div><b>Restrictions</b><p>${esc(m.restrictions)}</p></div></div>`).join('');
  document.getElementById('view').innerHTML=`<div class="card"><div class="sectionTitle"><h2>DPN Technology Clearance Matrix</h2><span class="pill purple">v14.9 Updated</span></div><p>This matrix separates role, clearance, software permissions, door access, and command authority. CEO/Purple remains the highest authority.</p></div><div class="matrixWrap">${rows}</div><div class="card"><h3>Clearance Enforcement Rules</h3><div class="grid"><div><b>Role ≠ Clearance</b><p>Audit logs store role and clearance separately.</p></div><div><b>Permissions Checklist</b><p>Users can be limited by module permissions even if their clearance allows viewing.</p></div><div><b>Door Access Checklist</b><p>RFID access is assigned per card and per door.</p></div><div><b>CEO Override</b><p>CEO Purple can control all company systems.</p></div></div></div>`;
}
const INVENTORY_SECTIONS_V149=['All','Servers','Networking','Workstations','CCTV','RFID / Doors','Power / UPS','VoIP','Storage','Licenses','Tools','Merchandise','Parts','General'];
const INVENTORY_TYPES_V149=['Equipment','Server','Router','Gateway','Firewall','Switch','PC','Laptop','Camera','NVR','RFID Controller','Door Reader','UPS','License','Cable','Component','Tool','Merchandise','Other'];
function inventorySelectOptions(list,val=''){return list.map(x=>`<option value="${esc(x)}" ${String(x)===String(val)?'selected':''}>${esc(x)}</option>`).join('')}
async function inventoryPanelV149(){
  let rows=await api('/inventory'); window._inventoryRowsV149=rows;
  const sectionCounts=INVENTORY_SECTIONS_V149.filter(x=>x!=='All').map(sec=>({sec,count:rows.filter(r=>(r.section||r.category||'General')===sec || (sec==='General' && !(r.section||r.category))).length}));
  const cards=`<div class="inventorySections"><button class="sectionChip active" onclick="filterInventoryV149('All')">All <b>${rows.length}</b></button>${sectionCounts.map(x=>`<button class="sectionChip" onclick="filterInventoryV149('${esc(x.sec)}')">${esc(x.sec)} <b>${x.count}</b></button>`).join('')}</div>`;
  const controls=`<div class="inventoryTools card"><div class="form"><input id="invSearch" oninput="renderInventoryGridV149()" placeholder="Search asset tag, name, serial, location, assigned user"><select id="invSort" onchange="renderInventoryGridV149()"><option value="name">Sort: Name</option><option value="asset_tag">Sort: Asset Tag</option><option value="section">Sort: Section</option><option value="status">Sort: Status</option><option value="clearance_required">Sort: Clearance</option><option value="quantity">Sort: Quantity</option></select><select id="invClearance" onchange="renderInventoryGridV149()"><option value="">All Clearances</option>${['Green','Yellow','Red','Purple'].map(c=>`<option>${c}</option>`).join('')}</select><select id="invStatus" onchange="renderInventoryGridV149()"><option value="">All Status</option><option>Operational</option><option>In Stock</option><option>Assigned</option><option>Maintenance</option><option>Retired</option><option>Missing</option></select></div></div>`;
  document.getElementById('view').innerHTML=`<div class="sectionTitle"><h2>Advanced Inventory Control</h2><button onclick="newInventoryV149()">+ Add Inventory Item</button></div>${cards}${controls}<div id="inventoryGridV149"></div>`;
  renderInventoryGridV149();
}
function filterInventoryV149(section){window._inventorySectionV149=section;document.querySelectorAll('.sectionChip').forEach(b=>b.classList.toggle('active',b.textContent.trim().startsWith(section)));renderInventoryGridV149()}
function renderInventoryGridV149(){
  let rows=[...(window._inventoryRowsV149||[])]; const sec=window._inventorySectionV149||'All'; const q=(document.getElementById('invSearch')?.value||'').toLowerCase(); const sort=document.getElementById('invSort')?.value||'name'; const clr=document.getElementById('invClearance')?.value||''; const st=document.getElementById('invStatus')?.value||'';
  if(sec!=='All') rows=rows.filter(r=>(r.section||r.category||'General')===sec || (sec==='General' && !(r.section||r.category)));
  if(q) rows=rows.filter(r=>['asset_tag','name','serial','assigned_to','location','vendor','category','section','asset_type','status'].some(f=>String(r[f]||'').toLowerCase().includes(q)));
  if(clr) rows=rows.filter(r=>String(r.clearance_required||'')===clr); if(st) rows=rows.filter(r=>String(r.status||'')===st);
  rows.sort((a,b)=>String(a[sort]||'').localeCompare(String(b[sort]||''),undefined,{numeric:true}));
  const html=rows.map(r=>`<div class="inventoryCard" onclick="viewInventoryV149(${r.id})"><div class="sectionTitle"><b>${esc(r.asset_tag||'NO-TAG')}</b>${clearanceBadge(r.clearance_required||'Yellow')}</div><h3>${esc(r.name||'Unnamed Asset')}</h3><p><span class="miniBadge">${esc(r.section||r.category||'General')}</span> <span class="miniBadge">${esc(r.asset_type||'Equipment')}</span> <span class="miniBadge">Qty ${esc(r.quantity||1)}</span></p><p><b>Status:</b> ${badge(r.status||'Operational')}<br><b>Location:</b> ${esc(r.location||'')}<br><b>Assigned:</b> ${esc(r.assigned_to||'Unassigned')}</p><button onclick="event.stopPropagation();viewInventoryV149(${r.id})">View/Edit</button><button class="danger" onclick="event.stopPropagation();del('inventory',${r.id}).then(()=>show('inventory'))">Remove</button></div>`).join('')||'<div class="card">No inventory items match the current filters.</div>';
  document.getElementById('inventoryGridV149').innerHTML=`<div class="inventoryGrid">${html}</div>`;
}
function inventoryFormV149(item={}){
  return `<div class="card"><div class="sectionTitle"><h3>${item.id?'Edit Inventory Item':'Add Inventory Item'}</h3><button onclick="show('inventory')">Back to Inventory</button></div><div class="form inventoryForm"><input id="asset_tag" placeholder="Asset Tag" value="${esc(item.asset_tag||'')}"><input id="name" placeholder="Item Name" value="${esc(item.name||'')}"><select id="section">${inventorySelectOptions(INVENTORY_SECTIONS_V149.filter(x=>x!=='All'),item.section||item.category||'General')}</select><select id="asset_type">${inventorySelectOptions(INVENTORY_TYPES_V149,item.asset_type||'Equipment')}</select><input id="category" placeholder="Category / Subcategory" value="${esc(item.category||'')}"><input id="serial" placeholder="Serial Number" value="${esc(item.serial||'')}"><input id="assigned_to" placeholder="Assigned To" value="${esc(item.assigned_to||'')}"><input id="location" placeholder="Location" value="${esc(item.location||'')}"><input id="quantity" type="number" placeholder="Quantity" value="${esc(item.quantity||1)}"><input id="vendor" placeholder="Vendor" value="${esc(item.vendor||'')}"><input id="purchase_date" placeholder="Purchase Date" value="${esc(item.purchase_date||'')}"><input id="warranty_date" placeholder="Warranty Date" value="${esc(item.warranty_date||'')}"><input id="cost" placeholder="Cost / Value" value="${esc(item.cost||'')}"><input id="reorder_level" type="number" placeholder="Reorder Level" value="${esc(item.reorder_level||0)}"><select id="condition_state">${inventorySelectOptions(['New','Good','Fair','Needs Repair','Damaged','Retired'],item.condition_state||'Good')}</select><select id="criticality">${inventorySelectOptions(['Low','Standard','High','Critical'],item.criticality||'Standard')}</select>${clearanceSelect('clearance_required',item.clearance_required||'Yellow')}<select id="status">${inventorySelectOptions(['Operational','In Stock','Assigned','Maintenance','Retired','Missing'],item.status||'Operational')}</select><input id="last_audit" placeholder="Last Audit Date" value="${esc(item.last_audit||'')}"></div><textarea id="notes" rows="5" placeholder="Notes">${esc(item.notes||'')}</textarea><br><button onclick="saveInventoryV149(${Number(item.id||0)})">Save Inventory Item</button></div>`;
}
function newInventoryV149(){document.getElementById('view').innerHTML=inventoryFormV149({})}
async function viewInventoryV149(id){let item=await api('/inventory/'+id);document.getElementById('view').innerHTML=inventoryFormV149(item)}
async function saveInventoryV149(id=0){
  const fields=['asset_tag','name','section','asset_type','category','serial','assigned_to','location','quantity','vendor','purchase_date','warranty_date','cost','reorder_level','condition_state','criticality','clearance_required','status','last_audit','notes'];
  const obj={}; fields.forEach(f=>{const el=document.getElementById(f); obj[f]=el?el.value:''}); obj.quantity=Number(obj.quantity||1); obj.reorder_level=Number(obj.reorder_level||0);
  if(id){await api('/inventory/'+id+'/update',{method:'POST',body:JSON.stringify(obj)});toast('Inventory item updated')} else {await api('/inventory',{method:'POST',body:JSON.stringify(obj)});toast('Inventory item added')}
  show('inventory');
}
// Override inventory route after all previous version overrides.
const _v149ShowBase=show;
show=async function(name){current=name;const title=document.getElementById('title'); if(title) title.textContent=String(name).replaceAll('_',' ').toUpperCase();try{await updateHeaderStatus().catch(()=>{}); if(name==='inventory') return inventoryPanelV149(); if(name==='clearance_matrix') return clearanceMatrix(); return _v149ShowBase(name);}catch(e){const view=document.getElementById('view'); if(view) view.innerHTML=`<div class="card bad"><h3>Module Error</h3><p>${esc(e.message||e)}</p><button onclick="refreshAll()">Retry</button></div>`; console.error(e);}};


/* ===== DPN v14.10 Section Alert/Attention Counters ===== */
const SECTION_BADGE_MAP_V1410=[
  {key:'dashboard', terms:['command center']},
  {key:'servers', terms:['servers & systems']},
  {key:'agent_hosts', terms:['monitoring agents']},
  {key:'integrations', terms:['integrations / hooks']},
  {key:'doors', terms:['rfid doors']},
  {key:'users', terms:['users / clearances']},
  {key:'rfid_cards', terms:['rfid cards']},
  {key:'clearance_matrix', terms:['clearance matrix']},
  {key:'inventory', terms:['inventory']},
  {key:'email', terms:['company email']},
  {key:'cctv', terms:['cctv security']},
  {key:'alerts', terms:['alerts']},
  {key:'door_events', terms:['door events']},
  {key:'webhook_events', terms:['webhook events']},
  {key:'audit_logs', terms:['audit logs']},
  {key:'settings', terms:['settings']}
];
function navKeyFromButtonV1410(btn){
  const txt=String(btn.dataset.label || btn.textContent || '').toLowerCase().replace(/\s+/g,' ').trim();
  const match=SECTION_BADGE_MAP_V1410.find(x=>x.terms.some(term=>txt.includes(term)));
  return match?match.key:'';
}
function ensureNavBadgeV1410(btn,key){
  if(!key) return null;
  btn.classList.add('navCountBtn');
  btn.dataset.sectionKey=key;
  if(!btn.dataset.label) btn.dataset.label=btn.textContent.trim();
  let badge=btn.querySelector('.sectionCountBadge');
  if(!badge){badge=document.createElement('span');badge.className='sectionCountBadge';btn.appendChild(badge);}
  return badge;
}
async function updateSectionBadges(){
  if(!token) return;
  let counts={};
  try{counts=await api('/section_counts');}catch(e){counts=await computeSectionCountsClientV1410();}
  document.querySelectorAll('aside button').forEach(btn=>{
    const key=navKeyFromButtonV1410(btn);
    const badge=ensureNavBadgeV1410(btn,key);
    if(!badge) return;
    const n=Number(counts[key]||0);
    badge.textContent=n>99?'99+':String(n);
    badge.classList.toggle('hiddenCount',n<=0);
    btn.classList.toggle('hasSectionCount',n>0);
    btn.title = n>0 ? `${btn.dataset.label || btn.textContent.trim()} — ${n} item(s) need attention` : (btn.dataset.label || btn.textContent.trim());
  });
}
async function computeSectionCountsClientV1410(){
  const [servers,agents,integrations,doors,users,rfid,inventory,inbox,cams,alerts,doorEvents,webhooks,audit,cctvEvents]=await Promise.all([
    api('/servers').catch(()=>[]),api('/agent_hosts').catch(()=>[]),api('/integrations').catch(()=>[]),api('/doors').catch(()=>[]),api('/users').catch(()=>[]),api('/rfid_cards').catch(()=>[]),api('/inventory').catch(()=>[]),api('/emails/inbox').catch(()=>[]),api('/cctv_cameras').catch(()=>[]),api('/alerts').catch(()=>[]),api('/door_events').catch(()=>[]),api('/webhook_events').catch(()=>[]),api('/audit_logs').catch(()=>[]),api('/cctv_events').catch(()=>[])
  ]);
  const badStatus=v=>!['online','active','operational','running','secured','locked','enabled','recording','closed','processed','ok'].includes(String(v||'').toLowerCase());
  const open=a=>String(a.status||'Open').toLowerCase()!=='closed';
  const lowInv=i=>String(i.status||'').match(/maintenance|missing|retired/i) || (Number(i.reorder_level||0)>0 && Number(i.quantity||0)<=Number(i.reorder_level||0));
  return {
    dashboard:alerts.filter(open).length+servers.filter(s=>badStatus(s.status)).length,
    servers:servers.filter(s=>badStatus(s.status)||badStatus(s.power_state)).length,
    agent_hosts:agents.filter(a=>badStatus(a.status)).length,
    integrations:integrations.filter(i=>badStatus(i.status)).length,
    doors:doors.filter(d=>badStatus(d.state)||badStatus(d.status)).length,
    users:users.filter(u=>badStatus(u.status)).length,
    rfid_cards:rfid.filter(c=>badStatus(c.status)).length,
    clearance_matrix:0,
    inventory:inventory.filter(lowInv).length,
    email:inbox.filter(m=>Number(m.is_read||0)===0).length,
    cctv:cams.filter(c=>badStatus(c.status)||badStatus(c.recording)).length+cctvEvents.filter(open).length,
    alerts:alerts.filter(open).length,
    door_events:doorEvents.filter(e=>String(e.decision||'').match(/denied|failed|blocked/i)).length,
    webhook_events:webhooks.filter(w=>badStatus(w.status)).length,
    audit_logs:audit.length
  };
}
const _v1410BootBase=boot;
boot=async function(){await _v1410BootBase(); await updateSectionBadges().catch(()=>{});};
const _v1410ShowBase=show;
show=async function(name){await _v1410ShowBase(name); await updateSectionBadges().catch(()=>{});};
const _v1410RefreshBase=refreshAll;
refreshAll=async function(){await _v1410RefreshBase(); await updateSectionBadges().catch(()=>{});};

/* ===== DPN v14.11 Clear Section Alerts ===== */
const CLEARABLE_SECTIONS_V1411={
  dashboard:'Command Center',
  servers:'Servers & Systems',
  agent_hosts:'Monitoring Agents',
  integrations:'Integrations / Hooks',
  doors:'RFID Doors',
  users:'Users / Clearances',
  rfid_cards:'RFID Cards',
  inventory:'Inventory',
  email:'Company Email',
  cctv:'CCTV Security',
  alerts:'Alerts',
  door_events:'Door Events',
  webhook_events:'Webhook Events',
  audit_logs:'Audit Logs'
};
function attentionNameV1411(key){return CLEARABLE_SECTIONS_V1411[key]||String(key||'Section').replaceAll('_',' ')}
async function clearSectionAlertsV1411(key){
  key=key||current;
  if(!CLEARABLE_SECTIONS_V1411[key]) return toast('This section has no clearable alerts.');
  if(!confirm('Clear/acknowledge attention items in '+attentionNameV1411(key)+'?')) return;
  const r=await api('/sections/'+key+'/clear',{method:'POST'});
  toast(r.message||('Cleared '+attentionNameV1411(key)));
  await updateSectionBadges().catch(()=>{});
  await show(current);
}
async function injectClearSectionControlV1411(){
  const view=document.getElementById('view');
  if(!view||!token) return;
  if(document.getElementById('sectionClearCardV1411')) return;
  const key=current;
  if(!CLEARABLE_SECTIONS_V1411[key]) return;
  let counts={}; try{counts=await api('/section_counts')}catch(e){counts={}}
  const n=Number(counts[key]||0);
  if(n<=0) return;
  const card=document.createElement('div');
  card.id='sectionClearCardV1411';
  card.className='card sectionClearCard';
  card.innerHTML=`<div class="sectionTitle"><div><h3>${attentionNameV1411(key)} Attention Items</h3><p>${n} item(s) need review in this section.</p></div><button class="danger" onclick="clearSectionAlertsV1411('${key}')">Clear Section Alerts</button></div>`;
  view.prepend(card);
}
const _v1411ShowBase=show;
show=async function(name){await _v1411ShowBase(name); await injectClearSectionControlV1411().catch(()=>{}); await updateSectionBadges().catch(()=>{});};
const _v1411RefreshBase=refreshAll;
refreshAll=async function(){await _v1411RefreshBase(); await injectClearSectionControlV1411().catch(()=>{}); await updateSectionBadges().catch(()=>{});};


/* ===== DPN v14.14 User Settings Tab ===== */
async function settingsPanelV1414(){
  const profile = await api('/settings/profile').catch(async()=>({user:(await api('/me')).user}));
  const u = profile.user || me || {};
  $('#view').innerHTML = `
    <div class="settingsGrid">
      <div class="card settingsHero">
        <h2>User Settings</h2>
        <p>Manage your account information and password for the DPN Executive Control System.</p>
        <div class="profileLine"><b>${esc(u.name||'User')}</b> ${clearanceBadge(u.clearance||'Green')} <span>${esc(u.role||'')}</span></div>
      </div>
      <div class="card">
        <h3>Profile Information</h3>
        <div class="form settingsForm">
          <label>Name<input id="set_name" value="${esc(u.name||'')}" placeholder="Full Name"></label>
          <label>Company Email<input id="set_email" value="${esc(u.email||'')}" placeholder="Company Email"></label>
          <label>Extension<input id="set_extension" value="${esc(u.extension||'')}" placeholder="Extension"></label>
          <label>RFID / Badge UID<input id="set_rfid" value="${esc(u.rfid||'')}" placeholder="RFID UID"></label>
        </div>
        <button onclick="saveProfileSettingsV1414()">Save Profile Information</button>
      </div>
      <div class="card">
        <h3>Change Password</h3>
        <div class="form settingsForm">
          <label>Current Password<input id="current_password" type="password" placeholder="Current Password"></label>
          <label>New Password<input id="new_password" type="password" placeholder="New Password"></label>
          <label>Confirm New Password<input id="confirm_password" type="password" placeholder="Confirm New Password"></label>
        </div>
        <button class="danger" onclick="changePasswordSettingsV1414()">Change Password</button>
        <p class="muted">Use a strong password before production use. Password changes are audit logged.</p>
      </div>
      <div class="card">
        <h3>Account Access</h3>
        <p><b>Role:</b> ${esc(u.role||'')}</p>
        <p><b>Clearance:</b> ${clearanceBadge(u.clearance||'Green')}</p>
        <p><b>CEO Override:</b> ${Number(u.is_ceo||0)===1?'Enabled':'Disabled'}</p>
        <p class="muted">Role, clearance, and CEO override are controlled by Purple Clearance administrators in Users / Clearances.</p>
      </div>
    </div>`;
}
async function saveProfileSettingsV1414(){
  const payload={name:$('#set_name').value,email:$('#set_email').value,extension:$('#set_extension').value,rfid:$('#set_rfid').value};
  const r=await api('/settings/profile',{method:'POST',body:JSON.stringify(payload)});
  if(r.user){me=r.user;localStorage.setItem('dpn_me',JSON.stringify(me));renderSocUser&&renderSocUser();}
  toast('Profile updated');
  await settingsPanelV1414();
}
async function changePasswordSettingsV1414(){
  const current_password=$('#current_password').value;
  const new_password=$('#new_password').value;
  const confirm_password=$('#confirm_password').value;
  if(!new_password || new_password.length<6) return toast('New password must be at least 6 characters');
  if(new_password!==confirm_password) return toast('New passwords do not match');
  await api('/settings/password',{method:'POST',body:JSON.stringify({current_password,new_password})});
  toast('Password changed');
  $('#current_password').value='';$('#new_password').value='';$('#confirm_password').value='';
}
const _v1414ShowBase=show;
show=async function(name){
  current=name;
  if(name==='settings'){
    try{await settingsPanelV1414(); await updateSectionBadges().catch(()=>{});}catch(e){$('#view').innerHTML=`<div class="card bad">${esc(e.message)}</div>`}
    return;
  }
  return _v1414ShowBase(name);
};


/* ===== DPN v14.15 Performance Optimization Layer ===== */
const PERF_V1415={counts:null,countsAt:0,headerAt:0,headerBusy:null,countsBusy:null,ttl:3500,slowTtl:8000};
function _v1415Fresh(ts,ttl=PERF_V1415.ttl){return Date.now()-ts<ttl;}
async function _v1415Counts(force=false){
  if(!token) return {};
  if(!force && PERF_V1415.counts && _v1415Fresh(PERF_V1415.countsAt)) return PERF_V1415.counts;
  if(PERF_V1415.countsBusy) return PERF_V1415.countsBusy;
  PERF_V1415.countsBusy=api('/section_counts').then(c=>{PERF_V1415.counts=c||{};PERF_V1415.countsAt=Date.now();return PERF_V1415.counts;}).catch(()=>PERF_V1415.counts||{}).finally(()=>{PERF_V1415.countsBusy=null;});
  return PERF_V1415.countsBusy;
}
updateSectionBadges=async function(force=false){
  if(!token) return;
  const counts=await _v1415Counts(force);
  document.querySelectorAll('aside button').forEach(btn=>{
    const key=navKeyFromButtonV1410(btn);
    const badge=ensureNavBadgeV1410(btn,key);
    if(!badge) return;
    const n=Number(counts[key]||0);
    badge.textContent=n>99?'99+':String(n);
    badge.classList.toggle('hiddenCount',n<=0);
    btn.classList.toggle('hasSectionCount',n>0);
    btn.title=n>0?`${btn.dataset.label||btn.textContent.trim()} — ${n} item(s) need attention`:(btn.dataset.label||btn.textContent.trim());
  });
};
updateHeaderStatus=async function(force=false){
  if(!token) return;
  if(!force && _v1415Fresh(PERF_V1415.headerAt)) return updateSectionBadges(false);
  if(PERF_V1415.headerBusy) return PERF_V1415.headerBusy;
  PERF_V1415.headerBusy=(async()=>{
    try{
      const [servers,counts]=await Promise.all([api('/servers').catch(()=>[]),_v1415Counts(force)]);
      const c={Purple:0,Red:0,Yellow:0,Green:0};
      servers.forEach(s=>{let k=s.clearance_required||s.clearance||'Green'; c[k]=(c[k]||0)+1;});
      [['Purple','purpleCount'],['Red','redCount'],['Yellow','yellowCount'],['Green','greenCount']].forEach(([k,id])=>{const el=document.getElementById(id); if(el) el.textContent=c[k]||0;});
      const badge=document.getElementById('alertBadge'); if(badge) badge.textContent=Number(counts.alerts||0);
      await updateSectionBadges(false);
      PERF_V1415.headerAt=Date.now();
    }finally{PERF_V1415.headerBusy=null;}
  })();
  return PERF_V1415.headerBusy;
};
async function injectClearSectionControlV1411(){
  const view=document.getElementById('view');
  if(!view||!token) return;
  if(document.getElementById('sectionClearCardV1411')) return;
  const key=current;
  if(!CLEARABLE_SECTIONS_V1411[key]) return;
  const counts=await _v1415Counts(false);
  const n=Number(counts[key]||0);
  if(n<=0) return;
  const card=document.createElement('div');
  card.id='sectionClearCardV1411';
  card.className='card sectionClearCard';
  card.innerHTML=`<div class="sectionTitle"><div><h3>${attentionNameV1411(key)} Attention Items</h3><p>${n} item(s) need review in this section.</p></div><button class="danger" onclick="clearSectionAlertsV1411('${key}')">Clear Section Alerts</button></div>`;
  view.prepend(card);
}
const _v1415ShowBase=show;
show=async function(name){
  current=name;
  const view=document.getElementById('view');
  if(view) view.classList.add('loadingLight');
  try{return await _v1415ShowBase(name);}finally{
    if(view) view.classList.remove('loadingLight');
    // Fast cached badge/header update; does not refetch on every click.
    updateHeaderStatus(false).catch(()=>{});
  }
};
refreshAll=async function(){PERF_V1415.countsAt=0; PERF_V1415.headerAt=0; await show(current); await updateHeaderStatus(true);};
async function clearSectionAlertsV1411(key){
  key=key||current;
  if(!CLEARABLE_SECTIONS_V1411[key]) return toast('This section has no clearable alerts.');
  if(!confirm('Clear/acknowledge attention items in '+attentionNameV1411(key)+'?')) return;
  const r=await api('/sections/'+key+'/clear',{method:'POST'});
  PERF_V1415.countsAt=0; PERF_V1415.headerAt=0;
  toast(r.message||('Cleared '+attentionNameV1411(key)));
  await show(current);
  await updateHeaderStatus(true).catch(()=>{});
}
// Auto-refresh lightweight counters every 10 seconds, not on every render chain.
window.DPN_PERF_COUNTER_TIMER=setInterval(()=>{ if(token && document.visibilityState==='visible') updateHeaderStatus(false).catch(()=>{}); },30000);


/* ===== DPN v17 Company Documents Secure Library ===== */

/* ===== DPN v17.9 ALWAYS-VISIBLE DOCUMENT CLEARANCE UI ===== */
function docsV179ClearanceToolbar(selected,currentFolder){
  const hasSelected = !!(selected && selected.id);
  const selectedText = hasSelected ? `${selected.kind==='folder'?'Selected Folder':'Selected File'}: ${esc(selected.name||selected.title||selected.filename||'Selected item')}` : 'No file or folder selected';
  const currentFolderId = Number(currentFolder?.id || DOCS_V175.folderId || 0);
  const currentFolderName = currentFolder?.name || (Number(DOCS_V175.folderId)===0?'Root Folder':'Current Folder');
  return `<div class="docClearanceManager v179AlwaysVisible">
    <div class="docClearanceTitle"><b>🔐 Document / Folder Clearance Control</b><span>${selectedText}</span></div>
    <div class="docClearanceManagerRow">
      <select id="doc_v179_clearance_level">
        <option value="Green">Green Clearance</option>
        <option value="Yellow">Yellow Clearance</option>
        <option value="Red">Red Clearance</option>
        <option value="Purple">Purple Clearance</option>
      </select>
      <label class="miniCheck"><input id="doc_v179_recursive" type="checkbox" checked> Apply recursively to folder contents</label>
      <button class="purple" onclick="docsV179ApplySelectedClearance()" ${hasSelected?'':'disabled'}>Change Selected Clearance</button>
      <button class="purple" onclick="docsV179ApplyCurrentFolderClearance(${currentFolderId}, ${JSON.stringify(currentFolderName)})">Change Current Folder Clearance</button>
    </div>
    <small>Select any file/folder, then use this bar. It updates the SQL database and writes an audit log.</small>
  </div>`;
}
async function docsV179ApplySelectedClearance(){
  if(!DOCS_V175.selectedType || !DOCS_V175.selectedId) return toast('Select a file or folder first.');
  const clearance_required=document.getElementById('doc_v179_clearance_level')?.value || 'Green';
  const recursive=document.getElementById('doc_v179_recursive')?.checked ? 1 : 0;
  const kind=DOCS_V175.selectedType; const id=Number(DOCS_V175.selectedId);
  const endpoint=kind==='folder'?`/company_document_folders/${id}/clearance`:`/company_documents/${id}/clearance`;
  if(!confirm(`Change selected ${kind} clearance to ${clearance_required}?`)) return;
  await api(endpoint,{method:'POST',body:JSON.stringify({clearance_required,recursive})});
  toast(`Selected ${kind} clearance changed to ${clearance_required}`); show('company_documents');
}
async function docsV179ApplyCurrentFolderClearance(folderId,folderName){
  const id=Number(folderId||0); if(!id) return toast('Open or select a created folder first. Root cannot be directly reclassified.');
  const clearance_required=document.getElementById('doc_v179_clearance_level')?.value || 'Green';
  const recursive=document.getElementById('doc_v179_recursive')?.checked ? 1 : 0;
  if(!confirm(`Change folder "${folderName}" clearance to ${clearance_required}?`+(recursive?' This will include folder contents.':''))) return;
  await api(`/company_document_folders/${id}/clearance`,{method:'POST',body:JSON.stringify({clearance_required,recursive})});
  toast(`Folder clearance changed to ${clearance_required}`); show('company_documents');
}

async function companyDocumentsPanel(){
  const rows=await api('/company_documents');
  const sections={Green:[],Yellow:[],Red:[],Purple:[]};
  rows.filter(d=>String(d.status||'Active')!=='Deleted').forEach(d=>{const c=d.clearance_required||'Green'; (sections[c]||sections.Green).push(d);});
  const groups=['Green','Yellow','Red','Purple'].map(c=>`<div class="docClearanceGroup ${clearanceClass(c)}"><div class="sectionTitle"><h3>${c} Clearance Documents</h3>${clearanceBadge(c)}</div>${sections[c].length?sections[c].map(docCard).join(''):'<div class="mutedCard">No documents stored for this clearance.</div>'}</div>`).join('');
  $('#view').innerHTML=`<div class="sectionTitle"><div><h2>Company Documents</h2><p>Secure employee document library separated by clearance level. Users only see documents allowed by their clearance.</p></div><button onclick="document.getElementById('doc_file').click()">Select File</button></div>
  <div class="card"><h3>Upload Company Document</h3><div class="form"><input id="doc_title" placeholder="Document Title"><input id="doc_category" placeholder="Category / Department"><input id="doc_version" value="1.0" placeholder="Version">${clearanceSelect('doc_clearance','Green')}<input id="doc_desc" placeholder="Description"><input id="doc_file" type="file"></div><button onclick="uploadCompanyDocument()">Upload Secure Document</button><p class="muted">Files are stored in SQL as encrypted data and downloads are filtered by clearance.</p></div>
  <div class="docGrid">${groups}</div>`;
}
function docCard(d){return `<div class="docCard"><div><b>${esc(d.title||d.filename)}</b><small>${esc(d.category||'General')} • v${esc(d.version||'1.0')} • ${esc(d.filename||'')}</small><p>${esc(d.description||'')}</p><small>Uploaded by ${esc(d.uploaded_by||'')} • ${esc(d.uploaded_at||'')} • ${Math.round((Number(d.size_bytes)||0)/1024)} KB</small></div><div class="docActions">${clearanceBadge(d.clearance_required||'Green')}<button onclick="downloadCompanyDocument(${d.id})">Download</button><button class="danger" onclick="deleteCompanyDocument(${d.id},'${esc(d.title||d.filename)}')">Delete</button></div></div>`}
async function uploadCompanyDocument(){
  const file=document.getElementById('doc_file').files[0];
  if(!file) return toast('Select a file first.');
  const b64=await fileToBase64(file);
  const payload={title:$('#doc_title').value||file.name,category:$('#doc_category').value||'General',version:$('#doc_version').value||'1.0',clearance_required:$('#doc_clearance').value||'Green',description:$('#doc_desc').value||'',filename:file.name,mime_type:file.type||'application/octet-stream',size_bytes:file.size,data_base64:b64};
  await api('/company_documents',{method:'POST',body:JSON.stringify(payload)});
  PERF_V1415.countsAt=0; PERF_V1415.headerAt=0;
  toast('Company document uploaded'); show('company_documents');
}
function fileToBase64(file){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]||'');r.onerror=reject;r.readAsDataURL(file);});}
async function downloadCompanyDocument(id){
  const d=await api('/company_documents/'+id+'/download');
  const a=document.createElement('a');
  a.href='data:'+(d.mime_type||'application/octet-stream')+';base64,'+(d.data_base64||'');
  a.download=d.filename||((d.title||'company-document')+'.bin');
  document.body.appendChild(a); a.click(); a.remove();
}
async function deleteCompanyDocument(id,title){
  if(!confirm('Delete company document: '+title+'?')) return;
  await api('/company_documents/'+id,{method:'DELETE'});
  toast('Company document deleted'); show('company_documents');
}
// v17.2: route handled directly in primary show() to prevent fallback to Command Center.

/* ===== DPN v17.1 Company Documents File Explorer Repair ===== */
let DOCS_V171={folder:'All',selected:null,query:'',sort:'newest'};
function docIcon(name,mime){
  const n=String(name||'').toLowerCase(); const m=String(mime||'').toLowerCase();
  if(m.includes('pdf')||n.endsWith('.pdf')) return '📕';
  if(n.endsWith('.doc')||n.endsWith('.docx')) return '📘';
  if(n.endsWith('.xls')||n.endsWith('.xlsx')||n.endsWith('.csv')) return '📗';
  if(n.endsWith('.ppt')||n.endsWith('.pptx')) return '📙';
  if(m.includes('image')||/\.(png|jpg|jpeg|webp|gif)$/i.test(n)) return '🖼️';
  if(/\.(zip|rar|7z)$/i.test(n)) return '🗜️';
  return '📄';
}
function fmtBytes(n){n=Number(n)||0; if(n<1024) return n+' B'; if(n<1048576) return Math.round(n/1024)+' KB'; return (n/1048576).toFixed(1)+' MB';}
function docDate(s){try{return s?new Date(String(s).replace(' ','T')).toLocaleString():''}catch(e){return s||''}}
function docsFilterRows(rows){
  let out=(rows||[]).filter(d=>String(d.status||'Active')!=='Deleted');
  if(DOCS_V171.folder && DOCS_V171.folder!=='All') out=out.filter(d=>(d.clearance_required||'Green')===DOCS_V171.folder || (d.category||'General')===DOCS_V171.folder);
  const q=String(DOCS_V171.query||'').toLowerCase().trim();
  if(q) out=out.filter(d=>[d.title,d.filename,d.category,d.description,d.version,d.uploaded_by,d.clearance_required].join(' ').toLowerCase().includes(q));
  out.sort((a,b)=>{
    if(DOCS_V171.sort==='name') return String(a.title||a.filename||'').localeCompare(String(b.title||b.filename||''));
    if(DOCS_V171.sort==='clearance') return (CLEARANCE_RANK?.[a.clearance_required]||0)-(CLEARANCE_RANK?.[b.clearance_required]||0);
    if(DOCS_V171.sort==='size') return (Number(b.size_bytes)||0)-(Number(a.size_bytes)||0);
    return String(b.uploaded_at||'').localeCompare(String(a.uploaded_at||''));
  });
  return out;
}
async function companyDocumentsPanel(){
  let rows=[]; try{rows=await api('/company_documents')}catch(e){$('#view').innerHTML=`<div class="card"><h2>Company Documents</h2><p class="dangerText">Unable to load company documents: ${esc(e.message||e)}</p></div>`;return;}
  const active=rows.filter(d=>String(d.status||'Active')!=='Deleted');
  const folders=['All','Green','Yellow','Red','Purple'];
  const categories=[...new Set(active.map(d=>d.category||'General').filter(Boolean))].sort();
  const counts={All:active.length,Green:0,Yellow:0,Red:0,Purple:0}; active.forEach(d=>{counts[d.clearance_required||'Green']=(counts[d.clearance_required||'Green']||0)+1});
  const visible=docsFilterRows(active); if(!DOCS_V171.selected && visible[0]) DOCS_V171.selected=visible[0].id;
  const selected=active.find(d=>String(d.id)===String(DOCS_V171.selected))||visible[0]||null;
  const folderButtons=folders.map(f=>`<button class="folderBtn ${DOCS_V171.folder===f?'active':''}" onclick="DOCS_V171.folder='${f}';DOCS_V171.selected=null;show('company_documents')"><span class="folderName">${f==='All'?'🗂️':(f==='Purple'?'🟣':f==='Red'?'🔴':f==='Yellow'?'🟡':'🟢')} ${f}${f==='All'?' Documents':' Clearance'}</span><span class="folderCount">${counts[f]||0}</span></button>`).join('');
  const categoryButtons=categories.map(c=>`<button class="folderBtn ${DOCS_V171.folder===c?'active':''}" onclick="DOCS_V171.folder=${JSON.stringify(c)};DOCS_V171.selected=null;show('company_documents')"><span class="folderName">📁 ${esc(c)}</span><span class="folderCount">${active.filter(d=>(d.category||'General')===c).length}</span></button>`).join('');
  const rowsHtml=visible.length?visible.map(d=>`<tr class="${String(selected?.id)===String(d.id)?'selected':''}" onclick="DOCS_V171.selected=${d.id};show('company_documents')"><td><div class="fileNameCell"><span class="fileIcon">${docIcon(d.filename,d.mime_type)}</span><span class="fileMeta"><b>${esc(d.title||d.filename)}</b><small>${esc(d.description||d.filename||'No description')}</small></span></div></td><td>${clearanceBadge(d.clearance_required||'Green')}</td><td>${esc(d.category||'General')}</td><td>${fmtBytes(d.size_bytes)}</td><td>${docDate(d.uploaded_at)}</td><td onclick="event.stopPropagation()"><div class="docActionRow"><button onclick="downloadCompanyDocument(${d.id})">Download</button><button class="danger" onclick="deleteCompanyDocument(${d.id},${JSON.stringify(d.title||d.filename||'document')})">Delete</button></div></td></tr>`).join(''):`<tr><td colspan="6"><div class="docsEmpty">No documents found in this folder/filter.</div></td></tr>`;
  const detail=selected?`<div class="detailFileIcon">${docIcon(selected.filename,selected.mime_type)}</div><h3>${esc(selected.title||selected.filename)}</h3><p>${esc(selected.description||'No description added.')}</p><div class="detailRows"><div><span>Filename</span><b>${esc(selected.filename||'')}</b></div><div><span>Clearance</span><b>${clearanceBadge(selected.clearance_required||'Green')}</b></div><div><span>Category</span><b>${esc(selected.category||'General')}</b></div><div><span>Version</span><b>${esc(selected.version||'1.0')}</b></div><div><span>Size</span><b>${fmtBytes(selected.size_bytes)}</b></div><div><span>Uploaded By</span><b>${esc(selected.uploaded_by||'')}</b></div><div><span>Uploaded</span><b>${docDate(selected.uploaded_at)}</b></div></div><div class="docActionRow"><button onclick="downloadCompanyDocument(${selected.id})">Download</button><button class="danger" onclick="deleteCompanyDocument(${selected.id},${JSON.stringify(selected.title||selected.filename||'document')})">Delete</button></div>`:`<div class="docsEmpty">Select a file to view details.</div>`;
  $('#view').innerHTML=`<div class="docsExplorer"><section class="docsSidebar"><h3>Company Documents</h3><div class="docsHint">File-explorer style library. Documents are separated by clearance and filtered by the logged-in user's allowed access.</div><div class="folderTree">${folderButtons}</div><h3>Categories</h3><div class="folderTree">${categoryButtons||'<div class="mutedCard">No categories yet.</div>'}</div></section><section class="docsMain"><div class="docsToolbar"><div class="docsToolbarTop"><div><h2>Document File Explorer</h2><div class="docsBreadcrumb">DPN ECS <span>›</span> <b>${esc(DOCS_V171.folder)}</b> <span>›</span> ${visible.length} file(s)</div></div><div class="docActionRow"><button onclick="toggleDocUpload()">Upload Document</button><button onclick="show('company_documents')">Refresh</button></div></div><div class="docsTools"><input id="doc_search" placeholder="Search documents, filename, category, description..." value="${esc(DOCS_V171.query||'')}" oninput="DOCS_V171.query=this.value;show('company_documents')"><select id="doc_folder_select" onchange="DOCS_V171.folder=this.value;DOCS_V171.selected=null;show('company_documents')">${['All','Green','Yellow','Red','Purple',...categories].map(f=>`<option ${DOCS_V171.folder===f?'selected':''}>${esc(f)}</option>`).join('')}</select><select onchange="DOCS_V171.sort=this.value;show('company_documents')"><option value="newest" ${DOCS_V171.sort==='newest'?'selected':''}>Newest First</option><option value="name" ${DOCS_V171.sort==='name'?'selected':''}>Name A-Z</option><option value="clearance" ${DOCS_V171.sort==='clearance'?'selected':''}>Clearance</option><option value="size" ${DOCS_V171.sort==='size'?'selected':''}>Largest Size</option></select></div></div><div id="doc_upload_panel" class="docsUploadPanel"><h3>Upload Company Document</h3><div class="form"><input id="doc_title" placeholder="Document Title"><input id="doc_category" placeholder="Folder / Category / Department" value="${['Green','Yellow','Red','Purple','All'].includes(DOCS_V171.folder)?'General':esc(DOCS_V171.folder)}"><input id="doc_version" value="1.0" placeholder="Version">${clearanceSelect('doc_clearance',['Green','Yellow','Red','Purple'].includes(DOCS_V171.folder)?DOCS_V171.folder:'Green')}<input id="doc_desc" placeholder="Description"></div><label class="dropZone">Click to choose file<input id="doc_file" type="file"></label><br><button onclick="uploadCompanyDocument()">Upload Secure Document</button><p class="muted">Uploaded files are stored encrypted and audited for upload, download, and delete actions.</p></div><div class="docsTableWrap"><table class="docsTable"><thead><tr><th>Name</th><th>Clearance</th><th>Category</th><th>Size</th><th>Uploaded</th><th>Actions</th></tr></thead><tbody>${rowsHtml}</tbody></table></div></section><aside class="docsDetails">${detail}</aside></div>`;
}
function toggleDocUpload(){const p=document.getElementById('doc_upload_panel'); if(p) p.classList.toggle('open');}
async function uploadCompanyDocument(){
  const file=document.getElementById('doc_file')?.files?.[0]; if(!file) return toast('Select a file first.');
  const b64=await fileToBase64(file);
  const payload={title:$('#doc_title').value||file.name,category:$('#doc_category').value||'General',version:$('#doc_version').value||'1.0',clearance_required:$('#doc_clearance').value||'Green',description:$('#doc_desc').value||'',filename:file.name,mime_type:file.type||'application/octet-stream',size_bytes:file.size,data_base64:b64};
  await api('/company_documents',{method:'POST',body:JSON.stringify(payload)});
  PERF_V1415.countsAt=0; PERF_V1415.headerAt=0; DOCS_V171.folder=payload.clearance_required; DOCS_V171.query=''; DOCS_V171.selected=null;
  toast('Company document uploaded'); show('company_documents');
}
async function deleteCompanyDocument(id,title){
  if(!confirm('Delete company document: '+title+'?')) return;
  await api('/company_documents/'+id,{method:'DELETE'});
  PERF_V1415.countsAt=0; PERF_V1415.headerAt=0; DOCS_V171.selected=null;
  toast('Company document deleted'); show('company_documents');
}
async function downloadCompanyDocument(id){
  const d=await api('/company_documents/'+id+'/download');
  const a=document.createElement('a');
  a.href='data:'+(d.mime_type||'application/octet-stream')+';base64,'+(d.data_base64||'');
  a.download=d.filename||((d.title||'company-document')+'.bin');
  document.body.appendChild(a); a.click(); a.remove();
}

/* ===== DPN v17.3 FINAL COMPANY DOCUMENTS ROUTE OVERRIDE =====
   This must stay at the very end of control.js because older version wrappers
   replaced show() after the first v17.2 fix. Without this final override, the
   Company Documents button falls through to Command Center. */
const _dpnDocsFinalShowV173 = show;
show = async function(name){
  current = name;
  const normalized = String(name || '').replace('-', '_');
  const title = document.getElementById('title');
  if(title) title.textContent = normalized.replaceAll('_',' ').toUpperCase();
  if(['company_documents','documents','companydocs','company_docs'].includes(normalized)){
    try{
      await updateHeaderStatus?.().catch(()=>{});
      return await companyDocumentsPanel();
    }catch(e){
      const view=document.getElementById('view');
      if(view) view.innerHTML = `<div class="card bad"><h3>Company Documents Error</h3><p>${esc(e.message||e)}</p><button onclick="show('company_documents')">Retry Company Documents</button></div>`;
      console.error(e);
      return;
    }
  }
  return _dpnDocsFinalShowV173(name);
};

/* ===== DPN v17.4 ENCRYPTED COMPANY DOCUMENT FOLDERS + STRUCTURE UPLOAD ===== */
const DOCS_V174={folderId:0,selected:null,query:'',sort:'name',view:'list'};
async function companyDocumentsPanel(){
  let docs=[],folders=[];
  try{docs=await api('/company_documents'); folders=await api('/company_document_folders');}
  catch(e){$('#view').innerHTML=`<div class="card bad"><h2>Company Documents</h2><p>Unable to load encrypted document library: ${esc(e.message||e)}</p><button onclick="show('company_documents')">Retry</button></div>`;return;}
  docs=(docs||[]).filter(d=>String(d.status||'Active')!=='Deleted'); folders=(folders||[]).filter(f=>String(f.status||'Active')!=='Deleted');
  const currentFolder=folders.find(f=>Number(f.id)===Number(DOCS_V174.folderId));
  let visible=docs.filter(d=>Number(d.folder_id||0)===Number(DOCS_V174.folderId));
  if(DOCS_V174.folderId===-1) visible=docs;
  if(DOCS_V174.query){const q=DOCS_V174.query.toLowerCase(); visible=visible.filter(d=>[d.title,d.filename,d.path,d.category,d.description,d.tags,d.clearance_required].join(' ').toLowerCase().includes(q));}
  visible.sort((a,b)=>DOCS_V174.sort==='newest'?String(b.uploaded_at||'').localeCompare(String(a.uploaded_at||'')):DOCS_V174.sort==='size'?(Number(b.size_bytes||0)-Number(a.size_bytes||0)):String(a.title||a.filename||'').localeCompare(String(b.title||b.filename||'')));
  if(!DOCS_V174.selected && visible[0]) DOCS_V174.selected=visible[0].id;
  const selected=docs.find(d=>String(d.id)===String(DOCS_V174.selected));
  const children=folders.filter(f=>Number(f.parent_id||0)===Number(DOCS_V174.folderId));
  const sidebar=docsFolderTree(folders, docs);
  const folderCards=children.map(f=>`<div class="docFolderCard" onclick="DOCS_V174.folderId=${Number(f.id)};DOCS_V174.selected=null;show('company_documents')"><div class="folderBig">📁</div><b>${esc(f.name)}</b><small>${esc(f.path||f.name)}</small><span>${clearanceBadge(f.clearance_required||'Green')}</span></div>`).join('');
  const rows=visible.map(d=>`<tr class="${String(selected?.id)===String(d.id)?'selected':''}" onclick="DOCS_V174.selected=${Number(d.id)};show('company_documents')"><td><div class="fileNameCell"><span class="fileIcon">${docIcon(d.filename,d.mime_type)}</span><span class="fileMeta"><b>${esc(d.title||d.filename)}</b><small>${esc(d.path||d.filename||'')}</small></span></div></td><td>${clearanceBadge(d.clearance_required||'Green')}</td><td>${esc(d.category||'General')}</td><td>${fmtBytes(d.size_bytes)}</td><td>${docDate(d.uploaded_at)}</td><td onclick="event.stopPropagation()"><button onclick="downloadCompanyDocument(${Number(d.id)})">Download</button><button class="danger" onclick="deleteCompanyDocument(${Number(d.id)},${JSON.stringify(d.title||d.filename||'document')})">Delete</button></td></tr>`).join('') || `<tr><td colspan="6"><div class="docsEmpty">No files in this folder.</div></td></tr>`;
  const detail=selected?`<div class="detailFileIcon">${docIcon(selected.filename,selected.mime_type)}</div><h3>${esc(selected.title||selected.filename)}</h3><p>${esc(selected.description||'No description added.')}</p><div class="detailRows"><div><span>Database ID</span><b>${Number(selected.id)}</b></div><div><span>Path</span><b>${esc(selected.path||selected.filename||'')}</b></div><div><span>Filename</span><b>${esc(selected.filename||'')}</b></div><div><span>Clearance</span><b>${clearanceBadge(selected.clearance_required||'Green')}</b></div><div><span>Size</span><b>${fmtBytes(selected.size_bytes)}</b></div><div><span>Encrypted</span><b>${Number(selected.encrypted)?'Yes':'No'}</b></div><div><span>Uploaded By</span><b>${esc(selected.uploaded_by||'')}</b></div><div><span>Uploaded</span><b>${docDate(selected.uploaded_at)}</b></div></div><div class="docActionRow"><button onclick="downloadCompanyDocument(${Number(selected.id)})">Download</button><button class="danger" onclick="deleteCompanyDocument(${Number(selected.id)},${JSON.stringify(selected.title||selected.filename||'document')})">Delete</button></div>`:`<div class="docsEmpty">Select a file to view details.</div>`;
  $('#view').innerHTML=`<div class="docsExplorer v174"><section class="docsSidebar"><h3>Company Documents</h3><button class="folderBtn ${DOCS_V174.folderId===-1?'active':''}" onclick="DOCS_V174.folderId=-1;DOCS_V174.selected=null;show('company_documents')"><span>🗂️ All Documents</span><span class="folderCount">${docs.length}</span></button><button class="folderBtn ${DOCS_V174.folderId===0?'active':''}" onclick="DOCS_V174.folderId=0;DOCS_V174.selected=null;show('company_documents')"><span>🏠 Root</span><span class="folderCount">${docs.filter(d=>Number(d.folder_id||0)===0).length}</span></button><div class="folderTreeNested">${sidebar}</div></section><section class="docsMain"><div class="docsToolbar"><div class="docsToolbarTop"><div><h2>Encrypted Document File Explorer</h2><div class="docsBreadcrumb">DPN ECS › <b>${esc(currentFolder?.path || (DOCS_V174.folderId===-1?'All Documents':'Root'))}</b> › ${visible.length} file(s)</div></div><div class="docActionRow"><button onclick="openCreateFolderPanel()">New Folder</button><button onclick="openUploadPanel(false)">Upload Files</button><button onclick="openUploadPanel(true)">Upload Folder Structure</button><button onclick="show('company_documents')">Refresh</button></div></div><div class="docsTools"><input id="docs_search_v174" placeholder="Search files, paths, tags, descriptions..." value="${esc(DOCS_V174.query)}" oninput="DOCS_V174.query=this.value;show('company_documents')"><select onchange="DOCS_V174.sort=this.value;show('company_documents')"><option value="name" ${DOCS_V174.sort==='name'?'selected':''}>Name A-Z</option><option value="newest" ${DOCS_V174.sort==='newest'?'selected':''}>Newest First</option><option value="size" ${DOCS_V174.sort==='size'?'selected':''}>Largest Size</option></select>${DOCS_V174.folderId>0?`<button class="danger" onclick="deleteCompanyFolder(${DOCS_V174.folderId},${JSON.stringify(currentFolder?.name||'folder')})">Delete Current Folder</button>`:''}</div></div><div id="docs_modal_area"></div>${children.length?`<div class="folderGrid">${folderCards}</div>`:''}<div class="docsTableWrap"><table class="docsTable"><thead><tr><th>Name / Path</th><th>Clearance</th><th>Category</th><th>Size</th><th>Uploaded</th><th>Actions</th></tr></thead><tbody>${rows}</tbody></table></div></section><aside class="docsDetails">${detail}</aside></div>`;
}
function docsFolderTree(folders,docs,parent=0,depth=0){
  return folders.filter(f=>Number(f.parent_id||0)===Number(parent)).map(f=>{const count=docs.filter(d=>Number(d.folder_id||0)===Number(f.id)).length;return `<button class="folderBtn nested ${DOCS_V174.folderId===Number(f.id)?'active':''}" style="--depth:${depth}" onclick="DOCS_V174.folderId=${Number(f.id)};DOCS_V174.selected=null;show('company_documents')"><span>📁 ${esc(f.name)}</span><span class="folderCount">${count}</span></button>${docsFolderTree(folders,docs,f.id,depth+1)}`}).join('');
}
function openCreateFolderPanel(){
  const a=document.getElementById('docs_modal_area'); if(!a) return;
  a.innerHTML=`<div class="docsUploadPanel open"><h3>Create Folder</h3><div class="form"><input id="new_folder_name" placeholder="Folder name"><select id="new_folder_parent"><option value="${Number(DOCS_V174.folderId>0?DOCS_V174.folderId:0)}">Current folder</option><option value="0">Root</option></select>${clearanceSelect('new_folder_clearance','Green')}</div><button onclick="createCompanyFolder()">Create Folder</button><button onclick="document.getElementById('docs_modal_area').innerHTML=''">Cancel</button></div>`;
}
async function createCompanyFolder(){
  const name=document.getElementById('new_folder_name').value.trim(); if(!name) return toast('Folder name required');
  const parent_id=Number(document.getElementById('new_folder_parent').value||0); const clearance_required=document.getElementById('new_folder_clearance').value||'Green';
  const r=await api('/company_document_folders',{method:'POST',body:JSON.stringify({name,parent_id,clearance_required})});
  DOCS_V174.folderId=Number(r.id||0); DOCS_V174.selected=null; toast('Folder created'); show('company_documents');
}
function openUploadPanel(folderMode=false){
  const a=document.getElementById('docs_modal_area'); if(!a) return;
  a.innerHTML=`<div class="docsUploadPanel open"><h3>${folderMode?'Upload Folder Structure':'Upload Files'}</h3><div class="form"><input id="doc_category" placeholder="Category / Department" value="General"><input id="doc_version" value="1.0" placeholder="Version">${clearanceSelect('doc_clearance','Green')}<input id="doc_tags" placeholder="Tags"><input id="doc_desc" placeholder="Description"></div><label class="dropZone">${folderMode?'Choose a folder. Nested folders and file paths are preserved in SQL.':'Choose one or more files.'}<input id="doc_files" type="file" multiple ${folderMode?'webkitdirectory directory':''}></label><br><button onclick="uploadCompanyDocumentsV174(${folderMode?'true':'false'})">Upload Encrypted</button><button onclick="document.getElementById('docs_modal_area').innerHTML=''">Cancel</button><p class="muted">File bytes are encrypted before storage in the SQL database. Folder records and file metadata are stored in database tables for the explorer view.</p></div>`;
}
async function uploadCompanyDocumentsV174(folderMode=false){
  const input=document.getElementById('doc_files'); const files=[...(input?.files||[])]; if(!files.length) return toast('Select file(s) first.');
  const clearance_required=document.getElementById('doc_clearance').value||'Green'; const category=document.getElementById('doc_category').value||'General'; const version=document.getElementById('doc_version').value||'1.0'; const description=document.getElementById('doc_desc').value||''; const tags=document.getElementById('doc_tags').value||'';
  let folderCache={}; let uploaded=0;
  for(const file of files){
    let folder_id=Number(DOCS_V174.folderId>0?DOCS_V174.folderId:0); let rel=file.webkitRelativePath||file.name;
    if(folderMode && file.webkitRelativePath){
      const parts=file.webkitRelativePath.split('/').filter(Boolean); const fileName=parts.pop(); let parent=Number(DOCS_V174.folderId>0?DOCS_V174.folderId:0); let built='';
      for(const part of parts){
        built=(built?built+'/':'')+part; const key=parent+':'+built;
        if(!folderCache[key]){const r=await api('/company_document_folders',{method:'POST',body:JSON.stringify({name:part,parent_id:parent,clearance_required})}); folderCache[key]=Number(r.id);}
        parent=folderCache[key];
      }
      folder_id=parent; rel=(parts.length?parts.join('/')+'/':'')+(fileName||file.name);
    }
    const b64=await fileToBase64(file);
    await api('/company_documents',{method:'POST',body:JSON.stringify({title:file.name,category,version,clearance_required,description,filename:file.name,mime_type:file.type||'application/octet-stream',size_bytes:file.size,data_base64:b64,folder_id,path:rel,tags})});
    uploaded++;
  }
  PERF_V1415.countsAt=0; PERF_V1415.headerAt=0; DOCS_V174.selected=null; toast(`Uploaded ${uploaded} encrypted file(s)`); show('company_documents');
}
async function deleteCompanyFolder(id,name){
  if(!confirm('Delete folder and files in it: '+name+'?')) return;
  await api('/company_document_folders/'+id,{method:'DELETE'}); DOCS_V174.folderId=0; DOCS_V174.selected=null; toast('Folder deleted'); show('company_documents');
}
/* final v17.4 route lock */
const _dpnDocsFinalShowV174 = show;
show = async function(name){
  current=name; const normalized=String(name||'').replace('-', '_'); const title=document.getElementById('title'); if(title) title.textContent=normalized.replaceAll('_',' ').toUpperCase();
  if(['company_documents','documents','companydocs','company_docs'].includes(normalized)) return companyDocumentsPanel();
  return _dpnDocsFinalShowV174(name);
};

/* ===== DPN v17.5 WINDOWS-STYLE COMPANY DOCUMENT FILE EXPLORER ===== */
const DOCS_V175={folderId:0,selectedType:null,selectedId:null,query:'',sort:'name',view:'details',history:[0],historyIndex:0};
function docsV175SelectFolder(id,push=true){id=Number(id||0); if(push){DOCS_V175.history=DOCS_V175.history.slice(0,DOCS_V175.historyIndex+1); DOCS_V175.history.push(id); DOCS_V175.historyIndex=DOCS_V175.history.length-1;} DOCS_V175.folderId=id; DOCS_V175.selectedType=null; DOCS_V175.selectedId=null; show('company_documents');}
function docsV175Back(){if(DOCS_V175.historyIndex>0){DOCS_V175.historyIndex--; DOCS_V175.folderId=DOCS_V175.history[DOCS_V175.historyIndex]; DOCS_V175.selectedType=null; DOCS_V175.selectedId=null; show('company_documents');}}
function docsV175Forward(){if(DOCS_V175.historyIndex<DOCS_V175.history.length-1){DOCS_V175.historyIndex++; DOCS_V175.folderId=DOCS_V175.history[DOCS_V175.historyIndex]; DOCS_V175.selectedType=null; DOCS_V175.selectedId=null; show('company_documents');}}
function docsV175Up(folders){const f=folders.find(x=>Number(x.id)===Number(DOCS_V175.folderId)); docsV175SelectFolder(f?Number(f.parent_id||0):0);}
function folderDocCountV175(folder,folders,docs){const id=Number(folder.id); const childIds=folders.filter(f=>Number(f.parent_id||0)===id).map(f=>Number(f.id)); let count=docs.filter(d=>Number(d.folder_id||0)===id).length; childIds.forEach(cid=>{const cf=folders.find(f=>Number(f.id)===cid); if(cf) count+=folderDocCountV175(cf,folders,docs)}); return count;}
function docsV175Path(folderId,folders){if(Number(folderId)===-1)return ['All Documents']; let out=[]; let cur=folders.find(f=>Number(f.id)===Number(folderId)); while(cur){out.unshift(cur); cur=folders.find(f=>Number(f.id)===Number(cur.parent_id||0));} return out;}
function docsV175Breadcrumb(folderId,folders){const path=docsV175Path(folderId,folders); const bits=[`<button onclick="docsV175SelectFolder(0)">Company Documents</button>`]; if(Number(folderId)===-1) bits.push(`<button class="active">All Documents</button>`); else path.forEach(f=>bits.push(`<button onclick="docsV175SelectFolder(${Number(f.id)})">${esc(f.name)}</button>`)); return bits.join('<span>›</span>');}
function docsV175FolderTree(folders,docs,parent=0,depth=0){return folders.filter(f=>Number(f.parent_id||0)===Number(parent)).sort((a,b)=>String(a.name).localeCompare(String(b.name))).map(f=>`<div><button class="winTreeItem ${Number(DOCS_V175.folderId)===Number(f.id)?'active':''}" style="--depth:${depth}" onclick="docsV175SelectFolder(${Number(f.id)})"><span>📁 ${esc(f.name)}</span><b>${folderDocCountV175(f,folders,docs)}</b></button>${docsV175FolderTree(folders,docs,f.id,depth+1)}</div>`).join('');}
function docsV175CurrentItems(folders,docs){
  const q=String(DOCS_V175.query||'').toLowerCase();
  let folderItems=[]; let fileItems=[];
  if(Number(DOCS_V175.folderId)===-1){fileItems=docs.map(d=>({kind:'file',...d}));}
  else {folderItems=folders.filter(f=>Number(f.parent_id||0)===Number(DOCS_V175.folderId)).map(f=>({kind:'folder',...f})); fileItems=docs.filter(d=>Number(d.folder_id||0)===Number(DOCS_V175.folderId)).map(d=>({kind:'file',...d}));}
  let items=[...folderItems,...fileItems];
  if(q) items=items.filter(x=>[x.name,x.title,x.filename,x.path,x.category,x.description,x.tags,x.clearance_required].join(' ').toLowerCase().includes(q));
  items.sort((a,b)=>{
    if(a.kind!==b.kind) return a.kind==='folder'?-1:1;
    if(DOCS_V175.sort==='newest') return String(b.uploaded_at||b.created_at||'').localeCompare(String(a.uploaded_at||a.created_at||''));
    if(DOCS_V175.sort==='size') return Number(b.size_bytes||0)-Number(a.size_bytes||0);
    if(DOCS_V175.sort==='clearance') return String(a.clearance_required||'').localeCompare(String(b.clearance_required||''));
    return String(a.name||a.title||a.filename||'').localeCompare(String(b.name||b.title||b.filename||''));
  });
  return items;
}
function docsV175ItemIcon(item){if(item.kind==='folder')return '📁'; return docIcon(item.filename,item.mime_type);}
function docsV175Select(kind,id){DOCS_V175.selectedType=kind; DOCS_V175.selectedId=Number(id); show('company_documents');}
function docsV175Open(kind,id){if(kind==='folder') docsV175SelectFolder(id); else {DOCS_V175.selectedType='file'; DOCS_V175.selectedId=Number(id); show('company_documents');}}
function docsV175ItemGrid(items){return `<div class="winIconGrid">${items.map(x=>`<button class="winIconItem ${DOCS_V175.selectedType===x.kind&&Number(DOCS_V175.selectedId)===Number(x.id)?'selected':''}" onclick="docsV175Select('${x.kind}',${Number(x.id)})" ondblclick="docsV175Open('${x.kind}',${Number(x.id)})"><span class="winIconBig">${docsV175ItemIcon(x)}</span><b>${esc(x.kind==='folder'?x.name:(x.title||x.filename))}</b><small>${x.kind==='folder'?`${esc(x.path||x.name||'')} • ${clearanceBadge(x.clearance_required||'Green')}`:`${fmtBytes(x.size_bytes)} • ${esc(x.category||'General')}`}</small></button>`).join('')}</div>`;}
function docsV175ItemTable(items){return `<table class="winDetailsTable"><thead><tr><th>Name</th><th>Type</th><th>Clearance</th><th>Category</th><th>Size</th><th>Modified / Uploaded</th><th>Actions</th></tr></thead><tbody>${items.length?items.map(x=>`<tr class="${DOCS_V175.selectedType===x.kind&&Number(DOCS_V175.selectedId)===Number(x.id)?'selected':''}" onclick="docsV175Select('${x.kind}',${Number(x.id)})" ondblclick="docsV175Open('${x.kind}',${Number(x.id)})"><td><div class="winNameCell"><span>${docsV175ItemIcon(x)}</span><b>${esc(x.kind==='folder'?x.name:(x.title||x.filename))}</b></div></td><td>${x.kind==='folder'?'Folder':esc(x.mime_type||'File')}</td><td>${clearanceBadge(x.clearance_required||'Green')}</td><td>${x.kind==='folder'?'Folder':esc(x.category||'General')}</td><td>${x.kind==='folder'?'—':fmtBytes(x.size_bytes)}</td><td>${docDate(x.uploaded_at||x.created_at)}</td><td onclick="event.stopPropagation()">${x.kind==='folder'?`<button onclick="docsV175Select('folder',${Number(x.id)})">Properties</button><button onclick="docsV175SelectFolder(${Number(x.id)})">Open</button><button class="purple" onclick="openDocClearanceModal('folder',${Number(x.id)},${JSON.stringify(x.name||'folder')},${JSON.stringify(x.clearance_required||'Green')})">🔐 Change Clearance</button><button class="danger" onclick="deleteCompanyFolder(${Number(x.id)},${JSON.stringify(x.name||'folder')})">Delete</button>`:`<button onclick="docsV175Select('file',${Number(x.id)})">Properties</button><button onclick="downloadCompanyDocument(${Number(x.id)})">Download</button><button class="purple" onclick="openDocClearanceModal('file',${Number(x.id)},${JSON.stringify(x.title||x.filename||'document')},${JSON.stringify(x.clearance_required||'Green')})">🔐 Change Clearance</button><button class="danger" onclick="deleteCompanyDocument(${Number(x.id)},${JSON.stringify(x.title||x.filename||'document')})">Delete</button>`}</td></tr>`).join(''):`<tr><td colspan="7"><div class="docsEmpty">This folder is empty. Use New Folder, Upload Files, or Upload Folder Structure.</div></td></tr>`}</tbody></table>`;}
function docsV175Details(selected){if(!selected)return `<div class="winPreviewEmpty"><div>🗃️</div><h3>No item selected</h3><p>Select a folder or file to see properties, clearance, location, encryption, and actions.</p></div>`; if(selected.kind==='folder')return `<div class="winDetailsHeader"><span>📁</span><h3>${esc(selected.name)}</h3></div><div class="detailRows"><div><span>Type</span><b>Folder</b></div><div><span>Path</span><b>${esc(selected.path||selected.name||'')}</b></div><div><span>Clearance</span><b>${clearanceBadge(selected.clearance_required||'Green')}</b></div><div><span>Created By</span><b>${esc(selected.created_by||'')}</b></div><div><span>Created</span><b>${docDate(selected.created_at)}</b></div></div>${clearanceControlV177('folder',Number(selected.id),selected.clearance_required||'Green')}<div class="docActionRow"><button onclick="docsV175SelectFolder(${Number(selected.id)})">Open Folder</button><button onclick="openUploadPanel(false)">Upload Here</button><button class="danger" onclick="deleteCompanyFolder(${Number(selected.id)},${JSON.stringify(selected.name||'folder')})">Delete Folder</button></div>`; return `<div class="winDetailsHeader"><span>${docIcon(selected.filename,selected.mime_type)}</span><h3>${esc(selected.title||selected.filename)}</h3></div><p>${esc(selected.description||'No description added.')}</p><div class="detailRows"><div><span>Type</span><b>${esc(selected.mime_type||'File')}</b></div><div><span>Path</span><b>${esc(selected.path||selected.filename||'')}</b></div><div><span>Clearance</span><b>${clearanceBadge(selected.clearance_required||'Green')}</b></div><div><span>Category</span><b>${esc(selected.category||'General')}</b></div><div><span>Version</span><b>${esc(selected.version||'')}</b></div><div><span>Size</span><b>${fmtBytes(selected.size_bytes)}</b></div><div><span>Encrypted</span><b>${Number(selected.encrypted)?'Yes':'No'}</b></div><div><span>Uploaded By</span><b>${esc(selected.uploaded_by||'')}</b></div><div><span>Uploaded</span><b>${docDate(selected.uploaded_at)}</b></div><div><span>Tags</span><b>${esc(selected.tags||'')}</b></div></div>${clearanceControlV177('file',Number(selected.id),selected.clearance_required||'Green')}<div class="docActionRow"><button onclick="downloadCompanyDocument(${Number(selected.id)})">Download</button><button onclick="openUploadPanel(false)">Upload More</button><button class="danger" onclick="deleteCompanyDocument(${Number(selected.id)},${JSON.stringify(selected.title||selected.filename||'document')})">Delete File</button></div>`;}
async function companyDocumentsPanel(){
  let docs=[],folders=[];
  try{docs=await api('/company_documents'); folders=await api('/company_document_folders');}
  catch(e){$('#view').innerHTML=`<div class="card bad"><h2>Company Documents</h2><p>Unable to load encrypted document library: ${esc(e.message||e)}</p><button onclick="show('company_documents')">Retry</button></div>`;return;}
  docs=(docs||[]).filter(d=>String(d.status||'Active')!=='Deleted'); folders=(folders||[]).filter(f=>String(f.status||'Active')!=='Deleted');
  const items=docsV175CurrentItems(folders,docs);
  const selected=DOCS_V175.selectedType==='folder'?folders.find(f=>Number(f.id)===Number(DOCS_V175.selectedId)):docs.find(d=>Number(d.id)===Number(DOCS_V175.selectedId));
  const currentFolder=folders.find(f=>Number(f.id)===Number(DOCS_V175.folderId));
  const rootFiles=docs.filter(d=>Number(d.folder_id||0)===0).length;
  const content=DOCS_V175.view==='icons'?docsV175ItemGrid(items):docsV175ItemTable(items);
  $('#view').innerHTML=`<div class="winExplorer docsV175"><aside class="winNavPane"><div class="winNavTitle">Company Documents</div><button class="winTreeItem ${Number(DOCS_V175.folderId)===-1?'active':''}" onclick="docsV175SelectFolder(-1)"><span>🗂️ All Documents</span><b>${docs.length}</b></button><button class="winTreeItem ${Number(DOCS_V175.folderId)===0?'active':''}" onclick="docsV175SelectFolder(0)"><span>🏠 Root</span><b>${rootFiles}</b></button><div class="winTreeSeparator">Folders</div>${docsV175FolderTree(folders,docs)}</aside><section class="winExplorerMain"><div class="winRibbon"><div class="winRibbonGroup"><button onclick="openCreateFolderPanel()">📁 New Folder</button><button onclick="openUploadPanel(false)">⬆️ Upload Files</button><button onclick="openUploadPanel(true)">🗂️ Upload Folder</button><button class="purple" onclick="openSelectedDocClearanceModal()">🔐 Change Selected Clearance</button><button onclick="show('company_documents')">🔄 Refresh</button></div><div class="winRibbonGroup"><button onclick="docsV175Back()" ${DOCS_V175.historyIndex<=0?'disabled':''}>← Back</button><button onclick="docsV175Forward()" ${DOCS_V175.historyIndex>=DOCS_V175.history.length-1?'disabled':''}>Forward →</button><button onclick="docsV175Up(${JSON.stringify(folders).replace(/"/g,'&quot;')})">↑ Up</button></div><div class="winRibbonGroup right"><button class="${DOCS_V175.view==='details'?'active':''}" onclick="DOCS_V175.view='details';show('company_documents')">Details</button><button class="${DOCS_V175.view==='icons'?'active':''}" onclick="DOCS_V175.view='icons';show('company_documents')">Large Icons</button></div></div><div class="winAddressBar"><div class="winBreadcrumb">${docsV175Breadcrumb(DOCS_V175.folderId,folders)}</div><input placeholder="Search Company Documents" value="${esc(DOCS_V175.query)}" oninput="DOCS_V175.query=this.value;show('company_documents')"><select onchange="DOCS_V175.sort=this.value;show('company_documents')"><option value="name" ${DOCS_V175.sort==='name'?'selected':''}>Sort: Name</option><option value="newest" ${DOCS_V175.sort==='newest'?'selected':''}>Sort: Newest</option><option value="size" ${DOCS_V175.sort==='size'?'selected':''}>Sort: Size</option><option value="clearance" ${DOCS_V175.sort==='clearance'?'selected':''}>Sort: Clearance</option></select></div><div id="docs_modal_area"></div>${docsV179ClearanceToolbar(selected,currentFolder)}<div class="winContentHeader"><h2>${Number(DOCS_V175.folderId)===-1?'All Company Documents':esc(currentFolder?.name||'Root')}</h2><span>${items.length} item(s) • SQL-backed encrypted storage</span></div><div class="winFilePane">${content}</div><div class="winStatusBar"><span>${items.length} item(s)</span><span>${selected?'1 selected':'No selection'}</span><span>Encrypted database document library</span></div></section><aside class="winPreviewPane"><h3>Details Pane</h3>${docsV175Details(selected)}</aside></div>`;
}



function openDocClearanceModal(kind,id,name,current){
  const opts=['Green','Yellow','Red','Purple'].map(c=>`<option value="${c}" ${String(current||'Green')===c?'selected':''}>${c} Clearance</option>`).join('');
  const recursive = kind==='folder' ? `<label class="miniCheck"><input id="modal_doc_clearance_recursive" type="checkbox" checked> Apply to this folder, subfolders, and files</label>` : '';
  const html=`<div class="docModalBackdrop"><div class="docModal"><h3>🔐 Change ${kind==='folder'?'Folder':'Document'} Clearance</h3><p><b>${esc(name||'Selected item')}</b></p><label>New Clearance Level</label><select id="modal_doc_clearance_level">${opts}</select>${recursive}<div class="docActionRow"><button onclick="applyModalDocClearance('${kind}',${Number(id)})">Apply Clearance</button><button onclick="closeDocsModal()">Cancel</button></div></div></div>`;
  const area=document.getElementById('docs_modal_area'); if(area) area.innerHTML=html; else alert('Open Company Documents first.');
}
function openSelectedDocClearanceModal(){
  if(!DOCS_V175.selectedType || !DOCS_V175.selectedId) return toast('Select a document or folder first.');
  Promise.all([api('/company_documents'),api('/company_document_folders')]).then(([docs,folders])=>{
    const item=DOCS_V175.selectedType==='folder'?folders.find(f=>Number(f.id)===Number(DOCS_V175.selectedId)):docs.find(d=>Number(d.id)===Number(DOCS_V175.selectedId));
    if(!item) return toast('Selected item not found.');
    openDocClearanceModal(DOCS_V175.selectedType,DOCS_V175.selectedId,item.name||item.title||item.filename,item.clearance_required||'Green');
  }).catch(e=>toast(e.message||String(e)));
}
function closeDocsModal(){const area=document.getElementById('docs_modal_area'); if(area) area.innerHTML='';}
async function applyModalDocClearance(kind,id){
  const clearance_required=document.getElementById('modal_doc_clearance_level')?.value||'Green';
  const recursive=kind==='folder' ? (document.getElementById('modal_doc_clearance_recursive')?.checked?1:0) : 0;
  const endpoint=kind==='folder'?`/company_document_folders/${id}/clearance`:`/company_documents/${id}/clearance`;
  await api(endpoint,{method:'POST',body:JSON.stringify({clearance_required,recursive})});
  PERF_V1415.countsAt=0; PERF_V1415.headerAt=0;
  closeDocsModal(); toast(`${kind==='folder'?'Folder':'Document'} clearance updated to ${clearance_required}`); show('company_documents');
}

/* ===== DPN v17.7 Document/Folder Clearance Controls ===== */
function clearanceControlV177(kind,id,current){
  const opts=['Green','Yellow','Red','Purple'].map(c=>`<option value="${c}" ${String(current||'Green')===c?'selected':''}>${c} Clearance</option>`).join('');
  return `<div class="docClearanceControl"><label>🔐 Change Clearance</label><div><select id="doc_clearance_change_${kind}_${id}">${opts}</select>${kind==='folder'?'<label class="miniCheck"><input id="doc_clearance_recursive_'+id+'" type="checkbox" checked> Apply to files/subfolders</label>':''}<button onclick="changeDocumentClearanceV177('${kind}',${Number(id)})">Apply</button></div></div>`;
}
async function changeDocumentClearanceV177(kind,id){
  const sel=document.getElementById(`doc_clearance_change_${kind}_${id}`); if(!sel) return toast('Clearance selector not found');
  const clearance_required=sel.value||'Green';
  const recursive=kind==='folder' ? (document.getElementById(`doc_clearance_recursive_${id}`)?.checked?1:0) : 0;
  const msg=kind==='folder' ? `Change this folder clearance to ${clearance_required}?`+(recursive?' This will also update files and subfolders.':'') : `Change this document clearance to ${clearance_required}?`;
  if(!confirm(msg)) return;
  const endpoint=kind==='folder'?`/company_document_folders/${id}/clearance`:`/company_documents/${id}/clearance`;
  await api(endpoint,{method:'POST',body:JSON.stringify({clearance_required,recursive})});
  PERF_V1415.countsAt=0; PERF_V1415.headerAt=0;
  toast(`${kind==='folder'?'Folder':'Document'} clearance updated to ${clearance_required}`);
  show('company_documents');
}

/* Final v17.5 route override */
const _dpnDocsShowV175 = show;
show = async function(name){
  current=name; const normalized=String(name||'').replaceAll('-','_'); const title=document.getElementById('title'); if(title) title.textContent=normalized.replaceAll('_',' ').toUpperCase();
  if(['company_documents','documents','companydocs','company_docs'].includes(normalized)) return companyDocumentsPanel();
  return _dpnDocsShowV175(name);
};

/* ===== DPN v18.1 Real-Time Performance Layer ===== */
const DPN_RT_V181 = { data:null, at:0, busy:null, ttl:2500, timer:null, currentHash:'' };
function rtFreshV181(){ return DPN_RT_V181.data && (Date.now()-DPN_RT_V181.at)<DPN_RT_V181.ttl; }
async function realtimeV181(force=false){
  if(!token) return null;
  if(!force && rtFreshV181()) return DPN_RT_V181.data;
  if(DPN_RT_V181.busy) return DPN_RT_V181.busy;
  DPN_RT_V181.busy = api('/realtime/summary').then(d=>{DPN_RT_V181.data=d;DPN_RT_V181.at=Date.now();return d;}).catch(e=>DPN_RT_V181.data).finally(()=>{DPN_RT_V181.busy=null;});
  return DPN_RT_V181.busy;
}
function rtStatusDotV181(label, value){
  const bad = !['online','active','operational','running','secured','locked','enabled','recording','clear'].includes(String(value||'').toLowerCase());
  return `<span class="rtPill ${bad?'rtBad':'rtGood'}"><b>${esc(label)}</b> ${esc(value||'Unknown')}</span>`;
}
function renderRealtimeDashboardV181(d){
  const k=d?.kpis||{};
  const alerts=(d?.alerts||[]).slice(0,8);
  const servers=(d?.servers||[]).slice(0,8);
  return `${clearanceCards()}<div class="rtLiveBar"><span class="livePulse"></span><b>Real-Time Data Online</b><span>Last update: ${esc(d?.time||'')}</span><button onclick="refreshRealtimeV181(true)">Refresh Now</button></div>
  <div class="grid">${kpi('Servers',`${k.servers_online||0}/${k.servers||0}`,'warn')}${kpi('Live Agents',`${k.agents_online||0}/${k.agents||0}`,'good')}${kpi('RFID Doors',k.doors||0)}${kpi('CCTV Cameras',k.cctv||0,'purple')}${kpi('Users',k.users||0,'purple')}${kpi('Inventory Assets',k.inventory||0)}${kpi('Open Alerts',k.open_alerts||0,'bad')}${kpi('Unread Email',k.email_unread||0,'purple')}</div>
  <br><div class="grid"><div class="card"><h3>CEO Command Center</h3><button class="danger" onclick="ceoLockdown()">ERT Code Red Lockdown</button><button onclick="ceoCodePurple()">ERT Code Purple ISP/WAN Isolation</button><button onclick="monitorCheck()">Run Server/System Check</button><button onclick="backup()">Export Full Backup</button></div><div class="card"><h3>Live System Feed</h3>${servers.map(s=>`<p><b>${esc(s.name)}</b> ${rtStatusDotV181('Status',s.status)} ${rtStatusDotV181('Power',s.power_state||'Running')} CPU ${Number(s.cpu||0).toFixed(0)}% RAM ${Number(s.ram||0).toFixed(0)}%</p>`).join('')||'<p>No monitored servers yet.</p>'}</div></div>
  <h3>Recent Critical / Open Alerts</h3>${renderTable(alerts,['source','severity','title','status','created'],'')}`;
}
async function dashboardV181(force=false){ const d=await realtimeV181(force); document.getElementById('view').innerHTML=renderRealtimeDashboardV181(d||{}); }
async function serversV181(force=false){ const d=await realtimeV181(force); const rows=d?.servers||await api('/servers'); document.getElementById('view').innerHTML=`<div class="rtLiveBar"><span class="livePulse"></span><b>Real-Time Server Data</b><span>${esc(d?.time||'')}</span><button onclick="refreshRealtimeV181(true)">Refresh Now</button><button onclick="monitorCheck()">Run TCP Check</button></div><h3>Add Server/System to Monitor</h3><div class="form"><input id="name" placeholder="DPN-###"><input id="host" placeholder="IP/Host"><input id="port" placeholder="Port" value="80"><input id="agent_id" placeholder="Agent ID from client app"><select id="monitor_protocol"><option>agent</option><option>tcp</option><option>http</option><option>snmp</option></select><input id="monitor_endpoint" placeholder="Live endpoint /health optional"><input id="api_key" placeholder="Server API Key optional"><input id="check_interval" type="number" value="10" placeholder="Check interval seconds"><input id="cpu_warn" type="number" value="85" placeholder="CPU warning %"><input id="ram_warn" type="number" value="85" placeholder="RAM warning %"><input id="disk_warn" type="number" value="90" placeholder="Disk warning %"><input id="role" placeholder="Role">${clearanceSelect('clearance_required','Purple')}<input id="status" placeholder="Status"><input id="notes" placeholder="Notes"></div><button onclick="addServerV11()">Add Monitored Server</button>${renderTable(rows,['id','name','host','port','agent_id','monitor_protocol','cpu','ram','disk','latency_ms','power_state','clearance_required','status','last_check'],'serverV11')}`; }
async function agentsV181(force=false){ const d=await realtimeV181(force); const rows=d?.agents||await api('/agent_hosts'); document.getElementById('view').innerHTML=`<div class="rtLiveBar"><span class="livePulse"></span><b>Real-Time Agent Data</b><span>${esc(d?.time||'')}</span><button onclick="refreshRealtimeV181(true)">Refresh Now</button></div><div class="card"><h3>Monitored-System Client Application</h3><p>Install <b>agents/dpn_server_client_v10.py</b> on each monitored server. Set interval to 5-10 seconds for live data.</p><pre>python agents/dpn_server_client_v10.py --server http://YOUR-DPN-CONTROL:8080 --agent-id DPN-118 --key DPN-AGENT-CHANGE-ME --interval 5</pre></div>${renderTable(rows,['agent_id','hostname','ip','os','version','status','cpu','ram','disk','uptime','last_seen'],'')}`; }
async function doorsV181(force=false){ const d=await realtimeV181(force); const rows=d?.doors||await api('/doors'); let cards=rows.map(r=>`<div class="card"><div class="sectionTitle"><b>${esc(r.name)}</b>${clearanceBadge(r.clearance_required)}</div><p>ID ${r.id} • ${rtStatusDotV181('State',r.state)} ${rtStatusDotV181('Status',r.status)}</p><small>${esc(r.last_event||'')}</small><br><button onclick="doorCommand(${r.id},'lock')">Lock</button><button onclick="doorCommand(${r.id},'unlock')">Unlock</button><button onclick="doorCommand(${r.id},'secure')">Secure</button><button class="danger" onclick="removeDoor(${r.id},'${esc(r.name)}')">Remove Door</button></div>`).join(''); document.getElementById('view').innerHTML=`<div class="rtLiveBar"><span class="livePulse"></span><b>Real-Time Door Data</b><span>${esc(d?.time||'')}</span><button onclick="refreshRealtimeV181(true)">Refresh Now</button></div><div class="grid">${cards}</div><h3>Add RFID Door</h3><div class="form"><input id="name" placeholder="Door Name"><input id="controller_url" placeholder="Controller URL optional">${clearanceSelect('clearance_required','Red')}<input id="state" value="Secured"><input id="status" value="Online"></div><button onclick="addDoor()">Add Door</button><h3>RFID Test Scan</h3><div class="form"><input id="card_uid" placeholder="Card UID"><input id="door_id" placeholder="Door ID"></div><button onclick="rfidScan()">Run RFID Scan</button><h3>RFID Door Records</h3>${renderTable(rows,['id','name','clearance_required','state','status','last_event'],'delete')}`; }
async function refreshRealtimeV181(force=false){ DPN_RT_V181.at=0; await realtimeV181(true); PERF_V1415.countsAt=0; if(current==='dashboard') await dashboardV181(true); else if(current==='servers') await serversV181(true); else if(current==='agent_hosts') await agentsV181(true); else if(current==='doors') await doorsV181(true); await updateHeaderStatus(true).catch(()=>{}); await updateSectionBadges(true).catch(()=>{}); }
const _v181ShowBase = show;
show = async function(name){
  current=name;
  try{
    if(name==='dashboard') return await dashboardV181(false);
    if(name==='servers') return await serversV181(false);
    if(name==='agent_hosts') return await agentsV181(false);
    if(name==='doors') return await doorsV181(false);
    return await _v181ShowBase(name);
  } finally { if(['dashboard','servers','agent_hosts','doors'].includes(name)) { updateSectionBadges(false).catch(()=>{}); injectClearSectionControlV1411&&injectClearSectionControlV1411().catch(()=>{}); } }
};
if(DPN_RT_V181.timer) clearInterval(DPN_RT_V181.timer);
DPN_RT_V181.timer = setInterval(()=>{ if(token && document.visibilityState==='visible' && ['dashboard','servers','agent_hosts','doors'].includes(current)) updateHeaderStatus(false).catch(()=>{}); }, 30000);

/* ===== DPN v18.2 Command Dashboard Performance + Server Visibility Hotfix =====
   - Uses /api/realtime/summary so the command dashboard loads in one request.
   - Fixes servers not showing on the command dashboard when older cached multi-call loads fail.
   - Adds a lightweight 5 second refresh only while the dashboard is open.
   - Stops header badge refresh from triggering extra full table loads during dashboard rendering.
*/
let dpnRealtimeTimer = null;
let dpnHeaderCache = {ts:0, data:null};
const DPN_CACHE_MS = 4500;

async function dpnRealtimeSummary(force=false){
  const nowMs = Date.now();
  if(!force && dpnHeaderCache.data && (nowMs - dpnHeaderCache.ts) < DPN_CACHE_MS) return dpnHeaderCache.data;
  const data = await api('/realtime/summary');
  dpnHeaderCache = {ts: nowMs, data};
  return data;
}

updateHeaderStatus = async function(force=false){
  if(!token) return;
  try{
    const data = await dpnRealtimeSummary(force);
    const counts={Purple:0,Red:0,Yellow:0,Green:0};
    (data.servers||[]).forEach(s=>{let c=s.clearance_required||s.clearance||'Green'; counts[c]=(counts[c]||0)+1;});
    const ids={Purple:'purpleCount',Red:'redCount',Yellow:'yellowCount',Green:'greenCount'};
    Object.entries(ids).forEach(([k,id])=>{const el=document.getElementById(id); if(el) el.textContent=counts[k]||0;});
    const badgeEl=document.getElementById('alertBadge'); if(badgeEl) badgeEl.textContent=(data.kpis&&data.kpis.open_alerts)||0;
    await updateSectionBadges().catch(()=>{});
  }catch(e){ console.warn('Header realtime refresh failed', e); }
};

function dpnStatusClass(s){
  return /online|operational|active|running/i.test(String(s.status||s.power_state||'')) ? 'online' : 'offline';
}

function serverStatusCardFast(s){
  const state=s.power_state||s.status||'Unknown';
  return `<div class="ccServerCard ${dpnStatusClass(s)}">
    <div class="sectionTitle"><b>${systemTypeBadge(s.system_type||'Server')} ${esc(s.name||('System #'+s.id))}</b>${clearanceBadge(s.clearance_required||s.clearance||'Red')}</div>
    <div class="ccStatusLine">${badge(state)} <small>${esc(s.host||s.agent_id||'No live host configured')}</small></div>
    <div class="miniList"><span>Role: ${esc(s.role||'Unassigned')}</span><span>Type: ${esc(s.system_type||'Server')}</span></div>
    <div class="ccMetrics">
      <span>CPU <b>${esc(s.cpu_percent??s.cpu??'--')}%</b></span>
      <span>RAM <b>${esc(s.ram_percent??s.memory_percent??s.ram??'--')}%</b></span>
      <span>Disk <b>${esc(s.disk_percent??s.disk??'--')}%</b></span>
      <span>Ping <b>${esc(s.ping_ms??s.latency_ms??'--')} ms</b></span>
    </div>
    <div class="inlineActions"><button onclick="power(${s.id},'restart')">Restart</button><button class="danger" onclick="power(${s.id},'shutdown')">Shutdown</button><button onclick="power(${s.id},'start')">Start</button>${['Gateway','Router','Firewall'].includes(s.system_type)?`<button class="danger" onclick="power(${s.id},'isolate_wan')">Isolate WAN</button>`:''}${['Server','PC','Workstation','Laptop','Virtual Machine','VM'].includes(s.system_type)?`<button class="danger" onclick="power(${s.id},'isolate_network')">Isolate Network</button>`:''}</div>
    <small>Last Check: ${esc(s.last_checkin||s.last_seen||s.last_check||'Waiting for client')}</small>
  </div>`;
}

commandCenterDashboard = async function(force=false){
  const data = await dpnRealtimeSummary(force);
  const servers=dedupeServersV1822(data.servers||[]), doors=data.doors||[], agents=data.agents||[], cams=data.cctv_cameras||[], alerts=dedupeAlertsV1822(data.alerts||[]);
  const k=data.kpis||{};
  const openAlerts=dedupeAlertsV1822(alerts);
  const liveAgents=agents.filter(a=>/online|active/i.test(String(a.status||''))).length;
  const securedDoors=doors.filter(d=>/locked|secured/i.test(String(d.state||d.status||''))).length;
  const onlineCams=cams.filter(c=>/online|active/i.test(String(c.status||''))).length;
  const onlineServers=k.servers_online ?? servers.filter(s=>/online|operational|active|running/i.test(String(s.status||s.power_state||''))).length;
  const view=document.getElementById('view');
  if(!view) return;
  view.innerHTML=`
    ${clearanceCards()}
    <div class="executiveStatusBar card">
      <div><b>CEO:</b> ${esc(me?.name||'Aaron Sherk')} <span>${clearanceBadge(me?.clearance||'Purple')}</span></div>
      <div><b>Live Data:</b> ${badge('ACTIVE')}</div>
      <div><b>Servers Online:</b> ${onlineServers}/${servers.length}</div>
      <div><b>Doors Secured:</b> ${securedDoors}/${doors.length}</div>
      <div><b>Cameras Online:</b> ${onlineCams}/${cams.length}</div>
      <div><b>Updated:</b> ${esc(data.time||'Now')}</div>
    </div>
    <div class="grid">${kpi('Servers',servers.length,'warn')}${kpi('Live Agents',liveAgents,'good')}${kpi('RFID Doors',doors.length)}${kpi('CCTV Cameras',cams.length,'purple')}${kpi('Users',k.users??'--','purple')}${kpi('Inventory Assets',k.inventory??'--')}${kpi('Open Alerts',k.open_alerts??openAlerts.length,'bad')}</div>
    <div class="commandCenterGrid">
      <div class="card commandWide"><div class="sectionTitle"><h3>Server Status Command Center</h3><button onclick="monitorCheck()">Run Live Check</button></div><div class="ccServerGrid">${servers.map(serverStatusCardFast).join('')||'<p>No servers configured. Add systems in the Servers module.</p>'}</div></div>
      <div class="card"><div class="sectionTitle"><h3>Door Control Center</h3></div><div class="ccDoorList">${doors.map(commandDoorCard).join('')||'<p>No doors configured.</p>'}</div><div class="inlineActions"><button class="danger" onclick="ceoLockdown()">CEO Full Lockdown</button></div></div>
      <div class="card"><div class="sectionTitle"><h3>CCTV Operations Window</h3></div><div class="ccCctvGrid">${cams.slice(0,6).map(commandCctvCard).join('')||'<p>No CCTV cameras configured.</p>'}</div></div>
      <div class="card"><h3>Executive Operations</h3><div class="commandButtons"><button class="danger" onclick="ceoLockdown()">CEO Full Lockdown</button><button onclick="ceoCodePurple()">Code Purple ISP/WAN Isolation</button><button onclick="monitorCheck()">Run System Check</button><button onclick="backup()">Export Full Backup</button></div></div>
      <div class="card commandWide"><h3>Active Alerts</h3>${activeAlertsTableV1822(openAlerts,10)}</div>
    </div>`;
};

show = async function(name){
  current=name;
  const title=document.getElementById('title');
  if(title) title.textContent=String(name).replaceAll('_',' ').toUpperCase();
  try{
    clearInterval(dpnRealtimeTimer); dpnRealtimeTimer=null;
    if(name==='dashboard'){
      await commandCenterDashboard(true);
      await updateHeaderStatus().catch(()=>{});
      dpnRealtimeTimer=setInterval(()=>{ if(token && document.visibilityState==='visible' && current==='dashboard') updateHeaderStatus(false).catch(()=>{}); },30000);
      return;
    }
    await updateHeaderStatus().catch(()=>{});
    if(name==='servers') return serversV11();
    if(name==='agent_hosts') return agents();
    if(name==='integrations') return integrations();
    if(name==='doors') return doors();
    if(name==='users') return usersPanelV11();
    if(name==='rfid_cards') return rfidCardsV11();
    if(name==='clearance_matrix') return clearanceMatrix();
    if(name==='inventory') return inventoryPanelV11();
    if(name==='email') return emailPanelV146 ? emailPanelV146('inbox') : emailPanelV11('inbox');
    if(name==='cctv') return cctvPanel();
    if(name==='alerts') return tablePanel('alerts',['source','severity','title','message','status','clearance_required','created'],false);
    if(name==='door_events') return tablePanel('door_events',['door_id','card_uid','decision','reason','created'],false);
    if(name==='webhook_events') return tablePanel('webhook_events',['source','event_type','payload','status','created'],false);
    if(name==='audit_logs') return auditPanel();
    return commandCenterDashboard(true);
  }catch(e){
    const view=document.getElementById('view');
    if(view) view.innerHTML=`<div class="card bad"><h3>Module Error</h3><p>${esc(e.message||e)}</p><button onclick="refreshAll()">Retry</button></div>`;
    console.error(e);
  }
};

refreshAll = async function(){
  dpnHeaderCache.ts=0;
  await show(current||'dashboard');
};


/* ===== DPN v18.3 Stability Core Override =====
   Fixes full-system slowdown/crashes by forcing critical command pages to one fast summary API.
   Also guards optional modules so one missing function cannot break the whole UI.
*/
(function(){
  const V183_CACHE_MS = 2500;
  let v183Cache = {time:0, data:null, busy:null};
  window.safeCall = window.safeCall || function(fnName,...args){
    const fn = window[fnName];
    if(typeof fn === 'function') return fn(...args);
    toast(fnName+' is not loaded in this build.');
  };
  async function summary(force=false){
    const now=Date.now();
    if(!force && v183Cache.data && now-v183Cache.time<V183_CACHE_MS) return v183Cache.data;
    if(v183Cache.busy) return v183Cache.busy;
    v183Cache.busy = api('/realtime/summary').then(d=>{v183Cache={time:Date.now(),data:d,busy:null};return d;}).catch(async e=>{
      v183Cache.busy=null;
      // Fallback keeps the system usable even if the summary endpoint fails.
      const [servers,doors,alerts,agents,cams]=await Promise.all([
        api('/servers').catch(()=>[]), api('/doors').catch(()=>[]), api('/alerts').catch(()=>[]), api('/agent_hosts').catch(()=>[]), api('/cctv_cameras').catch(()=>[])
      ]);
      const data={time:new Date().toLocaleString(),servers,doors,alerts,agents,cctv_cameras:cams,kpis:{servers:servers.length,servers_online:servers.filter(s=>/online|operational|active|running/i.test(String(s.status||s.power_state||''))).length,doors:doors.length,open_alerts:alerts.filter(a=>String(a.status||'Open').toLowerCase()!=='closed').length,agents:agents.length,cctv:cams.length}};
      v183Cache={time:Date.now(),data,busy:null}; return data;
    });
    return v183Cache.busy;
  }
  function statusOnline(s){return /online|operational|active|running/i.test(String(s.status||s.power_state||''));}
  function fastServerCard(s){
    const type=s.system_type||'Server', state=s.power_state||s.status||'Unknown';
    const typeBadge=(typeof systemTypeBadge==='function')?systemTypeBadge(type):`<span class="pill">${esc(type)}</span>`;
    return `<div class="ccServerCard ${statusOnline(s)?'online':'offline'}">
      <div class="sectionTitle"><b>${typeBadge} ${esc(s.name||('System #'+s.id))}</b>${clearanceBadge(s.clearance_required||'Red')}</div>
      <div class="ccStatusLine">${badge(state)} <small>${esc(s.host||s.agent_id||'No host/agent configured')}</small></div>
      <div class="miniList"><span>Role: ${esc(s.role||'Unassigned')}</span><span>Type: ${esc(type)}</span><span>Protocol: ${esc(s.monitor_protocol||'agent')}</span></div>
      <div class="ccMetrics"><span>CPU <b>${esc(s.cpu??'--')}%</b></span><span>RAM <b>${esc(s.ram??'--')}%</b></span><span>Disk <b>${esc(s.disk??'--')}%</b></span><span>Ping <b>${esc(s.latency_ms??'--')} ms</b></span></div>
      <div class="inlineActions"><button onclick="power(${Number(s.id)},'restart')">Restart</button><button class="danger" onclick="power(${Number(s.id)},'shutdown')">Shutdown</button><button onclick="power(${Number(s.id)},'start')">Start</button></div>
      <small>Last Check: ${esc(s.last_check||s.last_seen||'Waiting for client')}</small>
    </div>`;
  }
  function fastDoorCard(d){
    return `<div class="ccDoorRow"><div><b>${esc(d.name||('Door #'+d.id))}</b><small>${clearanceBadge(d.clearance_required||'Red')} ${esc(d.last_event||'No recent scan')}</small></div><div>${badge(d.state||d.status||'Unknown')}</div><div class="inlineActions"><button onclick="doorCommand(${Number(d.id)},'lock')">Lock</button><button onclick="doorCommand(${Number(d.id)},'unlock')">Unlock</button><button class="danger" onclick="doorCommand(${Number(d.id)},'secure')">Secure</button></div></div>`;
  }
  async function renderDashboard(force=false){
    const d=await summary(force); const k=d.kpis||{};
    const servers=dedupeServersV1822(d.servers||[]), doors=d.doors||[], alerts=dedupeAlertsV1822(d.alerts||[]);
    const agents=d.agents||[], cams=d.cctv_cameras||[];
    const view=document.getElementById('view'); if(!view) return;
    view.innerHTML=`${clearanceCards()}<div class="rtLiveBar"><span class="livePulse"></span><b>DPN ECS v18.3 Stability Core Active</b><span>Updated: ${esc(d.time||'Now')}</span><button onclick="refreshAll()">Refresh Now</button></div>
    <div class="executiveStatusBar card"><div><b>CEO:</b> ${esc(me?.name||'Aaron Sherk')} ${clearanceBadge(me?.clearance||'Purple')}</div><div><b>Servers Online:</b> ${k.servers_online??servers.filter(statusOnline).length}/${servers.length}</div><div><b>Doors:</b> ${doors.length}</div><div><b>Agents:</b> ${agents.length}</div><div><b>CCTV:</b> ${cams.length}</div><div><b>Open Alerts:</b> ${k.open_alerts??alerts.length}</div></div>
    <div class="grid">${kpi('Servers',servers.length,'warn')}${kpi('Live Agents',agents.length,'good')}${kpi('RFID Doors',doors.length)}${kpi('CCTV Cameras',cams.length,'purple')}${kpi('Users',k.users??'--','purple')}${kpi('Inventory Assets',k.inventory??'--')}${kpi('Open Alerts',k.open_alerts??alerts.length,'bad')}</div>
    <div class="commandCenterGrid"><div class="card commandWide"><div class="sectionTitle"><h3>Servers & Systems</h3><button onclick="monitorCheck()">Run Live TCP Check</button><button onclick="show('servers')">Open Server Manager</button></div><div class="ccServerGrid">${servers.map(fastServerCard).join('')||'<p>No servers configured.</p>'}</div></div>
    <div class="card"><div class="sectionTitle"><h3>RFID Doors</h3><button onclick="show('doors')">Open Doors</button></div><div class="ccDoorList">${doors.map(fastDoorCard).join('')||'<p>No doors configured.</p>'}</div></div>
    <div class="card"><h3>Executive Operations</h3><div class="commandButtons"><button class="danger" onclick="ceoLockdown()">CEO Full Lockdown</button><button onclick="ceoCodePurple()">Code Purple ISP/WAN Isolation</button><button onclick="backup()">Export Backup</button></div></div>
    <div class="card commandWide"><h3>Active Alerts</h3>${activeAlertsTableV1822(alerts,10)}</div></div>`;
  }
  async function renderServers(force=false){
    const d=await summary(force); const rows=d.servers||[]; const view=document.getElementById('view'); if(!view) return;
    view.innerHTML=`<div class="rtLiveBar"><span class="livePulse"></span><b>Real-Time Server Data</b><span>${esc(d.time||'')}</span><button onclick="refreshAll()">Refresh</button><button onclick="monitorCheck()">Run TCP Check</button></div><h3>Add Server/System</h3><div class="form"><input id="name" placeholder="DPN-###"><input id="host" placeholder="IP/Host"><input id="port" placeholder="Port" value="80"><input id="agent_id" placeholder="Agent ID"><select id="monitor_protocol"><option>agent</option><option>tcp</option><option>http</option><option>snmp</option></select><input id="monitor_endpoint" placeholder="Endpoint"><input id="api_key" placeholder="API key"><input id="check_interval" type="number" value="10"><input id="cpu_warn" type="number" value="85"><input id="ram_warn" type="number" value="85"><input id="disk_warn" type="number" value="90"><input id="role" placeholder="Role">${clearanceSelect('clearance_required','Purple')}<input id="status" placeholder="Status"><input id="notes" placeholder="Notes"></div><button onclick="addServerV11()">Add Monitored Server</button>${renderTable(rows,['id','name','host','port','agent_id','monitor_protocol','cpu','ram','disk','latency_ms','power_state','clearance_required','status','last_check'],'serverV11')}`;
  }
  updateHeaderStatus = async function(force=false){
    if(!token) return;
    try{const d=await summary(force); const counts={Purple:0,Red:0,Yellow:0,Green:0}; (d.servers||[]).forEach(s=>{const c=s.clearance_required||'Green'; counts[c]=(counts[c]||0)+1}); ['Purple','Red','Yellow','Green'].forEach(c=>{const el=document.getElementById(c.toLowerCase()+'Count'); if(el) el.textContent=counts[c]||0;}); const b=document.getElementById('alertBadge'); if(b)b.textContent=d.kpis?.open_alerts??0;}catch(e){console.warn(e)}
  };
  const oldShow = show;
  show = async function(name){
    current=name; const title=document.getElementById('title'); if(title) title.textContent=String(name).replaceAll('_',' ').toUpperCase();
    try{
      if(name==='dashboard') return await renderDashboard(false);
      if(name==='servers') return await renderServers(false);
      if(name==='email') return (typeof emailPanelV146==='function') ? emailPanelV146('inbox') : emailPanelV11('inbox');
      if(name==='company_documents') return companyDocumentsPanel();
      return await oldShow(name);
    }catch(e){const view=document.getElementById('view'); if(view) view.innerHTML=`<div class="card bad"><h3>System Module Error</h3><p>${esc(e.message||e)}</p><button onclick="refreshAll()">Retry</button><button onclick="show('dashboard')">Return to Dashboard</button></div>`; console.error(e);}
  };
  refreshAll = async function(){ v183Cache.time=0; await show(current||'dashboard'); await updateHeaderStatus(true).catch(()=>{}); };
  if(window.DPN_V183_TIMER) clearInterval(window.DPN_V183_TIMER);
  window.DPN_V183_TIMER=setInterval(()=>{ if(token && document.visibilityState==='visible') updateHeaderStatus(false).catch(()=>{}); },30000);
})();


/* ===== DPN v18.4 NO-FLICKER COMMAND CENTER STABILITY PATCH =====
   This is the final runtime layer. It prevents the command center and other sections from
   flickering by stopping full-page auto re-renders. Live counters still update quietly.
*/
(function(){
  const CACHE_MS = 5000;
  let cache = {time:0, data:null, busy:null};

  // Stop older realtime loops that rebuilt the entire page every 5 seconds.
  try{ if(typeof DPN_RT_V181!=='undefined' && DPN_RT_V181.timer) { clearInterval(DPN_RT_V181.timer); DPN_RT_V181.timer=null; } }catch(e){}
  try{ if(typeof dpnRealtimeTimer!=='undefined' && dpnRealtimeTimer) { clearInterval(dpnRealtimeTimer); dpnRealtimeTimer=null; } }catch(e){}
  try{ if(window.DPN_V183_TIMER) clearInterval(window.DPN_V183_TIMER); }catch(e){}
  window.dpnRealtimeTimer = null;
  window.DPN_V183_TIMER = null;

  async function getSummary(force=false){
    const now=Date.now();
    if(!force && cache.data && now-cache.time<CACHE_MS) return cache.data;
    if(cache.busy) return cache.busy;
    cache.busy = api('/realtime/summary').then(d=>{
      cache={time:Date.now(), data:d||{}, busy:null};
      return cache.data;
    }).catch(async ()=>{
      const [servers,doors,alerts,agents,cams,users,inventory]=await Promise.all([
        api('/servers').catch(()=>[]), api('/doors').catch(()=>[]), api('/alerts').catch(()=>[]),
        api('/agent_hosts').catch(()=>[]), api('/cctv_cameras').catch(()=>[]), api('/users').catch(()=>[]), api('/inventory').catch(()=>[])
      ]);
      const openAlerts=dedupeAlertsV1822(alerts);
      const data={time:new Date().toLocaleString(),servers,doors,alerts,agents,cctv_cameras:cams,kpis:{servers:servers.length,servers_online:servers.filter(isOnlineV184).length,doors:doors.length,open_alerts:openAlerts.length,agents:agents.length,cctv:cams.length,users:users.length,inventory:inventory.length}};
      cache={time:Date.now(), data, busy:null};
      return data;
    });
    return cache.busy;
  }

  function isOnlineV184(s){ return /online|operational|active|running/i.test(String(s.status||s.power_state||'')); }
  function openAlertV184(a){ return String(a.status||'Open').toLowerCase()!=='closed'; }
  function updateHeaderFromSummary(d){
    const counts={Purple:0,Red:0,Yellow:0,Green:0};
    (d.servers||[]).forEach(s=>{const c=s.clearance_required||s.clearance||'Green'; counts[c]=(counts[c]||0)+1;});
    [['Purple','purpleCount'],['Red','redCount'],['Yellow','yellowCount'],['Green','greenCount']].forEach(([c,id])=>{const el=document.getElementById(id); if(el) el.textContent=counts[c]||0;});
    const b=document.getElementById('alertBadge'); if(b) b.textContent=(d.kpis&&d.kpis.open_alerts)!=null ? d.kpis.open_alerts : (d.alerts||[]).filter(openAlertV184).length;
  }

  function serverCardV184(s){
    const type=s.system_type||'Server';
    const typeBadge=(typeof systemTypeBadge==='function')?systemTypeBadge(type):`<span class="pill">${esc(type)}</span>`;
    return `<div class="ccServerCard ${isOnlineV184(s)?'online':'offline'}">
      <div class="sectionTitle"><b>${typeBadge} ${esc(s.name||('System #'+s.id))}</b>${clearanceBadge(s.clearance_required||'Red')}</div>
      <div class="ccStatusLine">${badge(s.power_state||s.status||'Unknown')} <small>${esc(s.host||s.agent_id||'No host/agent configured')}</small></div>
      <div class="miniList"><span>Role: ${esc(s.role||'Unassigned')}</span><span>Protocol: ${esc(s.monitor_protocol||'agent')}</span><span>Location: ${esc(s.location||'')}</span></div>
      <div class="ccMetrics"><span>CPU <b>${esc(s.cpu??'--')}%</b></span><span>RAM <b>${esc(s.ram??'--')}%</b></span><span>Disk <b>${esc(s.disk??'--')}%</b></span><span>Ping <b>${esc(s.latency_ms??'--')} ms</b></span></div>
      <div class="inlineActions"><button onclick="power(${Number(s.id)},'restart')">Restart</button><button class="danger" onclick="power(${Number(s.id)},'shutdown')">Shutdown</button><button onclick="power(${Number(s.id)},'start')">Start</button></div>
      <small>Last Check: ${esc(s.last_check||s.last_seen||'Waiting for client')}</small>
    </div>`;
  }
  function doorCardV184(d){
    return `<div class="ccDoorRow"><div><b>${esc(d.name||('Door #'+d.id))}</b><small>${clearanceBadge(d.clearance_required||'Red')} ${esc(d.last_event||'No recent scan')}</small></div><div>${badge(d.state||d.status||'Unknown')}</div><div class="inlineActions"><button onclick="doorCommand(${Number(d.id)},'lock')">Lock</button><button onclick="doorCommand(${Number(d.id)},'unlock')">Unlock</button><button class="danger" onclick="doorCommand(${Number(d.id)},'secure')">Secure</button></div></div>`;
  }

  async function dashboardV184(force=false){
    const d=await getSummary(force); updateHeaderFromSummary(d);
    const k=d.kpis||{}, servers=d.servers||[], doors=d.doors||[], alerts=(d.alerts||[]).filter(openAlertV184), agents=d.agents||[], cams=d.cctv_cameras||[];
    const view=document.getElementById('view'); if(!view) return;
    view.innerHTML=`${clearanceCards()}<div class="rtLiveBar"><span class="livePulse"></span><b>DPN ECS v18.4 No-Flicker Stability Core</b><span>Updated: ${esc(d.time||'Now')}</span><button onclick="refreshAll()">Refresh Now</button></div>
    <div class="executiveStatusBar card"><div><b>CEO:</b> ${esc(me?.name||'Aaron Sherk')} ${clearanceBadge(me?.clearance||'Purple')}</div><div><b>Servers Online:</b> ${k.servers_online??servers.filter(isOnlineV184).length}/${servers.length}</div><div><b>Doors:</b> ${doors.length}</div><div><b>Agents:</b> ${agents.length}</div><div><b>CCTV:</b> ${cams.length}</div><div><b>Open Alerts:</b> ${k.open_alerts??alerts.length}</div></div>
    <div class="grid">${kpi('Servers',servers.length,'warn')}${kpi('Live Agents',agents.length,'good')}${kpi('RFID Doors',doors.length)}${kpi('CCTV Cameras',cams.length,'purple')}${kpi('Users',k.users??'--','purple')}${kpi('Inventory Assets',k.inventory??'--')}${kpi('Open Alerts',k.open_alerts??alerts.length,'bad')}</div>
    <div class="commandCenterGrid"><div class="card commandWide"><div class="sectionTitle"><h3>Servers & Systems</h3><button onclick="monitorCheck()">Run Live TCP Check</button><button onclick="show('servers')">Open Server Manager</button></div><div class="ccServerGrid">${servers.map(serverCardV184).join('')||'<p>No servers configured.</p>'}</div></div>
    <div class="card"><div class="sectionTitle"><h3>RFID Doors</h3><button onclick="show('doors')">Open Doors</button></div><div class="ccDoorList">${doors.map(doorCardV184).join('')||'<p>No doors configured.</p>'}</div></div>
    <div class="card"><h3>Executive Operations</h3><div class="commandButtons"><button class="danger" onclick="ceoLockdown()">CEO Full Lockdown</button><button onclick="ceoCodePurple()">Code Purple ISP/WAN Isolation</button><button onclick="backup()">Export Backup</button></div></div>
    <div class="card commandWide"><h3>Active Alerts</h3>${activeAlertsTableV1822(alerts,10)}</div></div>`;
  }

  async function serversV184(force=false){
    const d=await getSummary(force); updateHeaderFromSummary(d); const rows=d.servers||[]; const view=document.getElementById('view'); if(!view) return;
    view.innerHTML=`<div class="rtLiveBar"><span class="livePulse"></span><b>Real-Time Server Data</b><span>${esc(d.time||'')}</span><button onclick="refreshAll()">Refresh</button><button onclick="monitorCheck()">Run TCP Check</button></div><h3>Add Server/System</h3><div class="form"><input id="name" placeholder="DPN-###"><input id="host" placeholder="IP/Host"><input id="port" placeholder="Port" value="80"><input id="agent_id" placeholder="Agent ID"><select id="monitor_protocol"><option>agent</option><option>tcp</option><option>http</option><option>snmp</option></select><input id="monitor_endpoint" placeholder="Endpoint"><input id="api_key" placeholder="API key"><input id="check_interval" type="number" value="10"><input id="cpu_warn" type="number" value="85"><input id="ram_warn" type="number" value="85"><input id="disk_warn" type="number" value="90"><input id="role" placeholder="Role">${clearanceSelect('clearance_required','Purple')}<input id="status" placeholder="Status"><input id="notes" placeholder="Notes"></div><button onclick="addServerV11()">Add Monitored Server</button>${renderTable(rows,['id','name','host','port','agent_id','monitor_protocol','cpu','ram','disk','latency_ms','power_state','clearance_required','status','last_check'],'serverV11')}`;
  }

  const baseShow = show;
  show = async function(name){
    current=name||'dashboard';
    const title=document.getElementById('title'); if(title) title.textContent=String(current).replaceAll('_',' ').toUpperCase();
    try{
      if(current==='dashboard') return dashboardV184(false);
      if(current==='servers') return serversV184(false);
      if(current==='company_documents' || current==='documents') return companyDocumentsPanel();
      return baseShow(current);
    }catch(e){ const view=document.getElementById('view'); if(view) view.innerHTML=`<div class="card bad"><h3>System Module Error</h3><p>${esc(e.message||e)}</p><button onclick="refreshAll()">Retry</button><button onclick="show('dashboard')">Return to Dashboard</button></div>`; console.error(e); }
  };
  refreshAll = async function(){ cache.time=0; await show(current||'dashboard'); };
  updateHeaderStatus = async function(force=false){ if(!token) return; try{ const d=await getSummary(force); updateHeaderFromSummary(d); }catch(e){ console.warn(e); } };

  // Quiet background update: only header/counts, never rebuilds the main content area.
  window.DPN_V184_HEADER_TIMER=setInterval(()=>{ if(token && document.visibilityState==='visible') updateHeaderStatus(false).catch(()=>{}); },30000);

  // Start once, after every override above has loaded. This prevents the older routers from drawing first.
  loginStartupV1813();
})();

/* ===== DPN v18.10 Command Center CCTV + Email UX + Full Permissions Fix ===== */
// Complete module/action checklist used by Add User and Edit Permissions.
const PERMISSION_MATRIX_V1810={
  dashboard:['view','command'],
  servers:['view','add','edit','delete','power','restart','shutdown','isolate','configure'],
  agent_hosts:['view','add','edit','delete','configure'],
  integrations:['view','add','edit','delete','test'],
  doors:['view','add','edit','delete','lock','unlock','secure'],
  rfid_cards:['view','add','edit','delete','assign'],
  rfid_access:['view','edit','grant','revoke'],
  clearance_matrix:['view'],
  inventory:['view','add','edit','delete','assign','audit'],
  company_documents:['view','add','edit','delete','download','upload','change_clearance','create_folder','delete_folder'],
  company_document_folders:['view','add','edit','delete','change_clearance'],
  emails:['view','send','reply','forward','attachments','delete'],
  cctv_cameras:['view','add','edit','delete','control','record','snapshot','disable'],
  cctv_events:['view','close'],
  alerts:['view','close','clear_attention'],
  door_events:['view'],
  webhook_events:['view'],
  webhook_rules:['view','add','edit','delete'],
  audit_logs:['view','review','archive'],
  settings:['view','edit'],
  backup:['view','export','restore'],
  users:['view','add','edit','delete','permissions','revoke']
};
PERMISSION_MATRIX = PERMISSION_MATRIX_V1810;
function permissionChecklist(id='permBox',current={}){
  const groups={
    'Command / Servers':['dashboard','servers','agent_hosts','alerts'],
    'Security / Access':['doors','rfid_cards','rfid_access','cctv_cameras','cctv_events','door_events'],
    'Business Systems':['inventory','company_documents','company_document_folders','emails'],
    'Administration':['users','clearance_matrix','audit_logs','settings','backup','integrations','webhook_rules','webhook_events']
  };
  const sectionHtml=Object.entries(groups).map(([title,mods])=>`<div class="permSection"><h4>${esc(title)}</h4><div class="permGrid">${mods.map(mod=>{const acts=PERMISSION_MATRIX_V1810[mod]||['view'];return `<div class="permCard"><div class="sectionTitle"><b>${esc(mod.replaceAll('_',' '))}</b><button type="button" onclick="togglePermCardV1810(this)">Toggle</button></div>${acts.map(a=>checkbox(`${mod}.${a}`,a,!!(current[mod]&&current[mod][a]))).join('')}</div>`}).join('')}</div></div>`).join('');
  return `<div id="${id}" class="permChecklistV1810"><div class="permTools"><button type="button" onclick="setPermsV1810('${id}',true)">Select All</button><button type="button" onclick="setPermsV1810('${id}',false)">Clear All</button><button type="button" onclick="viewOnlyPermsV1810('${id}')">View Only</button></div>${sectionHtml}</div>`;
}
function setPermsV1810(id,val){document.querySelectorAll(`#${id} input[type=checkbox]`).forEach(cb=>cb.checked=!!val)}
function viewOnlyPermsV1810(id){document.querySelectorAll(`#${id} input[type=checkbox]`).forEach(cb=>cb.checked=cb.name.endsWith('.view'))}
function togglePermCardV1810(btn){const card=btn.closest('.permCard');const boxes=[...card.querySelectorAll('input[type=checkbox]')];const on=!boxes.every(x=>x.checked);boxes.forEach(x=>x.checked=on)}
async function usersPanelV1810(){
  let rows=await api('/users');
  document.getElementById('view').innerHTML=`<div class="sectionTitle"><div><h2>Users / Clearances / Permissions</h2><p>Permission checklist now includes Command Center, Servers, CCTV, Company Documents, Email, Inventory, RFID, Settings, Backup, and all admin sections.</p></div></div><div class="card"><h3>Add User</h3><div class="form"><input id="name" placeholder="Name"><input id="role" placeholder="Role">${clearanceSelect('clearance','Green')}<input id="email" placeholder="Email"><input id="extension" placeholder="Extension"><input id="rfid" placeholder="RFID"><input id="password" placeholder="Password"></div><h3>User Permission Checklist</h3>${permissionChecklist('newPermBox')}<button onclick="addUserV11()">Add User With Permissions</button></div>${renderTable(rows,['id','name','role','clearance','email','extension','rfid','status','is_ceo'],'user')}`;
}
async function permEditor(id){
  let rows=await api('/users'); let u=rows.find(x=>Number(x.id)===Number(id)); if(!u){toast('User not found');return;}
  let curr={}; try{curr=JSON.parse(u.permissions_json||'{}')}catch(e){}
  document.getElementById('view').innerHTML=`<button onclick="show('users')">Back to Users</button><div class="card"><h2>Permission Checklist: ${esc(u.name||u.email)}</h2><p>${esc(u.role||'')} • ${clearanceBadge(u.clearance||'Green')}</p>${permissionChecklist('permBox',curr)}<button class="primary" onclick="savePerms(${Number(id)})">Save Permission Checklist</button></div>`;
}

function commandCctvCardV1810(c){
  const status=String(c.status||'Unknown'); const rec=String(c.recording||'Unknown');
  return `<div class="ccCamTile liveCctvTile"><div class="cameraView compact">${c.stream_url?'CCTV STREAM READY':'CCTV CAMERA'}<br><small>${esc(c.stream_url||'Add RTSP/HTTP stream URL in CCTV Security')}</small></div><div class="sectionTitle"><b>${esc(c.name||'Camera')}</b>${badge(status)}</div><p><b>Location:</b> ${esc(c.location||'Unassigned')}<br><b>NVR Channel:</b> ${esc(c.nvr_channel||'')}<br><b>Recording:</b> ${esc(rec)} • <b>Motion:</b> ${esc(c.motion_status||'Clear')}<br><b>Last:</b> ${esc(c.last_event||'No events')}</p><div class="inlineActions"><button onclick="cctvCommand(${Number(c.id)},'record_on')">Record On</button><button onclick="cctvCommand(${Number(c.id)},'record_off')">Record Off</button><button onclick="cctvCommand(${Number(c.id)},'snapshot')">Snapshot</button><button onclick="cctvCommand(${Number(c.id)},'enable')">Enable</button><button class="danger" onclick="cctvCommand(${Number(c.id)},'disable')">Disable</button></div></div>`;
}
async function dashboardV1810(){
  let data=null; try{data=await api('/realtime/dashboard')}catch(e){}
  let servers=data?.servers||await api('/servers').catch(()=>[]);
  let doors=data?.doors||await api('/doors').catch(()=>[]);
  let agents=data?.agents||await api('/agent_hosts').catch(()=>[]);
  let alerts=data?.alerts||await api('/alerts').catch(()=>[]);
  let cams=data?.cctv_cameras||await api('/cctv_cameras').catch(()=>[]);
  let users=await api('/users').catch(()=>[]); let inventory=await api('/inventory').catch(()=>[]);
  let doorEvents=await api('/door_events').catch(()=>[]); let cctvEvents=await api('/cctv_events').catch(()=>[]); let audit=await api('/audit_logs').catch(()=>[]);
  const openAlerts=dedupeAlertsV1822(alerts);
  const onlineCams=cams.filter(c=>/online|active/i.test(String(c.status||''))).length;
  const liveAgents=agents.filter(a=>/online|active/i.test(String(a.status||''))).length;
  const activity=[...audit.slice(0,4).map(x=>({type:'Audit',text:`${x.actor_name||x.actor||'System'} • ${x.action||x.event_type||'Event'}`,time:x.created})),...doorEvents.slice(0,3).map(x=>({type:'Door',text:`Door ${x.door_id} • ${x.decision||x.reason||'Event'}`,time:x.created})),...cctvEvents.slice(0,4).map(x=>({type:'CCTV',text:`Camera ${x.camera_id} • ${x.event_type||'Event'} • ${x.message||''}`,time:x.created}))].slice(0,10);
  document.getElementById('view').innerHTML=`${clearanceCards()}<div class="executiveStatusBar card"><div><b>Command Center:</b> CCTV + Server + Door Operations</div><div><b>Cameras Online:</b> ${onlineCams}/${cams.length}</div><div><b>Agents Online:</b> ${liveAgents}/${agents.length}</div><div><b>Alerts:</b> ${openAlerts.length}</div></div><div class="grid">${kpi('Servers',servers.length,'warn')}${kpi('Live Agents',liveAgents,'good')}${kpi('RFID Doors',doors.length)}${kpi('CCTV Cameras',cams.length,'purple')}${kpi('Users',users.length,'purple')}${kpi('Inventory Assets',inventory.length)}${kpi('Open Alerts',openAlerts.length,'bad')}</div><div class="commandCenterGrid"><div class="card commandWide"><div class="sectionTitle"><h3>Server Status Command Center</h3><button onclick="show('servers')">Manage Servers</button></div><div class="ccServerGrid">${servers.map(serverStatusCard).join('')||'<p>No servers configured.</p>'}</div></div><div class="card commandWide"><div class="sectionTitle"><h3>CCTV System Control</h3><div><button onclick="show('cctv')">Open Full CCTV</button><button onclick="allCctv('record_on')">Record All</button><button class="danger" onclick="allCctv('record_off')">Stop All</button></div></div><div class="ccCctvGrid">${cams.map(commandCctvCardV1810).join('')||'<p>No CCTV cameras configured. Open CCTV Security to add cameras/NVR channels.</p>'}</div></div><div class="card"><h3>Door Control Center</h3><div class="ccDoorList">${doors.map(commandDoorCard).join('')||'<p>No doors configured.</p>'}</div></div><div class="card"><h3>Executive Operations</h3><div class="commandButtons"><button class="danger" onclick="ceoLockdown()">CEO Full Lockdown</button><button onclick="ceoCodePurple()">Code Purple ISP/WAN Isolation</button><button onclick="monitorCheck()">Run System Check</button><button onclick="backup()">Export Full Backup</button></div></div><div class="card"><h3>Active Alerts</h3>${renderTable(openAlerts.slice(0,6),['source','severity','title','status','created'],'')}</div><div class="card commandWide"><h3>Live Activity Feed</h3><div class="activityFeed">${activity.map(a=>`<div><span>${esc(a.type)}</span><b>${esc(a.text)}</b><small>${esc(a.time||'')}</small></div>`).join('')||'<p>No recent command activity.</p>'}</div></div></div>`;
}

// More traditional 3-pane mail client with folders, search, message list, reader, reply/forward, attachments.
async function emailPanelV1810(tab='inbox',selectedId=null){ return emailPanelV147(tab,selectedId); }

const _v1810ShowBase=show;
show=async function(name){
  current=name; const title=document.getElementById('title'); if(title) title.textContent=String(name).replaceAll('_',' ').toUpperCase();
  try{ await updateHeaderStatus().catch(()=>{});
    if(name==='dashboard') return dashboardV1810();
    if(name==='users') return usersPanelV1810();
    if(name==='email') return emailPanelV1810('inbox');
    if(name==='cctv') return cctvPanel();
    if(name==='company_documents' || name==='documents' || name==='company-documents') return companyDocumentsPanel();
    return _v1810ShowBase(name);
  }catch(e){ const view=document.getElementById('view'); if(view) view.innerHTML=`<div class="card bad"><h3>Module Error</h3><p>${esc(e.message||e)}</p><button onclick="refreshAll()">Retry</button></div>`; console.error(e); }
};


/* ===== DPN v18.11 SPEED OPTIMIZER FINAL OVERRIDE ===== */
(function(){
  window.DPN_PERF_MODE='v18.11';
  const cache={data:null, at:0, busy:null};
  async function fastSummary(force=false){
    const age=Date.now()-cache.at;
    if(!force && cache.data && age<12000) return cache.data;
    if(cache.busy) return cache.busy;
    cache.busy=api('/realtime/summary').then(d=>{ cache.data=d; cache.at=Date.now(); cache.busy=null; return d; }).catch(e=>{ cache.busy=null; throw e; });
    return cache.busy;
  }
  window.fastSummaryV1811=fastSummary;
  if(typeof getSummary==='function'){
    window.getSummary=async function(force=false){ return fastSummary(force); };
  }
  if(typeof realtimeV181==='function'){
    window.realtimeV181=async function(force=false){ return fastSummary(force); };
  }
  const oldRefresh=window.refreshAll;
  window.refreshAll=async function(){
    cache.at=0;
    const view=document.getElementById('view');
    if(view) view.classList.add('loadingLight');
    try{ await show(current||'dashboard'); }
    finally{ if(view) view.classList.remove('loadingLight'); }
  };
  window.dpnPerfFlushCache=function(){ cache.at=0; };
  document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible' && token) updateHeaderStatus(false).catch(()=>{}); });
})();


/* ===== DPN v18.12 PERFORMANCE CORE + CLEAR SECTION ALERT BUTTONS ===== */
(function(){
  window.DPN_PERF_MODE='v18.12';
  const summaryCache={data:null, at:0, busy:null};
  const tableCache={};
  const SUMMARY_TTL=18000;
  const TABLE_TTL=12000;

  async function fastSummaryV1812(force=false){
    const age=Date.now()-summaryCache.at;
    if(!force && summaryCache.data && age<SUMMARY_TTL) return summaryCache.data;
    if(summaryCache.busy) return summaryCache.busy;
    summaryCache.busy=api('/realtime/summary').then(d=>{summaryCache.data=d||{}; summaryCache.at=Date.now(); summaryCache.busy=null; return summaryCache.data;}).catch(e=>{summaryCache.busy=null; throw e;});
    return summaryCache.busy;
  }
  window.fastSummaryV1812=fastSummaryV1812;
  window.fastSummaryV1811=fastSummaryV1812;
  window.getSummary=fastSummaryV1812;
  window.dpnPerfFlushCache=function(){summaryCache.at=0; for(const k in tableCache) delete tableCache[k];};

  function onlineStatus(x){return /online|operational|active|running/i.test(String(x?.status||x?.power_state||''));}
  function openAlert(a){return String(a?.status||'Open').toLowerCase()!=='closed';}
  function sectionToolbar(section,label){
    return `<div class="sectionTitle clearToolbar"><div><h2>${esc(label||section.replaceAll('_',' '))}</h2><small>Use Clear Alerts to acknowledge this section's attention items without deleting records.</small></div><div><button onclick="clearSectionAlertsV1812('${esc(section)}')">Clear Section Alerts</button><button onclick="refreshAll()">Refresh</button></div></div>`;
  }
  window.clearSectionAlertsV1812=async function(section){
    if(!confirm('Clear alert/attention flags for '+section.replaceAll('_',' ')+'? Records stay in the system.')) return;
    const r=await api('/sections/'+section+'/clear',{method:'POST',body:'{}'});
    toast(r.message||'Section alerts cleared');
    summaryCache.at=0; for(const k in tableCache) delete tableCache[k];
    if(typeof updateHeaderStatus==='function') updateHeaderStatus(true).catch(()=>{});
    await show(current||'dashboard');
  };

  async function cachedRows(table,force=false){
    const c=tableCache[table];
    if(!force && c && Date.now()-c.at<TABLE_TTL) return c.rows;
    const rows=await api('/'+table);
    tableCache[table]={at:Date.now(),rows};
    return rows;
  }

  const oldTablePanel=window.tablePanel;
  window.tablePanel=async function(table,cols,delit=true){
    const clearable=['alerts','servers','agent_hosts','integrations','doors','users','rfid_cards','inventory','email','cctv','door_events','webhook_events','audit_logs'];
    const rows=await cachedRows(table,false);
    const sec=table==='emails'?'email':table;
    const toolbar=clearable.includes(sec)?sectionToolbar(sec,sec.toUpperCase()):'';
    document.getElementById('view').innerHTML=toolbar+renderTable(rows,cols,delit?'delete':'');
  };

  function serverCard(s){
    return `<div class="ccServerCard ${onlineStatus(s)?'online':'offline'}"><div class="sectionTitle"><b>${esc(s.name||('System #'+s.id))}</b>${clearanceBadge(s.clearance_required||'Red')}</div><div>${badge(s.power_state||s.status||'Unknown')} <small>${esc(s.host||s.agent_id||'No host/agent')}</small></div><div class="ccMetrics"><span>CPU <b>${esc(s.cpu??'--')}%</b></span><span>RAM <b>${esc(s.ram??'--')}%</b></span><span>Disk <b>${esc(s.disk??'--')}%</b></span><span>Ping <b>${esc(s.latency_ms??'--')} ms</b></span></div><div class="inlineActions"><button onclick="power(${Number(s.id)},'restart')">Restart</button><button class="danger" onclick="power(${Number(s.id)},'shutdown')">Shutdown</button><button onclick="power(${Number(s.id)},'start')">Start</button></div><small>Last Check: ${esc(s.last_check||s.last_seen||'Waiting')}</small></div>`;
  }
  function camCard(c){
    return `<div class="ccCamTile liveCctvTile"><div class="cameraView compact">CCTV<br><small>${esc(c.location||c.stream_url||'No stream set')}</small></div><div class="sectionTitle"><b>${esc(c.name||'Camera')}</b>${badge(c.status||'Unknown')}</div><p><b>Recording:</b> ${esc(c.recording||'Unknown')}<br><b>Motion:</b> ${esc(c.motion_status||'Clear')}<br><b>Last:</b> ${esc(c.last_event||'')}</p><div class="inlineActions"><button onclick="cctvCommand(${Number(c.id)},'record_on')">Record On</button><button onclick="cctvCommand(${Number(c.id)},'snapshot')">Snapshot</button><button class="danger" onclick="cctvCommand(${Number(c.id)},'disable')">Disable</button></div></div>`;
  }
  function doorCard(d){
    return `<div class="ccDoorRow"><div><b>${esc(d.name||('Door #'+d.id))}</b><small>${clearanceBadge(d.clearance_required||'Red')} ${esc(d.last_event||'')}</small></div><div>${badge(d.state||d.status||'Unknown')}</div><div class="inlineActions"><button onclick="doorCommand(${Number(d.id)},'lock')">Lock</button><button onclick="doorCommand(${Number(d.id)},'unlock')">Unlock</button><button class="danger" onclick="doorCommand(${Number(d.id)},'secure')">Secure</button></div></div>`;
  }

  window.dashboardV1812=async function(force=false){
    const d=await fastSummaryV1812(force);
    if(typeof updateHeaderFromSummary==='function') updateHeaderFromSummary(d);
    const k=d.kpis||{}, servers=d.servers||[], doors=d.doors||[], cams=d.cctv_cameras||[], alerts=(d.alerts||[]).filter(openAlert);
    document.getElementById('view').innerHTML=`${clearanceCards()}<div class="rtLiveBar"><span class="livePulse"></span><b>DPN ECS v18.12 Performance Core</b><span>Cached live summary: ${esc(d.time||'Now')}</span><button onclick="refreshAll()">Refresh Now</button></div><div class="executiveStatusBar card"><div><b>Servers:</b> ${k.servers_online??servers.filter(onlineStatus).length}/${servers.length}</div><div><b>Doors:</b> ${doors.length}</div><div><b>CCTV:</b> ${cams.length}</div><div><b>Open Alerts:</b> ${k.open_alerts??alerts.length}</div></div><div class="grid">${kpi('Servers',servers.length,'warn')}${kpi('Live Agents',k.agents??'--','good')}${kpi('RFID Doors',doors.length)}${kpi('CCTV Cameras',cams.length,'purple')}${kpi('Users',k.users??'--','purple')}${kpi('Inventory Assets',k.inventory??'--')}${kpi('Open Alerts',k.open_alerts??alerts.length,'bad')}</div><div class="commandCenterGrid"><div class="card commandWide"><div class="sectionTitle"><h3>Servers & Systems</h3><div><button onclick="clearSectionAlertsV1812('servers')">Clear Server Alerts</button><button onclick="show('servers')">Open Server Manager</button></div></div><div class="ccServerGrid">${servers.map(serverCard).join('')||'<p>No servers configured.</p>'}</div></div><div class="card commandWide"><div class="sectionTitle"><h3>CCTV System Control</h3><div><button onclick="clearSectionAlertsV1812('cctv')">Clear CCTV Alerts</button><button onclick="show('cctv')">Open Full CCTV</button></div></div><div class="ccCctvGrid">${cams.slice(0,12).map(camCard).join('')||'<p>No CCTV cameras configured.</p>'}</div></div><div class="card"><div class="sectionTitle"><h3>RFID Doors</h3><button onclick="clearSectionAlertsV1812('doors')">Clear Door Alerts</button></div><div class="ccDoorList">${doors.map(doorCard).join('')||'<p>No doors configured.</p>'}</div></div><div class="card"><h3>Executive Operations</h3><div class="commandButtons"><button class="danger" onclick="ceoLockdown()">CEO Full Lockdown</button><button onclick="ceoCodePurple()">Code Purple ISP/WAN Isolation</button><button onclick="monitorCheck()">Run TCP Check</button><button onclick="backup()">Export Backup</button></div></div><div class="card commandWide"><div class="sectionTitle"><h3>Active Alerts</h3><button onclick="clearSectionAlertsV1812('alerts')">Clear Alerts</button></div>${activeAlertsTableV1822(alerts,10)}</div></div>`;
  };

  window.serversV1812=async function(force=false){
    const d=await fastSummaryV1812(force); const rows=d.servers||[];
    document.getElementById('view').innerHTML=sectionToolbar('servers','Servers & Systems')+`<div class="card"><h3>Add Server/System</h3><div class="form"><input id="name" placeholder="DPN-###"><input id="host" placeholder="IP/Host"><input id="port" placeholder="Port" value="80"><input id="agent_id" placeholder="Agent ID"><select id="monitor_protocol"><option>agent</option><option>tcp</option><option>http</option><option>snmp</option></select><input id="role" placeholder="Role">${clearanceSelect('clearance_required','Purple')}<input id="status" placeholder="Status"></div><button onclick="addServerV11()">Add Monitored Server</button></div>${renderTable(rows,['id','name','host','port','agent_id','monitor_protocol','cpu','ram','disk','latency_ms','power_state','clearance_required','status','last_check'],'serverV11')}`;
  };

  const oldShow=window.show;
  window.show=async function(name){
    current=name||'dashboard';
    const title=document.getElementById('title'); if(title) title.textContent=String(current).replaceAll('_',' ').toUpperCase();
    try{
      if(current==='dashboard') return dashboardV1812(false);
      if(current==='servers') return serversV1812(false);
      if(current==='alerts') return tablePanel('alerts',['source','severity','title','message','status','clearance_required','created'],false);
      if(current==='door_events') return tablePanel('door_events',['door_id','card_uid','decision','reason','created'],false);
      if(current==='webhook_events') return tablePanel('webhook_events',['source','event_type','payload','status','created'],false);
      return oldShow(current);
    }catch(e){const view=document.getElementById('view'); if(view) view.innerHTML=`<div class="card bad"><h3>Module Error</h3><p>${esc(e.message||e)}</p><button onclick="refreshAll()">Retry</button></div>`; console.error(e);}
  };

  window.refreshAll=async function(){summaryCache.at=0; for(const k in tableCache) delete tableCache[k]; await show(current||'dashboard');};
  if(window.DPN_V184_HEADER_TIMER) clearInterval(window.DPN_V184_HEADER_TIMER);
  window.DPN_V1812_HEADER_TIMER=setInterval(()=>{ if(token && document.visibilityState==='visible' && typeof updateHeaderStatus==='function') updateHeaderStatus(false).catch(()=>{}); },60000);
})();


function loginStartupV1813(){
  try{
    token=''; me=null;
    const remembered=localStorage.getItem('dpn_remember_email')||'';
    const email=document.getElementById('email');
    const remember=document.getElementById('rememberUsername');
    if(email && remembered) email.value=remembered;
    if(remember && remembered) remember.checked=true;
    const loginEl=document.getElementById('login');
    const app=document.getElementById('app');
    if(app) app.classList.add('hidden');
    if(loginEl) loginEl.classList.remove('hidden');
    const splash=document.getElementById('splash');
    setTimeout(()=>{ if(splash) splash.classList.add('splashDone'); },650);
    document.addEventListener('keydown',e=>{ if(e.key==='Enter' && loginEl && !loginEl.classList.contains('hidden')) window.login?.(); });
  }catch(e){console.error(e)}
}



// v18.14: force login button text even if old cached HTML or generated DOM is present.
function forceDpnLoginButtonText(){
  try{
    document.querySelectorAll('button').forEach(btn=>{
      if((btn.textContent||'').trim()==='Enter CEO Control'){ btn.textContent='Enter DPN ECS'; }
    });
    const loginBtn=document.querySelector('.loginEnterBtn');
    if(loginBtn) loginBtn.textContent='Enter DPN ECS';
  }catch(e){}
}
document.addEventListener('DOMContentLoaded', forceDpnLoginButtonText);
setTimeout(forceDpnLoginButtonText, 250);
setTimeout(forceDpnLoginButtonText, 1000);


// v18.15: expose login for Enter-key handler and inline button safety
try{ window.login = login; }catch(e){}


/* ===== DPN v18.17 VERIFIED COMMAND / CCTV / EMAIL / SETTINGS / SPEED FIX ===== */
const DPN_V1817 = { dashTimer:null, lastSummary:null, selectedMail:null, mailTab:'inbox' };
function dpnMoneyTime(s){ try{return s?new Date(String(s).replace(' ','T')).toLocaleString():''}catch(e){return s||''} }
function commandCctvCardV1817(c){
  const live = c.stream_url ? `<iframe class="ccCamFrame" src="${esc(c.stream_url)}" loading="lazy" referrerpolicy="no-referrer"></iframe>` : `<div class="ccCamPlaceholder">📹<br><b>${esc(c.name||'Camera')}</b><small>No stream URL configured</small></div>`;
  return `<div class="ccCamTile ccCamTileV1817">${live}<div class="sectionTitle"><b>${esc(c.name||'Camera')}</b>${badge(c.status||'Unknown')}</div><small>${esc(c.location||'Unassigned')} • Recording: ${esc(c.recording||'Unknown')} • Motion: ${esc(c.motion_status||'Clear')}</small><div class="inlineActions"><button onclick="cctvCommand(${c.id},'snapshot')">Snapshot</button><button onclick="cctvCommand(${c.id},'record_on')">Record On</button><button onclick="cctvCommand(${c.id},'record_off')">Record Off</button><button class="danger" onclick="cctvCommand(${c.id},'disable')">Disable</button></div></div>`;
}
function pendingCommandRowV1817(c){
  return `<tr><td>#${esc(c.id)}</td><td>${esc(c.server_name||c.server_id||'')}</td><td>${esc(c.agent_id||'')}</td><td>${badge(c.command||'')}</td><td>${badge(c.status||'Pending')}</td><td>${esc(c.issued_by||'')}</td><td>${esc(c.created||'')}</td><td><button class="danger" onclick="cancelAgentCommandV1817(${Number(c.id)})">Cancel</button></td></tr>`;
}
async function cancelAgentCommandV1817(id){
  if(!confirm('Cancel queued agent command #'+id+'?')) return;
  const r=await api('/agent_commands/'+id+'/cancel',{method:'POST',body:JSON.stringify({reason:'Cancelled from Command Center'})});
  toast(r.message||'Queued command cancelled');
  await commandCenterDashboardV1817(true);
}
async function commandCenterDashboardV1817(force=false){
  if(DPN_V1817.dashTimer){clearInterval(DPN_V1817.dashTimer);DPN_V1817.dashTimer=null;}
  let summary={}, pending=[];
  try{ summary=await api('/realtime/dashboard'+(force?'?force=1':'')); }catch(e){ summary={kpis:{},servers:[],doors:[],agents:[],alerts:[],cctv_cameras:[]}; }
  try{ pending=await api('/agent_commands/pending'); }catch(e){ pending=[]; }
  DPN_V1817.lastSummary=summary;
  const k=summary.kpis||{}; const servers=(typeof dedupeServersV1823==='function'?dedupeServersV1823(summary.servers||[]):dedupeServersV1822(summary.servers||[])); const doors=summary.doors||[]; const cams=summary.cctv_cameras||[]; const alerts=summary.alerts||[]; const agents=summary.agents||[];
  const openAlerts=(typeof dedupeCommandAlertsV1823==='function'?dedupeCommandAlertsV1823(alerts):dedupeAlertsV1822(alerts));
  $('#view').innerHTML=`
    ${clearanceCards()}
    <div class="executiveStatusBar card"><div><b>Command Center:</b> Real-Time</div><div><b>Servers:</b> ${k.servers_online||0}/${k.servers||servers.length}</div><div><b>Agents:</b> ${k.agents_online||0}/${k.agents||agents.length}</div><div><b>CCTV:</b> ${k.cctv||cams.length}</div><div><b>Alerts:</b> ${openAlerts.length}</div><div><button onclick="commandCenterDashboardV1817(true)">Refresh Live Data</button></div></div>
    <div class="grid">${kpi('Servers',k.servers||servers.length,'warn')}${kpi('Live Agents',k.agents||agents.length,'good')}${kpi('RFID Doors',k.doors||doors.length)}${kpi('CCTV Cameras',k.cctv||cams.length,'purple')}${kpi('Open Alerts',openAlerts.length,'bad')}${kpi('Unread Email',k.email_unread||0)}</div>
    <div class="commandCenterGrid commandCenterV1817">
      <div class="card commandWide"><div class="sectionTitle"><h3>Real-Time Server Dashboard</h3><button onclick="monitorCheck()">Run System Check</button></div><div class="ccServerGrid">${servers.map(serverStatusCard).join('')||'<p>No servers configured.</p>'}</div></div>
      <div class="card commandWide"><div class="sectionTitle"><h3>CCTV Command Center</h3><button onclick="show('cctv')">Open Full CCTV Section</button></div><div class="ccCctvGrid ccCctvGridV1817">${cams.map(commandCctvCardV1817).join('')||'<p>No CCTV cameras configured. Add cameras in CCTV Security.</p>'}</div></div>
      <div class="card commandWide"><div class="sectionTitle"><h3>Queued Agent Commands</h3><button onclick="commandCenterDashboardV1817(true)">Refresh Commands</button></div><div class="tableWrap"><table><thead><tr><th>ID</th><th>Server</th><th>Agent</th><th>Command</th><th>Status</th><th>Issued By</th><th>Queued</th><th>Cancel</th></tr></thead><tbody>${pending.map(pendingCommandRowV1817).join('')||'<tr><td colspan="8">No queued agent commands.</td></tr>'}</tbody></table></div></div>
      <div class="card"><h3>Door Control Center</h3><div class="ccDoorList">${doors.map(commandDoorCard).join('')||'<p>No doors configured.</p>'}</div></div>
      <div class="card"><h3>Executive Operations</h3><div class="commandButtons"><button class="danger" onclick="ceoLockdown()">CEO Full Lockdown</button><button onclick="ceoCodePurple()">Code Purple WAN Isolation</button><button onclick="allCctv('record_on')">Enable All CCTV Recording</button><button onclick="backup()">Export Backup</button></div></div>
      <div class="card"><h3>Active Alerts</h3>${renderTable(openAlerts.slice(0,8),['source','severity','title','status','created'],'')}</div>
    </div>`;
  DPN_V1817.dashTimer=setInterval(async()=>{ if(token && current==='dashboard' && document.visibilityState==='visible'){ try{ await commandCenterDashboardV1817(false); }catch(e){} } },10000);
}
commandCenterDashboard = commandCenterDashboardV1817;

async function emailPanelModernV1817(tab='inbox', selectedId=null){
  DPN_V1817.mailTab=tab;
  if(tab==='compose'){
    $('#view').innerHTML=`<div class="emailModern emailModernV1817"><div>${emailSidebarModernV1817(tab,[])}</div><div style="grid-column:span 2">${composeEmailModernV1817({})}</div></div>`; return;
  }
  const rows=await api(tab==='sent'?'/emails/sent':'/emails/inbox').catch(()=>[]);
  const selected=selectedId ? rows.find(x=>Number(x.id)===Number(selectedId)) : rows[0];
  DPN_V1817.selectedMail=selected||null;
  $('#view').innerHTML=`<div class="emailModern emailModernV1817">${emailSidebarModernV1817(tab,rows)}<div class="emailListPanel">${emailListModernV1817(rows,selected?.id,tab)}</div><div class="emailReaderPanel" id="mailReaderV1817">${selected?await mailReaderModernV1817(selected.id):mailReaderEmptyV1817()}</div></div>`;
}
function emailSidebarModernV1817(tab,rows){
  return `<div class="emailNav"><h3>Company Mail</h3><button class="composeBtn" onclick="emailPanelModernV1817('compose')">＋ Compose</button><button class="${tab==='inbox'?'active':''}" onclick="emailPanelModernV1817('inbox')"><span class="folderName">📥 Inbox</span><span>${tab==='inbox'?rows.length:''}</span></button><button class="${tab==='sent'?'active':''}" onclick="emailPanelModernV1817('sent')"><span class="folderName">📤 Sent</span><span>${tab==='sent'?rows.length:''}</span></button><button onclick="clearSectionAlertsV1411('email')"><span class="folderName">✓ Mark Inbox Read</span></button><div class="mailStat"><div><b>${rows.length}</b><span>${tab==='sent'?'Sent':'Inbox'}</span></div><div><b>${rows.filter(r=>!Number(r.is_read||0)).length}</b><span>Unread</span></div></div><small>Modern DPN internal mail with priority, clearance, threads, attachments, reply, and forward.</small></div>`;
}
function emailListModernV1817(rows,selectedId,tab){
  return `<div class="mailToolbarModern"><div class="mailToolbarTop"><h3>${tab==='sent'?'Sent Mail':'Inbox'}</h3><button onclick="emailPanelModernV1817('compose')">Compose</button></div><div class="mailFilters"><input class="mailSearchModern" placeholder="Search mail..." oninput="filterMailRowsModernV1817(this.value)"></div></div><div id="mailRowsV1817" class="mailRowsModern">${rows.map(m=>mailRowModernV1817(m,selectedId)).join('')||'<div class="mailReaderEmpty">No mail found.</div>'}</div>`;
}
function mailRowModernV1817(m,selectedId){
  const who=DPN_V1817.mailTab==='sent'?(m.recipient||'Unknown'):(m.sender||'Unknown');
  return `<button class="mailRowModern ${Number(m.id)===Number(selectedId)?'active':''} ${Number(m.is_read||0)?'read':'unread'}" data-search="${esc([m.sender,m.recipient,m.subject,m.body,m.priority].join(' ').toLowerCase())}" onclick="openMailModernV1817(${m.id})"><div><b>${esc(m.subject||'(No subject)')}</b><span>${esc(who)}</span></div><small>${esc((m.body||'').slice(0,110))}</small><em>${badge(m.priority||'Normal')} ${clearanceBadge(m.clearance_required||'Yellow')} ${esc(dpnMoneyTime(m.created))}</em></button>`;
}
async function openMailModernV1817(id){
  const reader=document.getElementById('mailReaderV1817'); if(reader) reader.innerHTML='<div class="mailReaderEmpty">Loading message...</div>';
  if(reader) reader.innerHTML=await mailReaderModernV1817(id);
}
async function mailReaderModernV1817(id){
  const m=await api('/emails/'+id).catch(e=>({subject:'Unable to load email',body:e.message||String(e)}));
  const atts=(m.attachments||[]).map(a=>`<button class="attachmentChip" onclick="downloadEmailAttachmentV147&&downloadEmailAttachmentV147(${a.id})">📎 ${esc(a.filename||'attachment')}</button>`).join('')||'<small>No attachments.</small>';
  return `<div class="mailReaderHead"><h2>${esc(m.subject||'(No subject)')}</h2><div class="mailReaderMeta"><span><b>From:</b> ${esc(m.sender||'')}</span><span><b>To:</b> ${esc(m.recipient||'')}</span><span><b>Date:</b> ${esc(dpnMoneyTime(m.created))}</span><span>${badge(m.priority||'Normal')} ${clearanceBadge(m.clearance_required||'Yellow')}</span></div></div><div class="mailReaderActions"><button onclick="replyMailModernV1817(${m.id})">↩ Reply</button><button onclick="forwardMailModernV1817(${m.id})">↪ Forward</button><button onclick="emailPanelModernV1817(DPN_V1817.mailTab)">Refresh</button></div><div class="mailReaderBody">${esc(m.body||'')}</div><div class="attachmentBlock"><h4>Attachments</h4><div class="attachmentList">${atts}</div></div>`;
}
function mailReaderEmptyV1817(){return `<div class="mailReaderEmpty"><div><h3>Select an email</h3><p>Choose a message from the list to preview it here.</p></div></div>`}
function composeEmailModernV1817(prefill={}){return `<div class="card composeModern"><div class="composeHeader"><h3>${prefill.mode||'Compose Email'}</h3><button onclick="emailPanelModernV1817('inbox')">Close</button></div><div class="composeGrid"><input id="mto" placeholder="To" value="${esc(prefill.to||'')}"><input id="msub" placeholder="Subject" value="${esc(prefill.subject||'')}"><select id="mpriority"><option>Normal</option><option>High</option><option>Critical</option></select>${clearanceSelect('mclearance',prefill.clearance||'Yellow')}</div><br><textarea id="mbody" rows="12" placeholder="Write your message...">${esc(prefill.body||'')}</textarea><div class="fileInputModern"><b>Attachments</b><br><input id="mailFiles" type="file" multiple></div><div class="emailActions"><button class="primary" onclick="sendEmailModernV1817(${Number(prefill.reply_to_id||0)},${Number(prefill.forwarded_from_id||0)},'${esc(prefill.thread_id||'')}')">Send Email</button><button onclick="emailPanelModernV1817('inbox')">Cancel</button></div></div>`}
async function sendEmailModernV1817(replyTo=0,forwardedFrom=0,threadId=''){
  const files=[...(document.getElementById('mailFiles')?.files||[])];
  const attachments=[]; for(const f of files){attachments.push({filename:f.name,mime_type:f.type||'application/octet-stream',size_bytes:f.size,data_base64:await fileToBase64(f)});}
  await api('/email/send',{method:'POST',body:JSON.stringify({recipient:$('#mto').value,subject:$('#msub').value,body:$('#mbody').value,priority:$('#mpriority').value,clearance_required:$('#mclearance').value,attachments,reply_to_id:replyTo,forwarded_from_id:forwardedFrom,thread_id:threadId})});
  toast('Email sent/logged'); emailPanelModernV1817('sent');
}
async function replyMailModernV1817(id){const m=await api('/emails/'+id); $('#view').innerHTML=`<div class="emailModern emailModernV1817"><div>${emailSidebarModernV1817('compose',[])}</div><div style="grid-column:span 2">${composeEmailModernV1817({mode:'Reply',to:m.sender,subject:String(m.subject||'').startsWith('RE:')?m.subject:'RE: '+(m.subject||''),body:'\n\n--- Original Message ---\n'+(m.body||''),reply_to_id:m.id,thread_id:m.thread_id||''})}</div></div>`;}
async function forwardMailModernV1817(id){const m=await api('/emails/'+id); $('#view').innerHTML=`<div class="emailModern emailModernV1817"><div>${emailSidebarModernV1817('compose',[])}</div><div style="grid-column:span 2">${composeEmailModernV1817({mode:'Forward',subject:String(m.subject||'').startsWith('FW:')?m.subject:'FW: '+(m.subject||''),body:'\n\n--- Forwarded Message ---\nFrom: '+(m.sender||'')+'\nTo: '+(m.recipient||'')+'\n\n'+(m.body||''),forwarded_from_id:m.id,thread_id:m.thread_id||''})}</div></div>`;}
function filterMailRowsModernV1817(q){q=String(q||'').toLowerCase();document.querySelectorAll('#mailRowsV1817 .mailRowModern').forEach(el=>el.style.display=(el.dataset.search||'').includes(q)?'block':'none');}
emailPanelV11=emailPanelModernV1817; emailPanelV147=emailPanelModernV1817;

async function settingsPanelV1817(){
  const profile=await api('/settings/profile').catch(async()=>({user:(await api('/me')).user})); const u=profile.user||me||{};
  $('#view').innerHTML=`<div class="settingsGrid settingsGridV1817"><div class="card settingsHero"><h2>Account Settings</h2><p>Update your DPN ECS profile, company email, extension, RFID badge, and password.</p><div class="profileLine"><b>${esc(u.name||'User')}</b> ${clearanceBadge(u.clearance||'Green')} <span>${esc(u.role||'')}</span></div></div><div class="card"><h3>Profile Information</h3><div class="form settingsForm"><label>Name<input id="set_name" value="${esc(u.name||'')}"></label><label>Company Email<input id="set_email" value="${esc(u.email||'')}"></label><label>Extension<input id="set_extension" value="${esc(u.extension||'')}"></label><label>RFID / Badge UID<input id="set_rfid" value="${esc(u.rfid||'')}"></label></div><button onclick="saveProfileSettingsV1414()">Save Profile</button></div><div class="card"><h3>Change Password</h3><div class="form settingsForm"><label>Current Password<input id="current_password" type="password"></label><label>New Password<input id="new_password" type="password"></label><label>Confirm New Password<input id="confirm_password" type="password"></label></div><button class="danger" onclick="changePasswordSettingsV1414()">Change Password</button></div><div class="card"><h3>Access Summary</h3><p><b>Role:</b> ${esc(u.role||'')}</p><p><b>Clearance:</b> ${clearanceBadge(u.clearance||'Green')}</p><p><b>CEO Override:</b> ${Number(u.is_ceo||0)===1?'Enabled':'Disabled'}</p><p class="muted">Role and clearance are controlled by Purple Clearance administrators.</p></div></div>`;
}
settingsPanelV1414=settingsPanelV1817;

const _DPN_SHOW_BEFORE_1817 = show;
show = async function(name){
  current=name;
  const view=document.getElementById('view');
  if(view) view.classList.add('loadingLight');
  try{
    if(name==='dashboard') return await commandCenterDashboardV1817(false);
    if(name==='email') return await emailPanelModernV1817('inbox');
    if(name==='settings') return await settingsPanelV1817();
    return await _DPN_SHOW_BEFORE_1817(name);
  }finally{
    if(view) view.classList.remove('loadingLight');
    updateHeaderStatus(false).catch(()=>{});
  }
};
refreshAll=async function(){PERF_V1415.countsAt=0;PERF_V1415.headerAt=0;if(current==='dashboard')return commandCenterDashboardV1817(true);return show(current);};
try{window.addEventListener('beforeunload',()=>{if(DPN_V1817.dashTimer)clearInterval(DPN_V1817.dashTimer);});}catch(e){}


// ---- DPN v18.22 Active Alert / Server De-Dupe ----
function dedupeByV1822(rows, keyFn){
  const seen=new Set(), out=[];
  (rows||[]).forEach(r=>{
    const key=String(keyFn(r)||'').trim().toLowerCase();
    if(!key || seen.has(key)) return;
    seen.add(key); out.push(r);
  });
  return out;
}
function dedupeServersV1822(rows){ return dedupeByV1822(rows, s=>s.agent_id||s.name||s.host||s.id); }
function dedupeAlertsV1822(rows){ return dedupeByV1822((rows||[]).filter(a=>String(a.status||'Open').toLowerCase()!=='closed'), a=>`${a.source||''}|${a.title||''}|${a.severity||''}`); }
function activeAlertsTableV1822(alerts, limit=10){
  const rows=dedupeAlertsV1822(alerts).slice(0,limit);
  return rows.length ? renderTable(rows,['source','severity','title','status','created'],'') : '<p>No active alerts.</p>';
}
// ---- END DPN v18.22 Active Alert / Server De-Dupe ----


// ---- DPN v18.23 Command Center Active Alert Display De-Dupe ----
// The Command Center uses ONE current alert per affected server/source.
function dpnAlertSourceKeyV1823(a){
  const src=String(a&&a.source||'').trim().toLowerCase();
  const msg=String((a&&a.message)||'').toLowerCase();
  const title=String((a&&a.title)||'').toLowerCase();
  const combined=(src+' '+title+' '+msg).trim();
  const m=combined.match(/dpn[-\s]?\d{3,}|server\s*\d+|agent\s*[^\s|:]+/i);
  return (m?m[0]:src||combined||String(a&&a.id||'')).replace(/\s+/g,'-').toLowerCase();
}
function dedupeCommandAlertsV1823(rows){
  const seen=new Set(), out=[];
  (rows||[]).filter(a=>String(a.status||'Open').toLowerCase()!=='closed').forEach(a=>{
    const key=dpnAlertSourceKeyV1823(a);
    if(seen.has(key)) return;
    seen.add(key); out.push(a);
  });
  return out;
}
function dedupeServersV1823(rows){
  const seen=new Set(), out=[];
  (rows||[]).forEach(s=>{
    const key=String(s.agent_id||s.name||s.host||s.id||'').trim().toLowerCase();
    if(!key || seen.has(key)) return;
    seen.add(key); out.push(s);
  });
  return out;
}
function activeAlertsTableV1823(alerts, limit=8){
  const rows=dedupeCommandAlertsV1823(alerts).slice(0,limit);
  if(!rows.length) return '<p>No active alerts.</p>';
  if(typeof renderTable==='function') return renderTable(rows,['source','severity','title','status','created'],'');
  return '<div class="tableWrap"><table><thead><tr><th>Source</th><th>Severity</th><th>Title</th><th>Status</th><th>Created</th></tr></thead><tbody>'+rows.map(a=>`<tr><td>${String(a.source||'')}</td><td>${String(a.severity||'')}</td><td>${String(a.title||'')}</td><td>${String(a.status||'')}</td><td>${String(a.created||'')}</td></tr>`).join('')+'</tbody></table></div>';
}
window.dedupeCommandAlertsV1823=dedupeCommandAlertsV1823;
window.activeAlertsTableV1823=activeAlertsTableV1823;
window.dedupeServersV1823=dedupeServersV1823;
// ---- END DPN v18.23 ----
