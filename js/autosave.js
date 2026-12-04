// Local-only persistence. Keep the original synchronous calculator behavior.
(() => {
  'use strict';
  const key = 'MapleStory_HyperStateOptimizer.autosave.v1';
  const modes = ['normal', 'DA', 'DS', 'Xenon', 'AR', 'KA'];
  const output = document.getElementById('output');
  const left = document.querySelector('.left');
  if (!output || !left) return;

  const state = { mode: 'normal', pages: Object.create(null) };
  const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const validResult = text => typeof text === 'string' && !/計算中|輸入有錯/.test(text);
  try {
    const old = JSON.parse(localStorage.getItem(key) || 'null');
    if (isObject(old)) {
      if (modes.includes(old.mode)) state.mode = old.mode;
      if (isObject(old.pages)) modes.forEach(m => {
        const page = old.pages[m];
        if (!isObject(page) || !isObject(page.values)) return;
        const values = Object.create(null);
        Object.keys(page.values).forEach(id => {
          if (typeof page.values[id] === 'string') values[id] = page.values[id];
        });
        state.pages[m] = { values, result: validResult(page.result) ? page.result : '' };
      });
    }
  } catch (error) { console.warn('[AutoSave] Read failed', error); }

  let mode = state.mode;
  let status = document.getElementById('autosaveStatus');
  let hideTimer;
  const fields = () => Array.from(left.querySelectorAll('input[id]'));
  const readValues = () => Object.fromEntries(fields().map(el => [el.id, el.value]));
  const sameValues = (a, b) => !!a && !!b && Object.keys(a).length === Object.keys(b).length &&
    Object.keys(a).every(id => Object.prototype.hasOwnProperty.call(b, id) && a[id] === b[id]);
  let lastValues;
  let result = '';
  const renderers = Object.create(null);

  function safely(fn) {
    try { fn(); } catch (error) { console.warn('[AutoSave]', error); }
  }
  function notify(message) {
    if (!status) return;
    clearTimeout(hideTimer);
    status.textContent = message;
    status.style.opacity = '1';
    hideTimer = setTimeout(() => { status.style.opacity = '0'; }, 2000);
  }
  function write() {
    try {
      localStorage.setItem(key, JSON.stringify(state));
      notify('已自動儲存');
    } catch (error) {
      notify('無法儲存資料');
      console.warn('[AutoSave] Write failed', error);
    }
  }
  // A changed input invalidates the saved result, not the visible output.
  function capture(calculated = false, force = false) {
    const values = readValues();
    const changed = !sameValues(lastValues, values);
    if (calculated) {
      const text = output.innerText;
      result = validResult(text) ? text : '';
    } else if (changed) {
      result = '';
    }
    const previous = state.pages[mode];
    const needsWrite = force || changed || state.mode !== mode ||
      (previous ? !sameValues(previous.values, values) || previous.result !== result : calculated);
    lastValues = values;
    if (!needsWrite) return;
    state.mode = mode;
    state.pages[mode] = { values, result };
    write();
  }
  function restore(m) {
    const page = state.pages[m];
    result = '';
    if (page) {
      fields().forEach(el => {
        if (typeof page.values[el.id] === 'string') el.value = page.values[el.id];
      });
      // Do not restore a result if the current form differs from its saved inputs.
      if (sameValues(page.values, readValues())) result = page.result;
    }
    output.textContent = result;
    lastValues = readValues();
  }

  // Save the current mode before its inputs are replaced by the original renderer.
  modes.forEach(m => {
    const name = 'page_' + m;
    const original = window[name];
    if (typeof original !== 'function') return;
    renderers[m] = original;
    window[name] = function (...args) {
      safely(() => capture());
      const returned = original.apply(this, args);
      mode = m;
      safely(() => { restore(m); capture(false, true); });
      return returned;
    };
  });
  // These calculators are synchronous. No observer runs during DFS.
  // The original call happens first; persistence errors cannot prevent it.
  modes.forEach(m => {
    const name = 'calculate' + (m === 'normal' ? '' : m);
    const original = window[name];
    if (typeof original !== 'function') return;
    window[name] = function (...args) {
      const returned = original.apply(this, args);
      safely(() => capture(true));
      return returned;
    };
  });

  safely(() => {
    if (mode !== 'normal' && typeof renderers[mode] === 'function') renderers[mode]();
    else if (mode !== 'normal') mode = 'normal';
    restore(mode);
  });
  function changed(e) {
    if (e.target.matches('.left input[id]')) safely(() => capture());
  }
  document.addEventListener('input', changed);
  document.addEventListener('change', changed);
  // Example buttons set .value directly, so they need a separate post-click save.
  document.addEventListener('click', e => {
    const button = e.target.closest('button');
    if (button && left.contains(button) && /^example\w*\s*\(/.test(button.getAttribute('onclick') || '')) {
      safely(() => capture());
    }
  });
  window.addEventListener('pagehide', () => safely(() => capture()));

  function clearSaved() {
    if (!window.confirm('確定清除所有職業的儲存資料？此操作無法復原。')) return;
    try {
      localStorage.removeItem(key);
    } catch (error) {
      notify('無法清除儲存資料');
      console.warn('[AutoSave] Clear failed', error);
      return;
    }
    state.pages = Object.create(null);
    state.mode = mode;
    result = '';
    // Reset the displayed form without invoking the saving page wrapper.
    if (typeof renderers[mode] === 'function') renderers[mode]();
    else fields().forEach(el => { el.value = ''; });
    output.textContent = '';
    // A later pagehide must not recreate the removed entry from an empty form.
    lastValues = readValues();
    notify('已清除所有儲存資料');
  }
  // Add a non-floating toolbar without requiring index.html changes.
  safely(() => {
    const heading = document.querySelector('.right .output-heading');
    if (!heading) return;
    const toolbar = document.createElement('div');
    toolbar.style.cssText = 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px';
    const button = document.createElement('button');
    button.id = 'autosaveClearBtn';
    button.type = 'button';
    button.textContent = '清除儲存';
    button.style.cssText = 'padding:5px 9px;border:0;border-radius:4px;background:#b5786797;color:white;cursor:pointer;font-size:12px';
    button.addEventListener('click', () => safely(clearSaved));
    if (!status) {
      status = document.createElement('span');
      status.id = 'autosaveStatus';
    }
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    status.style.cssText = 'font:12px Arial,sans-serif;color:#593e37;opacity:0;transition:opacity .25s ease;pointer-events:none';
    toolbar.append(button, status);
    heading.append(toolbar);
  });
  // Footer visibility is deliberately not stored or restored.
})();
