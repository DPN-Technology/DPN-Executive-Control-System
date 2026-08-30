/* DPN ECS v18.31 TARGETED COMMAND/CCTV/ALERTS FIX
   Purpose: repair only Command Center, CCTV, and Alerts navigation/loading.
   This does not rewire normal app sections, so Servers, Users, RFID, Docs,
   Email, Audit Logs, Settings, etc. stay on the existing app router.
*/
(function(){
  'use strict';
  if(window.__DPN_V1831_TARGETED_COMMAND_CCTV_ALERTS_FIX__) return;
  window.__DPN_V1831_TARGETED_COMMAND_CCTV_ALERTS_FIX__ = true;

  const baseShow = window.show || (typeof show === 'function' ? show : null);
  let navTicket = 0;
  let dashTimer = null;

  const view = () => document.getElementById('view');
  const safeEsc = (x='') => {
    try { if(typeof esc === 'function') return esc(x); } catch(e) {}
    return String(x ?? '').replace(/[&<>'"]/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[m]));
  };
  const safeBadge = (v, col='') => {
    try { if(typeof badge === 'function') return badge(v, col); } catch(e) {}
    return `<span class="pill">${safeEsc(v ?? '')}</span>`;
  };
  const safeClearance = (v='Green') => {
    try { if(typeof clearanceBadge === 'function') return clearanceBadge(v); } catch(e) {}
    return `<span class="pill clearance-${safeEsc(String(v||'Green')).toLowerCase()}">${safeEsc(v||'Green')}</span>`;
  };
  const safeClearanceSelect = (id='clearance_required', val='Green') => {
    try { if(typeof clearanceSelect === 'function') return clearanceSelect(id, val); } catch(e) {}
    return `<select id="${safeEsc(id)}"><option>${safeEsc(val)}</option></select>`;
  };
  const safeKpi = (label, value, cls='') => {
    try { if(typeof kpi === 'function') return kpi(label, value, cls); } catch(e) {}
    return `<div class="card kpi"><small>${safeEsc(label)}</small><br><b class="${safeEsc(cls)}">${safeEsc(value)}</b></div>`;
  };
  const safeClearanceCards = () => {
    try { if(typeof clearanceCards === 'function') return clearanceCards(); } catch(e) {}
    return '';
  };
  const safeTable = (rows, cols, action='') => {
    rows = Array.isArray(rows) ? rows : [];
    try { if(typeof renderTable === 'function') return renderTable(rows, cols, action); } catch(e) {}
    return `<div class="tableWrap"><table><thead><tr>${cols.map(c=>`<th>${safeEsc(c)}</th>`).join('')}${action?'<th>Action</th>':''}</tr></thead><tbody>${rows.map(r=>`<tr>${cols.map(c=>`<td>${safeEsc(r && r[c] != null ? r[c] : '')}</td>`).join('')}${action?'<td></td>':''}</tr>`).join('') || `<tr><td colspan="${cols.length + (action?1:0)}">No records loaded.</td></tr>`}</tbody></table></div>`;
  };
  const time = (v) => v ? String(v).replace('T',' ').slice(0,19) : '';

  function routeName(name){
    const r = String(name ?? '').trim().toLowerCase().replace(/[\s\-]+/g, '_');
    if(['dashboard','command','command_center','commandcenter','command_centre','home','main'].includes(r)) return 'dashboard';
    if(['cctv','cctv_security','security_cameras','camera','cameras'].includes(r)) return 'cctv';
    if(['alerts','alert','active_alerts'].includes(r)) return 'alerts';
    return r;
  }
  function isTarget(r){ r = routeName(r); return r === 'dashboard' || r === 'cctv' || r === 'alerts'; }
  function routeFromButton(btn){
    if(!btn) return '';
    const ds = (btn.dataset && (btn.dataset.route || btn.dataset.section || btn.dataset.nav)) || '';
    if(isTarget(ds)) return routeName(ds);
    const oc = String(btn.getAttribute && btn.getAttribute('onclick') || '');
    let m = oc.match(/show\(['"]([^'"]+)['"]\)/i);
    if(m && isTarget(m[1])) return routeName(m[1]);
    const txt = String(btn.textContent || '').trim().toLowerCase().replace(/\s+/g,' ');
    if(txt === 'command center' || txt === 'open command center') return 'dashboard';
    if(txt === 'cctv security' || txt === 'open full cctv' || txt === 'open full cctv section') return 'cctv';
    if(txt === 'alerts' || txt === 'active alerts') return 'alerts';
    return '';
  }
  function setSection(route){
    route = routeName(route);
    try { current = route; } catch(e) {}
    window.DPN_ACTIVE_SECTION = route;
    const title = document.getElementById('title');
    if(title) title.textContent = route === 'dashboard' ? 'COMMAND CENTER' : route.toUpperCase();
    document.querySelectorAll('aside button').forEach(btn => {
      const r = routeFromButton(btn) || routeName(btn.dataset && btn.dataset.route || '');
      if(r) btn.classList.toggle('active', r === route);
      else btn.classList.remove('active');
    });
  }
  function tokenValue(){
    try { if(typeof token !== 'undefined' && token) return token; } catch(e) {}
    try { return sessionStorage.getItem('dpn_token') || localStorage.getItem('dpn_token') || ''; } catch(e) { return ''; }
  }
  async function apiTimed(path, fallback, timeout=1600){
    const ctrl = new AbortController();
    const timer = setTimeout(()=>{ try{ ctrl.abort(); }catch(e){} }, timeout);
    try{
      const headers = {'Content-Type':'application/json','Cache-Control':'no-cache'};
      const tk = tokenValue(); if(tk) headers.Authorization = 'Bearer ' + tk;
      const res = await fetch('/api' + path, {headers, signal:ctrl.signal, cache:'no-store'});
      clearTimeout(timer);
      if(!res.ok) return fallback;
      return await res.json();
    }catch(e){ clearTimeout(timer); return fallback; }
  }
  function dedupeBy(rows, keyFn){
    const seen = new Set(), out = [];
    (Array.isArray(rows)?rows:[]).forEach(row => {
      const key = String(keyFn(row) || '').trim().toLowerCase();
      if(!key || seen.has(key)) return;
      seen.add(key); out.push(row);
    });
    return out;
  }
  function dedupeServers(rows){
    try { if(typeof dedupeServersV1823 === 'function') return dedupeServersV1823(rows || []); } catch(e) {}
    try { if(typeof dedupeServersV1822 === 'function') return dedupeServersV1822(rows || []); } catch(e) {}
    return dedupeBy(rows, s => s.agent_id || s.name || s.host || s.id);
  }
  function dedupeAlerts(rows){
    const open = (rows || []).filter(a => String(a.status || 'Open').toLowerCase() !== 'closed');
    try { if(typeof dedupeCommandAlertsV1823 === 'function') return dedupeCommandAlertsV1823(open); } catch(e) {}
    try { if(typeof dedupeAlertsV1822 === 'function') return dedupeAlertsV1822(open); } catch(e) {}
    return dedupeBy(open, a => `${a.source || ''}|${a.title || a.message || ''}|${a.severity || ''}`);
  }
  function serverCard(s){
    try { if(typeof serverStatusCard === 'function') return serverStatusCard(s); } catch(e) {}
    return `<div class="serverCard1818"><div class="sectionTitle"><b>${safeEsc(s.name || 'Server')}</b>${safeBadge(s.status || 'Unknown')}</div><small>${safeEsc(s.host || '')}</small></div>`;
  }
  function cameraCommandCard(c){
    try { if(typeof commandCctvCardV1817 === 'function') return commandCctvCardV1817(c); } catch(e) {}
    const live = c.stream_url ? `<iframe class="ccCamFrame" src="${safeEsc(c.stream_url)}" loading="lazy" referrerpolicy="no-referrer"></iframe>` : `<div class="ccCamPlaceholder">📹<br><b>${safeEsc(c.name||'Camera')}</b><small>No stream URL configured</small></div>`;
    return `<div class="ccCamTile ccCamTileV1817">${live}<div class="sectionTitle"><b>${safeEsc(c.name||'Camera')}</b>${safeBadge(c.status||'Unknown')}</div><small>${safeEsc(c.location||'Unassigned')} • Recording: ${safeEsc(c.recording||'Unknown')} • Motion: ${safeEsc(c.motion_status||'Clear')}</small><div class="inlineActions"><button onclick="cctvCommand(${Number(c.id)},'snapshot')">Snapshot</button><button onclick="cctvCommand(${Number(c.id)},'record_on')">Record On</button><button onclick="cctvCommand(${Number(c.id)},'record_off')">Record Off</button><button class="danger" onclick="cctvCommand(${Number(c.id)},'disable')">Disable</button></div></div>`;
  }
  function doorCard(d){
    try { if(typeof commandDoorCard === 'function') return commandDoorCard(d); } catch(e) {}
    return `<div class="card"><div class="sectionTitle"><b>${safeEsc(d.name || ('Door #' + d.id))}</b>${safeBadge(d.status || 'Unknown')}</div></div>`;
  }
  function pendingRow(c){
    try { if(typeof pendingCommandRowV1817 === 'function') return pendingCommandRowV1817(c); } catch(e) {}
    return `<tr><td>#${safeEsc(c.id)}</td><td>${safeEsc(c.server_name||c.server_id||'')}</td><td>${safeEsc(c.agent_id||'')}</td><td>${safeBadge(c.command||'')}</td><td>${safeBadge(c.status||'Pending')}</td><td>${safeEsc(c.issued_by||'')}</td><td>${safeEsc(time(c.created))}</td><td><button class="danger" onclick="cancelAgentCommandV1817&&cancelAgentCommandV1817(${Number(c.id)})">Cancel</button></td></tr>`;
  }

  function renderDashboardLoading(){
    const v = view(); if(!v) return;
    v.innerHTML = `${safeClearanceCards()}
      <div class="executiveStatusBar card"><div><b>Command Center:</b> Opening</div><div><b>Servers:</b> Loading...</div><div><b>Agents:</b> Loading...</div><div><b>CCTV:</b> Loading...</div><div><b>Alerts:</b> Loading...</div><div><button onclick="show('dashboard')">Refresh Live Data</button></div></div>
      <div class="grid">${safeKpi('Servers','Loading...','warn')}${safeKpi('Live Agents','Loading...','good')}${safeKpi('RFID Doors','Loading...')}${safeKpi('CCTV Cameras','Loading...','purple')}${safeKpi('Open Alerts','Loading...','bad')}${safeKpi('Unread Email','Loading...')}</div>
      <div class="commandCenterGrid commandCenterV1817">
        <div class="card commandWide"><div class="sectionTitle"><h3>Real-Time Server Dashboard</h3></div><p>Loading server status without blocking navigation...</p></div>
        <div class="card commandWide"><div class="sectionTitle"><h3>CCTV Command Center</h3><button onclick="show('cctv')">Open Full CCTV Section</button></div><p>Loading CCTV status...</p></div>
        <div class="card commandWide"><div class="sectionTitle"><h3>Queued Agent Commands</h3><button onclick="show('dashboard')">Refresh Commands</button></div><p>Loading queued commands...</p></div>
        <div class="card"><h3>Door Control Center</h3><p>Loading door status...</p></div>
        <div class="card"><h3>Executive Operations</h3><div class="commandButtons"><button class="danger" onclick="ceoLockdown()">CEO Full Lockdown</button><button onclick="ceoCodePurple()">Code Purple WAN Isolation</button><button onclick="allCctv('record_on')">Enable All CCTV Recording</button><button onclick="backup()">Export Backup</button></div></div>
        <div class="card"><h3>Active Alerts</h3><p>Loading alerts...</p></div>
      </div>`;
  }
  function renderDashboard(summary={}, pending=[]){
    const v = view(); if(!v) return;
    const k = summary.kpis || {};
    const servers = dedupeServers(summary.servers || []);
    const doors = summary.doors || [];
    const cams = Array.isArray(summary.cctv_cameras) ? summary.cctv_cameras : [];
    const alerts = Array.isArray(summary.alerts) ? summary.alerts : [];
    const agents = Array.isArray(summary.agents) ? summary.agents : [];
    const openAlerts = dedupeAlerts(alerts);
    v.innerHTML = `${safeClearanceCards()}
      <div class="executiveStatusBar card"><div><b>Command Center:</b> Real-Time</div><div><b>Servers:</b> ${safeEsc(k.servers_online ?? 0)}/${safeEsc(k.servers ?? servers.length)}</div><div><b>Agents:</b> ${safeEsc(k.agents_online ?? 0)}/${safeEsc(k.agents ?? agents.length)}</div><div><b>CCTV:</b> ${safeEsc(k.cctv ?? cams.length)}</div><div><b>Alerts:</b> ${safeEsc(openAlerts.length)}</div><div><button onclick="show('dashboard')">Refresh Live Data</button></div></div>
      <div class="grid">${safeKpi('Servers', k.servers ?? servers.length, 'warn')}${safeKpi('Live Agents', k.agents ?? agents.length, 'good')}${safeKpi('RFID Doors', k.doors ?? doors.length)}${safeKpi('CCTV Cameras', k.cctv ?? cams.length, 'purple')}${safeKpi('Open Alerts', openAlerts.length, 'bad')}${safeKpi('Unread Email', k.email_unread ?? 0)}</div>
      <div class="commandCenterGrid commandCenterV1817">
        <div class="card commandWide"><div class="sectionTitle"><h3>Real-Time Server Dashboard</h3><button onclick="monitorCheck()">Run System Check</button></div><div class="ccServerGrid">${servers.map(serverCard).join('') || '<p>No servers configured.</p>'}</div></div>
        <div class="card commandWide"><div class="sectionTitle"><h3>CCTV Command Center</h3><button onclick="show('cctv')">Open Full CCTV Section</button></div><div class="ccCctvGrid ccCctvGridV1817">${cams.map(cameraCommandCard).join('') || '<p>No CCTV cameras configured. Add cameras in CCTV Security.</p>'}</div></div>
        <div class="card commandWide"><div class="sectionTitle"><h3>Queued Agent Commands</h3><button onclick="show('dashboard')">Refresh Commands</button></div><div class="tableWrap"><table><thead><tr><th>ID</th><th>Server</th><th>Agent</th><th>Command</th><th>Status</th><th>Issued By</th><th>Queued</th><th>Cancel</th></tr></thead><tbody>${(Array.isArray(pending)?pending:[]).map(pendingRow).join('') || '<tr><td colspan="8">No queued agent commands.</td></tr>'}</tbody></table></div></div>
        <div class="card"><h3>Door Control Center</h3><div class="ccDoorList">${doors.map(doorCard).join('') || '<p>No doors configured.</p>'}</div></div>
        <div class="card"><h3>Executive Operations</h3><div class="commandButtons"><button class="danger" onclick="ceoLockdown()">CEO Full Lockdown</button><button onclick="ceoCodePurple()">Code Purple WAN Isolation</button><button onclick="allCctv('record_on')">Enable All CCTV Recording</button><button onclick="backup()">Export Backup</button></div></div>
        <div class="card"><h3>Active Alerts</h3>${safeTable(openAlerts.slice(0,8), ['source','severity','title','status','created'], '')}</div>
      </div>`;
  }
  async function loadDashboard(ticket, force=false){
    const stamp = (force ? '?force=1&' : '?') + 'v1831=' + Date.now();
    const [summary, pending] = await Promise.all([
      apiTimed('/realtime/dashboard' + stamp, {kpis:{},servers:[],doors:[],agents:[],alerts:[],cctv_cameras:[]}, 1800),
      apiTimed('/agent_commands/pending?v1831=' + Date.now(), [], 1500)
    ]);
    if(ticket !== navTicket || routeName(window.DPN_ACTIVE_SECTION) !== 'dashboard') return;
    renderDashboard(summary, pending);
    if(dashTimer) clearInterval(dashTimer);
    dashTimer = setInterval(() => {
      try{
        if(routeName(window.DPN_ACTIVE_SECTION) === 'dashboard' && document.visibilityState === 'visible' && tokenValue()) {
          targetedShow('dashboard', true);
        }
      }catch(e){}
    }, 10000);
  }

  function renderCctvLoading(){
    const v = view(); if(!v) return;
    v.innerHTML = `<h3>CCTV Security System</h3><div class="grid"><div class="card cam"><div class="sectionTitle"><b>Loading CCTV Cameras...</b>${safeClearance('Red')}</div><div class="cameraView">NO LIVE VIDEO<br><small>Loading cameras without blocking navigation.</small></div><p>CCTV records are opening...</p></div></div><h3>Add Camera / NVR Channel</h3><div class="form"><input id="name" placeholder="Camera Name"><input id="location" placeholder="Location"><input id="stream_url" placeholder="RTSP/HTTP Stream URL"><input id="nvr_channel" placeholder="NVR Channel"><input id="status" value="Online"><input id="recording" value="Enabled"><input id="motion_status" value="Clear">${safeClearanceSelect('clearance_required','Red')}<input id="notes" placeholder="Notes"></div><button onclick="addCctv()">Add CCTV Camera</button><h3>CCTV Camera Records</h3>${safeTable([],['id','name','location','nvr_channel','status','recording','clearance_required'],'cctvDelete')}<h3>CCTV Events</h3>${safeTable([],['camera_id','event_type','severity','message','clip_url','status','created'],'')}`;
  }
  function renderCctv(cams=[], events=[]){
    const v = view(); if(!v) return;
    cams = Array.isArray(cams) ? cams : [];
    events = Array.isArray(events) ? events : [];
    const cards = cams.map(c => `<div class="card cam"><div class="sectionTitle"><b>${safeEsc(c.name)}</b>${safeClearance(c.clearance_required)}</div><div class="cameraView">NO LIVE VIDEO<br><small>${safeEsc(c.stream_url||'Configure RTSP/HTTP stream')}</small></div><p>${safeEsc(c.location)} • Channel ${safeEsc(c.nvr_channel)} • ${safeBadge(c.status)} • Recording: ${safeBadge(c.recording)}</p><button onclick="cctvCommand(${Number(c.id)},'record_on')">Record On</button><button onclick="cctvCommand(${Number(c.id)},'record_off')">Record Off</button><button onclick="cctvCommand(${Number(c.id)},'enable')">Enable</button><button class="danger" onclick="cctvCommand(${Number(c.id)},'disable')">Disable</button><button class="danger" onclick="removeCctv(${Number(c.id)},'${safeEsc(c.name)}')">Remove Camera</button></div>`).join('');
    v.innerHTML = `<h3>CCTV Security System</h3><div class="grid">${cards || '<div class="card"><p>No CCTV cameras configured.</p></div>'}</div><h3>Add Camera / NVR Channel</h3><div class="form"><input id="name" placeholder="Camera Name"><input id="location" placeholder="Location"><input id="stream_url" placeholder="RTSP/HTTP Stream URL"><input id="nvr_channel" placeholder="NVR Channel"><input id="status" value="Online"><input id="recording" value="Enabled"><input id="motion_status" value="Clear">${safeClearanceSelect('clearance_required','Red')}<input id="notes" placeholder="Notes"></div><button onclick="addCctv()">Add CCTV Camera</button><h3>CCTV Camera Records</h3>${safeTable(cams,['id','name','location','nvr_channel','status','recording','clearance_required'],'cctvDelete')}<h3>CCTV Events</h3>${safeTable(events,['camera_id','event_type','severity','message','clip_url','status','created'],'')}`;
  }
  async function loadCctv(ticket){
    const [cams, events] = await Promise.all([
      apiTimed('/cctv_cameras?v1831=' + Date.now(), [], 1600),
      apiTimed('/cctv_events?v1831=' + Date.now(), [], 1600)
    ]);
    if(ticket !== navTicket || routeName(window.DPN_ACTIVE_SECTION) !== 'cctv') return;
    renderCctv(cams, events);
  }

  function renderAlertsLoading(){
    const v = view(); if(!v) return;
    v.innerHTML = `<h3>Alerts</h3>${safeTable([], ['source','severity','title','message','status','clearance_required','created'], '')}`;
  }
  function renderAlerts(rows=[]){
    const v = view(); if(!v) return;
    rows = Array.isArray(rows) ? rows : [];
    v.innerHTML = `<h3>Alerts</h3>${safeTable(rows, ['source','severity','title','message','status','clearance_required','created'], '')}`;
  }
  async function loadAlerts(ticket){
    const rows = await apiTimed('/alerts?v1831=' + Date.now(), [], 1600);
    if(ticket !== navTicket || routeName(window.DPN_ACTIVE_SECTION) !== 'alerts') return;
    renderAlerts(rows);
  }

  function targetedShow(name, force=false){
    const route = routeName(name);
    if(!isTarget(route)) {
      return baseShow ? baseShow(name) : Promise.resolve();
    }
    const ticket = ++navTicket;
    setSection(route);
    const v = view(); if(v) v.classList.remove('loadingLight');
    if(route === 'dashboard') {
      renderDashboardLoading();
      setTimeout(() => loadDashboard(ticket, !!force), 0);
      return Promise.resolve();
    }
    if(route === 'cctv') {
      renderCctvLoading();
      setTimeout(() => loadCctv(ticket), 0);
      return Promise.resolve();
    }
    if(route === 'alerts') {
      renderAlertsLoading();
      setTimeout(() => loadAlerts(ticket), 0);
      return Promise.resolve();
    }
    return Promise.resolve();
  }

  window.show = targetedShow;
  try { show = targetedShow; } catch(e) {}
  window.refreshAll = function(){
    const active = routeName(window.DPN_ACTIVE_SECTION || (typeof current !== 'undefined' ? current : 'dashboard'));
    return targetedShow(active || 'dashboard', true);
  };
  window.commandCenterDashboard = function(force=false){ return targetedShow('dashboard', !!force); };
  window.commandCenterDashboardV1817 = function(force=false){ return targetedShow('dashboard', !!force); };
  window.commandCenter1818 = function(){ return targetedShow('dashboard', true); };

  document.addEventListener('click', function(ev){
    const btn = ev.target && ev.target.closest ? ev.target.closest('button') : null;
    if(!btn) return;
    const route = routeFromButton(btn);
    if(!isTarget(route)) return;
    ev.preventDefault();
    ev.stopPropagation();
    if(ev.stopImmediatePropagation) ev.stopImmediatePropagation();
    targetedShow(route);
  }, true);

  console.log('DPN v18.31 targeted Command Center / CCTV / Alerts fix loaded');
})();
