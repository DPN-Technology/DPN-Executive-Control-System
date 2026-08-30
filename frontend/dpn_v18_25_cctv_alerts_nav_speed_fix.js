/* DPN ECS v18.25 CCTV + Alerts Navigation Speed Fix
   - Loaded last to override stacked legacy routers.
   - CCTV and Alerts open instantly, then load data with short timeouts.
   - Prevents slow /cctv_events, /cctv_cameras, or /alerts calls from blocking section switching.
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
    const t=title(); if(t) t.textContent=String(name).replaceAll('_',' ').toUpperCase();
  }
  function toastSafe(msg){ try{ if(typeof toast==='function') return toast(msg); }catch(e){} console.log('[DPN]',msg); }
  async function apiTimed(path, fallback, ms=2200){
    const timeout = new Promise((_,rej)=>setTimeout(()=>rej(new Error('timeout')), ms));
    try{
      if(typeof api==='function') return await Promise.race([api(path), timeout]);
      const controller = new AbortController();
      const timer = setTimeout(()=>controller.abort(), ms);
      try{
        const res = await fetch('/api'+path,{headers:{'Content-Type':'application/json', ...(getToken()?{Authorization:'Bearer '+getToken()}:{})}, signal:controller.signal});
        if(!res.ok) throw new Error('HTTP '+res.status);
        return await res.json();
      } finally { clearTimeout(timer); }
    }catch(e){ return fallback; }
  }
  function pill(text, cls=''){
    const s=String(text||'Unknown');
    const c=cls || (/critical|high|offline|disabled|failed|open/i.test(s)?'bad':/warn|medium|pending|review|queued/i.test(s)?'warn':/online|enabled|clear|closed|resolved|active/i.test(s)?'good':'');
    return `<span class="pill ${c}">${html(s)}</span>`;
  }
  function cameraTile(c){
    const id=Number(c.id||0);
    return `<div class="card cam fastCamTile"><div class="sectionTitle"><b>${html(c.name||('Camera #'+id))}</b>${pill(c.status||'Unknown')}</div><div class="cameraView">CCTV<br><small>${html(c.stream_url||c.location||'Configure RTSP / HTTP stream')}</small></div><p><b>Location:</b> ${html(c.location||'Unassigned')}<br><b>Channel:</b> ${html(c.nvr_channel||'N/A')}<br><b>Recording:</b> ${pill(c.recording||'Unknown')} <b>Motion:</b> ${pill(c.motion_status||'Clear')}</p><div class="inlineActions"><button onclick="cctvCommand(${id},'record_on')">Record On</button><button onclick="cctvCommand(${id},'snapshot')">Snapshot</button><button onclick="cctvCommand(${id},'record_off')">Record Off</button><button onclick="cctvCommand(${id},'enable')">Enable</button><button class="danger" onclick="cctvCommand(${id},'disable')">Disable</button><button class="danger" onclick="removeCctv(${id},'${html(c.name||'Camera')}')">Remove</button></div></div>`;
  }
  function renderTableSafe(rows, cols, action=''){
    try{ if(typeof renderTable==='function') return renderTable(rows, cols, action); }catch(e){}
    if(!rows || !rows.length) return '<div class="card">No records found.</div>';
    return `<div class="tableWrap"><table><thead><tr>${cols.map(c=>`<th>${html(c)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${cols.map(c=>`<td>${html(r[c] ?? '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  async function cctvFast(){
    setCurrent('cctv');
    const v=view(); if(!v) return;
    v.innerHTML = `<div class="card"><div class="sectionTitle"><h2>CCTV Security</h2>${pill('Opening','good')}</div><p>Opening CCTV controls now. Camera and event records will load in the background.</p></div><div class="grid"><div class="card kpi"><small>Cameras</small><br><b>...</b></div><div class="card kpi"><small>Events</small><br><b>...</b></div></div>`;
    const [cams, events] = await Promise.all([apiTimed('/cctv_cameras',[],1800), apiTimed('/cctv_events',[],1800)]);
    v.innerHTML = `<div class="sectionTitle"><h2>CCTV Security System</h2><div><button onclick="show('cctv')">Refresh CCTV</button><button onclick="allCctv('record_on')">Record All</button><button class="danger" onclick="allCctv('record_off')">Stop All</button></div></div><div class="grid">${(cams||[]).map(cameraTile).join('') || '<div class="card">No CCTV cameras configured.</div>'}</div><h3>Add Camera / NVR Channel</h3><div class="form"><input id="name" placeholder="Camera Name"><input id="location" placeholder="Location"><input id="stream_url" placeholder="RTSP/HTTP Stream URL"><input id="nvr_channel" placeholder="NVR Channel"><input id="status" value="Online"><input id="recording" value="Enabled"><input id="motion_status" value="Clear">${typeof clearanceSelect==='function'?clearanceSelect('clearance_required','Red'):'<input id="clearance_required" value="Red">'}<input id="notes" placeholder="Notes"></div><button onclick="addCctv()">Add CCTV Camera</button><h3>CCTV Camera Records</h3>${renderTableSafe(cams||[],['id','name','location','nvr_channel','status','recording','clearance_required'],'cctvDelete')}<h3>CCTV Events</h3>${renderTableSafe(events||[],['camera_id','event_type','severity','message','clip_url','status','created'],'')}`;
  }
  function alertOpen(a){ return !String(a.status||'').match(/closed|resolved|archived/i); }
  function dedupeAlerts(rows){
    const seen=new Set(), out=[];
    for(const a of (rows||[])){
      const key=[a.source||'',a.title||a.message||'',a.severity||'',a.status||''].join('|').toLowerCase();
      if(seen.has(key)) continue; seen.add(key); out.push(a);
    }
    return out;
  }
  async function alertsFast(){
    setCurrent('alerts');
    const v=view(); if(!v) return;
    v.innerHTML = `<div class="card"><div class="sectionTitle"><h2>Alerts</h2>${pill('Opening','good')}</div><p>Opening Alerts now. Live alert records are loading with timeout protection.</p></div>`;
    const rows = dedupeAlerts(await apiTimed('/alerts',[],1800));
    const open = rows.filter(alertOpen);
    v.innerHTML = `<div class="sectionTitle"><h2>Alerts</h2><div><button onclick="show('alerts')">Refresh Alerts</button><button onclick="show('dashboard')">Command Center</button></div></div><div class="grid"><div class="card kpi"><small>Open Alerts</small><br><b class="bad">${open.length}</b></div><div class="card kpi"><small>Total Loaded</small><br><b>${rows.length}</b></div></div><h3>Active Alerts</h3>${renderTableSafe(open,['source','severity','title','message','status','clearance_required','created'],'')}<h3>All Alerts</h3>${renderTableSafe(rows,['source','severity','title','message','status','clearance_required','created'],'')}`;
  }

  const previousShow = window.show;
  window.show = async function(name){
    name = name || 'dashboard';
    if(name==='command_center' || name==='command-center' || name==='home') name='dashboard';
    if(name==='cctv') return cctvFast();
    if(name==='alerts') return alertsFast();
    try{ return await previousShow(name); }
    catch(e){ const v=view(); if(v) v.innerHTML=`<div class="card bad"><h3>Module Error</h3><p>${html(e.message||e)}</p><button onclick="show('${html(name)}')">Retry</button><button onclick="show('dashboard')">Back to Command Center</button></div>`; }
  };
  const previousRefresh = window.refreshAll;
  window.refreshAll = async function(){
    const cur = window.DPN_CURRENT_SECTION || (typeof current !== 'undefined' ? current : 'dashboard');
    if(cur==='cctv') return cctvFast();
    if(cur==='alerts') return alertsFast();
    return previousRefresh ? previousRefresh() : window.show(cur||'dashboard');
  };
  function bindButtons(){
    document.querySelectorAll('aside button, header button').forEach(btn=>{
      const t=(btn.textContent||'').trim().toLowerCase();
      const oc=(btn.getAttribute('onclick')||'').toLowerCase();
      if(t==='cctv security' || oc.includes("show('cctv')") || oc.includes('show("cctv")')) btn.onclick=(ev)=>{ev&&ev.preventDefault&&ev.preventDefault(); window.show('cctv');};
      if(t==='alerts' || oc.includes("show('alerts')") || oc.includes('show("alerts")')) btn.onclick=(ev)=>{ev&&ev.preventDefault&&ev.preventDefault(); window.show('alerts');};
    });
  }
  bindButtons(); setTimeout(bindButtons,250); setTimeout(bindButtons,1000);
  console.log('DPN v18.25 CCTV + Alerts navigation speed fix loaded');
})();
