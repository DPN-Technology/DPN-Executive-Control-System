/* DPN ECS v18.35 - Fast Sections / No Reload Fix
   Fixes Command Center, CCTV Security, and Alerts so they switch like normal app sections.
   - No full page repaint on button commands
   - Uses cached data immediately, then refreshes in the background
   - Command Center CCTV uses the same /cctv_cameras source as the CCTV section
   - Other sections keep the existing app router
*/
(function(){
  'use strict';
  if(window.DPN_V1835_FAST_SECTIONS_LOADED) return;
  window.DPN_V1835_FAST_SECTIONS_LOADED = true;

  const q = (s)=>document.querySelector(s);
  const qa = (s)=>Array.from(document.querySelectorAll(s));
  const html = (v)=> (typeof esc==='function' ? esc(v) : String(v??'').replace(/[&<>'"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[m])));
  const pill = (v)=> (typeof badge==='function' ? badge(v) : `<span class="pill">${html(v)}</span>`);
  const clear = (v)=> (typeof clearanceBadge==='function' ? clearanceBadge(v||'Green') : `<span class="pill">${html(v||'Green')}</span>`);
  const table = (rows, cols, action='')=> (typeof renderTable==='function' ? renderTable(rows||[], cols, action) : '<p>Table unavailable.</p>');
  const say = (m)=> (typeof toast==='function' ? toast(m) : console.log(m));
  const nowText = ()=> new Date().toLocaleString();
  const time = (v)=> v ? String(v).replace('T',' ').slice(0,19) : '';

  const state = {
    route:'',
    staleMs: 15000,
    dashboard:null,
    pending:null,
    cctv:null,
    cctvEvents:null,
    alerts:null,
    busy:{dashboard:null,cctv:null,alerts:null,pending:null}
  };

  function normalizeRoute(name){
    const n=String(name||'dashboard').trim().toLowerCase().replace(/[\s-]+/g,'_');
    if(['command','command_center','commandcenter','home','main','dashboard'].includes(n)) return 'dashboard';
    if(['cctv','cctv_security','security_cameras','cameras','camera'].includes(n)) return 'cctv';
    if(['alerts','active_alerts','alert'].includes(n)) return 'alerts';
    return n;
  }
  function setRoute(route){
    try{ current = route; }catch(e){}
    window.current = route;
    state.route = route;
    const title=q('#title');
    if(title) title.textContent = route==='dashboard' ? 'COMMAND CENTER' : route.replaceAll('_',' ').toUpperCase();
    qa('aside button').forEach(btn=>{
      let r=btn.getAttribute('data-route')||'';
      if(!r){ const m=(btn.getAttribute('onclick')||'').match(/show\(['"]([^'"]+)['"]\)/); if(m) r=m[1]; }
      btn.classList.toggle('active', normalizeRoute(r)===route);
    });
  }
  function stopOldTimers(){
    try{ if(window.DPN_V1817 && window.DPN_V1817.dashTimer){ clearInterval(window.DPN_V1817.dashTimer); window.DPN_V1817.dashTimer=null; } }catch(e){}
    try{ if(window.DPN_V1831_DASH_TIMER){ clearInterval(window.DPN_V1831_DASH_TIMER); window.DPN_V1831_DASH_TIMER=null; } }catch(e){}
  }
  function apiTimed(path, opts={}, ms=5500){
    const p = (typeof api==='function') ? api(path, opts) : Promise.reject(new Error('API helper unavailable'));
    let t;
    const timeout = new Promise((_,reject)=>{ t=setTimeout(()=>reject(new Error('Timed out loading '+path)), ms); });
    return Promise.race([p, timeout]).finally(()=>clearTimeout(t));
  }
  function fresh(obj){ return obj && obj.at && (Date.now()-obj.at)<state.staleMs; }
  function markUpdating(id, on){ const el=q(id); if(el) el.classList.toggle('dpnUpdating1835', !!on); }

  function serverCard(s){
    const cpu=Number(s.cpu||0), ram=Number(s.ram||0), disk=Number(s.disk||0), ping=Number(s.latency_ms||s.ping_ms||0);
    return `<div class="serverCard1818" data-server-id="${Number(s.id)||0}"><div class="ccCamMeta"><b>${html(s.name||'Server')}</b>${pill(s.status||s.power_state||'Unknown')}</div><small>${html(s.host||'')} • Agent: ${html(s.agent_id||s.name||'')}</small><div class="metricGrid1818"><div><b>${cpu.toFixed(0)}%</b><span>CPU</span></div><div><b>${ram.toFixed(0)}%</b><span>RAM</span></div><div><b>${disk.toFixed(0)}%</b><span>Disk</span></div><div><b>${ping.toFixed(0)}ms</b><span>Ping</span></div></div><p><b>Power:</b> ${html(s.power_state||'Running')}<br><b>Last Check:</b> ${html(time(s.last_check||s.last_seen))}</p><div class="inlineActions"><button onclick="serverPower1835(${Number(s.id)},'restart')">Restart</button><button class="danger" onclick="serverPower1835(${Number(s.id)},'shutdown')">Shutdown</button><button onclick="serverPower1835(${Number(s.id)},'isolate_wan')">Isolate WAN</button><button onclick="serverPower1835(${Number(s.id)},'restore_wan')">Restore WAN</button></div></div>`;
  }
  function commandCamCard(c){
    const stream = c.stream_url || '';
    const visual = stream ? `<iframe class="ccCamFrame1818" src="${html(stream)}" loading="lazy"></iframe>` : `<div class="ccCamPlaceholder1818"><b>LIVE CCTV</b><small>${html(c.location||'No stream URL set')}</small></div>`;
    return `<div class="ccCamTile1818" data-cam-id="${Number(c.id)||0}">${visual}<div class="ccCamMeta"><b>${html(c.name||'Camera')}</b>${pill(c.status||'Unknown')}</div><p><b>Recording:</b> <span data-cam-field="recording">${html(c.recording||'Disabled')}</span><br><b>Motion:</b> ${html(c.motion_status||'Clear')}<br><b>Last:</b> <span data-cam-field="last_event">${html(c.last_event||'No recent event')}</span></p><div class="inlineActions"><button onclick="cctvCommand1835(${Number(c.id)},'snapshot')">Snapshot</button><button onclick="cctvCommand1835(${Number(c.id)},'record_on')">Record On</button><button onclick="cctvCommand1835(${Number(c.id)},'record_off')">Record Off</button><button class="danger" onclick="cctvCommand1835(${Number(c.id)},'disable')">Disable</button></div></div>`;
  }
  function cctvCard(c){
    return `<div class="card cam" data-cam-id="${Number(c.id)||0}"><div class="sectionTitle"><b>${html(c.name||'Camera')}</b>${clear(c.clearance_required||'Red')}</div><div class="cameraView">NO LIVE VIDEO<br><small>${html(c.stream_url||'Configure RTSP/HTTP stream')}</small></div><p>${html(c.location||'Unassigned')} • Channel ${html(c.nvr_channel||'')} • ${pill(c.status||'Unknown')} • Recording: <span data-cam-field="recording">${pill(c.recording||'Disabled')}</span><br><small>Last: <span data-cam-field="last_event">${html(c.last_event||'')}</span></small></p><button onclick="cctvCommand1835(${Number(c.id)},'record_on')">Record On</button><button onclick="cctvCommand1835(${Number(c.id)},'record_off')">Record Off</button><button onclick="cctvCommand1835(${Number(c.id)},'enable')">Enable</button><button class="danger" onclick="cctvCommand1835(${Number(c.id)},'disable')">Disable</button><button class="danger" onclick="removeCctv(${Number(c.id)},'${html(c.name||'Camera')}')">Remove Camera</button></div>`;
  }
  function pendingRow(c){
    return `<tr><td>#${html(c.id)}</td><td>${html(c.server_name||c.server_id||'')}</td><td>${html(c.agent_id||'')}</td><td>${pill(c.command||'')}</td><td>${pill(c.status||'Pending')}</td><td>${html(c.issued_by||'')}</td><td>${html(time(c.created))}</td><td><button class="danger" onclick="cancelAgentCommand1835(${Number(c.id)})">Cancel</button></td></tr>`;
  }
  function doorCard(d){
    return `<div class="rfidDoorTile1819"><div class="ccCamMeta"><b>${html(d.name||('Door #'+d.id))}</b>${pill(d.state||d.status||'Unknown')}</div><p><b>Status:</b> ${html(d.status||'Unknown')}<br><b>Clearance:</b> ${html(d.clearance_required||'Green')}<br><b>Last:</b> ${html(d.last_event||'No recent event')}</p><div class="inlineActions"><button onclick="doorCommand1835(${Number(d.id)},'unlock')">Unlock</button><button onclick="doorCommand1835(${Number(d.id)},'lock')">Lock</button><button onclick="doorCommand1835(${Number(d.id)},'secure')">Secure</button></div></div>`;
  }
  function rfidRow(c){ return `<tr><td>${html(c.card_uid||'')}</td><td>${html(c.assigned_user_id||'')}</td><td>${clear(c.clearance||'Green')}</td><td>${pill(c.status||'Unknown')}</td><td>${html(time(c.issued))}</td></tr>`; }
  function doorEventRow(e){ return `<tr><td>${html(e.door_id||'')}</td><td>${html(e.card_uid||'')}</td><td>${pill(e.decision||'')}</td><td>${html(e.reason||'')}</td><td>${html(time(e.created))}</td></tr>`; }

  function dashboardData(){ return state.dashboard ? state.dashboard.data : {kpis:{},servers:[],agents:[],alerts:[],doors:[],rfid_cards:[],door_events:[],cctv_cameras:[]}; }
  function cctvRows(){ return state.cctv ? state.cctv.rows : (dashboardData().cctv_cameras||[]); }
  function alertRows(){ return state.alerts ? state.alerts.rows : (dashboardData().alerts||[]); }
  function openAlerts(rows){
    const arr=(rows||[]).filter(a=>String(a.status||'Open').toLowerCase()!=='closed');
    return typeof dedupeCommandAlertsV1823==='function' ? dedupeCommandAlertsV1823(arr) : arr;
  }
  function renderCommandCenter(updateOnly=false){
    const d=dashboardData();
    const k=d.kpis||{};
    const servers=(typeof dedupeServersV1823==='function'?dedupeServersV1823(d.servers||[]):(d.servers||[]));
    const cams=cctvRows();
    const alerts=openAlerts(alertRows().length?alertRows():(d.alerts||[]));
    const doors=d.doors||[];
    const rfidCards=d.rfid_cards||[];
    const doorEvents=d.door_events||[];
    const pending=state.pending ? state.pending.rows : [];
    const statusHtml=`<div><b>Command Center:</b> Fast Mode</div><div><b>Servers:</b> ${k.servers_online||0}/${k.servers||servers.length}</div><div><b>Agents:</b> ${k.agents_online||0}/${k.agents||((d.agents||[]).length)}</div><div><b>CCTV:</b> ${cams.length}</div><div><b>Alerts:</b> ${alerts.length}</div><div><button onclick="refreshCommandCenter1835()">Refresh Live Data</button></div>`;
    const kpiHtml= typeof kpi==='function' ? kpi('Servers',`${k.servers_online||0}/${k.servers||servers.length}`,'warn')+kpi('Agents',`${k.agents_online||0}/${k.agents||((d.agents||[]).length)}`,'good')+kpi('CCTV Cameras',cams.length,'purple')+kpi('RFID Cards',k.rfid_cards||rfidCards.length,'good')+kpi('Doors',doors.length)+kpi('Queued Commands',pending.length,'warn')+kpi('Open Alerts',alerts.length,'bad') : '';
    const serverHtml=servers.map(serverCard).join('') || '<p>No servers configured.</p>';
    const cctvHtml=cams.map(commandCamCard).join('') || '<p>No CCTV cameras configured. Default cameras are created on startup; refresh if this is first run.</p>';
    const doorHtml=doors.map(doorCard).join('') || '<p>No RFID doors configured.</p>';
    const rfidHtml=rfidCards.slice(0,12).map(rfidRow).join('') || '<tr><td colspan="5">No RFID cards issued.</td></tr>';
    const doorEventHtml=doorEvents.slice(0,10).map(doorEventRow).join('') || '<tr><td colspan="5">No recent RFID events.</td></tr>';
    const pendingHtml=pending.map(pendingRow).join('') || '<tr><td colspan="8">No queued agent commands.</td></tr>';
    const alertsHtml=(typeof activeAlertsTableV1823==='function' ? activeAlertsTableV1823(alerts,8) : table(alerts.slice(0,8),['source','severity','title','status','created'],''));

    const existing=q('.commandCenterGrid1835');
    if(updateOnly && existing){
      const set=(id,val)=>{ const el=q(id); if(el) el.innerHTML=val; };
      set('#dpnCcStatus1835', statusHtml); set('#dpnCcKpis1835', kpiHtml); set('#dpnCcServers1835', serverHtml); set('#dpnCcCctv1835', cctvHtml); set('#dpnCcDoors1835', doorHtml); set('#dpnCcRfid1835', rfidHtml); set('#dpnCcDoorEvents1835', doorEventHtml); set('#dpnCcPending1835', pendingHtml); set('#dpnCcAlerts1835', alertsHtml);
      return;
    }
    const view=q('#view');
    if(!view) return;
    view.innerHTML=`<div class="v1818Stamp">v18.35 fast Command Center • cached view updates without page repaint</div>
      <div id="dpnCcStatus1835" class="executiveStatusBar card">${statusHtml}</div>
      <div id="dpnCcKpis1835" class="grid">${kpiHtml}</div>
      <div class="commandCenterGrid1818 commandCenterGrid1835">
        <div class="card commandWide"><div class="sectionTitle"><h3>Real-Time Server Dashboard</h3><button onclick="monitorCheck&&monitorCheck()">Run System Check</button></div><div id="dpnCcServers1835" class="ccServerGrid">${serverHtml}</div></div>
        <div class="card commandWide"><div class="sectionTitle"><h3>CCTV System Control</h3><div><button onclick="show('cctv')">Open Full CCTV</button><button onclick="allCctv1835('record_on')">Record All</button><button class="danger" onclick="allCctv1835('record_off')">Stop All</button></div></div><div id="dpnCcCctv1835" class="ccCctvGrid1818">${cctvHtml}</div></div>
        <div class="card commandWide"><div class="sectionTitle"><h3>RFID Door Control</h3><div><button onclick="show('doors')">Door Access</button><button onclick="show('rfid_cards')">RFID Cards</button></div></div><div class="rfidCommandGrid1819"><div><h4>Door Controls</h4><div id="dpnCcDoors1835" class="ccServerGrid">${doorHtml}</div></div><div><h4>Issued Cards</h4><div class="tableWrap smallTable1819"><table><thead><tr><th>Card UID</th><th>User ID</th><th>Clearance</th><th>Status</th><th>Issued</th></tr></thead><tbody id="dpnCcRfid1835">${rfidHtml}</tbody></table></div><h4>Recent Door Events</h4><div class="tableWrap smallTable1819"><table><thead><tr><th>Door</th><th>Card</th><th>Decision</th><th>Reason</th><th>Time</th></tr></thead><tbody id="dpnCcDoorEvents1835">${doorEventHtml}</tbody></table></div></div></div></div>
        <div class="card commandWide"><div class="sectionTitle"><h3>Queued Agent Commands</h3><button onclick="refreshPending1835()">Refresh Commands</button></div><div class="tableWrap"><table><thead><tr><th>ID</th><th>Server</th><th>Agent</th><th>Command</th><th>Status</th><th>Issued By</th><th>Queued</th><th>Cancel</th></tr></thead><tbody id="dpnCcPending1835">${pendingHtml}</tbody></table></div></div>
        <div class="card"><h3>Executive Operations</h3><div class="commandButtons"><button class="danger" onclick="ceoLockdown()">CEO Full Lockdown</button><button onclick="ceoCodePurple()">Code Purple WAN Isolation</button><button onclick="allCctv1835('record_on')">Enable All CCTV Recording</button><button onclick="backup()">Export Backup</button></div></div>
        <div class="card"><h3>Active Alerts</h3><div id="dpnCcAlerts1835">${alertsHtml}</div></div>
      </div>`;
  }

  function renderCctv(updateOnly=false){
    const cams=cctvRows();
    const events=state.cctvEvents ? state.cctvEvents.rows : [];
    const cards=cams.map(cctvCard).join('') || '<p>No CCTV cameras configured.</p>';
    const recTable=table(cams,['id','name','location','nvr_channel','status','recording','clearance_required'],'cctvDelete');
    const eventTable=table(events,['camera_id','event_type','severity','message','clip_url','status','created'],'');
    if(updateOnly && q('.cctvFast1835')){
      const set=(id,val)=>{ const el=q(id); if(el) el.innerHTML=val; };
      set('#dpnCctvCards1835', cards); set('#dpnCctvRecords1835', recTable); set('#dpnCctvEvents1835', eventTable); return;
    }
    const view=q('#view'); if(!view) return;
    view.innerHTML=`<div class="cctvFast1835"><div class="sectionTitle"><h3>CCTV Security System</h3><div><button onclick="refreshCctv1835()">Refresh CCTV</button></div></div><div id="dpnCctvCards1835" class="grid">${cards}</div><h3>Add Camera / NVR Channel</h3><div class="form"><input id="name" placeholder="Camera Name"><input id="location" placeholder="Location"><input id="stream_url" placeholder="RTSP/HTTP Stream URL"><input id="nvr_channel" placeholder="NVR Channel"><input id="status" value="Online"><input id="recording" value="Enabled"><input id="motion_status" value="Clear">${typeof clearanceSelect==='function'?clearanceSelect('clearance_required','Red'):'<input id="clearance_required" value="Red">'}<input id="notes" placeholder="Notes"></div><button onclick="addCctv1835()">Add CCTV Camera</button><h3>CCTV Camera Records</h3><div id="dpnCctvRecords1835">${recTable}</div><h3>CCTV Events</h3><div id="dpnCctvEvents1835">${eventTable}</div></div>`;
  }
  function renderAlerts(updateOnly=false){
    const rows=openAlerts(alertRows());
    const content=`<div class="sectionTitle"><div><h2>Alerts</h2><small>Fast cached alert view. Use refresh for latest live records.</small></div><div><button onclick="clearSectionAlerts1835('alerts')">Clear Alerts</button><button onclick="refreshAlerts1835()">Refresh Alerts</button></div></div><div id="dpnAlertsTable1835">${table(rows,['source','severity','title','message','status','clearance_required','created'],'')}</div>`;
    if(updateOnly && q('.alertsFast1835')){ const el=q('.alertsFast1835'); if(el) el.innerHTML=content; return; }
    const view=q('#view'); if(view) view.innerHTML=`<div class="alertsFast1835">${content}</div>`;
  }

  async function loadDashboard(force=false){
    if(state.busy.dashboard) return state.busy.dashboard;
    markUpdating('#dpnCcStatus1835', true);
    state.busy.dashboard=(async()=>{
      try{
        const url='/realtime/dashboard'+(force?'?force=1&t='+Date.now():'');
        const [sum,pending,cams,alerts] = await Promise.all([
          apiTimed(url,{},6500).catch(()=>dashboardData()),
          apiTimed('/agent_commands/pending',{},4500).catch(()=>state.pending?state.pending.rows:[]),
          apiTimed('/cctv_cameras',{},4500).catch(()=>cctvRows()),
          apiTimed('/alerts',{},4500).catch(()=>alertRows())
        ]);
        state.dashboard={at:Date.now(),data:sum||{}};
        state.pending={at:Date.now(),rows:Array.isArray(pending)?pending:[]};
        state.cctv={at:Date.now(),rows:Array.isArray(cams)?cams:[]};
        state.alerts={at:Date.now(),rows:Array.isArray(alerts)?alerts:[]};
        if(normalizeRoute(window.current||'')==='dashboard') renderCommandCenter(true);
      }catch(e){ showError('Command Center', e); }
      finally{ markUpdating('#dpnCcStatus1835', false); state.busy.dashboard=null; }
    })();
    return state.busy.dashboard;
  }
  async function loadCctv(force=false){
    if(state.busy.cctv) return state.busy.cctv;
    markUpdating('#dpnCctvCards1835', true);
    state.busy.cctv=(async()=>{
      try{
        const [cams,events]=await Promise.all([
          apiTimed('/cctv_cameras'+(force?'?t='+Date.now():''),{},5500).catch(()=>cctvRows()),
          apiTimed('/cctv_events'+(force?'?t='+Date.now():''),{},5500).catch(()=>state.cctvEvents?state.cctvEvents.rows:[])
        ]);
        state.cctv={at:Date.now(),rows:Array.isArray(cams)?cams:[]};
        state.cctvEvents={at:Date.now(),rows:Array.isArray(events)?events:[]};
        if(normalizeRoute(window.current||'')==='cctv') renderCctv(true);
        if(normalizeRoute(window.current||'')==='dashboard') renderCommandCenter(true);
      }catch(e){ showError('CCTV', e); }
      finally{ markUpdating('#dpnCctvCards1835', false); state.busy.cctv=null; }
    })();
    return state.busy.cctv;
  }
  async function loadAlerts(force=false){
    if(state.busy.alerts) return state.busy.alerts;
    markUpdating('#dpnAlertsTable1835', true);
    state.busy.alerts=(async()=>{
      try{
        const rows=await apiTimed('/alerts'+(force?'?t='+Date.now():''),{},5500).catch(()=>alertRows());
        state.alerts={at:Date.now(),rows:Array.isArray(rows)?rows:[]};
        if(normalizeRoute(window.current||'')==='alerts') renderAlerts(true);
        if(normalizeRoute(window.current||'')==='dashboard') renderCommandCenter(true);
      }catch(e){ showError('Alerts', e); }
      finally{ markUpdating('#dpnAlertsTable1835', false); state.busy.alerts=null; }
    })();
    return state.busy.alerts;
  }
  async function loadPending(force=false){
    if(state.busy.pending) return state.busy.pending;
    state.busy.pending=(async()=>{
      try{ const rows=await apiTimed('/agent_commands/pending'+(force?'?t='+Date.now():''),{},4500); state.pending={at:Date.now(),rows:Array.isArray(rows)?rows:[]}; if(normalizeRoute(window.current||'')==='dashboard') renderCommandCenter(true); }
      finally{ state.busy.pending=null; }
    })();
    return state.busy.pending;
  }
  function showError(section,e){
    console.error(e);
    const route=normalizeRoute(window.current||'');
    const view=q('#view');
    if(!view) return;
    const msg=html(e&&e.message?e.message:String(e));
    if((section==='Command Center' && route==='dashboard' && !q('.commandCenterGrid1835')) || (section==='CCTV' && route==='cctv' && !q('.cctvFast1835')) || (section==='Alerts' && route==='alerts' && !q('.alertsFast1835'))){
      view.innerHTML=`<div class="card bad"><h3>${html(section)} Error</h3><p>${msg}</p><button onclick="refreshAll()">Retry</button></div>`;
    }else{
      say(section+' update failed: '+msg);
    }
  }

  const baseShow = window.show;
  window.show = async function(name){
    const route=normalizeRoute(name);
    stopOldTimers();
    if(route==='dashboard'){
      setRoute('dashboard');
      if(state.dashboard || q('.commandCenterGrid1835')) renderCommandCenter(!q('.commandCenterGrid1835'));
      else { const view=q('#view'); if(view) view.innerHTML='<div class="card"><h2>Opening Command Center...</h2><p>Loading live data in fast mode.</p></div>'; }
      if(!fresh(state.dashboard)) loadDashboard(false); else loadDashboard(false);
      return;
    }
    if(route==='cctv'){
      setRoute('cctv');
      if(state.cctv || q('.cctvFast1835')) renderCctv(!q('.cctvFast1835'));
      else renderCctv(false);
      if(!fresh(state.cctv)) loadCctv(false); else loadCctv(false);
      return;
    }
    if(route==='alerts'){
      setRoute('alerts');
      if(state.alerts || q('.alertsFast1835')) renderAlerts(!q('.alertsFast1835'));
      else renderAlerts(false);
      if(!fresh(state.alerts)) loadAlerts(false); else loadAlerts(false);
      return;
    }
    if(typeof baseShow==='function') return baseShow(name);
  };
  try{ show=window.show; }catch(e){}

  window.refreshAll = async function(){
    const route=normalizeRoute(window.current || (typeof current!=='undefined'?current:'dashboard'));
    if(route==='dashboard') return refreshCommandCenter1835();
    if(route==='cctv') return refreshCctv1835();
    if(route==='alerts') return refreshAlerts1835();
    if(typeof baseShow==='function') return baseShow(route);
  };
  try{ refreshAll=window.refreshAll; }catch(e){}

  window.refreshCommandCenter1835 = function(){ loadDashboard(true); loadCctv(true); loadAlerts(true); loadPending(true); };
  window.refreshCctv1835 = function(){ loadCctv(true); };
  window.refreshAlerts1835 = function(){ loadAlerts(true); };
  window.refreshPending1835 = function(){ loadPending(true); };

  function optimisticCam(id, command){
    const change=(cam)=>{
      if(Number(cam.id)!==Number(id)) return cam;
      const c=Object.assign({}, cam);
      if(command==='record_on') c.recording='Enabled';
      if(command==='record_off') c.recording='Disabled';
      if(command==='disable') c.status='Disabled';
      if(command==='enable') c.status='Online';
      c.last_event=nowText()+' '+command;
      return c;
    };
    if(state.cctv) state.cctv.rows=(state.cctv.rows||[]).map(change);
    if(state.dashboard && Array.isArray(state.dashboard.data.cctv_cameras)) state.dashboard.data.cctv_cameras=state.dashboard.data.cctv_cameras.map(change);
    const route=normalizeRoute(window.current||'');
    if(route==='cctv') renderCctv(true);
    if(route==='dashboard') renderCommandCenter(true);
  }
  window.cctvCommand1835 = async function(id, command){
    const btn=document.activeElement;
    try{ if(btn && btn.tagName==='BUTTON'){ btn.disabled=true; btn.dataset.oldText=btn.textContent; btn.textContent='Sending...'; } }catch(e){}
    try{
      await apiTimed(`/cctv/${id}/command`, {method:'POST', body:JSON.stringify({command})}, 6500);
      optimisticCam(id, command);
      say('CCTV command sent: '+command);
      setTimeout(()=>loadCctv(true),250);
    }catch(e){ say('CCTV command failed: '+(e.message||e)); }
    finally{ try{ if(btn && btn.tagName==='BUTTON'){ btn.disabled=false; btn.textContent=btn.dataset.oldText||btn.textContent; } }catch(e){} }
  };
  window.cctvCommand = window.cctvCommand1835;
  window.cctvCommand1818 = window.cctvCommand1835;
  try{ cctvCommand=window.cctvCommand1835; cctvCommand1818=window.cctvCommand1835; }catch(e){}

  window.allCctv1835 = async function(command){
    const cams=cctvRows();
    if(!cams.length){ say('No CCTV cameras found.'); return; }
    const btn=document.activeElement;
    try{ if(btn && btn.tagName==='BUTTON'){ btn.disabled=true; btn.dataset.oldText=btn.textContent; btn.textContent='Sending...'; } }catch(e){}
    try{
      await Promise.all(cams.map(c=>apiTimed(`/cctv/${c.id}/command`, {method:'POST', body:JSON.stringify({command})}, 6500).catch(()=>null)));
      cams.forEach(c=>optimisticCam(c.id, command));
      say('CCTV command sent to all cameras');
      setTimeout(()=>loadCctv(true),250);
    }finally{ try{ if(btn && btn.tagName==='BUTTON'){ btn.disabled=false; btn.textContent=btn.dataset.oldText||btn.textContent; } }catch(e){} }
  };
  window.allCctv = window.allCctv1835;
  window.allCctv1818 = window.allCctv1835;
  try{ allCctv=window.allCctv1835; allCctv1818=window.allCctv1835; }catch(e){}

  window.cancelAgentCommand1835 = async function(id){
    if(!confirm('Cancel queued agent command #'+id+'?')) return;
    await apiTimed(`/agent_commands/${id}/cancel`, {method:'POST', body:JSON.stringify({reason:'Cancelled from Command Center'})}, 6500).catch(e=>{ throw e; });
    if(state.pending) state.pending.rows=(state.pending.rows||[]).filter(x=>Number(x.id)!==Number(id));
    renderCommandCenter(true);
    say('Queued command cancelled');
    loadPending(true);
  };
  window.cancelAgentCommand1818 = window.cancelAgentCommand1835;
  window.cancelAgentCommandV1817 = window.cancelAgentCommand1835;

  window.serverPower1835 = async function(id, command){
    if(!confirm(command.toUpperCase()+' server? This queues a command to the monitored-system client.')) return;
    const btn=document.activeElement;
    try{ if(btn && btn.tagName==='BUTTON'){ btn.disabled=true; btn.dataset.oldText=btn.textContent; btn.textContent='Queued...'; } }catch(e){}
    try{
      const r=await apiTimed('/servers/'+id+'/power',{method:'POST',body:JSON.stringify({command})},6500);
      say((r&&r.message)||'Server command queued');
      loadPending(true); loadDashboard(true);
    }catch(e){ say('Server command failed: '+(e.message||e)); }
    finally{ try{ if(btn && btn.tagName==='BUTTON'){ btn.disabled=false; btn.textContent=btn.dataset.oldText||btn.textContent; } }catch(e){} }
  };

  window.doorCommand1835 = async function(id, command){
    const btn=document.activeElement;
    try{ if(btn && btn.tagName==='BUTTON'){ btn.disabled=true; btn.dataset.oldText=btn.textContent; btn.textContent='Sending...'; } }catch(e){}
    try{ await apiTimed(`/doors/${id}/command`, {method:'POST',body:JSON.stringify({command})},6500); say('RFID door command sent: '+command); loadDashboard(true); }
    catch(e){ say('Door command failed: '+(e.message||e)); }
    finally{ try{ if(btn && btn.tagName==='BUTTON'){ btn.disabled=false; btn.textContent=btn.dataset.oldText||btn.textContent; } }catch(e){} }
  };
  window.doorCommand1819 = window.doorCommand1835;

  window.clearSectionAlerts1835 = async function(section){
    if(!confirm('Clear alert/attention flags for '+String(section).replaceAll('_',' ')+'? Records stay in the system.')) return;
    await apiTimed('/sections/'+section+'/clear',{method:'POST',body:'{}'},6500).then(r=>say((r&&r.message)||'Section alerts cleared')).catch(e=>say('Clear failed: '+(e.message||e)));
    if(section==='alerts' || normalizeRoute(window.current||'')==='alerts') loadAlerts(true);
    if(normalizeRoute(window.current||'')==='dashboard') loadDashboard(true);
  };
  window.clearSectionAlertsV1812 = window.clearSectionAlerts1835;

  window.addCctv1835 = async function(){
    const obj={}; ['name','location','stream_url','nvr_channel','status','recording','motion_status','clearance_required','notes'].forEach(f=>{ const el=q('#'+f); obj[f]=el?el.value:''; });
    try{ await apiTimed('/cctv_cameras',{method:'POST',body:JSON.stringify(obj)},6500); say('CCTV camera added'); loadCctv(true); }
    catch(e){ say('Add CCTV failed: '+(e.message||e)); }
  };
  window.addCctv = window.addCctv1835;

  // Prevent old Command Center repaint timers / loading opacity from affecting these routes.
  const style=document.createElement('style');
  style.textContent=`#view,.loadingLight,.fastSwitch1818{transition:none!important;opacity:1!important}.dpnUpdating1835{position:relative}.dpnUpdating1835:after{content:'Updating...';position:absolute;right:10px;top:10px;font-size:12px;opacity:.75}.commandCenterGrid1835 button,.cctvFast1835 button,.alertsFast1835 button{cursor:pointer}`;
  document.head.appendChild(style);
  stopOldTimers();

  setTimeout(()=>{
    qa('aside button').forEach(btn=>{
      const t=(btn.textContent||'').trim().toLowerCase();
      if(t==='command center'){ btn.setAttribute('data-route','dashboard'); btn.onclick=()=>window.show('dashboard'); }
      if(t==='cctv security'){ btn.setAttribute('data-route','cctv'); btn.onclick=()=>window.show('cctv'); }
      if(t==='alerts'){ btn.setAttribute('data-route','alerts'); btn.onclick=()=>window.show('alerts'); }
    });
    const brand=q('.socBrand small'); if(brand) brand.textContent='DPN ECS Enterprise v18.35';
    const side=q('.sideLogo small'); if(side) side.textContent='ECS Enterprise v18.35';
  },250);

  console.log('DPN v18.35 fast sections no-reload fix loaded');
})();
