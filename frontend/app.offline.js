'use strict';
const $ = q => document.querySelector(q);
const $$ = q => [...document.querySelectorAll(q)];

const STORAGE_KEY = 'dpnExecutiveControlSystem.v2';
const modules = [
  'Command Center','Global System Map','Facility Status','Incident Board','ERT Command Center','Executive Orders','Threat Intelligence',
  'CEO Command Center','COO Operations Center','CSOO Server Operations','CIO Information Center','CSO Security Operations','CTO Technology Center',
  'Physical Security','RFID Management','Door Access Control','CCTV Command Center','Network Operations (NOC)','Server Operations (CSOO)',
  'Infrastructure Monitoring','HR Management','Asset Management','Document Management','FiveM Operations','Executive Controls','Emergency Response',
  'Corporate Constitution','Audit Logs & Reports','System Administration','User Management','Role & Clearance','Automation Rules','AI Command Copilot',
  'Maintenance Scheduler','Digital Twin','Disaster Recovery','Vendor Contracts','Training Academy','Budget & Procurement'
];
const uid = p => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,7)}`;
const today = () => new Date().toLocaleString();
const clone = x => JSON.parse(JSON.stringify(x));

const seed = {
  meta: { app: 'DPN Executive Control System Quantum', version: '2.0', posture: 'GREEN', operator: 'Administrator' },
  users: [
    {id:uid('USR'), name:'Aaron Sherk', role:'Chief Executive Officer', clearance:'Purple', email:'ceo@dpntechnology.com', extension:'0118', rfid:'DPN-RFID-CEO-0118', status:'Active'},
    {id:uid('USR'), name:'Brian Brosius', role:'Chief Operations Officer', clearance:'Red', email:'coo@dpntechnology.com', extension:'0117', rfid:'DPN-RFID-COO-0117', status:'Active'},
    {id:uid('USR'), name:'CSOO Operator', role:'Chief Server Operations Officer', clearance:'Red', email:'csoo@dpntechnology.com', extension:'0120', rfid:'DPN-RFID-CSOO-0120', status:'Active'},
    {id:uid('USR'), name:'Visitor Account', role:'Guest', clearance:'Green', email:'visitor@dpntechnology.com', extension:'0000', rfid:'ESCORT-ONLY', status:'Restricted'}
  ],
  doors: ['Main Entrance','Server Room','HR Department','Finance Office','Warehouse','Back Entrance','CEO Suite','Network Closet'].map((name,i)=>({id:uid('DOOR'),name,state:i===1?'Locked':'Secured',controller:`RFID-CTRL-${String(i+1).padStart(2,'0')}`,status:'Online',clearance:i===1?'Purple':'Red'})),
  servers: [
    ['DPN-117','Application Server','Needs Components',0,0],['DPN-118','Database Server','Online',18,52],['DPN-119','FiveM/File Server','Preparing Config',22,41],['DPN-120','Backup Server','W.I.P.',16,45],['DPN-201','Virtualization Host','W.I.P.',28,49],['DPN-301','Storage Server','W.I.P.',19,37]
  ].map(s=>({id:uid('SRV'),name:s[0],role:s[1],status:s[2],cpu:s[3],ram:s[4],lastCheck:today()})),
  cameras: ['Lobby','Parking','Server Room','Warehouse','CEO Hall','Back Entrance'].map((x,i)=>({id:uid('CAM'),name:`CAM ${String(i+1).padStart(2,'0')} - ${x}`,feed:'LIVE',status:'Online',retention:'30 Days'})),
  incidents: [],
  alerts: [
    {id:uid('ALR'),title:'Unauthorized Access Attempt',source:'Main Entrance Door',severity:'High',time:today(),status:'Open'},
    {id:uid('ALR'),title:'Door Forced Open',source:'Server Room Door',severity:'High',time:today(),status:'Open'},
    {id:uid('ALR'),title:'Camera Offline',source:'Warehouse Cam 02',severity:'Medium',time:today(),status:'Review'}
  ],
  orders: [],
  tasks: [
    {id:uid('TSK'),title:'Review server patching',status:'In Progress',owner:'CSOO',due:'This Week'},
    {id:uid('TSK'),title:'Audit Red clearance users',status:'Pending',owner:'CSO',due:'This Week'},
    {id:uid('TSK'),title:'Renew business license',status:'Completed',owner:'CEO',due:'Annual'},
    {id:uid('TSK'),title:'Check FiveM launch tasks',status:'In Progress',owner:'CTO',due:'06/2026'}
  ],
  assets: [
    {id:uid('AST'),name:'RFID-CTRL-01',type:'Door Controller',status:'Operational',assigned:'Physical Security'},
    {id:uid('AST'),name:'NVR-01',type:'Camera Recorder',status:'Operational',assigned:'CCTV'},
    {id:uid('AST'),name:'UPS-401',type:'Critical Power',status:'Operational',assigned:'Server Room'}
  ],
  documents: [
    {id:uid('DOC'),title:'Corporate Constitution',owner:'CEO',classification:'Purple',status:'Active'},
    {id:uid('DOC'),title:'ERT Code Purple Plan',owner:'CSOO',classification:'Purple',status:'Active'},
    {id:uid('DOC'),title:'Emergency Credential Revocation',owner:'CSO',classification:'Red',status:'Active'}
  ],
  rules: [
    {id:uid('RUL'),trigger:'After 3 failed logins',action:'Lock account + notify CEO',status:'Enabled'},
    {id:uid('RUL'),trigger:'ERT Code Red',action:'Lock all exterior doors + create incident',status:'Enabled'},
    {id:uid('RUL'),trigger:'Server CPU > 85%',action:'Create CSOO ticket',status:'Enabled'}
  ],
  logs: []
};
let db = load();
function normalize(data){
  const merged = {...clone(seed), ...data};
  for(const k of ['users','doors','servers','cameras','incidents','alerts','orders','tasks','assets','documents','rules','logs']) if(!Array.isArray(merged[k])) merged[k]=[];
  merged.meta = {...seed.meta, ...(data?.meta||{})};
  return merged;
}
function load(){ try { return normalize(JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null') || seed); } catch { return clone(seed); } }
function save(){ localStorage.setItem(STORAGE_KEY, JSON.stringify(db)); updateBadges(); }
function log(text){ db.logs.unshift({id:uid('LOG'),time:today(),text}); db.logs = db.logs.slice(0,300); save(); }
function toast(text){ const d=document.createElement('div'); d.className='toast'; d.textContent=text; $('#toast').append(d); setTimeout(()=>d.remove(),3500); }
function hideDrawer(){ $('#drawer').classList.add('hidden'); }
function hideModal(){ $('#modal').classList.add('hidden'); }
window.hideDrawer=hideDrawer; window.hideModal=hideModal;

function init(){
  $('#nav').innerHTML = modules.map((m,i)=>`<button type="button" ${i===0?'class="active"':''} data-module="${esc(m)}">▣ ${esc(m)}</button>`).join('');
  $('#nav').addEventListener('click', e=>{ const b=e.target.closest('button[data-module]'); if(b) openModule(b.dataset.module); });
  $('#operator').textContent = db.meta.operator || 'Administrator';
  updateBadges(); renderCommand(); registerSW();
}
function updateBadges(){ $('#alertCount').textContent = db.alerts.filter(a=>a.status!=='Closed').length; $('#posture').textContent=db.meta.posture || 'GREEN'; }
function setActive(name){ $$('nav button').forEach(b=>b.classList.toggle('active', b.dataset.module===name)); }
function cls(v){ v=String(v||'').toLowerCase(); return v.includes('high')||v.includes('locked')||v.includes('needs')?'bad':v.includes('pending')||v.includes('w.i.p')||v.includes('review')||v.includes('config')?'warn':v.includes('purple')?'purple':v.includes('online')||v.includes('active')||v.includes('operational')||v.includes('completed')?'good':'blue'; }
function esc(x=''){ return String(x).replace(/[&<>'"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[m])); }
function kpi(t,n,s,c='good'){return `<div class="card kpi"><small>${esc(t)}</small><div class="num ${c}">${esc(n)}</div><span>${esc(s)}</span></div>`;}

function renderCommand(){
  setActive('Command Center');
  $('#view').innerHTML = `
  <div class="grid kpis">${kpi('USERS',db.users.length,'Managed','blue')}${kpi('DOORS',db.doors.length,'RFID Controlled','good')}${kpi('CAMERAS',db.cameras.length,'Feeds','good')}${kpi('SERVERS',db.servers.length,'Tracked','warn')}${kpi('OPEN TASKS',db.tasks.filter(t=>t.status!=='Completed').length,'Action Items','warn')}${kpi('ALERTS',db.alerts.filter(a=>a.status!=='Closed').length,'Active','bad')}</div>
  <br><div class="grid three"><div class="card"><h3>GLOBAL FACILITY MAP</h3>${map()}</div><div class="card"><h3>REAL-TIME FACILITY STATUS</h3>${statusRows()}</div><div class="card"><h3>EMERGENCY RESPONSE</h3>${codeButtons()}</div></div>
  <br><div class="grid three"><div class="card"><h3>CCTV LIVE OVERVIEW</h3><div class="grid two">${db.cameras.slice(0,4).map(camCard).join('')}</div></div><div class="card"><h3>RFID ACCESS STATUS</h3>${db.doors.slice(0,6).map(d=>row(`▥ ${d.name}`,`${d.state} • ${d.clearance}`,cls(d.state))).join('')}</div><div class="card"><h3>SERVER OPERATIONS</h3>${db.servers.map(serverRow).join('')}</div></div>
  <br><div class="grid four"><div class="card"><h3>OPERATIONS OVERVIEW</h3><div class="num good">89%</div><p>Local operations score based on tasks, alerts, server health, and incident load.</p></div><div class="card"><h3>TASK SUMMARY</h3>${db.tasks.slice(0,5).map(t=>row(`${t.title}<br><small>${t.owner} • ${t.due}</small>`,t.status,cls(t.status))).join('')}</div><div class="card"><h3>DOCUMENT CONTROL</h3>${db.documents.map(d=>row(`${d.title}<br><small>${d.owner}</small>`,d.classification,cls(d.classification))).join('')}</div><div class="card"><h3>SYSTEM HEALTH</h3><div class="num good">LOCAL</div>${['Security','Server','Network','Backup'].map(x=>row(`${x} System`,'Tracked','good')).join('')}</div></div>`;
}
function map(){return `<div class="map"><div class="world"></div><i class="pin" style="left:18%;top:42%" data-label="DPN HQ"></i><i class="pin warn" style="left:55%;top:34%" data-label="Data Center Warning"></i><i class="pin" style="left:84%;top:46%" data-label="Branch"></i></div>`;}
function row(a,b,c=''){return `<div class="row"><span>${a}</span><b class="${c}">${esc(b)}</b></div>`;}
function statusRows(){return ['Main Headquarters|Online|good','Data Center|Warning|warn','Warehouse|Online|good','Remote Site|Online|good'].map(x=>{let p=x.split('|');return row('● '+p[0],p[1],p[2]);}).join('');}
function codeButtons(){return ['PURPLE Critical Threat / Server Isolation','RED Facility Lockdown','YELLOW Restricted Operations','BLACK Active Shooter / Hostile Event'].map(x=>`<button class="code ${x.split(' ')[0].toLowerCase()}" onclick="activateCode('${x.split(' ')[0]}')"><b>CODE ${esc(x)}</b><span>ACTIVATE</span></button>`).join('');}
function camCard(c){return `<div class="cam"><span>${esc(c.name)}</span><b class="live">${esc(c.feed)}</b></div>`;}
function serverRow(s){return `<div class="row"><span>▤ <b>${esc(s.name)}</b><br><small>${esc(s.role)}</small></span><b class="${cls(s.status)}">● ${esc(s.status)}</b><small>CPU ${esc(s.cpu)}% RAM ${esc(s.ram)}%</small></div>`;}

function openModule(name){
  if(name==='Command Center') return renderCommand();
  setActive(name);
  $('#view').innerHTML = `<div class="card"><h2>${esc(name)}</h2><div class="toolbar"><button onclick="recordWizard('${esc(name)}')">Add Record</button><button onclick="exportModule('${esc(name)}')">Export CSV</button><button onclick="printReport()">Print Report</button><button onclick="simulate('${esc(name)}')">Run Simulation</button></div>${moduleBody(name)}</div>`;
}
function moduleBody(n){
  if(n.includes('Server')||n.includes('Infrastructure')||n.includes('NOC')) return table('servers',['name','role','status','cpu','ram','lastCheck']);
  if(n.includes('User')||n.includes('HR')) return table('users',['name','role','clearance','email','extension','rfid','status']);
  if(n.includes('Door')||n.includes('RFID')||n.includes('Physical Security')) return table('doors',['name','state','controller','status','clearance']);
  if(n.includes('CCTV')) return `<div class="grid two">${db.cameras.map(camCard).join('')}</div><br>${table('cameras',['name','feed','status','retention'])}`;
  if(n.includes('Incident')) return `<div class="toolbar"><button onclick="newIncident('Security')">Security Incident</button><button onclick="newIncident('Server')">Server Incident</button><button onclick="newIncident('FiveM')">FiveM Incident</button></div>${table('incidents',['id','type','status','severity','time'])}`;
  if(n.includes('Executive Orders')) return `<textarea id="orderText" rows="5" placeholder="Write executive order..."></textarea><br><br><button onclick="issueOrder()">Issue Executive Order</button><br><br>${table('orders',['orderNo','text','status','time'])}`;
  if(n.includes('Automation')) return `${table('rules',['trigger','action','status'])}<h3>Rule Builder</h3><div class="formgrid"><input id="trig" placeholder="Trigger"><input id="act" placeholder="Action"></div><button onclick="addRule()">Save Rule</button>`;
  if(n.includes('AI')) return aiPanel();
  if(n.includes('Audit')||n.includes('Reports')) return table('logs',['time','text']);
  if(n.includes('Emergency')||n.includes('ERT')) return codeButtons()+`<br><br>${table('incidents',['id','type','status','severity','time'])}`;
  if(n.includes('Role')) return roleMatrix();
  if(n.includes('Asset')) return table('assets',['name','type','status','assigned']);
  if(n.includes('Document')||n.includes('Constitution')) return table('documents',['title','owner','classification','status']);
  if(n.includes('Maintenance')) return kanban();
  if(n.includes('Digital Twin')||n.includes('Global')) return map();
  if(n.includes('Threat')) return table('alerts',['title','source','severity','status','time']);
  return `<div class="grid kpis">${kpi('Records',db.assets.length + db.documents.length,'Indexed','blue')}${kpi('Open Alerts',db.alerts.filter(a=>a.status!=='Closed').length,'Review','bad')}${kpi('Compliance','100%','Local','good')}${kpi('Posture',db.meta.posture,'Guarded','warn')}</div><br>${table('tasks',['title','status','owner','due'])}`;
}
function table(collection, fields){
  const rows = db[collection] || [];
  return `<div class="tableWrap"><table><thead><tr>${fields.map(f=>`<th>${esc(label(f))}</th>`).join('')}<th>Actions</th></tr></thead><tbody>${rows.map(r=>`<tr>${fields.map(f=>`<td>${formatCell(r[f])}</td>`).join('')}<td class="actions"><button onclick="editRecord('${collection}','${r.id}')">Edit</button><button onclick="deleteRecord('${collection}','${r.id}')">Delete</button></td></tr>`).join('') || `<tr><td colspan="${fields.length+1}">No records yet.</td></tr>`}</tbody></table></div>`;
}
function label(f){return f.replace(/([A-Z])/g,' $1').replace(/^./,x=>x.toUpperCase());}
function formatCell(v){ const c=cls(v); return ['good','bad','warn','blue','purple'].includes(c) ? `<span class="${c}">${esc(v)}</span>` : esc(v); }
function fieldsFor(c){ return {users:['name','role','clearance','email','extension','rfid','status'],doors:['name','state','controller','status','clearance'],servers:['name','role','status','cpu','ram'],cameras:['name','feed','status','retention'],incidents:['type','status','severity'],alerts:['title','source','severity','status'],orders:['orderNo','text','status'],tasks:['title','status','owner','due'],assets:['name','type','status','assigned'],documents:['title','owner','classification','status'],rules:['trigger','action','status'],logs:['text']}[c] || ['name','status']; }
function collectionForModule(n){ if(n.includes('User')||n.includes('HR'))return 'users'; if(n.includes('Door')||n.includes('RFID')||n.includes('Physical'))return 'doors'; if(n.includes('Server')||n.includes('NOC')||n.includes('Infrastructure'))return 'servers'; if(n.includes('CCTV'))return 'cameras'; if(n.includes('Incident'))return 'incidents'; if(n.includes('Executive Orders'))return 'orders'; if(n.includes('Automation'))return 'rules'; if(n.includes('Document')||n.includes('Constitution'))return 'documents'; if(n.includes('Asset'))return 'assets'; return 'tasks'; }
function recordWizard(moduleName){ editRecord(collectionForModule(moduleName), null, moduleName); }
function editRecord(collection,id,moduleName=''){
  const rec = id ? db[collection].find(x=>x.id===id) : {id:uid(collection.toUpperCase().slice(0,3)), status:'Active'};
  const fields = fieldsFor(collection);
  $('#drawerTitle').textContent = (id?'Edit ':'Add ') + label(collection);
  $('#drawerBody').innerHTML = `<div class="formgrid">${fields.map(f=>inputFor(f,rec[f]||'')).join('')}</div><br><button onclick="saveRecord('${collection}','${id||''}','${esc(moduleName)}')">Save Record</button>`;
  $('#drawer').classList.remove('hidden');
}
function inputFor(f,v){ const opts = {clearance:['Purple','Red','Yellow','Green'],status:['Active','Online','Operational','In Progress','Pending','Review','Closed','Restricted','W.I.P.'],severity:['Low','Medium','High','Critical'],state:['Secured','Locked','Unlocked','Alarm']}; if(opts[f]) return `<label>${label(f)}<select data-field="${f}">${opts[f].map(o=>`<option ${o===v?'selected':''}>${o}</option>`).join('')}</select></label>`; return `<label>${label(f)}<input data-field="${f}" value="${esc(v)}"></label>`; }
function saveRecord(collection,id,moduleName=''){
  let rec = id ? db[collection].find(x=>x.id===id) : {id:uid(collection.toUpperCase().slice(0,3))};
  $$('[data-field]').forEach(i=>rec[i.dataset.field]=i.value);
  if(collection==='orders' && !rec.orderNo) rec.orderNo = 'EO-2026-'+String(db.orders.length+1).padStart(6,'0');
  if(collection==='incidents' && !rec.time) rec.time = today();
  if(collection==='alerts' && !rec.time) rec.time = today();
  if(collection==='servers') rec.lastCheck = today();
  if(!id) db[collection].unshift(rec);
  log(`${id?'Updated':'Added'} ${collection} record`); save(); hideDrawer(); openModule(moduleName || guessModule(collection)); toast('Record saved');
}
function deleteRecord(collection,id){ if(!confirm('Delete this local record?')) return; db[collection]=db[collection].filter(x=>x.id!==id); log(`Deleted ${collection} record`); save(); openModule(guessModule(collection)); toast('Record deleted'); }
function guessModule(c){ return {users:'User Management',doors:'Door Access Control',servers:'Server Operations (CSOO)',cameras:'CCTV Command Center',incidents:'Incident Board',alerts:'Threat Intelligence',orders:'Executive Orders',tasks:'Maintenance Scheduler',assets:'Asset Management',documents:'Document Management',rules:'Automation Rules',logs:'Audit Logs & Reports'}[c] || 'Command Center'; }
function activateCode(c){ $('#modalBody').innerHTML = `<h2>Activate Code ${esc(c)}</h2><p>This creates an incident, raises posture, adds an alert, and writes the audit trail.</p><button onclick="confirmCode('${esc(c)}')">CONFIRM CODE ${esc(c)}</button>`; $('#modal').classList.remove('hidden'); }
function confirmCode(c){ db.meta.posture='CODE '+c; db.incidents.unshift({id:uid('INC'),type:'ERT Code '+c,status:'Active',severity:c==='BLACK'?'Critical':'High',time:today()}); db.alerts.unshift({id:uid('ALR'),title:'ERT Code '+c,source:'Executive Command',severity:'High',time:today(),status:'Open'}); if(c==='RED'||c==='BLACK') db.doors.forEach(d=>d.state='Locked'); log('ERT Code '+c+' activated'); save(); hideModal(); renderCommand(); toast('CODE '+c+' ACTIVATED'); }
function newIncident(t){ db.incidents.unshift({id:uid('INC'),type:t,status:'Open',severity:t==='Security'?'High':'Medium',time:today()}); log(`${t} incident created`); save(); openModule('Incident Board'); toast('Incident created'); }
function issueOrder(){ const text=$('#orderText').value.trim(); if(!text) return toast('Enter order text'); db.orders.unshift({id:uid('EO'),orderNo:'EO-2026-'+String(db.orders.length+1).padStart(6,'0'),text,status:'Issued',time:today()}); log('Executive order issued'); save(); openModule('Executive Orders'); toast('Executive order issued'); }
function addRule(){ db.rules.unshift({id:uid('RUL'),trigger:$('#trig').value||'New trigger',action:$('#act').value||'New action',status:'Enabled'}); log('Automation rule added'); save(); openModule('Automation Rules'); }
function simulate(n){ db.alerts.unshift({id:uid('ALR'),title:'Simulation: '+n,source:'Automation Engine',severity:Math.random()>.5?'Medium':'High',time:today(),status:'Review'}); db.servers.forEach(s=>{ if(s.status==='Online'){s.cpu=Math.floor(Math.random()*65+5); s.ram=Math.floor(Math.random()*60+20); s.lastCheck=today();} }); log('Simulation completed for '+n); save(); openModule(n); toast('Simulation complete'); }
function aiPanel(){ return `<div class="card"><h3>AI Command Copilot</h3><textarea id="aiQ" rows="4" placeholder="Ask: create lockdown plan, summarize alerts, audit server room access..."></textarea><button onclick="aiAsk()">Analyze</button><div id="aiA" class="card"></div></div>`; }
function aiAsk(){ const q=$('#aiQ').value.toLowerCase(); let ans='Recommendation: verify identity, preserve audit logs, notify CEO/COO, document incident, and use the least-disruptive control needed.'; if(q.includes('lockdown')) ans='Lockdown plan: activate Code Red, lock exterior and server-room doors, freeze credential changes, open incident bridge, notify Red/Purple clearance, and export audit log.'; if(q.includes('server')) ans='Server plan: check DPN-117 through DPN-301, verify CPU/RAM/storage, restart only the affected service, confirm backups, and create a CSOO report.'; if(q.includes('alert')) ans=`Current open alert count: ${db.alerts.filter(a=>a.status!=='Closed').length}. High risk: ${db.alerts.filter(a=>a.severity==='High'||a.severity==='Critical').map(a=>a.title).join(', ') || 'none'}.`; $('#aiA').innerHTML = '<h3>Copilot Response</h3><p>'+esc(ans)+'</p>'; log('AI Copilot analyzed request'); }
function roleMatrix(){ return `<table><tr><th>Role</th><th>Clearance</th><th>Access</th></tr>${[['CEO','Purple','Final company authority and executive command'],['COO','Red','Operations command'],['CSOO','Red','Servers and critical systems'],['Staff','Yellow','Department access'],['Visitor','Green','Escorted areas only']].map(r=>`<tr><td>${r[0]}</td><td><span class="${cls(r[1])}">${r[1]}</span></td><td>${r[2]}</td></tr>`).join('')}</table>`; }
function kanban(){ return `<div class="kanban">${['Pending','This Week','In Progress','Completed'].map(col=>`<div class="col"><h3>${col}</h3>${db.tasks.filter(t=>col==='This Week'?t.due==='This Week':t.status===col).map(t=>`<div class="ticket"><b>${esc(t.title)}</b><br><small>${esc(t.owner)} • ${esc(t.due)}</small></div>`).join('') || '<small>No tasks</small>'}</div>`).join('')}</div>`; }
function exportModule(n){ const c=collectionForModule(n), rows=db[c]||[]; const fields=fieldsFor(c); let csv=[fields.join(',')].concat(rows.map(r=>fields.map(f=>`"${String(r[f]??'').replaceAll('"','""')}"`).join(','))).join('\n'); download(`DPN_${n.replace(/[^a-z0-9]+/gi,'_')}.csv`,csv,'text/csv'); }
function backup(){ download('DPN_ECS_Quantum_Backup.json', JSON.stringify(db,null,2), 'application/json'); toast('Backup exported'); }
function importFile(file){ if(!file) return; const r=new FileReader(); r.onload=()=>{ try{ db=normalize(JSON.parse(r.result)); save(); log('Backup imported'); location.reload(); } catch{ toast('Invalid JSON backup'); } }; r.readAsText(file); }
function download(name,text,type){ const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([text],{type})); a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),500); }
function search(q){ q=String(q||'').toLowerCase().trim(); if(!q) return; const hits=[]; modules.forEach(m=>{ if(m.toLowerCase().includes(q)) hits.push({label:m,module:m}); }); for(const [collection,module] of Object.entries({users:'User Management',servers:'Server Operations (CSOO)',doors:'Door Access Control',alerts:'Threat Intelligence',documents:'Document Management',assets:'Asset Management',tasks:'Maintenance Scheduler'})){ (db[collection]||[]).forEach(r=>{ if(JSON.stringify(r).toLowerCase().includes(q)) hits.push({label:Object.values(r).slice(1,4).join(' • '),module}); }); }
  $('#drawerTitle').textContent='Search Results'; $('#drawerBody').innerHTML=hits.map(h=>`<div class="row"><span>${esc(h.label)}</span><button onclick="openModule('${esc(h.module)}');hideDrawer()">Open</button></div>`).join('') || 'No results found.'; $('#drawer').classList.remove('hidden'); }
