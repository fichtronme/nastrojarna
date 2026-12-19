// ===== Background remover (the AI model runs in the browser) =====
// The @imgly/background-removal library is licensed under AGPL-3.0, so this
// site's source code must stay public (a public GitHub repository does that).
import { $, downloadBlob, baseName, setStatus, setProgress, makeDropzone, canvasToBlob } from './common.js?v=8';
import { editCutout } from './brush.js?v=2';

const LIB = 'https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.7.0/+esm';
let libP;
const getLib = () => (libP ??= import(LIB));

const isMobile = matchMedia('(max-width: 700px), (pointer: coarse)').matches;
$('#model').value = isMobile ? 'isnet_quint8' : 'isnet_fp16';

let cutout = null;   // result ImageBitmap with transparency
let aiCutout = null; // untouched AI result, the brush editor compares against it
let original = null; // the uploaded photo, needed to paint parts back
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
    setStatus(status, 'Loading the AI library…');
    setProgress(prog, 0);
    const { removeBackground } = await getLib();
    const started = Date.now();
    const blob = await removeBackground(file, {
      model: $('#model').value,
      output: { format: 'image/png', quality: 1 },
      progress: (key, current, total) => {
        if (key.startsWith('fetch')) {
          setStatus(status, `Downloading the AI model… ${Math.round(current / 1024 / 1024)} / ${Math.round(total / 1024 / 1024)} MB`);
          setProgress(prog, total ? current / total : 0);
        } else if (key.startsWith('compute')) {
          setStatus(status, 'Removing the background… (this can take a moment)');
          setProgress(prog, total ? current / total : 0.5);
        }
      },
    });
    cutout = aiCutout = await createImageBitmap(blob);
    original = await createImageBitmap(file);
    if (origUrl) URL.revokeObjectURL(origUrl);
    origUrl = URL.createObjectURL(file);
    $('#orig').src = origUrl;
    draw();
    $('#result').classList.remove('hide');
    $('#first-note').classList.add('hide');
    setProgress(prog, null);
    setStatus(status, `Done in ${((Date.now() - started) / 1000).toFixed(1)} s.`, 'ok');
  } catch (e) {
    console.error(e);
    setProgress(prog, null);
    $('#drop').classList.remove('hide');
    setStatus(status, 'It didn\'t work: ' + (e.message || e) + '. Try another browser (ideally a current Chrome, Edge or Firefox).', 'err');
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

async function fixEdges() {
  const edited = await editCutout(original, aiCutout, cutout);
  if (!edited) return;
  cutout = edited;
  draw();
}
$('#fix').addEventListener('click', fixEdges);
$('#out').addEventListener('click', fixEdges);

$('#dl-png').addEventListener('click', async () => {
  downloadBlob(await canvasToBlob(draw(document.createElement('canvas')), 'image/png'), `${fileName}-no-background.png`);
});
$('#dl-jpg').addEventListener('click', async () => {
  const c = draw(document.createElement('canvas'), bgColor || '#ffffff');
  downloadBlob(await canvasToBlob(c, 'image/jpeg', 0.92), `${fileName}-no-background.jpg`);
});
// Only opens the file picker: the current result stays until a new photo is chosen.
document.querySelectorAll('.add-another').forEach(b => b.addEventListener('click', () => $('#drop input').click()));
