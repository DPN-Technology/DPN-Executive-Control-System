/* DPN ECS v18.39 - Alert Clear + Original Integrations Layout + Command Center Server Control
   - Keeps the original Integrations/Hooks section structure and adds WatchTower as a normal DPN card.
   - Hard-clears numbered section alert badges and backend attention flags.
   - Adds a Command Center server fleet control panel beside the server heartbeat cards.
*/
(function(){
  'use strict';
  if(window.DPN_V1839_LOADED) return;
  window.DPN_V1839_LOADED=true;

  const $q=(s)=>document.querySelector(s);
  const $$=(s)=>Array.from(document.querySelectorAll(s));
  const H=(v)=> (typeof esc==='function' ? esc(v) : String(v??'').replace(/[&<>'"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[m])));
  const B=(v,c='')=> (typeof badge==='function' ? badge(v,c) : `<span class="pill">${H(v)}</span>`);
  const C=(v)=> (typeof clearanceBadge==='function' ? clearanceBadge(v||'Green') : `<span class="pill">${H(v||'Green')}</span>`);
  const T=(rows,cols,action='')=> (typeof renderTable==='function' ? renderTable(rows||[],cols,action) : '<p>Table renderer unavailable.</p>');
  const K=(t,n,c='good')=> (typeof kpi==='function' ? kpi(t,n,c) : `<div class="card kpi"><small>${H(t)}</small><br><b>${H(n)}</b></div>`);
  const say=(m)=> (typeof toast==='function' ? toast(m) : console.log(m));
  function routeName(name){return String(name||'').toLowerCase().replace(/[\s-]+/g,'_');}
  function apiTimed(path,opts={},ms=9000){
    const req=(typeof api==='function') ? api(path,opts) : Promise.reject(new Error('API helper unavailable'));
    let timer; return Promise.race([req,new Promise((_,rej)=>{timer=setTimeout(()=>rej(new Error('Timed out: '+path)),ms);})]).finally(()=>clearTimeout(timer));
  }
  function setCurrent(route){
    try{ current=route; }catch(e){}
    window.current=route;
    const title=$q('#title'); if(title) title.textContent=route==='dashboard'?'COMMAND CENTER':route.replaceAll('_',' ').toUpperCase();
    $$('aside button').forEach(btn=>{
      let r=btn.dataset.route||'';
      if(!r){ const m=(btn.getAttribute('onclick')||'').match(/show\(['"]([^'"]+)['"]\)/); if(m) r=m[1]; }
      btn.classList.toggle('active', routeName(r)===route || (route==='dashboard' && /command center/i.test(btn.textContent||'')));
    });
  }

  const CLEARABLE={dashboard:'Command Center',servers:'Servers & Systems',agent_hosts:'Monitoring Agents',integrations:'Integrations / Hooks',doors:'RFID Doors',users:'Users / Clearances',rfid_cards:'RFID Cards',clearance_matrix:'Clearance Matrix',inventory:'Inventory',email:'Company Email',cctv:'CCTV Security',alerts:'Alerts',door_events:'Door Events',webhook_events:'Webhook Events',audit_logs:'Audit Logs'};
  const NAV_MAP=[['dashboard',['command center']],['servers',['servers','systems']],['agent_hosts',['monitoring agents']],['integrations',['integrations','hooks']],['doors',['rfid doors']],['users',['users','clearances']],['rfid_cards',['rfid cards']],['clearance_matrix',['clearance matrix']],['inventory',['inventory']],['email',['company email']],['cctv',['cctv security','cctv']],['alerts',['alerts']],['door_events',['door events']],['webhook_events',['webhook events']],['audit_logs',['audit logs']]];
  function navKeyFromButton(btn){
    try{ if(typeof navKeyFromButtonV1410==='function') return navKeyFromButtonV1410(btn); }catch(e){}
    const txt=String(btn?.dataset?.label||btn?.textContent||'').toLowerCase().replace(/\s+/g,' ').trim();
    const hit=NAV_MAP.find(([key,terms])=>terms.some(term=>txt.includes(term)));
    return hit?hit[0]:'';
  }
  function flushOldCaches(){
    try{ if(typeof PERF_V1415!=='undefined'){ PERF_V1415.counts=null; PERF_V1415.countsAt=0; PERF_V1415.headerAt=0; PERF_V1415.countsBusy=null; PERF_V1415.headerBusy=null; } }catch(e){}
    try{ if(typeof window.dpnPerfFlushCache==='function') window.dpnPerfFlushCache(); }catch(e){}
  }
  async function getCounts(){ flushOldCaches(); return await apiTimed('/section_counts?force=1&t='+Date.now(),{},7000).catch(()=>({})); }
  function ensureClearButtons(){
    const header=$q('.socHeader')||$q('header')||$q('.topbar');
    if(header && !$q('#clearNumberedAlerts1839')){
      const b=document.createElement('button'); b.id='clearNumberedAlerts1839'; b.textContent='Clear Numbered Alerts'; b.title='Clear/acknowledge all section badge counts';
      b.onclick=(ev)=>{ev.preventDefault();ev.stopPropagation();window.clearAllNumberedAlerts1839();};
      header.appendChild(b);
    }
  }
  async function repaintBadges(){
    ensureClearButtons();
    const counts=await getCounts();
    try{ if(typeof PERF_V1415!=='undefined'){ PERF_V1415.counts=counts; PERF_V1415.countsAt=Date.now(); } }catch(e){}
    $$('aside button').forEach(btn=>{
      const key=navKeyFromButton(btn); if(!key) return;
      const n=Number(counts[key]||0);
      let badgeEl=btn.querySelector('.sectionCountBadge');
      if(!badgeEl){ badgeEl=document.createElement('span'); badgeEl.className='sectionCountBadge'; btn.appendChild(badgeEl); }
      badgeEl.textContent=n>99?'99+':String(n);
      badgeEl.classList.toggle('hiddenCount',n<=0);
      btn.classList.toggle('hasSectionCount',n>0);
      let mini=btn.querySelector('.sectionClearMini1839');
      if(n>0 && CLEARABLE[key]){
        if(!mini){ mini=document.createElement('span'); mini.className='sectionClearMini1839'; mini.setAttribute('role','button'); mini.tabIndex=0; btn.appendChild(mini); }
        mini.textContent='Clear'; mini.title='Clear '+CLEARABLE[key];
        mini.onclick=(ev)=>{ev.preventDefault();ev.stopPropagation();window.clearSectionAlerts1839(key);};
      }else if(mini){ mini.remove(); }
    });
    const alertBadge=$q('#alertBadge'); if(alertBadge) alertBadge.textContent=String(Number(counts.alerts||counts.dashboard||0));
    return counts;
  }
  window.clearSectionAlerts1839=async function(key){
    key=routeName(key||window.current||'dashboard');
    if(!CLEARABLE[key]) return say('This section has no numbered alerts to clear.');
    if(!confirm('Clear/acknowledge numbered alerts for '+CLEARABLE[key]+'? Records stay in the system.')) return;
    const r=await apiTimed('/sections/'+key+'/clear',{method:'POST',body:'{}'},12000);
    say((r&&r.message)||('Cleared '+CLEARABLE[key]));
    await repaintBadges();
    try{ if(routeName(window.current||'')===key && typeof window.show==='function') await window.show(key); }catch(e){}
  };
  window.clearAllNumberedAlerts1839=async function(){
    const counts=await getCounts();
    const sections=Object.keys(CLEARABLE).filter(k=>Number(counts[k]||0)>0);
    if(!sections.length){ await repaintBadges(); return say('No numbered section alerts to clear.'); }
    if(!confirm('Clear/acknowledge all numbered section alerts?\n\n'+sections.map(k=>CLEARABLE[k]+' ('+counts[k]+')').join(', ')+'\n\nRecords stay in the system.')) return;
    const r=await apiTimed('/sections/clear_all_numbered',{method:'POST',body:JSON.stringify({sections})},20000);
    say((r&&r.message)||'Numbered alerts cleared');
    await repaintBadges();
    try{ if(typeof window.show==='function') await window.show(window.current||'dashboard'); }catch(e){}
  };
  window.clearSectionAlerts1838=window.clearSectionAlerts1839;
  window.clearSectionAlerts1837=window.clearSectionAlerts1839;
  window.clearSectionAlerts1835=window.clearSectionAlerts1839;
  window.clearSectionAlertsV1812=window.clearSectionAlerts1839;
  try{ clearSectionAlertsV1411=window.clearSectionAlerts1839; }catch(e){}

  function endpointLine(method,label,path){
    const full='/api'+String(path||'').replace(/^\/api/,'');
    return `<div class="endpointLine1839"><div><b>${H(method)}</b> <code>${H(full)}</code><br><small>${H(label)}</small></div><button onclick="copyText1839('${H(full)}')">Copy</button></div>`;
  }
  window.copyText1839=function(text){ if(navigator.clipboard) navigator.clipboard.writeText(String(text||'')).then(()=>say('Copied')).catch(()=>say(String(text||''))); else say(String(text||'')); };
  function watchTowerClassicCard(cfg){
    cfg=cfg||{}; const endpoints=cfg.endpoints||{}; const nodes=cfg.nodes||[];
    const total=Number(cfg.node_count||nodes.length||0), online=Number(cfg.online_nodes||0);
    const nodeRows=nodes.slice(0,8);
    const nodeTable=nodeRows.length?`<div class="tableWrap"><table><thead><tr><th>Node</th><th>Host</th><th>IP</th><th>Status</th><th>Last Seen</th></tr></thead><tbody>${nodeRows.map(n=>`<tr><td>${H(n.node_id)}</td><td>${H(n.hostname)}</td><td>${H(n.ip)}</td><td>${B(n.status)}</td><td>${H(n.last_seen||'Never')}</td></tr>`).join('')}</tbody></table></div>`:'<p>No WatchTower nodes have checked in yet.</p>';
    return `<h3>DPN WatchTower Bridge</h3><div class="card"><div class="sectionTitle"><div><h3>WatchTower ECS Data Bridge</h3><p>Added into the original Integrations layout. WatchTower can receive ECS live data and send live server, CCTV, RFID door, heartbeat, and alert data back to ECS.</p></div><div>${B(total?`${online}/${total} Online`:'Waiting for heartbeat')}</div></div><div class="form"><input id="wt_endpoint_1839" value="${H(endpoints.watchtower_data_push||'/api/watchtower/data')}" placeholder="WatchTower Push Endpoint"><select id="wt_status_1839"><option>Active</option><option>Maintenance</option><option>Disabled</option></select><input id="wt_notes_1839" value="DPN WatchTower live bridge for ECS data exchange" placeholder="Notes"></div><div class="inlineActions"><button onclick="saveWatchTowerIntegration1839()">Save WatchTower Bridge</button><button onclick="testWatchTowerEvent1839()">Send Test Event</button><button onclick="integrations1839(true)">Refresh WatchTower</button></div><p><b>Required Header:</b> <code>${H(cfg.agent_key_header||'X-DPN-Agent-Key')}</code> • Agent key configured: ${B(cfg.agent_key_set?'Yes':'No')}</p><div class="grid"><div class="card"><h3>Pull From ECS</h3>${endpointLine('GET','Full live ECS snapshot',endpoints.ecs_live_pull||'/api/ecs/live')}${endpointLine('GET','WatchTower live snapshot alias',endpoints.watchtower_live_pull||'/api/watchtower/live')}</div><div class="card"><h3>Push To ECS</h3>${endpointLine('POST','Send servers, CCTV, doors, alerts, and node data',endpoints.watchtower_data_push||'/api/watchtower/data')}${endpointLine('POST','Heartbeat-only check-in',endpoints.watchtower_heartbeat||'/api/watchtower/heartbeat')}${endpointLine('POST','Send WatchTower event into ECS',endpoints.watchtower_event||'/api/watchtower/event')}</div></div><h3>WatchTower Nodes</h3>${nodeTable}</div>`;
  }
  window.saveWatchTowerIntegration1839=async function(){
    const endpoint=$q('#wt_endpoint_1839')?.value||'/api/watchtower/data';
    const status=$q('#wt_status_1839')?.value||'Active';
    const notes=$q('#wt_notes_1839')?.value||'DPN WatchTower live bridge for ECS data exchange';
    const r=await apiTimed('/watchtower/register-integration',{method:'POST',body:JSON.stringify({endpoint,status,notes})},10000);
    say((r&&r.message)||'WatchTower bridge saved'); await integrations1839(true);
  };
  window.testWatchTowerEvent1839=async function(){
    const r=await apiTimed('/watchtower/test-event',{method:'POST',body:JSON.stringify({severity:'High',title:'DPN WatchTower Integration Test',message:'Test event from ECS Integrations section'})},10000);
    say((r&&r.message)||'WatchTower test event sent'); await integrations1839(true); await repaintBadges();
  };
  window.integrations1839=async function(force=false){
    setCurrent('integrations');
    const view=$q('#view'); if(view && force) view.classList.add('dpnUpdating1839');
    try{
      const [ints,rules,cmds,cfg]=await Promise.all([
        apiTimed('/integrations'+(force?'?t='+Date.now():''),{},8000).catch(()=>[]),
        apiTimed('/webhook_rules'+(force?'?t='+Date.now():''),{},8000).catch(()=>[]),
        apiTimed('/agent_commands'+(force?'?t='+Date.now():''),{},8000).catch(()=>[]),
        apiTimed('/watchtower/config'+(force?'?t='+Date.now():''),{},8000).catch(e=>({error:e.message,nodes:[],endpoints:{}}))
      ]);
      if(view) view.innerHTML=`<h3>Advanced Webhook Receiver</h3><div class="card"><p>Send POST alerts to <b>/api/webhook/SOURCE</b> with header <b>X-DPN-Agent-Key</b>. Critical/High events become alerts automatically.</p><pre>{"type":"ups","severity":"Critical","title":"UPS Battery Low","message":"Runtime under threshold"}</pre></div>${watchTowerClassicCard(cfg)}<h3>Webhook Rules</h3>${T(rules,['name','source','event_type','min_severity','action','enabled','created'],'delete')}<h3>Integrations</h3>${T(ints,['name','type','endpoint','api_key','status','notes','created'],'')}<h3>Queued Agent Commands</h3>${T(cmds,['agent_id','server_id','command','status','issued_by','result','created','completed'],'')}`;
      if(cfg&&cfg.error) say('WatchTower config warning: '+cfg.error);
      await repaintBadges();
    }catch(e){ if(view) view.innerHTML=`<div class="card bad"><h3>Integrations failed to load</h3><p>${H(e.message||e)}</p></div>`; }
    finally{ if(view) view.classList.remove('dpnUpdating1839'); }
  };

  const dashState={data:null,busy:null};
  function liveDot(row){return `<span class="liveDot1839 ${Number(row.heartbeat_active)?'on':''}"></span>`;}
  function metricGrid(s){return `<div class="metricGrid1818"><div><b>${Number(s.cpu||0).toFixed(0)}%</b><span>CPU</span></div><div><b>${Number(s.ram||0).toFixed(0)}%</b><span>RAM</span></div><div><b>${Number(s.disk||0).toFixed(0)}%</b><span>Disk</span></div><div><b>${Number(s.latency_ms||0).toFixed(0)}ms</b><span>Ping</span></div></div>`;}
  function serverControlCard(s){
    return `<div class="card serverCard1839 ${Number(s.heartbeat_active)?'online':'offline'}"><div class="sectionTitle"><b>${liveDot(s)} ${H(s.name||'Server')}</b>${C(s.clearance_required||'Red')}</div><p><b>Status:</b> ${B(s.status||'Offline')} <b>Power:</b> ${B(s.power_state||'Offline')}<br><b>Agent:</b> ${H(s.agent_id||'None')} • <b>Host:</b> ${H(s.host||'')}<br><small>Last heartbeat/check: ${H(s.last_seen||s.last_check||'Never')}</small></p>${metricGrid(s)}<div class="inlineActions serverControls1839"><button onclick="serverPower1839(${Number(s.id)},'status')">Status</button><button onclick="serverPower1839(${Number(s.id)},'start')">Start</button><button onclick="serverPower1839(${Number(s.id)},'restart')">Restart</button><button class="danger" onclick="serverPower1839(${Number(s.id)},'shutdown')">Shutdown</button><button onclick="serverPower1839(${Number(s.id)},'isolate_wan')">Isolate WAN</button><button onclick="serverPower1839(${Number(s.id)},'restore_wan')">Restore WAN</button></div></div>`;
  }
  function serverFleetPanel(servers){
    const online=servers.filter(s=>Number(s.heartbeat_active)).length;
    return `<div class="card serverFleetPanel1839"><div class="sectionTitle"><div><h3>All Server Control Panel</h3><p>Control all monitored servers from Command Center without leaving this page. Commands queue to each server agent.</p></div>${B(`${online}/${servers.length} Heartbeats`)}</div><div class="commandButtons"><button onclick="serverPowerAll1839('status')">Status All</button><button onclick="serverPowerAll1839('start')">Start All</button><button onclick="serverPowerAll1839('restart')">Restart All</button><button class="danger" onclick="serverPowerAll1839('shutdown')">Shutdown All</button><button onclick="serverPowerAll1839('isolate_wan')">Isolate WAN All</button><button onclick="serverPowerAll1839('restore_wan')">Restore WAN All</button><button onclick="dashboard1839(true)">Refresh Servers</button></div><div id="serverFleetResult1839" class="muted"></div></div>`;
  }
  function cctvCompact(c){return `<div class="card camCard1839 ${Number(c.heartbeat_active)?'online':'offline'}"><div class="sectionTitle"><b>${liveDot(c)} ${H(c.name||'Camera')}</b>${B(c.status||'Offline')}</div><p><b>Location:</b> ${H(c.location||'')}<br><b>Recording:</b> ${B(c.recording||'Disabled')} • <b>Motion:</b> ${H(c.motion_status||'Unknown')}</p><div class="inlineActions"><button onclick="cctvCommand1836(${Number(c.id)},'record_on')">Record</button><button onclick="cctvCommand1836(${Number(c.id)},'snapshot')">Snapshot</button><button class="danger" onclick="cctvCommand1836(${Number(c.id)},'record_off')">Stop</button></div></div>`;}
  function doorCompact(d){return `<div class="card doorCard1839 ${Number(d.heartbeat_active)?'online':'offline'}"><div class="sectionTitle"><b>${liveDot(d)} ${H(d.name||'Door')}</b>${B(d.status||'Offline')}</div><p><b>State:</b> ${B(d.state||'Locked')}<br><b>Auto-lock:</b> ${Number(d.auto_lock_enabled)?H((d.auto_lock_seconds||5)+' sec'):'Off'}<br><small>${H(d.last_event||'No event')}</small></p><div class="inlineActions"><button onclick="doorCommand1836(${Number(d.id)},'unlock')">Unlock</button><button onclick="doorCommand1836(${Number(d.id)},'lock')">Lock</button><button onclick="doorCommand1836(${Number(d.id)},'secure')">Secure</button></div></div>`;}
  function alertTable(rows){const open=(rows||[]).filter(a=>String(a.status||'Open').toLowerCase()!=='closed'); return open.length?T(open.slice(0,12),['source','severity','title','status','created'],''):'<p>No active alerts.</p>';}
  async function loadDashboard(force=false){
    if(dashState.busy) return dashState.busy;
    dashState.busy=(async()=>{
      const d=await apiTimed('/realtime/dashboard'+(force?'?force=1&t='+Date.now():''),{},8000).catch(()=>dashState.data||{kpis:{},servers:[],doors:[],cctv_cameras:[],alerts:[]});
      dashState.data=d; renderDashboard(); dashState.busy=null; await repaintBadges(); return d;
    })();
    return dashState.busy;
  }
  function renderDashboard(){
    const d=dashState.data||{kpis:{},servers:[],doors:[],cctv_cameras:[],alerts:[]}; const k=d.kpis||{};
    const servers=d.servers||[], doors=d.doors||[], cams=d.cctv_cameras||[], alerts=d.alerts||[];
    const view=$q('#view'); if(!view) return;
    view.innerHTML=`${typeof clearanceCards==='function'?clearanceCards():''}<div class="rtLiveBar"><span class="livePulse"></span><b>DPN ECS v18.39 Command Center</b><span>Server control • heartbeat-based live status • ${H(d.time||'')}</span><button onclick="dashboard1839(true)">Refresh Live</button></div><div class="grid">${K('Servers Online',`${k.servers_online||0}/${k.servers||servers.length}`,'warn')}${K('Doors Online',`${k.doors_online||doors.filter(x=>x.heartbeat_active).length}/${k.doors||doors.length}`,'good')}${K('CCTV Online',`${k.cctv_online||cams.filter(x=>x.heartbeat_active).length}/${k.cctv||cams.length}`,'purple')}${K('Open Alerts',k.open_alerts||alerts.length,'bad')}</div><div class="commandCenterGrid commandCenterGrid1839"><div class="card commandWide"><div class="sectionTitle"><h3>Servers & Systems Heartbeats</h3><button onclick="show('servers')">Open Server Manager</button></div>${serverFleetPanel(servers)}<div class="ccServerGrid">${servers.map(serverControlCard).join('')||'<p>No systems configured.</p>'}</div></div><div class="card commandWide"><div class="sectionTitle"><h3>CCTV Control</h3><div><button onclick="show('cctv')">Open CCTV Section</button><button onclick="allCctv1836('record_on')">Record All</button><button class="danger" onclick="allCctv1836('record_off')">Stop All</button></div></div><div class="ccCctvGrid1818">${cams.map(cctvCompact).join('')||'<p>No CCTV cameras configured.</p>'}</div></div><div class="card commandWide"><div class="sectionTitle"><h3>RFID Door Control</h3><div><button onclick="show('doors')">Edit Doors</button><button onclick="show('rfid_cards')">RFID Cards</button></div></div><div class="ccServerGrid">${doors.map(doorCompact).join('')||'<p>No RFID doors configured.</p>'}</div></div><div class="card"><h3>WatchTower Integration</h3><p>DPN WatchTower can pull <b>/api/ecs/live</b> and send data to <b>/api/watchtower/data</b> using <b>X-DPN-Agent-Key</b>.</p><button onclick="show('integrations')">Open Integrations</button></div><div class="card commandWide"><div class="sectionTitle"><h3>Active Alerts</h3><button onclick="clearSectionAlerts1839('alerts')">Clear Alerts</button></div>${alertTable(alerts)}</div></div>`;
  }
  window.dashboard1839=async function(force=false){ setCurrent('dashboard'); if(dashState.data && !force) renderDashboard(); else $q('#view').innerHTML='<div class="card"><h2>Opening Command Center...</h2><p>Loading server controls and live heartbeat data.</p></div>'; return loadDashboard(force); };
  window.serverPower1839=async function(id,command){
    if(!confirm(command.toUpperCase()+' server? This queues a command to the monitored-system client.')) return;
    const btn=document.activeElement; if(btn&&btn.tagName==='BUTTON'){btn.disabled=true;btn.dataset.oldText=btn.textContent;btn.textContent='Queued...';}
    try{ const r=await apiTimed('/servers/'+id+'/power',{method:'POST',body:JSON.stringify({command})},9000); say((r&&r.message)||'Server command queued'); await loadDashboard(true); }
    catch(e){ say('Server command failed: '+(e.message||e)); }
    finally{ if(btn&&btn.tagName==='BUTTON'){btn.disabled=false;btn.textContent=btn.dataset.oldText||btn.textContent;} }
  };
  window.serverPowerAll1839=async function(command){
    if(!confirm(command.toUpperCase()+' ALL servers? This queues a command for every configured monitored server.')) return;
    const result=$q('#serverFleetResult1839'); if(result) result.textContent='Queueing '+command+' for all servers...';
    try{ const r=await apiTimed('/servers/power_all',{method:'POST',body:JSON.stringify({command})},20000); if(result) result.textContent=(r&&r.message)||'Server fleet command queued'; say((r&&r.message)||'Server fleet command queued'); await loadDashboard(true); }
    catch(e){ if(result) result.textContent='Failed: '+(e.message||e); say('Server fleet command failed: '+(e.message||e)); }
  };

  const baseShow=window.show || (typeof show==='function'?show:null);
  window.show=async function(name){
    const route=routeName(name||'dashboard');
    if(route==='dashboard'||route==='command_center') return window.dashboard1839(false);
    if(route==='integrations') return window.integrations1839(false);
    const result=baseShow?await baseShow(name):undefined;
    await repaintBadges().catch(()=>{});
    return result;
  };
  try{ show=window.show; }catch(e){}
  const baseRefresh=window.refreshAll || (typeof refreshAll==='function'?refreshAll:null);
  window.refreshAll=async function(){ const route=routeName(window.current||'dashboard'); if(route==='dashboard') return window.dashboard1839(true); if(route==='integrations') return window.integrations1839(true); const result=baseRefresh?await baseRefresh():undefined; await repaintBadges().catch(()=>{}); return result; };
  try{ refreshAll=window.refreshAll; }catch(e){}

  const style=document.createElement('style');
  style.textContent=`.liveDot1839{display:inline-block;width:10px;height:10px;border-radius:99px;margin-right:6px;background:#6b1111;box-shadow:0 0 10px #6b1111}.liveDot1839.on{background:#2cff78;box-shadow:0 0 12px #2cff78}.serverCard1839.offline,.doorCard1839.offline,.camCard1839.offline{border-color:rgba(255,60,60,.45)}.serverCard1839.online,.doorCard1839.online,.camCard1839.online{border-color:rgba(55,255,120,.35)}.serverFleetPanel1839{margin-bottom:14px;border-color:rgba(255,0,40,.35)}.serverControls1839{flex-wrap:wrap}.endpointLine1839{display:flex;align-items:center;justify-content:space-between;gap:10px;border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:9px;margin:8px 0;background:rgba(0,0,0,.16)}.endpointLine1839 code{color:#ff4b4b}#clearNumberedAlerts1839{border-color:rgba(255,40,70,.55);box-shadow:0 0 12px rgba(255,0,40,.12)}aside button{position:relative}.sectionClearMini1839{display:inline-flex;align-items:center;justify-content:center;margin-left:auto;padding:2px 6px;border:1px solid rgba(255,70,70,.5);border-radius:999px;font-size:10px;line-height:1;color:#fff;background:rgba(180,0,30,.45);cursor:pointer}.sectionClearMini1839:hover{background:rgba(255,0,40,.75)}.dpnUpdating1839{opacity:.97}`;
  document.head.appendChild(style);
  setTimeout(()=>{const brand=$q('.socBrand small'); if(brand) brand.textContent='DPN ECS Enterprise v18.39'; const side=$q('.sideLogo small'); if(side) side.textContent='ECS Enterprise v18.39'; ensureClearButtons(); repaintBadges().catch(()=>{}); $$('aside button').forEach(btn=>{const txt=(btn.textContent||'').toLowerCase(); if(txt.includes('command center')){btn.dataset.route='dashboard'; btn.onclick=()=>window.show('dashboard');} if(txt.includes('integrations')){btn.dataset.route='integrations'; btn.onclick=()=>window.show('integrations');}});},300);
  console.log('DPN v18.39 alert clear, integrations layout, server control loaded');
})();
