// ===== Faktura s QR platbou =====
import { $, $$, esc, store, printElement, downloadBlob, readAsDataURL } from './common.js';
import { drawQr, toIban, spayd } from './qrlib.js';

const VAT_RATES = [21, 12, 0];
const money = n => new Intl.NumberFormat('cs-CZ', { style: 'currency', currency: 'CZK' }).format(n || 0);
const num = n => new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 3 }).format(n || 0);
const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
const iso = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const czDate = s => s ? new Date(s + 'T12:00').toLocaleDateString('cs-CZ') : '';
const addDays = (s, n) => { const d = new Date(s + 'T12:00'); d.setDate(d.getDate() + n); return iso(d); };

const DEFAULT_SUPPLIER = {
  name: '', address: '', ico: '', dic: '', vatPayer: false, account: '', email: '', phone: '',
  registry: 'Fyzická osoba zapsaná v živnostenském rejstříku.', logo: '', stamp: '',
};

let history = store.get('inv-history', []);

function nextNumber() {
  const y = new Date().getFullYear();
  const nums = history.map(h => String(h.number || '')).filter(n => n.startsWith(String(y))).map(n => parseInt(n.slice(4), 10) || 0);
  return `${y}${String((nums.length ? Math.max(...nums) : 0) + 1).padStart(3, '0')}`;
}

function newInvoice() {
  const today = iso(new Date());
  const number = nextNumber();
  return {
    customer: { name: '', address: '', ico: '', dic: '' },
    number, vs: number.replace(/\D/g, ''), issued: today, due: addDays(today, 14), taxDate: today,
    payment: 'Převodem', color: store.get('inv-color', '#2f4fb5'),
    items: [{ desc: '', qty: 1, unit: 'ks', price: 0, vat: 21 }],
    note: '',
  };
}

let supplier = Object.assign({}, DEFAULT_SUPPLIER, store.get('inv-supplier', {}));
let inv = store.get('inv-draft', null) || newInvoice();

// ---------- formulář ----------
function getVal(path) {
  const [root, key] = path.split('.');
  if (root === 'supplier') return supplier[key];
  if (key) return inv[root]?.[key];
  return inv[root];
}
function setVal(path, value) {
  const [root, key] = path.split('.');
  if (root === 'supplier') supplier[key] = value;
  else if (key) inv[root][key] = value;
  else inv[root] = value;
}

function fillForm() {
  $$('[data-bind]').forEach(el => {
    const v = getVal(el.dataset.bind);
    if (el.type === 'checkbox') el.checked = !!v; else el.value = v ?? '';
  });
  renderItems();
  updateVatUI();
  renderHistory();
  if (!supplier.name) $('#supplier-block').open = true;
}

function updateVatUI() {
  $$('.vat-only').forEach(el => el.classList.toggle('hide', !supplier.vatPayer));
}

function renderItems() {
  const vat = supplier.vatPayer;
  $('#items').innerHTML = inv.items.map((it, i) => `
    <div class="item-row${vat ? '' : ' no-vat'}">
      <div class="field f-desc"><label>Popis</label><input type="text" data-it="${i}.desc" value="${esc(it.desc)}" placeholder="Např. Tvorba webu"></div>
      <div class="field"><label>Množství</label><input type="number" step="any" data-it="${i}.qty" value="${esc(it.qty)}"></div>
      <div class="field"><label>Jednotka</label><input type="text" data-it="${i}.unit" value="${esc(it.unit)}"></div>
      <div class="field"><label>Cena / j.</label><input type="number" step="any" data-it="${i}.price" value="${esc(it.price)}"></div>
      ${vat ? `<div class="field"><label>DPH</label><select data-it="${i}.vat">${VAT_RATES.map(r => `<option value="${r}"${+it.vat === r ? ' selected' : ''}>${r} %</option>`).join('')}</select></div>` : ''}
      <button class="btn btn-danger btn-sm" data-del-item="${i}" title="Odebrat" ${inv.items.length === 1 ? 'disabled' : ''}>✕</button>
    </div>`).join('');
}

const form = $('#inv-form');
form.addEventListener('input', e => {
  const el = e.target;
  if (el.dataset.bind) {
    const v = el.type === 'checkbox' ? el.checked : el.value;
    const prevNumber = inv.number;
    setVal(el.dataset.bind, v);
    if (el.dataset.bind === 'supplier.vatPayer') { renderItems(); updateVatUI(); }
    // variabilní symbol sleduje číslo faktury, dokud ho uživatel nezmění
    if (el.dataset.bind === 'number' && inv.vs === prevNumber.replace(/\D/g, '')) {
      inv.vs = v.replace(/\D/g, '');
      $('[data-bind="vs"]').value = inv.vs;
    }
    if (el.dataset.bind === 'issued' && v) {
      inv.taxDate = v; $('[data-bind="taxDate"]').value = v;
      inv.due = addDays(v, 14); $('[data-bind="due"]').value = inv.due;
    }
  } else if (el.dataset.it) {
    const [i, key] = el.dataset.it.split('.');
    inv.items[+i][key] = ['qty', 'price', 'vat'].includes(key) ? (el.value === '' ? '' : parseFloat(el.value)) : el.value;
  } else return;
  changed();
});

