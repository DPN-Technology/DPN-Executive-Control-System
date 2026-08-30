/* DPN ECS v18.36 - RFID/CCTV/WatchTower Live Control
   - Keeps other sections intact by only overriding Command Center, RFID Doors, and CCTV Security.
   - Displays Offline unless device has a recent heartbeat from ECS backend.
   - Adds editable RFID door integrations, selectable 5 second auto-lock, CCTV control/download, and WatchTower endpoint help.
*/
(function(){
  'use strict';
  if(window.DPN_V1836_LIVE_CONTROL_LOADED) return;
  window.DPN_V1836_LIVE_CONTROL_LOADED = true;

  const $q=(s)=>document.querySelector(s);
  const $qa=(s)=>Array.from(document.querySelectorAll(s));
  const H=(v)=> (typeof esc==='function' ? esc(v) : String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])));
  const B=(v,c='')=> (typeof badge==='function' ? badge(v,c) : `<span class="pill">${H(v)}</span>`);
  const C=(v)=> (typeof clearanceBadge==='function' ? clearanceBadge(v||'Green') : `<span class="pill">${H(v||'Green')}</span>`);
  const K=(t,n,c='good')=> (typeof kpi==='function' ? kpi(t,n,c) : `<div class="card kpi"><small>${H(t)}</small><br><b>${H(n)}</b></div>`);
  const CS=(id,val='Red')=> (typeof clearanceSelect==='function' ? clearanceSelect(id,val) : `<input id="${id}" value="${H(val)}">`);
  const say=(m)=> (typeof toast==='function' ? toast(m) : console.log(m));
  const norm=(name)=>{const n=String(name||'dashboard').toLowerCase().replace(/[\s-]+/g,'_'); if(['dashboard','command_center','command','home'].includes(n))return'dashboard'; if(['cctv','cctv_security','cameras','camera'].includes(n))return'cctv'; if(['doors','rfid_doors','door_control'].includes(n))return'doors'; return n;};
  const apiTimed=(path,opts={},ms=6500)=>{let t;return Promise.race([(typeof api==='function'?api(path,opts):Promise.reject(new Error('API helper unavailable'))),new Promise((_,rej)=>{t=setTimeout(()=>rej(new Error('Timed out: '+path)),ms)})]).finally(()=>clearTimeout(t));};
  const state={dashboard:null,cctv:null,doors:null,alerts:null,events:null,busy:{}};
  const statusClass=(x)=>/online|active|running|enabled|secured|locked/i.test(String(x||''))?'good':/offline|disabled|down|unknown/i.test(String(x||''))?'bad':'warn';
  const liveDot=(row)=>`<span class="liveDot1836 ${row&&Number(row.heartbeat_active)?'on':'off'}"></span>`;

  function setRoute(route){
    try{ current=route; }catch(e){} window.current=route;
    $qa('aside button').forEach(btn=>{
      let r=btn.getAttribute('data-route')||''; if(!r){const m=(btn.getAttribute('onclick')||'').match(/show\(['"]([^'"]+)['"]\)/); if(m)r=m[1];}
      btn.classList.toggle('active', norm(r)===route);
    });
  }
  function stopTimers(){try{ if(window.DPN_V1817&&window.DPN_V1817.dashTimer){clearInterval(window.DPN_V1817.dashTimer);window.DPN_V1817.dashTimer=null;} }catch(e){} }

  function doorCard(d,compact=false){
    const id=Number(d.id||0), online=Number(d.heartbeat_active||0);
    const auto=Number(d.auto_lock_enabled??1) ? `Auto-lock: ${H(d.auto_lock_seconds||5)}s` : 'Auto-lock: Off';
    const controls=`<div class="inlineActions"><button onclick="doorCommand1836(${id},'unlock')">Unlock</button><button onclick="doorCommand1836(${id},'lock')">Lock</button><button onclick="doorCommand1836(${id},'secure')">Secure</button>${compact?`<button onclick="show('doors')">Edit</button>`:''}</div>`;
    const edit=compact?'':`<details class="editBlock1836"><summary>Edit RFID Door / Traditional Controller</summary><div class="form form1836">
      <label>Name<input id="door_name_${id}" value="${H(d.name||'')}"></label>
      <label>Controller URL<input id="door_controller_url_${id}" value="${H(d.controller_url||'')}" placeholder="http://controller-ip/api"></label>
      <label>Controller Type<input id="door_controller_type_${id}" value="${H(d.controller_type||'Generic RFID Controller')}"></label>
      <label>Protocol<select id="door_protocol_${id}">${['generic_http','wiegand_bridge','osdp_bridge','zkteco_bridge','hid_vertx_bridge','watchtower'].map(p=>`<option ${String(d.protocol||'')===p?'selected':''}>${p}</option>`).join('')}</select></label>
      <label>Vendor<input id="door_vendor_${id}" value="${H(d.vendor||'')}"></label>
      <label>API / Controller Key<input id="door_api_key_${id}" value="${H(d.api_key||'')}"></label>
      <label>Heartbeat Key<input id="door_heartbeat_key_${id}" value="${H(d.heartbeat_key||'')}"></label>
      <label>Clearance${CS('door_clearance_'+id,d.clearance_required||'Red')}</label>
      <label>State<select id="door_state_${id}">${['Locked','Unlocked','Secured'].map(v=>`<option ${String(d.state||'')===v?'selected':''}>${v}</option>`).join('')}</select></label>
      <label>Status<select id="door_status_${id}">${['Offline','Online','Disabled','Maintenance'].map(v=>`<option ${String(d.status||'')===v?'selected':''}>${v}</option>`).join('')}</select></label>
      <label class="checkLabel1836"><input type="checkbox" id="door_auto_${id}" ${Number(d.auto_lock_enabled??1)?'checked':''}> Auto-lock after unlock</label>
      <label>Auto-lock Seconds<input id="door_auto_seconds_${id}" type="number" min="1" value="${H(d.auto_lock_seconds||5)}"></label>
      <label>Control Mode<input id="door_control_mode_${id}" value="${H(d.control_mode||'local_state_plus_webhook')}"></label>
    </div><button onclick="saveDoor1836(${id})">Save Door Integration</button><button class="danger" onclick="removeDoor(${id},'${H(d.name||'Door')}')">Delete</button></details>`;
    return `<div class="card doorCard1836 ${online?'online':'offline'}" data-door-id="${id}"><div class="sectionTitle"><b>${liveDot(d)} ${H(d.name||('Door #'+id))}</b>${C(d.clearance_required||'Red')}</div><p><b>Status:</b> ${B(d.status||'Offline',statusClass(d.status))} <b>State:</b> ${B(d.state||'Unknown')}<br><b>Controller:</b> ${H(d.controller_type||'Generic')} • ${H(d.protocol||'generic_http')}<br><b>${H(auto)}</b><br><small>Last heartbeat: ${H(d.last_seen||'Never')}<br>Last event: ${H(d.last_event||'No events')}</small></p>${controls}${edit}</div>`;
  }

  function cctvCard(cam,compact=false){
    const id=Number(cam.id||0), online=Number(cam.heartbeat_active||0);
    const stream=cam.stream_url||'';
    const view=stream?`<div class="cameraView cameraView1836"><small>${H(stream)}</small></div>`:`<div class="cameraView cameraView1836">NO LIVE VIDEO<br><small>Set RTSP/HTTP stream URL</small></div>`;
    const ptz=Number(cam.ptz_supported||0)?`<button onclick="cctvCommand1836(${id},'ptz_left')">PTZ Left</button><button onclick="cctvCommand1836(${id},'ptz_right')">PTZ Right</button><button onclick="cctvCommand1836(${id},'ptz_home')">PTZ Home</button>`:'';
    const controls=`<div class="inlineActions"><button onclick="cctvCommand1836(${id},'snapshot')">Snapshot</button><button onclick="cctvCommand1836(${id},'record_on')">Record</button><button onclick="cctvCommand1836(${id},'record_off')">Stop</button><button onclick="loadRecordings1836(${id})">Recordings</button><button onclick="cctvCommand1836(${id},'enable')">Enable</button><button class="danger" onclick="cctvCommand1836(${id},'disable')">Disable</button>${ptz}${compact?`<button onclick="show('cctv')">Full Control</button>`:''}</div>`;
    const edit=compact?'':`<details class="editBlock1836"><summary>Edit CCTV / NVR Integration</summary><div class="form form1836">
      <label>Name<input id="cam_name_${id}" value="${H(cam.name||'')}"></label><label>Location<input id="cam_location_${id}" value="${H(cam.location||'')}"></label>
      <label>Stream URL<input id="cam_stream_url_${id}" value="${H(cam.stream_url||'')}" placeholder="rtsp:// or http://"></label><label>NVR Channel<input id="cam_nvr_channel_${id}" value="${H(cam.nvr_channel||'')}"></label>
      <label>Base Control URL<input id="cam_base_url_${id}" value="${H(cam.base_url||'')}" placeholder="http://nvr-ip/api"></label><label>Controller Type<input id="cam_controller_type_${id}" value="${H(cam.controller_type||'Generic NVR / IP Camera')}"></label>
      <label>Protocol<select id="cam_protocol_${id}">${['generic_http_rtsp','onvif_bridge','rtsp_nvr','hikvision_bridge','dahua_bridge','blueiris_bridge','watchtower'].map(p=>`<option ${String(cam.protocol||'')===p?'selected':''}>${p}</option>`).join('')}</select></label>
      <label>Vendor<input id="cam_vendor_${id}" value="${H(cam.vendor||'')}"></label><label>API Key<input id="cam_api_key_${id}" value="${H(cam.api_key||'')}"></label><label>Heartbeat Key<input id="cam_heartbeat_key_${id}" value="${H(cam.heartbeat_key||'')}"></label>
      <label>Status<select id="cam_status_${id}">${['Offline','Online','Disabled','Maintenance'].map(v=>`<option ${String(cam.status||'')===v?'selected':''}>${v}</option>`).join('')}</select></label><label>Recording<select id="cam_recording_${id}">${['Offline','Disabled','Enabled','Recording'].map(v=>`<option ${String(cam.recording||'')===v?'selected':''}>${v}</option>`).join('')}</select></label>
      <label>Motion<input id="cam_motion_status_${id}" value="${H(cam.motion_status||'Unknown')}"></label><label>Clearance${CS('cam_clearance_'+id,cam.clearance_required||'Red')}</label>
      <label>Recording Path<input id="cam_recording_path_${id}" value="${H(cam.recording_path||'')}"></label><label class="checkLabel1836"><input type="checkbox" id="cam_ptz_${id}" ${Number(cam.ptz_supported||0)?'checked':''}> PTZ Supported</label><label class="checkLabel1836"><input type="checkbox" id="cam_download_${id}" ${Number(cam.download_enabled??1)?'checked':''}> Download Enabled</label>
      <label>Notes<input id="cam_notes_${id}" value="${H(cam.notes||'')}"></label>
    </div><button onclick="saveCctv1836(${id})">Save CCTV Integration</button><button class="danger" onclick="removeCctv(${id},'${H(cam.name||'Camera')}')">Delete</button></details>`;
    return `<div class="card camCard1836 ${online?'online':'offline'}" data-cam-id="${id}"><div class="sectionTitle"><b>${liveDot(cam)} ${H(cam.name||('Camera #'+id))}</b>${C(cam.clearance_required||'Red')}</div>${view}<p><b>Status:</b> ${B(cam.status||'Offline')} <b>Recording:</b> ${B(cam.recording||'Offline')}<br><b>Motion:</b> ${H(cam.motion_status||'Unknown')} • <b>Channel:</b> ${H(cam.nvr_channel||'')}<br><small>${H(cam.controller_type||'Generic Camera')} • ${H(cam.protocol||'generic_http_rtsp')}<br>Last heartbeat: ${H(cam.last_seen||'Never')}<br>Last event: ${H(cam.last_event||'No events')}</small></p>${controls}${edit}</div>`;
  }

  function serverCard(s){return `<div class="card serverCard1836 ${Number(s.heartbeat_active)?'online':'offline'}"><div class="sectionTitle"><b>${liveDot(s)} ${H(s.name||'Server')}</b>${C(s.clearance_required||'Red')}</div><p><b>Status:</b> ${B(s.status||'Offline')} <b>Power:</b> ${B(s.power_state||'Offline')}<br><b>Agent:</b> ${H(s.agent_id||'None')} • <b>Host:</b> ${H(s.host||'')}<br><small>Last heartbeat/check: ${H(s.last_seen||s.last_check||'Never')}</small></p><div class="metricGrid1818"><div><b>${Number(s.cpu||0).toFixed(0)}%</b><span>CPU</span></div><div><b>${Number(s.ram||0).toFixed(0)}%</b><span>RAM</span></div><div><b>${Number(s.disk||0).toFixed(0)}%</b><span>Disk</span></div><div><b>${Number(s.latency_ms||0).toFixed(0)}ms</b><span>Ping</span></div></div></div>`;}
  function alertTable(rows){return (typeof renderTable==='function'?renderTable((rows||[]).filter(a=>String(a.status||'Open').toLowerCase()!=='closed').slice(0,12),['source','severity','title','status','created'],''):'');}

  async function loadDashboard(force=false){
    if(state.busy.dashboard) return state.busy.dashboard;
    state.busy.dashboard=(async()=>{
      const d=await apiTimed('/realtime/dashboard'+(force?'?force=1&t='+Date.now():''),{},7000).catch(()=>state.dashboard||{kpis:{},servers:[],doors:[],cctv_cameras:[],alerts:[]});
      state.dashboard=d; state.doors=d.doors||state.doors; state.cctv=d.cctv_cameras||state.cctv; state.alerts=d.alerts||state.alerts;
      if(norm(window.current)==='dashboard') renderDashboard();
      state.busy.dashboard=null;
    })(); return state.busy.dashboard;
  }
  function renderDashboard(){
    const d=state.dashboard||{kpis:{},servers:[],doors:[],cctv_cameras:[],alerts:[]}; const k=d.kpis||{};
    const servers=d.servers||[], doors=d.doors||[], cams=(state.cctv||d.cctv_cameras||[]), alerts=(state.alerts||d.alerts||[]);
    const view=$q('#view'); if(!view)return;
    view.innerHTML=`${typeof clearanceCards==='function'?clearanceCards():''}<div class="rtLiveBar"><span class="livePulse"></span><b>DPN ECS v18.36 Live Control</b><span>Offline unless active heartbeat • ${H(d.time||'')}</span><button onclick="refreshDashboard1836()">Refresh Live</button></div>
      <div class="grid">${K('Servers Online',`${k.servers_online||0}/${k.servers||servers.length}`,'warn')}${K('Doors Online',`${k.doors_online||doors.filter(x=>x.heartbeat_active).length}/${k.doors||doors.length}`,'good')}${K('CCTV Online',`${k.cctv_online||cams.filter(x=>x.heartbeat_active).length}/${k.cctv||cams.length}`,'purple')}${K('Open Alerts',k.open_alerts||alerts.length,'bad')}</div>
      <div class="commandCenterGrid commandCenterGrid1836">
        <div class="card commandWide"><div class="sectionTitle"><h3>Servers & Systems Heartbeats</h3><button onclick="show('servers')">Open Server Manager</button></div><div class="ccServerGrid">${servers.map(serverCard).join('')||'<p>No systems configured.</p>'}</div></div>
        <div class="card commandWide"><div class="sectionTitle"><h3>CCTV Control</h3><div><button onclick="show('cctv')">Open CCTV Section</button><button onclick="allCctv1836('record_on')">Record All</button><button class="danger" onclick="allCctv1836('record_off')">Stop All</button></div></div><div class="ccCctvGrid1818">${cams.map(c=>cctvCard(c,true)).join('')||'<p>No CCTV cameras configured.</p>'}</div></div>
        <div class="card commandWide"><div class="sectionTitle"><h3>RFID Door Control</h3><div><button onclick="show('doors')">Edit Doors</button><button onclick="show('rfid_cards')">RFID Cards</button></div></div><div class="ccServerGrid">${doors.map(d=>doorCard(d,true)).join('')||'<p>No RFID doors configured.</p>'}</div></div>
        <div class="card"><h3>WatchTower Integration</h3><p>DPN WatchTower can pull <b>/api/ecs/live</b> and send data to <b>/api/watchtower/data</b> using <b>X-DPN-Agent-Key</b>.</p><button onclick="show('integrations')">Open Integrations</button></div>
        <div class="card commandWide"><h3>Active Alerts</h3>${alertTable(alerts)}</div>
      </div>`;
  }
  async function showDashboard(){setRoute('dashboard');stopTimers(); if(state.dashboard)renderDashboard(); else $q('#view').innerHTML='<div class="card"><h2>Opening Command Center...</h2><p>Loading heartbeat-based live data.</p></div>'; await loadDashboard(false);}

  async function loadDoors(force=false){
    const rows=await apiTimed('/doors'+(force?'?t='+Date.now():''),{},6500).catch(()=>state.doors||[]); state.doors=Array.isArray(rows)?rows:[]; if(norm(window.current)==='doors')renderDoors(); return state.doors;
  }
  function renderDoors(){
    const rows=state.doors||[]; const view=$q('#view'); if(!view)return;
    view.innerHTML=`<div class="sectionTitle"><div><h2>RFID Door Control</h2><small>Edit any traditional RFID door system, controller URL, protocol bridge, auto-lock, and heartbeat settings.</small></div><button onclick="refreshDoors1836()">Refresh Doors</button></div>
      <div class="grid">${rows.map(d=>doorCard(d,false)).join('')||'<p>No doors configured.</p>'}</div>
      <h3>Add Traditional RFID Door System</h3><div class="card"><div class="form form1836"><input id="new_door_name" placeholder="Door Name"><input id="new_door_url" placeholder="Controller URL / bridge URL"><input id="new_door_type" value="Generic RFID Controller"><select id="new_door_protocol"><option>generic_http</option><option>wiegand_bridge</option><option>osdp_bridge</option><option>zkteco_bridge</option><option>hid_vertx_bridge</option><option>watchtower</option></select><input id="new_door_vendor" placeholder="Vendor"><input id="new_door_api_key" placeholder="API / controller key"><input id="new_door_heartbeat_key" placeholder="Heartbeat key"><select id="new_door_state"><option>Locked</option><option>Secured</option><option>Unlocked</option></select>${CS('new_door_clearance','Red')}<label class="checkLabel1836"><input type="checkbox" id="new_door_auto" checked> Auto-lock after unlock</label><input id="new_door_auto_seconds" type="number" min="1" value="5"></div><button onclick="addDoor1836()">Add RFID Door</button></div>
      <h3>RFID Scan Test</h3><div class="card"><div class="form"><input id="card_uid" placeholder="Card UID"><input id="door_id" placeholder="Door ID"></div><button onclick="rfidScan()">Run RFID Scan</button></div>`;
  }
  async function showDoors(){setRoute('doors'); if(state.doors)renderDoors(); else $q('#view').innerHTML='<div class="card"><h2>Opening RFID Doors...</h2></div>'; await loadDoors(false);}

  async function loadCctv(force=false){
    const [cams,events]=await Promise.all([apiTimed('/cctv_cameras'+(force?'?t='+Date.now():''),{},6500).catch(()=>state.cctv||[]),apiTimed('/cctv_events'+(force?'?t='+Date.now():''),{},6500).catch(()=>state.events||[])]);
    state.cctv=Array.isArray(cams)?cams:[]; state.events=Array.isArray(events)?events:[]; if(norm(window.current)==='cctv')renderCctv(); return state.cctv;
  }
  function renderCctv(){
    const cams=state.cctv||[], events=state.events||[]; const view=$q('#view'); if(!view)return;
    view.innerHTML=`<div class="sectionTitle"><div><h2>CCTV Security Control</h2><small>Control NVR/IP camera integrations, recording, snapshots, PTZ commands, and recording downloads.</small></div><div><button onclick="refreshCctv1836()">Refresh CCTV</button><button onclick="allCctv1836('record_on')">Record All</button><button class="danger" onclick="allCctv1836('record_off')">Stop All</button></div></div>
      <div class="grid">${cams.map(c=>cctvCard(c,false)).join('')||'<p>No CCTV cameras configured.</p>'}</div>
      <div id="recordingsPanel1836"></div>
      <h3>Add CCTV / NVR System</h3><div class="card"><div class="form form1836"><input id="new_cam_name" placeholder="Camera Name"><input id="new_cam_location" placeholder="Location"><input id="new_cam_stream" placeholder="RTSP/HTTP Stream URL"><input id="new_cam_channel" placeholder="NVR Channel"><input id="new_cam_base" placeholder="Base Control URL"><input id="new_cam_type" value="Generic NVR / IP Camera"><select id="new_cam_protocol"><option>generic_http_rtsp</option><option>onvif_bridge</option><option>rtsp_nvr</option><option>hikvision_bridge</option><option>dahua_bridge</option><option>blueiris_bridge</option><option>watchtower</option></select><input id="new_cam_vendor" placeholder="Vendor"><input id="new_cam_api" placeholder="API key"><input id="new_cam_heartbeat" placeholder="Heartbeat key">${CS('new_cam_clearance','Red')}<label class="checkLabel1836"><input id="new_cam_ptz" type="checkbox"> PTZ Supported</label><label class="checkLabel1836"><input id="new_cam_download" type="checkbox" checked> Allow downloads</label></div><button onclick="addCctv1836()">Add CCTV System</button></div>
      <h3>Recent CCTV Events</h3>${typeof renderTable==='function'?renderTable(events.slice(0,80),['id','camera_id','event_type','severity','message','clip_url','status','created'],''):''}`;
  }
  async function showCctv(){setRoute('cctv'); if(state.cctv)renderCctv(); else $q('#view').innerHTML='<div class="card"><h2>Opening CCTV Security...</h2></div>'; await loadCctv(false);}

  window.refreshDashboard1836=()=>loadDashboard(true);
  window.refreshDoors1836=()=>loadDoors(true);
  window.refreshCctv1836=()=>loadCctv(true);

  window.saveDoor1836=async function(id){
    const val=(x)=>$q('#door_'+x+'_'+id)?.value||'';
    const obj={name:val('name'),controller_url:val('controller_url'),controller_type:val('controller_type'),protocol:val('protocol'),vendor:val('vendor'),api_key:val('api_key'),heartbeat_key:val('heartbeat_key'),clearance_required:$q('#door_clearance_'+id)?.value||'Red',state:val('state'),status:val('status'),auto_lock_enabled:$q('#door_auto_'+id)?.checked?1:0,auto_lock_seconds:Number($q('#door_auto_seconds_'+id)?.value||5),control_mode:val('control_mode')};
    await apiTimed('/doors/'+id+'/config',{method:'POST',body:JSON.stringify(obj)},7000); say('RFID door integration saved'); await loadDoors(true); await loadDashboard(true);
  };
  window.addDoor1836=async function(){
    const obj={name:$q('#new_door_name')?.value||'',controller_url:$q('#new_door_url')?.value||'',controller_type:$q('#new_door_type')?.value||'Generic RFID Controller',protocol:$q('#new_door_protocol')?.value||'generic_http',vendor:$q('#new_door_vendor')?.value||'',api_key:$q('#new_door_api_key')?.value||'',heartbeat_key:$q('#new_door_heartbeat_key')?.value||'',state:$q('#new_door_state')?.value||'Locked',status:'Offline',clearance_required:$q('#new_door_clearance')?.value||'Red',auto_lock_enabled:$q('#new_door_auto')?.checked?1:0,auto_lock_seconds:Number($q('#new_door_auto_seconds')?.value||5)};
    await apiTimed('/doors',{method:'POST',body:JSON.stringify(obj)},7000); say('RFID door added; it will show Offline until heartbeat connects'); await loadDoors(true); await loadDashboard(true);
  };
  window.doorCommand1836=async function(id,command){
    const btn=document.activeElement; if(btn&&btn.tagName==='BUTTON'){btn.disabled=true;btn.dataset.oldText=btn.textContent;btn.textContent='Sending...';}
    try{const r=await apiTimed('/doors/'+id+'/command',{method:'POST',body:JSON.stringify({command})},7000); say((r&&r.auto_lock_due)?`Door ${command} sent. Auto-lock due ${r.auto_lock_due}`:`Door ${command} sent`); await loadDoors(true); await loadDashboard(true);}catch(e){say('Door command failed: '+(e.message||e));}
    finally{if(btn&&btn.tagName==='BUTTON'){btn.disabled=false;btn.textContent=btn.dataset.oldText||btn.textContent;}}
  };
  window.doorCommand=window.doorCommand1836; window.doorCommand1819=window.doorCommand1836; window.doorCommand1835=window.doorCommand1836;

  window.saveCctv1836=async function(id){
    const val=(x)=>$q('#cam_'+x+'_'+id)?.value||'';
    const obj={name:val('name'),location:val('location'),stream_url:val('stream_url'),nvr_channel:val('nvr_channel'),base_url:val('base_url'),controller_type:val('controller_type'),protocol:val('protocol'),vendor:val('vendor'),api_key:val('api_key'),heartbeat_key:val('heartbeat_key'),status:val('status'),recording:val('recording'),motion_status:val('motion_status'),clearance_required:$q('#cam_clearance_'+id)?.value||'Red',recording_path:val('recording_path'),ptz_supported:$q('#cam_ptz_'+id)?.checked?1:0,download_enabled:$q('#cam_download_'+id)?.checked?1:0,notes:val('notes')};
    await apiTimed('/cctv_cameras/'+id+'/config',{method:'POST',body:JSON.stringify(obj)},7000); say('CCTV integration saved'); await loadCctv(true); await loadDashboard(true);
  };
  window.addCctv1836=async function(){
    const obj={name:$q('#new_cam_name')?.value||'',location:$q('#new_cam_location')?.value||'',stream_url:$q('#new_cam_stream')?.value||'',nvr_channel:$q('#new_cam_channel')?.value||'',base_url:$q('#new_cam_base')?.value||'',controller_type:$q('#new_cam_type')?.value||'Generic NVR / IP Camera',protocol:$q('#new_cam_protocol')?.value||'generic_http_rtsp',vendor:$q('#new_cam_vendor')?.value||'',api_key:$q('#new_cam_api')?.value||'',heartbeat_key:$q('#new_cam_heartbeat')?.value||'',status:'Offline',recording:'Disabled',motion_status:'Unknown',clearance_required:$q('#new_cam_clearance')?.value||'Red',ptz_supported:$q('#new_cam_ptz')?.checked?1:0,download_enabled:$q('#new_cam_download')?.checked?1:0};
    await apiTimed('/cctv_cameras',{method:'POST',body:JSON.stringify(obj)},7000); say('CCTV system added; it will show Offline until heartbeat connects'); await loadCctv(true); await loadDashboard(true);
  };
  window.addCctv=window.addCctv1836;
  window.cctvCommand1836=async function(id,command){
    const btn=document.activeElement; if(btn&&btn.tagName==='BUTTON'){btn.disabled=true;btn.dataset.oldText=btn.textContent;btn.textContent='Sending...';}
    try{const r=await apiTimed('/cctv/'+id+'/command',{method:'POST',body:JSON.stringify({command})},7000); say((r&&r.message)||('CCTV command sent: '+command)); await loadCctv(true); await loadDashboard(true);}catch(e){say('CCTV command failed: '+(e.message||e));}
    finally{if(btn&&btn.tagName==='BUTTON'){btn.disabled=false;btn.textContent=btn.dataset.oldText||btn.textContent;}}
  };
  window.cctvCommand=window.cctvCommand1836; window.cctvCommand1818=window.cctvCommand1836; window.cctvCommand1835=window.cctvCommand1836;
  window.allCctv1836=async function(command){const cams=state.cctv||state.dashboard?.cctv_cameras||[]; if(!cams.length){say('No CCTV cameras configured');return;} for(const cam of cams){await apiTimed('/cctv/'+cam.id+'/command',{method:'POST',body:JSON.stringify({command})},7000).catch(()=>null);} say('CCTV command sent to all cameras'); await loadCctv(true); await loadDashboard(true);};
  window.allCctv=window.allCctv1836; window.allCctv1818=window.allCctv1836; window.allCctv1835=window.allCctv1836;
  window.loadRecordings1836=async function(id){
    const rows=await apiTimed('/cctv/'+id+'/recordings',{},7000).catch(e=>{say(e.message||e); return [];});
    const panel=$q('#recordingsPanel1836'); if(panel){panel.innerHTML=`<div class="card commandWide"><div class="sectionTitle"><h3>Camera ${id} Recordings / Events</h3><button onclick="loadRecordings1836(${id})">Refresh</button></div>${rows.length?`<div class="tableWrap"><table><thead><tr><th>ID</th><th>Type</th><th>Severity</th><th>Message</th><th>Status</th><th>Created</th><th>Download</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${H(r.id)}</td><td>${H(r.event_type)}</td><td>${B(r.severity)}</td><td>${H(r.message)}</td><td>${B(r.status)}</td><td>${H(r.created)}</td><td><button onclick="downloadRecording1836(${Number(r.id)})">Download</button></td></tr>`).join('')}</tbody></table></div>`:'<p>No recordings/events found yet.</p>'}</div>`; panel.scrollIntoView({behavior:'smooth',block:'start'});}
  };
  window.downloadRecording1836=async function(eventId){
    const r=await apiTimed('/cctv/events/'+eventId+'/download',{},7000);
    const a=document.createElement('a'); a.href='data:'+(r.mime_type||'application/octet-stream')+';base64,'+(r.data_base64||''); a.download=r.filename||('cctv_event_'+eventId+'.bin'); document.body.appendChild(a); a.click(); a.remove(); say('Download prepared: '+a.download);
  };

  const baseShow=window.show;
  window.show=async function(name){
    const route=norm(name); stopTimers();
    if(route==='dashboard') return showDashboard();
    if(route==='cctv') return showCctv();
    if(route==='doors') return showDoors();
    if(typeof baseShow==='function') return baseShow(name);
  };
  try{ show=window.show; }catch(e){}
  const baseRefresh=window.refreshAll;
  window.refreshAll=async function(){const route=norm(window.current||'dashboard'); if(route==='dashboard')return loadDashboard(true); if(route==='cctv')return loadCctv(true); if(route==='doors')return loadDoors(true); if(typeof baseRefresh==='function')return baseRefresh();};
  try{ refreshAll=window.refreshAll; }catch(e){}

  const style=document.createElement('style');
  style.textContent=`.liveDot1836{display:inline-block;width:10px;height:10px;border-radius:99px;margin-right:6px;background:#6b1111;box-shadow:0 0 10px #6b1111}.liveDot1836.on{background:#2cff78;box-shadow:0 0 12px #2cff78}.doorCard1836.offline,.camCard1836.offline,.serverCard1836.offline{border-color:rgba(255,60,60,.45)}.doorCard1836.online,.camCard1836.online,.serverCard1836.online{border-color:rgba(55,255,120,.35)}.form1836{grid-template-columns:repeat(auto-fit,minmax(210px,1fr))}.form1836 label{display:flex;flex-direction:column;gap:6px;font-size:12px;color:#bbb}.checkLabel1836{justify-content:center}.editBlock1836{margin-top:12px;border-top:1px solid rgba(255,255,255,.08);padding-top:10px}.editBlock1836 summary{cursor:pointer;color:#ff4545;font-weight:700}.cameraView1836{min-height:110px;display:flex;align-items:center;justify-content:center;text-align:center;word-break:break-all}`;
  document.head.appendChild(style);
  setTimeout(()=>{const brand=$q('.socBrand small'); if(brand)brand.textContent='DPN ECS Enterprise v18.36'; const side=$q('.sideLogo small'); if(side)side.textContent='ECS Enterprise v18.36'; $qa('aside button').forEach(btn=>{const t=(btn.textContent||'').toLowerCase(); if(t.includes('command center')){btn.setAttribute('data-route','dashboard');btn.onclick=()=>window.show('dashboard');} if(t.includes('cctv')){btn.setAttribute('data-route','cctv');btn.onclick=()=>window.show('cctv');} if(t.includes('rfid doors')){btn.setAttribute('data-route','doors');btn.onclick=()=>window.show('doors');}});},200);
  console.log('DPN v18.36 RFID/CCTV/WatchTower live control loaded');
})();
