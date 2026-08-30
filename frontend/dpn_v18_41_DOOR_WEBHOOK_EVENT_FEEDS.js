/* DPN ECS v18.41 - Door/Webhook Event Feeds
   - Door Events now render real RFID/manual/auto-lock door activity.
   - Webhook Events now render webhook receiver + integration/WatchTower activity.
   - Only overrides Door Events and Webhook Events routes; leaves every other section intact.
*/
(function(){
  'use strict';
  if(window.DPN_V1841_EVENTS_LOADED) return;
  window.DPN_V1841_EVENTS_LOADED=true;

  const $q=s=>document.querySelector(s);
  const $$=s=>Array.from(document.querySelectorAll(s));
  const H=v=> (typeof esc==='function' ? esc(v) : String(v??'').replace(/[&<>'"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[m])));
  const B=(v,c='')=> (typeof badge==='function' ? badge(v,c) : `<span class="pill ${H(c)}">${H(v)}</span>`);
  const K=(t,n,c='good')=> (typeof kpi==='function' ? kpi(t,n,c) : `<div class="card kpi"><small>${H(t)}</small><br><b class="${H(c)}">${H(n)}</b></div>`);
  const say=m=> (typeof toast==='function' ? toast(m) : console.log(m));
  function routeName(name){return String(name||'').toLowerCase().replace(/[\s-]+/g,'_');}
  function apiTimed(path,opts={},ms=7000){
    const req=(typeof api==='function') ? api(path,opts) : Promise.reject(new Error('API helper unavailable'));
    let timer; return Promise.race([req,new Promise((_,rej)=>{timer=setTimeout(()=>rej(new Error('Timed out: '+path)),ms);})]).finally(()=>clearTimeout(timer));
  }
  function setSection(route,title){
    try{ current=route; }catch(e){}
    window.current=route;
    const t=$q('#title'); if(t) t.textContent=title;
    $$('aside button').forEach(btn=>{
      const txt=String(btn.dataset.route||btn.textContent||'').toLowerCase();
      const active=(route==='door_events' && txt.includes('door events')) || (route==='webhook_events' && txt.includes('webhook events'));
      btn.classList.toggle('active',active);
    });
  }
  function clearBtn(section){return `<button onclick="clearEventSection1841('${H(section)}')">Clear Section Number</button>`;}
  window.clearEventSection1841=async function(section){
    try{ const r=await apiTimed('/sections/'+section+'/clear',{method:'POST',body:JSON.stringify({})},9000); say((r&&r.message)||'Section cleared'); if(section==='door_events') return doorEvents1841(true); if(section==='webhook_events') return webhookEvents1841(true); }
    catch(e){ say('Clear failed: '+(e.message||e)); }
  };

  function doorMethodBadge(method){
    const m=String(method||'Manual/System');
    const cls=/rfid/i.test(m)?'good':/manual/i.test(m)?'warn':/auto/i.test(m)?'purple':'';
    return B(m,cls);
  }
  function doorResultBadge(v){
    const s=String(v||'Logged');
    const cls=/denied|failed|blocked|forced/i.test(s)?'bad':/unlock|grant|open/i.test(s)?'good':/lock|secure/i.test(s)?'purple':'warn';
    return B(s,cls);
  }
  function doorRow(r){
    const who=r.actor_name||r.actor_email||'System / Controller';
    const reason=r.reason||r.message||'';
    return `<tr>
      <td>${H(r.created||'')}</td>
      <td><b>${H(r.door_name||('Door #'+(r.door_id||'')))}</b><br><small>ID ${H(r.door_id||'')}</small></td>
      <td>${B(r.event_action||r.command||'event')}</td>
      <td>${doorMethodBadge(r.method)}</td>
      <td><b>${H(who)}</b><br><small>${H(r.actor_email||'')}</small></td>
      <td>${H(r.card_uid||'')}</td>
      <td>${doorResultBadge(r.status||r.decision)}</td>
      <td>${H(reason)}</td>
    </tr>`;
  }
  function renderDoorEvents(rows){
    rows=rows||[];
    const rfid=rows.filter(x=>/rfid/i.test(String(x.method||''))).length;
    const manual=rows.filter(x=>/manual/i.test(String(x.method||''))).length;
    const denied=rows.filter(x=>/denied|failed|blocked/i.test(String(x.status||x.decision||''))).length;
    const unlocks=rows.filter(x=>/unlock|grant|open/i.test(String(x.event_action||x.status||x.decision||''))).length;
    return `<div class="rtLiveBar"><span class="livePulse"></span><b>DPN Door Events</b><span>RFID scans • manual commands • auto-lock activity</span><button onclick="doorEvents1841(true)">Refresh</button>${clearBtn('door_events')}</div>
      <div class="grid">${K('Total Events',rows.length,'good')}${K('RFID Events',rfid,'purple')}${K('Manual Events',manual,'warn')}${K('Unlock/Granted',unlocks,'good')}${K('Denied/Failed',denied,'bad')}</div>
      <div class="card"><div class="sectionTitle"><div><h3>Door Event Feed</h3><p>Shows who unlocked or attempted a door, whether it came from RFID, manual ECS control, a controller event, or auto-lock.</p></div><button onclick="show('doors')">Open RFID Doors</button></div>
      <div class="tableWrap"><table><thead><tr><th>Time</th><th>Door</th><th>Action</th><th>Method</th><th>Who</th><th>RFID/Card</th><th>Result</th><th>Reason / Details</th></tr></thead><tbody>${rows.map(doorRow).join('')||'<tr><td colspan="8">No door events recorded yet. Unlock a door manually, scan RFID, or post a controller event to begin filling this feed.</td></tr>'}</tbody></table></div></div>
      <div class="card"><h3>Controller Event Endpoint</h3><p>Traditional RFID controllers can report unlock/lock events here using the agent key header.</p><pre>POST /api/doors/{door_id}/event
Header: X-DPN-Agent-Key: your-agent-key
{
  "event_action":"unlock",
  "method":"RFID",
  "card_uid":"DPN-RFID-CEO-0118",
  "decision":"Granted",
  "reason":"Access granted by controller"
}</pre></div>`;
  }
  window.doorEvents1841=async function(force=false){
    setSection('door_events','DOOR EVENTS');
    const view=$q('#view'); if(view) view.innerHTML=`<div class="rtLiveBar"><span class="livePulse"></span><b>DPN Door Events</b><span>Loading event feed...</span></div><div class="card"><p>Loading door unlock/lock/RFID/manual event history...</p></div>`;
    try{
      const res=await apiTimed('/door_events/feed?limit=250'+(force?'&t='+Date.now():''),{},8000);
      if(view) view.innerHTML=renderDoorEvents(res.rows||[]);
      try{ if(typeof updateHeaderStatus==='function') await updateHeaderStatus(); }catch(e){}
    }catch(e){ if(view) view.innerHTML=`<div class="card bad"><h3>Door Events failed to load</h3><p>${H(e.message||e)}</p><button onclick="doorEvents1841(true)">Try Again</button></div>`; }
  };

  function webhookRow(r){
    const payload=String(r.payload_preview||r.payload||'');
    const integ=r.integration_name||'';
    const msg=r.message||'';
    return `<tr>
      <td>${H(r.created||'')}</td>
      <td><b>${H(r.source||'')}</b><br><small>${H(r.endpoint||'')}</small></td>
      <td>${H(integ||'-')}</td>
      <td>${B(r.event_type||'event')}</td>
      <td>${B(r.severity||'-')}</td>
      <td><b>${H(r.title||'')}</b><br><small>${H(msg)}</small></td>
      <td>${B(r.status||'Received')}</td>
      <td><code>${H(payload.slice(0,220))}${payload.length>220?'…':''}</code></td>
    </tr>`;
  }
  function renderWebhookEvents(rows){
    rows=rows||[];
    const received=rows.filter(x=>/received/i.test(String(x.status||''))).length;
    const processed=rows.filter(x=>/processed|ok|closed/i.test(String(x.status||''))).length;
    const high=rows.filter(x=>/high|critical|emergency/i.test(String(x.severity||''))).length;
    const integrations=rows.filter(x=>String(x.integration_name||x.source||'').toLowerCase().includes('integration') || Number(x.integration_id||0)>0 || /watchtower/i.test(String(x.source||''))).length;
    return `<div class="rtLiveBar"><span class="livePulse"></span><b>DPN Webhook Events</b><span>Webhook receiver • integrations • WatchTower bridge</span><button onclick="webhookEvents1841(true)">Refresh</button>${clearBtn('webhook_events')}</div>
      <div class="grid">${K('Total Events',rows.length,'good')}${K('Received',received,'warn')}${K('Processed/Closed',processed,'good')}${K('High/Critical',high,'bad')}${K('Integration Events',integrations,'purple')}</div>
      <div class="card"><div class="sectionTitle"><div><h3>Webhook / Integration Event Feed</h3><p>Shows payloads received from webhooks plus integration actions such as API key edits, WatchTower tests, WatchTower data, and custom integration posts.</p></div><button onclick="show('integrations')">Open Integrations</button></div>
      <div class="tableWrap"><table><thead><tr><th>Time</th><th>Source / Endpoint</th><th>Integration</th><th>Event Type</th><th>Severity</th><th>Title / Message</th><th>Status</th><th>Payload Preview</th></tr></thead><tbody>${rows.map(webhookRow).join('')||'<tr><td colspan="8">No webhook or integration events recorded yet.</td></tr>'}</tbody></table></div></div>
      <div class="card"><h3>Integration Event Endpoint</h3><p>Integrations can send non-alert activity directly to the Webhook Events feed.</p><pre>POST /api/integrations/event
Header: X-DPN-Agent-Key: your-agent-key
{
  "source":"NVR-01",
  "integration_name":"Main NVR",
  "type":"recording_started",
  "severity":"Medium",
  "title":"Recording Started",
  "message":"Camera 2 started recording"
}</pre></div>`;
  }
  window.webhookEvents1841=async function(force=false){
    setSection('webhook_events','WEBHOOK EVENTS');
    const view=$q('#view'); if(view) view.innerHTML=`<div class="rtLiveBar"><span class="livePulse"></span><b>DPN Webhook Events</b><span>Loading event feed...</span></div><div class="card"><p>Loading webhook and integration event history...</p></div>`;
    try{
      const res=await apiTimed('/webhook_events/feed?limit=250'+(force?'&t='+Date.now():''),{},8000);
      if(view) view.innerHTML=renderWebhookEvents(res.rows||[]);
      try{ if(typeof updateHeaderStatus==='function') await updateHeaderStatus(); }catch(e){}
    }catch(e){ if(view) view.innerHTML=`<div class="card bad"><h3>Webhook Events failed to load</h3><p>${H(e.message||e)}</p><button onclick="webhookEvents1841(true)">Try Again</button></div>`; }
  };

  const previousShow=window.show || (typeof show==='function'?show:null);
  window.show=async function(name){
    const route=routeName(name||'dashboard');
    if(route==='door_events') return window.doorEvents1841(false);
    if(route==='webhook_events') return window.webhookEvents1841(false);
    return previousShow ? previousShow(name) : undefined;
  };
  try{ show=window.show; }catch(e){}
  const previousRefresh=window.refreshAll || (typeof refreshAll==='function'?refreshAll:null);
  window.refreshAll=async function(){
    const route=routeName(window.current||'');
    if(route==='door_events') return window.doorEvents1841(true);
    if(route==='webhook_events') return window.webhookEvents1841(true);
    return previousRefresh ? previousRefresh() : undefined;
  };
  try{ refreshAll=window.refreshAll; }catch(e){}

  const style=document.createElement('style');
  style.textContent=`.eventFeed1841 code{white-space:pre-wrap}.tableWrap td code{display:block;max-width:420px;white-space:pre-wrap;word-break:break-word;color:#ffb4b4}.rtLiveBar pre{white-space:pre-wrap}.card pre{white-space:pre-wrap;overflow:auto;background:rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.08);padding:12px;border-radius:10px}.tableWrap small{opacity:.8}.tableWrap td{vertical-align:top}`;
  document.head.appendChild(style);
  setTimeout(()=>{
    $$('aside button').forEach(btn=>{
      const txt=(btn.textContent||'').toLowerCase();
      if(txt.includes('door events')){btn.dataset.route='door_events'; btn.onclick=(ev)=>{ev.preventDefault();ev.stopPropagation();window.show('door_events');};}
      if(txt.includes('webhook events')){btn.dataset.route='webhook_events'; btn.onclick=(ev)=>{ev.preventDefault();ev.stopPropagation();window.show('webhook_events');};}
    });
    const brand=$q('.socBrand small'); if(brand) brand.textContent='DPN ECS Enterprise v18.41';
    const side=$q('.sideLogo small'); if(side) side.textContent='ECS Enterprise v18.41';
  },250);
  console.log('DPN v18.41 door/webhook event feeds loaded');
})();