form.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.delItem) { inv.items.splice(+b.dataset.delItem, 1); renderItems(); changed(); }
  if (b.dataset.ares) aresLookup(b.dataset.ares);
});
$('#add-item').addEventListener('click', () => {
  inv.items.push({ desc: '', qty: 1, unit: 'ks', price: 0, vat: 21 });
  renderItems(); changed();
  $$('#items [data-it$=".desc"]').pop()?.focus();
});

// Logo a razítko (zmenšené, aby se vešly do úložiště)
async function loadSmallImage(file, max) {
  const img = new Image();
  img.src = await readAsDataURL(file);
  await img.decode();
  const s = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/png');
}
$('#logo-file').addEventListener('change', async e => { if (e.target.files[0]) { supplier.logo = await loadSmallImage(e.target.files[0], 500); changed(); } });
$('#stamp-file').addEventListener('change', async e => { if (e.target.files[0]) { supplier.stamp = await loadSmallImage(e.target.files[0], 500); changed(); } });
$('#logo-del').addEventListener('click', () => { supplier.logo = ''; $('#logo-file').value = ''; changed(); });
$('#stamp-del').addEventListener('click', () => { supplier.stamp = ''; $('#stamp-file').value = ''; changed(); });

// ---------- ARES (veřejný registr firem) ----------
function aresAddress(s) {
  if (!s) return '';
  const street = s.nazevUlice || s.nazevCastiObce || s.nazevObce || '';
  let no = s.cisloDomovni ? String(s.cisloDomovni) : '';
  if (s.cisloOrientacni) no += '/' + s.cisloOrientacni + (s.cisloOrientacniPismeno || '');
  const psc = s.psc ? String(s.psc).replace(/^(\d{3})(\d{2})$/, '$1 $2') : '';
  const city = s.nazevObce || '';
  if (!street || !psc) return s.textovaAdresa || '';
  return `${street} ${no}`.trim() + `\n${psc} ${city}`.trimEnd();
}

async function aresLookup(who) {
  const target = who === 'supplier' ? supplier : inv.customer;
  const ico = String(target.ico || '').replace(/\D/g, '').padStart(8, '0');
  const msg = $('#ares-status');
  if (!/^\d{8}$/.test(ico) || ico === '00000000') { msg.textContent = '⚠️ Zadejte platné IČO (8 číslic).'; return; }
  msg.textContent = 'Hledám v registru ARES…';
  try {
    const res = await fetch(`https://ares.gov.cz/ekonomicke-subjekty-v-be/rest/ekonomicke-subjekty/${ico}`, { headers: { Accept: 'application/json' } });
    if (res.status === 404) { msg.textContent = '⚠️ Subjekt s tímto IČO v ARES není.'; return; }
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const d = await res.json();
    target.ico = ico;
    target.name = d.obchodniJmeno || target.name;
    target.address = aresAddress(d.sidlo) || target.address;
    target.dic = d.dic || '';
    if (who === 'supplier') supplier.vatPayer = !!d.dic && (d.seznamRegistraci?.stavZdrojeDph === 'AKTIVNI' || supplier.vatPayer);
    fillForm(); changed();
    msg.textContent = `✓ Doplněno z ARES: ${d.obchodniJmeno}`;
  } catch (e) {
    console.error(e);
    msg.textContent = '⚠️ Registr ARES teď neodpovídá. Vyplňte údaje ručně.';
  }
}

// ---------- výpočty ----------
function totals() {
  const vat = supplier.vatPayer;
  const lines = inv.items.map(it => {
    const net = r2((+it.qty || 0) * (+it.price || 0));
    const rate = vat ? (+it.vat || 0) : 0;
    return { ...it, net, rate };
  });
  const byRate = {};
  for (const l of lines) {
    byRate[l.rate] ??= { base: 0, vat: 0 };
    byRate[l.rate].base = r2(byRate[l.rate].base + l.net);
  }
  let sumBase = 0, sumVat = 0;
  for (const [rate, g] of Object.entries(byRate)) {
    g.vat = r2(g.base * rate / 100);
    sumBase += g.base; sumVat += g.vat;
  }
  return { lines, byRate, base: r2(sumBase), vat: r2(sumVat), total: r2(sumBase + sumVat) };
}

