/**
 * Hargeisa Gym — application controller.
 *
 * Responsibilities: load state from IndexedDB, render the UI, and handle user
 * actions through a single delegated event listener (no inline handlers).
 */
import { APP, DAYS, EXERCISE_INDEX, REST_PRESETS, BANNERS, GUIDE } from './data.js';
import { Database } from './db.js';
import { RestTimer, signalRestComplete, unlockAudio } from './timer.js';
import { weightChart } from './charts.js';
import {
  esc, weekKey, mondayOf, dateKey, weekdayIndex, formatClock, formatDate,
  greeting, parseWeight, percent,
} from './utils.js';

const PAGES = ['home', 'plan', 'progress', 'timer', 'guide'];
const TRAINING_DAYS = DAYS.length;

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const db = new Database();

/** In-memory snapshot of what the UI needs. Refreshed from IndexedDB after every write. */
const state = {
  page: 'home',
  dayIndex: 0,                 // selected training day (0–4)
  week: weekKey(),             // Monday key of the current week
  done: new Map(),             // dayKey → Set<exerciseId> for the current week
  weights: [],                 // oldest → newest
  sessions: [],                // newest → oldest
  modalExerciseId: null,
  offlineReady: false,
  persisted: null,
};

// ── Data ───────────────────────────────────────────────────────────────────
async function loadState() {
  state.week = weekKey();
  const [completions, weights, sessions] = await Promise.all([
    db.getAll('completions'), db.getAll('weights'), db.getAll('sessions'),
  ]);
  state.done = new Map(
    completions.filter((c) => c.weekKey === state.week).map((c) => [c.day, new Set(c.items)]),
  );
  state.weights = weights.sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
  state.sessions = sessions.sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
}

const currentDay = () => DAYS[state.dayIndex];
const doneSet = (day) => state.done.get(day.key) ?? new Set();
const isDayComplete = (day) => doneSet(day).size === day.exercises.length;
const recordId = (day) => `${state.week}|${day.key}`;

/** Persist the checked exercises for a day and keep the session log in sync. */
async function saveDay(day, ids) {
  const id = recordId(day);
  if (ids.size === 0) {
    await db.delete('completions', id);
  } else {
    await db.put('completions', {
      id, weekKey: state.week, day: day.key, items: [...ids], updatedAt: new Date().toISOString(),
    });
  }

  const hasSession = state.sessions.some((s) => s.id === id);
  if (ids.size === day.exercises.length) {
    if (!hasSession) {
      await db.put('sessions', {
        id, weekKey: state.week, day: day.key, name: day.name, date: new Date().toISOString(),
      });
    }
  } else if (hasSession) {
    await db.delete('sessions', id);
  }
}

// ── Rendering: building blocks ─────────────────────────────────────────────
function statTile(value, label) {
  return `<div class="stat"><b>${esc(value)}</b><span>${esc(label)}</span></div>`;
}

function renderStats() {
  const latest = state.weights.at(-1);
  const weeklyDone = DAYS.filter(isDayComplete).length;
  const weeklyPct = `${percent(weeklyDone, TRAINING_DAYS)}%`;
  $('#homeStats').innerHTML = statTile(state.sessions.length, 'SESSIONS')
    + statTile(latest ? latest.kg : '—', 'WEIGHT · KG') + statTile(weeklyPct, 'THIS WEEK');
  $('#progressStats').innerHTML = statTile(state.sessions.length, 'SESSIONS')
    + statTile(latest ? latest.kg : '—', 'LATEST KG') + statTile(state.weights.length, 'WEIGHT LOGS');
}

function renderWeek(targetId) {
  const todayIdx = weekdayIndex();
  $(targetId).innerHTML = DAYS.map((day, i) => {
    const classes = ['day', i === state.dayIndex && 'is-selected', isDayComplete(day) && 'is-complete']
      .filter(Boolean).join(' ');
    const label = `${day.label}, ${day.name}${isDayComplete(day) ? ', completed' : ''}${i === todayIdx ? ', today' : ''}`;
    return `<button type="button" class="${classes}" data-action="select-day" data-index="${i}"
        aria-pressed="${i === state.dayIndex}" aria-label="${esc(label)}">
        <b>${day.short}</b><span class="day__badge">${i === todayIdx ? 'TODAY' : ''}</span></button>`;
  }).join('');
}

