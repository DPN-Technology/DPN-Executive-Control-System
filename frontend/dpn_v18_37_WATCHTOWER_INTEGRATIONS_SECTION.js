/* DPN ECS v18.37 - WatchTower Integrations Section
   Adds a real WatchTower Bridge panel inside Integrations without changing Command Center/CCTV/Alerts routing.
*/
(function(){
  'use strict';
  if(window.DPN_V1837_WATCHTOWER_INTEGRATIONS_LOADED) return;
  window.DPN_V1837_WATCHTOWER_INTEGRATIONS_LOADED = true;

  const $q=(s)=>document.querySelector(s);
  const H=(v)=> (typeof esc==='function' ? esc(v) : String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])));
  const B=(v,c='')=> (typeof badge==='function' ? badge(v,c) : `<span class="pill">${H(v)}</span>`);
  const K=(t,n,c='good')=> (typeof kpi==='function' ? kpi(t,n,c) : `<div class="card kpi"><small>${H(t)}</small><br><b>${H(n)}</b></div>`);
  const say=(m)=> (typeof toast==='function' ? toast(m) : console.log(m));
  const apiTimed=(path,opts={},ms=8000)=>{let timer;return Promise.race([
    (typeof api==='function'?api(path,opts):Promise.reject(new Error('API helper unavailable'))),
    new Promise((_,rej)=>{timer=setTimeout(()=>rej(new Error('Timed out: '+path)),ms);})
  ]).finally(()=>clearTimeout(timer));};
  const statusClass=(v)=>/online|active|ok|received/i.test(String(v||''))?'good':/offline|error|down|failed|critical/i.test(String(v||''))?'bad':'warn';
  const state={config:null,fast:null,loading:false};

  function routeName(name){
    return String(name||'').toLowerCase().replace(/[\s-]+/g,'_');
  }

  function endpointRow(method,label,path,body){
    const sample = body ? JSON.stringify(body,null,2) : '';
    return `<div class="watchEndpoint1837">
      <div><b>${H(method)}</b> <code>${H(path)}</code><br><small>${H(label)}</small></div>
      <div class="inlineActions"><button onclick="copyWatchTower1837('${H(path)}')">Copy Endpoint</button>${sample?`<button onclick="copyWatchTowerPayload1837('${encodeURIComponent(sample)}')">Copy Payload</button>`:''}</div>
    </div>`;
  }

  function nodesTable(nodes){
    if(!nodes || !nodes.length) return '<div class="card"><h3>WatchTower Nodes</h3><p>No WatchTower nodes have checked in yet. Once the WatchTower app posts to <b>/api/watchtower/heartbeat</b> or <b>/api/watchtower/data</b>, nodes will appear here.</p></div>';
    return `<div class="card"><div class="sectionTitle"><h3>WatchTower Nodes</h3><button onclick="integrations1837(true)">Refresh Nodes</button></div>
      <div class="tableWrap"><table><thead><tr><th>Node ID</th><th>Hostname</th><th>IP</th><th>Version</th><th>Status</th><th>Last Seen</th></tr></thead><tbody>
      ${nodes.map(n=>`<tr><td>${H(n.node_id)}</td><td>${H(n.hostname)}</td><td>${H(n.ip)}</td><td>${H(n.version)}</td><td>${B(n.status,statusClass(n.status))}</td><td>${H(n.last_seen||'Never')}</td></tr>`).join('')}
      </tbody></table></div></div>`;
  }

  function integrationsTable(rows){
    const wt=(rows||[]).filter(r=>String(r.type||'').toLowerCase()==='watchtower' || /watchtower/i.test(String(r.name||'')));
    const others=(rows||[]).filter(r=>!wt.includes(r));
    const render=(list,title)=>`<div class="card"><h3>${H(title)}</h3>${list.length && typeof renderTable==='function' ? renderTable(list,['name','type','endpoint','api_key','status','notes','created'],'') : '<p>No records found.</p>'}</div>`;
    return render(wt,'DPN WatchTower Bridge Records') + render(others,'Other ECS Integrations / Hooks');
  }

  function eventRows(rows){
    rows=rows||[];
    const wt=rows.filter(r=>/watchtower/i.test(String(r.source||''))).slice(0,25);
    if(!wt.length) return '<div class="card"><h3>Recent WatchTower Events</h3><p>No WatchTower events have been received yet.</p></div>';
    return `<div class="card"><h3>Recent WatchTower Events</h3><div class="tableWrap"><table><thead><tr><th>ID</th><th>Source</th><th>Type</th><th>Status</th><th>Created</th></tr></thead><tbody>${wt.map(e=>`<tr><td>${H(e.id)}</td><td>${H(e.source)}</td><td>${H(e.event_type)}</td><td>${B(e.status,statusClass(e.status))}</td><td>${H(e.created)}</td></tr>`).join('')}</tbody></table></div></div>`;
  }

  function commandRows(rows){
    rows=rows||[];
    const wt=rows.filter(r=>/watchtower/i.test(JSON.stringify(r).toLowerCase())).slice(0,25);
    if(!wt.length) return '<div class="card"><h3>WatchTower Commands</h3><p>No WatchTower-specific queued commands yet.</p></div>';
    return `<div class="card"><h3>WatchTower Commands</h3>${typeof renderTable==='function'?renderTable(wt,['agent_id','server_id','command','status','issued_by','created','completed'],''):'Commands loaded'}</div>`;
  }

  function render(){
    const cfg=state.config||{};
    const fast=state.fast||{};
    const endpoints=cfg.endpoints||{};
    const payloads=cfg.payloads||{};
    const nodes=cfg.nodes||[];
    const integrations=(cfg.integrations&&cfg.integrations.length?cfg.integrations:fast.integrations)||[];
    const online=cfg.online_nodes||0;
    const total=cfg.node_count||nodes.length||0;
    const view=$q('#view'); if(!view) return;
    try{ current='integrations'; window.current='integrations'; }catch(e){}
    view.innerHTML=`
      <div class="sectionTitle"><div><h2>DPN Integrations / WatchTower Bridge</h2><small>Manage ECS hooks, DPN WatchTower live-data exchange, node status, and bridge test tools.</small></div><div class="inlineActions"><button onclick="integrations1837(true)">Refresh</button><button onclick="saveWatchTowerIntegration1837()">Save WatchTower Bridge</button><button onclick="testWatchTowerEvent1837()">Send Test Event</button></div></div>
      <div class="grid">${K('WatchTower Nodes',total,'purple')}${K('Online Nodes',online,online?'good':'bad')}${K('Integrations',(fast.counts&&fast.counts.integrations)||integrations.length,'good')}${K('Webhook Events',(fast.counts&&fast.counts.events)||0,'warn')}${K('Pending Commands',(fast.counts&&fast.counts.pending_commands)||0,'bad')}</div>
      <div class="card watchTowerHero1837">
        <div class="sectionTitle"><div><h3>DPN WatchTower Bridge</h3><p>Connect the standalone DPN WatchTower app to ECS so WatchTower can receive live ECS data and send server, CCTV, RFID door, alert, and heartbeat data back into ECS.</p></div>${B(total?`${online}/${total} Online`:'Waiting for heartbeat', total?'good':'warn')}</div>
        <div class="form form1837">
          <label>Bridge Endpoint<input id="wt_endpoint_1837" value="${H(endpoints.watchtower_data_push||'/api/watchtower/data')}"></label>
          <label>Status<select id="wt_status_1837"><option>Active</option><option>Maintenance</option><option>Disabled</option></select></label>
          <label>Notes<input id="wt_notes_1837" value="DPN WatchTower live bridge for ECS data exchange"></label>
        </div>
        <p><b>Required header:</b> <code>${H(cfg.agent_key_header||'X-DPN-Agent-Key')}</code> using the same agent key configured in ECS <code>.env</code>. Agent key configured: ${B(cfg.agent_key_set?'Yes':'No',cfg.agent_key_set?'good':'bad')}</p>
      </div>
      <div class="grid grid1837">
        <div class="card"><h3>WatchTower Pulls From ECS</h3>
          ${endpointRow('GET','WatchTower pulls full live ECS snapshot',endpoints.ecs_live_pull||'/api/ecs/live')}
          ${endpointRow('GET','Alias for live ECS snapshot',endpoints.watchtower_live_pull||'/api/watchtower/live')}
        </div>
        <div class="card"><h3>WatchTower Pushes To ECS</h3>
          ${endpointRow('POST','Push servers, CCTV, doors, alerts, and node heartbeat',endpoints.watchtower_data_push||'/api/watchtower/data',payloads.data)}
          ${endpointRow('POST','Heartbeat-only check-in',endpoints.watchtower_heartbeat||'/api/watchtower/heartbeat',payloads.heartbeat)}
          ${endpointRow('POST','Send WatchTower event into ECS hooks and alerts',endpoints.watchtower_event||'/api/watchtower/event',payloads.event)}
        </div>
      </div>
      ${nodesTable(nodes)}
      ${integrationsTable(integrations)}
      <div class="grid grid1837">${eventRows(fast.events||[])}${commandRows(fast.commands||[])}</div>
      <div class="card"><h3>Example WatchTower Data Payload</h3><pre>${H(JSON.stringify(payloads.data||{},null,2))}</pre></div>
    `;
  }

  window.integrations1837=async function(force=false){
    const view=$q('#view');
    if(view && !state.config){view.innerHTML='<div class="card"><h2>Opening Integrations...</h2><p>Loading DPN WatchTower bridge status and integration records.</p></div>';}
    try{
      const [cfg,fast]=await Promise.all([
        apiTimed('/watchtower/config'+(force?'?t='+Date.now():''),{},8000).catch(e=>({error:e.message,nodes:[],integrations:[],endpoints:{},payloads:{}})),
        apiTimed('/integrations/fast'+(force?'?t='+Date.now():''),{},8000).catch(e=>({error:e.message,integrations:[],events:[],commands:[],counts:{}}))
      ]);
      state.config=cfg; state.fast=fast; render();
      if(cfg.error) say('WatchTower config warning: '+cfg.error);
    }catch(e){
      if(view) view.innerHTML=`<div class="card bad"><h3>Integrations failed to load</h3><p>${H(e.message||e)}</p></div>`;
    }
  };

  window.copyWatchTower1837=function(text){
    const value='/api'+String(text||'').replace(/^\/api/,'');
    if(navigator.clipboard) navigator.clipboard.writeText(value).then(()=>say('Copied '+value)).catch(()=>say(value));
    else say(value);
  };
  window.copyWatchTowerPayload1837=function(encoded){
    const value=decodeURIComponent(encoded||'');
    if(navigator.clipboard) navigator.clipboard.writeText(value).then(()=>say('Payload copied')).catch(()=>say('Copy failed'));
    else say(value);
  };
  window.saveWatchTowerIntegration1837=async function(){
    const endpoint=$q('#wt_endpoint_1837')?.value||'/api/watchtower/data';
    const status=$q('#wt_status_1837')?.value||'Active';
    const notes=$q('#wt_notes_1837')?.value||'DPN WatchTower live bridge for ECS data exchange';
    const r=await apiTimed('/watchtower/register-integration',{method:'POST',body:JSON.stringify({endpoint,status,notes})},8000);
    say(r.message||'WatchTower bridge saved');
    await window.integrations1837(true);
  };
  window.testWatchTowerEvent1837=async function(){
    const r=await apiTimed('/watchtower/test-event',{method:'POST',body:JSON.stringify({severity:'High',title:'DPN WatchTower Integration Test',message:'Test event from ECS Integrations section'})},8000);
    say(r.message||'WatchTower test event sent');
    await window.integrations1837(true);
  };



  // v18.37: Clear buttons for every section that has a numbered attention badge.
  const CLEARABLE1837={
    dashboard:'Command Center',servers:'Servers & Systems',agent_hosts:'Monitoring Agents',integrations:'Integrations / Hooks',doors:'RFID Doors',users:'Users / Clearances',rfid_cards:'RFID Cards',inventory:'Inventory',email:'Company Email',cctv:'CCTV Security',alerts:'Alerts',door_events:'Door Events',webhook_events:'Webhook Events',audit_logs:'Audit Logs'
  };
  function keyFromBtn1837(btn){
    try{ if(typeof navKeyFromButtonV1410==='function') return navKeyFromButtonV1410(btn); }catch(e){}
    const txt=String(btn?.dataset?.label||btn?.textContent||'').toLowerCase().replace(/\s+/g,' ').trim();
    const pairs=[['dashboard',['command center']],['servers',['servers','systems']],['agent_hosts',['monitoring agents']],['integrations',['integrations','hooks']],['doors',['rfid doors']],['users',['users','clearances']],['rfid_cards',['rfid cards']],['inventory',['inventory']],['email',['company email']],['cctv',['cctv']],['alerts',['alerts']],['door_events',['door events']],['webhook_events',['webhook events']],['audit_logs',['audit logs']]];
    const hit=pairs.find(p=>p[1].some(t=>txt.includes(t)));
    return hit?hit[0]:'';
  }
  async function counts1837(force=false){
    try{ if(typeof _v1415Counts==='function') return await _v1415Counts(force); }catch(e){}
    try{ return await apiTimed('/section_counts'+(force?'?t='+Date.now():''),{},5000); }catch(e){ return {}; }
  }
  function installGlobalClear1837(){
    const header=$q('.socHeader'); if(!header || $q('#clearAllNumberedAlerts1837')) return;
    const b=document.createElement('button');
    b.id='clearAllNumberedAlerts1837';
    b.className='clearAllAlertsBtn1837';
    b.title='Clear/acknowledge every section that has a numbered attention badge';
    b.textContent='Clear Numbered Alerts';
    b.onclick=(ev)=>{ev.preventDefault(); ev.stopPropagation(); window.clearAllNumberedAlertsV1837();};
    const bell=$q('.bellBtn');
    if(bell && bell.parentElement===header) bell.insertAdjacentElement('afterend',b); else header.appendChild(b);
  }
  function installNavClearButtons1837(counts){
    counts=counts||{};
    document.querySelectorAll('aside button').forEach(btn=>{
      const key=keyFromBtn1837(btn);
      let mini=btn.querySelector('.sectionClearMini1837');
      const n=Number(counts[key]||0);
      if(!key || !CLEARABLE1837[key] || n<=0){ if(mini) mini.remove(); return; }
      if(!mini){
        mini=document.createElement('span');
        mini.className='sectionClearMini1837';
        mini.setAttribute('role','button');
        mini.setAttribute('tabindex','0');
        btn.appendChild(mini);
      }
      mini.textContent='Clear';
      mini.title='Clear '+CLEARABLE1837[key]+' alerts';
      mini.onclick=(ev)=>{ev.preventDefault(); ev.stopPropagation(); window.clearSectionAlerts1837(key);};
      mini.onkeydown=(ev)=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault(); ev.stopPropagation(); window.clearSectionAlerts1837(key);}};
    });
  }
  window.refreshNumberedAlertClearButtons1837=async function(force=false){
    installGlobalClear1837();
    const counts=await counts1837(force);
    installNavClearButtons1837(counts);
    return counts;
  };
  window.clearSectionAlerts1837=async function(key){
    key=String(key||window.current||current||'').toLowerCase();
    if(!CLEARABLE1837[key]) return say('This section has no clearable alert count.');
    if(!confirm('Clear/acknowledge all numbered alerts for '+CLEARABLE1837[key]+'? Records stay in the system.')) return;
    const r=await apiTimed('/sections/'+key+'/clear',{method:'POST',body:'{}'},8000);
    say(r.message||('Cleared '+CLEARABLE1837[key]));
    try{ if(typeof window.dpnPerfFlushCache==='function') window.dpnPerfFlushCache(); }catch(e){}
    try{ if(typeof updateHeaderStatus==='function') await updateHeaderStatus(true); }catch(e){}
    await window.refreshNumberedAlertClearButtons1837(true).catch(()=>{});
    if(String(window.current||current||'')===key && typeof show==='function') await show(key);
  };
  window.clearAllNumberedAlertsV1837=async function(){
    const counts=await counts1837(true);
    const sections=Object.keys(CLEARABLE1837).filter(k=>Number(counts[k]||0)>0);
    if(!sections.length) return say('No numbered section alerts to clear.');
    const label=sections.map(k=>CLEARABLE1837[k]+' ('+counts[k]+')').join(', ');
    if(!confirm('Clear/acknowledge all numbered section alerts?\n\n'+label+'\n\nRecords stay in the system.')) return;
    let total=0;
    for(const key of sections){
      try{ const r=await apiTimed('/sections/'+key+'/clear',{method:'POST',body:'{}'},8000); total+=Number(r.cleared||0); }
      catch(e){ console.warn('Clear failed for '+key,e); }
    }
    try{ if(typeof window.dpnPerfFlushCache==='function') window.dpnPerfFlushCache(); }catch(e){}
    try{ if(typeof updateHeaderStatus==='function') await updateHeaderStatus(true); }catch(e){}
    await window.refreshNumberedAlertClearButtons1837(true).catch(()=>{});
    say('Cleared/acknowledged '+total+' item(s) across numbered sections.');
    if(typeof show==='function') await show(window.current||current||'dashboard');
  };
  const baseUpdateBadges1837=window.updateSectionBadges || (typeof updateSectionBadges==='function'?updateSectionBadges:null);
  if(baseUpdateBadges1837){
    window.updateSectionBadges=async function(force=false){
      const r=await baseUpdateBadges1837(force);
      await window.refreshNumberedAlertClearButtons1837(force).catch(()=>{});
      return r;
    };
    try{ updateSectionBadges=window.updateSectionBadges; }catch(e){}
  }

  const baseShow=window.show;
  window.show=async function(name){
    let result;
    if(routeName(name)==='integrations') result = await window.integrations1837(false);
    else if(typeof baseShow==='function') result = await baseShow(name);
    await window.refreshNumberedAlertClearButtons1837(false).catch(()=>{});
    return result;
  };
  try{ show=window.show; }catch(e){}
  const baseRefresh=window.refreshAll;
  window.refreshAll=async function(){
    let result;
    if(routeName(window.current||current)==='integrations') result = await window.integrations1837(true);
    else if(typeof baseRefresh==='function') result = await baseRefresh();
    await window.refreshNumberedAlertClearButtons1837(true).catch(()=>{});
    return result;
  };
  try{ refreshAll=window.refreshAll; }catch(e){}

  const style=document.createElement('style');
  style.textContent=`.watchTowerHero1837{border-color:rgba(255,0,60,.55)}.watchEndpoint1837{display:flex;align-items:center;justify-content:space-between;gap:12px;border:1px solid rgba(255,255,255,.08);border-radius:12px;padding:10px;margin:8px 0;background:rgba(0,0,0,.22)}.watchEndpoint1837 code{color:#ff4646}.form1837{grid-template-columns:repeat(auto-fit,minmax(220px,1fr))}.form1837 label{display:flex;flex-direction:column;gap:6px;font-size:12px;color:#bbb}.grid1837{align-items:start}pre{white-space:pre-wrap;word-break:break-word}.clearAllAlertsBtn1837{border-color:rgba(255,40,70,.55);box-shadow:0 0 12px rgba(255,0,40,.12)}aside button{position:relative}.sectionClearMini1837{display:inline-flex;align-items:center;justify-content:center;margin-left:auto;padding:2px 6px;border:1px solid rgba(255,70,70,.5);border-radius:999px;font-size:10px;line-height:1;color:#fff;background:rgba(180,0,30,.45);cursor:pointer}.sectionClearMini1837:hover{background:rgba(255,0,40,.75)}aside button .sectionCountBadge:not(.hiddenCount)+.sectionClearMini1837{display:inline-flex}`;
  document.head.appendChild(style);
  setTimeout(()=>{const brand=$q('.socBrand small'); if(brand)brand.textContent='DPN ECS Enterprise v18.37'; const side=$q('.sideLogo small'); if(side)side.textContent='ECS Enterprise v18.37';},200);
  installGlobalClear1837();
  window.refreshNumberedAlertClearButtons1837(false).catch(()=>{});
  console.log('DPN v18.37 WatchTower Integrations Section loaded');
})();