// ---------- náhled ----------
let qrDataUrl = '';
function buildQr(t) {
  qrDataUrl = '';
  $('#acc-err').textContent = '';
  if (!supplier.account || t.total <= 0 || inv.payment !== 'Převodem') return;
  const r = toIban(supplier.account);
  if (r.error) { $('#acc-err').textContent = '⚠️ ' + r.error + ' QR platba se nevytvoří.'; return; }
  const c = document.createElement('canvas');
  drawQr(c, spayd({ iban: r.iban, amount: t.total, vs: inv.vs, due: inv.due, message: `Faktura ${inv.number}`, name: supplier.name }), { px: 300, margin: 2, ecl: 'M' });
  qrDataUrl = c.toDataURL('image/png');
}

const party = (title, p, extra = '') => `
  <div class="party">
    <h3>${title}</h3>
    <div class="pname">${esc(p.name) || '<span style="color:#9aa1b3">—</span>'}</div>
    ${p.address ? `<div class="pline">${esc(p.address)}</div>` : ''}
    ${p.ico ? `<div>IČO: ${esc(p.ico)}</div>` : ''}
    ${p.dic ? `<div>DIČ: ${esc(p.dic)}</div>` : ''}
    ${extra}
  </div>`;

function render() {
  const t = totals();
  const vat = supplier.vatPayer;
  buildQr(t);
  const rows = t.lines.filter(l => l.desc || l.net).map(l => `
    <tr><td>${esc(l.desc)}</td><td class="num">${num(l.qty)} ${esc(l.unit)}</td><td class="num">${money(l.price)}</td>
    ${vat ? `<td class="num">${l.rate} %</td>` : ''}<td class="num">${money(l.net)}</td></tr>`).join('')
    || `<tr><td colspan="${vat ? 5 : 4}" style="color:#9aa1b3">Přidejte položky faktury</td></tr>`;

  const vatRows = vat ? Object.entries(t.byRate).sort((a, b) => b[0] - a[0]).map(([rate, g]) =>
    `<tr><td>Základ ${rate} %</td><td class="num">${money(g.base)}</td></tr>` + (+rate ? `<tr><td>DPH ${rate} %</td><td class="num">${money(g.vat)}</td></tr>` : '')).join('') : '';

  const contacts = [supplier.email, supplier.phone].filter(Boolean).map(esc).join(' · ');
  $('#paper').innerHTML = `
  <div class="inv" style="--accent:${esc(inv.color)}">
    <div class="inv-head">
      <div>
        <h1>Faktura</h1>
        <div class="inv-no">${vat ? 'Daňový doklad ' : ''}č. ${esc(inv.number)}</div>
      </div>
      ${supplier.logo ? `<img class="logo-img" src="${supplier.logo}" alt="">` : ''}
    </div>
    <div class="parties">
      ${party('Dodavatel', supplier, `<div>${vat ? '' : 'Není plátce DPH'}</div>${contacts ? `<div>${contacts}</div>` : ''}`)}
      ${party('Odběratel', inv.customer)}
    </div>
    <div class="meta-grid">
      <div class="box"><dl class="kv">
        ${supplier.account && inv.payment === 'Převodem' ? `<dt>Bankovní účet</dt><dd>${esc(supplier.account)}</dd>` : ''}
        ${inv.vs ? `<dt>Variabilní symbol</dt><dd>${esc(inv.vs)}</dd>` : ''}
        <dt>Forma úhrady</dt><dd>${esc(inv.payment)}</dd>
      </dl></div>
      <div class="box"><dl class="kv">
        <dt>Datum vystavení</dt><dd>${czDate(inv.issued)}</dd>
        ${vat ? `<dt>Datum zdan. plnění</dt><dd>${czDate(inv.taxDate)}</dd>` : ''}
        <dt>Datum splatnosti</dt><dd>${czDate(inv.due)}</dd>
      </dl></div>
    </div>
    <table>
      <thead><tr><th>Popis</th><th class="num">Množství</th><th class="num">${vat ? 'Cena bez DPH' : 'Cena / j.'}</th>${vat ? '<th class="num">DPH</th>' : ''}<th class="num">${vat ? 'Základ' : 'Celkem'}</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="totals">
      <div class="qr">${qrDataUrl ? `<img src="${qrDataUrl}" alt="QR platba">QR Platba` : ''}</div>
      <table class="sum-table"><tbody>
        ${vatRows}
        <tr class="grand"><td>Celkem k úhradě</td><td class="num">${money(t.total)}</td></tr>
      </tbody></table>
    </div>
    ${inv.note ? `<div class="note">${esc(inv.note)}</div>` : ''}
    <div class="sign"><div>${supplier.stamp ? `<img class="stamp" src="${supplier.stamp}" alt="">` : ''}Razítko a podpis dodavatele</div></div>
    ${supplier.registry ? `<div class="footer-line">${esc(supplier.registry)}</div>` : ''}
  </div>`;
  fitPaper();
}

