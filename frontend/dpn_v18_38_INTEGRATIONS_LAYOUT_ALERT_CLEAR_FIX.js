/* DPN ECS v18.38 - Integrations Layout + Alert Clear Fix
   Restores the original Integrations/Hooks layout and adds WatchTower inside it.
   Also hardens numbered alert clearing so backend records, sidebar badges, and cached counts update together.
*/
(function(){
  'use strict';
  if(window.DPN_V1838_INTEGRATIONS_ALERT_CLEAR_LOADED) return;
  window.DPN_V1838_INTEGRATIONS_ALERT_CLEAR_LOADED = true;

  const $q=(s)=>document.querySelector(s);
  const $$=(s)=>Array.from(document.querySelectorAll(s));
  const H=(v)=> (typeof esc==='function' ? esc(v) : String(v??'').replace(/[&<>'"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[m])));
  const B=(v,c='')=> (typeof badge==='function' ? badge(v,c) : `<span class="pill ${H(c)}">${H(v)}</span>`);
  const T=(rows,cols,action='')=> (typeof renderTable==='function' ? renderTable(rows||[],cols,action) : '<p>Table renderer unavailable.</p>');
  const say=(m)=> (typeof toast==='function' ? toast(m) : console.log(m));
  function routeName(name){return String(name||'').toLowerCase().replace(/[\s-]+/g,'_');}
  function apiTimed(path, opts={}, ms=8000){
    let timer;
    const req=(typeof api==='function') ? api(path, opts) : Promise.reject(new Error('API helper unavailable'));
    return Promise.race([req,new Promise((_,rej)=>{timer=setTimeout(()=>rej(new Error('Timed out: '+path)),ms);})]).finally(()=>clearTimeout(timer));
  }
  function flushCountCaches(){
    try{ if(typeof PERF_V1415!=='undefined'){ PERF_V1415.counts=null; PERF_V1415.countsAt=0; PERF_V1415.headerAt=0; PERF_V1415.countsBusy=null; PERF_V1415.headerBusy=null; } }catch(e){}
    try{ if(typeof window.dpnPerfFlushCache==='function') window.dpnPerfFlushCache(); }catch(e){}
    try{ if(window.DPN_V1835_FAST_SECTIONS_LOADED && window.refreshNumberedAlertClearButtons1837){ /* no-op guard */ } }catch(e){}
  }

  const CLEARABLE={
    dashboard:'Command Center',servers:'Servers & Systems',agent_hosts:'Monitoring Agents',integrations:'Integrations / Hooks',doors:'RFID Doors',users:'Users / Clearances',rfid_cards:'RFID Cards',clearance_matrix:'Clearance Matrix',inventory:'Inventory',email:'Company Email',cctv:'CCTV Security',alerts:'Alerts',door_events:'Door Events',webhook_events:'Webhook Events',audit_logs:'Audit Logs'
  };
  const NAV_PAIRS=[['dashboard',['command center']],['servers',['servers','systems']],['agent_hosts',['monitoring agents']],['integrations',['integrations','hooks']],['doors',['rfid doors']],['users',['users','clearances']],['rfid_cards',['rfid cards']],['clearance_matrix',['clearance matrix']],['inventory',['inventory']],['email',['company email']],['cctv',['cctv security','cctv']],['alerts',['alerts']],['door_events',['door events']],['webhook_events',['webhook events']],['audit_logs',['audit logs']]];
  function keyFromButton(btn){
    try{ if(typeof navKeyFromButtonV1410==='function') return navKeyFromButtonV1410(btn); }catch(e){}
    const txt=String(btn?.dataset?.label||btn?.textContent||'').toLowerCase().replace(/\s+/g,' ').trim();
    const hit=NAV_PAIRS.find(p=>p[1].some(term=>txt.includes(term)));
    return hit?hit[0]:'';
  }
  async function getCounts(force=false){
    flushCountCaches();
    try{ if(typeof _v1415Counts==='function') return await _v1415Counts(!!force); }catch(e){}
    try{ return await apiTimed('/section_counts'+(force?'?t='+Date.now():''),{},5000); }catch(e){ return {}; }
  }
  function ensureGlobalClearButton(){
    const header=$q('.socHeader') || $q('header') || $q('.topbar');
    if(!header || $q('#clearAllNumberedAlerts1838')) return;
    const b=document.createElement('button');
    b.id='clearAllNumberedAlerts1838';
    b.className='clearAllAlertsBtn1838';
    b.textContent='Clear Numbered Alerts';
    b.title='Clear/acknowledge every section with a sidebar number';
    b.onclick=(ev)=>{ev.preventDefault(); ev.stopPropagation(); window.clearAllNumberedAlertsV1838();};
    const bell=$q('.bellBtn');
    if(bell && bell.parentElement===header) bell.insertAdjacentElement('afterend',b); else header.appendChild(b);
  }
  function updateMiniButtons(counts){
    counts=counts||{};
    $$('aside button').forEach(btn=>{
      const key=keyFromButton(btn);
      let mini=btn.querySelector('.sectionClearMini1838');
      const n=Number(counts[key]||0);
      if(!key || !CLEARABLE[key] || n<=0){ if(mini) mini.remove(); return; }
      if(!mini){
        mini=document.createElement('span');
        mini.className='sectionClearMini1838';
        mini.setAttribute('role','button');
        mini.setAttribute('tabindex','0');
        btn.appendChild(mini);
      }
      mini.textContent='Clear';
      mini.title='Clear '+CLEARABLE[key]+' attention count';
      mini.onclick=(ev)=>{ev.preventDefault(); ev.stopPropagation(); window.clearSectionAlerts1838(key);};
      mini.onkeydown=(ev)=>{ if(ev.key==='Enter'||ev.key===' '){ev.preventDefault(); ev.stopPropagation(); window.clearSectionAlerts1838(key);} };
    });
  }
  async function repaintBadges(force=true){
    flushCountCaches();
    let counts={};
    try{ counts=await apiTimed('/section_counts?t='+Date.now(),{},5000); }catch(e){ counts={}; }
    // Push fresh counts into the old v14.15 cache so old badge code cannot restore stale numbers.
    try{ if(typeof PERF_V1415!=='undefined'){ PERF_V1415.counts=counts; PERF_V1415.countsAt=Date.now(); PERF_V1415.headerAt=0; } }catch(e){}
    try{
      $$('aside button').forEach(btn=>{
        const key=keyFromButton(btn);
        if(!key) return;
        let badgeEl=btn.querySelector('.sectionCountBadge');
        if(!badgeEl && typeof ensureNavBadgeV1410==='function') badgeEl=ensureNavBadgeV1410(btn,key);
        if(!badgeEl) return;
        const n=Number(counts[key]||0);
        badgeEl.textContent=n>99?'99+':String(n);
        badgeEl.classList.toggle('hiddenCount',n<=0);
        btn.classList.toggle('hasSectionCount',n>0);
        btn.title=n>0?`${btn.dataset.label||btn.textContent.trim()} — ${n} item(s) need attention`:(btn.dataset.label||btn.textContent.trim());
      });
    }catch(e){}
    updateMiniButtons(counts);
    try{ const bell=$q('#alertBadge'); if(bell) bell.textContent=Number(counts.alerts||0); }catch(e){}
    try{ if(force && typeof updateHeaderStatus==='function') await updateHeaderStatus(true); }catch(e){}
    return counts;
  }

  window.refreshNumberedAlertClearButtons1838=async function(force=false){
    ensureGlobalClearButton();
    const counts=await repaintBadges(force);
    return counts;
  };
  window.clearSectionAlerts1838=async function(key){
    key=routeName(key||window.current||(typeof current!=='undefined'?current:''));
    if(!CLEARABLE[key]) return say('This section has no clearable alert count.');
    if(!confirm('Clear/acknowledge all numbered alerts for '+CLEARABLE[key]+'? Records stay in the system.')) return;
    const r=await apiTimed('/sections/'+key+'/clear',{method:'POST',body:'{}'},10000);
    say((r&&r.message)||('Cleared '+CLEARABLE[key]));
    await repaintBadges(true);
    // Refresh only the current section, using the normal router.
    try{ if(routeName(window.current||(typeof current!=='undefined'?current:''))===key && typeof show==='function') await show(key); }catch(e){}
  };
  window.clearAllNumberedAlertsV1838=async function(){
    const counts=await getCounts(true);
    const sections=Object.keys(CLEARABLE).filter(k=>Number(counts[k]||0)>0);
    if(!sections.length){ await repaintBadges(true); return say('No numbered section alerts to clear.'); }
    const label=sections.map(k=>CLEARABLE[k]+' ('+counts[k]+')').join(', ');
    if(!confirm('Clear/acknowledge all numbered section alerts?\n\n'+label+'\n\nRecords stay in the system.')) return;
    let r;
    try{ r=await apiTimed('/sections/clear_all_numbered',{method:'POST',body:JSON.stringify({sections})},15000); }
    catch(e){
      let total=0;
      for(const key of sections){ try{ const one=await apiTimed('/sections/'+key+'/clear',{method:'POST',body:'{}'},9000); total+=Number(one.cleared||0); }catch(err){ console.warn('Clear failed for '+key,err); } }
      r={cleared:total,message:'Cleared/acknowledged '+total+' item(s).'};
    }
    say((r&&r.message)||'Numbered alerts cleared');
    await repaintBadges(true);
    try{ if(typeof show==='function') await show(window.current||(typeof current!=='undefined'?current:'dashboard')); }catch(e){}
  };
  // Route older clear buttons through the hardened clearer.
  window.clearSectionAlerts1837=window.clearSectionAlerts1838;
  window.clearSectionAlerts1835=window.clearSectionAlerts1838;
  window.clearSectionAlertsV1812=window.clearSectionAlerts1838;
  try{ clearSectionAlertsV1411=window.clearSectionAlerts1838; }catch(e){}

  function endpointLine(method,label,path){
    const full='/api'+String(path||'').replace(/^\/api/,'');
    return `<div class="integrationEndpoint1838"><div><b>${H(method)}</b> <code>${H(full)}</code><br><small>${H(label)}</small></div><button onclick="copyText1838('${H(full)}')">Copy</button></div>`;
  }
  function watchTowerPanel(cfg){
    cfg=cfg||{};
    const endpoints=cfg.endpoints||{};
    const nodes=cfg.nodes||[];
    const total=Number(cfg.node_count||nodes.length||0);
    const online=Number(cfg.online_nodes||0);
    const nodeRows=nodes.slice(0,10);
    const nodeTable=nodeRows.length ? `<div class="tableWrap"><table><thead><tr><th>Node</th><th>Host</th><th>IP</th><th>Status</th><th>Last Seen</th></tr></thead><tbody>${nodeRows.map(n=>`<tr><td>${H(n.node_id)}</td><td>${H(n.hostname)}</td><td>${H(n.ip)}</td><td>${B(n.status)}</td><td>${H(n.last_seen||'Never')}</td></tr>`).join('')}</tbody></table></div>` : '<p>No WatchTower nodes have checked in yet.</p>';
    return `<h3>DPN WatchTower Integration</h3>
      <div class="card watchtowerCard1838">
        <div class="sectionTitle"><div><h3>WatchTower Bridge</h3><p>Live ECS data exchange for DPN WatchTower. WatchTower can pull ECS live data and push server, CCTV, RFID door, alert, and heartbeat data back into ECS.</p></div><div>${B(total?`${online}/${total} Online`:'Waiting for Heartbeat')}</div></div>
        <div class="form watchtowerForm1838"><input id="wt_endpoint_1838" value="${H(endpoints.watchtower_data_push||'/api/watchtower/data')}" placeholder="WatchTower Push Endpoint"><select id="wt_status_1838"><option>Active</option><option>Maintenance</option><option>Disabled</option></select><input id="wt_notes_1838" value="DPN WatchTower live bridge for ECS data exchange" placeholder="Notes"></div>
        <div class="inlineActions"><button onclick="saveWatchTowerIntegration1838()">Save WatchTower Bridge</button><button onclick="testWatchTowerEvent1838()">Send Test Event</button><button onclick="integrations1838(true)">Refresh WatchTower</button></div>
        <p><b>Required Header:</b> <code>${H(cfg.agent_key_header||'X-DPN-Agent-Key')}</code> • Agent key configured: ${B(cfg.agent_key_set?'Yes':'No')}</p>
        <div class="grid watchtowerGrid1838"><div class="card"><h3>Pull From ECS</h3>${endpointLine('GET','Full live ECS snapshot',endpoints.ecs_live_pull||'/api/ecs/live')}${endpointLine('GET','WatchTower live snapshot alias',endpoints.watchtower_live_pull||'/api/watchtower/live')}</div><div class="card"><h3>Push To ECS</h3>${endpointLine('POST','Send servers, CCTV, doors, alerts, and node data',endpoints.watchtower_data_push||'/api/watchtower/data')}${endpointLine('POST','Heartbeat-only check-in',endpoints.watchtower_heartbeat||'/api/watchtower/heartbeat')}${endpointLine('POST','Send WatchTower event into ECS',endpoints.watchtower_event||'/api/watchtower/event')}</div></div>
        <h3>WatchTower Nodes</h3>${nodeTable}
      </div>`;
  }
  window.copyText1838=function(text){ if(navigator.clipboard) navigator.clipboard.writeText(String(text||'')).then(()=>say('Copied')).catch(()=>say(String(text||''))); else say(String(text||'')); };
  window.saveWatchTowerIntegration1838=async function(){
    const endpoint=$q('#wt_endpoint_1838')?.value||'/api/watchtower/data';
    const status=$q('#wt_status_1838')?.value||'Active';
    const notes=$q('#wt_notes_1838')?.value||'DPN WatchTower live bridge for ECS data exchange';
    const r=await apiTimed('/watchtower/register-integration',{method:'POST',body:JSON.stringify({endpoint,status,notes})},10000);
    say((r&&r.message)||'WatchTower bridge saved');
    await window.integrations1838(true);
  };
  window.testWatchTowerEvent1838=async function(){
    const r=await apiTimed('/watchtower/test-event',{method:'POST',body:JSON.stringify({severity:'High',title:'DPN WatchTower Integration Test',message:'Test event from ECS Integrations section'})},10000);
    say((r&&r.message)||'WatchTower test event sent');
    await window.integrations1838(true);
  };
  window.integrations1838=async function(force=false){
    const view=$q('#view');
    try{ current='integrations'; window.current='integrations'; }catch(e){}
    const title=$q('#title'); if(title) title.textContent='INTEGRATIONS';
    if(view && force) view.classList.add('dpnUpdating1838');
    try{
      const [ints,rules,cmds,cfg]=await Promise.all([
        apiTimed('/integrations'+(force?'?t='+Date.now():''),{},8000).catch(()=>[]),
        apiTimed('/webhook_rules'+(force?'?t='+Date.now():''),{},8000).catch(()=>[]),
        apiTimed('/agent_commands'+(force?'?t='+Date.now():''),{},8000).catch(()=>[]),
        apiTimed('/watchtower/config'+(force?'?t='+Date.now():''),{},8000).catch(e=>({error:e.message,nodes:[],endpoints:{},payloads:{}}))
      ]);
      if(view){
        view.innerHTML=`<h3>Advanced Webhook Receiver</h3><div class="card"><p>Send POST alerts to <b>/api/webhook/SOURCE</b> with header <b>X-DPN-Agent-Key</b>. Critical/High events become alerts automatically.</p><pre>{"type":"ups","severity":"Critical","title":"UPS Battery Low","message":"Runtime under threshold"}</pre></div>${watchTowerPanel(cfg)}<h3>Webhook Rules</h3>${T(rules,['name','source','event_type','min_severity','action','enabled','created'],'delete')}<h3>Integrations</h3>${T(ints,['name','type','endpoint','api_key','status','notes','created'],'')}<h3>Queued Agent Commands</h3>${T(cmds,['agent_id','server_id','command','status','issued_by','result','created','completed'],'')}`;
      }
      if(cfg&&cfg.error) say('WatchTower config warning: '+cfg.error);
      await repaintBadges(false);
    }catch(e){ if(view) view.innerHTML=`<div class="card bad"><h3>Integrations failed to load</h3><p>${H(e.message||e)}</p></div>`; }
    finally{ if(view) view.classList.remove('dpnUpdating1838'); }
  };

  const baseShow1838=window.show || (typeof show==='function'?show:null);
  window.show=async function(name){
    if(routeName(name)==='integrations') return window.integrations1838(false);
    const result=baseShow1838?await baseShow1838(name):undefined;
    await repaintBadges(false).catch(()=>{});
    return result;
  };
  try{ show=window.show; }catch(e){}
  const baseRefresh1838=window.refreshAll || (typeof refreshAll==='function'?refreshAll:null);
  window.refreshAll=async function(){
    if(routeName(window.current||(typeof current!=='undefined'?current:''))==='integrations') return window.integrations1838(true);
    const result=baseRefresh1838?await baseRefresh1838():undefined;
    await repaintBadges(true).catch(()=>{});
    return result;
  };
  try{ refreshAll=window.refreshAll; }catch(e){}

  const style=document.createElement('style');
  style.textContent=`.watchtowerCard1838{border-color:rgba(255,0,60,.35)}.watchtowerForm1838{grid-template-columns:repeat(auto-fit,minmax(220px,1fr))}.watchtowerGrid1838{align-items:start}.integrationEndpoint1838{display:flex;align-items:center;justify-content:space-between;gap:10px;border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:9px;margin:8px 0;background:rgba(0,0,0,.18)}.integrationEndpoint1838 code{color:#ff4b4b}.clearAllAlertsBtn1838{border-color:rgba(255,40,70,.55);box-shadow:0 0 12px rgba(255,0,40,.12)}aside button{position:relative}.sectionClearMini1838{display:inline-flex;align-items:center;justify-content:center;margin-left:auto;padding:2px 6px;border:1px solid rgba(255,70,70,.5);border-radius:999px;font-size:10px;line-height:1;color:#fff;background:rgba(180,0,30,.45);cursor:pointer}.sectionClearMini1838:hover{background:rgba(255,0,40,.75)}.dpnUpdating1838{opacity:.96}`;
  document.head.appendChild(style);
  setTimeout(()=>{ const brand=$q('.socBrand small'); if(brand) brand.textContent='DPN ECS Enterprise v18.38'; const side=$q('.sideLogo small'); if(side) side.textContent='ECS Enterprise v18.38'; ensureGlobalClearButton(); repaintBadges(true).catch(()=>{}); },250);
  console.log('DPN v18.38 integrations layout and alert clear fix loaded');
})();
