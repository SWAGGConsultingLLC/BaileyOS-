/** Render restored markdown or SQL as escaped HTML. */

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function inline(value: string): string {
  let html = escapeHtml(value);
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_match, label: string, href: string) => {
    const safe = href.startsWith('https://') || href.startsWith('http://') || href.startsWith('/') || href.startsWith('#')
      ? href
      : '#';
    return `<a href="${escapeHtml(safe)}">${label}</a>`;
  });
  return html;
}

function isTableLine(line: string): boolean {
  return /^\s*\|.+\|\s*$/.test(line);
}

function renderTable(lines: string[]): string {
  const rows = lines
    .filter(line => !/^\s*\|?\s*:?-{3,}/.test(line.replace(/\|/g, '')))
    .map(line => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(cell => cell.trim()));
  if (rows.length === 0) return '';
  const [head, ...body] = rows;
  const headHtml = `<tr>${head.map(cell => `<th>${inline(cell)}</th>`).join('')}</tr>`;
  const bodyHtml = body.map(row => `<tr>${row.map(cell => `<td>${inline(cell)}</td>`).join('')}</tr>`).join('');
  return `<table><thead>${headHtml}</thead><tbody>${bodyHtml}</tbody></table>`;
}

export function renderRestoredBody(source: string, kind: 'markdown' | 'sql'): string {
  if (kind === 'sql') return `<pre class="source"><code>${escapeHtml(source)}</code></pre>`;
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.startsWith('```')) {
      const fence: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].startsWith('```')) {
        fence.push(lines[i]);
        i += 1;
      }
      out.push(`<pre class="source"><code>${escapeHtml(fence.join('\n'))}</code></pre>`);
      i += 1;
      continue;
    }
    if (isTableLine(line)) {
      const table: string[] = [];
      while (i < lines.length && isTableLine(lines[i])) {
        table.push(lines[i]);
        i += 1;
      }
      out.push(renderTable(table));
      continue;
    }
    if (/^#{1,3} /.test(line)) {
      const level = line.startsWith('### ') ? 3 : line.startsWith('## ') ? 2 : 1;
      out.push(`<h${level}>${inline(line.replace(/^#{1,3} /, ''))}</h${level}>`);
      i += 1;
      continue;
    }
    if (/^\s*[-*] /.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*] /.test(lines[i])) {
        items.push(`<li>${inline(lines[i].replace(/^\s*[-*] /, ''))}</li>`);
        i += 1;
      }
      out.push(`<ul>${items.join('')}</ul>`);
      continue;
    }
    if (/^\s*\d+\. /.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\. /.test(lines[i])) {
        items.push(`<li>${inline(lines[i].replace(/^\s*\d+\. /, ''))}</li>`);
        i += 1;
      }
      out.push(`<ol>${items.join('')}</ol>`);
      continue;
    }
    if (line.trim() === '') {
      i += 1;
      continue;
    }
    const para: string[] = [line];
    i += 1;
    while (i < lines.length && lines[i].trim() !== '' && !/^#{1,3} /.test(lines[i]) && !/^\s*[-*] /.test(lines[i]) && !/^\s*\d+\. /.test(lines[i]) && !lines[i].startsWith('```') && !isTableLine(lines[i])) {
      para.push(lines[i]);
      i += 1;
    }
    out.push(`<p>${inline(para.join(' '))}</p>`);
  }
  return out.join('\n');
}

const LOCK_SCRIPT = `
(function () {
  var next = document.body.getAttribute('data-next') || '/';
  var key = 'baileyos_age_gate_witness_v1';
  function passed() {
    try {
      var raw = window.localStorage.getItem(key);
      if (!raw) return false;
      var parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return false;
      var now = Date.now();
      return parsed.some(function (entry) {
        return entry && (entry.action === 'steward-override' || entry.action === 'self-attestation-acceptance')
          && entry.authority === 'steward-logged'
          && typeof entry.expiresAt === 'number' && entry.expiresAt > now;
      });
    } catch (err) {
      return false;
    }
  }
  if (!passed()) {
    window.location.replace('/age-gate?next=' + encodeURIComponent(next));
    return;
  }
  var open = document.cookie.split(';').some(function (part) { return part.trim() === 'baileyos_age_gate=open'; });
  if (!open) {
    document.cookie = 'baileyos_age_gate=open; Path=/; SameSite=Lax; Max-Age=' + String(28 * 24 * 60 * 60);
    window.location.reload();
    return;
  }
  window.location.replace('/gate?next=' + encodeURIComponent(next));
})();
`;

const CONTENT_GUARD = `
(function () {
  var next = document.body.getAttribute('data-next') || '/';
  var key = 'baileyos_age_gate_witness_v1';
  try {
    var raw = window.localStorage.getItem(key);
    var parsed = raw ? JSON.parse(raw) : [];
    var now = Date.now();
    var ok = Array.isArray(parsed) && parsed.some(function (entry) {
      return entry && (entry.action === 'steward-override' || entry.action === 'self-attestation-acceptance')
        && entry.authority === 'steward-logged'
        && typeof entry.expiresAt === 'number' && entry.expiresAt > now;
    });
    if (!ok) window.location.replace('/age-gate?next=' + encodeURIComponent(next));
  } catch (err) {
    window.location.replace('/age-gate?next=' + encodeURIComponent(next));
  }
})();
`;

function pageShell(input: { title: string; next: string; body: string; script: string }): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${escapeHtml(input.title)}</title>
<style>
  body { margin: 0; background: #05080f; color: #e5e7eb; font-family: ui-sans-serif, system-ui, sans-serif; }
  main { max-width: 52rem; margin: 0 auto; padding: 1.5rem 1.1rem 3rem; overflow-wrap: anywhere; }
  h1, h2, h3 { color: #fff; line-height: 1.25; }
  a { color: #67e8f9; }
  code, pre { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
  pre.source { overflow: auto; white-space: pre-wrap; padding: 1rem; background: #0b1220; border: 1px solid rgba(201,148,58,0.35); }
  table { width: 100%; border-collapse: collapse; margin: 1rem 0; }
  th, td { border: 1px solid rgba(201,148,58,0.35); padding: 0.45rem 0.55rem; text-align: left; vertical-align: top; }
  .place { color: #C9943A; letter-spacing: 0.12em; font-size: 0.75rem; }
</style>
</head>
<body data-next="${escapeHtml(input.next)}">
<main>
<p class="place">BAILEYOS · Grand Junction, CO</p>
${input.body}
</main>
<script>${input.script}</script>
</body>
</html>`;
}

export function restoredLockDocument(path: string, title: string): string {
  return pageShell({
    title,
    next: path,
    body: `<h1>${escapeHtml(title)}</h1><p>This page opens after the Age Gate and LinkedIn sign-in.</p>`,
    script: LOCK_SCRIPT,
  });
}

export function restoredContentDocument(path: string, title: string, source: string, kind: 'markdown' | 'sql'): string {
  return pageShell({
    title,
    next: path,
    body: `<h1>${escapeHtml(title)}</h1>${renderRestoredBody(source, kind)}`,
    script: CONTENT_GUARD,
  });
}
