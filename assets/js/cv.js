// ===== Životopis =====
import { $, $$, esc, store, printElement, downloadBlob, readAsDataURL } from './common.js';

const LISTS = {
  experience: {
    label: 'Zaměstnání',
    fields: [
      { key: 'role', label: 'Pozice', half: true },
      { key: 'company', label: 'Firma', half: true },
      { key: 'from', label: 'Od', half: true, ph: '03/2021' },
      { key: 'to', label: 'Do', half: true, ph: 'dosud' },
      { key: 'desc', label: 'Náplň práce a výsledky', area: true, ph: 'Každý bod na nový řádek' },
    ],
  },
  education: {
    label: 'Škola',
    fields: [
      { key: 'school', label: 'Škola', half: true },
      { key: 'field', label: 'Obor / titul', half: true },
      { key: 'from', label: 'Od', half: true, ph: '2015' },
      { key: 'to', label: 'Do', half: true, ph: '2019' },
      { key: 'desc', label: 'Poznámka', area: true },
    ],
  },
  languages: {
    label: 'Jazyk',
    fields: [
      { key: 'name', label: 'Jazyk', half: true, ph: 'Angličtina' },
      { key: 'level', label: 'Úroveň', half: true, ph: 'B2 – pokročilý' },
    ],
  },
};

const EMPTY = () => ({
  template: 'modern', color: '#2f4fb5',
  personal: { name: '', title: '', email: '', phone: '', city: '', web: '', photo: '' },
  summary: '', experience: [{}], education: [{}], languages: [{}],
  skills: '', courses: '', interests: '', driving: false,
});

const SAMPLE = {
  template: 'modern', color: '#2f4fb5',
  personal: { name: 'Jana Nováková', title: 'Marketingová specialistka', email: 'jana.novakova@example.cz', phone: '+420 777 123 456', city: 'Brno', web: 'linkedin.com/in/jananovakova', photo: '' },
  summary: 'Marketingová specialistka s 6 lety praxe v online marketingu a správě sociálních sítí. Mám ráda čísla, testování a kampaně, které přinášejí měřitelné výsledky. Hledám pozici, kde budu moct vést menší tým.',
  experience: [
    { role: 'Online marketing specialistka', company: 'E-shop Zahrada s.r.o.', from: '03/2021', to: 'dosud', desc: '- Vedení kampaní na Google Ads a Meta s rozpočtem 400 000 Kč měsíčně\n- Zvýšení tržeb z PPC o 38 % za rok při stejném rozpočtu\n- Zavedení e-mailového marketingu od nuly (25 000 odběratelů)' },
    { role: 'Junior marketér', company: 'Agentura Kreativ', from: '09/2018', to: '02/2021', desc: '- Správa sociálních sítí pro 8 klientů\n- Tvorba obsahu a reportů výkonu kampaní' },
  ],
  education: [
    { school: 'Masarykova univerzita, Brno', field: 'Marketingová komunikace (Ing.)', from: '2013', to: '2018', desc: '' },
  ],
  languages: [{ name: 'Angličtina', level: 'C1 – výborně' }, { name: 'Němčina', level: 'A2 – základy' }],
  skills: 'Google Ads, Meta Ads, Google Analytics 4, Mailchimp, Canva, Excel, Copywriting',
  courses: 'Google Ads Search certifikace (2024)\nKurz vedení týmu, Czechitas (2023)',
  interests: 'Běh, fotografie, cestování po Skandinávii',
  driving: true,
};

let state = Object.assign(EMPTY(), store.get('cv', {}));

// ---------- pomocné ----------
const getPath = (obj, path) => path.split('.').reduce((o, k) => o?.[k], obj);
function setPath(obj, path, value) {
  const keys = path.split('.');
  const last = keys.pop();
  keys.reduce((o, k) => (o[k] ??= {}), obj)[last] = value;
}
const splitList = s => String(s || '').split(/[\n,]+/).map(x => x.trim()).filter(Boolean);
const filled = obj => Object.values(obj || {}).some(v => String(v || '').trim());