function exerciseRow(exercise, checked) {
  return `
    <li class="exercise${checked ? ' is-done' : ''}">
      <button type="button" class="exercise__open" data-action="open-exercise" data-id="${esc(exercise.id)}">
        <img class="exercise__thumb" src="${esc(exercise.image)}" width="96" height="72" loading="lazy" decoding="async" alt="">
        <span class="exercise__body">
          <span class="exercise__name">${esc(exercise.name)}</span>
          <span class="exercise__meta">${esc(exercise.sets)} · ${esc(exercise.muscle)}</span>
          <span class="exercise__hint">Tap for illustration &amp; technique</span>
        </span>
      </button>
      <label class="check">
        <input type="checkbox" data-action="toggle-exercise" data-id="${esc(exercise.id)}" ${checked ? 'checked' : ''}>
        <span class="check__box" aria-hidden="true"></span>
        <span class="sr-only">Mark ${esc(exercise.name)} complete</span>
      </label>
    </li>`;
}

function sessionCard(day, { compact = false } = {}) {
  const done = doneSet(day);
  const total = day.exercises.length;
  const pct = percent(done.size, total);
  const actions = compact
    ? `<button class="btn" data-action="go" data-page="plan">View exercises</button>
       <button class="btn btn--ghost" data-action="go" data-page="timer">Rest timer</button>`
    : `<button class="btn" data-action="complete-day">${isDayComplete(day) ? 'Session completed ✓' : 'Complete session'}</button>
       <button class="btn btn--ghost" data-action="go" data-page="timer">Rest timer</button>`;

  return `
    <article class="session">
      <header class="session__banner">
        <img src="${esc(day.banner)}" alt="" width="1200" height="420" decoding="async">
        <div class="session__banner-text">
          <span class="eyebrow">${esc(day.label.toUpperCase())}</span>
          <h3>${esc(day.name)}</h3>
          <span class="tag">${total} EXERCISES</span>
        </div>
      </header>
      <div class="session__body">
        <ul class="exercise-list">${day.exercises.map((e) => exerciseRow(e, done.has(e.id))).join('')}</ul>
        <div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"
             aria-label="${esc(day.name)} progress"><div class="progress__fill" style="width:${pct}%"></div></div>
        <div class="row-between"><span>${done.size} of ${total} completed</span><span>${pct}%</span></div>
        <div class="actions">${actions}</div>
      </div>
    </article>`;
}

function renderHome() {
  const todayIdx = weekdayIndex();
  const isRestDay = todayIdx >= TRAINING_DAYS;
  const next = DAYS[0];

  $('#homeHero').innerHTML = `
    <section class="hero">
      <img class="hero__image" src="${BANNERS.hero}" alt="" decoding="async">
      <div class="hero__content">
        <span class="eyebrow">YOUR FITNESS JOURNEY</span>
        <h2>Build muscle.<br>Gain strength.</h2>
        <p>A structured 5-day intermediate program for muscle growth and gradual weight gain.</p>
        <button class="btn" data-action="go" data-page="plan">Open workout plan →</button>
      </div>
    </section>`;

  $('#homeRest').innerHTML = isRestDay ? `
    <section class="rest-card">
      <img src="${BANNERS.rest}" alt="" decoding="async">
      <div class="rest-card__text">
        <span class="eyebrow">RECOVERY DAY</span>
        <h3>Rest, eat well, sleep.</h3>
        <p>Muscle grows while you recover. Next session: ${esc(next.label)} · ${esc(next.name)}.</p>
      </div>
    </section>` : '';

  $('#homeSession').innerHTML = `
    <div class="section-head"><h3>${esc(currentDay().label)} · ${esc(currentDay().name)}</h3><span>${currentDay().exercises.length} exercises</span></div>
    ${sessionCard(currentDay(), { compact: true })}`;
}

function renderPlan() {
  $('#planSession').innerHTML = sessionCard(currentDay());
}

