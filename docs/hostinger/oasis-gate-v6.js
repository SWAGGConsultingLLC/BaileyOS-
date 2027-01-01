/* BAILEY OASIS age gate v6 (scoped)
   Replacement for the Hostinger overlay on https://www.swaggconsulting.com/oasis
   Same overlay look and behavior as v5.
   Posts shown/yes/no/backed_out to https://baileyos-app.vercel.app/api/gate/event
   via sendBeacon. No random token, issuer, IP, cookie, or user agent is stored.
   The Ark: Living Archive link is pointed at the restored fish game.
   This file is a paste-ready snippet. Do not apply it to Hostinger from the app.
*/
/* BAILEY OASIS age gate v6 (scoped) - SWAGG Consulting - Replacement snippet. Paste into Hostinger Embed code. Do not apply from the app.
   Route guard runs FIRST: on any route not listed in GATED_ROUTES this script adds no gate markup,
   no overlay, no scroll lock, and sends no network request. */
(function(){
  var GATED_ROUTES = ['/oasis'];   // explicitly designated 18+ routes; add more paths here only with Brian's approval
  function normPath(p){ p = String(p || '/').toLowerCase().replace(/\/+$/, ''); return p === '' ? '/' : p; }
  function isGated(){ return GATED_ROUTES.indexOf(normPath(location.pathname)) !== -1; }
  function teardown(){
    var h = document.getElementById('og-gate-host'); if (h && h.parentNode) h.parentNode.removeChild(h);
    var marked = document.querySelectorAll('[data-og-inert]');
    for (var k = 0; k < marked.length; k++) { marked[k].removeAttribute('inert'); marked[k].removeAttribute('data-og-inert'); }
    document.documentElement.classList.remove('og-lock');
    if (typeof window.__ogGateA11yCleanup === 'function') { try { window.__ogGateA11yCleanup(); } catch(e){} }
    window.__ogGateA11yCleanup = null;
  }
  function run(){
    if(!isGated()){ teardown(); return; }   // guard BEFORE overlay and BEFORE any remote logging
    retargetArk();
    if(document.getElementById('og-gate-host'))return;
    var d=document.createElement('div');d.id='og-gate-host';d.innerHTML="<!-- BAILEY OASIS age gate v4 \u00b7 SWAGG Consulting \u00b7 paste into Hostinger \"Embed code\" -->\n<div id=\"oasis-gate\" role=\"dialog\" aria-modal=\"true\" aria-labelledby=\"oasis-title\" hidden>\n  <div class=\"og-card\">\n    <h1 id=\"oasis-title\" class=\"og-title\">BAILEY <span class=\"og-gold\">OASIS</span></h1>\n    <p class=\"og-sub\">SWAGG Consulting \u00b7 81\u00b7\u2206S</p>\n    <p class=\"og-text\">This space is for adults. Are you 18 or older?</p>\n    <div class=\"og-btns\">\n      <button type=\"button\" class=\"og-btn og-yes\" id=\"og-yes\">\u2713 Yes, I am 18+</button>\n      <button type=\"button\" class=\"og-btn og-no\" id=\"og-no\">No, exit</button>\n    </div>\n    <p class=\"og-foot\">Self-confirmed 18+. No name or email required. Gate events are logged under a 28-day retention policy. <a href=\"/privacy\">Privacy Policy</a>.</p>\n  </div>\n</div>\n<style>\n#oasis-gate{position:fixed;inset:0;z-index:2147483647;background:#0A1628;display:flex;align-items:center;justify-content:center;padding:24px;font-family:Georgia,'Times New Roman',serif;color:#F4F1EA;opacity:1;transition:opacity .6s ease}\n#oasis-gate[hidden]{display:none}\n#oasis-gate.og-fade{opacity:0}\n#oasis-gate .og-card{max-width:460px;width:100%;text-align:center}\n#oasis-gate .og-title{margin:0 0 8px;font-size:clamp(30px,7vw,46px);letter-spacing:.14em;font-weight:700;color:#F4F1EA}\n#oasis-gate .og-gold{color:#E8B84B}\n#oasis-gate .og-sub{margin:0 0 28px;font-size:14px;letter-spacing:.2em;color:#E8B84B;opacity:.85}\n#oasis-gate .og-text{margin:0 0 28px;font-size:18px;line-height:1.5}\n#oasis-gate .og-btns{display:flex;gap:12px;justify-content:center;flex-wrap:wrap}\n#oasis-gate .og-btn{font:inherit;font-size:16px;padding:12px 22px;border-radius:8px;cursor:pointer;border:2px solid #0D7377;transition:filter .2s,transform .1s}\n#oasis-gate .og-btn:hover{filter:brightness(1.15)}\n#oasis-gate .og-btn:active{transform:scale(.97)}\n#oasis-gate .og-yes{background:#0D7377;color:#fff}\n#oasis-gate .og-no{background:transparent;color:#F4F1EA}\n#oasis-gate .og-foot{margin:32px 0 0;font-size:12px;letter-spacing:.06em;opacity:.6}\n#oasis-gate .og-foot a{color:#E8B84B;text-decoration:underline}\nhtml.og-lock,html.og-lock body{overflow:hidden!important}\n</style>\n";document.body.appendChild(d);
    
(function(){
  /* ---- settings ---- */
  var EVENT_URL = 'https://baileyos-app.vercel.app/api/gate/event';
  var ARK_URL = 'https://baileyos-app.vercel.app/living-archive';
  var REMEMBER_DAYS = 28;   // ask again after this many days
  var NO_URL = 'https://www.google.com';
  var STORE = 'bailey_agegate'; // localStorage: {state:'yes'|'no', ts, expires}
  /* ------------------ */
  var DAY = 864e5, gate = document.getElementById('oasis-gate');
  if (!gate) return;
  try { sessionStorage.removeItem('bv'); } catch(e){}

  function read(){ try { return JSON.parse(localStorage.getItem(STORE)); } catch(e){ return null; } }
  function save(state){
    var now = Date.now();
    var v = { state: state, ts: now, expires: now + REMEMBER_DAYS*DAY };
    try { localStorage.setItem(STORE, JSON.stringify(v)); } catch(e){}
    return v;
  }
  function announce(ev, extra){
    var d = { event: ev, ts: Date.now() };
    for (var k in (extra||{})) d[k] = extra[k];
    window.BaileyAgeGate = d;
    try { window.dispatchEvent(new CustomEvent('bailey:agegate', { detail: d })); } catch(e){}
  }
  function mapEvent(ev){
    if (ev === 'shown' || ev === 'recheck') return 'shown';
    if (ev === 'yes') return 'yes';
    if (ev === 'no') return 'no';
    if (ev === 'backed_out') return 'backed_out';
    return null;
  }
  function log(ev){
    var event = mapEvent(ev);
    if (!event) return;
    var body = JSON.stringify({ gate: 'oasis', event: event });
    try {
      if (navigator.sendBeacon) {
        var blob = new Blob([body], { type: 'application/json' });
        if (navigator.sendBeacon(EVENT_URL, blob)) return;
      }
    } catch(e){}
    try {
      fetch(EVENT_URL, {
        method: 'POST', keepalive: true, mode: 'cors',
        headers: { 'Content-Type': 'application/json' },
        body: body
      }).catch(function(){});
    } catch(e){}
  }
  function retargetArk(){
    var links = document.querySelectorAll('a');
    for (var i = 0; i < links.length; i++) {
      var a = links[i];
      var href = a.getAttribute('href') || '';
      var text = (a.textContent || '').replace(/\s+/g, ' ').trim();
      if (href.indexOf('living-archive.html') !== -1 || text === 'The Ark: Living Archive') {
        a.setAttribute('href', ARK_URL);
      }
    }
  }
  /* Accessibility (R3): while the gate is visible, background siblings of the gate host are inert,
     Tab / Shift+Tab cycle only among the gate's own focusable elements, and initial focus is on Yes.
     Escape is deliberately NOT handled: the gate must be answered (Yes or No).
     R4: the document keydown listener (trapTab) is registered only while the gate is visible and is removed
     on dismissal (Yes) and on teardown (leaving the gated route). Registrations are tracked globally so
     repeated entry never leaves more than one trapTab listener. */
  var inerted = [];
  var gateHost = document.getElementById('og-gate-host');
  if (!gateHost || gateHost.parentNode !== document.body || !gateHost.contains(gate)) gateHost = null;   // not found: nothing is marked inert
  function setBackgroundInert(on){
    if (on) {
      var kids = document.body.children;
      for (var i = 0; i < kids.length; i++) {
        var el = kids[i];
        if (el === gateHost || el.tagName === 'SCRIPT' || el.hasAttribute('inert')) continue;
        el.setAttribute('inert', '');
        el.setAttribute('data-og-inert', '');
        inerted.push(el);
      }
    } else {
      for (var j = 0; j < inerted.length; j++) { inerted[j].removeAttribute('inert'); inerted[j].removeAttribute('data-og-inert'); }
      inerted = [];
    }
  }
  function gateFocusables(){
    return Array.prototype.slice.call(gate.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'));
  }
  var trapInstalled = false;
  function addTrap(){
    if (trapInstalled) return;
    var L = window.__ogGateTrapListeners = window.__ogGateTrapListeners || [];
    while (L.length) { document.removeEventListener('keydown', L.pop(), true); }   // drop any stale trap from an earlier activation
    document.addEventListener('keydown', trapTab, true);
    L.push(trapTab);
    trapInstalled = true;
  }
  function removeTrap(){
    document.removeEventListener('keydown', trapTab, true);
    var L = window.__ogGateTrapListeners || [];
    var i = L.indexOf(trapTab); if (i !== -1) L.splice(i, 1);
    trapInstalled = false;
  }
  var hideTimer = null;
  function clearHideTimer(){ if (hideTimer !== null) { clearTimeout(hideTimer); hideTimer = null; } }
  var prevFocus = null;
  function isFocusCandidate(el){
    if (!el || el.nodeType !== 1 || !el.isConnected) return false;
    if (el === document.body || el === document.documentElement) return false;
    if (gateHost && gateHost.contains(el)) return false;
    if (el.closest && el.closest('[inert]')) return false;
    try { var cs = window.getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') return false; } catch(e){}
    return true;
  }
  function restoreFocusAfterYes(){
    var t = isFocusCandidate(prevFocus) ? prevFocus : null;
    if (!t) { var m = document.querySelector('main, [role="main"]'); if (m && isFocusCandidate(m)) t = m; }
    if (!t) { var h = document.querySelector('h1, h2'); if (h && isFocusCandidate(h)) t = h; }
    if (!t) return;
    if (!t.hasAttribute('tabindex') && !/^(A|BUTTON|INPUT|SELECT|TEXTAREA)$/.test(t.tagName)) t.setAttribute('tabindex', '-1');
    try { t.focus({ preventScroll: true }); } catch(e){ try { t.focus(); } catch(e2){} }
  }
  function a11yCleanup(){ removeTrap(); clearHideTimer(); setBackgroundInert(false); }
  window.__ogGateA11yCleanup = a11yCleanup;
  function trapTab(e){
    if (!gate.isConnected) { removeTrap(); return; }   // R4 defensive: detached gate never cancels Tab
    if (e.key !== 'Tab' || gate.hidden) return;
    var f = gateFocusables();
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1], active = document.activeElement;
    if (!gate.contains(active)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); return; }
    if (e.shiftKey && active === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
  }
  function show(){
    if (!gate.isConnected) return;   // R4: never activate a gate that teardown already removed
    gate.hidden = false;
    document.documentElement.classList.add('og-lock');
    log('shown'); announce('shown');
    prevFocus = document.activeElement;
    setBackgroundInert(true);
    addTrap();
    var y = document.getElementById('og-yes'); if (y) y.focus();
  }
  function hide(){
    gate.classList.add('og-fade');
    document.documentElement.classList.remove('og-lock');
    setBackgroundInert(false);
    removeTrap();              // R4: dismissal releases the focus trap
    restoreFocusAfterYes();    // R4: move focus to a visible page target
    clearHideTimer();
    hideTimer = setTimeout(function(){ hideTimer = null; gate.hidden = true; }, 600);
  }

  var answered = false;
  document.getElementById('og-yes').addEventListener('click', function(){
    answered = true;
    save('yes'); log('yes'); announce('yes');
    hide();   // stay on the gated page; no redirect
  });
  document.getElementById('og-no').addEventListener('click', function(){
    answered = true;
    save('no'); log('no'); announce('no');
    setTimeout(function(){ (window.top||window).location.href = NO_URL; }, 150);
  });
  window.addEventListener('pagehide', function(){
    if (!answered && gate && !gate.hidden) log('backed_out');
  });

  var s = read();
  if (s && s.state === 'yes' && Date.now() < s.expires) {
    announce('yes', { remembered: true, expires: s.expires });   // already confirmed, stay hidden
  } else {
    if (s && s.state === 'yes') { log('recheck'); announce('recheck'); } // 28 days passed
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show); else show();
  }
})();

  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run);else run();
  var p=history.pushState;history.pushState=function(){p.apply(this,arguments);setTimeout(run,300);};
  window.addEventListener('popstate',function(){setTimeout(run,300);});
})();
