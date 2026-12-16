// ===== Nástrojárna – společné funkce pro všechny stránky =====

// ---------------------------------------------------------------
// NASTAVENÍ REKLAMY (Google AdSense)
// Až vám Google AdSense schválí web, vložte sem své ID vydavatele,
// např. 'ca-pub-1234567890123456'. Dokud je prázdné, zobrazují se
// jen šedé zástupné rámečky, aby bylo vidět, kde reklama bude.
// ---------------------------------------------------------------
export const ADSENSE_CLIENT = '';
// Volitelně: ID reklamních jednotek z AdSense (data-ad-slot).
// Když je necháte prázdné, použije se automatická reklama (Auto ads).
export const AD_SLOTS = { top: '', bottom: '', side: '' };

export const SITE_NAME = 'Nástrojárna';

const TOOLS = [
  { href: 'pdf.html', label: 'PDF' },
  { href: 'obrazky.html', label: 'Obrázky' },
  { href: 'pozadi.html', label: 'Odstranit pozadí' },
  { href: 'zivotopis.html', label: 'Životopis' },
  { href: 'faktura.html', label: 'Faktura' },
  { href: 'qr.html', label: 'QR kód' },
];

// ---------- Hlavička a patička ----------
function currentPage() {
  const p = location.pathname.split('/').pop();
  return p === '' ? 'index.html' : p;
}

function renderHeader() {
  const el = document.getElementById('site-header');
  if (!el) return;
  const page = currentPage();
  el.className = 'site-header';
  el.innerHTML = `
    <div class="container">
      <a class="logo" href="index.html"><span class="logo-mark">🧰</span>${SITE_NAME}</a>
      <button class="nav-toggle" aria-label="Menu" aria-expanded="false">☰</button>
      <nav class="nav">
        ${TOOLS.map(t => `<a href="${t.href}"${t.href === page ? ' class="active"' : ''}>${t.label}</a>`).join('')}
      </nav>
    </div>`;
  const btn = el.querySelector('.nav-toggle');
  const nav = el.querySelector('.nav');
  btn.addEventListener('click', () => {
    nav.classList.toggle('open');
    btn.setAttribute('aria-expanded', nav.classList.contains('open'));
  });
}

function renderFooter() {
  const el = document.getElementById('site-footer');
  if (!el) return;
  el.className = 'site-footer';
  el.innerHTML = `
    <div class="container">
      <div>© ${new Date().getFullYear()} ${SITE_NAME} · Všechny nástroje zdarma. Soubory zůstávají ve vašem zařízení.</div>
      <div><a href="soukromi.html">Ochrana soukromí a cookies</a> · <a href="index.html">Všechny nástroje</a></div>
    </div>`;
}

