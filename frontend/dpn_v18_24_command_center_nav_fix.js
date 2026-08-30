/* DPN ECS v18.24 Command Center Navigation Fix
   - Loaded last so it overrides older stacked routers.
   - Makes Command Center open immediately with a lightweight shell.
   - Uses timed API calls so one slow endpoint cannot block navigation.
   - Rebinds Command Center sidebar/header controls after cached/old scripts load.
*/
(function(){
  'use strict';
  const qs = (s)=>document.querySelector(s);
  const html = (x='')=>String(x ?? '').replace(/[&<>'"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[m]));
  const view = ()=>qs('#view');
  const title = ()=>qs('#title');
  const getToken = ()=>{ try { return (typeof token !== 'undefined' && token) ? token : (sessionStorage.getItem('dpn_token')||''); } catch(e){ return sessionStorage.getItem('dpn_token')||''; } };

  function setCurrent(name){
    try { if(typeof current !== 'undefined') current = name; } catch(e){}
    window.DPN_CURRENT_SECTION = name;
    const t = title();
    if(t) t.textContent = String(name).replaceAll('_',' ').toUpperCase();
  }

  function toastSafe(message){
    try { if(typeof toast === 'function') return toast(message); } catch(e){}
    console.log('[DPN]', message);
  }

  async function apiTimed(path, fallback, ms=2500){
    const controller = new AbortController();
    const timer = setTimeout(()=>controller.abort(), ms);
    try{
      if(typeof api === 'function'){
        const p = api(path);
        const timeout = new Promise((_,rej)=>setTimeout(()=>rej(new Error('timeout')), ms));
        return await Promise.race([p, timeout]);
      }
      const res = await fetch('/api'+path,{headers:{'Content-Type':'application/json', ...(getToken()?{Authorization:'Bearer '+getToken()}:{})}, signal:controller.signal});
      if(!res.ok) throw new Error('HTTP '+res.status);
      return await res.json();
    }catch(e){
      return fallback;
    }finally{
      clearTimeout(timer);
    }
  }

  function pill(text, cls=''){
    const s=String(text||'');
    const c = cls || (/offline|critical|high|down|locked|failed/i.test(s)?'bad':/warn|pending|queued|w\.i\.p|config/i.test(s)?'warn':/online|operational|active|closed|unlocked|running/i.test(s)?'good':'');
    return `<span class="pill ${c}">${html(s||'Unknown')}</span>`;
  }
  function kpiCard(label, value, cls='good'){
    return `<div class="card kpi"><small>${html(label)}</small><br><b class="${cls}">${html(value)}</b></div>`;
  }
  function serverCard(s){
    const id = Number(s.id||0);
    return `<div class="ccMiniCard"><b>${html(s.name||s.server_name||s.agent_id||('Server #'+id))}</b><small>${html(s.ip||s.hostname||'')}</small>${pill(s.status||'Unknown')}<div class="inlineActions"><button onclick="power(${id},'restart')">Restart</button><button onclick="power(${id},'start')">Start</button><button class="danger" onclick="power(${id},'shutdown')">Shutdown</button></div></div>`;
  }
  function doorCard(d){
    const id=Number(d.id||0);
    return `<div class="ccMiniCard"><b>${html(d.name||('Door #'+id))}</b><small>${html(d.location||'')}</small>${pill(d.status||d.lock_state||'Unknown')}<div class="inlineActions"><button onclick="doorCommand(${id},'unlock')">Unlock</button><button onclick="doorCommand(${id},'lock')">Lock</button><button class="danger" onclick="doorCommand(${id},'lockdown')">Lockdown</button></div></div>`;
  }
  function camCard(c){
    const id=Number(c.id||0);
    return `<div class="ccMiniCard"><b>${html(c.name||('Camera #'+id))}</b><small>${html(c.location||c.ip||'')}</small>${pill(c.status||'Unknown')}<div class="inlineActions"><button onclick="cctvCommand(${id},'record_on')">Record</button><button onclick="cctvCommand(${id},'snapshot')">Snapshot</button><button class="danger" onclick="cctvCommand(${id},'record_off')">Stop</button></div></div>`;
  }
  function alertRow(a){ return `<tr><td>${html(a.source||'')}</td><td>${pill(a.severity||'')}</td><td>${html(a.title||a.message||'')}</td><td>${pill(a.status||'Open')}</td><td>${html(a.created||'')}</td></tr>`; }

  async function commandCenterFast(force=false){
    setCurrent('dashboard');
    const v=view();
    if(!v) return;
    v.innerHTML = `<div class="card"><div class="sectionTitle"><h2>Command Center</h2><span class="pill good">Opening...</span></div><p>Loading live data without blocking navigation.</p></div><div class="grid">${kpiCard('Servers','...','warn')}${kpiCard('Agents','...','good')}${kpiCard('RFID Doors','...','purple')}${kpiCard('CCTV','...','purple')}${kpiCard('Open Alerts','...','bad')}</div>`;

    const [servers, agents, doors, cams, alerts, pending] = await Promise.all([
      apiTimed('/servers',[],2200),
      apiTimed('/agent_hosts',[],2200),
      apiTimed('/doors',[],2200),
      apiTimed('/cctv_cameras',[],2200),
      apiTimed('/alerts',[],2200),
      apiTimed('/agent_commands/pending?live=1&t='+Date.now(),[],1800)
    ]);
    const openAlerts = (alerts||[]).filter(a=>!String(a.status||'').match(/closed|resolved/i));
    v.innerHTML = `
      <div class="executiveStatusBar card"><div><b>Command Center:</b> Ready</div><div><b>Servers:</b> ${(servers||[]).length}</div><div><b>Agents:</b> ${(agents||[]).length}</div><div><b>CCTV:</b> ${(cams||[]).length}</div><div><b>Alerts:</b> ${openAlerts.length}</div><div><button onclick="show('dashboard')">Refresh Command Center</button></div></div>
      <div class="grid">${kpiCard('Servers',(servers||[]).length,'warn')}${kpiCard('Monitoring Agents',(agents||[]).length,'good')}${kpiCard('RFID Doors',(doors||[]).length,'purple')}${kpiCard('CCTV Cameras',(cams||[]).length,'purple')}${kpiCard('Open Alerts',openAlerts.length,'bad')}${kpiCard('Queued Commands',(pending||[]).length,'warn')}</div>
      <br>
      <div class="commandCenterGrid1818">
        <div class="card commandWide"><div class="sectionTitle"><h3>Server Status Command Center</h3><button onclick="show('servers')">Open Servers</button></div><div class="ccServerGrid">${(servers||[]).map(serverCard).join('') || '<p>No servers configured.</p>'}</div></div>
        <div class="card commandWide"><div class="sectionTitle"><h3>RFID Door Control</h3><button onclick="show('doors')">Open RFID Doors</button></div><div class="ccServerGrid">${(doors||[]).map(doorCard).join('') || '<p>No RFID doors configured.</p>'}</div></div>
        <div class="card commandWide"><div class="sectionTitle"><h3>CCTV Operations</h3><div><button onclick="show('cctv')">Open CCTV</button><button onclick="allCctv('record_on')">Record All</button><button class="danger" onclick="allCctv('record_off')">Stop All</button></div></div><div class="ccCctvGrid1818">${(cams||[]).slice(0,8).map(camCard).join('') || '<p>No CCTV cameras configured.</p>'}</div></div>
        <div class="card commandWide"><div class="sectionTitle"><h3>Critical / Active Alerts</h3><button onclick="show('alerts')">Open Alerts</button></div><div class="tableWrap"><table><thead><tr><th>Source</th><th>Severity</th><th>Title</th><th>Status</th><th>Created</th></tr></thead><tbody>${openAlerts.slice(0,10).map(alertRow).join('') || '<tr><td colspan="5">No active alerts.</td></tr>'}</tbody></table></div></div>
      </div>`;
  }

  const previousShow = window.show;
  window.commandCenter1818 = commandCenterFast;
  window.commandCenterDashboard = commandCenterFast;
  window.commandCenterDashboardV1817 = commandCenterFast;
  window.show = async function(name){
    name = name || 'dashboard';
    if(name === 'command_center' || name === 'command-center' || name === 'home') name = 'dashboard';
    if(name === 'dashboard') return commandCenterFast(true);
    setCurrent(name);
    try { if(typeof previousShow === 'function') return await previousShow(name); }
    catch(e){ const v=view(); if(v) v.innerHTML = `<div class="card bad"><h3>Module Error</h3><p>${html(e.message||e)}</p><button onclick="show('${html(name)}')">Retry</button><button onclick="show('dashboard')">Back to Command Center</button></div>`; }
  };
  const oldRefresh = window.refreshAll;
  window.refreshAll = async function(){
    const cur = window.DPN_CURRENT_SECTION || (typeof current !== 'undefined' ? current : 'dashboard');
    if(cur === 'dashboard') return commandCenterFast(true);
    return oldRefresh ? oldRefresh() : window.show(cur);
  };
  window.goCommandCenter = ()=>window.show('dashboard');

  function bindCommandCenterButtons(){
    document.querySelectorAll('aside button, header button').forEach(btn=>{
      const t=(btn.textContent||'').trim().toLowerCase();
      const onclick=(btn.getAttribute('onclick')||'').toLowerCase();
      if(t==='command center' || onclick.includes("show('dashboard')") || onclick.includes('show("dashboard")')){
        btn.onclick=(ev)=>{ ev && ev.preventDefault && ev.preventDefault(); window.show('dashboard'); };
      }
    });
  }
  bindCommandCenterButtons();
  setTimeout(bindCommandCenterButtons,250);
  setTimeout(bindCommandCenterButtons,1000);
  document.addEventListener('click', function(e){
    const b=e.target.closest && e.target.closest('button');
    if(!b) return;
    const t=(b.textContent||'').trim().toLowerCase();
    if(t==='command center'){
      e.preventDefault(); e.stopPropagation(); window.show('dashboard');
    }
  }, true);
  console.log('DPN v18.24 Command Center navigation fix loaded');
})();