function renderProgress() {
  $('#weightTrend').innerHTML = weightChart(state.weights);

  const recent = [...state.weights].reverse().slice(0, 15);
  $('#weightHistory').innerHTML = recent.length ? `<ul class="history">${recent.map((w) => `
      <li><span>${esc(formatDate(w.date))}</span><b>${esc(w.kg)} kg</b>
        <button type="button" class="link-btn" data-action="delete-weight" data-id="${w.id}"
                aria-label="Delete ${esc(w.kg)} kg entry from ${esc(formatDate(w.date))}">Delete</button></li>`).join('')}</ul>`
    : '<p class="muted">No entries yet. Add your first weight above.</p>';

  const monday = mondayOf();
  const sunday = new Date(monday); sunday.setDate(monday.getDate() + 6);
  const fmt = { day: 'numeric', month: 'short' };
  $('#weekRange').textContent = `${formatDate(monday, fmt)} – ${formatDate(sunday, fmt)}`;
  $('#weeklyBars').innerHTML = DAYS.map((day) => {
    const pct = percent(doneSet(day).size, day.exercises.length);
    return `<div class="bar-row"><span>${day.short}</span>
      <div class="progress"><div class="progress__fill" style="width:${pct}%"></div></div><span>${pct}%</span></div>`;
  }).join('');

  $('#recentSessions').innerHTML = state.sessions.length
    ? `<ul class="history">${state.sessions.slice(0, 8).map((s) => `
        <li><span>${esc(formatDate(s.date))}</span><b>${esc(s.name)}</b></li>`).join('')}</ul>`
    : '<p class="muted">Complete all exercises in a session to log it here.</p>';
}

function renderTimer() {
  $('#timerClock').textContent = formatClock(timer.remaining);
  $('#timerState').textContent = { idle: 'READY', running: 'RESTING', paused: 'PAUSED', done: 'REST COMPLETE' }[timer.state];
  $('#timerToggle').textContent = { idle: 'Start timer', running: 'Pause', paused: 'Resume', done: 'Start again' }[timer.state];
  const circle = $('#timerProgress');
  const length = 2 * Math.PI * 100;
  circle.style.strokeDasharray = length;
  circle.style.strokeDashoffset = length * (1 - timer.progress);
  $('#timerRing').classList.toggle('is-done', timer.state === 'done');
  $$('.preset', $('#timerPresets')).forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.seconds) === timer.duration)));
}

function renderGuide() {
  $('#guideList').innerHTML = GUIDE.map((g, i) => `
    <details class="guide-item"${i === 0 ? ' open' : ''}>
      <summary><span class="guide-item__num">${String(i + 1).padStart(2, '0')}</span>${esc(g.title)}</summary>
      <p>${esc(g.body)}</p>
    </details>`).join('');

  const persisted = state.persisted === true
    ? 'Protected: the browser will not clear this data automatically.'
    : 'Stored in this browser. Export a backup regularly in case Safari clears website data.';
  $('#aboutCard').innerHTML = `
    <p><b>${esc(APP.name)} · Version ${esc(APP.version)}</b></p>
    <p class="note">An IndexedDB database on this device stores your completed exercises, sessions, body-weight entries and settings. Nothing is sent to a server. ${esc(persisted)}</p>
    <button class="btn btn--ghost btn--block" data-action="export">Export database backup</button>`;

  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  $('#installHead').hidden = standalone;
  $('#installCard').hidden = standalone;
}

function renderHeader() {
  $('#greeting').textContent = greeting();
  $('#dateLine').textContent = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  const text = !navigator.onLine ? 'Offline mode' : state.offlineReady ? 'Offline ready' : 'Online';
  $('#statusText').textContent = text;
  $('#statusPill').classList.toggle('is-offline', !navigator.onLine);
}

/** Re-render everything, keeping keyboard focus on the same control. */
function render() {
  const active = document.activeElement;
  const focusKey = active?.dataset?.action && active.dataset.id
    ? `[data-action="${active.dataset.action}"][data-id="${CSS.escape(active.dataset.id)}"]`
    : active?.dataset?.action === 'select-day' ? `[data-action="select-day"][data-index="${active.dataset.index}"]` : null;

  renderHeader();
  renderStats();
  renderWeek('#weekHome');
  renderWeek('#weekPlan');
  renderHome();
  renderPlan();
  renderProgress();
  renderTimer();

  if (focusKey) {
    const section = document.querySelector('.page.is-active');
    (section?.querySelector(focusKey))?.focus({ preventScroll: true });
  }
}