// ---------- Reklamy ----------
function setupAds() {
  const slots = document.querySelectorAll('.ad-slot');
  if (!ADSENSE_CLIENT) {
    slots.forEach(s => { s.classList.add('placeholder'); s.textContent = 'Místo pro reklamu'; });
    return;
  }
  const s = document.createElement('script');
  s.async = true;
  s.crossOrigin = 'anonymous';
  s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`;
  document.head.appendChild(s);
  slots.forEach(slot => {
    const id = AD_SLOTS[slot.dataset.slot || 'top'];
    if (!id) return; // bez ID jednotky necháme rozmístění na automatických reklamách
    slot.innerHTML = `<ins class="adsbygoogle" style="display:block" data-ad-client="${ADSENSE_CLIENT}"
      data-ad-slot="${id}" data-ad-format="auto" data-full-width-responsive="true"></ins>`;
    (window.adsbygoogle = window.adsbygoogle || []).push({});
  });
}

// ---------- Pomocné funkce ----------
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function formatBytes(n) {
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return (n / 1024).toFixed(1).replace('.', ',') + ' kB';
  return (n / 1024 / 1024).toFixed(2).replace('.', ',') + ' MB';
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export function baseName(name) {
  return name.replace(/\.[^.]+$/, '');
}

export function setStatus(el, text, type = '') {
  el.textContent = text;
  el.className = 'status' + (type ? ' ' + type : '');
}

export function setProgress(el, ratio) {
  if (!el) return;
  el.parentElement.classList.toggle('hide', ratio == null);
  el.style.width = Math.round((ratio || 0) * 100) + '%';
}

// Oblast pro přetažení souborů. Vrací funkci pro reset.
export function makeDropzone(zone, onFiles) {
  const input = zone.querySelector('input[type=file]');
  // <label> otevře výběr souboru sám, u jiných prvků to musíme udělat ručně
  if (zone.tagName !== 'LABEL') zone.addEventListener('click', e => { if (e.target !== input) input.click(); });
  zone.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
  zone.tabIndex = 0;
  input.addEventListener('change', () => {
    if (input.files.length) onFiles([...input.files]);
    input.value = '';
  });
  ['dragenter', 'dragover'].forEach(ev => zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.add('drag'); }));
  ['dragleave', 'drop'].forEach(ev => zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.remove('drag'); }));
  zone.addEventListener('drop', e => {
    const files = [...(e.dataTransfer?.files || [])];
    if (files.length) onFiles(files);
  });
}

// Přepínání záložek: tlačítka .tab[data-tab] a panely #panel-<name>
export function setupTabs(container, onChange) {
  const tabs = $$(':scope > .tabs > .tab', container);
  const show = name => {
    tabs.forEach(t => t.classList.toggle('active', t.dataset.tab === name));
    $$(':scope > .panel', container).forEach(p => { p.hidden = p.id !== 'panel-' + name; });
    if (history.replaceState) history.replaceState(null, '', '#' + name);
    onChange?.(name);
  };
  tabs.forEach(t => t.addEventListener('click', () => show(t.dataset.tab)));
  const fromHash = location.hash.slice(1);
  show(tabs.some(t => t.dataset.tab === fromHash) ? fromHash : tabs[0].dataset.tab);
}

// Načtení klasického skriptu (UMD) z CDN jen jednou
const loaded = {};
export function loadScript(src) {
  if (!loaded[src]) {
    loaded[src] = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = () => reject(new Error('Nepodařilo se načíst knihovnu: ' + src));
      document.head.appendChild(s);
    });
  }
  return loaded[src];
}

let zipPromise;
export async function getJSZip() {
  if (!zipPromise) zipPromise = loadScript('https://cdn.jsdelivr.net/npm/jszip@3.10.2/dist/jszip.min.js').then(() => window.JSZip);
  return zipPromise;
}

// Stáhne jeden soubor přímo, víc souborů zabalí do ZIPu
export async function downloadMany(files, zipName) {
  if (files.length === 1) return downloadBlob(files[0].blob, files[0].name);
  const JSZip = await getJSZip();
  const zip = new JSZip();
  const used = new Set();
  for (const f of files) {
    let name = f.name, i = 2;
    while (used.has(name)) name = f.name.replace(/(\.[^.]+)?$/, `-${i++}$1`);
    used.add(name);
    zip.file(name, f.blob);
  }
  const blob = await zip.generateAsync({ type: 'blob' });
  downloadBlob(blob, zipName);
}

// Tisk jen jednoho prvku (A4 dokument) – prohlížeč nabídne „Uložit jako PDF“
export function printElement(el, title) {
  const root = document.createElement('div');
  root.className = 'print-root';
  const clone = el.cloneNode(true);
  clone.style.transform = '';
  root.appendChild(clone);
  document.body.appendChild(root);
  document.body.classList.add('printing');
  const oldTitle = document.title;
  if (title) document.title = title; // název se nabídne jako jméno PDF souboru
  const cleanup = () => {
    document.body.classList.remove('printing');
    root.remove();
    document.title = oldTitle;
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  // obrázky v klonu musí být načtené, než se otevře tisk
  const imgs = [...root.querySelectorAll('img')];
  Promise.all(imgs.map(i => i.complete ? null : new Promise(r => { i.onload = i.onerror = r; }))).then(() => {
    window.print();
    setTimeout(() => { if (document.body.classList.contains('printing')) cleanup(); }, 1000);
  });
}

// Uložení do prohlížeče (localStorage)
export const store = {
  get(key, fallback) {
    try { const v = localStorage.getItem('nastrojarna:' + key); return v ? JSON.parse(v) : fallback; }
    catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem('nastrojarna:' + key, JSON.stringify(value)); return true; }
    catch { return false; }
  },
  remove(key) { localStorage.removeItem('nastrojarna:' + key); },
};

export function readAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

export function canvasToBlob(canvas, type = 'image/png', quality) {
  return new Promise((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('Převod obrázku selhal')), type, quality));
}

renderHeader();
renderFooter();
setupAds();
