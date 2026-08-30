
/* DPN ECS v18.32 - No-Flicker Targeted Navigation + CCTV Sync
   Fixes:
   - Removes full-view timer refreshes that caused random flicker.
   - Handles only Command Center, CCTV, and Alerts; every other section uses the original router.
   - Uses the same /cctv_cameras dataset for Command Center CCTV and the CCTV Security section.
*/
(function(){
  'use strict';
  if(window.DPN_V1832_NAV_FIX_LOADED) return;
  window.DPN_V1832_NAV_FIX_LOADED = true;

  // Stop older navigation patch timers if they exist.
  try{ if(window.DPN_V1817 && window.DPN_V1817.dashTimer){ clearInterval(window.DPN_V1817.dashTimer); window.DPN_V1817.dashTimer=null; } }catch(e){}
  try{ if(window.DPN_V1831_DASH_TIMER){ clearInterval(window.DPN_V1831_DASH_TIMER); window.DPN_V1831_DASH_TIMER=null; } }catch(e){}

  const baseShow = window.show;
  let navTicket = 0;
  const cache = { dashboard:null, pending:[], cctv:null, events:null, alerts:null };

  function $(s){ return document.querySelector(s); }
  function view(){ return document.getElementById('view'); }
  function tokenValue(){ try{return window.token || token || localStorage.getItem('token') || '';}catch(e){return '';} }
  function esc(v){ try{ return (typeof window.esc==='function' ? window.esc(v) : String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]))); }catch(e){ return String(v??''); } }
  function badge(v){ try{return typeof window.badge==='function'?window.badge(v):`<span class="badge">${esc(v)}</span>`;}catch(e){return `<span class="badge">${esc(v)}</span>`;} }
  function clearance(v){ try{return typeof window.clearanceBadge==='function'?window.clearanceBadge(v):badge(v||'Red');}catch(e){return badge(v||'Red');} }
  function clearanceSelect(id,val){ try{return typeof window.clearanceSelect==='function'?window.clearanceSelect(id,val):`<select id="${esc(id)}"><option>${esc(val||'Red')}</option><option>Purple</option><option>Red</option><option>Yellow</option><option>Green</option></select>`;}catch(e){return '';} }
  function table(rows, cols, action){ try{return typeof window.renderTable==='function'?window.renderTable(rows||[],cols||[],action||''):'<div class="tableWrap"><table><tbody></tbody></table></div>';}catch(e){return '<p>Unable to render table.</p>';} }
  function kpi(label,value,cls){ try{return typeof window.kpi==='function'?window.kpi(label,value,cls):`<div class="card ${esc(cls||'')}"><h3>${esc(label)}</h3><b>${esc(value)}</b></div>`;}catch(e){return '';} }
  function clearanceCards(){ try{return typeof window.clearanceCards==='function'?window.clearanceCards():'';}catch(e){return '';} }
  function isOpenAlert(a){ return String((a||{}).status||'Open').toLowerCase() !== 'closed'; }
  function dedupeAlerts(rows){
    try{ if(typeof window.dedupeCommandAlertsV1823==='function') return window.dedupeCommandAlertsV1823(rows||[]); }catch(e){}
    const seen=new Set(), out=[];
    (rows||[]).filter(isOpenAlert).forEach(a=>{ const key=String((a.source||'')+'|'+(a.title||'')+'|'+(a.severity||'')).toLowerCase(); if(!seen.has(key)){seen.add(key); out.push(a);} });
    return out;
  }
  function dedupeServers(rows){
    try{ if(typeof window.dedupeServersV1823==='function') return window.dedupeServersV1823(rows||[]); }catch(e){}
    return rows||[];
  }
  async function apiSafe(path, fallback, timeoutMs){
    timeoutMs = timeoutMs || 2200;
    if(typeof window.api !== 'function') return fallback;
    let t;
    const timeout = new Promise(res=>{ t=setTimeout(()=>res(fallback), timeoutMs); });
    try{
      const result = await Promise.race([window.api(path), timeout]);
      clearTimeout(t);
      return result == null ? fallback : result;
    }catch(e){ clearTimeout(t); return fallback; }
  }
  function norm(name){
    const n=String(name||'dashboard').trim().toLowerCase().replace(/[\s-]+/g,'_');
    if(['dashboard','command','command_center','commandcenter','home','main'].includes(n)) return 'dashboard';
    if(['cctv','camera','cameras','cctv_security','security_cameras'].includes(n)) return 'cctv';
    if(['alerts','alert','active_alerts'].includes(n)) return 'alerts';
    return n;
  }
  function isTarget(route){ return ['dashboard','cctv','alerts'].includes(norm(route)); }
  function setActive(route){
    route=norm(route);
    try{ window.current = route; current = route; }catch(e){}
    window.DPN_ACTIVE_SECTION = route;
    const title=document.getElementById('title'); if(title) title.textContent = route==='dashboard'?'COMMAND CENTER':route.toUpperCase();
    document.querySelectorAll('aside button').forEach(b=>{
      const r=routeFromButton(b);
      b.classList.toggle('active', norm(r)===route);
    });
  }
  function routeFromButton(btn){
    if(!btn) return null;
    const data=btn.getAttribute('data-route'); if(data) return data;
    const onclick=btn.getAttribute('onclick')||'';
    const m=onclick.match(/show\(['"]([^'"]+)['"]\)/); if(m) return m[1];
    const text=(btn.textContent||'').trim().toLowerCase();
    if(text==='command center' || text==='refresh live data') return 'dashboard';
    if(text.includes('cctv') && (text.includes('open') || text==='cctv security')) return 'cctv';
    if(text==='alerts' || text==='active alerts') return 'alerts';
    return null;
  }

  function serverCard(s){
    try{ if(typeof window.serverStatusCard==='function') return window.serverStatusCard(s); }catch(e){}
    return `<div class="ccServerCard"><div class="sectionTitle"><b>${esc(s.name||('System #'+s.id))}</b>${clearance(s.clearance_required||'Red')}</div><div>${badge(s.power_state||s.status||'Unknown')}</div><small>${esc(s.host||s.agent_id||'No host/agent')}</small></div>`;
  }
  function doorCard(d){
    try{ if(typeof window.commandDoorCard==='function') return window.commandDoorCard(d); }catch(e){}
    return `<div class="ccDoorRow"><div><b>${esc(d.name||('Door #'+d.id))}</b><small>${clearance(d.clearance_required||'Red')}</small></div><div>${badge(d.state||d.status||'Unknown')}</div></div>`;
  }
  function camCard(c){
    // Same fields used by the CCTV Security section, so Command Center matches it.
    return `<div class="ccCamTile ccCamTileV1832"><div class="cameraView compact">CCTV<br><small>${esc(c.stream_url||c.location||'No stream configured')}</small></div><div class="sectionTitle"><b>${esc(c.name||'Camera')}</b>${badge(c.status||'Unknown')}</div><p><b>Location:</b> ${esc(c.location||'Unassigned')}<br><b>NVR Channel:</b> ${esc(c.nvr_channel||'')}<br><b>Recording:</b> ${esc(c.recording||'Unknown')}<br><b>Motion:</b> ${esc(c.motion_status||'Clear')}</p><div class="inlineActions"><button onclick="cctvCommand(${Number(c.id)},'record_on')">Record On</button><button onclick="cctvCommand(${Number(c.id)},'record_off')">Record Off</button><button onclick="cctvCommand(${Number(c.id)},'snapshot')">Snapshot</button><button class="danger" onclick="cctvCommand(${Number(c.id)},'disable')">Disable</button></div></div>`;
  }
  function pendingRow(c){
    return `<tr><td>#${esc(c.id)}</td><td>${esc(c.server_name||c.server_id||'')}</td><td>${esc(c.agent_id||'')}</td><td>${badge(c.command||'')}</td><td>${badge(c.status||'Pending')}</td><td>${esc(c.issued_by||'')}</td><td>${esc(c.created||'')}</td><td><button class="danger" onclick="cancelAgentCommandV1817&&cancelAgentCommandV1817(${Number(c.id)})">Cancel</button></td></tr>`;
  }

  function renderDashboard(summary, pending, cams){
    const v=view(); if(!v) return;
    summary=summary||{}; const k=summary.kpis||{};
    const servers=dedupeServers(summary.servers||[]), doors=summary.doors||[], agents=summary.agents||[];
    cams = Array.isArray(cams) ? cams : (Array.isArray(summary.cctv_cameras) ? summary.cctv_cameras : []);
    const openAlerts=dedupeAlerts(summary.alerts||[]);
    v.innerHTML=`${clearanceCards()}<div class="executiveStatusBar card"><div><b>Command Center:</b> Real-Time</div><div><b>Servers:</b> ${esc(k.servers_online??0)}/${esc(k.servers??servers.length)}</div><div><b>Agents:</b> ${esc(k.agents_online??0)}/${esc(k.agents??agents.length)}</div><div><b>CCTV:</b> ${esc(cams.length)}</div><div><b>Alerts:</b> ${esc(openAlerts.length)}</div><div><button onclick="show('dashboard', true)">Refresh Live Data</button></div></div>
    <div class="grid">${kpi('Servers', k.servers??servers.length,'warn')}${kpi('Live Agents', k.agents??agents.length,'good')}${kpi('RFID Doors', k.doors??doors.length)}${kpi('CCTV Cameras', cams.length,'purple')}${kpi('Open Alerts', openAlerts.length,'bad')}${kpi('Unread Email', k.email_unread??0)}</div>
    <div class="commandCenterGrid commandCenterV1832"><div class="card commandWide"><div class="sectionTitle"><h3>Real-Time Server Dashboard</h3><button onclick="monitorCheck()">Run System Check</button></div><div class="ccServerGrid">${servers.map(serverCard).join('')||'<p>No servers configured.</p>'}</div></div>
    <div class="card commandWide"><div class="sectionTitle"><h3>CCTV System Control</h3><div><button onclick="show('cctv')">Open Full CCTV</button><button onclick="allCctv('record_on')">Record All</button><button class="danger" onclick="allCctv('record_off')">Stop All</button></div></div><div class="ccCctvGrid ccCctvGridV1832">${cams.map(camCard).join('')||'<p>No CCTV cameras configured. Add cameras in CCTV Security.</p>'}</div></div>
    <div class="card commandWide"><div class="sectionTitle"><h3>Queued Agent Commands</h3><button onclick="show('dashboard', true)">Refresh Commands</button></div><div class="tableWrap"><table><thead><tr><th>ID</th><th>Server</th><th>Agent</th><th>Command</th><th>Status</th><th>Issued By</th><th>Queued</th><th>Cancel</th></tr></thead><tbody>${(pending||[]).map(pendingRow).join('')||'<tr><td colspan="8">No queued agent commands.</td></tr>'}</tbody></table></div></div>
    <div class="card"><h3>Door Control Center</h3><div class="ccDoorList">${doors.map(doorCard).join('')||'<p>No doors configured.</p>'}</div></div><div class="card"><h3>Executive Operations</h3><div class="commandButtons"><button class="danger" onclick="ceoLockdown()">CEO Full Lockdown</button><button onclick="ceoCodePurple()">Code Purple WAN Isolation</button><button onclick="backup()">Export Backup</button></div></div><div class="card"><h3>Active Alerts</h3>${table(openAlerts.slice(0,8),['source','severity','title','status','created'],'')}</div></div>`;
  }
  function renderDashboardShell(){
    if(cache.dashboard) return renderDashboard(cache.dashboard, cache.pending, cache.cctv);
    const v=view(); if(v) v.innerHTML=`${clearanceCards()}<div class="executiveStatusBar card"><div><b>Command Center:</b> Loading live data...</div></div><div class="grid">${kpi('Servers','Loading...','warn')}${kpi('Live Agents','Loading...','good')}${kpi('CCTV Cameras','Loading...','purple')}${kpi('Open Alerts','Loading...','bad')}</div>`;
  }
  async function loadDashboard(ticket, force){
    const stamp=(force?'?force=1&':'?')+'v1832='+Date.now();
    const [summary,pending,cams]=await Promise.all([
      apiSafe('/realtime/dashboard'+stamp, {kpis:{},servers:[],doors:[],agents:[],alerts:[],cctv_cameras:[]}, 2600),
      apiSafe('/agent_commands/pending?v1832='+Date.now(), [], 1800),
      apiSafe('/cctv_cameras?v1832='+Date.now(), [], 1800)
    ]);
    if(ticket!==navTicket || norm(window.DPN_ACTIVE_SECTION)!=='dashboard') return;
    cache.dashboard=summary; cache.pending=pending; cache.cctv=Array.isArray(cams)?cams:[];
    renderDashboard(summary,pending,cache.cctv);
  }

  function renderCctv(cams, events){
    const v=view(); if(!v) return;
    cams=Array.isArray(cams)?cams:[]; events=Array.isArray(events)?events:[];
    const cards=cams.map(c=>`<div class="card cam"><div class="sectionTitle"><b>${esc(c.name)}</b>${clearance(c.clearance_required)}</div><div class="cameraView">NO LIVE VIDEO<br><small>${esc(c.stream_url||'Configure RTSP/HTTP stream')}</small></div><p>${esc(c.location)} • Channel ${esc(c.nvr_channel)} • ${badge(c.status)} • Recording: ${badge(c.recording)}</p><button onclick="cctvCommand(${Number(c.id)},'record_on')">Record On</button><button onclick="cctvCommand(${Number(c.id)},'record_off')">Record Off</button><button onclick="cctvCommand(${Number(c.id)},'enable')">Enable</button><button class="danger" onclick="cctvCommand(${Number(c.id)},'disable')">Disable</button><button class="danger" onclick="removeCctv(${Number(c.id)},'${esc(c.name)}')">Remove Camera</button></div>`).join('');
    v.innerHTML=`<h3>CCTV Security System</h3><div class="grid">${cards||'<div class="card"><p>No CCTV cameras configured.</p></div>'}</div><h3>Add Camera / NVR Channel</h3><div class="form"><input id="name" placeholder="Camera Name"><input id="location" placeholder="Location"><input id="stream_url" placeholder="RTSP/HTTP Stream URL"><input id="nvr_channel" placeholder="NVR Channel"><input id="status" value="Online"><input id="recording" value="Enabled"><input id="motion_status" value="Clear">${clearanceSelect('clearance_required','Red')}<input id="notes" placeholder="Notes"></div><button onclick="addCctv()">Add CCTV Camera</button><h3>CCTV Camera Records</h3>${table(cams,['id','name','location','nvr_channel','status','recording','clearance_required'],'cctvDelete')}<h3>CCTV Events</h3>${table(events,['camera_id','event_type','severity','message','clip_url','status','created'],'')}`;
  }
  function renderCctvShell(){ if(cache.cctv) return renderCctv(cache.cctv, cache.events||[]); const v=view(); if(v) v.innerHTML='<h3>CCTV Security System</h3><div class="card"><p>Loading CCTV cameras...</p></div>'; }
  async function loadCctv(ticket){
    const [cams,events]=await Promise.all([apiSafe('/cctv_cameras?v1832='+Date.now(), [], 2200), apiSafe('/cctv_events?v1832='+Date.now(), [], 2200)]);
    if(ticket!==navTicket || norm(window.DPN_ACTIVE_SECTION)!=='cctv') return;
    cache.cctv=Array.isArray(cams)?cams:[]; cache.events=Array.isArray(events)?events:[];
    renderCctv(cache.cctv, cache.events);
  }

  function renderAlerts(rows){ const v=view(); if(v) v.innerHTML=`<h3>Alerts</h3>${table(rows||[],['source','severity','title','message','status','clearance_required','created'],'')}`; }
  function renderAlertsShell(){ if(cache.alerts) return renderAlerts(cache.alerts); const v=view(); if(v) v.innerHTML='<h3>Alerts</h3><div class="card"><p>Loading alerts...</p></div>'; }
  async function loadAlerts(ticket){ const rows=await apiSafe('/alerts?v1832='+Date.now(), [], 2200); if(ticket!==navTicket || norm(window.DPN_ACTIVE_SECTION)!=='alerts') return; cache.alerts=Array.isArray(rows)?rows:[]; renderAlerts(cache.alerts); }

  function stableShow(name, force){
    const route=norm(name);
    if(!isTarget(route)) return baseShow ? baseShow(name) : Promise.resolve();
    const ticket=++navTicket;
    setActive(route);
    const v=view(); if(v) v.classList.remove('loadingLight');
    if(route==='dashboard'){ renderDashboardShell(); setTimeout(()=>loadDashboard(ticket, !!force), 0); return Promise.resolve(); }
    if(route==='cctv'){ renderCctvShell(); setTimeout(()=>loadCctv(ticket), 0); return Promise.resolve(); }
    if(route==='alerts'){ renderAlertsShell(); setTimeout(()=>loadAlerts(ticket), 0); return Promise.resolve(); }
    return Promise.resolve();
  }

  window.show = stableShow;
  try{ show = stableShow; }catch(e){}
  window.commandCenterDashboard = function(force){ return stableShow('dashboard', !!force); };
  window.commandCenterDashboardV1817 = function(force){ return stableShow('dashboard', !!force); };
  window.refreshAll = function(){ return stableShow(norm(window.DPN_ACTIVE_SECTION || window.current || 'dashboard'), true); };

  document.addEventListener('click', function(ev){
    const btn=ev.target && ev.target.closest ? ev.target.closest('button') : null;
    if(!btn) return;
    const route=routeFromButton(btn);
    if(!isTarget(route)) return;
    ev.preventDefault(); ev.stopPropagation(); if(ev.stopImmediatePropagation) ev.stopImmediatePropagation();
    stableShow(route, btn.textContent && btn.textContent.toLowerCase().includes('refresh'));
  }, true);

  console.log('DPN v18.32 no-flicker CCTV sync navigation fix loaded');
})();
