
/* DPN ECS v18.42 - Live Monitoring Agents Truth Fix
   Monitoring Agents now render from fresh heartbeat data only.
   Stale rows are shown Offline and stale CPU/RAM/Disk values are hidden. */
(function(){
  'use strict';
  const LIVE_AGENT_TIMEOUT_MS = 90000;
  const oldEsc = window.esc || (x=>String(x ?? ''));
  function safeNum(v){ const n=Number(v||0); return Number.isFinite(n)?n:0; }
  function ageLabel(seconds){
    seconds=Number(seconds);
    if(!Number.isFinite(seconds) || seconds<0) return 'Never seen';
    if(seconds<60) return Math.round(seconds)+'s ago';
    if(seconds<3600) return Math.round(seconds/60)+'m ago';
    if(seconds<86400) return Math.round(seconds/3600)+'h ago';
    return Math.round(seconds/86400)+'d ago';
  }
  function normalizeAgent(a){
    a=Object.assign({}, a||{});
    let age = Number(a.last_seen_age_seconds);
    if(!Number.isFinite(age) || age < 0){
      const t = a.last_seen ? Date.parse(String(a.last_seen).replace(' ','T')) : NaN;
      age = Number.isFinite(t) ? Math.max(0, Math.round((Date.now()-t)/1000)) : -1;
    }
    const live = Number(a.heartbeat_active||0) === 1 || (age >= 0 && age <= Math.round(LIVE_AGENT_TIMEOUT_MS/1000));
    a.heartbeat_active = live ? 1 : 0;
    a.live_state = live ? 'Live' : 'Stale / Offline';
    a.status = live ? (String(a.status||'Online').match(/error|warning|degraded|maintenance/i) ? a.status : 'Online') : 'Offline';
    a.last_seen_age = ageLabel(age);
    if(!live){ a.cpu=0; a.ram=0; a.disk=0; a.uptime=''; a.services='{}'; }
    return a;
  }
  function renderAgentsLive(rows){
    rows=(rows||[]).map(normalizeAgent);
    const live=rows.filter(r=>r.heartbeat_active).length;
    const stale=rows.length-live;
    const cards = `<div class="grid">
      <div class="card kpi"><small>Live Agents</small><br><b class="good">${live}/${rows.length}</b></div>
      <div class="card kpi"><small>Offline / Stale</small><br><b class="bad">${stale}</b></div>
      <div class="card kpi"><small>Live Rule</small><br><b class="warn">${Math.round(LIVE_AGENT_TIMEOUT_MS/1000)}s heartbeat</b></div>
    </div>`;
    const table = window.renderTable ? window.renderTable(rows,['agent_id','hostname','ip','os','version','live_state','status','cpu','ram','disk','uptime','last_seen','last_seen_age'],'') : '';
    return `<div class="rtLiveBar"><span class="livePulse"></span><b>Live Monitoring Agents</b><span>Offline unless fresh heartbeat is active</span><button onclick="refreshMonitoringAgentsV1842()">Refresh Live Agents</button></div>
    ${cards}
    <div class="card"><h3>Monitored-System Client Application</h3><p>Agents only count as live when they post a heartbeat within the active timeout. Old database rows are forced Offline and stale CPU/RAM/Disk values are zeroed.</p><pre>python agents/dpn_server_client_v10.py --server http://YOUR-DPN-CONTROL:8080 --agent-id DPN-118 --key DPN-AGENT-CHANGE-ME --interval 5</pre></div>
    ${table}`;
  }
  window.refreshMonitoringAgentsV1842 = async function(){
    try{
      const rows = await api('/agent_hosts?live=1&t='+Date.now(), {cache:'no-store'}).catch(()=>[]);
      const view=document.getElementById('view');
      if(view) view.innerHTML = renderAgentsLive(rows);
      if(window.updateSectionBadges) window.updateSectionBadges(true).catch(()=>{});
    }catch(e){ if(window.toast) toast(e.message||'Could not refresh monitoring agents'); }
  };
  window.agents = window.agentsV181 = async function(force){
    if(window.current) window.current='agent_hosts';
    return window.refreshMonitoringAgentsV1842();
  };
  // Patch the current router only for Monitoring Agents; leave every other section untouched.
  const prevShow = window.show;
  if(typeof prevShow === 'function'){
    window.show = async function(name){
      if(name === 'agent_hosts'){
        window.current='agent_hosts';
        const title=document.getElementById('title'); if(title) title.textContent='MONITORING AGENTS';
        return window.refreshMonitoringAgentsV1842();
      }
      return prevShow.apply(this, arguments);
    };
  }
})();
