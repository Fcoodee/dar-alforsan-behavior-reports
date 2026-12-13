/* معاينة حقيقية للمنصة داخل المتصفح: خدمات Apps Script وهمية في الذاكرة (شيتات + ذاكرة مؤقتة)،
   ثم يُحمَّل Code.gs الحقيقي كما هو فوقها. بيانات افتراضية فقط، وتُحفظ في localStorage لهذه المعاينة وحدها. */
(function () {
  var LS = 'dfa_preview_v4';
  window.__DATA = {};
  try { var raw = localStorage.getItem(LS); if (raw && location.hash !== '#reset') window.__DATA = JSON.parse(raw); else if (location.hash === '#reset') localStorage.removeItem(LS); } catch (e) {}
  window.__seeded = Object.keys(window.__DATA).length > 0;
  var data = window.__DATA, sheets = {}, t = null;
  window.__persist = function () { clearTimeout(t); t = setTimeout(function () { try { localStorage.setItem(LS, JSON.stringify(data)); } catch (e) {} }, 150); };
  function Sheet(name) { this.name = name; data[name] = data[name] || []; this.d = data[name]; }
  Sheet.prototype = {
    getLastRow: function () { return this.d.length; },
    getLastColumn: function () { return this.d.reduce(function (m, r) { return Math.max(m, r.length); }, 0); },
    getRange: function (r, c, nr, nc) {
      var s = this; nr = nr || 1; nc = nc || 1;
      return {
        setValues: function (v) { v.forEach(function (row, i) { s.d[r - 1 + i] = s.d[r - 1 + i] || []; row.forEach(function (x, j) { s.d[r - 1 + i][c - 1 + j] = x; }); }); window.__persist(); return this; },
        setValue: function (v) { s.d[r - 1] = s.d[r - 1] || []; s.d[r - 1][c - 1] = v; window.__persist(); return this; },
        getValues: function () { var o = []; for (var i = 0; i < nr; i++) { var row = []; for (var j = 0; j < nc; j++) { var v = (s.d[r - 1 + i] || [])[c - 1 + j]; row.push(v === undefined || v === null ? '' : v); } o.push(row); } return o; },
        setFontWeight: function () { return this; }
      };
    },
    setFrozenRows: function () {},
    appendRow: function (row) { this.d.push(row); window.__persist(); },
    deleteRow: function (r) { this.d.splice(r - 1, 1); window.__persist(); },
    getDataRange: function () { var s = this; return { getValues: function () { var w = s.getLastColumn(); return s.d.map(function (r) { var x = r.slice(); while (x.length < w) x.push(''); return x.map(function (v) { return v === undefined || v === null ? '' : v; }); }); } }; }
  };
  var cache = {}, ex = function (k) { return Object.prototype.hasOwnProperty.call(cache, k); };
  window.CacheService = { getScriptCache: function () { return {
    get: function (k) { return ex(k) ? cache[k] : null; }, put: function (k, v) { cache[k] = v; }, remove: function (k) { delete cache[k]; },
    getAll: function (ks) { var o = {}; ks.forEach(function (k) { if (ex(k)) o[k] = cache[k]; }); return o; },
    putAll: function (o) { Object.keys(o).forEach(function (k) { cache[k] = o[k]; }); }, removeAll: function (ks) { ks.forEach(function (k) { delete cache[k]; }); } }; } };
  window.SpreadsheetApp = { getActive: function () { return {
    getSheetByName: function (n) { return sheets[n] || (data[n] ? (sheets[n] = new Sheet(n)) : null); },
    insertSheet: function (n) { return (sheets[n] = new Sheet(n)); } }; } };
  window.LockService = { getScriptLock: function () { return { waitLock: function () {}, releaseLock: function () {} }; } };
  window.Utilities = {
    getUuid: function () { return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) { var r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }); },
    formatDate: function (d) { return d.toISOString().slice(0, 10); }, DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
    computeDigest: function () { throw new Error('المعاينة تستعمل رموزاً صريحة بلا تجزئة.'); }
  };
  window.Logger = { log: function () {} };
  window.HtmlService = {};
  window.ContentService = { createTextOutput: function (t) { return { t: t, setMimeType: function () { return this; }, getContent: function () { return this.t; } }; }, MimeType: { JSON: 'json' } };
})();
