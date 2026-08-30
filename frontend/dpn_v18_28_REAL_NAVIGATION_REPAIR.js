/* DPN ECS v18.28 REAL NAVIGATION REPAIR
   Fixes the real issue from v18.24-v18.27: the patch files were not being served by server.py.
   This final router loads after the legacy scripts and handles Command Center, CCTV, and Alerts directly.
*/
(function(){
  'use strict';
  if(window.__DPN_V1828_REAL_NAV_REPAIR__) return;
  window.__DPN_V1828_REAL_NAV_REPAIR__ = true;

  const qs = (s, root=document) => root.querySelector(s);
  const qsa = (s, root=document) => Array.from(root.querySelectorAll(s));
  const html = (x='') => String(x ?? '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  const getView = () => document.getElementById('view');
  const getTitle = () => document.getElementById('title');
  const getToken = () => {
    try { return (typeof token !== 'undefined' && token) || sessionStorage.getItem('dpn_token') || ''; }
    catch(e){ return ''; }
  };

  let navSerial = 0;
  const routeNames = {
    dashboard: 'Command Center',
    cctv: 'CCTV Security',
    alerts: 'Alerts'
  };

  function setCurrent(route){
    window.DPN_ACTIVE_SECTION = route;
    try { current = route; } catch(e) {}
    const t = getTitle();
    if(t) t.textContent = routeNames[route] || String(route).replaceAll('_',' ').toUpperCase();
    qsa('aside button').forEach(btn => {
      const r = routeFromButton(btn);
      btn.classList.toggle('active', r === route);
    });
  }

  function routeFromButton(btn){
    if(!btn) return '';
    const route = (btn.dataset && (btn.dataset.route || btn.dataset.section || btn.dataset.nav)) || '';
    if(route) return normalizeRoute(route);
    const attr = String(btn.getAttribute('onclick') || '').toLowerCase();
    const text = String(btn.textContent || '').replace(/\s+/g,' ').trim().toLowerCase();
    if(attr.includes("show('dashboard')") || attr.includes('show("dashboard")') || attr.includes('commandcenter') || text.includes('command center')) return 'dashboard';
    if(attr.includes("show('cctv')") || attr.includes('show("cctv")') || text.includes('cctv')) return 'cctv';
    if(attr.includes("show('alerts')") || attr.includes('show("alerts")') || text === 'alerts' || text.includes(' alerts')) return 'alerts';
    return '';
  }

  function normalizeRoute(name){
    name = String(name || 'dashboard').trim().toLowerCase().replace(/-/g,'_');
    if(['command','command_center','commandcenter','home','main','dashboard'].includes(name)) return 'dashboard';
    if(['camera','cameras','security_cameras','cctv_security','cctv'].includes(name)) return 'cctv';
    if(['alert','active_alerts','alerts'].includes(name)) return 'alerts';
    return name;
  }

  function pill(text, cls=''){
    return `<span class="pill ${cls}">${html(text)}</span>`;
  }
  function kpi(label, value, cls=''){
    return `<div class="card kpi"><small>${html(label)}</small><br><b class="${cls}">${html(value)}</b></div>`;
  }
  function table(rows, cols){
    rows = Array.isArray(rows) ? rows : [];
    return `<div class="tableWrap"><table><thead><tr>${cols.map(c=>`<th>${html(String(c).replaceAll('_',' '))}</th>`).join('')}</tr></thead><tbody>${rows.length ? rows.map(r=>`<tr>${cols.map(c=>`<td>${html(r && r[c] != null ? r[c] : '')}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${cols.length}">No records loaded.</td></tr>`}</tbody></table></div>`;
  }
  function miniCard(name, sub, status, actions=''){
    return `<div class="ccMiniCard"><b>${html(name || 'Unknown')}</b><small>${html(sub || '')}</small>${pill(status || 'Unknown', statusClass(status))}${actions ? `<div class="inlineActions">${actions}</div>` : ''}</div>`;
  }
  function statusClass(v){
    const s = String(v || '');
    if(/critical|down|offline|open|error|failed|high/i.test(s)) return 'bad';
    if(/warn|pending|queued|loading/i.test(s)) return 'warn';
    if(/online|ready|active|running|closed|operational|enabled/i.test(s)) return 'good';
    return '';
  }
  function dedupe(rows, keyFn){
    const seen = new Set(), out = [];
    (Array.isArray(rows) ? rows : []).forEach(r => {
      const key = String(keyFn(r) || JSON.stringify(r)).toLowerCase();
      if(seen.has(key)) return;
      seen.add(key); out.push(r);
    });
    return out;
  }
  function openAlerts(rows){
    return dedupe(rows, a => `${a.source||''}|${a.title||a.message||''}|${a.severity||''}|${a.status||''}`)
      .filter(a => !/closed|resolved|archived|deleted/i.test(String(a.status || 'Open')));
  }

  async function fastApi(path, fallback=[], timeout=650){
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try{
      const tokenValue = getToken();
      const res = await fetch('/api' + path, {
        signal: controller.signal,
        headers: Object.assign({'Content-Type':'application/json'}, tokenValue ? {Authorization:'Bearer '+tokenValue} : {})
      });
      clearTimeout(timer);
      if(!res.ok) return fallback;
      return await res.json();
    }catch(e){
      clearTimeout(timer);
      return fallback;
    }
  }

  function shell(route, title, message, gridHtml=''){
    const v = getView();
    if(!v) return;
    setCurrent(route);
    v.classList.remove('loadingLight');
    v.innerHTML = `<div class="card"><div class="sectionTitle"><h2>${html(title)}</h2>${pill('Opened instantly','good')}</div><p>${html(message)}</p></div>${gridHtml}`;
  }

  function showCommandCenter(){
    const serial = ++navSerial;
    shell('dashboard', 'Command Center', 'Live server, CCTV, RFID, command, and alert data is loading in the background.', `<div class="grid">${kpi('Servers','Loading...','warn')}${kpi('Monitoring Agents','Loading...','good')}${kpi('RFID Doors','Loading...')}${kpi('CCTV Cameras','Loading...','purple')}${kpi('Open Alerts','Loading...','bad')}${kpi('Queued Commands','Loading...','warn')}</div>`);
    setTimeout(() => loadCommandCenter(serial), 0);
  }

  async function loadCommandCenter(serial){
    const [servers, agents, doors, cams, alerts, pending] = await Promise.all([
      fastApi('/servers', [], 650),
      fastApi('/agent_hosts', [], 650),
      fastApi('/doors', [], 650),
      fastApi('/cctv_cameras', [], 650),
      fastApi('/alerts', [], 650),
      fastApi('/agent_commands/pending?live=1&t=' + Date.now(), [], 500)
    ]);
    if(serial !== navSerial || window.DPN_ACTIVE_SECTION !== 'dashboard') return;
    const oa = openAlerts(alerts);
    const serverCards = dedupe(servers, s=>s.agent_id||s.name||s.host||s.id).slice(0,12).map(s => miniCard(s.name||s.server_name||s.agent_id||('Server #'+(s.id||'')), s.host||s.ip||s.hostname||'', s.status||s.power_state, `<button onclick="power(${Number(s.id||0)},'restart')">Restart</button><button class="danger" onclick="power(${Number(s.id||0)},'shutdown')">Shutdown</button>`)).join('');
    const camCards = dedupe(cams, c=>c.id||c.name||c.stream_url).slice(0,12).map(c => miniCard(c.name||('Camera #'+(c.id||'')), c.location||c.ip||'', c.status||c.recording, `<button onclick="cctvCommand(${Number(c.id||0)},'snapshot')">Snapshot</button><button onclick="cctvCommand(${Number(c.id||0)},'record_on')">Record</button>`)).join('');
    const doorCards = dedupe(doors, d=>d.id||d.name||d.controller_url).slice(0,12).map(d => miniCard(d.name||('Door #'+(d.id||'')), d.location||d.controller_url||'', d.status||d.state||d.lock_state, `<button onclick="doorCommand(${Number(d.id||0)},'unlock')">Unlock</button><button class="danger" onclick="doorCommand(${Number(d.id||0)},'lock')">Lock</button>`)).join('');
    const v = getView(); if(!v) return;
    v.innerHTML = `<div class="executiveStatusBar card"><div><b>Command Center:</b> Ready</div><div><b>Servers:</b> ${(servers||[]).length}</div><div><b>Agents:</b> ${(agents||[]).length}</div><div><b>CCTV:</b> ${(cams||[]).length}</div><div><b>Alerts:</b> ${oa.length}</div><div><button data-route="dashboard">Refresh</button></div></div><div class="grid">${kpi('Servers',(servers||[]).length,'warn')}${kpi('Monitoring Agents',(agents||[]).length,'good')}${kpi('RFID Doors',(doors||[]).length)}${kpi('CCTV Cameras',(cams||[]).length,'purple')}${kpi('Open Alerts',oa.length,'bad')}${kpi('Queued Commands',(pending||[]).length,'warn')}</div><br><div class="commandCenterGrid"><div class="card commandWide"><div class="sectionTitle"><h3>Servers & Systems</h3><button onclick="show('servers')">Open Servers</button></div><div class="ccServerGrid">${serverCards || '<p>No servers configured.</p>'}</div></div><div class="card commandWide"><div class="sectionTitle"><h3>CCTV Operations</h3><button data-route="cctv">Open CCTV</button></div><div class="ccCctvGrid">${camCards || '<p>No CCTV cameras configured.</p>'}</div></div><div class="card"><h3>RFID Doors</h3><div class="ccDoorList">${doorCards || '<p>No RFID doors configured.</p>'}</div></div><div class="card commandWide"><div class="sectionTitle"><h3>Active Alerts</h3><button data-route="alerts">Open Alerts</button></div>${table(oa.slice(0,10), ['source','severity','title','status','created'])}</div></div>`;
    bindKnownButtons();
  }

  function showCctv(){
    const serial = ++navSerial;
    shell('cctv', 'CCTV Security', 'Camera control and CCTV events are loading in the background. This section no longer waits on the CCTV API before opening.');
    setTimeout(() => loadCctv(serial), 0);
  }
  async function loadCctv(serial){
    const [cams, events] = await Promise.all([fastApi('/cctv_cameras', [], 650), fastApi('/cctv_events', [], 650)]);
    if(serial !== navSerial || window.DPN_ACTIVE_SECTION !== 'cctv') return;
    const camCards = dedupe(cams, c=>c.id||c.name||c.stream_url).map(c => miniCard(c.name||('Camera #'+(c.id||'')), `${c.location||''} ${c.ip||''}`, c.status||c.recording, `<button onclick="cctvCommand(${Number(c.id||0)},'snapshot')">Snapshot</button><button onclick="cctvCommand(${Number(c.id||0)},'record_on')">Record</button><button class="danger" onclick="cctvCommand(${Number(c.id||0)},'record_off')">Stop</button>`)).join('');
    const v = getView(); if(!v) return;
    v.innerHTML = `<div class="sectionTitle"><h2>CCTV Security</h2><div><button data-route="cctv">Refresh CCTV</button><button data-route="dashboard">Command Center</button></div></div><div class="grid">${kpi('Cameras',(cams||[]).length,'purple')}${kpi('Events Loaded',(events||[]).length,'warn')}</div><div class="card commandWide"><h3>Camera Control</h3><div class="ccCctvGrid">${camCards || '<p>No CCTV cameras configured.</p>'}</div></div><h3>CCTV Events</h3>${table(events||[], ['camera_id','event_type','severity','message','clip_url','status','created'])}`;
    bindKnownButtons();
  }

  function showAlerts(){
    const serial = ++navSerial;
    shell('alerts', 'Alerts', 'Alert records are loading in the background. This section opens instantly even if the alert API is slow.');
    setTimeout(() => loadAlerts(serial), 0);
  }
  async function loadAlerts(serial){
    const rows = dedupe(await fastApi('/alerts', [], 650), a=>`${a.source||''}|${a.title||a.message||''}|${a.severity||''}|${a.status||''}`);
    if(serial !== navSerial || window.DPN_ACTIVE_SECTION !== 'alerts') return;
    const oa = openAlerts(rows);
    const v = getView(); if(!v) return;
    v.innerHTML = `<div class="sectionTitle"><h2>Alerts</h2><div><button data-route="alerts">Refresh Alerts</button><button data-route="dashboard">Command Center</button></div></div><div class="grid">${kpi('Open Alerts',oa.length,'bad')}${kpi('Total Alerts',rows.length,'warn')}</div><h3>Active Alerts</h3>${table(oa, ['source','severity','title','message','status','clearance_required','created'])}<h3>All Alerts</h3>${table(rows, ['source','severity','title','message','status','clearance_required','created'])}`;
    bindKnownButtons();
  }

  const legacyShow = window.show;
  function showFixed(name){
    const route = normalizeRoute(name);
    if(route === 'dashboard') { showCommandCenter(); return Promise.resolve(); }
    if(route === 'cctv') { showCctv(); return Promise.resolve(); }
    if(route === 'alerts') { showAlerts(); return Promise.resolve(); }
    window.DPN_ACTIVE_SECTION = route;
    try { current = route; } catch(e) {}
    return legacyShow ? legacyShow(route) : Promise.resolve();
  }

  function bindKnownButtons(){
    qsa('button').forEach(btn => {
      const route = routeFromButton(btn);
      if(!['dashboard','cctv','alerts'].includes(route)) return;
      btn.dataset.route = route;
      btn.onclick = function(ev){
        if(ev){ ev.preventDefault(); ev.stopPropagation(); if(ev.stopImmediatePropagation) ev.stopImmediatePropagation(); }
        return showFixed(route);
      };
    });
  }

  window.show = showFixed;
  try { show = showFixed; } catch(e) {}
  window.DPN_REAL_NAV_SHOW = showFixed;
  window.goCommandCenter = () => showFixed('dashboard');
  window.commandCenterDashboard = () => showFixed('dashboard');
  window.commandCenterDashboardV1817 = () => showFixed('dashboard');
  window.commandCenter1818 = () => showFixed('dashboard');
  window.refreshAll = () => showFixed(window.DPN_ACTIVE_SECTION || (typeof current !== 'undefined' ? current : 'dashboard'));

  document.addEventListener('click', function(ev){
    const btn = ev.target && ev.target.closest ? ev.target.closest('button') : null;
    if(!btn) return;
    const route = routeFromButton(btn);
    if(!['dashboard','cctv','alerts'].includes(route)) return;
    ev.preventDefault(); ev.stopPropagation(); if(ev.stopImmediatePropagation) ev.stopImmediatePropagation();
    showFixed(route);
  }, true);

  window.addEventListener('DOMContentLoaded', bindKnownButtons);
  window.addEventListener('load', bindKnownButtons);
  bindKnownButtons();
  setTimeout(bindKnownButtons, 100);
  setTimeout(bindKnownButtons, 500);
  setTimeout(bindKnownButtons, 1500);

  console.log('DPN v18.28 real navigation repair loaded and active');
})();
