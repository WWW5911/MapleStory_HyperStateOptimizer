// Local-only persistence; does not replace the calculator or example functions.
(() => {
  'use strict';
  const key = 'MapleStory_HyperStateOptimizer.autosave.v1';
  const modes = ['normal', 'DA', 'DS', 'Xenon', 'AR', 'KA'];
  const output = document.getElementById('output');
  const left = document.querySelector('.left');
  const footer = document.querySelector('.footer');
  const status = document.getElementById('autosaveStatus');
  if (!output || !left) return;
  const state = { mode: 'normal', pages: {}, footerHidden: false };
  try {
    const old = JSON.parse(localStorage.getItem(key) || 'null');
    if (old && typeof old === 'object') {
      if (modes.includes(old.mode)) state.mode = old.mode;
      if (old.pages && typeof old.pages === 'object') state.pages = old.pages;
      state.footerHidden = old.footerHidden === true;
    }
  } catch (error) { console.warn('[AutoSave] Read failed', error); }
  let mode = state.mode;
  const fields = () => Array.from(left.querySelectorAll('input[id]'));
  function safely(fn) {
    try { fn(); } catch (error) { console.warn('[AutoSave]', error); }
  }
  function capture() {
    const values = {};
    fields().forEach(el => { values[el.id] = el.value; });
    const text = output.innerText;
    state.mode = mode;
    state.pages[mode] = { values, result: /計算中|輸入有錯/.test(text) ? '' : text };
    state.footerHidden = footer ? footer.style.display === 'none' : false;
    try {
      localStorage.setItem(key, JSON.stringify(state));
      if (status) status.textContent = '已自動儲存（此瀏覽器）';
    } catch (error) {
      if (status) status.textContent = '無法儲存：瀏覽器可能禁止本機儲存';
      console.warn('[AutoSave] Write failed', error);
    }
  }
  function restore(m) {
    const page = state.pages[m];
    if (!page || typeof page !== 'object') return;
    fields().forEach(el => {
      if (page.values && typeof page.values[el.id] === 'string') el.value = page.values[el.id];
    });
    if (typeof page.result === 'string') output.textContent = page.result;
  }
  // Page renderers recreate input elements; save the old page before switching.
  const renderers = {};
  modes.forEach(m => {
    const name = 'page_' + m;
    const original = window[name];
    if (typeof original !== 'function') return;
    renderers[m] = original;
    window[name] = function (...args) {
      safely(capture);
      const result = original.apply(this, args);
      mode = m;
      safely(() => { restore(m); capture(); });
      return result;
    };
  });
  // Initialize without overwriting the saved page with the default empty form.
  safely(() => {
    if (state.footerHidden && footer) footer.style.display = 'none';
    if (mode !== 'normal' && typeof renderers[mode] === 'function') renderers[mode]();
    restore(mode);
    capture();
  });
  function changed(e) {
    if (e.target.matches('.left input[id]')) safely(() => {
      output.textContent = '';
      capture();
    });
  }
  document.addEventListener('input', changed);
  document.addEventListener('change', changed);
  // The original inline example handler runs before this bubbling listener.
  document.addEventListener('click', e => {
    const button = e.target.closest('button');
    if (button && left.contains(button) && /^example\w*\s*\(/.test(button.getAttribute('onclick') || '')) {
      safely(() => { output.textContent = ''; capture(); });
    }
  });
  // Calculations remain untouched; observe their final rendered output instead.
  new MutationObserver(() => safely(capture)).observe(output, {
    childList: true, subtree: true, characterData: true
  });
  if (footer) new MutationObserver(() => safely(capture)).observe(footer, {
    attributes: true, attributeFilter: ['style']
  });
  window.addEventListener('pagehide', () => safely(capture));
})();
