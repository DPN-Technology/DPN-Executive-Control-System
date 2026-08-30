let token = localStorage.getItem('dpn_token') || '';
let me = JSON.parse(localStorage.getItem('dpn_me') || 'null');
const $ = s => document.querySelector(s);
const api = async (path, opts={}) => {
  opts.headers = Object.assign({'Content-Type':'application/json'}, opts.headers || {}, token ? {Authorization:'Bearer '+token} : {});
  const res = await fetch('/api'+path, opts);
  if(!res.ok){let txt=await res.text(); throw new Error(txt||('HTTP '+res.status));}
  return res.json();
};
function toast(t){const d=document.createElement('div');d.className='toast';d.textContent=t;document.body.appendChild(d);setTimeout(()=>d.remove(),3500)}
function esc(x=''){return String(x).replace(/[&<>'"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[m]))}
async function login(){try{const r=await api('/login',{method:'POST',body:JSON.stringify({email:$('#email').value,password:$('#password').value})});token=r.token;me=r.user;localStorage.setItem('dpn_token',token);localStorage.setItem('dpn_me',JSON.stringify(me));boot();}catch(e){toast('Login failed');}}
function logout(){localStorage.clear();location.reload()}
function boot(){if(!token)return;$('#login').classList.add('hidden');$('#app').classList.remove('hidden');$('#me').innerHTML=`${esc(me?.name||'CEO')} • ${esc(me?.role||'Chief Executive Officer')}`;show('dashboard')}
async function refreshAll(){await show(current||'dashboard')}
let current='dashboard';
function kpi(t,n,c='good'){return `<div class="card kpi"><small>${t}</small><br><b class="${c}">${n}</b></div>`}
async function show(name){current=name;$('#title').textContent = name.replace('_',' ').toUpperCase(); try{
 if(name==='dashboard') return dashboard();
 if(name==='servers') return servers();
 if(name==='doors') return doors();
 if(name==='email') return emailPanel();
 if(name==='inventory') return tablePanel('inventory',['asset_tag','name','category','serial','assigned_to','location','status','notes']);
 if(name==='users') return tablePanel('users',['name','role','clearance','email','extension','rfid','status','is_ceo']);
 if(name==='alerts') return tablePanel('alerts',['source','severity','title','message','status','created']);
 if(name==='audit_logs') return tablePanel('audit_logs',['actor','action','details','created'], false);
 }catch(e){$('#view').innerHTML='<div class="card bad">'+esc(e.message)+'</div>'}}
async function dashboard(){let [servers,doors,users,inventory,alerts,local]=await Promise.all([api('/servers'),api('/doors'),api('/users'),api('/inventory'),api('/alerts'),api('/monitor/local')]);$('#view').innerHTML=`<div class="grid">${kpi('Servers',servers.length,'warn')}${kpi('RFID Doors',doors.length)}${kpi('Users',users.length,'purple')}${kpi('Inventory Assets',inventory.length)}${kpi('Open Alerts',alerts.filter(a=>a.status!=='Closed').length,'bad')}</div><br><div class="grid"><div class="card"><h3>Local System</h3><pre>${esc(JSON.stringify(local,null,2))}</pre></div><div class="card"><h3>CEO Master Controls</h3><button class="danger" onclick="ceoLockdown()">Activate ERT Code Red Lockdown</button><button onclick="monitorCheck()">Run Server/System Check</button></div></div>`}
function renderTable(rows, cols, del=true){return `<div class="tableWrap"><table><thead><tr>${cols.map(c=>`<th>${esc(c)}</th>`).join('')}${del?'<th>Action</th>':''}</tr></thead><tbody>${rows.map(r=>`<tr>${cols.map(c=>`<td>${badge(r[c])}</td>`).join('')}${del?`<td><button onclick="del('${current}',${r.id})">Delete</button></td>`:''}</tr>`).join('')}</tbody></table></div>`}
function badge(v){let s=esc(v??'');let c=/offline|high|critical|revoked|locked/i.test(s)?'bad':/w\.i\.p|pending|config|warning/i.test(s)?'warn':/online|active|operational|closed|unlocked|secured/i.test(s)?'good':/purple/i.test(s)?'purple':'';return c?`<span class="pill ${c}">${s}</span>`:s}
async function tablePanel(table, cols, canAdd=true){let rows=await api('/'+table);let add='';if(canAdd&&table==='inventory') add=`<h3>Add Inventory</h3><div class="form">${['asset_tag','name','category','serial','assigned_to','location','status','notes'].map(f=>`<input id="${f}" placeholder="${f}">`).join('')}</div><button onclick="addInventory()">Add Asset</button>`; if(canAdd&&table==='users') add=`<h3>Add User</h3><div class="form">${['name','role','clearance','email','extension','rfid','password'].map(f=>`<input id="${f}" placeholder="${f}">`).join('')}</div><button onclick="addUser()">Add User</button>`; $('#view').innerHTML=add+renderTable(rows,cols,canAdd);}
async function servers(){let rows=await api('/servers');$('#view').innerHTML=`<div class="toolbar"><button onclick="monitorCheck()">Run Live TCP Check</button></div><h3>Add Server/System</h3><div class="form"><input id="name" placeholder="DPN-###"><input id="host" placeholder="IP/Host"><input id="port" placeholder="Port" value="80"><input id="role" placeholder="Role"><input id="status" placeholder="Status"></div><button onclick="addServer()">Add Server</button>`+renderTable(rows,['name','host','port','role','status','latency_ms','last_check']);}
async function doors(){let rows=await api('/doors');const cmds=rows.map(r=>`<div class="card"><b>${esc(r.name)}</b><p>ID ${r.id} • Required: ${esc(r.clearance_required)} • State: ${badge(r.state)}</p><button onclick="doorCommand(${r.id},'lock')">Lock</button><button onclick="doorCommand(${r.id},'unlock')">Unlock</button><button onclick="doorCommand(${r.id},'secure')">Secure</button></div>`).join('');$('#view').innerHTML=`<div class="grid">${cmds}</div><h3>Add RFID Door</h3><div class="form"><input id="name" placeholder="Door Name"><input id="controller_url" placeholder="Controller URL optional"><input id="clearance_required" placeholder="Clearance Required"><input id="state" placeholder="State"><input id="status" placeholder="Status"></div><button onclick="addDoor()">Add Door</button><h3>RFID Test Scan</h3><div class="form"><input id="card_uid" placeholder="Card UID, example DPN-RFID-CEO-0118"><input id="door_id" placeholder="Door ID, example 2"></div><button onclick="rfidScan()">Run RFID Scan</button>`+renderTable(rows,['id','name','clearance_required','state','status','last_event']);}
function emailPanel(){$('#view').innerHTML=`<div class="card"><h3>Send Company Email</h3><input id="recipient" placeholder="Recipient"><input id="subject" placeholder="Subject"><textarea id="body" rows="8" placeholder="Message"></textarea><button onclick="sendMail()">Send / Log Email</button><p>SMTP is enabled by setting DPN_SMTP_HOST, DPN_SMTP_USER, and DPN_SMTP_PASS on the server.</p></div><br><div id="sent"></div>`; loadSent()}
async function loadSent(){let rows=await api('/emails');$('#sent').innerHTML=renderTable(rows,['sender','recipient','subject','status','created'],false)}
async function post(path,obj){await api(path,{method:'POST',body:JSON.stringify(obj)});toast('Saved');show(current)}
async function addServer(){post('/servers',{name:$('#name').value,host:$('#host').value,port:Number($('#port').value||80),role:$('#role').value,status:$('#status').value})}
async function addDoor(){post('/doors',{name:$('#name').value,controller_url:$('#controller_url').value,clearance_required:$('#clearance_required').value,state:$('#state').value,status:$('#status').value})}
async function addInventory(){let obj={};['asset_tag','name','category','serial','assigned_to','location','status','notes'].forEach(f=>obj[f]=$('#'+f).value);post('/inventory',obj)}
async function addUser(){let obj={};['name','role','clearance','email','extension','rfid','password'].forEach(f=>obj[f]=$('#'+f).value);post('/users',obj)}
async function del(table,id){if(!confirm('Delete this record?'))return; await api('/'+table+'/'+id,{method:'DELETE'});toast('Deleted');show(current)}
async function monitorCheck(){let r=await api('/monitor/check',{method:'POST'});toast('Checked '+r.length+' systems');show(current)}
async function ceoLockdown(){if(!confirm('Activate CEO ERT Code Red Lockdown?'))return;let r=await api('/ceo/lockdown',{method:'POST'});toast(r.message);show('dashboard')}
async function rfidScan(){await api('/rfid/scan',{method:'POST',body:JSON.stringify({card_uid:$('#card_uid').value,door_id:Number($('#door_id').value)})});toast('RFID scan processed');show('doors')}
async function doorCommand(id,command){await api('/doors/'+id+'/command',{method:'POST',body:JSON.stringify({command})});toast('Door '+command+' command sent');show('doors')}

async function sendMail(){await api('/email/send',{method:'POST',body:JSON.stringify({recipient:$('#recipient').value,subject:$('#subject').value,body:$('#body').value})});toast('Email sent/logged');emailPanel()}
boot();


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
