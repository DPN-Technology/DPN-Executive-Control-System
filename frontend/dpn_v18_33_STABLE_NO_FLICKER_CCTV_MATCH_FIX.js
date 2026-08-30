/* DPN ECS v18.33 - Stable No-Flicker Router + CCTV Match Fix
   - Keeps the existing layouts.
   - Removes auto-refresh repaint/flicker behavior.
   - Loads Command Center, CCTV, and Alerts through one stable final router.
   - Uses /cctv_cameras for both Command Center CCTV and the CCTV Security section.
*/
(function(){
  'use strict';
  if(window.DPN_V1833_STABLE_ROUTER_LOADED) return;
  window.DPN_V1833_STABLE_ROUTER_LOADED = true;

  let navTicket = 0;
  const cache = { summary:null, pending:[], cameras:null, cctvEvents:null, alerts:null, loadedAt:0 };
  const baseShow = (typeof show === 'function') ? show : window.show;

  function qs(s){ return document.querySelector(s); }
  function view(){ return document.getElementById('view'); }
  function safeEsc(v){ try{ return (typeof esc==='function' ? esc(v) : String(v??'').replace(/[&<>'"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[m]))); }catch(e){ return String(v??''); } }
  function safeBadge(v,c){ try{ return (typeof badge==='function') ? badge(v,c||'') : `<span class="pill">${safeEsc(v)}</span>`; }catch(e){ return safeEsc(v); } }
  function safeClearance(v){ try{ return (typeof clearanceBadge==='function') ? clearanceBadge(v||'Red') : safeBadge(v||'Red'); }catch(e){ return safeBadge(v||'Red'); } }
  function safeKpi(t,n,c){ try{ return (typeof kpi==='function') ? kpi(t,n,c||'good') : `<div class="card kpi"><small>${safeEsc(t)}</small><br><b>${safeEsc(n)}</b></div>`; }catch(e){ return ''; } }
  function safeClearanceCards(){ try{ return (typeof clearanceCards==='function') ? clearanceCards() : ''; }catch(e){ return ''; } }
  function safeTable(rows,cols,action){ try{ return (typeof renderTable==='function') ? renderTable(rows||[], cols||[], action||'') : '<div class="tableWrap"><table><tbody></tbody></table></div>'; }catch(e){ return '<p>Unable to render table.</p>'; } }
  function safeSelect(id,val){ try{ return (typeof clearanceSelect==='function') ? clearanceSelect(id,val) : `<select id="${safeEsc(id)}"><option>${safeEsc(val||'Red')}</option><option>Purple</option><option>Red</option><option>Yellow</option><option>Green</option></select>`; }catch(e){ return ''; } }

  function routeName(name){
    const n=String(name||'dashboard').trim().toLowerCase().replace(/[\s-]+/g,'_');
    if(['dashboard','command','command_center','commandcenter','home','main'].includes(n)) return 'dashboard';
    if(['cctv','camera','cameras','cctv_security','security_cameras'].includes(n)) return 'cctv';
    if(['alerts','alert','active_alerts'].includes(n)) return 'alerts';
    return n;
  }
  function isFastRoute(name){ return ['dashboard','cctv','alerts'].includes(routeName(name)); }
  function currentRoute(){ try{ return routeName(current || window.DPN_ACTIVE_SECTION || 'dashboard'); }catch(e){ return routeName(window.DPN_ACTIVE_SECTION || 'dashboard'); } }
  function setCurrent(route){
    route=routeName(route);
    try{ current=route; }catch(e){}
    window.DPN_ACTIVE_SECTION = route;
    const t=document.getElementById('title');
    if(t) t.textContent = route==='dashboard' ? 'COMMAND CENTER' : route.toUpperCase().replaceAll('_',' ');
    const v=view(); if(v){ v.classList.remove('loadingLight'); v.classList.remove('fastSwitch1818'); }
    document.querySelectorAll('aside button').forEach(btn=>{
      const br=routeFromButton(btn);
      btn.classList.toggle('active', routeName(br)===route);
    });
  }
  function routeFromButton(btn){
    if(!btn) return null;
    const data=btn.getAttribute('data-route'); if(data) return data;
    const onclick=btn.getAttribute('onclick')||'';
    const m=onclick.match(/show\(['"]([^'"]+)['"]\)/); if(m) return m[1];
    const txt=(btn.textContent||'').trim().toLowerCase();
    if(txt==='command center' || txt==='refresh live data' || txt==='refresh commands') return 'dashboard';
    if(txt==='cctv security' || txt==='open full cctv section' || txt==='open full cctv') return 'cctv';
    if(txt==='alerts' || txt==='active alerts') return 'alerts';
    return null;
  }

  async function apiDirect(path, fallback, timeoutMs){
    timeoutMs = timeoutMs || 3500;
    let timer;
    const timeout = new Promise(resolve=>{ timer=setTimeout(()=>resolve(fallback), timeoutMs); });
    try{
      if(typeof api !== 'function') return fallback;
      const result = await Promise.race([api(path), timeout]);
      clearTimeout(timer);
      return result == null ? fallback : result;
    }catch(e){ clearTimeout(timer); return fallback; }
  }
  function stopKnownTimers(){
    const names=['DPN_PERF_COUNTER_TIMER','DPN_V183_TIMER','DPN_V184_HEADER_TIMER','DPN_V1812_HEADER_TIMER','DPN_V1831_DASH_TIMER'];
    for(const n of names){ try{ if(window[n]){ clearInterval(window[n]); window[n]=null; } }catch(e){} }
    try{ if(typeof DPN_RT_V181!=='undefined' && DPN_RT_V181.timer){ clearInterval(DPN_RT_V181.timer); DPN_RT_V181.timer=null; } }catch(e){}
    try{ if(typeof dpnRealtimeTimer!=='undefined' && dpnRealtimeTimer){ clearInterval(dpnRealtimeTimer); dpnRealtimeTimer=null; } }catch(e){}
    try{ if(typeof DPN_V1817!=='undefined' && DPN_V1817.dashTimer){ clearInterval(DPN_V1817.dashTimer); DPN_V1817.dashTimer=null; } }catch(e){}
  }

  function openAlerts(rows){
    rows=(rows||[]).filter(a=>String(a.status||'Open').toLowerCase()!=='closed');
    try{ if(typeof dedupeCommandAlertsV1823==='function') return dedupeCommandAlertsV1823(rows); }catch(e){}
    const seen=new Set(), out=[];
    rows.forEach(a=>{ const key=String((a.source||'')+'|'+(a.title||'')+'|'+(a.severity||'')).toLowerCase(); if(!seen.has(key)){ seen.add(key); out.push(a); } });
    return out;
  }
  function dedupeServers(rows){
    try{ if(typeof dedupeServersV1823==='function') return dedupeServersV1823(rows||[]); }catch(e){}
    return rows||[];
  }
  function renderServerCard(s){ try{ if(typeof serverStatusCard==='function') return serverStatusCard(s); }catch(e){} return `<div class="serverCard1818"><b>${safeEsc(s.name||'Server')}</b><p>${safeBadge(s.status||s.power_state||'Unknown')}</p></div>`; }
  function renderDoorCard(d){ try{ if(typeof commandDoorCard==='function') return commandDoorCard(d); }catch(e){} return `<div class="ccDoorRow"><div><b>${safeEsc(d.name||'Door')}</b><small>${safeClearance(d.clearance_required||'Green')}</small></div><div>${safeBadge(d.state||d.status||'Unknown')}</div></div>`; }
  function renderCamCard(c){ try{ if(typeof commandCctvCardV1817==='function') return commandCctvCardV1817(c); }catch(e){} try{ if(typeof commandCctvCard==='function') return commandCctvCard(c); }catch(e){} return `<div class="ccCamTileV1817"><div class="ccCamPlaceholder"><b>CCTV</b><small>${safeEsc(c.location||'No location')}</small></div><div class="ccCamMeta"><b>${safeEsc(c.name||'Camera')}</b>${safeBadge(c.status||'Unknown')}</div><p><b>Recording:</b> ${safeEsc(c.recording||'Unknown')}<br><b>Motion:</b> ${safeEsc(c.motion_status||'Clear')}</p></div>`; }
  function renderPendingRow(c){ try{ if(typeof pendingCommandRowV1817==='function') return pendingCommandRowV1817(c); }catch(e){} return `<tr><td>#${safeEsc(c.id)}</td><td>${safeEsc(c.server_name||c.server_id||'')}</td><td>${safeEsc(c.agent_id||'')}</td><td>${safeBadge(c.command||'')}</td><td>${safeBadge(c.status||'Pending')}</td><td>${safeEsc(c.issued_by||'')}</td><td>${safeEsc(c.created||'')}</td><td><button class="danger" onclick="cancelAgentCommandV1817&&cancelAgentCommandV1817(${Number(c.id)})">Cancel</button></td></tr>`; }

  function renderDashboard(summary,pending,cams){
    const v=view(); if(!v) return;
    summary=summary||{}; const k=summary.kpis||{};
    const servers=dedupeServers(summary.servers||[]), doors=summary.doors||[], agents=summary.agents||[], alerts=openAlerts(summary.alerts||[]);
    cams = Array.isArray(cams) ? cams : [];
    const onlineCams = cams.filter(c=>/online|active/i.test(String(c.status||''))).length;
    v.innerHTML=`${safeClearanceCards()}
      <div class="executiveStatusBar card"><div><b>Command Center:</b> Real-Time</div><div><b>Servers:</b> ${safeEsc(k.servers_online||0)}/${safeEsc(k.servers||servers.length)}</div><div><b>Agents:</b> ${safeEsc(k.agents_online||0)}/${safeEsc(k.agents||agents.length)}</div><div><b>CCTV:</b> ${onlineCams}/${cams.length}</div><div><b>Alerts:</b> ${alerts.length}</div><div><button onclick="commandCenterDashboardV1833(true)">Refresh Live Data</button></div></div>
      <div class="grid">${safeKpi('Servers',k.servers||servers.length,'warn')}${safeKpi('Live Agents',k.agents||agents.length,'good')}${safeKpi('RFID Doors',k.doors||doors.length)}${safeKpi('CCTV Cameras',cams.length,'purple')}${safeKpi('Open Alerts',alerts.length,'bad')}${safeKpi('Unread Email',k.email_unread||0)}</div>
      <div class="commandCenterGrid commandCenterV1817 commandCenterV1833">
        <div class="card commandWide"><div class="sectionTitle"><h3>Real-Time Server Dashboard</h3><button onclick="monitorCheck()">Run System Check</button></div><div class="ccServerGrid">${servers.map(renderServerCard).join('')||'<p>No servers configured.</p>'}</div></div>
        <div class="card commandWide"><div class="sectionTitle"><h3>CCTV Command Center</h3><button onclick="show('cctv')">Open Full CCTV Section</button></div><div class="ccCctvGrid ccCctvGridV1817">${cams.map(renderCamCard).join('')||'<p>No CCTV cameras configured. Add cameras in CCTV Security.</p>'}</div></div>
        <div class="card commandWide"><div class="sectionTitle"><h3>Queued Agent Commands</h3><button onclick="commandCenterDashboardV1833(true)">Refresh Commands</button></div><div class="tableWrap"><table><thead><tr><th>ID</th><th>Server</th><th>Agent</th><th>Command</th><th>Status</th><th>Issued By</th><th>Queued</th><th>Cancel</th></tr></thead><tbody>${(pending||[]).map(renderPendingRow).join('')||'<tr><td colspan="8">No queued agent commands.</td></tr>'}</tbody></table></div></div>
        <div class="card"><h3>Door Control Center</h3><div class="ccDoorList">${doors.map(renderDoorCard).join('')||'<p>No doors configured.</p>'}</div></div>
        <div class="card"><h3>Executive Operations</h3><div class="commandButtons"><button class="danger" onclick="ceoLockdown()">CEO Full Lockdown</button><button onclick="ceoCodePurple()">Code Purple WAN Isolation</button><button onclick="allCctv('record_on')">Enable All CCTV Recording</button><button onclick="backup()">Export Backup</button></div></div>
        <div class="card"><h3>Active Alerts</h3>${safeTable(alerts.slice(0,8),['source','severity','title','status','created'],'')}</div>
      </div>`;
  }
  async function loadDashboard(force, reuseShell){
    const ticket=++navTicket; setCurrent('dashboard'); stopKnownTimers();
    if(!reuseShell && cache.summary){ renderDashboard(cache.summary, cache.pending, cache.cameras||[]); }
    else if(!reuseShell && !cache.summary){ const v=view(); if(v) v.innerHTML=`${safeClearanceCards()}<div class="executiveStatusBar card"><div><b>Command Center:</b> Loading live data...</div></div><div class="grid">${safeKpi('Servers','Loading...','warn')}${safeKpi('Live Agents','Loading...','good')}${safeKpi('CCTV Cameras','Loading...','purple')}${safeKpi('Open Alerts','Loading...','bad')}</div>`; }
    const stamp=(force?'?force=1&':'?')+'v1833='+Date.now();
    const [summary,pending,cams]=await Promise.all([
      apiDirect('/realtime/dashboard'+stamp,{kpis:{},servers:[],doors:[],agents:[],alerts:[],cctv_cameras:[]},4500),
      apiDirect('/agent_commands/pending?v1833='+Date.now(),[],3000),
      apiDirect('/cctv_cameras?v1833='+Date.now(),[],3000)
    ]);
    if(ticket!==navTicket || currentRoute()!=='dashboard') return;
    cache.summary=summary; cache.pending=Array.isArray(pending)?pending:[]; cache.cameras=Array.isArray(cams)?cams:[]; cache.loadedAt=Date.now();
    renderDashboard(cache.summary, cache.pending, cache.cameras);
  }

  function renderCctv(cams,events){
    const v=view(); if(!v) return;
    cams=Array.isArray(cams)?cams:[]; events=Array.isArray(events)?events:[];
    const cards=cams.map(c=>`<div class="card cam"><div class="sectionTitle"><b>${safeEsc(c.name)}</b>${safeClearance(c.clearance_required)}</div><div class="cameraView">NO LIVE VIDEO<br><small>${safeEsc(c.stream_url||'Configure RTSP/HTTP stream')}</small></div><p>${safeEsc(c.location)} • Channel ${safeEsc(c.nvr_channel)} • ${safeBadge(c.status)} • Recording: ${safeBadge(c.recording)}</p><button onclick="cctvCommand(${Number(c.id)},'record_on')">Record On</button><button onclick="cctvCommand(${Number(c.id)},'record_off')">Record Off</button><button onclick="cctvCommand(${Number(c.id)},'enable')">Enable</button><button class="danger" onclick="cctvCommand(${Number(c.id)},'disable')">Disable</button><button class="danger" onclick="removeCctv(${Number(c.id)},'${safeEsc(c.name)}')">Remove Camera</button></div>`).join('');
    v.innerHTML=`<h3>CCTV Security System</h3><div class="grid">${cards||'<div class="card"><p>No CCTV cameras configured.</p></div>'}</div><h3>Add Camera / NVR Channel</h3><div class="form"><input id="name" placeholder="Camera Name"><input id="location" placeholder="Location"><input id="stream_url" placeholder="RTSP/HTTP Stream URL"><input id="nvr_channel" placeholder="NVR Channel"><input id="status" value="Online"><input id="recording" value="Enabled"><input id="motion_status" value="Clear">${safeSelect('clearance_required','Red')}<input id="notes" placeholder="Notes"></div><button onclick="addCctv()">Add CCTV Camera</button><h3>CCTV Camera Records</h3>${safeTable(cams,['id','name','location','nvr_channel','status','recording','clearance_required'],'cctvDelete')}<h3>CCTV Events</h3>${safeTable(events,['camera_id','event_type','severity','message','clip_url','status','created'],'')}`;
  }
  async function loadCctv(reuseShell){
    const ticket=++navTicket; setCurrent('cctv'); stopKnownTimers();
    if(!reuseShell && cache.cameras) renderCctv(cache.cameras, cache.cctvEvents||[]);
    else if(!reuseShell){ const v=view(); if(v) v.innerHTML='<h3>CCTV Security System</h3><div class="card"><p>Loading CCTV cameras...</p></div>'; }
    const [cams,events]=await Promise.all([apiDirect('/cctv_cameras?v1833='+Date.now(),[],3500), apiDirect('/cctv_events?v1833='+Date.now(),[],3500)]);
    if(ticket!==navTicket || currentRoute()!=='cctv') return;
    cache.cameras=Array.isArray(cams)?cams:[]; cache.cctvEvents=Array.isArray(events)?events:[];
    renderCctv(cache.cameras, cache.cctvEvents);
  }
  async function loadAlerts(reuseShell){
    const ticket=++navTicket; setCurrent('alerts'); stopKnownTimers();
    if(!reuseShell && cache.alerts){ renderAlerts(cache.alerts); }
    else if(!reuseShell){ const v=view(); if(v) v.innerHTML='<h3>Alerts</h3><div class="card"><p>Loading alerts...</p></div>'; }
    const rows=await apiDirect('/alerts?v1833='+Date.now(),[],3500);
    if(ticket!==navTicket || currentRoute()!=='alerts') return;
    cache.alerts=Array.isArray(rows)?rows:[]; renderAlerts(cache.alerts);
  }
  function renderAlerts(rows){ const v=view(); if(v) v.innerHTML=`<h3>Alerts</h3>${safeTable(rows||[],['source','severity','title','message','status','clearance_required','created'],'')}`; }

  async function stableShow(name, force){
    const route=routeName(name);
    if(route==='dashboard') return loadDashboard(!!force, false);
    if(route==='cctv') return loadCctv(false);
    if(route==='alerts') return loadAlerts(false);
    stopKnownTimers();
    const v=view(); if(v){ v.classList.remove('loadingLight'); v.classList.remove('fastSwitch1818'); }
    if(typeof baseShow==='function') return baseShow(name);
  }

  async function refreshTarget(){
    const route=currentRoute();
    if(route==='dashboard') return loadDashboard(true, true);
    if(route==='cctv') return loadCctv(true);
    if(route==='alerts') return loadAlerts(true);
    if(typeof baseShow==='function') return baseShow(route);
  }

  window.commandCenterDashboardV1833 = function(force){ return loadDashboard(!!force, false); };
  window.commandCenterDashboard = window.commandCenterDashboardV1833;
  window.commandCenterDashboardV1817 = window.commandCenterDashboardV1833;
  try{ commandCenterDashboard = window.commandCenterDashboardV1833; }catch(e){}
  try{ commandCenterDashboardV1817 = window.commandCenterDashboardV1833; }catch(e){}
  window.show = stableShow;
  try{ show = stableShow; }catch(e){}
  window.refreshAll = refreshTarget;
  try{ refreshAll = refreshTarget; }catch(e){}

  cctvCommand = async function(id, command){
    if(typeof api==='function') await api('/cctv/'+Number(id)+'/command',{method:'POST',body:JSON.stringify({command})}).catch(async e=>{ throw e; });
    if(typeof toast==='function') toast('CCTV '+command+' sent');
    cache.cameras=null; cache.cctvEvents=null; cache.summary=null;
    return refreshTarget();
  };
  allCctv = async function(command){
    const cams = await apiDirect('/cctv_cameras?v1833='+Date.now(), [], 3500);
    if(typeof api==='function'){
      for(const c of (Array.isArray(cams)?cams:[])){ await api('/cctv/'+Number(c.id)+'/command',{method:'POST',body:JSON.stringify({command})}).catch(()=>{}); }
    }
    if(typeof toast==='function') toast('All CCTV command complete');
    cache.cameras=null; cache.cctvEvents=null; cache.summary=null;
    return refreshTarget();
  };

  document.addEventListener('click', function(ev){
    const btn=ev.target && ev.target.closest ? ev.target.closest('button') : null;
    if(!btn) return;
    const route=routeFromButton(btn);
    if(!isFastRoute(route)) return;
    ev.preventDefault(); ev.stopPropagation(); if(ev.stopImmediatePropagation) ev.stopImmediatePropagation();
    stableShow(route, /refresh/i.test(btn.textContent||''));
  }, true);

  // Hard remove opacity flicker from older patches.
  const style=document.createElement('style');
  style.textContent='.loadingLight,.fastSwitch1818{opacity:1!important;transition:none!important} #view{transition:none!important}';
  document.head.appendChild(style);
  stopKnownTimers();
  console.log('DPN v18.33 stable no-flicker CCTV match fix loaded');
})();