// Popis: řádky začínající "-" nebo "•" se zobrazí jako odrážky
function formatDesc(text) {
  const lines = String(text || '').split('\n').map(l => l.trim()).filter(Boolean);
  if (!lines.length) return '';
  let html = '', inList = false;
  for (const l of lines) {
    const m = l.match(/^[-•*–]\s*(.*)$/);
    if (m) { if (!inList) { html += '<ul>'; inList = true; } html += `<li>${esc(m[1])}</li>`; }
    else { if (inList) { html += '</ul>'; inList = false; } html += `<p>${esc(l)}</p>`; }
  }
  if (inList) html += '</ul>';
  return `<div class="desc">${html}</div>`;
}

const dates = (a, b) => [a, b].filter(Boolean).map(esc).join(' – ');

// ---------- formulář ----------
function renderLists() {
  for (const [name, def] of Object.entries(LISTS)) {
    const host = $(`[data-list="${name}"]`);
    host.innerHTML = state[name].map((item, i) => `
      <div class="repeat-item">
        <div class="repeat-head"><span>${def.label} ${i + 1}</span>
          <span>
            <button class="btn btn-secondary btn-sm" data-move="${name}" data-i="${i}" data-d="-1" ${i === 0 ? 'disabled' : ''} title="Nahoru">↑</button>
            <button class="btn btn-secondary btn-sm" data-move="${name}" data-i="${i}" data-d="1" ${i === state[name].length - 1 ? 'disabled' : ''} title="Dolů">↓</button>
            <button class="btn btn-danger btn-sm" data-del="${name}" data-i="${i}" title="Odebrat">✕</button>
          </span></div>
        <div class="row">
          ${def.fields.filter(f => f.half).map(f => `<div class="field"><label>${f.label}</label>
            <input type="text" data-item="${name}.${i}.${f.key}" value="${esc(item[f.key])}" placeholder="${esc(f.ph || '')}"></div>`).join('')}
        </div>
        ${def.fields.filter(f => f.area).map(f => `<div class="field"><label>${f.label}</label>
          <textarea rows="3" data-item="${name}.${i}.${f.key}" placeholder="${esc(f.ph || '')}">${esc(item[f.key])}</textarea></div>`).join('')}
      </div>`).join('');
  }
}

function fillForm() {
  $$('[data-bind]').forEach(el => {
    const v = getPath(state, el.dataset.bind);
    if (el.type === 'checkbox') el.checked = !!v; else el.value = v ?? '';
  });
  renderLists();
}

const form = $('#cv-form');
form.addEventListener('input', e => {
  const el = e.target;
  if (el.dataset.bind) setPath(state, el.dataset.bind, el.type === 'checkbox' ? el.checked : el.value);
  else if (el.dataset.item) {
    const [list, i, key] = el.dataset.item.split('.');
    state[list][+i][key] = el.value;
  } else return;
  changed();
});

form.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.add) { state[b.dataset.add].push({}); renderLists(); changed(); }
  if (b.dataset.del) { state[b.dataset.del].splice(+b.dataset.i, 1); renderLists(); changed(); }
  if (b.dataset.move) {
    const arr = state[b.dataset.move], i = +b.dataset.i, j = i + +b.dataset.d;
    [arr[i], arr[j]] = [arr[j], arr[i]];
    renderLists(); changed();
  }
});

// fotka: zmenšíme na 400 px, aby se vešla do úložiště prohlížeče
$('#cv-photo').addEventListener('change', async e => {
  const f = e.target.files[0];
  if (!f) return;
  const img = new Image();
  img.src = await readAsDataURL(f);
  await img.decode();
  const s = Math.min(1, 400 / Math.min(img.width, img.height));
  const side = Math.min(img.width, img.height);
  const c = document.createElement('canvas');
  c.width = c.height = Math.round(side * s);
  // čtvercový výřez ze středu
  c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, c.width, c.height);
  state.personal.photo = c.toDataURL('image/jpeg', 0.85);
  changed();
});
$('#cv-photo-del').addEventListener('click', () => { state.personal.photo = ''; $('#cv-photo').value = ''; changed(); });

