const DAYS = ['Lundi', 'Mardi', 'Jeudi', 'Vendredi']; // no homework on Wednesday
const TYPES = ['Apprendre', 'Exercice', 'Réviser', 'Action'];
const ICONS = { Apprendre: '🧠', Réviser: '🔁', Exercice: '✏️', Action: '✅' };
const ASK = { Apprendre: 'Qu’est-ce qu’il faut apprendre ?', Exercice: 'Quel exercice ?', Réviser: 'Qu’est-ce qu’il faut réviser ?', Action: 'Qu’est-ce qu’il faut faire ?' };
const tab = {}; // selected type tab per day (screen only, not saved)
const KEY = 'devoirs-v1';
const CATS = ['Noms', 'Verbes', 'Adjectifs', 'Mots invariables'];

const blank = () => ({
  cats: CATS.map((name) => ({ name, words: '' })), // words typed freely, one per line or comma-separated
  days: Object.fromEntries(DAYS.map((d) => [d, []])), // { Lundi: [{ type, text }] }
});

let state;
try { state = JSON.parse(localStorage.getItem(KEY)); } catch { state = null; }
state ??= blank();
// Categories are fixed; keep words already typed for them (older versions stored an array).
const old = (name) => state.cats.find((c) => c.name === name)?.words ?? '';
state.cats = CATS.map((name) => ({ name, words: [].concat(old(name)).join('\n') }));
delete state.known;

const $ = (s) => document.querySelector(s);
// Grow a textarea to fit its text (rows="4" stays the minimum).
const grow = (t) => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 4 + 'px'; };
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// Every change goes through here: save immediately, then redraw the page.
function save() {
  localStorage.setItem(KEY, JSON.stringify(state));
  $('#saved').textContent = 'C’est enregistré ✓';
}

/* ---------- Formulaire ---------- */
function renderForm() {
  $('#cats').innerHTML = state.cats.map((c, ci) => `
    <div class="cat">
      <div class="cat-head"><label for="w${ci}">${esc(c.name)}</label></div>
      <textarea id="w${ci}" data-act="words" data-ci="${ci}" rows="4" placeholder="Écris un mot par ligne…">${esc(c.words)}</textarea>
    </div>`).join('');
  document.querySelectorAll('#cats textarea').forEach(grow);

  $('#days').innerHTML = DAYS.map((d) => `
    <div class="day">
      <h3 class="day-name">${d}</h3>
      <div class="tabs" role="tablist" aria-label="Type de devoir, ${d}">
        ${TYPES.map((t) => {
          const n = state.days[d].filter((h) => h.type === t).length;
          return `<button role="tab" class="tab" aria-selected="${t === (tab[d] ??= TYPES[0])}"
            data-act="tab" data-d="${d}" data-t="${t}">${ICONS[t]} ${t}${n ? ` <span class="count">${n}</span>` : ''}</button>`;
        }).join('')}
      </div>
      <div role="tabpanel">
        ${state.days[d].map((h, hi) => h.type !== tab[d] ? '' : `
          <div class="row hw">
            <input data-act="hw-text" data-d="${d}" data-hi="${hi}" value="${esc(h.text)}" placeholder="${ASK[h.type]}" aria-label="${h.type}, ${d}" />
            <button class="x" data-act="del-hw" data-d="${d}" data-hi="${hi}" aria-label="Supprimer ce devoir" title="Supprimer">✕</button>
          </div>`).join('')}
        <button class="add" data-act="add-hw" data-d="${d}">＋ Ajouter</button>
      </div>
    </div>`).join('');
}

// The sheet is only laid out (and font-fitted) when the preview is visible.
$('#print').onclick = () => {
  const dlg = $('#preview');
  dlg.showModal();
  renderPage();
  const page = $('#page');
  const s = Math.min(1, (innerHeight - 150) / page.offsetHeight, (innerWidth - 80) / page.offsetWidth);
  dlg.style.setProperty('--s', s);
};
$('#do-print').onclick = () => window.print();
$('#close').onclick = () => $('#preview').close();
$('#reset').onclick = () => {
  if (!confirm('Effacer tous les mots et devoirs pour commencer une nouvelle semaine ?')) return;
  state = blank();
  save(); renderForm();
};

$('#form').addEventListener('click', (e) => {
  const { act, d, hi, t } = e.target.closest('button')?.dataset ?? {};
  if (act === 'tab') { tab[d] = t; return renderForm(); }
  if (act === 'add-hw') state.days[d].push({ type: tab[d], text: '' });
  else if (act === 'del-hw') state.days[d].splice(hi, 1);
  else return;
  save(); renderForm();
  if (act === 'add-hw') $(`[data-act="hw-text"][data-d="${d}"][data-hi="${state.days[d].length - 1}"]`).focus();
});

// Text/select edits update state in place, no form re-render so focus is kept.
$('#form').addEventListener('input', (e) => {
  const { act, ci, d, hi } = e.target.dataset;
  if (act === 'words') { state.cats[ci].words = e.target.value; grow(e.target); }
  else if (act === 'hw-text') state.days[d][hi].text = e.target.value;
  else return;
  save();
});

/* ---------- Page A4 ---------- */
function renderPage() {
  $('#col-words').innerHTML = state.cats.map((c) => {
    const words = c.words.split(/[\n,;]/).map((w) => w.trim()).filter(Boolean);
    return words.length ? `<h3>${esc(c.name)}</h3><ul>${words.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>` : '';
  }).join('');

  $('#col-days').innerHTML = DAYS.map((d, di) => {
    const hw = state.days[d].filter((h) => h.text.trim());
    return `<div class="p-day"><h3>${d}</h3>${hw.length
      ? `<ul>${hw.map((h) => `<li><span class="tag">${h.type} :</span> ${esc(h.text)}</li>`).join('')}</ul>`
      : `<p class="nothing">Pas de devoir</p>`}</div>`;
  }).join('');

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
