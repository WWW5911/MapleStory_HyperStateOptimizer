// Local-only persistence; each calculator mode has its own inputs and result.
(() => {
  const key = 'MapleStory_HyperStateOptimizer.autosave.v1';
  const modes = ['normal','DA','DS','Xenon','AR','KA'];
  const state = { mode: 'normal', pages: {}, footerHidden: false };
  try {
    const old = JSON.parse(localStorage.getItem(key) || 'null');
    if (old && typeof old === 'object') {
      if (modes.includes(old.mode)) state.mode = old.mode;
      if (old.pages && typeof old.pages === 'object') state.pages = old.pages;
      state.footerHidden = old.footerHidden === true;
    }
  } catch (_) {}
  const status = document.getElementById('autosaveStatus');
  const output = document.getElementById('output');
  const fields = () => Array.from(document.querySelectorAll('.left input[id]'));
  let mode = state.mode;
  function write() {
    try {
      localStorage.setItem(key, JSON.stringify(state));
      status.textContent = '已自動儲存（此瀏覽器）';
    } catch (_) {
      status.textContent = '無法儲存：瀏覽器可能禁止本機儲存';
    }
  }
  function capture() {
    const values = {};
    fields().forEach(el => { values[el.id] = el.value; });
    const text = output.innerText;
    state.mode = mode;
    state.pages[mode] = { values, result: /計算中|輸入有錯/.test(text) ? '' : text };
    state.footerHidden = document.querySelector('.footer').style.display === 'none';
    write();
  }
  const renderers = Object.fromEntries(modes.map(m => [m, window['page_' + m]]));
  function restore(m) {
    mode = m;
    renderers[m]();
    const page = state.pages[m];
    if (page && typeof page === 'object') {
      fields().forEach(el => {
        if (page.values && typeof page.values[el.id] === 'string') el.value = page.values[el.id];
      });
      if (typeof page.result === 'string') output.textContent = page.result;
    }
    capture();
  }
  modes.forEach(m => {
    window['page_' + m] = function () { capture(); restore(m); };
    const suffix = m === 'normal' ? '' : m;
    const exampleName = 'example' + suffix;
    const calculateName = 'calculate' + suffix;
    const example = window[exampleName], calculate = window[calculateName];
    if (typeof example === 'function') window[exampleName] = function (...args) {
      const result = example.apply(this,args);
      output.textContent = '';
      capture();
      return result;
    };
    if (typeof calculate === 'function') window[calculateName] = function (...args) {
      capture();
      try { return calculate.apply(this,args); } finally { capture(); }
    };
  });
  function changed(e) {
    if (e.target.matches('.left input[id]')) {
      output.textContent = '';
      capture();
    }
  }
  document.addEventListener('input', changed);
  document.addEventListener('change', changed);
  document.getElementById('closeFooterBtn').addEventListener('click', capture);
  window.addEventListener('pagehide', capture);
  if (state.footerHidden) document.querySelector('.footer').style.display = 'none';
  restore(mode);
})();
