/* DPN ECS v18.34 - Recovery Stable Router Fix
   Purpose: recover all sections, keep the original layouts, stop Command Center repaint flicker,
   and only speed up Command Center/CCTV/Alerts without hijacking other sections.
*/
(function(){
  if(window.DPN_V1834_RECOVERY_LOADED) return;
  window.DPN_V1834_RECOVERY_LOADED = true;

  function q(s){ return document.querySelector(s); }
  function routeName(name){
    var n=String(name||'dashboard').trim().toLowerCase().replace(/[\s-]+/g,'_');
    if(n==='command' || n==='command_center' || n==='commandcenter' || n==='home' || n==='main') return 'dashboard';
    if(n==='cctv_security' || n==='security_cameras' || n==='cameras' || n==='camera') return 'cctv';
    if(n==='active_alerts' || n==='alert') return 'alerts';
    return n;
  }
  function titleFor(route){ return route==='dashboard' ? 'COMMAND CENTER' : String(route).replaceAll('_',' ').toUpperCase(); }
  function setActive(route){
    try{ current=route; }catch(e){}
    window.current = route;
    var t=q('#title'); if(t) t.textContent=titleFor(route);
    document.querySelectorAll('aside button').forEach(function(btn){
      var r=btn.getAttribute('data-route');
      if(!r){
        var m=(btn.getAttribute('onclick')||'').match(/show\(['"]([^'"]+)['"]\)/);
        if(m) r=m[1];
      }
      btn.classList.toggle('active', routeName(r)===route);
    });
  }
  function stopDashboardRepaint(){
    try{ if(window.DPN_V1817 && window.DPN_V1817.dashTimer){ clearInterval(window.DPN_V1817.dashTimer); window.DPN_V1817.dashTimer=null; } }catch(e){}
    try{ if(window.DPN_V1831_DASH_TIMER){ clearInterval(window.DPN_V1831_DASH_TIMER); window.DPN_V1831_DASH_TIMER=null; } }catch(e){}
  }
  function loadingCard(label){
    var v=q('#view');
    if(v) v.innerHTML='<div class="card"><h2>'+label+'</h2><p>Opening section...</p></div>';
  }
  function runSoon(fn){ return new Promise(function(resolve){ setTimeout(function(){ resolve(fn()); },0); }); }

  // Use the v18.18 Command Center renderer, because it keeps the full existing layout and has no hidden repaint loop.
  var originalShow = window.show;
  var originalCommand = window.commandCenter1818 || window.commandCenterDashboard || window.commandCenterDashboardV1817;

  async function openCommand(force){
    stopDashboardRepaint();
    setActive('dashboard');
    var v=q('#view');
    if(v && !v.querySelector('.commandCenterGrid1818,.commandCenterGrid,.commandCenterV1817')) loadingCard('Loading Command Center');
    try{
      var fn = window.commandCenter1818 || originalCommand;
      if(typeof fn === 'function') await fn(!!force);
      else if(typeof originalShow === 'function') await originalShow('dashboard');
    }catch(e){
      if(v) v.innerHTML='<div class="card bad"><h3>Command Center Error</h3><p>'+(e&&e.message?e.message:String(e))+'</p><button onclick="show(\'dashboard\')">Retry</button></div>';
      console.error(e);
    }finally{ stopDashboardRepaint(); }
  }

  async function openNormalFast(route){
    stopDashboardRepaint();
    setActive(route);
    loadingCard(route==='cctv'?'Loading CCTV Security':'Loading Alerts');
    try{
      if(typeof originalShow === 'function') await runSoon(function(){ return originalShow(route); });
    }catch(e){
      var v=q('#view');
      if(v) v.innerHTML='<div class="card bad"><h3>Section Error</h3><p>'+(e&&e.message?e.message:String(e))+'</p><button onclick="show(\''+route+'\')">Retry</button></div>';
      console.error(e);
    }finally{ stopDashboardRepaint(); }
  }

  window.show = async function(name){
    var route=routeName(name);
    if(route==='dashboard') return openCommand(false);
    if(route==='cctv' || route==='alerts') return openNormalFast(route);
    stopDashboardRepaint();
    if(typeof originalShow === 'function') return originalShow(name);
  };
  try{ show = window.show; }catch(e){}

  window.refreshAll = async function(){
    var route=routeName(window.current || (typeof current!=='undefined'?current:'dashboard'));
    if(route==='dashboard') return openCommand(true);
    if(route==='cctv' || route==='alerts') return openNormalFast(route);
    if(typeof originalShow === 'function') return originalShow(route);
  };
  try{ refreshAll = window.refreshAll; }catch(e){}

  // Keep Command Center CCTV buttons from forcing unwanted section jumps and keep globals valid.
  if(window.cctvCommand1818){ window.cctvCommand = window.cctvCommand1818; try{ cctvCommand=window.cctvCommand1818; }catch(e){} }
  if(window.allCctv1818){ window.allCctv = window.allCctv1818; try{ allCctv=window.allCctv1818; }catch(e){} }
  if(window.commandCenter1818){
    window.commandCenterDashboard = window.commandCenter1818;
    window.commandCenterDashboardV1817 = window.commandCenter1818;
    try{ commandCenterDashboard=window.commandCenter1818; commandCenterDashboardV1817=window.commandCenter1818; }catch(e){}
  }

  var style=document.createElement('style');
  style.textContent='.loadingLight,.fastSwitch1818{opacity:1!important;transition:none!important} #view{transition:none!important}';
  document.head.appendChild(style);
  stopDashboardRepaint();
  console.log('DPN v18.34 recovery stable router loaded');
})();
