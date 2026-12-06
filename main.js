const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi'];
const TYPES = ['Apprendre', 'Réviser', 'Exercice'];
const KEY = 'devoirs-v1';

const blank = (known) => ({
  known,
  cats: [], // [{ name, words: string }] — words typed freely, one per line or comma-separated
  days: Object.fromEntries(DAYS.map((d) => [d, []])), // { Lundi: [{ type, text }] }
});

let state;
try { state = JSON.parse(localStorage.getItem(KEY)); } catch { state = null; }
state ??= blank(['Noms', 'Verbes', 'Adjectifs', 'Adverbes', 'Mots invariables']);
// Earlier versions stored words as an array.
for (const c of state.cats) if (Array.isArray(c.words)) c.words = c.words.join('\n');

const $ = (s) => document.querySelector(s);
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// Every change goes through here: save immediately, then redraw the page.
function save() {
  localStorage.setItem(KEY, JSON.stringify(state));
  $('#saved').textContent = 'Enregistré ✓';
  renderPage();
}

/* ---------- Formulaire ---------- */
function renderForm() {
  const used = state.cats.map((c) => c.name);
  $('#cat-select').innerHTML = state.known.filter((k) => !used.includes(k))
    .map((k) => `<option>${esc(k)}</option>`).join('');

  $('#cats').innerHTML = state.cats.map((c, ci) => `
    <div class="cat">
      <div class="cat-head">${esc(c.name)} <button class="x" data-act="del-cat" data-ci="${ci}" title="Retirer">✕</button></div>
      <textarea data-act="words" data-ci="${ci}" rows="4" placeholder="Un mot par ligne (ou séparés par des virgules)">${esc(c.words)}</textarea>
    </div>`).join('');

  $('#days').innerHTML = DAYS.map((d) => `
    <div class="day">
      <div class="day-name">${d}</div>
      ${state.days[d].map((h, hi) => `
        <div class="row hw">
          <select data-act="hw-type" data-d="${d}" data-hi="${hi}">
            ${TYPES.map((t) => `<option ${t === h.type ? 'selected' : ''}>${t}</option>`).join('')}
          </select>
          <input data-act="hw-text" data-d="${d}" data-hi="${hi}" value="${esc(h.text)}" placeholder="Description" />
          <button class="x" data-act="del-hw" data-d="${d}" data-hi="${hi}">✕</button>
        </div>`).join('')}
      <button data-act="add-hw" data-d="${d}">+ devoir</button>
    </div>`).join('');
}

function addCat(name) {
  name = name.trim();
  if (!name) return;
  if (!state.known.includes(name)) state.known.push(name);
  if (!state.cats.some((c) => c.name === name)) state.cats.push({ name, words: '' });
  save(); renderForm();
  $(`[data-act="words"][data-ci="${state.cats.findIndex((c) => c.name === name)}"]`)?.focus();
}

$('#cat-add').onclick = () => addCat($('#cat-select').value);
$('#cat-create').onclick = () => { addCat($('#cat-new').value); $('#cat-new').value = ''; };
$('#cat-new').onkeydown = (e) => { if (e.key === 'Enter') $('#cat-create').click(); };
$('#print').onclick = () => window.print();
$('#reset').onclick = () => {
  if (!confirm('Effacer tous les mots et devoirs pour commencer une nouvelle semaine ?')) return;
  state = blank(state.known);
  save(); renderForm();
};

$('#form').addEventListener('click', (e) => {
  const { act, ci, d, hi } = e.target.dataset;
  if (act === 'del-cat') state.cats.splice(ci, 1);
  else if (act === 'add-hw') state.days[d].push({ type: TYPES[0], text: '' });
  else if (act === 'del-hw') state.days[d].splice(hi, 1);
  else return;
  save(); renderForm();
  if (act === 'add-hw') $(`[data-act="hw-text"][data-d="${d}"][data-hi="${state.days[d].length - 1}"]`).focus();
});

// Text/select edits update state in place, no form re-render so focus is kept.
$('#form').addEventListener('input', (e) => {
  const { act, ci, d, hi } = e.target.dataset;
  if (act === 'words') state.cats[ci].words = e.target.value;
  else if (act === 'hw-text') state.days[d][hi].text = e.target.value;
  else if (act === 'hw-type') state.days[d][hi].type = e.target.value;
  else return;
  save();
});

/* ---------- Page A4 ---------- */
function renderPage() {
  $('#col-words').innerHTML = `<h1>Mots de la semaine</h1>` + state.cats.map((c) =>
    `<h3>${esc(c.name)}</h3><ul>${c.words.split(/[\n,;]/).map((w) => w.trim()).filter(Boolean).map((w) => `<li>${esc(w)}</li>`).join('')}</ul>`).join('');

  $('#col-days').innerHTML = `<h1>Devoirs</h1>` + DAYS.map((d) => `
    <div class="p-day"><h3>${d}</h3><ul>${state.days[d].filter((h) => h.text.trim()).map((h) =>
      `<li><span class="tag tag-${h.type}">${h.type} :</span> ${esc(h.text)}</li>`).join('')}</ul></div>`).join('');

  fit();
}

// Largest font size (binary search) at which both columns still fit in the page.
function fit() {
  const page = $('#page');
  const cols = [...page.querySelectorAll('.col')];
  const fits = () => cols.every((c) => c.scrollHeight <= c.clientHeight && c.scrollWidth <= c.clientWidth);
  let lo = 8, hi = 24; // hi = max size, so a light week doesn't get giant text
  while (hi - lo > 0.5) {
    const mid = (lo + hi) / 2;
    page.style.fontSize = mid + 'px';
    if (fits()) lo = mid; else hi = mid;
  }
  page.style.fontSize = lo + 'px';
}

renderForm();
renderPage();
