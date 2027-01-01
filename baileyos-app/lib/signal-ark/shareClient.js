(function () {
  var TITLE = 'Signal Ark · BaileyOS';
  var HOME_URL = 'https://os.swaggconsulting.com';
  var HOME_LINE = 'BaileyOS home: the free 81 Canon and the BaileyOS suite.';
  var PUBLIC_ORIGIN = 'https://baileyos-app.vercel.app';
  var OPT_IN = 'Share my search too';
  var PREVIEW_LABEL = 'Preview of what will be shared';

  function arkUrl() {
    return PUBLIC_ORIGIN + '/signal-ark?from=share';
  }

  function isPhone() {
    return window.matchMedia && window.matchMedia('(max-width: 768px)').matches;
  }

  function canNativeShare() {
    return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  }

  function privacySkipCount() {
    try {
      if (navigator.doNotTrack === '1' || window.doNotTrack === '1') return true;
      if (navigator.globalPrivacyControl) return true;
    } catch (e) {}
    return false;
  }

  function countShare(category) {
    if (privacySkipCount()) return;
    try {
      fetch('/api/signal-ark/share', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ category: category }),
        keepalive: true
      }).catch(function () {});
    } catch (e) {}
  }

  function lastSearch() {
    var saved = window.ARK_LAST_CANON_SEARCH;
    if (!saved || typeof saved.query !== 'string' || !Array.isArray(saved.results) || !saved.results.length) return null;
    return saved;
  }

  function excerpt(text) {
    var clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (clean.length <= 160) return clean;
    var cut = clean.slice(0, 160);
    var last = cut.lastIndexOf(' ');
    return (last > 40 ? cut.slice(0, last) : cut).trim();
  }

  function encodeToken(search) {
    var payload = JSON.stringify({
      q: search.query,
      h: search.results.slice(0, 5).map(function (hit) {
        return { r: hit.ref, t: excerpt(hit.text) };
      })
    });
    var bytes = new TextEncoder().encode(payload);
    var bin = '';
    for (var i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }

  function defaultMessage() {
    return TITLE + '\n' + arkUrl() + '\n\n' + HOME_LINE + '\n' + HOME_URL;
  }

  function searchMessage(search, token) {
    var lines = ['Signal Ark search: ' + search.query, PUBLIC_ORIGIN + '/signal-ark/s/' + token, '', 'Search: ' + search.query];
    search.results.slice(0, 5).forEach(function (hit) {
      lines.push(hit.ref + ' "' + excerpt(hit.text) + '"');
    });
    lines.push('', HOME_LINE, HOME_URL);
    return lines.join('\n');
  }

  function currentPrimaryUrl(includeSearch) {
    var search = lastSearch();
    if (includeSearch && search) return PUBLIC_ORIGIN + '/signal-ark/s/' + encodeToken(search);
    return arkUrl();
  }

  function currentTitle(includeSearch) {
    var search = lastSearch();
    if (includeSearch && search) return 'Signal Ark search: ' + search.query;
    return TITLE;
  }

  function builtMessage(includeSearch) {
    var search = lastSearch();
    if (includeSearch && search) return searchMessage(search, encodeToken(search));
    return defaultMessage();
  }

  var style = document.createElement('style');
  style.textContent = [
    '.explore-baileyos{position:fixed;z-index:1100;display:inline-flex;align-items:center;justify-content:center;min-height:44px;min-width:44px;padding:8px 12px;font-family:\'Share Tech Mono\',monospace;font-size:11px;letter-spacing:2px;line-height:1;color:#00f5ff;background:rgba(5,8,16,.94);border:1px solid rgba(0,245,255,.45);text-decoration:none;cursor:pointer;}',
    '.share-fab{position:fixed;z-index:1100;display:inline-flex;align-items:center;justify-content:center;min-height:48px;min-width:48px;padding:10px 16px;font-family:\'Share Tech Mono\',monospace;font-size:13px;font-weight:700;letter-spacing:1px;line-height:1.1;color:var(--dark,#050810);background:var(--gold,#ffd700);border:2px solid var(--gold,#ffd700);box-shadow:var(--glow-gold,0 0 10px #ffd700,0 0 30px rgba(255,215,0,0.4));text-decoration:none;cursor:pointer;right:max(10px,env(safe-area-inset-right,0px));bottom:max(10px,env(safe-area-inset-bottom,0px));}',
    '.explore-baileyos{left:10px;bottom:62px;}',
    '.explore-baileyos[hidden]{display:none !important;}',
    '.share-fab:hover{filter:brightness(1.06);}',
    '.share-fab:focus-visible{outline:2px solid #00f5ff;outline-offset:3px;}',
    '.explore-baileyos:hover{background:rgba(0,245,255,.12);}',
    '@media (max-width:359px){.share-fab{font-size:12px;padding:10px 12px;letter-spacing:1px;}}',
    '.share-panel{position:fixed;right:max(10px,env(safe-area-inset-right,0px));bottom:calc(68px + env(safe-area-inset-bottom,0px));z-index:1101;width:min(340px,calc(100vw - 20px));max-height:min(72vh,560px);overflow:auto;padding:12px;background:rgba(5,8,16,.96);border:1px solid rgba(0,245,255,.45);color:#00f5ff;font-family:\'Share Tech Mono\',monospace;}',
    '.share-panel[hidden]{display:none !important;}',
    '.share-panel h2{margin:0 0 8px;font-family:Orbitron,monospace;font-size:11px;letter-spacing:2px;color:#ffd700;}',
    '.share-panel label,.share-panel p{display:block;font-size:11px;line-height:1.45;margin:0 0 8px;}',
    '.share-panel label.share-search-opt{display:flex;align-items:center;gap:8px;margin:0 0 8px;padding:8px 10px;background:#0A66C2;color:#fff;font-size:12px;line-height:1.3;cursor:pointer;}',
    '.share-search-opt input{appearance:none;-webkit-appearance:none;width:16px;height:16px;margin:0;flex:0 0 16px;border:2px solid #fff;background:transparent;cursor:pointer;}',
    '.share-search-opt input:checked{background:#fff url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 16 16%27%3E%3Cpath fill=%27none%27 stroke=%27%230A66C2%27 stroke-width=%272.4%27 d=%27M3.2 8.2l3.1 3.1 6.5-6.6%27/%3E%3C/svg%3E") center/12px 12px no-repeat;}',
    '.share-search-opt input:focus-visible{outline:2px solid #fff;outline-offset:2px;}',
    '.share-panel textarea{width:100%;min-height:120px;box-sizing:border-box;background:rgba(0,20,40,.9);border:1px solid rgba(0,245,255,.3);color:#00f5ff;font:12px/1.4 Rajdhani,sans-serif;padding:8px;}',
    '.share-row{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;}',
    '.share-row button,.share-row a{font-family:\'Share Tech Mono\',monospace;font-size:10px;letter-spacing:1px;background:transparent;border:1px solid rgba(0,245,255,.4);color:#00f5ff;padding:7px 8px;text-decoration:none;cursor:pointer;}',
    '.share-note{color:rgba(0,245,255,.65);font-size:10px;}'
  ].join('');
  document.head.appendChild(style);

  var explore = document.getElementById('explore-baileyos');
  if (!explore) {
    explore = document.createElement('a');
    explore.id = 'explore-baileyos';
    explore.className = 'explore-baileyos';
    explore.href = HOME_URL;
    explore.textContent = 'Explore BaileyOS';
    document.body.appendChild(explore);
  }
  var fromShare = false;
  try {
    fromShare = new URLSearchParams(window.location.search).get('from') === 'share';
  } catch (e) {}
  explore.hidden = !fromShare;

  var btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'share-fab';
  btn.id = 'ark-share-btn';
  btn.setAttribute('aria-haspopup', 'dialog');
  btn.setAttribute('aria-expanded', 'false');
  btn.setAttribute('aria-label', 'Share the Ark');
  function paintShareLabel() {
    btn.textContent = (window.matchMedia && window.matchMedia('(max-width: 359px)').matches) ? 'Share' : 'Share the Ark';
  }
  paintShareLabel();
  if (window.matchMedia) {
    var tightPhone = window.matchMedia('(max-width: 359px)');
    if (tightPhone.addEventListener) tightPhone.addEventListener('change', paintShareLabel);
    else if (tightPhone.addListener) tightPhone.addListener(paintShareLabel);
  }
  document.body.appendChild(btn);

  var panel = document.createElement('div');
  panel.className = 'share-panel';
  panel.id = 'ark-share-panel';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-labelledby', 'ark-share-title');
  panel.innerHTML = [
    '<h2 id="ark-share-title">Share Signal Ark</h2>',
    '<label class="share-search-opt"><input type="checkbox" id="ark-share-search"> ' + OPT_IN + '</label>',
    '<p class="share-note" id="ark-share-search-note">Off by default. The shared link stays the public Signal Ark page.</p>',
    '<label for="ark-share-preview">' + PREVIEW_LABEL + '</label>',
    '<textarea id="ark-share-preview" spellcheck="true"></textarea>',
    '<p class="share-note">Edit or clear the preview before it goes out. LinkedIn and Facebook share the page link. The message text is used for X, Reddit, Email, Copy, and the phone share sheet.</p>',
    '<div class="share-row">',
    '<button type="button" data-share="native" id="ark-share-native" hidden>Share sheet</button>',
    '<a data-share="linkedin" href="#" target="_blank" rel="noopener noreferrer">LinkedIn</a>',
    '<a data-share="x" href="#" target="_blank" rel="noopener noreferrer">X</a>',
    '<a data-share="facebook" href="#" target="_blank" rel="noopener noreferrer">Facebook</a>',
    '<a data-share="reddit" href="#" target="_blank" rel="noopener noreferrer">Reddit</a>',
    '<a data-share="email" href="#">Email</a>',
    '<button type="button" data-share="copy">Copy link</button>',
    '<button type="button" id="ark-share-close">Close</button>',
    '</div>',
    '<p class="share-note" id="ark-share-status" role="status" aria-live="polite"></p>'
  ].join('');
  document.body.appendChild(panel);

  var opt = panel.querySelector('#ark-share-search');
  var preview = panel.querySelector('#ark-share-preview');
  var note = panel.querySelector('#ark-share-search-note');
  var status = panel.querySelector('#ark-share-status');
  var nativeBtn = panel.querySelector('#ark-share-native');

  function refreshPreview(keepEdit) {
    var include = !!(opt && opt.checked);
    var search = lastSearch();
    if (include && !search) {
      note.textContent = 'Search the Canon first to share a search. The link stays the public Signal Ark page.';
      if (opt) opt.checked = false;
      include = false;
    } else if (include) {
      note.textContent = 'On. The primary link is a read-only shared search page with no account attached.';
    } else {
      note.textContent = 'Off by default. The shared link stays the public Signal Ark page.';
    }
    if (!keepEdit) preview.value = builtMessage(include);
    var url = currentPrimaryUrl(include);
    var title = currentTitle(include);
    var message = preview.value;
    var encodedUrl = encodeURIComponent(url);
    panel.querySelector('[data-share="linkedin"]').href = 'https://www.linkedin.com/sharing/share-offsite/?url=' + encodedUrl;
    panel.querySelector('[data-share="x"]').href = 'https://twitter.com/intent/tweet?url=' + encodedUrl + '&text=' + encodeURIComponent(message);
    panel.querySelector('[data-share="facebook"]').href = 'https://www.facebook.com/sharer/sharer.php?u=' + encodedUrl;
    panel.querySelector('[data-share="reddit"]').href = 'https://www.reddit.com/submit?url=' + encodedUrl + '&title=' + encodeURIComponent(title);
    panel.querySelector('[data-share="email"]').href = 'mailto:?subject=' + encodeURIComponent(title) + '&body=' + encodeURIComponent(message);
    nativeBtn.hidden = !(isPhone() && canNativeShare());
  }

  function openPanel() {
    panel.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    refreshPreview(false);
    preview.focus();
  }

  function closePanel() {
    panel.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
    btn.focus();
  }

  btn.addEventListener('click', function () {
    if (panel.hidden) openPanel();
    else closePanel();
  });
  panel.querySelector('#ark-share-close').addEventListener('click', closePanel);
  opt.addEventListener('change', function () { refreshPreview(false); });
  preview.addEventListener('input', function () { refreshPreview(true); });

  function payload() {
    refreshPreview(true);
    return {
      url: currentPrimaryUrl(!!opt.checked),
      title: currentTitle(!!opt.checked),
      text: preview.value
    };
  }

  panel.querySelector('[data-share="copy"]').addEventListener('click', function () {
    var data = payload();
    var done = function () {
      status.textContent = 'Link copied.';
      countShare('share_copy');
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(data.url).then(done).catch(function () {
        status.textContent = data.url;
      });
    } else {
      status.textContent = data.url;
    }
  });

  nativeBtn.addEventListener('click', function () {
    var data = payload();
    navigator.share({ title: data.title, text: data.text, url: data.url }).then(function () {
      countShare('share_native');
    }).catch(function () {});
  });

  ['linkedin', 'x', 'facebook', 'reddit', 'email'].forEach(function (name) {
    panel.querySelector('[data-share="' + name + '"]').addEventListener('click', function () {
      refreshPreview(true);
      countShare('share_' + name);
    });
  });
})();
