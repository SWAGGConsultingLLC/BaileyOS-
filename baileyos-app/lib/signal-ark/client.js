(function () {
  var rank = { surface: 0, opened: 1, canon: 2, tied: 3 };
  var depth = 'surface';
  var locked = document.getElementById('ark-locked');
  if (locked) locked.hidden = true;
  var host = document.createElement('section');
  host.id = 'ark-depth';
  host.setAttribute('aria-live', 'polite');
  host.setAttribute('aria-label', 'Depth evidence');
  var style = document.createElement('style');
  style.textContent = [
    '#ark-depth{margin:28px 0 88px;padding:18px;border:1px solid rgba(0,245,255,.2);background:rgba(0,20,40,.85);color:#00f5ff;font-family:Rajdhani,sans-serif;}',
    '#ark-depth h2{font-family:Orbitron,monospace;font-size:12px;letter-spacing:3px;color:#ffd700;margin:0 0 8px;}',
    '#ark-depth p,#ark-depth li{font-size:14px;line-height:1.55;color:rgba(0,245,255,.85);}',
    '#ark-depth a{color:#ffd700;}',
    '#ark-depth .ark-depth-name{font-family:Orbitron,monospace;font-size:12px;letter-spacing:1px;color:#ffd700;}',
    '#ark-depth .ark-depth-off{color:rgba(255,215,0,.75);}'
  ].join('');
  document.head.appendChild(style);
  var content = document.querySelector('.app-content');
  if (content) content.appendChild(host);

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function homeLine(item) {
    if (!Object.prototype.hasOwnProperty.call(item, 'home')) return '';
    if (!item.home) return '<p>No canon book carries this name.</p>';
    if (!item.home.hasText) {
      return '<p>' + esc(item.home.name) + ' is book ' + esc(item.home.book) + '. It has no text in this canon, so these lines are not read from that book.</p>';
    }
    return '<p>' + esc(item.home.name) + ' is book ' + esc(item.home.book) + ' and has a text.</p>';
  }

  function render(body) {
    if (!body || !Array.isArray(body.inquiries)) {
      host.innerHTML = '<h2>DEPTH EVIDENCE</h2><p>The canon evidence could not be read.</p>';
      return;
    }
    var html = '<h2>DEPTH EVIDENCE</h2><p>Inhabitation · ' + esc(body.depth) + '</p>';
    (body.off || []).forEach(function (layer) {
      html += '<p class="ark-depth-off">The ' + esc(layer.id) + ' layer is off.</p>';
    });
    if (!body.inquiries.length) {
      html += '<p>No layer is on at this depth.</p>';
    }
    body.inquiries.forEach(function (item) {
      html += '<h3 class="ark-depth-name">' + esc(item.name) + '</h3>';
      html += homeLine(item);
      if (typeof item.lines === 'number') {
        html += '<p>' + esc(item.lines) + ' lines in the texts on hand name ' + esc(item.name) + '.</p>';
        if (item.books && item.books.length) {
          html += '<ul>' + item.books.map(function (book) {
            return '<li>' + esc(book.name) + ' · ' + esc(book.lines) + '</li>';
          }).join('') + '</ul>';
        }
      }
      if (Array.isArray(item.excerpts)) {
        html += '<p>' + esc(item.excerptTotal) + ' lines name ' + esc(item.name) + '. ' + esc(item.excerpts.length) + ' shown.</p>';
        item.excerpts.forEach(function (line) {
          html += '<p><span class="ark-depth-name">' + esc(line.ref) + '</span> ' + esc(line.text) + '</p>';
        });
      }
    });
    if (body.ties) {
      html += '<h3 class="ark-depth-name">TIED</h3><p>' + esc(body.ties.sameLineNote) + '</p>';
      (body.ties.lines || []).forEach(function (line) {
        html += '<p><span class="ark-depth-name">' + esc(line.ref) + '</span> ' + esc((line.names || []).join(', ')) + ' — ' + esc(line.text) + '</p>';
      });
      if (body.ties.books && body.ties.books.length) {
        html += '<ul>' + body.ties.books.map(function (book) {
          return '<li>' + esc(book.name) + ' · ' + esc((book.names || []).join(', ')) + '</li>';
        }).join('') + '</ul>';
      } else {
        html += '<p>No book in the texts on hand names more than one of these inquiries.</p>';
      }
    }
    if (body.archive && body.archive.note) html += '<p>' + esc(body.archive.note) + '</p>';
    html += '<p><a href="/canon">The 81 Canon stays open.</a></p>';
    html += '<p><a href="/signal-ark/steward">Steward controls</a></p>';
    host.innerHTML = html;
  }

  function load() {
    host.innerHTML = '<h2>DEPTH EVIDENCE</h2><p>Reading the canon texts.</p>';
    fetch('/api/signal-ark/reveal?depth=' + encodeURIComponent(depth), { headers: { accept: 'application/json' } })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(render)
      .catch(function () { render(null); });
  }

  function raise(next) {
    if (rank[next] > rank[depth]) {
      depth = next;
      load();
    }
  }

  document.querySelectorAll('.tab-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var tab = btn.getAttribute('data-tab');
      if (tab === 'dashboard') raise('opened');
      if (tab === 'canon') raise('canon');
      if (tab === 'ai') raise('tied');
    });
  });
  var signals = document.getElementById('tab-signals');
  if (signals) signals.addEventListener('click', function () { raise('opened'); });
  document.querySelectorAll('.close-btn').forEach(function (btn) {
    if ((btn.getAttribute('onclick') || '').indexOf('closeArk') === -1) return;
    btn.addEventListener('click', function () {
      depth = 'surface';
      load();
    });
  });
  load();
})();
