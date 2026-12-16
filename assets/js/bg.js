// ===== Odstranění pozadí (AI model běží v prohlížeči) =====
// Knihovna @imgly/background-removal je pod licencí AGPL-3.0 – proto musí
// být zdrojový kód tohoto webu veřejný (na GitHubu to splníte veřejným repozitářem).
import { $, downloadBlob, baseName, setStatus, setProgress, makeDropzone, canvasToBlob } from './common.js';

const LIB = 'https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.7.0/+esm';
let libP;
const getLib = () => (libP ??= import(LIB));

const isMobile = matchMedia('(max-width: 700px), (pointer: coarse)').matches;
$('#model').value = isMobile ? 'isnet_quint8' : 'isnet_fp16';

let cutout = null;   // ImageBitmap výsledku s průhledností
let fileName = 'foto';
let bgColor = '';
let origUrl = null;

makeDropzone($('#drop'), ([file]) => run(file));

async function run(file) {
  const status = $('#status'), prog = $('#progress');
  fileName = baseName(file.name);
  $('#result').classList.add('hide');
  $('#drop').classList.add('hide');
  try {
    setStatus(status, 'Načítám AI knihovnu…');
    setProgress(prog, 0);
    const { removeBackground } = await getLib();
    const started = Date.now();
    const blob = await removeBackground(file, {
      model: $('#model').value,
      output: { format: 'image/png', quality: 1 },
      progress: (key, current, total) => {
        if (key.startsWith('fetch')) {
          setStatus(status, `Stahuji AI model… ${Math.round(current / 1024 / 1024)} / ${Math.round(total / 1024 / 1024)} MB`);
          setProgress(prog, total ? current / total : 0);
        } else if (key.startsWith('compute')) {
          setStatus(status, 'Odstraňuji pozadí… (může to chvíli trvat)');
          setProgress(prog, total ? current / total : 0.5);
        }
      },
    });
    cutout = await createImageBitmap(blob);
    if (origUrl) URL.revokeObjectURL(origUrl);
    origUrl = URL.createObjectURL(file);
    $('#orig').src = origUrl;
    draw();
    $('#result').classList.remove('hide');
    $('#first-note').classList.add('hide');
    setProgress(prog, null);
    setStatus(status, `Hotovo za ${((Date.now() - started) / 1000).toFixed(1).replace('.', ',')} s.`, 'ok');
  } catch (e) {
    console.error(e);
    setProgress(prog, null);
    $('#drop').classList.remove('hide');
    setStatus(status, 'Nepodařilo se: ' + (e.message || e) + '. Zkuste jiný prohlížeč (nejlépe aktuální Chrome, Edge nebo Firefox).', 'err');
  }
}

function draw(canvas = $('#out'), color = bgColor) {
  canvas.width = cutout.width;
  canvas.height = cutout.height;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (color) { ctx.fillStyle = color; ctx.fillRect(0, 0, canvas.width, canvas.height); }
  ctx.drawImage(cutout, 0, 0);
  return canvas;
}

function selectSwatch(el, color) {
  bgColor = color;
  document.querySelectorAll('#swatches .swatch').forEach(s => s.classList.toggle('active', s === el));
  draw();
}
$('#swatches').addEventListener('click', e => {
  const s = e.target.closest('.swatch');
  if (s) selectSwatch(s, s.dataset.c);
});
$('#custom-color').addEventListener('input', e => selectSwatch(null, e.target.value));

$('#dl-png').addEventListener('click', async () => {
  downloadBlob(await canvasToBlob(draw(document.createElement('canvas')), 'image/png'), `${fileName}-bez-pozadi.png`);
});
$('#dl-jpg').addEventListener('click', async () => {
  const c = draw(document.createElement('canvas'), bgColor || '#ffffff');
  downloadBlob(await canvasToBlob(c, 'image/jpeg', 0.92), `${fileName}-bez-pozadi.jpg`);
});
$('#again').addEventListener('click', () => {
  $('#result').classList.add('hide');
  $('#drop').classList.remove('hide');
  setStatus($('#status'), '');
  $('#drop input').click();
});