// ---------- náhled ----------
function sections() {
  const p = state.personal;
  const exp = state.experience.filter(filled);
  const edu = state.education.filter(filled);
  const langs = state.languages.filter(filled);
  const skills = splitList(state.skills);
  const courses = String(state.courses || '').split('\n').map(s => s.trim()).filter(Boolean);
  const contacts = [
    p.email && `✉&nbsp;${esc(p.email)}`, p.phone && `☎&nbsp;${esc(p.phone)}`, p.city && `⌂&nbsp;${esc(p.city)}`, p.web && `🔗&nbsp;${esc(p.web)}`,
  ].filter(Boolean);
  const photo = p.photo ? `<img class="photo" src="${p.photo}" alt="">` : '';
  const name = esc(p.name) || '<span class="empty-hint">Vaše jméno</span>';

  const expHtml = exp.map(x => `<div class="item"><div class="item-head"><div><span class="item-title">${esc(x.role)}</span>${x.company ? ` <span class="item-sub">· ${esc(x.company)}</span>` : ''}</div><div class="dates">${dates(x.from, x.to)}</div></div>${formatDesc(x.desc)}</div>`).join('');
  const eduHtml = edu.map(x => `<div class="item"><div class="item-head"><div><span class="item-title">${esc(x.school)}</span></div><div class="dates">${dates(x.from, x.to)}</div></div>${x.field ? `<div class="item-sub">${esc(x.field)}</div>` : ''}${formatDesc(x.desc)}</div>`).join('');
  const langHtml = langs.map(l => `<div class="lang"><span>${esc(l.name)}</span><span class="muted-line">${esc(l.level)}</span></div>`).join('');
  const skillHtml = skills.length ? `<div class="tags">${skills.map(s => `<span class="tag">${esc(s)}</span>`).join('')}</div>` : '';
  const courseHtml = courses.map(c => `<div class="item" style="margin-bottom:4px">${esc(c)}</div>`).join('');
  const other = [state.driving && 'Řidičský průkaz sk. B'].filter(Boolean);
  return { p, exp, edu, langs, skills, courses, contacts, photo, name, expHtml, eduHtml, langHtml, skillHtml, courseHtml, other };
}

const sec = (title, body) => body ? `<h2>${title}</h2>${body}` : '';

function tplModern(s) {
  return `<div class="cv cv-modern">
    <aside class="side">
      ${s.photo}
      ${sec('Kontakt', s.contacts.length ? `<ul class="contact">${s.contacts.map(c => `<li>${c}</li>`).join('')}</ul>` : '')}
      ${sec('Dovednosti', s.skillHtml)}
      ${sec('Jazyky', s.langHtml)}
      ${sec('Kurzy a certifikáty', s.courseHtml)}
      ${sec('Zájmy', state.interests ? `<div>${esc(state.interests)}</div>` : '')}
      ${sec('Ostatní', s.other.map(esc).join('<br>'))}
    </aside>
    <section class="main">
      <h1>${s.name}</h1>
      ${s.p.title ? `<div class="cv-title">${esc(s.p.title)}</div>` : ''}
      ${sec('O mně', state.summary ? `<div>${esc(state.summary)}</div>` : '')}
      ${sec('Pracovní zkušenosti', s.expHtml)}
      ${sec('Vzdělání', s.eduHtml)}
    </section>
  </div>`;
}

function tplClassic(s) {
  return `<div class="cv cv-classic">
    <header>
      ${s.photo}
      <h1>${s.name}</h1>
      ${s.p.title ? `<div class="cv-title">${esc(s.p.title)}</div>` : ''}
      ${s.contacts.length ? `<div class="contact-line">${s.contacts.join(' &nbsp;·&nbsp; ')}</div>` : ''}
    </header>
    ${sec('Profil', state.summary ? `<div>${esc(state.summary)}</div>` : '')}
    ${sec('Pracovní zkušenosti', s.expHtml)}
    ${sec('Vzdělání', s.eduHtml)}
    <div class="two">
      <div>${sec('Dovednosti', s.skillHtml)}${sec('Kurzy a certifikáty', s.courseHtml)}</div>
      <div>${sec('Jazyky', s.langHtml)}${sec('Zájmy', state.interests ? `<div>${esc(state.interests)}</div>` : '')}${sec('Ostatní', s.other.map(esc).join('<br>'))}</div>
    </div>
  </div>`;
}

