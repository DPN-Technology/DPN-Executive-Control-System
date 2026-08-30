/* DPN ECS v18.40 - Fast Integrations + API Key Editing + Queued Command Cancel + PDF Docs
   - Preserves the v18.39 router and layouts for all other sections.
   - Replaces only Integrations/Hooks with an instant-loading shell that fills data asynchronously.
   - Adds editable integration API keys and endpoint/status/notes controls.
   - Adds Cancel buttons for queued agent commands and a Cancel All Pending Commands action.
   - Adds a documentation PDF download button.
*/
(function(){
  'use strict';
  if(window.DPN_V1840_LOADED) return;
  window.DPN_V1840_LOADED=true;

  const $q=(s)=>document.querySelector(s);
  const $$=(s)=>Array.from(document.querySelectorAll(s));
  const H=(v)=> (typeof esc==='function' ? esc(v) : String(v??'').replace(/[&<>'"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[m])));
  const B=(v,c='')=> (typeof badge==='function' ? badge(v,c) : `<span class="pill ${H(c)}">${H(v)}</span>`);
  const K=(t,n,c='good')=> (typeof kpi==='function' ? kpi(t,n,c) : `<div class="card kpi"><small>${H(t)}</small><br><b>${H(n)}</b></div>`);
  const say=(m)=> (typeof toast==='function' ? toast(m) : console.log(m));
  function routeName(name){return String(name||'').toLowerCase().replace(/[\s-]+/g,'_');}
  function apiTimed(path,opts={},ms=7000){
    const req=(typeof api==='function') ? api(path,opts) : Promise.reject(new Error('API helper unavailable'));
    let timer; return Promise.race([req,new Promise((_,rej)=>{timer=setTimeout(()=>rej(new Error('Timed out: '+path)),ms);})]).finally(()=>clearTimeout(timer));
  }
  function setCurrent(route){
    try{ current=route; }catch(e){}
    window.current=route;
    const title=$q('#title'); if(title) title.textContent=route==='integrations'?'INTEGRATIONS / HOOKS':route.replaceAll('_',' ').toUpperCase();
    $$('aside button').forEach(btn=>{
      const txt=String(btn.dataset.route||btn.textContent||'').toLowerCase();
      const active=(route==='integrations' && (txt.includes('integrations')||txt.includes('hooks')));
      btn.classList.toggle('active', active);
    });
  }
  function postJSON(path,obj={},ms=9000){return apiTimed(path,{method:'POST',body:JSON.stringify(obj||{})},ms);}
  function docOpen(){ window.open('/docs/DPN_ECS_Integrations_Setup_Guide_v18_40.pdf','_blank','noopener'); }

  function endpointCard(method,label,path){
    const full='/api'+String(path||'').replace(/^\/api/,'');
    return `<div class="endpointLine1840"><div><b>${H(method)}</b> <code>${H(full)}</code><br><small>${H(label)}</small></div><button onclick="copyText1840('${H(full)}')">Copy</button></div>`;
  }
  window.copyText1840=function(text){
    if(navigator.clipboard){ navigator.clipboard.writeText(String(text||'')).then(()=>say('Copied endpoint')).catch(()=>say(String(text||''))); }
    else say(String(text||''));
  };

  function integrationsShell(){
    return `<h3>Advanced Webhook Receiver</h3>
      <div class="card"><div class="sectionTitle"><div><h3>Receiver Setup</h3><p>Send POST alerts to <b>/api/webhook/SOURCE</b> with header <b>X-DPN-Agent-Key</b>. Critical, High, and Emergency events become alerts automatically.</p></div><div class="inlineActions"><button onclick="openIntegrationsDocs1840()">Download Setup PDF</button><button onclick="integrations1840(true)">Refresh</button></div></div><pre>{"type":"ups","severity":"Critical","title":"UPS Battery Low","message":"Runtime under threshold"}</pre></div>
      <div id="wtPanel1840"><div class="card"><h3>DPN WatchTower Bridge</h3><p>Loading WatchTower bridge...</p></div></div>
      <h3>Integration API Keys</h3>
      <div class="card"><div class="sectionTitle"><div><h3>Integration Management</h3><p>Edit endpoints, statuses, notes, and API keys without leaving this section.</p></div><button onclick="addIntegration1840()">Add Integration</button></div>
        <div class="form integrationAdd1840"><input id="new_int_name_1840" placeholder="Name"><input id="new_int_type_1840" placeholder="Type (webhook, cctv, rfid, watchtower)"><input id="new_int_endpoint_1840" placeholder="Endpoint / API URL"><input id="new_int_key_1840" placeholder="API key"><select id="new_int_status_1840"><option>Active</option><option>Maintenance</option><option>Disabled</option><option>Offline</option></select><input id="new_int_notes_1840" placeholder="Notes"></div>
        <div id="integrationsTable1840"><p>Loading integrations...</p></div>
      </div>
      <h3>Webhook Rules</h3><div class="card" id="webhookRules1840"><p>Loading webhook rules...</p></div>
      <h3>Queued Agent Commands</h3><div class="card" id="queuedCommands1840"><div class="sectionTitle"><h3>Pending / Recent Commands</h3><div class="inlineActions"><button onclick="refreshQueuedCommands1840()">Refresh Commands</button><button class="danger" onclick="cancelAllQueuedCommands1840()">Cancel All Pending</button></div></div><p>Loading queued commands...</p></div>`;
  }

  function integrationRow(r){
    const id=Number(r.id||0);
    const key=String(r.api_key||'');
    return `<tr data-integration-id="${id}">
      <td>#${id}</td>
      <td><input id="int_name_${id}_1840" value="${H(r.name||'')}" placeholder="Name"></td>
      <td><input id="int_type_${id}_1840" value="${H(r.type||'')}" placeholder="Type"></td>
      <td><input id="int_endpoint_${id}_1840" value="${H(r.endpoint||'')}" placeholder="Endpoint"></td>
      <td><div class="apiKeyEdit1840"><input id="int_key_${id}_1840" type="password" value="${H(key)}" placeholder="API key"><button onclick="toggleApiKey1840(${id})">Show</button></div></td>
      <td><select id="int_status_${id}_1840"><option ${String(r.status||'')==='Active'?'selected':''}>Active</option><option ${String(r.status||'')==='Maintenance'?'selected':''}>Maintenance</option><option ${String(r.status||'')==='Disabled'?'selected':''}>Disabled</option><option ${String(r.status||'')==='Offline'?'selected':''}>Offline</option></select></td>
      <td><input id="int_notes_${id}_1840" value="${H(r.notes||'')}" placeholder="Notes"></td>
      <td><button onclick="saveIntegration1840(${id})">Save</button></td>
    </tr>`;
  }
  function renderIntegrations(rows){
    rows=rows||[];
    const html=`<div class="tableWrap"><table class="integrationsEditTable1840"><thead><tr><th>ID</th><th>Name</th><th>Type</th><th>Endpoint</th><th>API Key</th><th>Status</th><th>Notes</th><th>Action</th></tr></thead><tbody>${rows.map(integrationRow).join('')||'<tr><td colspan="8">No integrations configured.</td></tr>'}</tbody></table></div>`;
    const el=$q('#integrationsTable1840'); if(el) el.innerHTML=html;
  }
  function renderRules(rows){
    const el=$q('#webhookRules1840'); if(!el) return;
    rows=rows||[];
    el.innerHTML=`<div class="tableWrap"><table><thead><tr><th>Name</th><th>Source</th><th>Event Type</th><th>Min Severity</th><th>Action</th><th>Enabled</th><th>Created</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${H(r.name)}</td><td>${H(r.source)}</td><td>${H(r.event_type)}</td><td>${H(r.min_severity)}</td><td>${H(r.action)}</td><td>${B(r.enabled?'Enabled':'Disabled')}</td><td>${H(r.created)}</td></tr>`).join('')||'<tr><td colspan="7">No webhook rules configured.</td></tr>'}</tbody></table></div>`;
  }
  function commandRow(c){
    const id=Number(c.id||0); const pending=String(c.status||'').toLowerCase()==='pending';
    return `<tr id="cmd_row_${id}_1840"><td>#${id}</td><td>${H(c.server_name||c.server_id||'')}</td><td>${H(c.agent_id||'')}</td><td>${B(c.command||'')}</td><td>${B(c.status||'Pending', pending?'warn':'')}</td><td>${H(c.issued_by||'')}</td><td>${H(c.created||'')}</td><td>${H(c.completed||'')}</td><td>${pending?`<button class="danger" onclick="cancelQueuedCommand1840(${id})">Cancel</button>`:'-'}</td></tr>`;
  }
  function renderCommands(rows){
    const el=$q('#queuedCommands1840'); if(!el) return;
    rows=rows||[];
    el.innerHTML=`<div class="sectionTitle"><h3>Pending / Recent Commands</h3><div class="inlineActions"><button onclick="refreshQueuedCommands1840()">Refresh Commands</button><button class="danger" onclick="cancelAllQueuedCommands1840()">Cancel All Pending</button></div></div><div class="tableWrap"><table><thead><tr><th>ID</th><th>Server</th><th>Agent</th><th>Command</th><th>Status</th><th>Issued By</th><th>Queued</th><th>Completed</th><th>Cancel</th></tr></thead><tbody>${rows.map(commandRow).join('')||'<tr><td colspan="9">No queued or recent agent commands.</td></tr>'}</tbody></table></div>`;
  }
  function renderWatchTower(cfg){
    const el=$q('#wtPanel1840'); if(!el) return;
    cfg=cfg||{}; const endpoints=cfg.endpoints||{}; const nodes=cfg.nodes||[];
    const total=Number(cfg.node_count||nodes.length||0), online=Number(cfg.online_nodes||0);
    const nodeRows=nodes.slice(0,8).map(n=>`<tr><td>${H(n.node_id)}</td><td>${H(n.hostname)}</td><td>${H(n.ip)}</td><td>${B(n.status)}</td><td>${H(n.last_seen||'Never')}</td></tr>`).join('');
    el.innerHTML=`<h3>DPN WatchTower Bridge</h3><div class="card"><div class="sectionTitle"><div><h3>WatchTower ECS Data Bridge</h3><p>WatchTower can receive ECS live data and send server, CCTV, RFID door, heartbeat, and alert data back to ECS.</p></div><div>${B(total?`${online}/${total} Online`:'Waiting for heartbeat')}</div></div><div class="form"><input id="wt_endpoint_1840" value="${H(endpoints.watchtower_data_push||'/api/watchtower/data')}" placeholder="WatchTower Push Endpoint"><select id="wt_status_1840"><option>Active</option><option>Maintenance</option><option>Disabled</option></select><input id="wt_notes_1840" value="DPN WatchTower live bridge for ECS data exchange" placeholder="Notes"></div><div class="inlineActions"><button onclick="saveWatchTowerIntegration1840()">Save WatchTower Bridge</button><button onclick="testWatchTowerEvent1840()">Send Test Event</button><button onclick="integrations1840(true)">Refresh WatchTower</button><button onclick="openIntegrationsDocs1840()">Setup PDF</button></div><p><b>Required Header:</b> <code>${H(cfg.agent_key_header||'X-DPN-Agent-Key')}</code> • Agent key configured: ${B(cfg.agent_key_set?'Yes':'No')}</p><div class="grid"><div class="card"><h3>Pull From ECS</h3>${endpointCard('GET','Full live ECS snapshot',endpoints.ecs_live_pull||'/api/ecs/live')}${endpointCard('GET','WatchTower live snapshot alias',endpoints.watchtower_live_pull||'/api/watchtower/live')}</div><div class="card"><h3>Push To ECS</h3>${endpointCard('POST','Send servers, CCTV, doors, alerts, and node data',endpoints.watchtower_data_push||'/api/watchtower/data')}${endpointCard('POST','Heartbeat-only check-in',endpoints.watchtower_heartbeat||'/api/watchtower/heartbeat')}${endpointCard('POST','Send WatchTower event into ECS',endpoints.watchtower_event||'/api/watchtower/event')}</div></div><h3>WatchTower Nodes</h3><div class="tableWrap"><table><thead><tr><th>Node</th><th>Host</th><th>IP</th><th>Status</th><th>Last Seen</th></tr></thead><tbody>${nodeRows||'<tr><td colspan="5">No WatchTower nodes have checked in yet.</td></tr>'}</tbody></table></div></div>`;
  }

  async function loadFastData(force=false){
    const qs=force?'?lite=1&t='+Date.now():'?lite=1';
    const [fast,cfg]=await Promise.all([
      apiTimed('/integrations/fast'+qs,{},6500).catch(e=>({error:e.message,integrations:[],rules:[],commands:[],counts:{}})),
      apiTimed('/watchtower/config'+(force?'?t='+Date.now():''),{},6500).catch(e=>({error:e.message,nodes:[],endpoints:{}}))
    ]);
    renderIntegrations(fast.integrations||[]);
    renderRules(fast.rules||[]);
    renderCommands(fast.commands||[]);
    renderWatchTower(cfg);
    const grid=$q('#integrationsKpis1840');
    if(grid){
      const counts=fast.counts||{};
      grid.innerHTML=K('Integrations',counts.integrations ?? (fast.integrations||[]).length,'good')+K('Webhook Rules',counts.rules ?? (fast.rules||[]).length,'purple')+K('Pending Commands',counts.pending_commands ?? 0,'bad')+K('Webhook Events',counts.events ?? 0,'warn');
    }
    if(fast.error) say('Integrations warning: '+fast.error);
    if(cfg.error) say('WatchTower warning: '+cfg.error);
    try{ if(typeof repaintBadges==='function') await repaintBadges(); else if(typeof clearSectionAlerts1839==='function'){} }catch(e){}
  }

  window.openIntegrationsDocs1840=docOpen;
  window.toggleApiKey1840=function(id){ const inp=$q(`#int_key_${Number(id)}_1840`); if(!inp) return; inp.type=inp.type==='password'?'text':'password'; };
  window.saveIntegration1840=async function(id){
    id=Number(id||0); if(!id) return;
    const payload={
      name:$q(`#int_name_${id}_1840`)?.value||'',
      type:$q(`#int_type_${id}_1840`)?.value||'',
      endpoint:$q(`#int_endpoint_${id}_1840`)?.value||'',
      api_key:$q(`#int_key_${id}_1840`)?.value||'',
      status:$q(`#int_status_${id}_1840`)?.value||'Active',
      notes:$q(`#int_notes_${id}_1840`)?.value||''
    };
    try{ const r=await postJSON('/integrations/'+id+'/config',payload,10000); say((r&&r.message)||'Integration saved'); await loadFastData(true); }
    catch(e){ say('Save failed: '+(e.message||e)); }
  };
  window.addIntegration1840=async function(){
    const payload={name:$q('#new_int_name_1840')?.value||'', type:$q('#new_int_type_1840')?.value||'custom', endpoint:$q('#new_int_endpoint_1840')?.value||'', api_key:$q('#new_int_key_1840')?.value||'', status:$q('#new_int_status_1840')?.value||'Active', notes:$q('#new_int_notes_1840')?.value||''};
    if(!payload.name){ say('Enter an integration name first.'); return; }
    try{ const r=await postJSON('/integrations',payload,10000); say((r&&r.message)||'Integration added'); ['#new_int_name_1840','#new_int_type_1840','#new_int_endpoint_1840','#new_int_key_1840','#new_int_notes_1840'].forEach(s=>{const e=$q(s); if(e) e.value='';}); await loadFastData(true); }
    catch(e){ say('Add failed: '+(e.message||e)); }
  };
  window.refreshQueuedCommands1840=async function(){
    try{ const rows=await apiTimed('/agent_commands/pending?recent=1&t='+Date.now(),{},6500); renderCommands(rows||[]); }
    catch(e){ const el=$q('#queuedCommands1840'); if(el) el.innerHTML='<p>Queued command load failed: '+H(e.message||e)+'</p>'; }
  };
  window.cancelQueuedCommand1840=async function(id){
    id=Number(id||0); if(!id) return;
    if(!confirm('Cancel queued agent command #'+id+'?')) return;
    const row=$q('#cmd_row_'+id+'_1840'); if(row) row.classList.add('dpnUpdating1840');
    try{ const r=await postJSON('/agent_commands/'+id+'/cancel',{reason:'Cancelled from Integrations section'},10000); say((r&&r.message)||'Command cancelled'); await refreshQueuedCommands1840(); }
    catch(e){ say('Cancel failed: '+(e.message||e)); if(row) row.classList.remove('dpnUpdating1840'); }
  };
  window.cancelAllQueuedCommands1840=async function(){
    if(!confirm('Cancel ALL pending queued agent commands?')) return;
    try{ const r=await postJSON('/agent_commands/cancel_all',{reason:'Cancelled from Integrations section'},15000); say((r&&r.message)||'Pending commands cancelled'); await refreshQueuedCommands1840(); }
    catch(e){ say('Cancel all failed: '+(e.message||e)); }
  };
  window.saveWatchTowerIntegration1840=async function(){
    const endpoint=$q('#wt_endpoint_1840')?.value||'/api/watchtower/data';
    const status=$q('#wt_status_1840')?.value||'Active';
    const notes=$q('#wt_notes_1840')?.value||'DPN WatchTower live bridge for ECS data exchange';
    try{ const r=await postJSON('/watchtower/register-integration',{endpoint,status,notes},10000); say((r&&r.message)||'WatchTower bridge saved'); await loadFastData(true); }
    catch(e){ say('WatchTower save failed: '+(e.message||e)); }
  };
  window.testWatchTowerEvent1840=async function(){
    try{ const r=await postJSON('/watchtower/test-event',{severity:'High',title:'DPN WatchTower Integration Test',message:'Test event from ECS Integrations section'},10000); say((r&&r.message)||'WatchTower test event sent'); await loadFastData(true); }
    catch(e){ say('WatchTower test failed: '+(e.message||e)); }
  };
  window.integrations1840=async function(force=false){
    setCurrent('integrations');
    const view=$q('#view');
    if(view){
      view.innerHTML=`<div class="rtLiveBar"><span class="livePulse"></span><b>DPN ECS v18.40 Integrations</b><span>Fast load • API key editing • queued command cancellation</span><button onclick="openIntegrationsDocs1840()">Download Setup PDF</button><button onclick="integrations1840(true)">Refresh</button></div><div id="integrationsKpis1840" class="grid">${K('Integrations','--','good')}${K('Webhook Rules','--','purple')}${K('Pending Commands','--','bad')}${K('Webhook Events','--','warn')}</div>${integrationsShell()}`;
    }
    loadFastData(force).catch(e=>{ const v=$q('#view'); if(v) v.innerHTML=`<div class="card bad"><h3>Integrations failed to load</h3><p>${H(e.message||e)}</p><button onclick="integrations1840(true)">Try Again</button></div>`; });
  };

  const previousShow=window.show || (typeof show==='function'?show:null);
  window.show=async function(name){ const route=routeName(name||'dashboard'); if(route==='integrations') return window.integrations1840(false); return previousShow?previousShow(name):undefined; };
  try{ show=window.show; }catch(e){}
  const previousRefresh=window.refreshAll || (typeof refreshAll==='function'?refreshAll:null);
  window.refreshAll=async function(){ const route=routeName(window.current||''); if(route==='integrations') return window.integrations1840(true); return previousRefresh?previousRefresh():undefined; };
  try{ refreshAll=window.refreshAll; }catch(e){}

  const style=document.createElement('style');
  style.textContent=`.integrationAdd1840{grid-template-columns:repeat(auto-fit,minmax(160px,1fr));margin-bottom:12px}.integrationsEditTable1840 input,.integrationsEditTable1840 select{min-width:120px;max-width:220px}.apiKeyEdit1840{display:flex;gap:6px;align-items:center}.apiKeyEdit1840 input{min-width:150px}.endpointLine1840{display:flex;align-items:center;justify-content:space-between;gap:10px;border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:9px;margin:8px 0;background:rgba(0,0,0,.16)}.endpointLine1840 code{color:#ff4b4b}.dpnUpdating1840{opacity:.55;pointer-events:none}.inlineActions{display:flex;gap:8px;flex-wrap:wrap;align-items:center}`;
  document.head.appendChild(style);
  setTimeout(()=>{ $$('aside button').forEach(btn=>{const txt=(btn.textContent||'').toLowerCase(); if(txt.includes('integrations')||txt.includes('hooks')){btn.dataset.route='integrations'; btn.onclick=(ev)=>{ev.preventDefault();ev.stopPropagation();window.show('integrations');};}}); const brand=$q('.socBrand small'); if(brand) brand.textContent='DPN ECS Enterprise v18.40'; const side=$q('.sideLogo small'); if(side) side.textContent='ECS Enterprise v18.40'; },250);
  console.log('DPN v18.40 fast integrations loaded');
})();
