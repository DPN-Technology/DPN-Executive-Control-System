/* DPN ECS v18.26 HARD ROUTER + SPEED FIX
   Fixes Command Center not opening and CCTV / Alerts slow navigation.
   This file is intentionally loaded LAST and does not depend on the old stacked routers.
*/
(function(){
  'use strict';
  const $q=(s)=>document.querySelector(s);
  const html=(x='')=>String(x ?? '').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  const view=()=>document.getElementById('view');
  const title=()=>document.getElementById('title');
  const tokenVal=()=>{try{return (typeof token!=='undefined'&&token)||sessionStorage.getItem('dpn_token')||localStorage.getItem('dpn_token')||'';}catch(e){return '';}};
  const isAlive=(section)=>window.DPN_ACTIVE_SECTION===section || (typeof current!=='undefined' && current===section);

  function setSection(section,label){
    window.DPN_ACTIVE_SECTION=section;
    try{ current=section; }catch(e){}
    const t=title(); if(t) t.textContent=(label||section).replaceAll('_',' ').toUpperCase();
    try{ document.querySelectorAll('aside button').forEach(b=>b.classList.toggle('active',(b.textContent||'').toLowerCase().includes(label?.toLowerCase?.()||section))); }catch(e){}
  }
  function pill(text,cls){
    const s=String(text||'Unknown');
    const c=cls||(/critical|high|down|offline|open|failed|error/i.test(s)?'bad':/warn|pending|queued|loading/i.test(s)?'warn':/online|ready|active|closed|running|operational/i.test(s)?'good':'');
    return `<span class="pill ${c}">${html(s)}</span>`;
  }
  function kpi(label,value,cls=''){return `<div class="card kpi"><small>${html(label)}</small><br><b class="${cls}">${html(value)}</b></div>`;}
  function table(rows,cols){
    rows=Array.isArray(rows)?rows:[];
    return `<div class="tableWrap"><table><thead><tr>${cols.map(c=>`<th>${html(c.replaceAll('_',' '))}</th>`).join('')}</tr></thead><tbody>${rows.length?rows.map(r=>`<tr>${cols.map(c=>`<td>${html(r?.[c]??'')}</td>`).join('')}</tr>`).join(''):`<tr><td colspan="${cols.length}">No records loaded.</td></tr>`}</tbody></table></div>`;
  }
  async function apiFast(path,fallback=[],ms=1200){
    try{
      if(typeof api==='function') return await Promise.race([api(path),new Promise((_,rej)=>setTimeout(()=>rej(new Error('timeout')),ms))]);
      const controller=new AbortController(); const timer=setTimeout(()=>controller.abort(),ms);
      const r=await fetch('/api'+path,{signal:controller.signal,headers:{'Content-Type':'application/json',...(tokenVal()?{Authorization:'Bearer '+tokenVal()}:{})}});
      clearTimeout(timer); if(!r.ok) throw new Error('HTTP '+r.status); return await r.json();
    }catch(e){ return fallback; }
  }
  function dedupeAlerts(rows){
    const seen=new Set(), out=[];
    (rows||[]).forEach(a=>{const key=[a.source||'',a.severity||'',a.title||a.message||'',a.status||''].join('|').toLowerCase(); if(!seen.has(key)){seen.add(key); out.push(a);}});
    return out;
  }
  function openAlerts(rows){return dedupeAlerts(rows).filter(a=>!/closed|resolved|archived/i.test(String(a.status||'')));}
  function miniCard(name,sub,status,buttons=''){return `<div class="ccMiniCard"><b>${html(name)}</b><small>${html(sub||'')}</small>${pill(status||'Unknown')}${buttons?`<div class="inlineActions">${buttons}</div>`:''}</div>`;}

  function commandCenterShell(){
    setSection('dashboard','Command Center');
    const v=view(); if(!v) return;
    v.classList.remove('loadingLight');
    v.innerHTML=`<div class="card"><div class="sectionTitle"><h2>Command Center</h2>${pill('Opening instantly','good')}</div><p>Live data is loading in the background. Navigation is no longer blocked by slow server, CCTV, alert, or agent calls.</p></div><div class="grid">${kpi('Servers','Loading...','warn')}${kpi('Agents','Loading...','good')}${kpi('RFID Doors','Loading...')}${kpi('CCTV','Loading...')}${kpi('Open Alerts','Loading...','bad')}</div>`;
    setTimeout(loadCommandCenter,0);
  }
  async function loadCommandCenter(){
    const [servers,agents,doors,cams,alerts,pending]=await Promise.all([
      apiFast('/servers',[],1100), apiFast('/agent_hosts',[],1100), apiFast('/doors',[],1100), apiFast('/cctv_cameras',[],1100), apiFast('/alerts',[],1100), apiFast('/agent_commands/pending?live=1&t='+Date.now(),[],900)
    ]);
    if(!isAlive('dashboard')) return;
    const oa=openAlerts(alerts);
    const serverCards=(servers||[]).slice(0,12).map(s=>miniCard(s.name||s.server_name||s.agent_id||('Server #'+(s.id||'')),s.ip||s.hostname||'',s.status,`<button onclick="power(${Number(s.id||0)},'restart')">Restart</button><button class="danger" onclick="power(${Number(s.id||0)},'shutdown')">Shutdown</button>`)).join('');
    const camCards=(cams||[]).slice(0,12).map(c=>miniCard(c.name||('Camera #'+(c.id||'')),c.location||c.ip||'',c.status,`<button onclick="cctvCommand(${Number(c.id||0)},'snapshot')">Snapshot</button><button onclick="cctvCommand(${Number(c.id||0)},'record_on')">Record</button>`)).join('');
    const doorCards=(doors||[]).slice(0,12).map(d=>miniCard(d.name||('Door #'+(d.id||'')),d.location||'',d.status||d.lock_state,`<button onclick="doorCommand(${Number(d.id||0)},'unlock')">Unlock</button><button class="danger" onclick="doorCommand(${Number(d.id||0)},'lockdown')">Lockdown</button>`)).join('');
    view().innerHTML=`<div class="executiveStatusBar card"><div><b>Command Center:</b> Ready</div><div><b>Servers:</b> ${(servers||[]).length}</div><div><b>Agents:</b> ${(agents||[]).length}</div><div><b>CCTV:</b> ${(cams||[]).length}</div><div><b>Alerts:</b> ${oa.length}</div><div><button onclick="show('dashboard')">Refresh</button></div></div><div class="grid">${kpi('Servers',(servers||[]).length,'warn')}${kpi('Monitoring Agents',(agents||[]).length,'good')}${kpi('RFID Doors',(doors||[]).length)}${kpi('CCTV Cameras',(cams||[]).length,'purple')}${kpi('Open Alerts',oa.length,'bad')}${kpi('Queued Commands',(pending||[]).length,'warn')}</div><br><div class="commandCenterGrid"><div class="card commandWide"><div class="sectionTitle"><h3>Servers & Systems</h3><button onclick="show('servers')">Open Servers</button></div><div class="ccServerGrid">${serverCards||'<p>No servers configured.</p>'}</div></div><div class="card commandWide"><div class="sectionTitle"><h3>CCTV Operations</h3><button onclick="show('cctv')">Open CCTV</button></div><div class="ccCctvGrid">${camCards||'<p>No CCTV cameras configured.</p>'}</div></div><div class="card"><h3>RFID Doors</h3><div class="ccDoorList">${doorCards||'<p>No RFID doors configured.</p>'}</div></div><div class="card commandWide"><div class="sectionTitle"><h3>Active Alerts</h3><button onclick="show('alerts')">Open Alerts</button></div>${table(oa.slice(0,10),['source','severity','title','status','created'])}</div></div>`;
  }

  function cctvShell(){
    setSection('cctv','CCTV Security'); const v=view(); if(!v)return; v.classList.remove('loadingLight');
    v.innerHTML=`<div class="card"><div class="sectionTitle"><h2>CCTV Security</h2>${pill('Opening instantly','good')}</div><p>CCTV cameras and events are loading in the background.</p></div>`;
    setTimeout(loadCctv,0);
  }
  async function loadCctv(){
    const [cams,events]=await Promise.all([apiFast('/cctv_cameras',[],1000),apiFast('/cctv_events',[],1000)]);
    if(!isAlive('cctv')) return;
    const camCards=(cams||[]).map(c=>miniCard(c.name||('Camera #'+(c.id||'')),`${c.location||''} ${c.ip||''}`,c.status||c.recording,`<button onclick="cctvCommand(${Number(c.id||0)},'snapshot')">Snapshot</button><button onclick="cctvCommand(${Number(c.id||0)},'record_on')">Record</button><button class="danger" onclick="cctvCommand(${Number(c.id||0)},'record_off')">Stop</button>`)).join('');
    view().innerHTML=`<div class="sectionTitle"><h2>CCTV Security</h2><div><button onclick="show('cctv')">Refresh CCTV</button><button onclick="show('dashboard')">Command Center</button></div></div><div class="grid">${kpi('Cameras',(cams||[]).length,'purple')}${kpi('Events Loaded',(events||[]).length,'warn')}</div><div class="card commandWide"><h3>Camera Control</h3><div class="ccCctvGrid">${camCards||'<p>No CCTV cameras configured.</p>'}</div></div><h3>CCTV Events</h3>${table(events||[],['camera_id','event_type','severity','message','clip_url','status','created'])}`;
  }

  function alertsShell(){
    setSection('alerts','Alerts'); const v=view(); if(!v)return; v.classList.remove('loadingLight');
    v.innerHTML=`<div class="card"><div class="sectionTitle"><h2>Alerts</h2>${pill('Opening instantly','good')}</div><p>Alert records are loading in the background.</p></div>`;
    setTimeout(loadAlerts,0);
  }
  async function loadAlerts(){
    const rows=dedupeAlerts(await apiFast('/alerts',[],1000)); if(!isAlive('alerts')) return;
    const oa=openAlerts(rows);
    view().innerHTML=`<div class="sectionTitle"><h2>Alerts</h2><div><button onclick="show('alerts')">Refresh Alerts</button><button onclick="show('dashboard')">Command Center</button></div></div><div class="grid">${kpi('Open Alerts',oa.length,'bad')}${kpi('Total Alerts',rows.length,'warn')}</div><h3>Active Alerts</h3>${table(oa,['source','severity','title','message','status','clearance_required','created'])}<h3>All Alerts</h3>${table(rows,['source','severity','title','message','status','clearance_required','created'])}`;
  }

  const legacyShow=window.show;
  function hardShow(name){
    name=name||'dashboard';
    if(name==='command_center'||name==='command-center'||name==='home') name='dashboard';
    if(name==='dashboard') { commandCenterShell(); return Promise.resolve(); }
    if(name==='cctv') { cctvShell(); return Promise.resolve(); }
    if(name==='alerts') { alertsShell(); return Promise.resolve(); }
    setSection(name);
    try{ return legacyShow ? legacyShow(name) : Promise.resolve(); }
    catch(e){ const v=view(); if(v)v.innerHTML=`<div class="card bad"><h3>Module Error</h3><p>${html(e.message||e)}</p><button onclick="show('${html(name)}')">Retry</button><button onclick="show('dashboard')">Command Center</button></div>`; return Promise.resolve(); }
  }
  window.show=hardShow;
  try{ show=hardShow; }catch(e){}
  window.commandCenterDashboard=()=>hardShow('dashboard');
  window.commandCenterDashboardV1817=()=>hardShow('dashboard');
  window.commandCenter1818=()=>hardShow('dashboard');
  window.refreshAll=function(){return hardShow(window.DPN_ACTIVE_SECTION || (typeof current!=='undefined'?current:'dashboard'));};
  function bindNav(){
    document.querySelectorAll('aside button, header button, .bellBtn').forEach(btn=>{
      const txt=(btn.textContent||'').trim().toLowerCase(); const oc=(btn.getAttribute('onclick')||'').toLowerCase();
      if(txt==='command center'||oc.includes("show('dashboard')")||oc.includes('show("dashboard")')) btn.onclick=(e)=>{e&&e.preventDefault&&e.preventDefault(); hardShow('dashboard');};
      if(txt==='cctv security'||oc.includes("show('cctv')")||oc.includes('show("cctv")')) btn.onclick=(e)=>{e&&e.preventDefault&&e.preventDefault(); hardShow('cctv');};
      if(txt==='alerts'||oc.includes("show('alerts')")||oc.includes('show("alerts")')) btn.onclick=(e)=>{e&&e.preventDefault&&e.preventDefault(); hardShow('alerts');};
    });
  }
  bindNav(); setTimeout(bindNav,250); setTimeout(bindNav,1000); setTimeout(bindNav,2500);
  document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('button'); if(!b)return; const txt=(b.textContent||'').trim().toLowerCase(); if(txt==='command center'){e.preventDefault();e.stopPropagation();hardShow('dashboard');} if(txt==='cctv security'){e.preventDefault();e.stopPropagation();hardShow('cctv');} if(txt==='alerts'){e.preventDefault();e.stopPropagation();hardShow('alerts');}},true);
  console.log('DPN v18.26 hard router speed fix loaded');
})();