function tplMinimal(s) {
  const parts = String(s.p.name || '').trim().split(/\s+/);
  const nameHtml = s.p.name ? `${esc(parts.slice(0, -1).join(' '))} <b>${esc(parts.slice(-1)[0])}</b>` : s.name;
  const grid = (items, fn) => items.map(fn).join('');
  return `<div class="cv cv-minimal">
    <header>
      <div>
        <h1>${nameHtml}</h1>
        ${s.p.title ? `<div class="cv-title">${esc(s.p.title)}</div>` : ''}
        ${s.contacts.length ? `<div class="contact-line">${s.contacts.join(' &nbsp; ')}</div>` : ''}
      </div>
      ${s.photo}
    </header>
    <hr>
    ${sec('O mně', state.summary ? `<div>${esc(state.summary)}</div>` : '')}
    ${sec('Zkušenosti', grid(s.exp, x => `<div class="grid-item"><div class="dates">${dates(x.from, x.to)}</div><div><span class="item-title">${esc(x.role)}</span>${x.company ? ` <span class="item-sub">· ${esc(x.company)}</span>` : ''}${formatDesc(x.desc)}</div></div>`))}
    ${sec('Vzdělání', grid(s.edu, x => `<div class="grid-item"><div class="dates">${dates(x.from, x.to)}</div><div><span class="item-title">${esc(x.school)}</span>${x.field ? `<div class="item-sub">${esc(x.field)}</div>` : ''}${formatDesc(x.desc)}</div></div>`))}
    ${s.skills.length ? `<div class="grid-item" style="margin-top:20px"><h2 style="margin:0">Dovednosti</h2><div>${s.skillHtml}</div></div>` : ''}
    ${s.langs.length ? `<div class="grid-item"><h2 style="margin:0">Jazyky</h2><div>${s.langHtml}</div></div>` : ''}
    ${s.courses.length ? `<div class="grid-item"><h2 style="margin:0">Kurzy</h2><div>${s.courseHtml}</div></div>` : ''}
    ${state.interests ? `<div class="grid-item"><h2 style="margin:0">Zájmy</h2><div>${esc(state.interests)}</div></div>` : ''}
    ${s.other.length ? `<div class="grid-item"><h2 style="margin:0">Ostatní</h2><div>${s.other.map(esc).join('<br>')}</div></div>` : ''}
  </div>`;
}

const paper = $('#paper');
function renderPreview() {
  const s = sections();
  const tpl = { modern: tplModern, classic: tplClassic, minimal: tplMinimal }[state.template] || tplModern;
  paper.innerHTML = tpl(s);
  paper.firstElementChild.style.setProperty('--accent', state.color);
  fitPaper();
}

// Zmenší náhled A4 tak, aby se vešel do sloupce
function fitPaper() {
  const wrap = $('#paper-wrap'), scaler = $('#paper-scale');
  const avail = wrap.clientWidth - 36;
  const full = 210 * 96 / 25.4; // 210 mm v px
  scaler.style.zoom = Math.min(1, avail / full);
}
window.addEventListener('resize', fitPaper);

// ---------- ukládání ----------
let saveTimer;
function changed() {
  renderPreview();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const ok = store.set('cv', state);
    $('#cv-saved').textContent = ok ? '✓ Uloženo v tomto prohlížeči' : '⚠️ Nepodařilo se uložit (možná je fotka příliš velká)';
  }, 400);
}

$('#cv-pdf').addEventListener('click', () => {
  const name = (state.personal.name || 'zivotopis').trim();
  printElement(paper, `Životopis – ${name}`);
});
$('#cv-sample').addEventListener('click', () => {
  if (filled(state.personal) && !confirm('Přepsat vaše údaje ukázkou?')) return;
  state = structuredClone(SAMPLE); fillForm(); changed();
});
$('#cv-reset').addEventListener('click', () => {
  if (!confirm('Opravdu smazat celý životopis? Tento krok nejde vrátit.')) return;
  state = EMPTY(); fillForm(); changed();
});
$('#cv-export').addEventListener('click', () => {
  downloadBlob(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }), 'zivotopis-zaloha.json');
});
$('#cv-import').addEventListener('change', async e => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    state = Object.assign(EMPTY(), JSON.parse(await f.text()));
    fillForm(); changed();
  } catch { alert('Soubor se nepodařilo načíst. Je to záloha z tohoto webu?'); }
  e.target.value = '';
});

fillForm();
renderPreview();
