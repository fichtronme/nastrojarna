// ===== Generátor QR kódů =====
import { $, downloadBlob, setupTabs, canvasToBlob } from './common.js';
import { drawQr, qrSvg, toIban, spayd } from './qrlib.js';

let tab = 'odkaz';
const v = id => $('#' + id).value.trim();
// Escapování speciálních znaků pro Wi-Fi a vCard
const wifiEsc = s => s.replace(/([\\;,:"])/g, '\\$1');
const vEsc = s => s.replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n');

function payload() {
  $('#p-err').textContent = '';
  switch (tab) {
    case 'odkaz': {
      const t = $('#q-text').value;
      return t === 'https://' ? '' : t;
    }
    case 'wifi': {
      if (!v('w-ssid')) return '';
      const enc = $('#w-enc').value;
      return `WIFI:T:${enc};S:${wifiEsc(v('w-ssid'))};` + (enc !== 'nopass' ? `P:${wifiEsc($('#w-pass').value)};` : '') + ($('#w-hidden').checked ? 'H:true;' : '') + ';';
    }
    case 'vizitka': {
      if (!v('v-first') && !v('v-last') && !v('v-org')) return '';
      const lines = ['BEGIN:VCARD', 'VERSION:3.0',
        `N:${vEsc(v('v-last'))};${vEsc(v('v-first'))};;;`,
        `FN:${vEsc([v('v-first'), v('v-last')].filter(Boolean).join(' ') || v('v-org'))}`];
      if (v('v-org')) lines.push('ORG:' + vEsc(v('v-org')));
      if (v('v-title')) lines.push('TITLE:' + vEsc(v('v-title')));
      if (v('v-tel')) lines.push('TEL;TYPE=CELL:' + v('v-tel'));
      if (v('v-email')) lines.push('EMAIL:' + v('v-email'));
      if (v('v-web')) lines.push('URL:' + v('v-web'));
      if (v('v-adr')) lines.push('ADR;TYPE=WORK:;;' + vEsc(v('v-adr')) + ';;;;');
      lines.push('END:VCARD');
      return lines.join('\n');
    }
    case 'email': {
      if (!v('e-to')) return '';
      const q = new URLSearchParams();
      if (v('e-sub')) q.set('subject', v('e-sub'));
      if (v('e-body')) q.set('body', $('#e-body').value);
      const qs = q.toString().replace(/\+/g, '%20');
      return `mailto:${v('e-to')}${qs ? '?' + qs : ''}`;
    }
    case 'sms': {
      if (!v('s-tel')) return '';
      return `SMSTO:${v('s-tel').replace(/\s/g, '')}:${$('#s-body').value}`;
    }
    case 'platba': {
      if (!v('p-acc')) return '';
      const r = toIban(v('p-acc'));
      if (r.error) { $('#p-err').textContent = '⚠️ ' + r.error; return ''; }
      return spayd({ iban: r.iban, amount: parseFloat(v('p-am')) || 0, vs: v('p-vs'), ss: v('p-ss'), message: v('p-msg') });
    }
  }
  return '';
}

function opts() {
  return { ecl: $('#o-ecl').value, fg: $('#o-fg').value, bg: $('#o-bg').value, rounded: $('#o-round').checked };
}

let current = '';
function update() {
  current = payload();
  const canvas = $('#qr-canvas');
  const info = $('#qr-info');
  const empty = !current;
  try {
    const r = drawQr(canvas, current || 'https://', { ...opts(), px: 600 });
    canvas.style.opacity = empty ? 0.15 : 1;
    info.textContent = empty ? 'Vyplňte údaje vlevo.' : `${r.modules} × ${r.modules} bodů · ${new TextEncoder().encode(current).length} bajtů`;
  } catch {
    canvas.style.opacity = 0.15;
    info.textContent = '⚠️ Textu je příliš mnoho, do QR kódu se nevejde. Zkraťte ho nebo snižte odolnost.';
    current = '';
  }
  $('#dl-png').disabled = $('#dl-svg').disabled = !current;
}

document.querySelector('main').addEventListener('input', update);
document.querySelector('main').addEventListener('change', update);

$('#dl-png').addEventListener('click', async () => {
  const c = document.createElement('canvas');
  drawQr(c, current, { ...opts(), px: parseInt($('#o-size').value, 10) });
  downloadBlob(await canvasToBlob(c, 'image/png'), 'qr-kod.png');
});
$('#dl-svg').addEventListener('click', () => {
  downloadBlob(new Blob([qrSvg(current, opts())], { type: 'image/svg+xml' }), 'qr-kod.svg');
});

setupTabs($('#qr-app'), name => { tab = name; update(); });
