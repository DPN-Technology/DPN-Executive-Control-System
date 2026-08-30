/* DPN ECS v18.19 RFID + Audit/Integration Performance Fix - loaded after control.js so it overrides the actual served UI. */
(function(){
  'use strict';
  window.DPN_V18_19_ACTIVE = true;
  const qs = (s)=>document.querySelector(s);
  const html = (v)=> (typeof esc==='function'?esc(v):String(v??'').replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m])));
  const pill = (v)=> (typeof badge==='function'?badge(v):`<span class="pill">${html(v)}</span>`);
  const clear = (v)=> (typeof clearanceBadge==='function'?clearanceBadge(v):`<span class="pill purple">${html(v)}</span>`);
  const say = (m)=> (typeof toast==='function'?toast(m):alert(m));
  const api2 = async (path, opts={})=>{
    opts.headers = Object.assign({'Content-Type':'application/json','Cache-Control':'no-cache'}, opts.headers||{});
    return api(path, opts);
  };
  const fileB64 = async (f)=> new Promise((resolve,reject)=>{ const r=new FileReader(); r.onload=()=>resolve(String(r.result).split(',')[1]||''); r.onerror=reject; r.readAsDataURL(f); });
  const setView = (content)=>{ const v=qs('#view'); if(v) v.innerHTML=content; };
  const time = (v)=> v ? String(v).replace('T',' ').slice(0,19) : '';
  let dashTimer = null;
  let dashboardBusy = false;
  let lastDashboardHtml = '';

  async function cctvRefresh1818(){
    const section = String(window.current || current || 'dashboard');
    if(section === 'cctv' && typeof show === 'function') return show('cctv');
    if(section === 'alerts' && typeof show === 'function') return show('alerts');
    return commandCenter1818(true);
  }
  async function cctvCommand1818(id, command){
    await api2(`/cctv/${id}/command`, {method:'POST', body:JSON.stringify({command})});
    say('CCTV command sent: '+command);
    await cctvRefresh1818();
  }
  async function allCctv1818(command){
    const cams = await api2('/cctv_cameras').catch(()=>[]);
    for(const c of cams){ await api2(`/cctv/${c.id}/command`, {method:'POST', body:JSON.stringify({command})}).catch(()=>{}); }
    say('CCTV command sent to all cameras');
    await cctvRefresh1818();
  }
  window.cctvCommand1818 = cctvCommand1818;
  window.allCctv1818 = allCctv1818;
  window.cctvCommand = cctvCommand1818;
  window.allCctv = allCctv1818;
  try{ cctvCommand = cctvCommand1818; allCctv = allCctv1818; }catch(e){}

  function camCard1818(c){
    const stream = c.stream_url || '';
    const visual = stream ? `<iframe class="ccCamFrame1818" src="${html(stream)}" loading="lazy"></iframe>` : `<div class="ccCamPlaceholder1818"><b>LIVE CCTV</b><small>${html(c.location||'No stream URL set')}</small></div>`;
    return `<div class="ccCamTile1818">${visual}<div class="ccCamMeta"><b>${html(c.name||'Camera')}</b>${pill(c.status||'Unknown')}</div><p><b>Recording:</b> ${html(c.recording||'Disabled')}<br><b>Motion:</b> ${html(c.motion_status||'Clear')}<br><b>Last:</b> ${html(c.last_event||'No recent event')}</p><div class="inlineActions"><button onclick="cctvCommand1818(${Number(c.id)},'snapshot')">Snapshot</button><button onclick="cctvCommand1818(${Number(c.id)},'record_on')">Record On</button><button onclick="cctvCommand1818(${Number(c.id)},'record_off')">Record Off</button><button class="danger" onclick="cctvCommand1818(${Number(c.id)},'disable')">Disable</button></div></div>`;
  }

  async function doorCommand1819(id, command){
    await api2(`/doors/${id}/command`, {method:'POST', body:JSON.stringify({command})});
    say('RFID door command sent: '+command);
    await commandCenter1818(true);
  }
  window.doorCommand1819 = doorCommand1819;
  function doorCard1819(d){
    return `<div class="rfidDoorTile1819"><div class="ccCamMeta"><b>${html(d.name||('Door #'+d.id))}</b>${pill(d.state||d.status||'Unknown')}</div><p><b>Status:</b> ${html(d.status||'Unknown')}<br><b>Clearance:</b> ${html(d.clearance_required||'Green')}<br><b>Last:</b> ${html(d.last_event||'No recent event')}</p><div class="inlineActions"><button onclick="doorCommand1819(${Number(d.id)},'unlock')">Unlock</button><button onclick="doorCommand1819(${Number(d.id)},'lock')">Lock</button><button onclick="doorCommand1819(${Number(d.id)},'secure')">Secure</button></div></div>`;
  }
  function rfidCard1819(c){
    return `<tr><td>${html(c.card_uid||'')}</td><td>${html(c.assigned_user_id||'')}</td><td>${clear(c.clearance||'Green')}</td><td>${pill(c.status||'Unknown')}</td><td>${html(time(c.issued))}</td></tr>`;
  }
  function doorEvent1819(e){
    return `<tr><td>${html(e.door_id||'')}</td><td>${html(e.card_uid||'')}</td><td>${pill(e.decision||'')}</td><td>${html(e.reason||'')}</td><td>${html(time(e.created))}</td></tr>`;
  }

  function serverCard1818(s){
    const cpu=Number(s.cpu||0), ram=Number(s.ram||0), disk=Number(s.disk||0), ping=Number(s.latency_ms||s.ping_ms||0);
    return `<div class="serverCard1818"><div class="ccCamMeta"><b>${html(s.name||'Server')}</b>${pill(s.status||'Unknown')}</div><small>${html(s.host||'')} • Agent: ${html(s.agent_id||s.name||'')}</small><div class="metricGrid1818"><div><b>${cpu.toFixed(0)}%</b><span>CPU</span></div><div><b>${ram.toFixed(0)}%</b><span>RAM</span></div><div><b>${disk.toFixed(0)}%</b><span>Disk</span></div><div><b>${ping.toFixed(0)}ms</b><span>Ping</span></div></div><p><b>Power:</b> ${html(s.power_state||'Running')}<br><b>Last Check:</b> ${html(time(s.last_check))}</p><div class="inlineActions"><button onclick="serverPower(${Number(s.id)},'restart')">Restart</button><button class="danger" onclick="serverPower(${Number(s.id)},'shutdown')">Shutdown</button><button onclick="serverPower(${Number(s.id)},'isolate_wan')">Isolate WAN</button><button onclick="serverPower(${Number(s.id)},'restore_wan')">Restore WAN</button></div></div>`;
  }

  function pendingRow1818(c){
    return `<tr><td>#${html(c.id)}</td><td>${html(c.server_name||c.server_id||'')}</td><td>${html(c.agent_id||'')}</td><td>${pill(c.command||'')}</td><td>${pill(c.status||'Pending')}</td><td>${html(c.issued_by||'')}</td><td>${html(time(c.created))}</td><td><button class="danger" onclick="cancelAgentCommand1818(${Number(c.id)})">Cancel</button></td></tr>`;
  }
  window.cancelAgentCommand1818 = async function(id){
    if(!confirm('Cancel queued agent command #'+id+'?')) return;
    const r = await api2(`/agent_commands/${id}/cancel`, {method:'POST', body:JSON.stringify({reason:'Cancelled from Command Center'})});
    say(r.message || 'Queued command cancelled');
    await commandCenter1818(true);
  };

  async function commandCenter1818(force=false){
    if(dashboardBusy) return; dashboardBusy = true;
    try{
      current='dashboard';
      const view=qs('#view');
      if(view && !lastDashboardHtml) view.innerHTML='<div class="card"><h2>Loading real-time Command Center...</h2></div>';
      const stamp = force ? `?live=1&t=${Date.now()}` : `?live=1&t=${Math.floor(Date.now()/3000)}`;
      const [sum, pending, camsFresh] = await Promise.all([
        api2('/realtime/dashboard'+stamp).catch(()=>({kpis:{},servers:[],agents:[],alerts:[],cctv_cameras:[],doors:[],rfid_cards:[],door_events:[]})),
        api2('/agent_commands/pending?live=1&t='+Date.now()).catch(()=>[]),
        // v18.34: use the exact CCTV table source used by the CCTV Security section.
        api2('/cctv_cameras?live=1&t='+Date.now()).catch(()=>null)
      ]);
      const k=sum.kpis||{}; const servers=(typeof dedupeServersV1823==='function'?dedupeServersV1823(sum.servers||[]):(sum.servers||[])); const cams=Array.isArray(camsFresh)?camsFresh:(sum.cctv_cameras||[]); const rfidCards=sum.rfid_cards||[]; const doorEvents=sum.door_events||[]; const rawAlerts=(sum.alerts||[]).filter(a=>String(a.status||'').toLowerCase()!=='closed'); const alerts=(typeof dedupeCommandAlertsV1823==='function'?dedupeCommandAlertsV1823(rawAlerts):rawAlerts); const agents=sum.agents||[]; const doors=sum.doors||[];
      const content = `<div class="v1818Stamp">v18.23 deduped Command Center loaded • Real-time dashboard active</div>
      <div class="executiveStatusBar card"><div><b>Command Center:</b> Real-Time</div><div><b>Servers:</b> ${k.servers_online||0}/${k.servers||servers.length}</div><div><b>Agents:</b> ${k.agents_online||0}/${k.agents||agents.length}</div><div><b>CCTV:</b> ${cams.length}</div><div><b>Alerts:</b> ${alerts.length}</div><div><button onclick="commandCenter1818(true)">Refresh Live Data</button></div></div>
      <div class="grid">${typeof kpi==='function'?kpi('Servers',`${k.servers_online||0}/${k.servers||servers.length}`,'warn')+kpi('Agents',`${k.agents_online||0}/${k.agents||agents.length}`,'good')+kpi('CCTV Cameras',cams.length,'purple')+kpi('RFID Cards',k.rfid_cards||rfidCards.length,'good')+kpi('Doors',doors.length)+kpi('Queued Commands',pending.length,'warn')+kpi('Open Alerts',alerts.length,'bad'):''}</div>
      <div class="commandCenterGrid1818">
        <div class="card commandWide"><div class="sectionTitle"><h3>Real-Time Server Dashboard</h3><button onclick="monitorCheck&&monitorCheck()">Run System Check</button></div><div class="ccServerGrid">${servers.map(serverCard1818).join('') || '<p>No servers configured.</p>'}</div></div>
        <div class="card commandWide"><div class="sectionTitle"><h3>CCTV System Control</h3><div><button onclick="show('cctv')">Open Full CCTV</button><button onclick="allCctv1818('record_on')">Record All</button><button class="danger" onclick="allCctv1818('record_off')">Stop All</button></div></div><div class="ccCctvGrid1818">${cams.map(camCard1818).join('') || '<p>No CCTV cameras configured. Default cameras are created on startup; refresh if this is first run.</p>'}</div></div>
        <div class="card commandWide"><div class="sectionTitle"><h3>RFID Door Control</h3><div><button onclick="show('doors')">Door Access</button><button onclick="show('rfid_cards')">RFID Cards</button></div></div><div class="rfidCommandGrid1819"><div><h4>Door Controls</h4><div class="ccServerGrid">${doors.map(doorCard1819).join('') || '<p>No RFID doors configured.</p>'}</div></div><div><h4>Issued Cards</h4><div class="tableWrap smallTable1819"><table><thead><tr><th>Card UID</th><th>User ID</th><th>Clearance</th><th>Status</th><th>Issued</th></tr></thead><tbody>${rfidCards.slice(0,12).map(rfidCard1819).join('') || '<tr><td colspan="5">No RFID cards issued.</td></tr>'}</tbody></table></div><h4>Recent Door Events</h4><div class="tableWrap smallTable1819"><table><thead><tr><th>Door</th><th>Card</th><th>Decision</th><th>Reason</th><th>Time</th></tr></thead><tbody>${doorEvents.slice(0,10).map(doorEvent1819).join('') || '<tr><td colspan="5">No recent RFID events.</td></tr>'}</tbody></table></div></div></div></div>
        <div class="card commandWide"><div class="sectionTitle"><h3>Queued Agent Commands</h3><button onclick="commandCenter1818(true)">Refresh Commands</button></div><div class="tableWrap"><table><thead><tr><th>ID</th><th>Server</th><th>Agent</th><th>Command</th><th>Status</th><th>Issued By</th><th>Queued</th><th>Cancel</th></tr></thead><tbody>${pending.map(pendingRow1818).join('') || '<tr><td colspan="8">No queued agent commands.</td></tr>'}</tbody></table></div></div>
        <div class="card"><h3>Active Alerts</h3>${activeAlertsTableV1823(alerts,8)}</div>
      </div>`;
      if(view && content !== lastDashboardHtml){ view.innerHTML=content; lastDashboardHtml=content; }
      // v18.33: disabled hidden auto-refresh timer. Manual refresh is handled by the final router.
      if(dashTimer) { clearInterval(dashTimer); dashTimer=null; }
    } finally { dashboardBusy=false; }
  }
  window.commandCenter1818 = commandCenter1818;
  window.commandCenterDashboard = commandCenter1818;
  window.commandCenterDashboardV1817 = commandCenter1818;

  async function emailPanel1818(tab='inbox', id=null){
    current='email';
    if(tab==='compose'){
      setView(`<div class="v1818Stamp">v18.19 modern email UI loaded</div><div class="emailModern1818"><div>${mailSide1818(tab,[])}</div><div class="mailCompose1818">${compose1818({})}</div></div>`); return;
    }
    const rows = await api2(tab==='sent'?'/emails/sent':'/emails/inbox').catch(()=>[]);
    const selected = id ? rows.find(r=>Number(r.id)===Number(id)) : rows[0];
    setView(`<div class="v1818Stamp">v18.19 modern email UI loaded</div><div class="emailModern1818">${mailSide1818(tab,rows)}<div class="mailList1818">${mailList1818(rows, selected&&selected.id, tab)}</div><div class="mailReader1818" id="mailReader1818">${selected?'<div class="mailEmpty1818">Loading message...</div>':'<div class="mailEmpty1818"><h3>Select an email</h3><p>Your messages will preview here.</p></div>'}</div></div>`);
    if(selected) qs('#mailReader1818').innerHTML = await reader1818(selected.id);
  }
  function mailSide1818(tab,rows){ const unread=rows.filter(r=>!Number(r.is_read||0)).length; return `<div class="emailNav1818"><h3>DPN Mail</h3><button class="composeBig1818" onclick="emailPanel1818('compose')">＋ Compose</button><button class="${tab==='inbox'?'active':''}" onclick="emailPanel1818('inbox')">📥 Inbox <b>${tab==='inbox'?rows.length:''}</b></button><button class="${tab==='sent'?'active':''}" onclick="emailPanel1818('sent')">📤 Sent <b>${tab==='sent'?rows.length:''}</b></button><button onclick="clearSectionAlertsV1411?clearSectionAlertsV1411('email'):null">✓ Mark Read</button><div class="mailStats1818"><div><b>${rows.length}</b><span>Total</span></div><div><b>${unread}</b><span>Unread</span></div></div><small>Modern internal company email with inbox, sent mail, search, preview, reply, forward, priority, clearance, and attachments.</small></div>`; }
  function mailList1818(rows, selected, tab){ return `<div class="mailToolbar1818"><h3>${tab==='sent'?'Sent Mail':'Inbox'}</h3><input placeholder="Search mail..." oninput="filterMail1818(this.value)"></div><div id="mailRows1818">${rows.map(m=>mailRow1818(m, selected, tab)).join('') || '<p class="mailEmpty1818">No messages.</p>'}</div>`; }
  function mailRow1818(m, selected, tab){ const who=tab==='sent'?(m.recipient||'Unknown'):(m.sender||'Unknown'); const search=html([m.sender,m.recipient,m.subject,m.body,m.priority].join(' ').toLowerCase()); return `<button class="mailRow1818 ${Number(m.id)===Number(selected)?'active':''} ${Number(m.is_read||0)?'read':'unread'}" data-search="${search}" onclick="openMail1818(${Number(m.id)})"><b>${html(m.subject||'(No subject)')}</b><span>${html(who)}</span><small>${html(String(m.body||'').slice(0,120))}</small><em>${html(m.priority||'Normal')} • ${html(time(m.created))}</em></button>`; }
  window.filterMail1818 = (q)=>{ q=String(q||'').toLowerCase(); document.querySelectorAll('#mailRows1818 .mailRow1818').forEach(e=>e.style.display=(e.dataset.search||'').includes(q)?'block':'none'); };
  window.openMail1818 = async (id)=>{ const r=qs('#mailReader1818'); if(r){ r.innerHTML='<div class="mailEmpty1818">Loading...</div>'; r.innerHTML=await reader1818(id); } };
  async function reader1818(id){ const m=await api2('/emails/'+id); const at=(m.attachments||[]).map(a=>`<button class="attachmentChip" onclick="downloadEmailAttachmentV147&&downloadEmailAttachmentV147(${Number(a.id)})">📎 ${html(a.filename)}</button>`).join('')||'<small>No attachments.</small>'; return `<div class="readerHead1818"><h2>${html(m.subject||'(No subject)')}</h2><p><b>From:</b> ${html(m.sender||'')}<br><b>To:</b> ${html(m.recipient||'')}<br><b>Date:</b> ${html(time(m.created))}<br><b>Priority:</b> ${html(m.priority||'Normal')} • ${clear(m.clearance_required||'Yellow')}</p></div><div class="readerActions1818"><button onclick="replyMail1818(${Number(m.id)})">↩ Reply</button><button onclick="forwardMail1818(${Number(m.id)})">↪ Forward</button><button onclick="emailPanel1818('inbox')">Refresh</button></div><div class="readerBody1818">${html(m.body||'')}</div><div class="attachmentBlock"><h4>Attachments</h4>${at}</div>`; }
  function compose1818(prefill={}){ return `<div class="card composeModern1818"><div class="sectionTitle"><h3>${html(prefill.mode||'Compose Email')}</h3><button onclick="emailPanel1818('inbox')">Close</button></div><div class="form"><input id="mail_to1818" placeholder="To" value="${html(prefill.to||'')}"><input id="mail_subject1818" placeholder="Subject" value="${html(prefill.subject||'')}"><select id="mail_priority1818"><option>Normal</option><option>High</option><option>Critical</option></select>${typeof clearanceSelect==='function'?clearanceSelect('mail_clearance1818',prefill.clearance||'Yellow'):'<input id="mail_clearance1818" value="Yellow">'}</div><textarea id="mail_body1818" rows="14" placeholder="Write your message...">${html(prefill.body||'')}</textarea><div class="fileInputModern"><b>Attachments</b><input id="mail_files1818" type="file" multiple></div><div class="emailActions"><button class="primary" onclick="sendMail1818(${Number(prefill.reply_to_id||0)},${Number(prefill.forwarded_from_id||0)},'${html(prefill.thread_id||'')}')">Send Email</button><button onclick="emailPanel1818('inbox')">Cancel</button></div></div>`; }
  window.sendMail1818 = async (replyTo=0, forwardedFrom=0, thread='')=>{ const files=[...(qs('#mail_files1818')?.files||[])]; const attachments=[]; for(const f of files){attachments.push({filename:f.name,mime_type:f.type||'application/octet-stream',size_bytes:f.size,data_base64:await fileB64(f)});} await api2('/email/send',{method:'POST',body:JSON.stringify({recipient:qs('#mail_to1818').value,subject:qs('#mail_subject1818').value,body:qs('#mail_body1818').value,priority:qs('#mail_priority1818').value,clearance_required:qs('#mail_clearance1818').value,attachments,reply_to_id:replyTo,forwarded_from_id:forwardedFrom,thread_id:thread})}); say('Email sent/logged'); emailPanel1818('sent'); };
  window.replyMail1818 = async (id)=>{ const m=await api2('/emails/'+id); setView(`<div class="v1818Stamp">v18.19 modern email UI loaded</div><div class="emailModern1818"><div>${mailSide1818('compose',[])}</div><div class="mailCompose1818">${compose1818({mode:'Reply',to:m.sender,subject:String(m.subject||'').startsWith('RE:')?m.subject:'RE: '+(m.subject||''),body:'\n\n--- Original Message ---\n'+(m.body||''),reply_to_id:m.id,thread_id:m.thread_id||''})}</div></div>`); };
  window.forwardMail1818 = async (id)=>{ const m=await api2('/emails/'+id); setView(`<div class="v1818Stamp">v18.19 modern email UI loaded</div><div class="emailModern1818"><div>${mailSide1818('compose',[])}</div><div class="mailCompose1818">${compose1818({mode:'Forward',subject:String(m.subject||'').startsWith('FW:')?m.subject:'FW: '+(m.subject||''),body:'\n\n--- Forwarded Message ---\nFrom: '+(m.sender||'')+'\nTo: '+(m.recipient||'')+'\n\n'+(m.body||''),forwarded_from_id:m.id,thread_id:m.thread_id||''})}</div></div>`); };
  window.emailPanel1818 = emailPanel1818;
  window.emailPanelV11 = emailPanel1818; window.emailPanelV147 = emailPanel1818; window.emailPanelModernV1817 = emailPanel1818;

  async function auditPanel1819(){
    current='audit_logs';
    const priorQ=qs('#auditQuick1819')?.value||'';
    const priorStatus=qs('#auditStatus1819')?.value||'active';
    setView('<div class="card"><h2>Loading audit console...</h2></div>');
    const data=await api2('/audit_logs/fast?limit=150&status='+encodeURIComponent(priorStatus)+'&q='+encodeURIComponent(priorQ)).catch(()=>({rows:[],stats:{}}));
    const rows=data.rows||[]; const st=data.stats||{};
    setView(`<div class="v1818Stamp">v18.19 audit console loaded • optimized audit view</div>
      <div class="auditTop1819 grid">${typeof kpi==='function'?kpi('Open Audit Items',st.OPEN||0,'bad')+kpi('Acknowledged',st.ACKNOWLEDGED||0,'warn')+kpi('Archived',st.ARCHIVED||0,'good')+kpi('Loaded Rows',rows.length,'purple'):''}</div>
      <div class="card"><div class="sectionTitle"><h3>Audit Log Management</h3><button onclick="auditPanel1819()">Refresh</button></div><div class="form"><input id="auditQuick1819" placeholder="Search actor, email, action, entity..." value="${html(priorQ)}"><select id="auditStatus1819"><option value="active" ${priorStatus==='active'?'selected':''}>Active / Reviewed</option><option value="OPEN" ${priorStatus==='OPEN'?'selected':''}>Open Only</option><option value="ACKNOWLEDGED" ${priorStatus==='ACKNOWLEDGED'?'selected':''}>Acknowledged</option><option value="ARCHIVED" ${priorStatus==='ARCHIVED'?'selected':''}>Archived</option><option value="ALL" ${priorStatus==='ALL'?'selected':''}>All Except Deleted</option></select></div><div class="toolbar"><button onclick="auditPanel1819()">Apply Filters</button><button onclick="auditClearSelected()">Clear Selected</button><button onclick="auditArchiveSelected()">Archive Selected</button><button onclick="auditClearAll()">Clear All Open</button><button onclick="auditArchiveAll()">Archive Active</button></div><p class="muted">Fast audit mode loads summary fields first. This keeps the audit section responsive while preserving full logs in the database.</p></div>
      <div class="tableWrap auditTable1819"><table><thead><tr><th><input type="checkbox" onchange="document.querySelectorAll('.auditPick').forEach(c=>c.checked=this.checked)"></th><th>ID</th><th>Status</th><th>Actor</th><th>Email</th><th>Role</th><th>Clearance</th><th>Event</th><th>Entity</th><th>Action</th><th>Reviewed</th><th>Created</th></tr></thead><tbody>${rows.map(r=>`<tr><td><input class="auditPick" type="checkbox" value="${Number(r.id)}"></td><td>#${Number(r.id)}</td><td>${pill(r.audit_status||'OPEN')}</td><td>${html(r.actor_name||'')}</td><td>${html(r.actor_email||'')}</td><td>${html(r.actor_role||'')}</td><td>${clear(r.actor_clearance||'')}</td><td>${html(r.event_type||'')}</td><td>${html((r.entity_type||'')+' '+(r.entity_id||''))}</td><td>${html(r.action||'')}</td><td>${html(r.reviewed_by||'')}</td><td>${html(time(r.created))}</td></tr>`).join('') || '<tr><td colspan="12">No audit records match this filter.</td></tr>'}</tbody></table></div>`);
  }
  window.auditPanel1819 = auditPanel1819;

  async function integrationsPanel1819(){
    current='integrations';
    setView('<div class="card"><h2>Loading integrations...</h2></div>');
    const d=await api2('/integrations/fast').catch(()=>({integrations:[],rules:[],events:[],commands:[],counts:{}})); const c=d.counts||{};
    setView(`<div class="v1818Stamp">v18.19 optimized integrations/hooks loaded</div>
      <div class="grid">${typeof kpi==='function'?kpi('Integrations',c.integrations||0,'purple')+kpi('Webhook Rules',c.rules||0,'good')+kpi('Webhook Events',c.events||0,'warn')+kpi('Pending Commands',c.pending_commands||0,'bad'):''}</div>
      <div class="card"><div class="sectionTitle"><h3>Integration / Hooks Control</h3><button onclick="integrationsPanel1819()">Refresh</button></div><p>Fast mode loads recent events and commands only, so this section opens quickly. Full webhook event history remains available in Webhook Events.</p><pre>POST /api/webhook/SOURCE  • Header: X-DPN-Agent-Key</pre></div>
      <div class="card"><h3>Integrations</h3>${typeof renderTable==='function'?renderTable(d.integrations||[],['name','type','endpoint','status','notes','created'],''):'No integrations'}</div>
      <div class="card"><h3>Webhook Rules</h3>${typeof renderTable==='function'?renderTable(d.rules||[],['name','source','event_type','min_severity','action','enabled','created'],'delete'):'No rules'}</div>
      <div class="card"><h3>Recent Webhook Events</h3>${typeof renderTable==='function'?renderTable(d.events||[],['source','event_type','status','created'],''):'No events'}</div>
      <div class="card"><h3>Recent Agent Commands</h3>${typeof renderTable==='function'?renderTable(d.commands||[],['agent_id','server_id','command','status','issued_by','created','completed'],''):'No commands'}</div>`);
  }
  window.integrationsPanel1819 = integrationsPanel1819;

  async function settings1818(){
    current='settings'; const res=await api2('/settings/profile').catch(async()=>({user:me||{}})); const u=res.user||me||{};
    setView(`<div class="v1818Stamp">v18.19 real settings loaded</div><div class="settingsGrid1818"><div class="card settingsHero"><h2>Account Settings</h2><p>Update your DPN ECS profile, company email, extension, RFID/badge ID, and password.</p><p><b>${html(u.name||'User')}</b> ${clear(u.clearance||'Green')}<br>${html(u.role||'')}</p></div><div class="card"><h3>Profile Information</h3><label>Name<input id="set_name1818" value="${html(u.name||'')}"></label><label>Company Email<input id="set_email1818" value="${html(u.email||'')}"></label><label>Extension<input id="set_extension1818" value="${html(u.extension||'')}"></label><label>RFID / Badge UID<input id="set_rfid1818" value="${html(u.rfid||'')}"></label><button class="primary" onclick="saveSettings1818()">Save Profile</button></div><div class="card"><h3>Change Password</h3><label>Current Password<input id="set_current1818" type="password"></label><label>New Password<input id="set_new1818" type="password"></label><label>Confirm New Password<input id="set_confirm1818" type="password"></label><button class="danger" onclick="changePassword1818()">Change Password</button></div><div class="card"><h3>Security Summary</h3><p><b>Clearance:</b> ${clear(u.clearance||'Green')}</p><p><b>CEO Override:</b> ${Number(u.is_ceo||0)?'Enabled':'Disabled'}</p><p class="muted">Role and clearance are controlled by Purple Clearance administrators.</p></div></div>`);
  }
  window.saveSettings1818 = async()=>{ const r=await api2('/settings/profile',{method:'POST',body:JSON.stringify({name:qs('#set_name1818').value,email:qs('#set_email1818').value,extension:qs('#set_extension1818').value,rfid:qs('#set_rfid1818').value})}); me=r.user||me; localStorage.setItem('dpn_me',JSON.stringify(me)); say('Profile updated'); settings1818(); };
  window.changePassword1818 = async()=>{ if(qs('#set_new1818').value!==qs('#set_confirm1818').value){ say('New passwords do not match'); return; } await api2('/settings/password',{method:'POST',body:JSON.stringify({current_password:qs('#set_current1818').value,new_password:qs('#set_new1818').value})}); say('Password changed'); settings1818(); };
  window.settings1818 = settings1818;
  window.settingsPanelV1414 = settings1818; window.settingsPanelV1817 = settings1818;

  const oldShow = window.show;
  window.show = async function(name){
    current=name;
    const v=qs('#view');
    // v18.33: no opacity flicker on navigation.
    if(v) v.classList.remove('fastSwitch1818');
    try{
      if(name==='dashboard') return await commandCenter1818(true);
      if(name==='email') return await emailPanel1818('inbox');
      if(name==='settings') return await settings1818();
      if(name==='audit_logs') return await auditPanel1819();
      if(name==='integrations') return await integrationsPanel1819();
      if(typeof oldShow==='function') return await oldShow(name);
    } finally { const vv=qs('#view'); if(vv) vv.classList.remove('fastSwitch1818'); }
  };
  const oldRefresh = window.refreshAll;
  window.refreshAll = async function(){ if(current==='dashboard') return commandCenter1818(true); if(current==='email') return emailPanel1818('inbox'); if(current==='settings') return settings1818(); if(current==='audit_logs') return auditPanel1819(); if(current==='integrations') return integrationsPanel1819(); return oldRefresh?oldRefresh():show(current||'dashboard'); };

  // Force the sidebar buttons to call the verified handlers even if old HTML was cached.
  setTimeout(()=>{
    document.querySelectorAll('aside button').forEach(btn=>{
      const t=(btn.textContent||'').trim().toLowerCase();
      if(t==='command center') btn.onclick=()=>show('dashboard');
      if(t==='company email') btn.onclick=()=>show('email');
      if(t==='settings') btn.onclick=()=>show('settings');
    });
    const brand=document.querySelector('.socBrand small'); if(brand) brand.textContent='DPN ECS Enterprise v18.19';
    const side=document.querySelector('.sideLogo small'); if(side) side.textContent='ECS Enterprise v18.19';
  },250);
})();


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