function printReport(){ window.print(); }
function resetDemo(){ if(confirm('Reset all local DPN ECS data?')){ localStorage.removeItem(STORAGE_KEY); location.reload(); } }
function registerSW(){ if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(()=>{}); }

$('#enter').onclick = () => { if($('#pw').value==='admin'){ db.meta.operator=$('#op').value||'Administrator'; save(); $('#boot').classList.add('hidden'); $('#app').classList.remove('hidden'); init(); toast('Welcome to DPN ECS Quantum'); } else toast('Access denied. Use admin'); };
$('#menu').onclick = () => $('aside').classList.toggle('open');
$('#palette').onclick = () => { const q=prompt('Command or search'); if(q) search(q); };
$('#globalSearch').addEventListener('keydown', e=>{ if(e.key==='Enter') search(e.target.value); });
$('#alertsBtn').onclick = () => openModule('Threat Intelligence');
$('#backupBtn').onclick = backup;

Object.assign(window,{openModule,recordWizard,saveRecord,editRecord,deleteRecord,activateCode,confirmCode,newIncident,issueOrder,addRule,simulate,aiAsk,exportModule,backup,importFile,printReport,resetDemo});
setInterval(()=>{ const c=$('#clock'); if(c) c.textContent = new Date().toLocaleTimeString(); },1000);
