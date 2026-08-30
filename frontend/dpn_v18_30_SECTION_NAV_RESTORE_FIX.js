/* DPN ECS v18.30 SECTION NAV RESTORE FIX
   Fixes v18.29 overbinding bug: blank/unrecognized button routes were being normalized to dashboard.
   This version preserves Command Center, CCTV, and Alerts fast routing, while restoring all other sidebar sections.
*/
(function(){
  'use strict';
  if(window.__DPN_V1830_SECTION_NAV_RESTORE__) return;
  window.__DPN_V1830_SECTION_NAV_RESTORE__ = true;

  const qs = (s, root=document) => root.querySelector(s);
  const qsa = (s, root=document) => Array.from(root.querySelectorAll(s));
  const view = () => document.getElementById('view');
  const html = (v) => (typeof esc === 'function' ? esc(v) : String(v ?? '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])));
  const pill = (v,c) => (typeof badge === 'function' ? badge(v,c) : `<span class="pill ${c||''}">${html(v)}</span>`);
  const clearance = (v) => (typeof clearanceBadge === 'function' ? clearanceBadge(v) : `<span class="pill purple">${html(v||'')}</span>`);
  const kpiBox = (label, value, cls='') => (typeof kpi === 'function' ? kpi(label, value, cls) : `<div class="card kpi"><small>${html(label)}</small><br><b class="${cls}">${html(value)}</b></div>`);
  const table = (rows, cols, action='') => (typeof renderTable === 'function' ? renderTable(Array.isArray(rows)?rows:[], cols, action) : fallbackTable(rows, cols));
  const clearSelect = (id, val) => (typeof clearanceSelect === 'function' ? clearanceSelect(id, val) : `<input id="${html(id)}" value="${html(val)}">`);
  const getToken = () => { try { return (typeof token !== 'undefined' && token) || sessionStorage.getItem('dpn_token') || localStorage.getItem('dpn_token') || ''; } catch(e){ return ''; } };
  const isTarget = (r) => { if(r === null || r === undefined || String(r).trim() === '') return false; return ['dashboard','cctv','alerts'].includes(normalizeRoute(r)); };
  let navSerial = 0;
  let dashboardTimer = null;
  const oldShow = window.show;

  function fallbackTable(rows, cols){
    rows = Array.isArray(rows) ? rows : [];
    return `<div class="tableWrap"><table><thead><tr>${cols.map(c=>`<th>${html(String(c).replaceAll('_',' '))}</th>`).join('')}</tr></thead><tbody>${rows.length ? rows.map(r=>`<tr>${cols.map(c=>`<td>${html(r && r[c] != null ? r[c] : '')}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${cols.length}">No records loaded.</td></tr>`}</tbody></table></div>`;
  }

  function normalizeRoute(name){
    if(name === undefined || name === null) name = 'dashboard';
    name = String(name).trim().toLowerCase().replace(/-/g,'_');
    if(!name) return '';
    if(['command','commandcenter','command_center','home','main','dashboard'].includes(name)) return 'dashboard';
    if(['camera','cameras','cctv_security','security_cameras','cctv'].includes(name)) return 'cctv';
    if(['alert','active_alerts','alerts'].includes(name)) return 'alerts';
    return name;
  }
  function setActive(route){
    window.DPN_ACTIVE_SECTION = route;
    try { current = route; } catch(e) {}
    const map = {dashboard:'Command Center',cctv:'CCTV Security',alerts:'Alerts'};
    const title = qs('#title'); if(title) title.textContent = map[route] || String(route).replaceAll('_',' ').toUpperCase();
    qsa('aside button').forEach(btn => {
      const r = routeFromButton(btn);
      if(r) btn.classList.toggle('active', r === route);
    });
  }
  function routeFromButton(btn){
    if(!btn) return '';
    const ds = btn.dataset && (btn.dataset.route || btn.dataset.section || btn.dataset.nav);
    if(ds) return normalizeRoute(ds);
    const txt = String(btn.textContent || '').trim().toLowerCase();
    const oc = String(btn.getAttribute('onclick') || '').toLowerCase();
    if(txt === 'command center' || oc.includes("show('dashboard')") || oc.includes('show("dashboard")')) return 'dashboard';
    if(txt === 'cctv security' || txt.includes('cctv') || oc.includes("show('cctv')") || oc.includes('show("cctv")')) return 'cctv';
    if(txt === 'alerts' || oc.includes("show('alerts')") || oc.includes('show("alerts")')) return 'alerts';
    return '';
  }
  async function apiTimed(path, fallback, timeout=1600){
    const ctrl = new AbortController();
    const timer = setTimeout(()=>ctrl.abort(), timeout);
    try{
      const headers = {'Content-Type':'application/json','Cache-Control':'no-cache'};
      const tk = getToken(); if(tk) headers.Authorization = 'Bearer ' + tk;
      const res = await fetch('/api' + path, {signal:ctrl.signal, headers});
      clearTimeout(timer);
      if(!res.ok) return fallback;
      return await res.json();
    }catch(e){ clearTimeout(timer); return fallback; }
  }
  function time(v){ return v ? String(v).replace('T',' ').slice(0,19) : ''; }
  function dedupeBy(rows, keyFn){
    const seen = new Set(), out=[];
    (Array.isArray(rows)?rows:[]).forEach(r=>{ const key=String(keyFn(r)||'').trim().toLowerCase(); if(!key || seen.has(key)) return; seen.add(key); out.push(r); });
    return out;
  }
  function dedupeServers(rows){ return typeof dedupeServersV1823 === 'function' ? dedupeServersV1823(rows||[]) : dedupeBy(rows, s=>s.agent_id||s.name||s.host||s.id); }
  function dedupeAlerts(rows){ return typeof dedupeCommandAlertsV1823 === 'function' ? dedupeCommandAlertsV1823(rows||[]) : dedupeBy((rows||[]).filter(a=>String(a.status||'Open').toLowerCase()!=='closed'), a=>`${a.source||''}|${a.title||a.message||''}|${a.severity||''}`); }

  async function serverPowerSafe(id, cmd){
    if(typeof serverPower === 'function') return serverPower(id, cmd);
    if(typeof power === 'function') return power(id, cmd);
    return apiTimed(`/servers/${id}/power`, {}, 2500);
  }
  window.serverPowerSafeV1829 = serverPowerSafe;

  function serverCard1818(s){
    const cpu=Number(s.cpu||0), ram=Number(s.ram||0), disk=Number(s.disk||0), ping=Number(s.latency_ms||s.ping_ms||0);
    return `<div class="serverCard1818"><div class="ccCamMeta"><b>${html(s.name||'Server')}</b>${pill(s.status||'Unknown')}</div><small>${html(s.host||'')} • Agent: ${html(s.agent_id||s.name||'')}</small><div class="metricGrid1818"><div><b>${cpu.toFixed(0)}%</b><span>CPU</span></div><div><b>${ram.toFixed(0)}%</b><span>RAM</span></div><div><b>${disk.toFixed(0)}%</b><span>Disk</span></div><div><b>${ping.toFixed(0)}ms</b><span>Ping</span></div></div><p><b>Power:</b> ${html(s.power_state||'Running')}<br><b>Last Check:</b> ${html(time(s.last_check))}</p><div class="inlineActions"><button onclick="serverPowerSafeV1829(${Number(s.id)},'restart')">Restart</button><button class="danger" onclick="serverPowerSafeV1829(${Number(s.id)},'shutdown')">Shutdown</button><button onclick="serverPowerSafeV1829(${Number(s.id)},'isolate_wan')">Isolate WAN</button><button onclick="serverPowerSafeV1829(${Number(s.id)},'restore_wan')">Restore WAN</button></div></div>`;
  }
  function camCard1818(c){
    const stream = c.stream_url || '';
    const visual = stream ? `<iframe class="ccCamFrame1818" src="${html(stream)}" loading="lazy"></iframe>` : `<div class="ccCamPlaceholder1818"><b>LIVE CCTV</b><small>${html(c.location||'No stream URL set')}</small></div>`;
    return `<div class="ccCamTile1818">${visual}<div class="ccCamMeta"><b>${html(c.name||'Camera')}</b>${pill(c.status||'Unknown')}</div><p><b>Recording:</b> ${html(c.recording||'Disabled')}<br><b>Motion:</b> ${html(c.motion_status||'Clear')}<br><b>Last:</b> ${html(c.last_event||'No recent event')}</p><div class="inlineActions"><button onclick="cctvCommand(${Number(c.id)},'snapshot')">Snapshot</button><button onclick="cctvCommand(${Number(c.id)},'record_on')">Record On</button><button onclick="cctvCommand(${Number(c.id)},'record_off')">Record Off</button><button class="danger" onclick="cctvCommand(${Number(c.id)},'disable')">Disable</button></div></div>`;
  }
  function doorCommandSafe(id, command){
    if(typeof doorCommand1819 === 'function') return doorCommand1819(id, command);
    if(typeof doorCommand === 'function') return doorCommand(id, command);
    return apiTimed(`/doors/${id}/command`, {}, 2500);
  }
  window.doorCommandSafeV1829 = doorCommandSafe;
  function doorCard1819(d){
    return `<div class="rfidDoorTile1819"><div class="ccCamMeta"><b>${html(d.name||('Door #'+d.id))}</b>${pill(d.state||d.status||'Unknown')}</div><p><b>Status:</b> ${html(d.status||'Unknown')}<br><b>Clearance:</b> ${html(d.clearance_required||'Green')}<br><b>Last:</b> ${html(d.last_event||'No recent event')}</p><div class="inlineActions"><button onclick="doorCommandSafeV1829(${Number(d.id)},'unlock')">Unlock</button><button onclick="doorCommandSafeV1829(${Number(d.id)},'lock')">Lock</button><button onclick="doorCommandSafeV1829(${Number(d.id)},'secure')">Secure</button></div></div>`;
  }
  function rfidCard1819(c){ return `<tr><td>${html(c.card_uid||'')}</td><td>${html(c.assigned_user_id||'')}</td><td>${clearance(c.clearance||'Green')}</td><td>${pill(c.status||'Unknown')}</td><td>${html(time(c.issued))}</td></tr>`; }
  function doorEvent1819(e){ return `<tr><td>${html(e.door_id||'')}</td><td>${html(e.card_uid||'')}</td><td>${pill(e.decision||'')}</td><td>${html(e.reason||'')}</td><td>${html(time(e.created))}</td></tr>`; }
  function pendingRow1818(c){ return `<tr><td>#${html(c.id)}</td><td>${html(c.server_name||c.server_id||'')}</td><td>${html(c.agent_id||'')}</td><td>${pill(c.command||'')}</td><td>${pill(c.status||'Pending')}</td><td>${html(c.issued_by||'')}</td><td>${html(time(c.created))}</td><td><button class="danger" onclick="cancelAgentCommand1818&&cancelAgentCommand1818(${Number(c.id)})">Cancel</button></td></tr>`; }
  function activeAlertsTable(alerts, limit=8){
    if(typeof activeAlertsTableV1823 === 'function') return activeAlertsTableV1823(alerts, limit);
    const rows = dedupeAlerts(alerts).slice(0, limit);
    return rows.length ? table(rows, ['source','severity','title','status','created'], '') : '<p>No active alerts.</p>';
  }

  function commandCenterLayout(data={}, pending=[], isLoading=false){
    const k = data.kpis || {};
    const servers = dedupeServers(data.servers || []);
    const cams = data.cctv_cameras || [];
    const rfidCards = data.rfid_cards || [];
    const doorEvents = data.door_events || [];
    const rawAlerts = (data.alerts || []).filter(a=>String(a.status||'').toLowerCase()!=='closed');
    const alerts = dedupeAlerts(rawAlerts);
    const agents = data.agents || [];
    const doors = data.doors || [];
    const loading = isLoading ? 'Loading...' : '';
    const stamp = isLoading ? 'v18.29 layout-preserving Command Center opening • loading live data' : 'v18.29 layout-preserving Command Center loaded • real-time dashboard active';
    return `<div class="v1818Stamp">${stamp}</div>
      <div class="executiveStatusBar card"><div><b>Command Center:</b> ${isLoading?'Loading':'Real-Time'}</div><div><b>Servers:</b> ${isLoading?loading:(k.servers_online||0)+'/'+(k.servers||servers.length)}</div><div><b>Agents:</b> ${isLoading?loading:(k.agents_online||0)+'/'+(k.agents||agents.length)}</div><div><b>CCTV:</b> ${isLoading?loading:(k.cctv||cams.length)}</div><div><b>Alerts:</b> ${isLoading?loading:alerts.length}</div><div><button onclick="show('dashboard')">Refresh Live Data</button></div></div>
      <div class="grid">${kpiBox('Servers', isLoading?'Loading...':`${k.servers_online||0}/${k.servers||servers.length}`,'warn')}${kpiBox('Agents', isLoading?'Loading...':`${k.agents_online||0}/${k.agents||agents.length}`,'good')}${kpiBox('CCTV Cameras', isLoading?'Loading...':(k.cctv||cams.length),'purple')}${kpiBox('RFID Cards', isLoading?'Loading...':(k.rfid_cards||rfidCards.length),'good')}${kpiBox('Doors', isLoading?'Loading...':doors.length)}${kpiBox('Queued Commands', isLoading?'Loading...':pending.length,'warn')}${kpiBox('Open Alerts', isLoading?'Loading...':alerts.length,'bad')}</div>
      <div class="commandCenterGrid1818">
        <div class="card commandWide"><div class="sectionTitle"><h3>Real-Time Server Dashboard</h3><button onclick="monitorCheck&&monitorCheck()">Run System Check</button></div><div class="ccServerGrid">${isLoading?'<p>Loading servers...</p>':(servers.map(serverCard1818).join('') || '<p>No servers configured.</p>')}</div></div>
        <div class="card commandWide"><div class="sectionTitle"><h3>CCTV System Control</h3><div><button onclick="show('cctv')">Open Full CCTV</button><button onclick="allCctv1818?allCctv1818('record_on'):allCctv('record_on')">Record All</button><button class="danger" onclick="allCctv1818?allCctv1818('record_off'):allCctv('record_off')">Stop All</button></div></div><div class="ccCctvGrid1818">${isLoading?'<p>Loading CCTV cameras...</p>':(cams.map(camCard1818).join('') || '<p>No CCTV cameras configured. Default cameras are created on startup; refresh if this is first run.</p>')}</div></div>
        <div class="card commandWide"><div class="sectionTitle"><h3>RFID Door Control</h3><div><button onclick="show('doors')">Door Access</button><button onclick="show('rfid_cards')">RFID Cards</button></div></div><div class="rfidCommandGrid1819"><div><h4>Door Controls</h4><div class="ccServerGrid">${isLoading?'<p>Loading RFID doors...</p>':(doors.map(doorCard1819).join('') || '<p>No RFID doors configured.</p>')}</div></div><div><h4>Issued Cards</h4><div class="tableWrap smallTable1819"><table><thead><tr><th>Card UID</th><th>User ID</th><th>Clearance</th><th>Status</th><th>Issued</th></tr></thead><tbody>${isLoading?'<tr><td colspan="5">Loading RFID cards...</td></tr>':(rfidCards.slice(0,12).map(rfidCard1819).join('') || '<tr><td colspan="5">No RFID cards issued.</td></tr>')}</tbody></table></div><h4>Recent Door Events</h4><div class="tableWrap smallTable1819"><table><thead><tr><th>Door</th><th>Card</th><th>Decision</th><th>Reason</th><th>Time</th></tr></thead><tbody>${isLoading?'<tr><td colspan="5">Loading door events...</td></tr>':(doorEvents.slice(0,10).map(doorEvent1819).join('') || '<tr><td colspan="5">No recent RFID events.</td></tr>')}</tbody></table></div></div></div></div>
        <div class="card commandWide"><div class="sectionTitle"><h3>Queued Agent Commands</h3><button onclick="show('dashboard')">Refresh Commands</button></div><div class="tableWrap"><table><thead><tr><th>ID</th><th>Server</th><th>Agent</th><th>Command</th><th>Status</th><th>Issued By</th><th>Queued</th><th>Cancel</th></tr></thead><tbody>${isLoading?'<tr><td colspan="8">Loading queued commands...</td></tr>':(pending.map(pendingRow1818).join('') || '<tr><td colspan="8">No queued agent commands.</td></tr>')}</tbody></table></div></div>
        <div class="card"><h3>Active Alerts</h3>${isLoading?'<p>Loading active alerts...</p>':activeAlertsTable(alerts,8)}</div>
      </div>`;
  }

  function paintCommandLoading(){ const v=view(); if(v) v.innerHTML = commandCenterLayout({}, [], true); }
  async function loadCommand(serial){
    const stamp = '?live=1&t=' + Date.now();
    const [sum, pending] = await Promise.all([
      apiTimed('/realtime/dashboard' + stamp, {kpis:{},servers:[],agents:[],alerts:[],cctv_cameras:[],doors:[],rfid_cards:[],door_events:[]}, 1800),
      apiTimed('/agent_commands/pending?live=1&t=' + Date.now(), [], 1400)
    ]);
    if(serial !== navSerial || normalizeRoute(window.DPN_ACTIVE_SECTION) !== 'dashboard') return;
    const v=view(); if(v) v.innerHTML = commandCenterLayout(sum, Array.isArray(pending)?pending:[], false);
    if(dashboardTimer) clearInterval(dashboardTimer);
    dashboardTimer = setInterval(()=>{ try{ if(getToken() && normalizeRoute(window.DPN_ACTIVE_SECTION)==='dashboard' && document.visibilityState==='visible') showPreserved('dashboard', true); }catch(e){} }, 7000);
  }

  function cctvLoadingLayout(){
    return `<h3>CCTV Security System</h3><div class="grid"><div class="card cam"><div class="sectionTitle"><b>Loading CCTV cameras...</b>${clearance('Red')}</div><div class="cameraView">LOADING CCTV<br><small>Camera records are loading without blocking navigation.</small></div><p>Opening CCTV Security...</p></div></div><h3>Add Camera / NVR Channel</h3><div class="form"><input id="name" placeholder="Camera Name"><input id="location" placeholder="Location"><input id="stream_url" placeholder="RTSP/HTTP Stream URL"><input id="nvr_channel" placeholder="NVR Channel"><input id="status" value="Online"><input id="recording" value="Enabled"><input id="motion_status" value="Clear">${clearSelect('clearance_required','Red')}<input id="notes" placeholder="Notes"></div><button onclick="addCctv()">Add CCTV Camera</button><h3>CCTV Camera Records</h3>${table([],['id','name','location','nvr_channel','status','recording','clearance_required'],'cctvDelete')}<h3>CCTV Events</h3>${table([],['camera_id','event_type','severity','message','clip_url','status','created'],'')}`;
  }
  function renderCctvLayout(cams=[], events=[]){
    cams = Array.isArray(cams)?cams:[]; events = Array.isArray(events)?events:[];
    const cards = cams.map(c=>`<div class="card cam"><div class="sectionTitle"><b>${html(c.name)}</b>${clearance(c.clearance_required)}</div><div class="cameraView">NO LIVE VIDEO<br><small>${html(c.stream_url||'Configure RTSP/HTTP stream')}</small></div><p>${html(c.location)} • Channel ${html(c.nvr_channel)} • ${pill(c.status)} • Recording: ${pill(c.recording)}</p><button onclick="cctvCommand(${Number(c.id)},'record_on')">Record On</button><button onclick="cctvCommand(${Number(c.id)},'record_off')">Record Off</button><button onclick="cctvCommand(${Number(c.id)},'enable')">Enable</button><button class="danger" onclick="cctvCommand(${Number(c.id)},'disable')">Disable</button><button class="danger" onclick="removeCctv(${Number(c.id)},'${html(c.name)}')">Remove Camera</button></div>`).join('');
    return `<h3>CCTV Security System</h3><div class="grid">${cards}</div><h3>Add Camera / NVR Channel</h3><div class="form"><input id="name" placeholder="Camera Name"><input id="location" placeholder="Location"><input id="stream_url" placeholder="RTSP/HTTP Stream URL"><input id="nvr_channel" placeholder="NVR Channel"><input id="status" value="Online"><input id="recording" value="Enabled"><input id="motion_status" value="Clear">${clearSelect('clearance_required','Red')}<input id="notes" placeholder="Notes"></div><button onclick="addCctv()">Add CCTV Camera</button><h3>CCTV Camera Records</h3>${table(cams,['id','name','location','nvr_channel','status','recording','clearance_required'],'cctvDelete')}<h3>CCTV Events</h3>${table(events,['camera_id','event_type','severity','message','clip_url','status','created'],'')}`;
  }
  async function loadCctv(serial){
    const [cams, events] = await Promise.all([apiTimed('/cctv_cameras', [], 1600), apiTimed('/cctv_events', [], 1600)]);
    if(serial !== navSerial || normalizeRoute(window.DPN_ACTIVE_SECTION) !== 'cctv') return;
    const v=view(); if(v) v.innerHTML = renderCctvLayout(cams, events);
  }

  function alertsLoadingLayout(){ return table([], ['source','severity','title','message','status','clearance_required','created'], false); }
  async function loadAlerts(serial){
    const rows = await apiTimed('/alerts', [], 1600);
    if(serial !== navSerial || normalizeRoute(window.DPN_ACTIVE_SECTION) !== 'alerts') return;
    const v=view(); if(v) v.innerHTML = table(Array.isArray(rows)?rows:[], ['source','severity','title','message','status','clearance_required','created'], false);
  }

  function showPreserved(name, autoRefresh=false){
    const route = normalizeRoute(name);
    if(!isTarget(route)){
      // For every normal app section, use the original DPN router exactly as-is.
      // Do not set active state here; the original section renderer owns its own load process.
      return oldShow ? oldShow(name) : Promise.resolve();
    }
    const serial = ++navSerial;
    setActive(route);
    if(route === 'dashboard'){
      paintCommandLoading();
      setTimeout(()=>loadCommand(serial),0);
      return Promise.resolve();
    }
    if(route === 'cctv'){
      const v=view(); if(v) v.innerHTML = cctvLoadingLayout();
      setTimeout(()=>loadCctv(serial),0);
      return Promise.resolve();
    }
    if(route === 'alerts'){
      const v=view(); if(v) v.innerHTML = alertsLoadingLayout();
      setTimeout(()=>loadAlerts(serial),0);
      return Promise.resolve();
    }
    return oldShow ? oldShow(route) : Promise.resolve();
  }

  function sidebarRouteFromText(btn){
    const t = String(btn && btn.textContent || '').trim().toLowerCase().replace(/\s+/g,' ');
    const map = {
      'command center':'dashboard',
      'servers & systems':'servers',
      'monitoring agents':'agent_hosts',
      'integrations / hooks':'integrations',
      'rfid doors':'doors',
      'users / clearances':'users',
      'rfid cards':'rfid_cards',
      'clearance matrix':'clearance_matrix',
      'inventory':'inventory',
      'company documents':'company_documents',
      'company email':'email',
      'cctv security':'cctv',
      'alerts':'alerts',
      'door events':'door_events',
      'webhook events':'webhook_events',
      'audit logs':'audit_logs',
      'settings':'settings'
    };
    if(map[t]) return map[t];
    const oc = String(btn && btn.getAttribute && btn.getAttribute('onclick') || '').toLowerCase();
    const m = oc.match(/show\(['"]([^'"]+)['"]\)/);
    return m ? normalizeRoute(m[1]) : '';
  }

  function bindButtons(){
    // Restore every sidebar button to its real destination. v18.29 accidentally changed
    // blank/unmatched buttons to dashboard because normalizeRoute('') returned dashboard.
    qsa('aside button').forEach(btn=>{
      const route = sidebarRouteFromText(btn);
      if(!route) return; // Do not touch CEO LOCKDOWN or non-navigation controls.
      btn.dataset.route = route;
      btn.onclick = function(ev){
        if(ev){ ev.preventDefault(); ev.stopPropagation(); if(ev.stopImmediatePropagation) ev.stopImmediatePropagation(); }
        return showPreserved(route);
      };
    });

    // Outside the sidebar, only catch the three repaired slow sections.
    qsa('button').forEach(btn=>{
      if(btn.closest && btn.closest('aside')) return;
      const route = routeFromButton(btn);
      if(!isTarget(route)) return;
      btn.dataset.route = normalizeRoute(route);
      btn.onclick = function(ev){
        if(ev){ ev.preventDefault(); ev.stopPropagation(); if(ev.stopImmediatePropagation) ev.stopImmediatePropagation(); }
        return showPreserved(route);
      };
    });
  }

  window.show = showPreserved;
  try { show = showPreserved; } catch(e) {}
  window.refreshAll = () => showPreserved(window.DPN_ACTIVE_SECTION || (typeof current !== 'undefined' ? current : 'dashboard'));
  window.commandCenter1818 = () => showPreserved('dashboard');
  window.commandCenterDashboard = () => showPreserved('dashboard');
  window.commandCenterDashboardV1817 = () => showPreserved('dashboard');
  window.DPN_LAYOUT_PRESERVED_SHOW = showPreserved;

  window.addEventListener('DOMContentLoaded', bindButtons);
  window.addEventListener('load', bindButtons);
  bindButtons();
  setTimeout(bindButtons,100);
  setTimeout(bindButtons,500);
  setTimeout(bindButtons,1500);
  setInterval(bindButtons,5000);

  console.log('DPN v18.30 section navigation restore fix loaded');
})();