function fitPaper() {
  const avail = $('#paper-wrap').clientWidth - 36;
  $('#paper-scale').style.zoom = Math.min(1, avail / (210 * 96 / 25.4));
}
window.addEventListener('resize', fitPaper);

// ---------- ukládání a historie ----------
let saveTimer;
function changed() {
  render();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const ok = store.set('inv-supplier', supplier) && store.set('inv-draft', inv);
    store.set('inv-color', inv.color);
    $('#inv-msg').textContent = ok ? '' : '⚠️ Nepodařilo se uložit, úložiště prohlížeče je plné (zkuste menší logo).';
  }, 400);
}

function renderHistory() {
  $('#hist-count').textContent = history.length;
  $('#history').innerHTML = history.length ? history.map((h, i) => `
    <li><span><b>${esc(h.number)}</b> · ${esc(h.customer?.name || '—')} · ${money(h.total)} · ${czDate(h.issued)}</span>
      <button class="btn btn-secondary btn-sm" data-load="${i}">Otevřít</button>
      <button class="btn btn-secondary btn-sm" data-copy="${i}" title="Nová faktura se stejným odběratelem a položkami">Kopie</button>
      <button class="btn btn-danger btn-sm" data-hdel="${i}" title="Smazat">✕</button></li>`).join('')
    : '<li><span class="muted">Zatím žádné uložené faktury.</span></li>';
  // seznam odběratelů pro našeptávání
  const seen = new Map();
  history.forEach(h => h.customer?.name && seen.set(h.customer.name, h.customer));
  $('#customers').innerHTML = [...seen.keys()].map(n => `<option value="${esc(n)}">`).join('');
  knownCustomers = seen;
}
let knownCustomers = new Map();

// výběr známého odběratele doplní jeho údaje
$('[data-bind="customer.name"]').addEventListener('change', e => {
  const c = knownCustomers.get(e.target.value);
  if (c) { inv.customer = { ...c }; fillForm(); changed(); }
});

function saveToHistory() {
  const t = totals();
  const entry = { ...structuredClone(inv), total: t.total, savedAt: Date.now() };
  const i = history.findIndex(h => h.number === inv.number);
  if (i >= 0) history[i] = entry; else history.unshift(entry);
  history.sort((a, b) => String(b.number).localeCompare(String(a.number), 'cs', { numeric: true }));
  const ok = store.set('inv-history', history);
  renderHistory();
  return ok;
}

$('#history').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.load) { const { total, savedAt, ...rest } = history[+b.dataset.load]; inv = structuredClone(rest); fillForm(); changed(); }
  if (b.dataset.copy) {
    const src = history[+b.dataset.copy];
    inv = newInvoice();
    inv.customer = structuredClone(src.customer);
    inv.items = structuredClone(src.items);
    inv.note = src.note;
    fillForm(); changed();
  }
  if (b.dataset.hdel && confirm(`Smazat fakturu ${history[+b.dataset.hdel].number} z historie? Tento krok nejde vrátit.`)) {
    history.splice(+b.dataset.hdel, 1);
    store.set('inv-history', history);
    renderHistory();
  }
});

$('#inv-save').addEventListener('click', () => {
  $('#inv-msg').textContent = saveToHistory() ? `✓ Faktura ${inv.number} je uložená v historii.` : '⚠️ Uložení se nepodařilo.';
});
$('#inv-new').addEventListener('click', () => {
  inv = newInvoice(); fillForm(); changed();
  $('#inv-msg').textContent = 'Nová faktura připravena.';
});
$('#inv-pdf').addEventListener('click', () => {
  if (!supplier.name || !inv.customer.name) {
    if (!confirm('Chybí jméno dodavatele nebo odběratele. Pokračovat?')) return;
  }
  saveToHistory();
  printElement($('#paper'), `Faktura ${inv.number}`);
});
$('#hist-export').addEventListener('click', () => {
  downloadBlob(new Blob([JSON.stringify({ supplier, history }, null, 2)], { type: 'application/json' }), 'faktury-zaloha.json');
});
$('#hist-import').addEventListener('change', async e => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    if (!Array.isArray(d.history)) throw new Error();
    const known = new Set(history.map(h => h.number));
    history = [...history, ...d.history.filter(h => !known.has(h.number))];
    if (d.supplier && !supplier.name) supplier = Object.assign({}, DEFAULT_SUPPLIER, d.supplier);
    store.set('inv-history', history);
    store.set('inv-supplier', supplier);
    fillForm(); changed();
    $('#inv-msg').textContent = `✓ Obnoveno, v historii je ${history.length} faktur.`;
  } catch { alert('Soubor se nepodařilo načíst. Je to záloha faktur z tohoto webu?'); }
  e.target.value = '';
});

fillForm();
render();
