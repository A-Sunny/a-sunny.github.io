/* Graph Paper Maker - UI wiring, state, presets, export actions. */
(function () {
  'use strict';

  const G = window.GraphGen;
  const X = window.GraphExport;
  const P = window.GraphPresets;

  // Storage keys keep the original prefix so existing saved presets / calibration still load.
  const SAVED_KEY = 'graph-paper-studio-presets-v1';
  const UI_KEY = 'graph-paper-studio-ui';
  const PAPER_NAMES = { a4: 'A4', a3: 'A3', a5: 'A5', letter: 'Letter' };

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  const CAL_KEY = 'graph-paper-studio-px-per-mm';
  const DEFAULT_PX_PER_MM = 96 / 25.4;
  const MIN_PX_PER_MM = 1.5;
  const MAX_PX_PER_MM = 8;

  let state = Object.assign({}, G.DEFAULTS);
  let scene = null;
  let toastTimer = null;
  let calResetNotice = false;
  let cal = loadCalibration();
  const view = { mode: 'fit', pct: 100, fitPct: 100 };

  function currentDpr() {
    return window.devicePixelRatio || 1;
  }

  /* Calibration is stored as { pxPerMm, dpr } measured at the current browser
     zoom. Browser page zoom changes devicePixelRatio, so normalising by dpr
     keeps the physical paper size constant when the zoom level changes. */
  function loadCalibration() {
    let raw = null;
    try { raw = localStorage.getItem(CAL_KEY); } catch (e) { /* ignore */ }
    if (raw) {
      try {
        const obj = JSON.parse(raw);
        if (obj && typeof obj === 'object' &&
            isFinite(obj.pxPerMm) && obj.pxPerMm >= MIN_PX_PER_MM && obj.pxPerMm <= MAX_PX_PER_MM &&
            isFinite(obj.dpr) && obj.dpr > 0) {
          return { pxPerMm: Number(obj.pxPerMm), dpr: Number(obj.dpr) };
        }
      } catch (e) { /* legacy or invalid */ }
      // Old plain-number calibration was zoom-dependent; discard it.
      calResetNotice = true;
      try { localStorage.removeItem(CAL_KEY); } catch (e) { /* ignore */ }
    }
    return { pxPerMm: DEFAULT_PX_PER_MM, dpr: currentDpr() };
  }

  function effectivePxPerMm() {
    return cal.pxPerMm * (cal.dpr / currentDpr());
  }

  function saveCalibration() {
    try { localStorage.setItem(CAL_KEY, JSON.stringify(cal)); } catch (e) { /* ignore */ }
  }

  /* --------------------------------------------------------------- state */

  function mergeState(base, patch) {
    const s = Object.assign({}, base, patch || {});
    if (patch && patch.theme && patch.theme !== 'custom') {
      const t = G.THEMES[patch.theme];
      const hasColors = ['bgColor', 'minorColor', 'semiColor', 'majorColor', 'borderColor']
        .some((k) => Object.prototype.hasOwnProperty.call(patch, k));
      if (t && !hasColors) Object.assign(s, t);
    }
    return s;
  }

  function setState(patch) {
    const p = Object.assign({}, patch);
    const colorKeys = ['bgColor', 'minorColor', 'semiColor', 'majorColor', 'borderColor'];
    if (colorKeys.some((k) => k in p) && !('theme' in p)) p.theme = 'custom';
    commit(mergeState(state, p));
  }

  function commit(next) {
    state = next;
    syncInputs();
    updateVisibility();
    render();
  }

  /* --------------------------------------------------------------- inputs */

  function syncInputs() {
    $$('[data-key]').forEach((el) => {
      const key = el.dataset.key;
      if (!(key in state)) return;
      if (el === document.activeElement && (el.type === 'text' || el.type === 'number')) return;
      const val = state[key];
      if (el.type === 'checkbox') el.checked = !!val;
      else if (el.value !== String(val)) el.value = String(val);
    });
  }

  function updateVisibility() {
    $$('[data-show]').forEach((el) => {
      const types = el.dataset.show.split(',').map((s) => s.trim());
      let ok = types.indexOf(state.type) !== -1;
      if (ok && el.dataset.showWhen) ok = !!state[el.dataset.showWhen];
      el.style.display = ok ? '' : 'none';
    });
    $$('.group[data-options]').forEach((grp) => {
      const any = Array.from(grp.querySelectorAll('[data-show]'))
        .some((el) => el.style.display !== 'none');
      grp.style.display = any ? '' : 'none';
    });
  }

  function bindInputs() {
    $$('[data-key]').forEach((el) => {
      const key = el.dataset.key;
      const isCheck = el.type === 'checkbox';
      const evt = (isCheck || el.tagName === 'SELECT' || el.type === 'color') ? 'change' : 'input';
      el.addEventListener(evt, () => {
        let v;
        if (isCheck) v = el.checked;
        else if (el.type === 'number') {
          if (el.value === '') return;
          v = Number(el.value);
          if (!isFinite(v)) return;
        } else v = el.value;
        const patch = {};
        patch[key] = v;
        // Engineering 4-view sheet defaults: A4 landscape, 10 mm margin, 2 mm grid, major every 10.
        if (key === 'type' && v === 'engineering') {
          patch.orientation = 'landscape';
          patch.spacing = 2;
          patch.majorEvery = 10;
        }
        setState(patch);
      });
    });
  }

  /* --------------------------------------------------------------- render */

  function render() {
    scene = G.buildScene(state);
    updateInfo();
    drawPreview();
  }

  function drawPreview() {
    if (!scene) return;
    const wrap = $('#paper-wrap');
    const availW = Math.max(120, wrap.clientWidth - 40);
    const availH = Math.max(120, wrap.clientHeight - 40);
    let cssW;
    const pxPerMm = effectivePxPerMm();
    if (view.mode === 'fit') {
      const fit = Math.min(availW / scene.w, availH / scene.h);
      cssW = Math.max(80, Math.floor(scene.w * fit));
      view.fitPct = Math.max(1, Math.round((cssW / scene.w / pxPerMm) * 100));
    } else {
      cssW = scene.w * pxPerMm * (view.pct / 100);
    }
    const cssH = scene.h * (cssW / scene.w);
    // Cap the backing store (~24 MP) so 400% zoom stays within canvas memory limits.
    const dpr = Math.min(window.devicePixelRatio || 1, Math.sqrt(24e6 / Math.max(1, cssW * cssH)));
    X.drawScene($('#preview'), scene, cssW, dpr);
    updateZoomUI();
  }

  /* ------------------------------------------------------------ zoom view */

  function effectivePct() {
    return view.mode === 'fit' ? view.fitPct : view.pct;
  }

  function updateZoomUI() {
    const pct = effectivePct();
    $('#zoom-label').textContent = view.mode === 'fit' ? 'Fit \u00b7 ' + pct + '%' : pct + '%';
    const range = $('#zoom-range');
    if (document.activeElement !== range) range.value = String(Math.min(400, Math.max(25, pct)));
    $('#zoom-fit').classList.toggle('active', view.mode === 'fit');
    $('#zoom-actual').classList.toggle('active', view.mode === 'manual' && view.pct === 100);
  }

  function setManualPct(pct) {
    view.mode = 'manual';
    view.pct = Math.min(400, Math.max(25, Math.round(pct)));
    drawPreview();
  }

  function zoomBy(factor) {
    setManualPct(effectivePct() * factor);
  }

  function setFit() {
    view.mode = 'fit';
    drawPreview();
    $('#paper-wrap').scrollTo(0, 0);
  }

  function setActualSize() {
    view.mode = 'manual';
    view.pct = 100;
    drawPreview();
    $('#paper-wrap').scrollTo(0, 0);
    toast('Actual size (100%)');
  }

  /* --------------------------------------------------------- calibration */

  function buildCalBar() {
    const bar = $('#cal-bar');
    if (!bar) return;
    const raw = cal.pxPerMm; // CSS px per mm at the current zoom level
    bar.style.width = (100 * raw).toFixed(2) + 'px';
    let html = '';
    for (let i = 0; i <= 10; i++) {
      const left = i * 10 * raw;
      const major = i % 5 === 0;
      html += '<span class="cal-tick' + (major ? ' major' : '') + '" style="left:' +
        left.toFixed(2) + 'px"></span>';
      if (major) {
        const label = i === 0 ? '0' : (i === 5 ? '50' : '100 mm');
        const cls = i === 0 ? ' start' : (i === 10 ? ' end' : '');
        html += '<span class="cal-tick-label' + cls + '" style="left:' +
          left.toFixed(2) + 'px">' + label + '</span>';
      }
    }
    bar.innerHTML = html;
    $('#cal-value').textContent = raw.toFixed(2) + ' px/mm';
  }

  function openCalibrate() {
    // Re-base the stored calibration to the current devicePixelRatio so the
    // slider starts from what is actually on screen now.
    const d = currentDpr();
    const eff = effectivePxPerMm();
    cal = { pxPerMm: eff, dpr: d };
    saveCalibration();
    const range = $('#cal-range');
    range.value = String(eff);
    buildCalBar();
    $('#cal-overlay').hidden = false;
    range.focus();
  }

  function closeCalibrate() {
    $('#cal-overlay').hidden = true;
    drawPreview();
  }

  function setPxPerMm(v) {
    const num = Number(v);
    const val = isFinite(num)
      ? Math.min(MAX_PX_PER_MM, Math.max(MIN_PX_PER_MM, num))
      : DEFAULT_PX_PER_MM;
    cal = { pxPerMm: val, dpr: currentDpr() };
    saveCalibration();
    buildCalBar();
    drawPreview();
  }

  function updateInfo() {
    const r1 = (v) => Math.round(v * 10) / 10;
    $('#info').textContent = (PAPER_NAMES[state.paper] || state.paper) + ' \u00b7 ' +
      r1(scene.w) + ' \u00d7 ' + r1(scene.h) + ' mm \u00b7 ' + state.orientation;
  }

  /* ---------------------------------------------------------------- toast */

  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }

  /* -------------------------------------------------------------- exports */

  function download(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }

  function baseName() {
    return 'graph-' + state.type + '-' + state.paper +
      (state.orientation === 'landscape' ? '-landscape' : '');
  }

  function doPrint() {
    if (scene) X.printScene(scene);
  }

  function doPDF() {
    if (!scene) return;
    download(new Blob([X.toPDF(scene)], { type: 'application/pdf' }), baseName() + '.pdf');
    toast('PDF downloaded');
  }

  function doSVG() {
    if (!scene) return;
    download(new Blob([X.toSVG(scene)], { type: 'image/svg+xml' }), baseName() + '.svg');
    toast('SVG downloaded');
  }

  function doPNG() {
    if (!scene) return;
    X.toPNG(scene, 300).then((blob) => {
      download(blob, baseName() + '.png');
      toast('PNG downloaded (300 dpi)');
    }).catch(() => toast('PNG export failed'));
  }

  function encodeState(s) {
    const bytes = new TextEncoder().encode(JSON.stringify(s));
    let bin = '';
    bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function decodeState(str) {
    try {
      let b = str.replace(/-/g, '+').replace(/_/g, '/');
      while (b.length % 4) b += '=';
      const bin = atob(b);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return JSON.parse(new TextDecoder().decode(bytes));
    } catch (e) {
      return null;
    }
  }

  function copyLink() {
    const url = location.origin + location.pathname + '?s=' + encodeState(state);
    const fallback = () => {
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); toast('Share link copied'); }
      catch (e) { toast('Copy failed'); }
      ta.remove();
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(() => toast('Share link copied'), fallback);
    } else fallback();
  }

  /* -------------------------------------------------------------- presets */

  function loadSaved() {
    try {
      const arr = JSON.parse(localStorage.getItem(SAVED_KEY) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  function persistSaved(arr) {
    try { localStorage.setItem(SAVED_KEY, JSON.stringify(arr)); } catch (e) { /* ignore */ }
  }

  function renderStarterPresets() {
    const box = $('#starter-presets');
    box.innerHTML = '';
    P.STARTER_PRESETS.forEach((preset) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.textContent = preset.name;
      b.addEventListener('click', () => {
        commit(mergeState(G.DEFAULTS, preset.patch));
        toast('Preset: ' + preset.name);
      });
      box.appendChild(b);
    });
  }

  function renderSaved() {
    const list = $('#saved-presets');
    const arr = loadSaved();
    list.innerHTML = '';
    if (!arr.length) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = 'No saved presets yet.';
      list.appendChild(li);
      return;
    }
    arr.forEach((item, idx) => {
      const li = document.createElement('li');
      const name = document.createElement('span');
      name.className = 'name';
      name.textContent = item.name;
      const ops = document.createElement('span');
      ops.className = 'ops';
      const load = document.createElement('button');
      load.type = 'button';
      load.className = 'btn small';
      load.textContent = 'Load';
      load.addEventListener('click', () => {
        commit(mergeState(G.DEFAULTS, item.state));
        toast('Loaded: ' + item.name);
      });
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'btn small';
      del.textContent = 'Delete';
      del.addEventListener('click', () => {
        const a = loadSaved();
        a.splice(idx, 1);
        persistSaved(a);
        renderSaved();
      });
      ops.appendChild(load);
      ops.appendChild(del);
      li.appendChild(name);
      li.appendChild(ops);
      list.appendChild(li);
    });
  }

  function saveCurrentPreset() {
    const input = $('#preset-name');
    const arr = loadSaved();
    const name = (input.value || '').trim() || ('Preset ' + (arr.length + 1));
    arr.push({ name, state: JSON.parse(JSON.stringify(state)) });
    persistSaved(arr);
    input.value = '';
    renderSaved();
    toast('Saved: ' + name);
  }

  function exportJSON() {
    download(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }),
      'graph-paper-settings.json');
    toast('Settings exported');
  }

  function importJSON(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const obj = JSON.parse(String(reader.result));
        if (!obj || typeof obj !== 'object') throw new Error('bad');
        commit(mergeState(G.DEFAULTS, obj));
        toast('Settings imported');
      } catch (e) {
        toast('Invalid JSON file');
      }
    };
    reader.readAsText(file);
  }

  /* ------------------------------------------------------------- UI theme */

  function applyUI(theme) {
    document.documentElement.dataset.ui = theme;
    const btn = $('#ui-toggle');
    if (btn) btn.textContent = theme === 'dark' ? 'Light mode' : 'Dark mode';
    try { localStorage.setItem(UI_KEY, theme); } catch (e) { /* ignore */ }
  }

  function initUI() {
    let pref = null;
    try { pref = localStorage.getItem(UI_KEY); } catch (e) { /* ignore */ }
    if (!pref) {
      pref = (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches)
        ? 'light' : 'dark';
    }
    applyUI(pref);
    $('#ui-toggle').addEventListener('click', () => {
      applyUI(document.documentElement.dataset.ui === 'dark' ? 'light' : 'dark');
    });
  }

  /* ----------------------------------------------------------------- init */

  function initState() {
    const params = new URLSearchParams(location.search);
    const s = params.get('s');
    if (s) {
      const obj = decodeState(s);
      if (obj) return mergeState(G.DEFAULTS, obj);
    }
    return Object.assign({}, G.DEFAULTS);
  }

  function bindButtons() {
    $('#btn-print').addEventListener('click', doPrint);
    $('#btn-pdf').addEventListener('click', doPDF);
    $('#btn-svg').addEventListener('click', doSVG);
    $('#btn-png').addEventListener('click', doPNG);
    $('#btn-link').addEventListener('click', copyLink);
    $('#save-preset').addEventListener('click', saveCurrentPreset);
    $('#preset-name').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); saveCurrentPreset(); }
    });
    $('#export-json').addEventListener('click', exportJSON);
    $('#import-json').addEventListener('click', () => $('#import-file').click());
    $('#import-file').addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      if (f) importJSON(f);
      e.target.value = '';
    });

    // Zoom controls
    $('#zoom-in').addEventListener('click', () => zoomBy(1.25));
    $('#zoom-out').addEventListener('click', () => zoomBy(1 / 1.25));
    $('#zoom-fit').addEventListener('click', setFit);
    $('#zoom-actual').addEventListener('click', setActualSize);
    $('#zoom-range').addEventListener('input', (e) => setManualPct(Number(e.target.value)));
    const wrap = $('#paper-wrap');
    wrap.addEventListener('wheel', (e) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      zoomBy(e.deltaY < 0 ? 1.12 : 1 / 1.12);
    }, { passive: false });

    // Calibration dialog
    $('#btn-calibrate').addEventListener('click', openCalibrate);
    $('#cal-done').addEventListener('click', closeCalibrate);
    $('#cal-reset').addEventListener('click', () => {
      $('#cal-range').value = String(DEFAULT_PX_PER_MM);
      setPxPerMm(DEFAULT_PX_PER_MM);
    });
    $('#cal-range').addEventListener('input', (e) => setPxPerMm(e.target.value));
    $('#cal-overlay').addEventListener('click', (e) => {
      if (e.target === e.currentTarget) closeCalibrate();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !$('#cal-overlay').hidden) { closeCalibrate(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      const k = e.key.toLowerCase();
      if (k === 'p') { e.preventDefault(); doPrint(); }
      else if (k === 's') { e.preventDefault(); doSVG(); }
      else if (k === 'd') { e.preventDefault(); doPDF(); }
      else if (k === 'n') { e.preventDefault(); doPNG(); }
      else if (k === '+' || k === '=') { e.preventDefault(); zoomBy(1.25); }
      else if (k === '-' || k === '_') { e.preventDefault(); zoomBy(1 / 1.25); }
      else if (k === '0') { e.preventDefault(); setFit(); }
      else if (k === '1') { e.preventDefault(); setActualSize(); }
    });
  }

  function init() {
    initUI();
    state = initState();
    renderStarterPresets();
    renderSaved();
    bindInputs();
    bindButtons();
    syncInputs();
    updateVisibility();
    render();
    if (calResetNotice) toast('Screen calibration reset \u2014 please calibrate again');

    if (window.ResizeObserver) {
      new ResizeObserver(() => drawPreview()).observe($('#paper-wrap'));
    }
    window.addEventListener('resize', drawPreview);
    window.addEventListener('afterprint', drawPreview);

    // Redraw actual-size preview when browser zoom / display scale changes.
    const watchDpr = () => {
      if (!window.matchMedia) return;
      try {
        const mq = window.matchMedia('(resolution: ' + currentDpr() + 'dppx)');
        const onChange = () => { drawPreview(); watchDpr(); };
        if (mq.addEventListener) mq.addEventListener('change', onChange, { once: true });
        else if (mq.addListener) mq.addListener(onChange);
      } catch (e) { /* ignore */ }
    };
    watchDpr();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
