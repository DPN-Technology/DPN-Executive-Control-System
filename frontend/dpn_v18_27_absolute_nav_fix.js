/* DPN ECS v18.27 ABSOLUTE NAVIGATION FIX
   Replaces the stacked legacy routers for Command Center, CCTV, and Alerts.
   These sections now paint instantly and load data asynchronously with abort timeouts.
*/
(function(){
  'use strict';
  if(window.__DPN_V1827_ABSOLUTE_NAV__) return;
  window.__DPN_V1827_ABSOLUTE_NAV__ = true;

  const esc = (x='') => String(x ?? '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  const view = () => document.getElementById('view');
  const getToken = () => {
    try { return (typeof token !== 'undefined' && token) || sessionStorage.getItem('dpn_token') || localStorage.getItem('dpn_token') || ''; }
    catch(e){ return ''; }
  };
  const active = (name) => window.DPN_ACTIVE_SECTION === name || (typeof current !== 'undefined' && current === name);

  function setActive(name, label){
    window.DPN_ACTIVE_SECTION = name;
    try { current = name; } catch(e) {}
    document.querySelectorAll('aside button').forEach(btn => {
      const txt = (btn.textContent || '').trim().toLowerCase();
      btn.classList.toggle('active', txt === String(label || name).toLowerCase());
    });
  }

  function pill(text, kind=''){
    const s = String(text || 'Unknown');
    const cls = kind || (/offline|down|critical|high|error|open/i.test(s) ? 'bad' : /warn|loading|pending|queued/i.test(s) ? 'warn' : /online|ready|closed|operational|active/i.test(s) ? 'good' : '');
    return `<span class="pill ${cls}">${esc(s)}</span>`;
  }
  function kpi(label, value, cls=''){
    return `<div class="card kpi"><small>${esc(label)}</small><br><b class="${cls}">${esc(value)}</b></div>`;
  }
  function table(rows, cols){
    rows = Array.isArray(rows) ? rows : [];
    return `<div class="tableWrap"><table><thead><tr>${cols.map(c=>`<th>${esc(c.replaceAll('_',' '))}</th>`).join('')}</tr></thead><tbody>${rows.length ? rows.map(r=>`<tr>${cols.map(c=>`<td>${esc(r && r[c] != null ? r[c] : '')}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${cols.length}">No records loaded.</td></tr>`}</tbody></table></div>`;
  }
  function card(name, sub, status, actions=''){
    return `<div class="ccMiniCard"><b>${esc(name || 'Unknown')}</b><small>${esc(sub || '')}</small>${pill(status || 'Unknown')}${actions ? `<div class="inlineActions">${actions}</div>` : ''}</div>`;
  }
  function dedupeAlerts(rows){
    const seen = new Set(), out = [];
    (Array.isArray(rows) ? rows : []).forEach(a => {
      const key = String((a.source||'')+'|'+(a.title||a.message||'')+'|'+(a.severity||'')+'|'+(a.status||'')).toLowerCase();
      if(seen.has(key)) return;
      seen.add(key); out.push(a);
    });
    return out;
  }
  function openAlerts(rows){
    return dedupeAlerts(rows).filter(a => !/closed|resolved|archived/i.test(String(a.status || 'Open')));
  }
  async function fastApi(path, fallback=[], timeout=900){
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeout);
    try{
      const res = await fetch('/api' + path, { signal: ctrl.signal, headers: { 'Content-Type':'application/json', ...(getToken()?{Authorization:'Bearer '+getToken()}:{}) } });
      clearTimeout(t);
      if(!res.ok) throw new Error('HTTP '+res.status);
      return await res.json();
    }catch(e){ clearTimeout(t); return fallback; }
  }

  function commandShell(){
    setActive('dashboard', 'Command Center');
    const v = view(); if(!v) return;
    v.innerHTML = `<div class="card"><div class="sectionTitle"><h2>Command Center</h2>${pill('Opened instantly','good')}</div><p>Live server, CCTV, RFID, and alert data is loading in the background.</p></div><div class="grid">${kpi('Servers','Loading...','warn')}${kpi('Agents','Loading...','good')}${kpi('RFID Doors','Loading...')}${kpi('CCTV','Loading...','purple')}${kpi('Open Alerts','Loading...','bad')}</div>`;
    setTimeout(loadCommand, 0);
  }
  async function loadCommand(){
    const [servers, agents, doors, cams, alerts, pending] = await Promise.all([
      fastApi('/servers', [], 900), fastApi('/agent_hosts', [], 900), fastApi('/doors', [], 900), fastApi('/cctv_cameras', [], 900), fastApi('/alerts', [], 900), fastApi('/agent_commands/pending?live=1&t='+Date.now(), [], 700)
    ]);
    if(!active('dashboard')) return;
    const oa = openAlerts(alerts);
    const serverCards = (servers||[]).slice(0,12).map(s => card(s.name||s.server_name||s.agent_id||('Server #'+(s.id||'')), s.host||s.ip||s.hostname||'', s.status||s.power_state, `<button onclick="power(${Number(s.id||0)},'restart')">Restart</button><button class="danger" onclick="power(${Number(s.id||0)},'shutdown')">Shutdown</button>`)).join('');
    const camCards = (cams||[]).slice(0,12).map(c => card(c.name||('Camera #'+(c.id||'')), c.location||c.ip||'', c.status||c.recording, `<button onclick="cctvCommand(${Number(c.id||0)},'snapshot')">Snapshot</button><button onclick="cctvCommand(${Number(c.id||0)},'record_on')">Record</button>`)).join('');
    const doorCards = (doors||[]).slice(0,12).map(d => card(d.name||('Door #'+(d.id||'')), d.location||'', d.status||d.lock_state, `<button onclick="doorCommand(${Number(d.id||0)},'unlock')">Unlock</button><button class="danger" onclick="doorCommand(${Number(d.id||0)},'lockdown')">Lockdown</button>`)).join('');
    const v = view(); if(!v) return;
    v.innerHTML = `<div class="executiveStatusBar card"><div><b>Command Center:</b> Ready</div><div><b>Servers:</b> ${(servers||[]).length}</div><div><b>Agents:</b> ${(agents||[]).length}</div><div><b>CCTV:</b> ${(cams||[]).length}</div><div><b>Alerts:</b> ${oa.length}</div><div><button onclick="show('dashboard')">Refresh</button></div></div><div class="grid">${kpi('Servers',(servers||[]).length,'warn')}${kpi('Monitoring Agents',(agents||[]).length,'good')}${kpi('RFID Doors',(doors||[]).length)}${kpi('CCTV Cameras',(cams||[]).length,'purple')}${kpi('Open Alerts',oa.length,'bad')}${kpi('Queued Commands',(pending||[]).length,'warn')}</div><br><div class="commandCenterGrid"><div class="card commandWide"><div class="sectionTitle"><h3>Servers & Systems</h3><button onclick="show('servers')">Open Servers</button></div><div class="ccServerGrid">${serverCards || '<p>No servers configured.</p>'}</div></div><div class="card commandWide"><div class="sectionTitle"><h3>CCTV Operations</h3><button onclick="show('cctv')">Open CCTV</button></div><div class="ccCctvGrid">${camCards || '<p>No CCTV cameras configured.</p>'}</div></div><div class="card"><h3>RFID Doors</h3><div class="ccDoorList">${doorCards || '<p>No RFID doors configured.</p>'}</div></div><div class="card commandWide"><div class="sectionTitle"><h3>Active Alerts</h3><button onclick="show('alerts')">Open Alerts</button></div>${table(oa.slice(0,10), ['source','severity','title','status','created'])}</div></div>`;
  }

  function cctvShell(){
    setActive('cctv', 'CCTV Security');
    const v = view(); if(!v) return;
    v.innerHTML = `<div class="card"><div class="sectionTitle"><h2>CCTV Security</h2>${pill('Opened instantly','good')}</div><p>Cameras and CCTV events are loading in the background.</p></div>`;
    setTimeout(loadCctv, 0);
  }
  async function loadCctv(){
    const [cams, events] = await Promise.all([fastApi('/cctv_cameras', [], 900), fastApi('/cctv_events', [], 900)]);
    if(!active('cctv')) return;
    const camCards = (cams||[]).map(c => card(c.name||('Camera #'+(c.id||'')), `${c.location||''} ${c.ip||''}`, c.status||c.recording, `<button onclick="cctvCommand(${Number(c.id||0)},'snapshot')">Snapshot</button><button onclick="cctvCommand(${Number(c.id||0)},'record_on')">Record</button><button class="danger" onclick="cctvCommand(${Number(c.id||0)},'record_off')">Stop</button>`)).join('');
    const v = view(); if(!v) return;
    v.innerHTML = `<div class="sectionTitle"><h2>CCTV Security</h2><div><button onclick="show('cctv')">Refresh CCTV</button><button onclick="show('dashboard')">Command Center</button></div></div><div class="grid">${kpi('Cameras',(cams||[]).length,'purple')}${kpi('Events Loaded',(events||[]).length,'warn')}</div><div class="card commandWide"><h3>Camera Control</h3><div class="ccCctvGrid">${camCards || '<p>No CCTV cameras configured.</p>'}</div></div><h3>CCTV Events</h3>${table(events||[], ['camera_id','event_type','severity','message','clip_url','status','created'])}`;
  }

  function alertsShell(){
    setActive('alerts', 'Alerts');
    const v = view(); if(!v) return;
    v.innerHTML = `<div class="card"><div class="sectionTitle"><h2>Alerts</h2>${pill('Opened instantly','good')}</div><p>Alert records are loading in the background.</p></div>`;
    setTimeout(loadAlerts, 0);
  }
  async function loadAlerts(){
    const rows = dedupeAlerts(await fastApi('/alerts', [], 900));
    if(!active('alerts')) return;
    const oa = openAlerts(rows);
    const v = view(); if(!v) return;
    v.innerHTML = `<div class="sectionTitle"><h2>Alerts</h2><div><button onclick="show('alerts')">Refresh Alerts</button><button onclick="show('dashboard')">Command Center</button></div></div><div class="grid">${kpi('Open Alerts',oa.length,'bad')}${kpi('Total Alerts',rows.length,'warn')}</div><h3>Active Alerts</h3>${table(oa, ['source','severity','title','message','status','clearance_required','created'])}<h3>All Alerts</h3>${table(rows, ['source','severity','title','message','status','clearance_required','created'])}`;
  }

  const legacyShow = window.show;
  function forceShow(name){
    name = String(name || 'dashboard');
    if(name === 'command_center' || name === 'command-center' || name === 'home') name = 'dashboard';
    if(name === 'dashboard') { commandShell(); return Promise.resolve(); }
    if(name === 'cctv') { cctvShell(); return Promise.resolve(); }
    if(name === 'alerts') { alertsShell(); return Promise.resolve(); }
    setActive(name, name);
    try { return legacyShow ? legacyShow(name) : Promise.resolve(); }
    catch(e){ const v=view(); if(v) v.innerHTML=`<div class="card bad"><h3>Module Error</h3><p>${esc(e.message||e)}</p><button onclick="show('dashboard')">Command Center</button></div>`; return Promise.resolve(); }
  }

  window.DPN_FORCE_SHOW = forceShow;
  window.show = forceShow;
  try { show = forceShow; } catch(e) {}
  window.refreshAll = function(){ return forceShow(window.DPN_ACTIVE_SECTION || (typeof current !== 'undefined' ? current : 'dashboard')); };
  window.commandCenterDashboard = () => forceShow('dashboard');
  window.commandCenterDashboardV1817 = () => forceShow('dashboard');
  window.commandCenter1818 = () => forceShow('dashboard');

  function routeFromButton(btn){
    const txt = (btn.textContent || '').trim().toLowerCase();
    const oc = (btn.getAttribute('onclick') || '').toLowerCase();
    if(txt === 'command center' || oc.includes("show('dashboard')") || oc.includes('show("dashboard")')) return 'dashboard';
    if(txt === 'cctv security' || oc.includes("show('cctv')") || oc.includes('show("cctv")')) return 'cctv';
    if(txt === 'alerts' || oc.includes("show('alerts')") || oc.includes('show("alerts")')) return 'alerts';
    return '';
  }
  function bindButtons(){
    document.querySelectorAll('button').forEach(btn => {
      const route = routeFromButton(btn);
      if(route) btn.onclick = function(ev){ if(ev){ev.preventDefault(); ev.stopPropagation(); if(ev.stopImmediatePropagation) ev.stopImmediatePropagation();} return forceShow(route); };
    });
  }
  ['DOMContentLoaded','load'].forEach(ev => window.addEventListener(ev, bindButtons));
  bindButtons(); setTimeout(bindButtons,100); setTimeout(bindButtons,500); setTimeout(bindButtons,1500); setInterval(bindButtons,5000);
  document.addEventListener('click', function(ev){
    const btn = ev.target && ev.target.closest ? ev.target.closest('button') : null;
    if(!btn) return;
    const route = routeFromButton(btn);
    if(!route) return;
    ev.preventDefault(); ev.stopPropagation(); if(ev.stopImmediatePropagation) ev.stopImmediatePropagation();
    forceShow(route);
  }, true);

  console.log('DPN v18.27 absolute navigation fix loaded');
})();