// ── Navigation ─────────────────────────────────────────────────────────────
function showPage(name) {
  state.page = PAGES.includes(name) ? name : 'home';
  $$('.page').forEach((p) => p.classList.toggle('is-active', p.dataset.page === state.page));
  $$('.bottom-nav__item').forEach((a) => {
    const on = a.dataset.nav === state.page;
    a.classList.toggle('is-active', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

function navigate(name) {
  if (location.hash.slice(1) === name) showPage(name);
  else location.hash = name;
}

// ── Exercise modal ─────────────────────────────────────────────────────────
let lastFocus = null;

function openExercise(id) {
  const entry = EXERCISE_INDEX.get(id);
  if (!entry) return;
  const { exercise } = entry;
  state.modalExerciseId = id;
  lastFocus = document.activeElement;

  $('#modalImage').src = exercise.image;
  $('#modalImage').alt = `${exercise.name} illustration`;
  $('#modalTitle').textContent = exercise.name;
  $('#modalTags').innerHTML = `<span class="tag">${esc(exercise.sets)}</span><span class="tag tag--muted">${esc(exercise.muscle)}</span>`;
  $('#modalHow').textContent = exercise.how;
  $('#modalCue').textContent = exercise.cue;
  $('#modalRest').textContent = `Start ${formatClock(exercise.rest)} rest`;

  const modal = $('#exerciseModal');
  modal.hidden = false;
  document.body.classList.add('is-locked');
  $('.sheet', modal).scrollTop = 0;
  $('[data-action="close-modal"]', modal).focus();
}

function closeModal() {
  const modal = $('#exerciseModal');
  if (modal.hidden) return;
  modal.hidden = true;
  document.body.classList.remove('is-locked');
  state.modalExerciseId = null;
  lastFocus?.focus?.({ preventScroll: true });
}

/** Keep Tab focus inside the open dialog. */
function trapFocus(event) {
  const modal = $('#exerciseModal');
  if (modal.hidden || event.key !== 'Tab') return;
  const items = $$('button, [href], input, [tabindex]:not([tabindex="-1"])', modal).filter((el) => !el.disabled);
  if (!items.length) return;
  const [first, last] = [items[0], items.at(-1)];
  if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
  else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
}

// ── Toast ──────────────────────────────────────────────────────────────────
let toastTimer = null;
function toast(message) {
  const el = $('#toast');
  el.textContent = message;
  el.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-visible'), 2600);
}

// ── Actions ────────────────────────────────────────────────────────────────
async function toggleExercise(id, checked) {
  const day = currentDay();
  const ids = new Set(doneSet(day));
  if (checked) ids.add(id); else ids.delete(id);
  await saveDay(day, ids);
  await loadState();
  render();
  if (checked && isDayComplete(day)) toast('Workout session saved!');
}

async function completeDay() {
  const day = currentDay();
  if (isDayComplete(day)) { toast('This session is already completed.'); return; }
  await saveDay(day, new Set(day.exercises.map((e) => e.id)));
  await loadState();
  render();
  toast('Workout session saved!');
}

async function saveWeight(event) {
  event.preventDefault();
  const input = $('#weightInput');
  const kg = parseWeight(input.value);
  if (kg === null) {
    input.setAttribute('aria-invalid', 'true');
    toast('Enter a valid weight between 20 and 300 kg.');
    input.focus();
    return;
  }
  input.removeAttribute('aria-invalid');
  await db.add('weights', { kg, date: new Date().toISOString() });
  input.value = '';
  await loadState();
  render();
  toast('Weight saved.');
}

async function deleteWeight(id) {
  if (!window.confirm('Delete this weight entry?')) return;
  await db.delete('weights', Number(id));
  await loadState();
  render();
  toast('Entry deleted.');
}

async function exportData() {
  const backup = await db.exportAll();
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `hargeisa-gym-backup-${dateKey()}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  toast('Backup exported.');
}

function importData() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'application/json,.json';
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const counts = await db.importAll(JSON.parse(await file.text()));
      await loadState();
      render();
      toast(`Imported ${counts.sessions} sessions, ${counts.weights} weights.`);
    } catch (error) {
      toast(error instanceof SyntaxError ? 'That file is not valid JSON.' : error.message || 'Could not import backup.');
    }
  });
  input.click();
}

function startRest() {
  const entry = EXERCISE_INDEX.get(state.modalExerciseId);
  if (!entry) return;
  unlockAudio();
  timer.setDuration(entry.exercise.rest);
  timer.start();
  closeModal();
  navigate('timer');
}

const actions = {
  go: (el) => navigate(el.dataset.page),
  'select-day': (el) => { state.dayIndex = Number(el.dataset.index); render(); },
  'open-exercise': (el) => openExercise(el.dataset.id),
  'close-modal': closeModal,
  'start-rest': startRest,
  'complete-day': completeDay,
  'delete-weight': (el) => deleteWeight(el.dataset.id),
  export: exportData,
  import: importData,
  'timer-toggle': () => { unlockAudio(); timer.toggle(); },
  'timer-reset': () => timer.reset(),
  'set-timer': (el) => timer.setDuration(Number(el.dataset.seconds)),
};

function onClick(event) {
  if (event.target.id === 'exerciseModal') { closeModal(); return; }   // backdrop click
  const el = event.target.closest('[data-action]');
  if (!el || el.dataset.action === 'toggle-exercise') return;
  const handler = actions[el.dataset.action];
  if (handler) Promise.resolve(handler(el)).catch(reportError);
}

function onChange(event) {
  const el = event.target.closest('[data-action="toggle-exercise"]');
  if (el) toggleExercise(el.dataset.id, el.checked).catch(reportError);
}

function reportError(error) {
  console.error(error);
  toast('Something went wrong. Please try again.');
}

// ── Timer wiring ───────────────────────────────────────────────────────────
const timer = new RestTimer({
  duration: 90,
  onChange: renderTimer,
  onDone: () => { signalRestComplete(); toast('Rest complete!'); },
});

function renderTimerStatic() {
  $('#timerPresets').innerHTML = REST_PRESETS.map((s) => `
    <button type="button" class="preset" data-action="set-timer" data-seconds="${s}" aria-pressed="false">${s} sec</button>`).join('');
  $('#timerHint').textContent = 'Tip: open any exercise and tap “Start rest” to use its suggested rest time.';
}

// ── Service worker ─────────────────────────────────────────────────────────
function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || !location.protocol.startsWith('http')) return;
  const hadController = Boolean(navigator.serviceWorker.controller);

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    state.offlineReady = true;
    renderHeader();
    if (hadController) toast('App updated. Reload to use the latest version.');
  });

  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
    .then(() => navigator.serviceWorker.ready)
    .then(() => { state.offlineReady = true; renderHeader(); })
    .catch((error) => console.error('Service worker registration failed:', error));
}

// ── Boot ───────────────────────────────────────────────────────────────────
async function init() {
  // Show the right training day on open (weekend → next session, Monday).
  const today = weekdayIndex();
  state.dayIndex = today < TRAINING_DAYS ? today : 0;

  renderTimerStatic();
  renderGuide();
  showPage(location.hash.slice(1));

  document.addEventListener('click', onClick);
  document.addEventListener('change', onChange);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); trapFocus(e); });
  $('#weightForm').addEventListener('submit', (e) => saveWeight(e).catch(reportError));
  window.addEventListener('hashchange', () => showPage(location.hash.slice(1)));
  window.addEventListener('online', renderHeader);
  window.addEventListener('offline', renderHeader);
  // Broken images (e.g. a file missing from the host) degrade gracefully instead of showing an icon.
  document.addEventListener('error', (e) => {
    if (e.target instanceof HTMLImageElement) e.target.classList.add('is-broken');
  }, true);
  // A new calendar day / week may start while the app stays open in the background.
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState === 'visible' && !state.modalExerciseId) { await loadState(); render(); }
  });

  try {
    await db.open();
    await loadState();
    if (navigator.storage?.persist) state.persisted = await navigator.storage.persist();
    renderGuide();
    render();
  } catch (error) {
    console.error(error);
    toast('Database could not start. Please reload the app.');
    render();
  }

  registerServiceWorker();
}

init();
