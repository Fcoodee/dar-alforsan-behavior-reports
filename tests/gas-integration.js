// اختبار تكامل: صفحة Apps Script (apps-script/Index.html) في Chromium + منطق Code.gs الحقيقي على شيت وهمي في الذاكرة.
// node tests/gas-integration.js  (بيانات افتراضية فقط)
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const out = []; const ok = (c, m) => out.push((c ? 'نجح: ' : 'فشل: ') + m);

// ───── شيت وهمي ─────
const data = {}, sheets = {};
function Sheet(name) { this.name = name; data[name] = data[name] || []; this.d = data[name]; }
Sheet.prototype = {
  getLastRow() { return this.d.length; }, getLastColumn() { return this.d.reduce((m, r) => Math.max(m, r.length), 0); },
  getRange(r, c, nr, nc) { const s = this; nr = nr || 1; nc = nc || 1; return {
    setValues(v) { v.forEach((row, i) => { s.d[r - 1 + i] = s.d[r - 1 + i] || []; row.forEach((x, j) => s.d[r - 1 + i][c - 1 + j] = x); }); return this; },
    setValue(v) { s.d[r - 1] = s.d[r - 1] || []; s.d[r - 1][c - 1] = v; return this; },
    getValues() { const o = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) row.push((s.d[r - 1 + i] || [])[c - 1 + j] ?? ''); o.push(row); } return o; },
    setFontWeight() { return this; } }; },
  setFrozenRows() {}, appendRow(row) { this.d.push(row); }, deleteRow(r) { this.d.splice(r - 1, 1); }, deleteRows(r, n) { this.d.splice(r - 1, n); },
  getDataRange() { const s = this; return { getValues() { const w = s.getLastColumn(); return s.d.map(r => { const x = r.slice(); while (x.length < w) x.push(''); return x.map(v => v === undefined ? '' : v); }); } }; }
};
const crypto = require('crypto'); const cacheMap = new Map();
global.CacheService = { getScriptCache: () => ({ get: k => cacheMap.has(k) ? cacheMap.get(k) : null, put: (k, v) => { cacheMap.set(k, v); }, remove: k => { cacheMap.delete(k); },
  getAll: ks => { const o = {}; ks.forEach(k => { if (cacheMap.has(k)) o[k] = cacheMap.get(k); }); return o; }, putAll: (o) => { Object.keys(o).forEach(k => { if (String(o[k]).length > 100000) throw new Error('value too large'); cacheMap.set(k, o[k]); }); }, removeAll: ks => { ks.forEach(k => cacheMap.delete(k)); } }) };
global.SpreadsheetApp = { getActive: () => ({ getSheetByName: n => sheets[n] || (data[n] ? (sheets[n] = new Sheet(n)) : null), insertSheet: n => sheets[n] = new Sheet(n) }) };
global.LockService = { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) };
global.Utilities = { getUuid: () => crypto.randomUUID(), formatDate: d => d.toISOString(), DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
  computeDigest: (alg, t) => Array.from(crypto.createHash('sha256').update(t, 'utf8').digest()).map(b => b > 127 ? b - 256 : b) };
const __props = {}; global.PropertiesService = { getScriptProperties: () => ({ getProperty: k => __props[k] || null, setProperty: (k, v) => { __props[k] = v; }, deleteProperty: k => { delete __props[k]; } }) };
Utilities.computeHmacSha256Signature = (v, k) => Array.from(crypto.createHmac('sha256', k).update(v, 'utf8').digest()).map(b => b > 127 ? b - 256 : b);
global.Logger = { log() {} }; global.HtmlService = { XFrameOptionsMode: { DEFAULT: 0 }, createHtmlOutput: h => ({ h, setTitle() { return this; }, addMetaTag() { return this; }, setFaviconUrl() { return this; }, setXFrameOptionsMode() { return this; } }), createHtmlOutputFromFile() { throw new Error('doGet لا يجب أن يقرأ ملف Index'); } };
global.ContentService = { createTextOutput: t => ({ t, setMimeType() { return this; }, getContent() { return this.t; } }), MimeType: { JSON: 'json' } };
eval(fs.readFileSync(path.join(root, 'apps-script', 'Code.gs'), 'utf8') + '\n;global.__apiFns={api_featuresGet,api_featuresSet,api_ticketList,api_ticketCreate,api_ticketGet,api_ticketReply,api_ticketStatus,api_requestEdit,api_editRequests,api_ackEditRequests,api_bulkTransition,listStudents_,uniG_,ctxOfRow_,girlsAccounts_,signKey_,signatures_,genderOf_,enableTestMode,disableTestMode,api_switchList,api_switchUser,api_purgeReports,api_resetPins,api_adminLogin,api_health,api_overview,api_pinList,api_auditView,api_setPin,api_resetAllPins,generatePins,resetPin_,checkSetup,setup,selfTest,api_users,api_login,api_logout,api_me,api_students,api_library,api_getReport,api_saveReport,api_transition,api_stats,api_audit,api_boot,api_getReports,api_bulkApply,api_remind,api_feed,api_markPrinted,doPost,doGet};');
global.__api = global.__apiFns;
global.__doPost = body => __apiFns.doPost({ postData: { contents: typeof body === 'string' ? body : JSON.stringify(body) } }).getContent();
__api.setup();
const DEMO = JSON.parse(fs.readFileSync(path.join(root, 'data.js'), 'utf8').match(/window\.DEMO=(\{.*\});/s)[1]);
const AR = { primary: 'ابتدائي', middle: 'متوسط', secondary: 'ثانوي' };
['primary', 'middle', 'secondary'].forEach(st => DEMO.students.filter(s => s.stage === st).slice(0, 12).forEach(s =>
  data.Students.push([s.id, 'الأهلي', AR[st], s.grade, s.section, s.name, '', 'نعم'])));
DEMO.library.forEach(l => data.Library.push([l.id, l.category, l.text, 'all', 'TRUE']));
[['موجه الابتدائي', 'موجه الابتدائي', 'الأهلي', '', '1111'], ['وكيل الابتدائي', 'وكيل الابتدائي', 'الأهلي', '', '2222'], ['وكيل المتوسط', 'وكيل المتوسط', 'الأهلي', '', '3333'],
 ['مدير المدرسة', 'مدير المدرسة', 'الكل', 'الكل', '482916'], ['مدير النظام', 'مدير النظام', 'الكل', 'الكل', '864209']].forEach(r => data.Staff.push([...r, 'نعم', '', '']));
[['موجهة الابتدائي - الصالحية بنات', 'موجهة', 'الأهلي', 'الابتدائي', '7777', 'نعم', '', '', 'الصالحية بنات'], ['مديرة المدرسة - الصالحية بنات', 'مديرة المدرسة', 'الكل', 'الكل', '593027', 'نعم', '', '', 'الصالحية بنات']].forEach(r => data.Staff.push(r));
[1, 2, 3].forEach(n => data.Students.push(['SLH-P-000' + n, 'الأهلي', 'ابتدائي', 'الأول الابتدائي', 'أ', (n === 3 ? 'طالب اختبار 3' : 'طالبة اختبار ' + n), '', 'نعم', 'الصالحية بنات', n === 3 ? 'بنين' : '']));
data.Library.push(['S-1-F', 'strength', 'تلتزم بتعليمات المعلمة داخل الفصل.', 'all', 'TRUE', 'ar', 'f'], ['I-1-F', 'improve', 'تحتاج إلى تعزيز التركيز أثناء الشرح.', 'all', 'TRUE', 'ar', 'f'], ['R-3-F', 'recommend', 'تنمية مهارات التواصل والحوار الإيجابي', 'all', 'TRUE', 'ar', 'f']);

const chk = __api.checkSetup();
ok(!chk.some(l => l.startsWith('راجع')), 'checkSetup: لا بنود «راجع» على بيانات سليمة');
ok(chk.some(l => l.startsWith('تنبيه')), 'checkSetup: ينبّه إلى مرحلة بلا موجه/وكيل أو رمز صريح');
ok(!chk.join(' ').includes('1111'), 'checkSetup لا يطبع الرموز');
const st = __api.selfTest(); ok(st.some(l => l.includes('التطبيق الجماعي مع التأكيد')) && st.some(l => l.includes('getReports')) && st.some(l => l.includes('api_boot')), 'selfTest: نُفّذت فحوص التطبيق الجماعي وgetReports وapi_boot كلها (' + st.length + ' سطراً)'); ok(Array.isArray(st) && st.length > 20 && !st.some(l => /^(فشل|خطأ)/.test(l)), 'selfTest على Code.gs: بلا فشل ' + (Array.isArray(st) ? st.filter(l => /^(فشل|خطأ)/.test(l)).join(' | ') : typeof st));
// السلامة بنات: الصفوف المختلطة بمسميات المصدر كما هي (روضة + 1–3 بكل الأقسام)، ولا يُعتدّ بالجنس خارجها
{ const g = (grade, gender) => __api.genderOf_({ branch: 'السلامة بنات', grade, gender }, { gender: 'f' });
  const mixedOk = ['تمهيدي', 'تمهيدي دبلوما', 'تدخل مبكر', 'روضة ثاني 1', 'روضة أول', 'روضة اول', 'روضة ثاني', 'KG 3', 'الأول الابتدائية', 'الثاني الابتدائية', 'الثالث الابتدائية', 'اولى ابتدائي', 'ثاني ابتدائي', 'ثالث ابتدائي', '1 Grade', 'Grade 2', 'Grade 3'].every(x => g(x, 'بنين') === 'm' && g(x, '') === 'f');
  const strict = ['الرابع الابتدائية', 'الخامس الابتدائية', 'رابع ابتدائي', 'Grade 4', '10 Grade', 'الأول المتوسطة', 'مستوي اول الثانوية'].every(x => g(x, 'بنين') === 'f');
  ok(mixedOk && strict, 'السلامة بنات: الصفوف المختلطة (روضة وصفوف 1–3 بكل المسميات) والباقي بصيغة المؤنث'); }
const PINS = { b: '1448', g: '1449' };
const PW = { 'موجه الابتدائي': '1111', 'وكيل الابتدائي': '2222', 'وكيل المتوسط': '3333', 'مدير المدرسة': '482916', 'مدير النظام': '864209', 'موجهة الابتدائي - الصالحية بنات': '7777', 'مديرة المدرسة - الصالحية بنات': '593027' };
const enterPin = async (pg, pin) => { await pg.waitForSelector('.pinp'); for (const d of (/^\d+$/.test(pin) ? pin : '9999')) await pg.click('.pinp [data-k="' + d + '"]'); await pg.click('.pinp .pkc'); };
const userIn = async (pg, user, pin) => { await pg.selectOption('#gu', user); await enterPin(pg, pin || PW[user]); };
const secIn = async (pg, sec) => { await pg.click('.sec-card[data-sec=' + sec + ']'); await pg.waitForSelector('.pinp'); for (const d of PINS[sec]) await pg.click('.pinp [data-k="' + d + '"]'); await pg.waitForSelector('.pinp', { state: 'detached' }); };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } });
  await ctx.addInitScript(() => { new MutationObserver(() => { if (window.__keepFold) return; document.querySelectorAll('details.fd:not([open])').forEach(d => d.setAttribute('open', '')); }).observe(document, { childList: true, subtree: true }); });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.exposeFunction('__call', (fn, args) => { try { return { v: JSON.parse(JSON.stringify(__api[fn](...args) ?? null)) }; } catch (e) { return { e: e.message }; } });
  await p.addInitScript(t => { window.ACCESS_TXT = t; }, fs.readFileSync(path.join(root, 'access.txt'), 'utf8'));
  await p.addInitScript(() => {
    const mk = (ok, fail) => new Proxy({}, { get: (_, k) => k === 'withSuccessHandler' ? f => mk(f, fail) : k === 'withFailureHandler' ? f => mk(ok, f)
      : (...a) => { window.__call(k, a).then(r => r.e !== undefined ? fail && fail({ message: r.e }) : ok && ok(r.v)); } });
    window.google = { script: { run: mk(() => {}, () => {}) } };
  });
  const login = async (user, pin) => {
    await p.goto('file://' + path.join(root, 'apps-script', 'Index.html'));
    await p.evaluate(() => sessionStorage.clear()); await p.reload();
    await p.waitForSelector('.sec-card'); ok((await p.$$('.ymh .tg')).length === 3 && (await p.$eval('.ymh img', e => /yamal_alez\.png$/.test(e.getAttribute('src')))) && /يامال العز نردّدها/.test(await p.textContent('.ymh')), 'صفحة الهبوط: شعار يامال العز والعبارة والوسوم الثلاثة'); await secIn(p, 'b'); await p.waitForSelector('#gu'); await userIn(p, user, pin); await p.waitForTimeout(700);
  };

  await p.goto('file://' + path.join(root, 'apps-script', 'Index.html')); await p.waitForSelector('.sec-card');
  ok((await p.$$('.sec-card')).length === 2 && (await p.textContent('.land')).includes('مكتبة عبارات معتمدة') && (await p.textContent('.land')).includes('منصة تقارير الأداء السلوكي') && (await p.$$('.steps li')).length === 4 && (await p.$$('#gu')).length === 0, 'صفحة الهبوط: تعريف بالمنصة وبطاقتان (بنات/بنين) قبل الدخول');
  // قفل رمز القسم: رمز خاطئ يُرفض، وصحيح يفتح، والبنات رمزها مختلف
  await p.click('.sec-card[data-sec=b]'); await p.waitForSelector('.pinp');
  for (const d of '1449') await p.click('.pinp [data-k="' + d + '"]'); await p.click('.pinp .pkc'); await p.waitForTimeout(700);
  ok((await p.textContent('.pine')).includes('غير صحيح') && (await p.$('#gu')) === null, 'رمز قسم البنين: رمز البنات يُرفض');
  await p.keyboard.press('Escape'); await p.waitForSelector('.pinp', { state: 'detached' });
  await p.click('.sec-card[data-sec=g]'); await p.waitForSelector('.pinp'); for (const d of '1449') await p.keyboard.press(d); await p.waitForSelector('#gb', { timeout: 5000 }).catch(() => {});
  ok((await p.$('#gb')) !== null || (await p.$('#gu')) !== null, 'رمز قسم البنات 1449 يفتح القسم (لوحة المفاتيح)');
  ok((await p.$$('.ymz .tg')).length === 3 && (await p.$eval('.ymz img', e => /yamal_alez\.png$/.test(e.getAttribute('src')))) && (await p.$$eval('.ymz .tg', e => e.every(x => x.target === '_blank' && /noopener/.test(x.rel) && /^https:\/\/x\.com\/hashtag\//.test(x.href)))) && /يامال العز نردّدها/.test(await p.textContent('.ymz')), 'صفحة الدخول: شعار يامال العز والعبارة والوسوم الثلاثة (روابط خارجية آمنة)');
  await p.click('#gback'); await p.waitForSelector('.sec-card');
  // مدير النظام من لوحة الهبوط: رمز سداسي بجانب 1448/1449
  const adminKeys = async (code) => { await p.waitForSelector('.pinp'); for (const d of code) await p.click('.pinp [data-k="' + d + '"]'); await p.click('.pinp .pkc'); };
  await p.click('.sec-card[data-sec=b]'); await adminKeys('654321'); await p.waitForTimeout(900);
  ok((await p.textContent('.pine')).includes('غير صحيح') && await p.$('.hero') === null, 'لوحة الهبوط: رمز سداسي خاطئ لا يفتح الإدارة ولا يكشف أنه رمز إدارة');
  await p.keyboard.press('Escape'); await p.waitForSelector('.pinp', { state: 'detached' });
  await p.click('.sec-card[data-sec=b]'); await adminKeys('864209'); await p.waitForSelector('.hero', { timeout: 15000 });
  ok(await p.evaluate(() => S.user.role === 'admin') && await p.$('.admp') !== null, 'لوحة الهبوط: 864209 يدخل مدير النظام مباشرة إلى لوحة التحكم');
  { await p.evaluate(() => { window.__keepFold = 1; document.querySelectorAll('details.fd').forEach(d => d.removeAttribute('open')); FOLD.adm = FOLD.mon = FOLD.maint = false; render(); });
    const f = await p.evaluate(() => [...document.querySelectorAll('details.fd')].map(d => ({ k: d.dataset.fold, open: d.open, bg: getComputedStyle(d.querySelector('summary')).backgroundColor })));
    ok(f.length === 3 && f.every(x => !x.open) && new Set(f.map(x => x.bg)).size === 3, 'الأقسام الثلاثة (متابعة الإصدار، لوحة مدير النظام، ملاحظات الصيانة) مطوية افتراضياً وكلٌّ بلون مميّز');
    await p.click('details[data-fold=adm] > summary'); await p.waitForTimeout(150); await p.click('[data-asec=all]'); await p.waitForTimeout(500);
    ok(await p.evaluate(() => document.querySelector('details[data-fold=adm]').open && !document.querySelector('details[data-fold=mon]').open), 'فتح قسم يبقى مفتوحاً بعد إعادة الرسم دون فتح البقية');
    await p.evaluate(() => { delete window.__keepFold; }); }
  await p.click('[data-asec=g]'); await p.waitForTimeout(600);
  ok(await p.evaluate(() => S.students.length > 0 && S.students.every(x => ['salihiyah-g', 'salamah-g'].includes(x.branch))), 'تبديل القسم من الداخل: البنات فقط');
  await p.click('[data-asec=all]'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => S.students.length === S.allStudents.length), 'تبديل القسم: الكل');
  await p.click('#t-health'); await p.waitForFunction(() => document.querySelector('#hres').textContent.length > 3 && !/جاري/.test(document.querySelector('#hres').textContent), null, { timeout: 15000 });
  ok(!/\d{6}/.test(await p.textContent('#hres')), 'صحة النظام: تُعرض ولا تكشف رموزاً');
  ok(data.Audit.some(r => r.includes('ADMIN_LOGIN')), 'التدقيق: ADMIN_LOGIN');
  await p.click('#logout'); await p.waitForSelector('.sec-card');
  // الضغطة المطوّلة على الشعار
  await p.dispatchEvent('.llogo', 'pointerdown'); await p.waitForSelector('.pinp', { timeout: 4000 });
  ok((await p.getAttribute('.pinbx', 'aria-label')) === 'رمز الإدارة', 'ضغطة مطوّلة على الشعار تفتح لوحة رمز الإدارة');
  await adminKeys('864209'); await p.waitForSelector('.admp', { timeout: 15000 });
  ok(await p.evaluate(() => S.user.role === 'admin'), 'ضغطة الشعار + الرمز: دخول مدير النظام');
  await p.click('#logout'); await p.waitForSelector('.sec-card');
  // مدير/مديرة المدرسة من لوحة الهبوط: يدخل من قسمه فقط
  await p.click('.sec-card[data-sec=g]'); await adminKeys('482916'); await p.waitForTimeout(900);
  ok((await p.textContent('.pine')).includes('غير صحيح') && await p.$('.hero') === null, 'الهبوط: رمز مدير البنين في قسم البنات مرفوض (برسالة عامة)');
  await p.keyboard.press('Escape'); await p.waitForSelector('.pinp', { state: 'detached' });
  await p.click('.sec-card[data-sec=b]'); await adminKeys('482916'); await p.waitForSelector('.hero', { timeout: 15000 });
  ok(await p.evaluate(() => S.user.role === 'principal' && S.students.length > 0 && S.students.every(x => x.branch === 'salamah-b')), 'الهبوط: رمز مدير المدرسة في قسم البنين يفتح لوحته (فرعه فقط)');
  ok(await p.evaluate(() => S.exp > Date.now() && S.exp - Date.now() <= 3600e3) && await p.$('#sessT') !== null, 'عدّاد الجلسة يظهر ومدة المدير ساعة فقط');
  ok(data.Audit.some(r => r.includes('LANDING_LOGIN')), 'التدقيق: LANDING_LOGIN');
  await p.click('#logout'); await p.waitForSelector('.sec-card');
  await p.click('.sec-card[data-sec=g]'); await adminKeys('593027'); await p.waitForSelector('.hero', { timeout: 15000 });
  ok(await p.evaluate(() => S.user.role === 'principal' && S.students.length > 0 && S.students.every(x => x.branch === 'salihiyah-g')), 'الهبوط: مديرة الصالحية بنات تدخل من قسم البنات فرعها فقط');
  await p.click('#logout'); await p.waitForSelector('.sec-card');
  await p.dispatchEvent('.llogo', 'pointerdown'); await p.waitForSelector('.pinp', { timeout: 4000 }); await adminKeys('482916'); await p.waitForTimeout(900);
  ok((await p.textContent('.pine')).includes('غير صحيح'), 'الضغطة المطوّلة على الشعار: لمدير النظام فقط (رمز المدير يُرفض)');
  await p.keyboard.press('Escape');
  { const AD = __api.api_login('مدير النظام', '864209').token; let e1 = '', e2 = '', e3 = '';
    try { __api.api_setPin(AD, 'مدير المدرسة', '1234'); } catch (e) { e1 = e.message; }
    try { __api.api_setPin(AD, 'مدير المدرسة', '593027'); } catch (e) { e2 = e.message; }
    try { __api.api_setPin(AD, 'مدير المدرسة', '864209'); } catch (e) { e3 = e.message; }
    ok(/6 أرقام/.test(e1) && /مستخدم لحساب آخر/.test(e2) && /مستخدم لحساب آخر/.test(e3), 'رمز المدير: 6 أرقام فأكثر وفريد بين الحسابات');
    ok(__api.api_login('موجه الابتدائي', '1111').user.ttl === 21600 && __api.api_login('مدير المدرسة', '482916').user.ttl === 3600, 'مدة الجلسة بحسب الدور: الموجه 6 ساعات، المدير ساعة'); }
  { const AD = __api.api_login('مدير النظام', '864209').token, PR = __api.api_login('مدير المدرسة', '482916').token;
    const LP0 = __api.api_switchList(PR), LA0 = __api.api_switchList(AD);
    ok(LA0.some(x => x.role === 'principal') && __api.api_boot(AD).user.test.always === true && __api.api_boot(PR).user.test.always === true && LP0.length > 1 && LP0.every(x => x.self || ['counselor', 'deputy'].includes(x.role)) && !LP0.some(x => x.username === 'مدير النظام'), 'تبديل دائم دون وضع الاختبار: مدير النظام لكل الحسابات، والمدير لموجهي/وكلاء فرعه فقط');
    __api.enableTestMode(1);
    const L = __api.api_switchList(AD); ok(L.some(x => x.username === 'موجه الابتدائي') && L.some(x => x.role === 'principal'), 'وضع الاختبار: مدير النظام يرى كل الحسابات');
    const LP = __api.api_switchList(PR); ok(LP.length > 1 && LP.every(x => x.self || ['counselor', 'deputy'].includes(x.role)) && !LP.some(x => x.username === 'مدير النظام'), 'وضع الاختبار: المدير يرى موجهي/وكلاء فرعه فقط');
    const sw = __api.api_switchUser(AD, 'موجه الابتدائي'); ok(sw.user.role === 'counselor' && __api.api_boot(sw.token).user.username === 'موجه الابتدائي', 'التبديل بلا رمز يفتح جلسة الحساب');
    ok(__api.api_boot(sw.token).user.test.canSwitch === true && __api.api_switchList(sw.token).length === L.length, 'الجلسة المبدَّلة تحتفظ بصلاحية التبديل (الأصل)');
    ok(__api.api_switchUser(sw.token, 'مدير النظام').user.role === 'admin', 'العودة لحساب الأصل بلا رمز');
    let e1 = ''; try { __api.api_switchUser(PR, 'مدير النظام'); } catch (e) { e1 = e.message; } ok(/خارج صلاحيتك/.test(e1), 'المدير لا يتبدّل إلى مدير النظام');
    let e2 = ''; try { __api.api_switchUser(__api.api_login('موجه الابتدائي', '1111').token, 'مدير المدرسة'); } catch (e) { e2 = e.message; } ok(/غير مصرّح/.test(e2), 'الموجه لا يملك التبديل');
    ok(data.Audit.some(r => r.includes('SWITCH_USER')), 'التدقيق: SWITCH_USER');
    ok(__api.checkSetup().some(l => l.startsWith('تنبيه') && l.includes('وضع الاختبار')), 'checkSetup ينبّه إلى وضع الاختبار المفعّل');
    __api.disableTestMode(); ok(__api.api_switchList(PR).length > 1, 'تعطيل وضع الاختبار لا يلغي التبديل الدائم للمدير'); }
  __api.enableTestMode(1);
  await p.click('.sec-card[data-sec=b]'); await adminKeys('864209'); await p.waitForSelector('#tswSel', { timeout: 15000 });
  await p.selectOption('#tswSel', 'موجه الابتدائي'); await p.waitForFunction(() => S.user && S.user.role === 'counselor', null, { timeout: 15000 }); await p.waitForTimeout(500);
  ok(await p.evaluate(() => S.user.username === 'موجه الابتدائي') && await p.$('#tswSel') !== null && await p.$('.navb') !== null, 'وضع الاختبار (واجهة): مدير النظام يبدّل إلى الموجه بلا رمز ويبقى المبدّل ظاهراً');
  await p.selectOption('#tswSel', 'مدير النظام'); await p.waitForFunction(() => S.user && S.user.role === 'admin', null, { timeout: 15000 });
  ok(true, 'وضع الاختبار (واجهة): العودة لمدير النظام');
  await p.click('#logout'); await p.waitForSelector('.sec-card'); __api.disableTestMode();
  await p.dispatchEvent('.llogo', 'pointerdown'); await p.dispatchEvent('.llogo', 'pointerup'); await p.waitForTimeout(1800);
  ok(await p.$('.pinp') === null, 'ضغطة قصيرة على الشعار لا تفعل شيئاً');
  await secIn(p, 'b'); await p.waitForSelector('#gu');

  const names = await p.$$eval('#gu option', e => e.map(x => x.textContent));
  ok(names.join('|') === 'موجه الابتدائي|وكيل الابتدائي|وكيل المتوسط|مدير المدرسة|مدير النظام', 'قائمة فرع السلامة بنين / الأهلي: الأدوار فقط (بلا رموز) من الحسابات الفعلية');
  ok((await p.$$('.dl img')).length === 3 && (await p.$$eval('#gd option', e => e.map(x => x.textContent))).join('|') === 'التعليم الأهلي|التعليم الدولي (الدبلوما)|التربية الخاصة' && (await p.$$eval('#gb option', e => e.map(x => x.textContent))).join('|') === 'فرع السلامة بنين', 'ثلاثة شعارات مسارات؛ قسم البنين: فرع السلامة فقط');
  await p.selectOption('#gd', 'diploma');
  ok((await p.$$eval('#gu option', e => e.map(x => x.value))).join('|') === 'مدير المدرسة|مدير النظام', 'مسار الدبلوما (بلا حسابات بعد): المدير والمهندس فقط');
  ok((await p.textContent('#lerr')).includes('قيد عمليات تهيئة قواعد البيانات'), 'دور قسم غير مهيّأ: رسالة قيد التهيئة');
  await p.click('#lf button'); await p.waitForTimeout(300);
  await p.keyboard.press('Escape'); await p.evaluate(() => document.querySelectorAll('.pinov').forEach(x => x.remove())); await p.waitForTimeout(200);
  ok(await p.$('.hero') === null, 'لا دخول إلى قسم غير مهيّأ');
  await p.click('.dl[data-d=special]');
  ok(await p.inputValue('#gd') === 'special' && (await p.$$eval('#gu option', e => e.length)) === 2, 'النقر على شعار المسار يختاره');
  await p.selectOption('#gu', 'مدير المدرسة'); await p.waitForSelector('.pinp');
  ok((await p.textContent('#lerr')) === '', 'المدير متاح في كل قسم ويطلب رمزاً (لوحة PIN)'); await p.keyboard.press('Escape');
  ok(await p.evaluate(() => { const t = ['10 Grade', 'Grade 2', '1 Grade', 'روضة ثاني', 'تمهيدي', 'ثالث ابتدائي', 'اولى ابتدائي', 'مستوي ثاني الثانوية مسار صحة', 'مستوي اول الثانوية'].map(gradeRank); return t[0] === 10 && t[1] === 2 && t[2] === 1 && t[3] === 2 && t[4] === 0 && t[5] === 3 && t[6] === 1 && t[7] === 2 && t[8] === 1; }), 'ترتيب الصفوف: رقم الصف من مسمى المصدر («1 Grade» قبل «10 Grade»)');
  // قسم البنات: الصالحية فعّال، والسلامة «قريباً» (معطّل)
  await p.click('#gback'); await p.waitForSelector('.sec-card'); await secIn(p, 'g'); await p.waitForSelector('#gb');
  ok((await p.$$eval('#gb option', e => e.map(x => x.textContent + (x.disabled ? '#off' : '')))).join('|') === 'فرع الصالحية بنات|فرع السلامة بنات', 'قسم البنات: فرعا الصالحية والسلامة فعّالان');
  ok(await p.inputValue('#gb') === 'salihiyah-g' && (await p.$$eval('#gd option', e => e.map(x => x.value))).join() === 'ahli', 'فرع الصالحية: مسار أهلي فقط');
  ok((await p.$$eval('#gu option', e => e.map(x => x.value))).join('|') === 'موجهة الابتدائي - الصالحية بنات|مدير النظام|مديرة المدرسة - الصالحية بنات', 'فرع الصالحية: الموجهة ومديرة الفرع والمهندس');
  // دخول موجهة فرع الصالحية بنات: تقرير بالمؤنث وتوقيعات الفرع
  await userIn(p, 'موجهة الابتدائي - الصالحية بنات'); await p.waitForSelector('.hero');
  ok((await p.textContent('.hero .sub2')).includes('فرع الصالحية بنات') && (await p.$$eval('[data-stu]', e => e.length)) === 3, 'موجهة الصالحية: ترى طالبات فرعها فقط، والترويسة تذكر الفرع');
  await p.click('[data-stu] >> nth=0'); await p.waitForTimeout(600);
  const girlSheet = await p.textContent('.sheet'), girlOpts = await p.textContent('.opts');
  ok(girlSheet.includes('الصالحية - مسار التعليم الأهلي - بنات') && girlSheet.includes('ابنتنا') && girlSheet.includes('الطالبة') && girlSheet.includes('الموجهة الطلابية') && !girlSheet.includes('وكيلة') && girlSheet.includes('مديرة مدارس البنات') && !girlSheet.includes('أحمد كمال') && !/ابننا/.test(girlSheet), 'تقرير الطالبة بصياغة المؤنث وتوقيعاتها (بلا أسماء بنين)');
  ok(girlOpts.includes('تلتزم بتعليمات المعلمة') && !girlOpts.includes('يلتزم بتعليمات المعلم داخل'), 'مكتبة العبارات المؤنثة للطالبات');
  await p.evaluate(async () => { await pick(S.students[0].id); await toggle('strength', S.lib.find(l => l.category === 'strength').text); await toggle('improve', S.lib.find(l => l.category === 'improve').text); await toggle('recommend', S.lib.find(l => l.category === 'recommend').text); });
  ok((await p.textContent('[data-go=SUBMITTED]')).includes('لمديرة المدرسة'), 'الصالحية بنات: زر الإرسال يشير لمديرة المدرسة لا للوكيلة');
  await p.click('[data-go=SUBMITTED]'); await p.waitForTimeout(600);
  ok((await p.textContent('.badge.b-REVIEWED')) === 'بانتظار المدير' && (await p.$('.badge.b-SUBMITTED')) === null, 'الصالحية بنات: لا وكيلة، الإرسال ينتقل مباشرة لمديرة المدرسة للاعتماد');
  ok((await p.getAttribute('[data-stu].k-REVIEWED', 'title')).includes('أُرسل لمديرة المدرسة') && (await p.textContent('.c2 .why')).startsWith('ℹ'), 'تفسير الحالة للموجهة (الصالحية): تلميح على القائمة وسطر تفسير في التقرير');
  ok((await p.textContent('.dwh')).includes('بانتظار المديرة') && (await p.textContent('.dwh')).includes('إرسالها لمديرة المدرسة للاعتماد'), 'لوحة الصالحية: شرح الحالات بالمؤنث');
  { const th = await p.$$eval('.dash thead th', e => e.map(x => x.textContent)); ok(th.includes('بانتظار المديرة') && !th.includes('بانتظار الوكيلة') && !th.some(x => /الوكيل/.test(x)) && th.includes('مسودة (لم تُرسل)'), 'لوحة الصالحية: «بانتظار المديرة» بلا عمود وكيل، والمسودة موضَّحة'); }
  await p.click('[data-stu] >> nth=2'); await p.waitForTimeout(600);
  const mixSheet = await p.textContent('.sheet'), mixOpts = await p.textContent('.opts');
  ok(!(/ابنتنا/.test(mixSheet)) && mixSheet.includes('ابننا') && mixSheet.includes('الموجهة الطلابية') && mixSheet.includes('الصالحية - مسار التعليم الأهلي - بنات') && mixOpts.includes('يلتزم بتعليمات المعلم') && (await p.$$eval('.gx', e => e.length)) === 1, 'الصالحية المختلطة: الطالب (بنين) بصياغة المذكر، والتوقيعات بحسب الفرع (موجهة)، وشارة «بنين» في القائمة');
  await p.click('#logout'); await p.waitForSelector('.sec-card'); ok((await p.$$('#gu')).length === 0, 'تسجيل الخروج يعيد إلى صفحة الهبوط'); await secIn(p, 'b'); await p.waitForSelector('#gu');
  await p.selectOption('#gd', 'ahli');
  await p.selectOption('#gd', 'ahli');
  ok(!/(?<![\d(_])1111(?![\d)])/.test(await p.content()) && !(await p.content()).includes('864209'), 'الرموز لا تظهر في الصفحة');
  await login('مدير المدرسة', 'خطأ');
  ok((await p.textContent('.pine')).includes('رمز العبور خاطئ') && (await p.textContent('.pine')).includes('مدير المدرسة أو مدير النظام') && await p.$('.hero') === null, 'رمز العبور الخاطئ: رسالة التواصل مع مدير المدرسة/النظام ولا تُعرض بيانات'); await p.keyboard.press('Escape');
  await p.selectOption('#gu', 'موجه الابتدائي'); await p.waitForSelector('.pinp'); ok(await p.isVisible('.pinp') && (await p.$('#gp')) === null, 'الموجه: تظهر لوحة PIN عند اختيار الدور'); await p.keyboard.press('Escape');
  await p.selectOption('#gu', 'مدير النظام'); await p.waitForSelector('.pinp'); ok(await p.isVisible('.pinp'), 'مدير النظام: تظهر لوحة PIN'); await p.keyboard.press('Escape');
  ok((await p.textContent('#ticker')).includes('تم اختبار اتصال قاعدة بيانات القسم الأهلي لجميع المراحل بنجاح') && (await p.evaluate(() => getComputedStyle(document.getElementById('tkt')).animationName)) === 'tkmove', 'شريط التحديثات في بيئة Apps Script: يتضمن التحديثات ومتحرك');
  await p.selectOption('#gu', 'مدير المدرسة');
  for (let i = 0; i < 5; i++) { await enterPin(p, '90' + i + '0'); await p.waitForTimeout(250); }
  await enterPin(p, '482916'); await p.waitForTimeout(400);
  ok((await p.textContent('.pine')).includes('محاولات كثيرة'), 'قفل بعد 5 محاولات خاطئة حتى مع الرمز الصحيح'); await p.keyboard.press('Escape');
  cacheMap.clear();

  await login('موجه الابتدائي', ''); await p.waitForSelector('.hero');
  const shAr = await p.evaluate(() => sheetHtml('طالب', [], 'الثالث الابتدائي أ', 'الأهلي', 'primary'));
  const shEn = await p.evaluate(() => sheetHtml('Anas Ahmed', [{ category: 'strength', text: 'Participates actively during lessons.' }], 'Grade 3', 'الدبلوما الأمريكية', 'primary'));
  const shSp = await p.evaluate(() => sheetHtml('طالب', [], 'الرابع الابتدائي فصل المجد', 'التربية الخاصة', 'primary'));
  ok(shAr.includes('شريكنا ولي أمر الطالب') && shAr.includes('dir="rtl"') && !shAr.includes('dlogo'), 'تقرير الأهلي: عربي RTL بلا شعار قسم إضافي');
  ok(shEn.includes('Dear Parent/Guardian') && shEn.includes('Positive Aspects') && shEn.includes('Recommendations') && shEn.includes('dir="ltr"') && shEn.includes('logo_diploma.png') && !/[\u0600-\u06FF]/.test(shEn.replace(/<[^>]*>/g, '')), 'تقرير الدبلوما: مترجم بالكامل إلى الإنجليزية LTR مع شعار القسم');
  const opt = await p.evaluate(() => { const b = { l: S.lib, c: S.cur, s: S.students }; S.students = [{ id: 'X', name: 'A', class: 'Grade 3', department: 'الدبلوما الأمريكية', stage: 'primary', status: 'NONE' }]; S.cur = 'X'; S.lib = [{ category: 'strength', text: 'Participates actively.' }, { category: 'strength', text: 'يشارك بفاعلية' }]; const h = optsHtml('strength') + '||' + heroDeptLogo(); S.lib = b.l; S.cur = b.c; S.students = b.s; return h; });
  ok(opt.includes('Participates actively.') && !opt.includes('يشارك بفاعلية') && opt.includes('logo_diploma.png'), 'طالب الدبلوما: خيارات العبارات الإنجليزية تظهر (حتى لو لم يعد الخادم lang) وشعار القسم في الترويسة');
  ok(shAr.replace(/<[^>]+>/g, '').includes('تقرير الأداء السلوكي - الفترة الأولى - الفصل الدراسي الأول 1448-1449هـ / 2026-2027م') && shAr.includes('السلامة - مسار التعليم الأهلي - بنين') && !shAr.includes('بتاريخ:') && shAr.includes('يسعدنا أن نتوجه إليكم') && !shAr.includes('في ختام رحلة'), 'العنوان بلا سطر تاريخ، والمقدمة تبدأ بـ«يسعدنا أن نتوجه إليكم»');
  const gl = await p.evaluate(() => { const b = { l: S.lib, c: S.cur, s: S.students, u: S.user }; S.students = [{ id: 'X', name: 'A', class: 'Grade 3', department: 'الدبلوما الأمريكية', stage: 'primary', status: 'NONE', gender: 'm' }]; S.cur = 'X'; S.items = [];
    S.lib = [{ id: 'S-1', category: 'strength', text: 'يلتزم بالتعليمات.', lang: 'ar', gender: 'm' }, { id: 'S-1-EN', category: 'strength', text: 'Follows instructions.', lang: 'en', gender: 'm' }, { id: 'S-1-F', category: 'strength', text: 'تلتزم بالتعليمات.', lang: 'ar', gender: 'f' }, { id: 'EN-F-S-x-1', category: 'strength', text: 'Follows instructions.', lang: 'en', gender: 'f' }];
    S.user = Object.assign({}, S.user, { role: 'classlead' }); const a = optsHtml('strength'); S.user = Object.assign({}, S.user, { role: 'counselor' }); const c = optsHtml('strength'); S.lib = b.l; S.cur = b.c; S.students = b.s; S.user = b.u; return [a, c]; });
  ok(gl[0].includes('class="oe"') && gl[0].includes('Follows instructions.') && gl[0].includes('يلتزم بالتعليمات.') && !gl[0].includes('تلتزم') && !gl[1].includes('class="oa"'), 'رائد الفصل: كل عبارة إنجليزية وتحتها ترجمتها العربية (بصيغة المذكر)، وبقية الأدوار بلا ترجمة');
  const mob = await p.evaluate(() => { let wrote = '', closed = false; const fake = { document: { open() {}, write(h) { wrote = h; }, close() {} }, focus() {}, close() { closed = true; } }; const old = window.open, ua = Object.getOwnPropertyDescriptor(Navigator.prototype, 'userAgent');
    window.open = () => fake; Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148', configurable: true });
    const t = isTouchDev(), w = prepWin(); printSheets('<div class="sheet">X</div>', w); const out = { t, w: w === fake, wrote };
    delete navigator.userAgent; window.open = old; out.desk = isTouchDev(); out.deskWin = prepWin(); return out; });
  ok(mob.t && mob.w && mob.wrote.includes('width=794') && mob.wrote.includes('class="sheet"') && mob.wrote.includes('window.print()') && !mob.desk && mob.deskWin === null, 'الطباعة على الجوال/اللوحي: نافذة مستقلة بعرض A4 ثابت (794) وزر طباعة، وسطح المكتب على الطباعة المباشرة');
  // اسما موجهة/وكيلة الروضة بالإنجليزية (v12.1.78): للتقرير الإنجليزي فقط، والعربي يبقى بالعربي
  const sgEn = await p.evaluate(() => { const strip = h => h.replace(/<[^>]+>/g, ' '), it = [{ category: 'strength', text: 'x' }], u = S.user, old = u.signatures; const kc = signKey('salamah-g', 'الأهلي', 'kg', 'الموجه'), kd = signKey('salamah-g', 'الأهلي', 'kg', 'الوكيل');
    u.signatures = Object.assign({}, old, { [kc]: 'أ. موجهة', [kd]: 'أ. وكيلة', [kc + ' (EN)']: 'Ms. C', [kd + ' (EN)']: 'Ms. D' });
    const en = strip(sheetHtml('A', it, 'KG3', 'الأهلي|EN', 'kg', 'f', 'salamah-g', 'APPROVED')), ar = strip(sheetHtml('A', it, 'تمهيدي', 'الأهلي', 'kg', 'f', 'salamah-g', 'APPROVED'));
    u.signatures = Object.assign({}, old, { [kc]: 'أ. موجهة', [kd]: 'أ. وكيلة', [kc + ' (EN)']: '', [kd + ' (EN)']: '' }); const fb = strip(sheetHtml('A', it, 'KG3', 'الأهلي|EN', 'kg', 'f', 'salamah-g', 'APPROVED')); u.signatures = old; return [en, ar, fb]; });
  ok(/Ms\. C/.test(sgEn[0]) && /Ms\. D/.test(sgEn[0]) && !/أ\. موجهة/.test(sgEn[0]) && /أ\. موجهة/.test(sgEn[1]) && !/Ms\. C/.test(sgEn[1]) && /أ\. موجهة/.test(sgEn[2]), 'روضة بنات: التقرير الإنجليزي يأخذ اسم (EN) للموجهة والوكيلة، والعربي بالعربي، والرجوع للعربي إن خلا (EN)');
  const kgH = await p.evaluate(() => { const strip = h => h.replace(/<[^>]+>/g, ''), it = [{ category: 'strength', text: 'x' }]; return [strip(sheetHtml('A', it, 'KG 3', 'الأهلي', 'kg', 'f', 'salamah-g', 'DRAFT')), strip(sheetHtml('A', it, 'KG 3', 'الدبلوما الأمريكية', 'kg', 'f', 'salamah-g', 'DRAFT')), strip(sheetHtml('A', it, 'Grade 3', 'الدبلوما الأمريكية', 'primary', 'f', 'salamah-g', 'DRAFT')), strip(sheetHtml('A', it, 'ثالث', 'الأهلي', 'primary', 'f', 'salamah-g', 'DRAFT'))]; });
  ok(kgH[0].includes('السلامة - بنات - قسم رياض الأطفال والتمهيدي') && kgH[1].includes('Salamah - Girls - American Diploma Preschool Section') && !kgH[2].includes('Preschool') && kgH[3].includes('السلامة - مسار التعليم الأهلي - بنات'), 'ترويسة السلامة بنات: الروضة والتمهيدي (الأهلي) وقسم التمهيدي الدبلوما الأمريكية، وبقية المراحل بلا تغيير');
  { const r = await p.evaluate(() => { const strip = h => h.replace(/<[^>]+>/g, ''), it = [{ category: 'strength', text: 'x' }], st = { name: 'سهم', name_en: 'Sahm A', department: 'الأهلي', lang: 'en' }, st2 = { name: 'سهم', name_en: 'Sahm A', department: 'الأهلي' };
      const h = sheetHtml(rn(st), it, 'KG3', rd(st), 'kg', 'f', 'salamah-g', 'DRAFT'), h2 = sheetHtml(rn(st2), it, 'KG3', rd(st2), 'kg', 'f', 'salamah-g', 'DRAFT');
      return { en: h.includes('dir="ltr"') && strip(h).includes('Salamah - Girls - Kindergarten and Preschool Section') && strip(h).includes('Sahm A') && !h.includes('dlogo'), ar: h2.includes('dir="rtl"') && strip(h2).includes('قسم رياض الأطفال والتمهيدي'), isEn: isEnDept(rd(st)) && !isEnDept(rd(st2)) }; });
    ok(r.en && r.ar && r.isEn, 'عمود «اللغة» = en: تقرير الأهلي/الروضة بالإنجليزية (LTR، ترويسة إنجليزية، الاسم الإنجليزي، بلا شعار الدبلوما)، وبدونه عربي كما كان'); }
  ok(/تاريخ الطباعة: \S+ \d+ [\u0621-\u064A ]+ \d{4} هـ الموافق \d+ \S+ \d{4}م · \d+:\d\d/.test(shAr.replace(/<[^>]*>/g, '')) && /Printed: \w+,? \d+ \w+ \d{4} · \d+ [A-Za-z -]+ \d{4} AH · \d+:\d\d/.test(shEn.replace(/<[^>]*>/g, '')), 'تاريخ الطباعة المرن: اليوم + هجري + ميلادي + الوقت (عربي وإنجليزي)');
  ok(shAr.includes('الموجه الطلابي') && shAr.includes('وكيل المرحلة الابتدائية') && shAr.includes('مدير مدارس البنين') && shAr.includes('أ. أحمد كمال خلاف') && shAr.includes('أ. محمد بن ناصر آل عامر') && shAr.includes('أ. وليد بن عيسى حيدر'), 'التوقيعات (الأهلي/الابتدائي): الموجه والوكيل والمدير بأسمائهم من Config');
  ok(shEn.includes('Student Counselor') && !shEn.includes('Deputy Head') && shEn.includes('Boys Schools Principal') && shEn.includes('Mr. Waleed Bin Essa Haider') && !shEn.includes('أحمد كمال') && !shEn.includes('Printed: Printed'), 'توقيعات الدبلوما بنين: موجه ومدير فقط (بلا وكيل) بمسمّيات إنجليزية');
  const shMid = await p.evaluate(() => sheetHtml('طالب', [], 'الأول المتوسط أ', 'الأهلي', 'middle'));
  ok(shMid.includes('وكيل المرحلة المتوسطة') && !shMid.includes('أحمد كمال') && !shMid.includes('آل عامر') && shMid.includes('أ. وليد بن عيسى حيدر'), 'توقيعات المتوسط: أسماء الموجه والوكيل فارغة (خط توقيع) ومدير المدرسة موجود');
  ok(shAr.includes('ونأمل استثمار الوقت') && !shAr.includes('الصيفية') && !shAr.includes('الخريف') && shEn.includes('We hope this time will be well used') && !/summer|autumn/.test(shEn), 'الخاتمة: «استثمار الوقت» بدل ذكر الإجازة');
  ok(shEn.replace(/<[^>]+>/g, '').includes('Behavioral Performance Report - Period 1 - First Semester 1448-1449H / 2026-2027') && shEn.includes('Salamah - International Education Track - Boys') && !shEn.includes('Date:') && !/BC|June/.test(shEn) && shEn.includes('We are pleased to extend'), 'تقرير الدبلوما: العنوان والمقدمة بالإنجليزية بلا سطر تاريخ');
  ok(await p.evaluate(() => { const l = document.querySelector('link[rel=icon]'); return !!l && /^data:image\/png;base64,/.test(l.href) && !!document.querySelector('link[rel=apple-touch-icon]'); }), 'أيقونة الصفحة (favicon) موجودة ومضمّنة، وأيقونة الجوال');
  ok((await p.textContent('#ticker')).includes('إطلاق النسخة v11.1') && (await p.textContent('#ticker')).includes('05-12-2026'), 'شريط التحديثات: إطلاق النسخة v11.1 بتاريخ 05-12-2026');
  ok((await p.$('form.add')) === null && (await p.$('input[data-draft]')) === null, 'v11.0: لا حقول لإضافة عبارات إضافية');
  ok((await p.textContent('#ver')).includes('v12.1.80'), 'رقم الإصدار v12.1.35 ظاهر في الشريط السفلي');
  const cust = await p.evaluate(async () => { try { await B.saveReport(S.cur, [{ category: 'strength', text: 'عبارة من خارج المكتبة' }]); return 'accepted'; } catch (e) { return e.message; } });
  ok(cust.includes('غير متاحة'), 'الخادم يرفض أي عبارة خارج المكتبة: ' + cust);
  ok(shAr.includes('color:#308DB8') && shEn.includes('color:#6E289B') && shSp.includes('color:#0095C7'), 'لون اسم الطالب وفصله بلون شعار القسم (الأهلي/الدبلوما/التربية الخاصة)');
  ok(shSp.includes('logo_special.png') && shSp.includes('شريكنا'), 'تقرير التربية الخاصة: عربي مع شعار القسم بجانب شعار المدرسة');
  ok((await p.textContent('.hero')).includes('موجه الابتدائي'), 'الموجه يدخل بحساب الدور ورمزه');
  const cls = await p.$$eval('[data-cls]', e => e.map(x => x.textContent));
  ok(cls.length > 0 && cls.every(c => /الابتدائي/.test(c)), 'كل الشعب ابتدائية فقط: ' + cls.join(' | ').slice(0, 80));
  ok((await p.$$eval('[data-stu]', e => e.length)) > 0, 'قائمة الطلاب تُحمَّل من الشيت');
  ok(await p.evaluate(() => [...document.images].every(i => !/^assets\//.test(i.getAttribute('src') || ''))), 'الصور لا تستعمل مسارات نسبية داخل Apps Script');
  const id = await p.evaluate(() => S.students[0].id);
  await p.evaluate(async () => { await pick(S.students[0].id); await toggle('strength', S.lib.find(l => l.category === 'strength').text); await toggle('improve', S.lib.find(l => l.category === 'improve').text); await toggle('recommend', S.lib.find(l => l.category === 'recommend').text); });
  await p.click('[data-go=SUBMITTED]'); await p.waitForTimeout(500);
  ok((await p.textContent('.badge.b-SUBMITTED')) === 'بانتظار الوكيل', 'الموجه يرسل التقرير فيُحفظ في ورقة Reports');
  { const th = await p.$$eval('.dash thead th', e => e.map(x => x.textContent)); ok(th.includes('بانتظار الوكيل') && !th.some(x => /المدير|المديرة/.test(x)), 'لوحة البنين: عمود الوكيل بلا «بانتظار المدير»'); }
  const nz = a => a.filter(r => r.some(v => v !== '' && v !== null && v !== undefined)).length;
  ok(nz(data.Reports) === 3 && nz(data.Items) === 7, 'كُتب صف في Reports وثلاثة بنود في Items (+الرأس)');
  ok(data.Reports.slice(1).some(r => r.includes('موجه الابتدائي')), 'منشئ التقرير مسجّل باسم الدور');
  ok(data.Items.slice(1).every(r => !String(r.join()).includes('طالب')), 'ورقة Items لا تحوي اسم الطالب (الربط بالرقم الداخلي فقط)');
  await p.click('#logout'); await p.waitForSelector('.sec-card'); await secIn(p, 'b'); await p.waitForSelector('#gu');
  ok(await p.$('.hero') === null, 'تسجيل الخروج يعيد شاشة الدخول');
  await login('وكيل الابتدائي', ''); await p.waitForSelector('.hero');
  ok((await p.textContent('.hero .pl.act b')) === '1', 'شارة وكيل الابتدائي: بانتظارك 1 (من api_stats)');
  await p.click('[data-flt=todo]'); await p.waitForTimeout(200);
  ok((await p.$$eval('[data-stu]', e => e.length)) === 1, 'فلتر «بانتظار إجرائي» يعرض التقرير المرسل');
  await p.click('[data-stu="' + id + '"]'); await p.waitForTimeout(300); await p.click('[data-go=APPROVED]'); await p.waitForTimeout(500);
  await login('وكيل المتوسط', ''); await p.waitForSelector('.hero');
  ok((await p.textContent('.hero .pl.act b')) === '0' && (await p.$$eval('[data-cls]', e => e.every(x => /المتوسط/.test(x.textContent)))), 'وكيل المتوسط معزول عن الابتدائي');
  // المراسلة (v12.1.79): واجهة المستخدم العادي (وكيل المتوسط): زر المراسلة، طلب جديد، متابعة الحالة
  { if (process.env.SHOT) await p.locator('header.hero').screenshot({ path: process.env.SHOT + '/hdr_dep.png' });
ok(!!(await p.$('#tkOpen')) && /مراسلة الإدارة/.test(await p.textContent('#tkOpen')), 'المراسلة: زر «مراسلة الإدارة» ظاهر للمستخدم');
    await p.click('#tkOpen'); await p.waitForSelector('#tkNew');
    ok(/لا توجد طلبات بعد/.test(await p.textContent('#tkBody')), 'المراسلة: قائمة فارغة في البداية');
    await p.click('#tkNew'); await p.waitForSelector('#tkText');
    ok(/رقمه الداخلي/.test(await p.textContent('#tkBody')), 'المراسلة: تنبيه عدم كتابة أسماء الطلاب');
    await p.selectOption('#tkType', 'upgrade'); await p.fill('#tkText', 'نحتاج تقريراً مجمّعاً لكل فصل في المرحلة');
    if (process.env.SHOT) await p.locator('#tkDlg').screenshot({ path: process.env.SHOT + '/tk_new.png' });
    await p.click('#tkSend'); await p.waitForSelector('#tkBody .tki');
    ok(/نحتاج تقريراً مجمّعاً/.test(await p.textContent('#tkBody')) && /طلب ترقية خدمة/.test(await p.textContent('#tkBody')) && /جديد/.test(await p.textContent('#tkBody .tki')), 'المراسلة: الطلب يظهر في القائمة بنوعه وحالته «جديد»');
    if (process.env.SHOT) await p.locator('#tkDlg').screenshot({ path: process.env.SHOT + '/tk_list.png' });
    await p.click('#tkBody .tki'); await p.waitForSelector('#tkRepGo');
    ok(/نحتاج تقريراً مجمّعاً/.test(await p.textContent('#tkBody .msgs')), 'المراسلة: فتح الطلب يعرض المحادثة');
    await p.click('#tkDlg button:has-text("إغلاق")'); }
  await login('موجه الابتدائي', ''); await p.waitForSelector('.hero');
  ok(!!(await p.$('#tkOpen')) && /مراسلة الإدارة/.test(await p.textContent('#tkOpen')), 'المراسلة: زر «مراسلة الإدارة» ظاهر للموجه');
  await login('مدير المدرسة', '482916'); await p.waitForSelector('.hero');
  ok(!!(await p.$('#tkOpen')) && /مراسلة الإدارة/.test(await p.textContent('#tkOpen')), 'المراسلة: زر «مراسلة الإدارة» ظاهر لمدير المدرسة');
  const allc = await p.$$eval('[data-cls]', e => e.map(x => x.textContent).join('|'));
  ok(/الابتدائي/.test(allc) && /المتوسط/.test(allc) && /الثانوي/.test(allc), 'المدير يرى شعب المراحل الثلاث');
  ok(await p.$('#drv') === null, 'المدير: لا أيقونة رفع Drive (للموجه والوكيل فقط)');
  ok(await p.$('#apprOpen') === null, 'المدير: لا صندوق اعتماد في فرع فيه وكيل (الاعتماد للوكيل)');
  await p.click('[data-stu="' + id + '"]'); await p.waitForTimeout(300);
  ok(await p.$('[data-go=APPROVED]') === null && (await p.textContent('.badge.b-APPROVED')) === 'معتمد', 'المدير يرى التقرير معتمداً من الوكيل بلا زر اعتماد');
  ok(await p.$('#audit') !== null, 'زر سجل التدقيق يظهر للمدير');
  await p.click('#help'); await p.waitForSelector('#helpDlg[open]'); { const h = await p.textContent('#helpBody'); ok(h.includes('مدير/ـة المدرسة') && h.includes('تذكير الوكيل') && !h.includes('سجل التدقيق'), 'دليل الدور: المدير يرى دليله لا دليل مدير النظام'); } await p.click('#helpDlg button:has-text("إغلاق")');
  await p.click('#audit'); await p.waitForTimeout(500);
  ok((await p.textContent('#auditBody')).includes('نقل حالة') && (await p.textContent('#auditBody')).includes('وكيل الابتدائي'), 'سجل التدقيق يُقرأ من ورقة Audit باسم الدور');
  await p.click('#auditDlg button');
  await login('مدير النظام', '864209'); await p.waitForSelector('.hero');
  const allc2 = await p.$$eval('[data-cls]', e => e.map(x => x.textContent).join('|'));
  ok(/الابتدائي/.test(allc2) && /المتوسط/.test(allc2) && /الثانوي/.test(allc2) && await p.$('#audit') !== null, 'مدير النظام: كل المراحل وسجل التدقيق');
  ok((await p.evaluate(() => getComputedStyle(document.querySelector('.sheet')).userSelect)) !== 'none', 'مدير النظام يستطيع التحديد');

  // ───── صفحة GitHub Pages الرئيسية تقرأ من القاعدة عبر doPost (طلبات fetch مُعترَضة) ─────
  const pctx = await b.newContext({ viewport: { width: 1440, height: 1000 } });
  await pctx.addInitScript(() => { new MutationObserver(() => { if (window.__keepFold) return; document.querySelectorAll('details.fd:not([open])').forEach(d => d.setAttribute('open', '')); }).observe(document, { childList: true, subtree: true }); });
  const pp = await pctx.newPage(); const perrs = []; const seen = [];
  pp.on('pageerror', e => perrs.push(e.message));
  let slowMs = 0, blockBoot = false, hangSave = false;
  await pctx.route(/script\.google\.com\/macros\/s\/.+\/exec/, async route => {
    if (hangSave && /api_saveReport/.test(route.request().postData() || '')) { await new Promise(r => setTimeout(r, 2500)); try { await route.abort(); } catch (e) {} return; }
    if (slowMs) await new Promise(r => setTimeout(r, slowMs));
    if (blockBoot && /api_boot/.test(route.request().postData() || '')) return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: false, error: 'طلب غير مسموح.' }) });
    const req = route.request(); seen.push({ m: req.method(), ct: req.headers()['content-type'] || '' });
    if (req.method() !== 'POST') return route.fulfill({ status: 405, body: 'no' });
    const body = req.postData(); const res = __doPost(body);
    await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: res });
  });
  const http = require('http');
  const srv = http.createServer((q, res) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); res.end(); } else { res.writeHead(200, { 'Content-Type': f.endsWith('.png') ? 'image/png' : f.endsWith('.js') ? 'text/javascript' : 'text/html; charset=utf-8' }); res.end(d); } }); }).listen(0);
  const pageUrl = 'http://127.0.0.1:' + srv.address().port + '/index.html';
  const plogin = async (user, pin) => { await pp.goto(pageUrl); await pp.evaluate(() => sessionStorage.clear()); await pp.reload(); await pp.waitForSelector('.sec-card'); await secIn(pp, 'b'); await pp.waitForSelector('#gu'); await userIn(pp, user, pin); await pp.waitForTimeout(800); };
  await pp.goto(pageUrl); await pp.waitForSelector('.sec-card'); await secIn(pp, 'b'); await pp.waitForSelector('#gu');
  ok(JSON.stringify(await pp.$$eval('#gu option', e => e.map(x => x.textContent))).includes('وكيل الابتدائي'), 'Pages: قائمة المستخدمين تُقرأ من ورقة Staff عبر doPost');
  ok(!(await pp.content()).includes('طالب 1') , 'Pages: لا بيانات تجريبية في الوضع الحي');
  await plogin('مدير المدرسة', 'خطأ');
  ok((await pp.textContent('.pine')).includes('رمز العبور خاطئ'), 'Pages: رمز المدير الخاطئ يُرفض من الخادم برسالة التواصل');
  cacheMap.clear();
  blockBoot = true;
  await plogin('موجه الابتدائي', ''); await pp.waitForSelector('.hero');
  ok((await pp.$$eval('[data-stu]', e => e.length)) > 0, 'خادم قديم بلا api_boot: الواجهة تعود للاستدعاءات المنفصلة ويمكن الدخول');
  blockBoot = false;
  await pp.click('#logout'); await pp.waitForSelector('.sec-card'); await secIn(pp, 'b'); await pp.waitForSelector('#gu');
  await plogin('موجه الابتدائي', ''); await pp.waitForSelector('.hero');
  slowMs = 900;
  const nxt = await pp.$$eval('[data-stu]', e => e.map(x => x.dataset.stu));
  if (nxt.length > 1) {
    await pp.click('[data-stu] >> nth=1').catch(() => {});
    await pp.waitForTimeout(500);
    ok(await pp.isVisible('.busy.on') && (await pp.textContent('.busy')).includes('جاري التنفيذ') && (await pp.textContent('.busy .bk')).includes('فتح تقرير الطالب'), 'Pages: مربع الانتظار يظهر عند جلب بيانات طالب باسم المهمة');
  await pp.waitForTimeout(0);
  const tm1 = parseFloat(await pp.textContent('.busy .tm')); await pp.waitForTimeout(400); const tm2 = parseFloat(await pp.textContent('.busy .tm'));
  ok(tm1 > 0.3 && tm2 - tm1 > 0.25 && /^\d+\.\d\d ث$/.test((await pp.textContent('.busy .tm')).trim()), 'عدّاد الانتظار: ثوانٍ وجزء من الثانية يتزايد (' + tm1 + ' → ' + tm2 + ')');
    await pp.waitForTimeout(1800);
    ok(!(await pp.isVisible('.busy.on')), 'Pages: مربع الانتظار يختفي بعد انتهاء العملية');
  } else ok(false, 'لا توجد أزرار طلاب لاختبار مربع الانتظار');
  slowMs = 1500;
  await pp.click('input[data-cat=strength] >> nth=1');
  await pp.waitForTimeout(250);
  ok(await pp.isChecked('input[data-cat=strength] >> nth=1') && !(await pp.isVisible('.busy.on')), 'حفظ متفائل: العبارة تُحدَّد فوراً دون مربع انتظار حاجب رغم بطء الخادم');
  await pp.waitForTimeout(2600);
  ok((await pp.textContent('#msg')).includes('تم الحفظ'), 'الحفظ يكتمل في الخلفية ويظهر «تم الحفظ»');
  // v12.1.51: خادم لا يستجيب للحفظ → مهلة + رسالة واضحة + زر إعادة محاولة، والإرسال لا يبقى صامتاً
  slowMs = 0; hangSave = true; await pp.evaluate(() => { window.__TMO = 500; });
  await pp.click('input[data-cat=strength] >> nth=2'); await pp.waitForFunction(() => /لم يُحفظ/.test(document.querySelector('#msg').textContent), null, { timeout: 15000 });
  ok(await pp.isVisible('#retrySave'), 'تعذّر الحفظ (مهلة الخادم): رسالة «لم يُحفظ» وزر «إعادة محاولة الحفظ»');
  await pp.click('[data-go=SUBMITTED]'); await pp.waitForTimeout(300);
  ok(/لم يكتمل حفظ/.test(await pp.textContent('#msg')), 'زر الإرسال لا يصمت أثناء فشل الحفظ: يعرض سبباً واضحاً');
  hangSave = false; await pp.click('#retrySave'); await pp.waitForFunction(() => /تم الحفظ/.test(document.querySelector('#msg').textContent), null, { timeout: 15000 });
  ok(!(await pp.$('#retrySave')), 'إعادة محاولة الحفظ تنجح وتزول حالة الفشل'); await pp.evaluate(() => { window.__TMO = 0; });
  // العدّاد يستمر عبر استدعاءات متتالية ولا يُعاد من الصفر
  slowMs = 700;
  await pp.waitForTimeout(1200);
  await pp.evaluate(() => { window.__seq = (async () => { await B.me(); await B.stats(); await B.me(); await B.stats(); })(); });
  const samples = [];
  for (let i = 0; i < 12; i++) { await pp.waitForTimeout(250); samples.push(await pp.evaluate(() => { const m = document.querySelector('.busy.on .tm'); return m ? parseFloat(m.textContent) : null; })); }
  await pp.evaluate(() => window.__seq);
  const vis = samples.filter(x => x !== null);
  ok(vis.length >= 8 && vis.every((x, i) => i === 0 || x >= vis[i - 1]) && Math.max(...vis) > 2.3, 'عدّاد الانتظار يقيس العملية كلها عبر استدعاءات متتالية (لا يُعاد من الصفر): ' + vis.join(','));
  slowMs = 0;
  const pc = await pp.$$eval('[data-cls]', e => e.map(x => x.textContent));
  ok(pc.length > 0 && pc.every(c => /الابتدائي/.test(c)), 'Pages: بعد الدخول تُقرأ شعب الابتدائي من القاعدة');
  ok((await pp.$$eval('[data-stu]', e => e.length)) > 0, 'Pages: قائمة الطلاب مقروءة من ورقة Students');
  const pid = await pp.evaluate(() => S.students[1].id);
  await pp.evaluate(async id => { await pick(id); await toggle('strength', S.lib.find(l => l.category === 'strength').text); await toggle('improve', S.lib.find(l => l.category === 'improve').text); await toggle('recommend', S.lib.find(l => l.category === 'recommend').text); }, pid);
  await pp.click('[data-go=SUBMITTED]'); await pp.waitForTimeout(600);
  ok((await pp.textContent('.badge.b-SUBMITTED')) === 'بانتظار الوكيل', 'Pages: الإرسال يُكتب في ورقتي Reports وItems');
  ok(seen.length > 5 && seen.every(x => x.m === 'POST' && /^text\/plain/.test(x.ct)), 'Pages: كل الطلبات POST بنوع text/plain (بلا preflight): ' + seen.length + ' طلباً');
  await pp.click('#logout'); await pp.waitForSelector('.sec-card'); await secIn(pp, 'b'); await pp.waitForSelector('#gu');
  await plogin('وكيل الابتدائي', ''); await pp.waitForSelector('.hero');
  ok((await pp.textContent('.hero .pl.act b')) === '1', 'Pages: شارة الوكيل تعكس حالة القاعدة (بانتظارك 1)');
  // ───── الإجراءات الجماعية: تطبيق موحّد + تصدير PDF لكل طالب (وكيل الابتدائي على Pages) ─────
  const repsBefore = data.Reports.length, itemsBefore = data.Items.length;
  await pp.click('#bulk'); await pp.waitForSelector('#bulkDlg[open]');
  await pp.click('#bsall');
  const expected = await pp.evaluate(() => S.students.filter(s => s.class === S.bulk.cls && s.status === 'NONE').length);
  await pp.click('input[data-bt=strength] >> nth=0'); await pp.click('input[data-bt=improve] >> nth=0'); await pp.click('input[data-bt=recommend] >> nth=0');
  await pp.click('#bapply');
  ok(await pp.isVisible('#bgo'), 'التطبيق الجماعي: يطلب تأكيداً صريحاً قبل التنفيذ');
  await pp.click('#bgo'); await pp.waitForFunction(() => /طُبّقت/.test(document.querySelector('#bmsg').textContent), null, { timeout: 20000 });
  ok(expected > 1 && data.Reports.length === repsBefore + expected && data.Items.length === itemsBefore + 3 * expected, 'التطبيق الجماعي: كُتبت مسودة وثلاثة بنود لكل طالب دفعة واحدة (' + expected + ' طلاب)');
  ok((await pp.textContent('#bmsg')).includes('تخطّى'), 'التطبيق الجماعي: تُخطّى المرسَل/المعتمد ولا يُمَسّ');
  ok(data.Audit.filter(r => r.includes('BULK_APPLY')).length === expected, 'سجل التدقيق: سطر BULK_APPLY لكل طالب');
  // سير الاعتماد الجماعي: موجه يرسل ← وكيل (صندوق الاعتماد + تحديد الكل) ← مدير
  await pp.click('#bsall');
  const nDr = await pp.evaluate(() => [...S.bulk.sel].filter(id => S.students.find(x => x.id === id).status === 'DRAFT').length);
  await pp.click('#bsend'); await pp.waitForFunction(() => /أُرسل \d+ تقريراً/.test(document.querySelector('#bmsg').textContent), null, { timeout: 25000 });
  ok(nDr > 1 && await pp.evaluate(() => S.students.filter(x => x.status === 'SUBMITTED').length) >= nDr, 'الإرسال الجماعي: المسودات المحددة صارت بانتظار الوكيل (' + nDr + ')');
  await plogin('وكيل الابتدائي');
  await pp.waitForSelector('#apprOpen'); ok(await pp.$eval('#apprOpen', e => e.classList.contains('alert') && /بانتظار اعتمادك/.test(e.textContent)), 'الوكيل: زر وامض «بانتظار اعتمادك»');
  const nSub0 = await pp.evaluate(() => S.students.filter(x => x.status === 'SUBMITTED').length);
  await pp.click('.dash [data-sl$="|SUBMITTED"]'); await pp.waitForSelector('#stDlg[open] .slc');
  ok((await pp.textContent('#stDlg .why0')).includes('بانتظار مراجعتك') && (await pp.$$('#stDlg .slc .why')).length === nSub0, 'قائمة التقارير: تفسير الحالة أعلى القائمة وبجانب كل تقرير');
  ok((await pp.$$('#stDlg .slc')).length === nSub0 && await pp.$$eval('#stDlg .slc[data-k="SUBMITTED"]', e => e.length) === nSub0, 'لوحة المتابعة: ضغط الرقم يفتح بطاقات التقارير بالحالة (' + nSub0 + ')');
  // أزرار الاعتماد داخل قائمة «بانتظار الوكيل»
  ok(await pp.$('#slAll') !== null && (await pp.$$('#stDlg [data-sa]')).length === nSub0 && (await pp.$$('#stDlg [data-sb]')).length === nSub0, 'قائمة بانتظار الوكيل: «اعتماد» و«إعادة» لكل تقرير + «اعتماد الكل»');
  await pp.click('#stDlg [data-sa] >> nth=0'); await pp.waitForFunction(() => /اعتُمد 1 تقريراً/.test((document.querySelector('#slMsg') || {}).textContent || ''), null, { timeout: 25000 });
  ok(await pp.evaluate(() => S.students.filter(x => x.status === 'SUBMITTED').length) === nSub0 - 1 && (await pp.$$('#stDlg .slc')).length === nSub0 - 1, 'اعتماد تقرير واحد من القائمة: خرج منها وصار معتمداً');
  await pp.click('#stDlg [data-sb] >> nth=0'); await pp.waitForSelector('#stDlg .slc .rrow input');
  ok(await pp.evaluate(() => { const r = document.querySelector('#stDlg .slc .rrow'); return !!r && r.closest('.slc') === document.querySelector('#stDlg [data-sb]').closest('.slc'); }), 'الإعادة: يظهر مربع سبب الإعادة بجانب التقرير نفسه');
  await pp.click('#stDlg .rrow [data-ok]'); await pp.waitForTimeout(300);
  ok((await pp.textContent('#slMsg')).includes('سبب إعادة هذا التقرير') && (await pp.$$('#stDlg .slc')).length === nSub0 - 1, 'الإعادة بلا سبب مرفوضة');
  await pp.fill('#stDlg .rrow input', 'يلزم تحسين العبارات'); await pp.click('#stDlg .rrow [data-ok]'); await pp.waitForFunction(() => /أُعيد 1 تقريراً/.test((document.querySelector('#slMsg') || {}).textContent || ''), null, { timeout: 25000 });
  ok(await pp.evaluate(() => S.students.filter(x => x.status === 'SUBMITTED').length) === nSub0 - 2, 'الإعادة بسبب من القائمة: عاد المسودة');
  await pp.click('#slAll'); ok((await pp.textContent('#slAll')).includes('تأكيد'), '«اعتماد الكل» يطلب تأكيداً ثانياً');
  // مربع الانتظار: يظهر فوق النوافذ المفتوحة باسم المهمة وشريط التقدّم
  { await pp.evaluate(() => { window.__bp = Busy.run(() => new Promise(r => setTimeout(r, 1500)), 'اختبار مهمة طويلة'); });
    await pp.waitForSelector('.busy.on', { timeout: 3000 });
    const b1 = await pp.evaluate(() => { const e = document.querySelector('.busy'); return { open: e.open, modal: e.matches(':modal'), task: e.querySelector('.bk').textContent, head: e.querySelector('.bj').textContent, det: e.querySelector('.ind').classList.contains('det'), stOpen: document.querySelector('#stDlg').open }; });
    ok(b1.open && b1.modal && b1.stOpen && b1.task === 'اختبار مهمة طويلة' && /جاري التنفيذ/.test(b1.head) && !b1.det, 'مربع الانتظار: فوق نافذة مفتوحة، «جاري التنفيذ» + اسم المهمة + شريط تقدّم');
    await pp.evaluate(() => Busy.set('تجهيز دفعة', 2, 4)); const b2 = await pp.evaluate(() => { const e = document.querySelector('.busy'); return { det: e.querySelector('.ind').classList.contains('det'), w: e.querySelector('.ind i').style.width, n: e.querySelector('.bn').textContent }; });
    ok(b2.det && b2.w === '50%' && b2.n === '2 من 4', 'مربع الانتظار: شريط تقدّم محدّد (2 من 4) عند توفّر العدّ');
    await pp.evaluate(() => window.__bp); await pp.waitForFunction(() => !document.querySelector('.busy.on'), null, { timeout: 4000 });
    ok(await pp.evaluate(() => !document.querySelector('.busy').open && document.querySelector('#stDlg').open), 'مربع الانتظار: يُغلق بعد انتهاء المهمة وتبقى النافذة السابقة مفتوحة'); }
  await pp.click('#stDlg [data-sv]'); await pp.waitForTimeout(800);
  ok(await pp.evaluate(() => !document.querySelector('#stDlg').open && S.cur && S.status === 'SUBMITTED'), 'زر «عرض التقرير» يفتح التقرير ويغلق القائمة');
  await pp.evaluate(async () => { const f = S.students.find(x => x.status === 'NONE' || x.status === 'DRAFT'); if (f) await pick(f.id, true); });
  ok(await pp.evaluate(() => editable() === false), 'العرض من القائمة للوكيل: للقراءة فقط');
  await pp.evaluate(async () => { await pick(S.cur, false); });
  await pp.click('#apprOpen'); await pp.waitForSelector('#apprList'); ok(!/&lt;bdi|<bdi>/.test(await pp.textContent('#apprList')), 'صندوق الاعتماد: لا يظهر وسم bdi نصاً حرفياً');
  const nSub = await pp.evaluate(() => S.students.filter(x => x.status === 'SUBMITTED').length);
  ok((await pp.$$('[data-as]')).length === nSub, 'صندوق الاعتماد يعرض ما ينتظر الوكيل فقط (' + nSub + ')');
  await pp.click('#aall'); ok(await pp.$$eval('[data-as]:checked', e => e.length) === nSub, 'تحديد الكل في صندوق الاعتماد');
  await pp.click('#aok'); await pp.click('#ayes'); await pp.waitForFunction(() => /اعتُمد \d+ تقريراً/.test(document.querySelector('#amsg').textContent), null, { timeout: 25000 });
  ok(/✅ اعتُمد \d+ تقريراً/.test(await pp.textContent('#amsg')) && /^⚠ اعتُمد 15 من 32 — توقّف عند التقرير 16\. السبب: س\. المتبقي: 17/.test(await pp.evaluate(() => bulkMsg({ verbTo: 'APPROVED', done: new Array(15), same: [], left: new Array(17), err: 'س', total: 32 }))), 'نقلة جماعية: رسالة النجاح ورسالة التوقف بالعدّ (15 من 32)');
  ok(await pp.evaluate(() => { const st = S.students[0], m = bulkMsg({ verbTo: 'SUBMITTED', done: [], same: [], left: [st.id], fails: [{ id: st.id, reason: 'التقرير بلا أي عبارة: اختر نقطة قوة وتحسين وتوصية على الأقل.' }], err: 'التقرير بلا أي عبارة: اختر نقطة قوة وتحسين وتوصية على الأقل.', total: 1 }); return m.includes(st.name) && m.includes('بلا أي عبارة') && m.includes('المتبقي: 1'); }), 'رسالة فشل الإرسال تذكر اسم الطالب وصفه وسبب النقص');
  ok(await pp.evaluate(async () => { const orig = B.bulkTransition, calls = []; B.bulkTransition = async (part) => { calls.push(part.length); const bad = part.filter(i => i === 'f1' || i === 'f12'); return { done: part.filter(i => !bad.includes(i)).map(id => ({ id, status: 'SUBMITTED' })), failed: bad.map(id => ({ id, reason: 'التقرير بلا أي عبارة: س' })), same: [], stats: null }; }; const ids = ['f1']; for (let i = 2; i <= 14; i++) ids.push(i === 12 ? 'f12' : 'g' + i); let r; try { r = await bulkRun(ids, 'SUBMITTED', ''); } finally { B.bulkTransition = orig; } return calls.length === 3 && r.done.length === 12 && r.fails.length === 2 && r.left.length === 2; }), 'التنفيذ الجماعي يكمل كل الدفعات رغم فشل في دفعة سابقة ويجمع كل الفاشلين');
  ok(await pp.evaluate(() => S.students.filter(x => x.status === 'SUBMITTED').length) === 0 && await pp.evaluate(() => S.students.filter(x => x.status === 'APPROVED').length) >= nSub && await pp.evaluate(() => S.students.filter(x => x.status === 'REVIEWED').length) === 0, 'اعتماد جماعي من الوكيل ← معتمد مباشرة');
  // طباعة المحدد (وكيل): نافذة واحدة، تأكيد، ثم «طُبع»
  await pp.evaluate(() => { const d = document.querySelector('#apprDlg'); if (d && d.open) d.close(); });
  await pp.evaluate(() => { window.__pc = 0; window.print = () => { window.__pc++; }; });
  await pp.click('#pmulti'); await pp.waitForSelector('#prList');
  const nEl = await pp.evaluate(() => S.students.filter(x => ['APPROVED', 'PUBLISHED'].includes(x.status)).length);
  ok(nEl > 3 && (await pp.$$('[data-ps]')).length === nEl, 'طباعة المحدد: القائمة تعرض المعتمد/الصادر فقط (' + nEl + ')');
  for (let i = 0; i < 3; i++) await pp.evaluate(i => document.querySelectorAll('[data-ps]')[i].click(), i);
  ok(await pp.$eval('#prsel', e => /3/.test(e.textContent)), 'تحديد ثلاثة تقارير');
  await pp.click('#prsel'); await pp.waitForSelector('#pryes', { timeout: 15000 });
  ok(await pp.evaluate(() => document.querySelectorAll('#printArea .sheet').length === 3 && window.__pc === 1), 'نافذة طباعة واحدة بثلاث صفحات (صفحة لكل طالب)');
  ok(await pp.evaluate(() => S.students.filter(x => x.printed).length) === 0, 'لا تُسجَّل «طُبع» قبل التأكيد');
  await pp.click('#pryes'); await pp.waitForFunction(() => /سُجّلت 3/.test(document.querySelector('#pmsg').textContent), null, { timeout: 15000 });
  ok(await pp.evaluate(() => S.students.filter(x => x.printed).length) === 3 && await pp.evaluate(() => S.students.filter(x => x.printed).every(x => x.status === 'APPROVED')), 'بعد التأكيد: 3 مطبوعة والحالة معتمد كما هي');
  await pp.click('[data-pf=done]'); ok((await pp.$$('[data-ps]')).length === 3 && await pp.$$eval('.pr1', e => e.length) === 3, 'تصفية «المطبوع» تعرضها بعلامة طُبع');
  await pp.click('#prallst'); await pp.waitForSelector('#pryes', { timeout: 15000 });
  ok(await pp.evaluate(() => document.querySelectorAll('#printArea .sheet').length === S.students.filter(x => ['APPROVED', 'PUBLISHED'].includes(x.status)).length), 'طباعة كل المعتمد: صفحة لكل معتمد');
  await pp.click('#prno');
  await pp.evaluate(() => { const id = S.students.find(x => x.status === 'APPROVED').id; window.__pc = 0; printAll(Array(130).fill(id)); }); await pp.waitForSelector('#pryes', { timeout: 30000 });
  ok(await pp.evaluate(() => document.querySelectorAll('#printArea .sheet').length === 130 && window.__pc === 1), 'طباعة بلا حد أقصى: 130 تقريراً (أكثر من 60) في نافذة طباعة واحدة');
  await pp.click('#prno'); ok(await pp.evaluate(() => S.students.filter(x => x.printed).length) === 3, 'رفض التأكيد: لا يُسجَّل شيء');
  await pp.evaluate(() => document.querySelector('#prDlg').close());
  await plogin('مدير المدرسة', '482916');
  await pp.waitForSelector('.hero');
  ok(await pp.$('#apprOpen') === null && await pp.evaluate(() => S.students.filter(x => x.status === 'APPROVED').length) >= nSub, 'المدير: لا صندوق اعتماد، والمعتمد من الوكيل ظاهر له (يمكن تصديره)');
  const stampDraft = await pp.evaluate(() => sheetHtml('ط', [], 'c', 'الأهلي', 'primary', 'f', 'salihiyah-g', 'DRAFT').includes('stamp_salihiyah'));
  const stampOk = await pp.evaluate(() => sheetHtml('ط', [], 'c', 'الأهلي', 'primary', 'f', 'salihiyah-g', 'APPROVED').includes('stamp_salihiyah'));
  const stampB = await pp.evaluate(() => sheetHtml('ط', [], 'c', 'الأهلي', 'primary', 'm', 'salamah-b', 'APPROVED').includes('stamp_salihiyah'));
  ok(!stampDraft && stampOk && !stampB, 'الختم: بعد الاعتماد فقط وفي الصالحية بنات فقط');
  const dipStamp = await pp.evaluate(() => { const U = S.user, old = U.signatures; const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='; U.signatures = Object.assign({}, old, { 'ختم الدبلوما بنين (توقيع)': png, 'الدبلوما - الابتدائي - الموجه (توقيع)': png });
    const f = (d, br, st) => sheetHtml('ط', [], 'c', d, 'primary', 'm', br, st), r = { ok: /class="stamp"/.test(f('الدبلوما', 'salamah-b', 'APPROVED')), draft: /class="stamp"/.test(f('الدبلوما', 'salamah-b', 'DRAFT')), ahli: /class="stamp"/.test(f('الأهلي', 'salamah-b', 'APPROVED')), sigDraft: /sigimg/.test(f('الأهلي', 'salamah-b', 'DRAFT')) }; U.signatures = old; return r; });
  const gStamp = await pp.evaluate(() => { const U = S.user, old = U.signatures; const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='; U.signatures = Object.assign({}, old, { 'ختم السلامة بنات الأهلي (توقيع)': png });
    const f = (d, st) => /class="stamp3"/.test(sheetHtml('ط', [], 'c', d, 'primary', 'f', 'salamah-g', st)), r = { ahli: f('الأهلي', 'APPROVED'), draft: f('الأهلي', 'DRAFT'), dip: f('الدبلوما الأمريكية', 'APPROVED'), sp: f('التربية الخاصة', 'APPROVED'), spD: f('التربية الخاصة', 'DRAFT') }; U.signatures = old; return r; });
  ok(gStamp.ahli && !gStamp.draft && gStamp.dip && gStamp.sp && !gStamp.spD, 'ختم السلامة بنات: نفسه لكل الأقسام (الأهلي والدبلوما والتربية الخاصة) بعد الاعتماد فقط');
  { const bS = await pp.evaluate(() => { const U = S.user, old = U.signatures; const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='; U.signatures = Object.assign({}, old, { 'ختم السلامة بنين (توقيع)': png });
    const f = (d, st, br) => /class="stamp3 up"/.test(sheetHtml('ط', [], 'c', d, 'primary', 'm', br, st)), r = { ahli: f('الأهلي', 'APPROVED', 'salamah-b'), pub: f('الأهلي', 'PUBLISHED', 'salamah-b'), noBr: f('الأهلي', 'APPROVED', ''), sp: f('التربية الخاصة', 'APPROVED', 'salamah-b'), draft: f('الأهلي', 'DRAFT', 'salamah-b'), sub: f('الأهلي', 'SUBMITTED', 'salamah-b'), dip: f('الدبلوما الأمريكية', 'APPROVED', 'salamah-b'), gir: f('الأهلي', 'APPROVED', 'salamah-g') }; U.signatures = old; return r; });
    ok(bS.ahli && bS.pub && bS.noBr && bS.sp && !bS.draft && !bS.sub && !bS.dip && !bS.gir, 'ختم السلامة بنين: لكل الأقسام والمراحل بعد الاعتماد/الصدور فقط، والدبلوما بنين لها ختمها، ولا يظهر في فروع البنات'); }
  { const sS = await pp.evaluate(() => { const U = S.user, old = U.signatures; const P1 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', P2 = P1.replace('iVBOR', 'iVBOR') + 'AAAAAAAAAAAAAAAAAAAA';
      const f = (d, br, sg) => { U.signatures = Object.assign({}, old, sg); const h = sheetHtml('ط', [], 'c', d, 'primary', 'm', br, 'APPROVED'), m = h.match(/class="stamp3 up" src="([^"]+)"/); return m ? (m[1] === P2 ? 'special' : m[1] === P1 ? 'general' : 'other') : 'none'; };
      const r = { both: f('التربية الخاصة', 'salamah-b', { 'ختم السلامة بنين (توقيع)': P1, 'ختم التربية الخاصة بنين (توقيع)': P2 }), fallback: f('التربية الخاصة', 'salamah-b', { 'ختم السلامة بنين (توقيع)': P1, 'ختم التربية الخاصة بنين (توقيع)': '' }), ahli: f('الأهلي', 'salamah-b', { 'ختم السلامة بنين (توقيع)': P1, 'ختم التربية الخاصة بنين (توقيع)': P2 }) }; U.signatures = old; return r; });
    ok(sS.both === 'special' && sS.fallback === 'general' && sS.ahli === 'general', 'ختم التربية الخاصة بنين: يظهر لقسمه بدل العام، ويرجع للعام إن خلا، ولا يظهر في الأهلي'); }
  { const kg = await pp.evaluate(() => { const U0 = S.user, S0 = S.stats, mk = n => ({ total: n, NONE: n, DRAFT: 0, SUBMITTED: 0, REVIEWED: 0, APPROVED: 0, PUBLISHED: 0 });
      S.user = { name: 'م', role: 'counselor', department: 'diploma', stage: 'all', branches: [{ key: 'salamah-g' }], departments: ['diploma'] }; S.stats = { stages: { kg: mk(13), primary: mk(97), middle: mk(38), secondary: mk(11) } };
      const h = dashHtml(); S.user = U0; S.stats = S0; return { undef: /undefined/.test(h), kg: /Kindergarten Level \( KG \)/.test(h) }; });
    ok(!kg.undef && kg.kg, 'لوحة متابعة الدبلوما: رياض الأطفال «Kindergarten Level ( KG )» ولا «undefined»'); }
  ok(dipStamp.ok && !dipStamp.draft && !dipStamp.ahli && !dipStamp.sigDraft, 'ختم الدبلوما بنين: بعد الاعتماد وللدبلوما فقط، وصور التوقيع لا تظهر في المسودة');
  const exp = await pp.evaluate(async () => {
    const j = await Exp.toJpeg(sheetHtml('طالب', [{ category: 'strength', text: 'يشارك بفاعلية أثناء الحصة الدراسية.' }], 'الثالث الابتدائي أ', 'الأهلي', 'primary'));
    const pdf = Exp.pdf(j), z = Exp.zip([{ name: 'AHL-P-0001.pdf', data: pdf }, { name: 'AHL-P-0002.pdf', data: pdf }]);
    const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); };
    return { jpg: j.bytes.length, pdfHead: String.fromCharCode(...pdf.subarray(0, 8)), pdfTail: String.fromCharCode(...pdf.subarray(pdf.length - 6)), pdf64: b64(pdf), zip64: b64(z) };
  });
  fs.writeFileSync(path.join(require('os').tmpdir(), 'dfa-export.zip'), Buffer.from(exp.zip64, 'base64'));
  fs.writeFileSync(path.join(require('os').tmpdir(), 'dfa-export.pdf'), Buffer.from(exp.pdf64, 'base64'));
  ok(exp.jpg > 40000 && exp.pdfHead === '%PDF-1.4' && exp.pdfTail.includes('%%EOF'), 'التصدير: صورة التقرير غير فارغة (' + exp.jpg + 'B) وملف PDF سليم الهيكل');
  const runR = await pp.evaluate(async () => { const ids = S.students.filter(s => ['APPROVED', 'PUBLISHED'].includes(s.status)).map(s => s.id); const r = await Exp.run(ids.concat(['AHL-P-9999']), null, false); return { n: ids.length, count: r.count, skipped: r.skipped, name: r.name, size: r.blob.size }; });
  ok(runR.n >= 1 && runR.count === runR.n && runR.skipped === 1 && /\.pdf$|\.zip$/.test(runR.name), 'التصدير الجماعي: يشمل المعتمد/المنشور فقط ويتخطّى غيره (' + JSON.stringify(runR) + ')');
  ok(perrs.filter(e => !/ERR_TUNNEL|fonts/.test(e)).length === 0, 'Pages: لا أخطاء JavaScript ' + JSON.stringify(perrs));
  await plogin('مدير النظام');
  await pp.waitForSelector('#t-audit');
  await pp.click('#help'); await pp.waitForSelector('#helpDlg[open]'); ok((await pp.textContent('#helpBody')).includes('مدير النظام') && (await pp.textContent('#helpBody')).includes('سجل التدقيق') && !(await pp.textContent('#helpBody')).includes('اعتماد الكل'), 'دليل الدور: مدير النظام يرى دليله فقط'); await pp.click('#helpDlg button:has-text("إغلاق")');
  { // طباعة: تقرير واحد = صفحة واحدة (لا صفحة فارغة)، وثلاثة = ثلاث
    const pr = await pp.evaluate(() => { const st = S.students.find(x => ['APPROVED', 'PUBLISHED'].includes(x.status)) || S.students[0]; return !!st; });
    await pp.evaluate(() => { const s = S.students[0]; const h = sheetHtml(s.name, [], s.classLabel || s.class, s.department, s.stage, s.gender, s.branch, 'APPROVED'); document.querySelector('#printArea').innerHTML = h; });
    await pp.emulateMedia({ media: 'print' });
    const pdf1 = await pp.pdf({ preferCSSPageSize: true, printBackground: true });
    await pp.evaluate(() => { const a = document.querySelector('#printArea'); a.innerHTML = a.innerHTML.repeat(3); });
    const pdf3 = await pp.pdf({ preferCSSPageSize: true, printBackground: true });
    await pp.emulateMedia({ media: 'screen' }); await pp.evaluate(() => { document.querySelector('#printArea').innerHTML = ''; });
    const cnt = b => (b.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
    ok(pr && cnt(pdf1) === 1 && cnt(pdf3) === 3, 'الطباعة: تقرير واحد = صفحة واحدة بلا صفحة فارغة، وثلاثة = ثلاث صفحات (' + cnt(pdf1) + '/' + cnt(pdf3) + ')'); }
  await pp.click('#t-audit'); await pp.waitForSelector('#auditBody .atabs');
  { const t = await pp.textContent('#auditBody'); ok(t.includes('أمن الحسابات') && t.includes('الدخول') && t.includes('حركة التقارير'), 'مدير النظام: سجل التدقيق بثلاثة تبويبات');
    await pp.click('[data-at="login"]'); await pp.waitForSelector('#auditBody .atabs'); await pp.waitForTimeout(300);
    ok((await pp.textContent('#auditBody')).includes('آخر دخول لكل حساب'), 'تبويب الدخول: آخر دخول لكل حساب');
    { const before = await pp.textContent('#audAt'); await pp.waitForTimeout(1100); await pp.click('#audRef'); await pp.waitForFunction(b => document.querySelector('#audAt') && document.querySelector('#audAt').textContent !== b, before, { timeout: 15000 }); ok(await pp.isVisible('#auditBody .atabs'), 'سجل التدقيق: زر «تحديث» يجلب الأحداث دون إغلاق النافذة'); }
    await pp.click('[data-at="rep"]'); await pp.waitForTimeout(500); ok((await pp.textContent('#auditBody')).includes('حصيلة يومية'), 'تبويب حركة التقارير: حصيلة يومية'); }
  await pp.click('#auditDlg button:has-text("إغلاق")');
  // لوحة الخصائص والمراسلة (v12.1.79): واجهة مدير النظام
  { if (process.env.SHOT) await pp.locator('header.hero').screenshot({ path: process.env.SHOT + '/hdr_admin.png' });
    await pp.click('#t-feat'); await pp.waitForSelector('#featBody .fc'); if (process.env.SHOT) await pp.locator('#featDlg').screenshot({ path: process.env.SHOT + '/feat.png' });
    ok((await pp.$$('#featBody .fc')).length === 6 && /لوحة الخصائص/.test(await pp.textContent('#featBody')), 'لوحة الخصائص: ست ميزات بإعدادات الدور والفرع');
    const sv = async (id, fn) => { await pp.evaluate(([id, fn]) => { const c = document.querySelector('#featBody [data-fid="' + id + '"]'); c.querySelector('[data-foff]').checked = fn; document.querySelector('#featMsg').textContent = ''; c.querySelector('[data-fsave]').click(); }, [id, fn]); await pp.waitForFunction(() => /حُفظ إعداد/.test(document.querySelector('#featMsg').textContent)); };
    await sv('request_edit', true);
    ok(/معطّلة للجميع/.test(await pp.textContent('#featBody [data-fid="request_edit"] .fs')), 'لوحة الخصائص: تعطيل خاصية للجميع يظهر بحالتها');
    await sv('request_edit', false);
    ok(/مفعّلة للجميع/.test(await pp.textContent('#featBody [data-fid="request_edit"] .fs')), 'لوحة الخصائص: إعادة التفعيل');
    await pp.click('#featDlg button:has-text("إغلاق")');
    await pp.click('#t-tk'); await pp.waitForSelector('#tkBody h3');
    ok(/الطلبات والملاحظات/.test(await pp.textContent('#tkBody')) && !(await pp.$('#tkNew')), 'المراسلة: مدير النظام يرى صندوق الوارد ولا يرى زر «طلب جديد»');
    await pp.waitForSelector('#tkBody .tki'); if (process.env.SHOT) await pp.locator('#tkDlg').screenshot({ path: process.env.SHOT + '/tk_admin.png' });
    await pp.click('#tkBody .tki'); await pp.waitForSelector('#tkStGo'); await pp.selectOption('#tkSt', 'WORKING'); await pp.click('#tkStGo'); await pp.waitForFunction(() => /حُدّثت الحالة/.test(document.querySelector('#tkMsg').textContent));
    ok(/جاري العمل على ملاحظتكم/.test(await pp.textContent('#tkBody')), 'المراسلة: مدير النظام يغيّر الحالة من الواجهة');
    if (process.env.SHOT) await pp.locator('#tkDlg').screenshot({ path: process.env.SHOT + '/tk_thread.png' });
    await pp.click('#tkDlg button:has-text("إغلاق")'); }
  // تقرير الحالة الشامل (v12.1.66): مدير النظام فقط، أعداد بلا أسماء، مجموعه = كل الطلاب الفعّالين
  { const ov = await pp.evaluate(async () => { document.querySelector('#t-overview').click(); await new Promise(r => setTimeout(r, 1500)); const tx = document.querySelector('#ovBody').textContent; return { tx, rows: document.querySelectorAll('#ovBody tbody tr').length, tot: document.querySelector('#ovBody tbody tr:last-child').textContent }; });
    ok(/الإجمالي العام/.test(ov.tx) && /مجموع/.test(ov.tx) && ov.rows > 3 && !/Student|طالب \d/.test(ov.tx), 'تقرير الحالة الشامل: يظهر بمجاميع الفروع والإجمالي العام ولا يكشف أسماء طلاب');
    const nAct = data.Students.slice(1).filter(r => r[7] === 'نعم').length; const T = (u, p) => __api.api_login(u, p).token, err = f => { try { f(); return ''; } catch (e) { return e.message; } }, M = T('مدير المدرسة', '482916'); const R = __api.api_overview(T('مدير النظام', '864209'));
    ok(R.rows.reduce((n, x) => n + x.total, 0) === nAct && R.rows.every(x => ['total', 'NONE', 'DRAFT', 'SUBMITTED', 'REVIEWED', 'APPROVED', 'PUBLISHED'].reduce((n, k) => n + (k === 'total' ? 0 : x[k]), 0) === x.total), 'تقرير الحالة الشامل: مجموع الأعداد = عدد الطلاب الفعّالين وكل صف متّسق');
    { const RM = __api.api_overview(M); ok(RM.rows.length > 0 && RM.rows.every(x => x.branch === 'salamah-b') && RM.rows.length <= R.rows.length, 'تقرير الحالة الشامل: مدير المدرسة يرى فرعه فقط');
      ok(/غير مصرّح/.test(err(() => __api.api_overview(T('وكيل الابتدائي', '2222')))) && /غير مصرّح/.test(err(() => __api.api_overview(T('موجه الابتدائي', '1111')))), 'تقرير الحالة الشامل: الموجه والوكيل لا يصلان إليه'); }
    await pp.evaluate(() => document.querySelector('#ovDlg').close()); }
  // واجهة إعادة ضبط التقارير (مدير النظام): معاينة ثم زر الحذف لا يعمل إلا بعبارة التأكيد الصحيحة
  await pp.click('#t-purge'); await pp.waitForSelector('#purgeDlg #pgPre'); await pp.click('#pgPre'); await pp.waitForSelector('#purgeBody .tile');
  const pgTxt = await pp.textContent('#purgeBody'), pgNeed = (pgTxt.match(/حذف \d+/) || [''])[0];
  const pgF = [/طلاب النطاق/.test(pgTxt)];
  if (await pp.$('#pgGo')) { pgF.push(await pp.$eval('#pgGo', e => e.disabled)); await pp.click('#pgC'); await pp.keyboard.type('حذف 999999'); pgF.push(await pp.$eval('#pgGo', e => e.disabled)); await pp.fill('#pgC', ''); await pp.keyboard.type(pgNeed); pgF.push(await pp.$eval('#pgGo', e => e.disabled)); await pp.click('#pgP'); await pp.keyboard.type('1'); pgF.push(!(await pp.$eval('#pgGo', e => e.disabled))); }
  pgF.push((await pp.$$('#pgT option')).length === 4 && (await pp.$$('#pgG option')).length === 6);
  ok(pgF.every(Boolean), 'واجهة إعادة الضبط: معاينة بالأعداد، وزر الحذف معطّل حتى تُكتب عبارة التأكيد الصحيحة' + (pgF.every(Boolean) ? '' : ' ' + JSON.stringify(pgF) + JSON.stringify(await pp.evaluate(() => ({ v: document.querySelector('#pgC').value, n: document.querySelector('#purgeBody b:last-of-type') && [...document.querySelectorAll('#purgeBody label b')].map(x => x.textContent) })))));
  await pp.click('#purgeDlg button:has-text("إغلاق")');
  await pp.waitForSelector('#pins'); await pp.click('#pins'); await pp.waitForSelector('#pinsDlg .prow');
  // ورقة توزيع الرموز لكل فرع (v12.1.45): ثلاثة أزرار، وبلا حسابات المدراء ولا مدير النظام
  ok((await pp.$$('[data-pp]')).length === 3 && await pp.$('#pprint') === null, 'لوحة مدير النظام: ثلاثة أزرار ورقة توزيع (السلامة بنين/بنات/الصالحية بنات)');
  await pp.click('#pshowall'); await pp.click('[data-pp="salamah-b"]'); await pp.waitForTimeout(900);
  const sh = await pp.evaluate(() => { const f = [...document.querySelectorAll('iframe')].pop(), d = f && f.contentDocument; if (!d) return null; return { roles: [...d.querySelectorAll('td .rl')].map(e => e.textContent), brs: [...d.querySelectorAll('.nm small')].map(e => e.textContent), title: d.title, sub: (d.querySelector('.sub') || {}).textContent }; });
  ok(sh && sh.roles.length >= 2 && sh.roles.every(r => r === 'الموجه' || r === 'الوكيل') && sh.brs.every(x => x === 'فرع السلامة بنين') && /فرع السلامة بنين/.test(sh.sub), 'ورقة السلامة بنين: الموجهون والوكلاء فقط، من الفرع نفسه، بلا المدير ولا مدير النظام ' + JSON.stringify(sh));
  await pp.click('#pshowall');
  const hid = await pp.$eval('#pinsDlg .pdots', e => e.textContent);
  await pp.click('[data-ps] >> nth=0'); const shown = await pp.$eval('#pinsDlg .prow .pv:not(.pdots)', e => e.textContent).catch(() => '');
  ok(/^•+$/.test(hid) && (/^\d{4,}$/.test(shown) || shown === ''), 'واجهة لوحة الرموز: الرمز مخفي افتراضياً ويظهر بزر «إظهار» (غير مرة واحدة)');
  await pp.click('[data-pr] >> nth=0'); await pp.waitForFunction(() => /تم تعيين رمز/.test(document.querySelector('#pmsg').textContent), null, { timeout: 15000 });
  // إعادة تعيين الكل بشريط تقدّم
  await pp.click('#pall'); await pp.click('#pall2'); await pp.waitForSelector('.pprog', { timeout: 5000 }).catch(() => {});
  await pp.waitForFunction(() => /اكتمل/.test(document.querySelector('#pmsg').textContent), null, { timeout: 30000 });
  ok(await pp.$$eval('.pnew', e => e.length) >= 6, 'إعادة تعيين الكل بدفعات: الرموز الجديدة ظاهرة بشارة «جديد»');
  await pp.screenshot({ path: path.join(require('os').tmpdir(), 'pins.png') });
  const mgrPin = await pp.evaluate(() => S.pins.fresh['مدير المدرسة']);
  await pp.keyboard.press('Escape');
  // مدير المدرسة: لوحة بلا عرض للرموز القديمة ولا تعيين يدوي
  await plogin('مدير المدرسة', mgrPin); await pp.waitForSelector('#pins'); await pp.click('#pins'); await pp.waitForSelector('#pinsDlg .prow');
  ok(await pp.$('[data-ps]') !== null && await pp.$('[data-pm]') === null && await pp.$('#pprint') === null && (await pp.$$('.prow')).length >= 2, 'لوحة مدير المدرسة: إظهار الرمز الحالي متاح، ولا رمز يدوي ولا طباعة');
  await pp.click('[data-ps] >> nth=0'); ok(/^\d{6}$/.test(await pp.$eval('.prow .pv:not(.pdots)', e => e.textContent)), 'مدير المدرسة: يظهر الرمز الحالي (6 أرقام) لموجهي/وكلاء فرعه');
  await pp.click('[data-pr] >> nth=0'); await pp.waitForSelector('.pnew', { timeout: 15000 });
  ok(/^\d{6}$/.test(await pp.$eval('.prow .pv:not(.pdots)', e => e.textContent)), 'مدير المدرسة: الرمز الجديد يظهر مرة واحدة بعد إعادة التعيين');
  await pp.keyboard.press('Escape');

  ok(await pp.$eval('#pmsg', e => e.classList.contains('ok')), 'واجهة لوحة الرموز: إعادة تعيين الحساب تعرض الرمز الجديد');
  await pctx.close();
  srv.close();
  // generatePins: رموز فريدة من 6 أرقام لكل حساب عدا مدير النظام، وتُخزَّن مجزّأة
  { const logs = []; global.Logger = { log: m => logs.push(String(m)) };
    const adminBefore = __api.api_login('مدير النظام', '864209').token ? 'ok' : 'no'; try { __api.api_login('مدير النظام', '864209'); } catch (e) {}
    __api.generatePins(true);
    const got = {}; logs.join('\n').split('\n').forEach(l => { const m = l.match(/^(.+?)\s+←\s+(\d{6})$/); if (m) got[m[1]] = m[2]; });
    const names = Object.keys(got);
    ok(names.length >= 6 && !names.includes('مدير النظام'), 'generatePins: رمز لكل حساب فعّال عدا مدير النظام (' + names.length + ')');
    ok(new Set(Object.values(got)).size === names.length, 'generatePins: الرموز فريدة');
    ok(!/sha256|:/.test(Object.values(got).join('')), 'generatePins: رموز أرقام فقط');
    const u = names[0]; let msg = '';
    try { __api.api_login(u, '000000'); } catch (e) { msg = e.message; }
    ok(msg.includes('رمز العبور خاطئ') && msg.includes('مدير النظام'), 'رمز خاطئ: رسالة التواصل مع المدير/المهندس');
    ok(!!__api.api_login(u, got[u]).token, 'الدخول بالرمز المولَّد ينجح');
    ok(adminBefore === 'ok' && !!__api.api_login('مدير النظام', '864209').token, 'رمز مدير النظام لم يتغيّر'); }
  // لوحة رموز مدير النظام
  { const A = __api.api_login('مدير النظام', '864209').token;
    const first = __api.api_setPin(A, 'موجه الابتدائي', '135790');
    let denied = ''; try { __api.api_pinList(__api.api_login('موجه الابتدائي', first.pin).token); } catch (e) { denied = e.message; }
    ok(denied.includes('غير مصرّح'), 'لوحة الرموز: ممنوعة للموجه');
    const set = __api.api_setPin(A, 'مدير المدرسة', '');
    ok(/^\d{6}$/.test(set.pin) && !!__api.api_login('مدير المدرسة', set.pin).token, 'إعادة تعيين عشوائي: يُنتج 6 أرقام ويعمل للدخول');
    const man = __api.api_setPin(A, 'مدير المدرسة', '271828');
    ok(man.pin === '271828' && !!__api.api_login('مدير المدرسة', '271828').token, 'تعيين يدوي يعمل للدخول');
    let bad = ''; try { __api.api_setPin(A, 'مدير المدرسة', 'abc'); } catch (e) { bad = e.message; }
    ok(bad.includes('أرقام فقط'), 'الرمز اليدوي يُرفض إن لم يكن أرقاماً');
    const list = __api.api_pinList(A), row = list.find(x => x.username === 'مدير المدرسة');
    ok(row && row.pin === '271828' && row.has, 'عرض الرمز الحالي (ليس لمرة واحدة) لمدير النظام');
    ok(!data.Staff.flat().some(c => String(c) === '271828'), 'الرمز لا يُخزَّن صريحاً في الشيت');
    ok(data.Audit.some(r => r.includes('SET_PIN')) && data.Audit.some(r => r.includes('VIEW_PINS')) && !data.Audit.flat().some(c => String(c).includes('271828')), 'التدقيق: تغيير الرمز وعرض اللوحة مسجّلان دون كتابة الرمز');
    // نطاق مدير المدرسة: إعادة تعيين فقط، لفرعه فقط، بلا مدير نظام ولا مدراء
    __api.api_setPin(A, 'مدير المدرسة', '135791'); __api.api_setPin(A, 'مديرة المدرسة - الصالحية بنات', '246802');
    const P = __api.api_login('مدير المدرسة', '135791').token, PG = __api.api_login('مديرة المدرسة - الصالحية بنات', '246802').token;
    const pl = __api.api_pinList(P), plg = __api.api_pinList(PG);
    ok(pl.length >= 2 && pl.every(x => /^\d{6}$/.test(x.pin || '') && ['counselor', 'deputy'].includes(x.role) && !x.branch.includes('salihiyah')), 'مدير المدرسة: قائمة فرعه فقط، موجه/وكيل، مع الرمز الحالي');
    ok(plg.length === 1 && plg[0].username.includes('الصالحية') && /^\d{6}$/.test(plg[0].pin || ''), 'مديرة الصالحية: ترى حسابات فرعها فقط');
    const rp = __api.api_setPin(P, 'موجه الابتدائي', ''); let e1 = '', e2 = '', e3 = '', e4 = '';
    try { __api.api_setPin(P, 'موجه الابتدائي', '123456'); } catch (e) { e1 = e.message; }
    try { __api.api_setPin(P, 'موجهة الابتدائي - الصالحية بنات', ''); } catch (e) { e2 = e.message; }
    try { __api.api_setPin(P, 'مدير النظام', ''); } catch (e) { e3 = e.message; }
    try { __api.api_setPin(P, 'مديرة المدرسة - الصالحية بنات', ''); } catch (e) { e4 = e.message; }
    ok(/^\d{6}$/.test(rp.pin) && !!__api.api_login('موجه الابتدائي', rp.pin).token, 'مدير المدرسة: إعادة تعيين عشوائي تعمل');
    ok(e1.includes('العشوائي فقط') && e2.includes('خارج صلاحيتك') && e3.includes('خارج صلاحيتك') && e4.includes('خارج صلاحيتك'), 'مدير المدرسة: لا تعيين يدوي، ولا خارج فرعه، ولا مدير النظام ولا مدراء');
    const rr = __api.api_resetPins(P, ['موجه الابتدائي', 'مدير النظام', 'موجهة الابتدائي - الصالحية بنات']);
    ok(rr.length === 1 && rr[0].username === 'موجه الابتدائي', 'إعادة التعيين الجماعية: تتجاهل الخارج عن النطاق وحساب مدير النظام');
    let den = ''; try { __api.api_pinList(__api.api_login('موجه الابتدائي', rr[0].pin).token); } catch (e) { den = e.message; }
    ok(den.includes('غير مصرّح'), 'الموجه لا يدخل لوحة الرموز');
    { // سجل التدقيق لمدير النظام: تبويبات + حدث حساس
      const err = f => { try { f(); return ''; } catch (e) { return e.message; } };
      const V = __api.api_auditView(A, { tab: 'sec', days: 1, limit: 200 });
      ok(V.rows.some(x => (x.action === 'SET_PIN' || x.action === 'RESET_PINS') && x.email === 'مدير المدرسة' && x.sens), 'التدقيق: تغيير المدير لرمز عبور = حدث حساس');
      ok(V.rows.some(x => x.action === 'RESET_PINS' && /موجه الابتدائي/.test(x.detail)), 'RESET_PINS يذكر أسماء الحسابات لا العدد فقط');
      ok(!V.rows.some(x => x.action === 'SET_PIN' && x.email === 'مدير النظام' && x.sens) && V.sensitive >= 1, 'تغيير مدير النظام للرمز ليس حدثاً حساساً، وعدّاد الحساس يعمل');
      ok(err(() => __api.api_auditView(P, { tab: 'sec' })).includes('غير مصرّح'), 'عرض التدقيق بتبويباته لمدير النظام فقط');
      for (let i = 0; i < 5; i++) err(() => __api.api_login('حساب_وهمي_للاختبار', '999999'));
      cacheMap.delete('fail_حساب_وهمي_للاختبار'); cacheMap.delete('fail_all');
      const V2 = __api.api_auditView(A, { tab: 'login', days: 1, limit: 200 });
      ok(V2.rows.filter(x => x.action === 'LOGIN_FAIL' && x.email === 'حساب_وهمي_للاختبار').length === 5 && V2.rows.some(x => x.action === 'LOGIN_LOCK' && x.sens), 'الدخول الفاشل مسجَّل، والقفل حدث حساس');
      ok(!JSON.stringify(V2).includes('999999'), 'الرمز المُدخَل الخاطئ لا يُسجَّل');
      const tmp = __api.api_login('موجه الابتدائي', rr[0].pin).token; __api.api_logout(tmp);
      const V3 = __api.api_auditView(A, { tab: 'login', days: 1, limit: 200 });
      ok(V3.rows.some(x => x.action === 'LOGOUT' && x.email === 'موجه الابتدائي') && V3.lastLogins.some(x => x.username === 'موجه الابتدائي' && x.last), 'الخروج مسجَّل، وآخر دخول لكل حساب يظهر');
      ok(!V3.lastLogins.some(x => x.role === 'admin'), 'آخر دخول: لا يشمل مدير النظام');
      const V4 = __api.api_auditView(A, { tab: 'rep', days: 7, limit: 200 });
      ok(V4.rows.some(x => x.action === 'TRANSITION') && Array.isArray(V4.daily), 'تبويب حركة التقارير: النقلات + حصيلة يومية');
    }
    const all = __api.api_resetAllPins(A, true);
    ok(all.length >= 5 && !all.some(x => x.username === 'مدير النظام') && !!__api.api_login('مدير النظام', '864209').token, 'إعادة تعيين الكل: عدا مدير النظام'); }
  // «صدر» ومراقبة المدير: الموجه يرسل ← الوكيل يعتمد ← الموجه/الوكيل يصدّر؛ المدير يعيد للوكيل بسبب فقط، ويذكّر، ويرى تغذية أعداد
{ { const AD = __api.api_login('مدير النظام', '864209').token; [['موجه الابتدائي', '1111'], ['وكيل الابتدائي', '2222'], ['مدير المدرسة', '482916'], ['موجهة الابتدائي - الصالحية بنات', '7777'], ['مديرة المدرسة - الصالحية بنات', '593027']].forEach(x => __api.api_setPin(AD, x[0], x[1])); }
  const T = (u, p) => __api.api_login(u, p).token, err = f => { try { f(); return ''; } catch (e) { return e.message; } };
  const C = T('موجه الابتدائي', '1111'), D = T('وكيل الابتدائي', '2222'), M = T('مدير المدرسة', '482916');
  const fill = (tok, id) => { const lib = __api.api_library(tok), pk = c => lib.find(l => l.category === c).text; __api.api_saveReport(tok, id, [{ category: 'strength', text: pk('strength') }, { category: 'improve', text: pk('improve') }, { category: 'recommend', text: pk('recommend') }]); };
  { // خيار «لا يوجد» في نقاط التحسين: يظهر في المكتبة لكل لغة/جنس، ويُحفظ، ويُرفض في غير التحسين
    const lib = __api.api_library(C), nn = lib.filter(l => l.category === 'improve' && l.text === 'لا يوجد'), ns = __api.api_students(C).find(x => x.status === 'NONE' || x.status === 'DRAFT'), sp = c => lib.find(l => l.category === c && l.text !== 'لا يوجد').text;
    ok(nn.length >= 1 && nn.some(l => l.gender === 'm') && __api.api_library(T('مدير المدرسة', '482916')).filter(l => l.text === 'None' && l.category === 'improve').length === 2, 'خيار «لا يوجد» في نقاط التحسين لكل الأجناس/اللغات (والإنجليزي للدبلوما)');
    const sv = __api.api_saveReport(C, ns.id, [{ category: 'strength', text: sp('strength') }, { category: 'improve', text: 'لا يوجد' }, { category: 'recommend', text: sp('recommend') }]);
    ok(__api.api_getReport(C, ns.id).items.some(i => i.category === 'improve' && i.text === 'لا يوجد' && i.source === 'library') && /نقاط التحسين فقط/.test(err(() => __api.api_saveReport(C, ns.id, [{ category: 'strength', text: 'لا يوجد' }]))), '«لا يوجد» يُحفظ في التحسين ويُرفض في غيره');
  }
  { // التربية الخاصة بنات (السلامة): حساب واحد لكل دور يشمل كل المراحل، وتوقيع واحد (مع رجوع لمفاتيح المراحل القديمة)
    const F = __apiFns, ga = F.girlsAccounts_().filter(a => a.dept === 'التربية الخاصة' && a.branch === 'السلامة بنات'), cx = F.ctxOfRow_({ username: ga[0].username, role: ga[0].role, department: ga[0].dept, stage: ga[0].stage, branch: ga[0].branch });
    ok(ga.length === 2 && ga.map(a => a.username).join('|') === 'موجهة قسم التربية الخاصة - السلامة بنات|وكيلة قسم التربية الخاصة - السلامة بنات' && ga.every(a => a.stage === 'الكل'), 'التربية الخاصة بنات: حساب واحد للموجهة وآخر للوكيلة (بدل ستة)');
    ok(cx.role === 'counselor' && cx.stages.join() === 'all' && cx.departments.join() === 'special' && cx.branches.join() === 'salamah-g', 'حساب الموجهة الموحّد: كل مراحل التربية الخاصة في السلامة بنات فقط');
    { const k = 'السلامة بنات - الأهلي - المتوسط والثانوي - الموجهة', n0 = data.Config.length; data.Config.push(['السلامة بنات - الأهلي - المتوسط - الموجهة', 'أ. فايزة الجهني', 'x']); cacheMap.delete('cfg_sign#n'); for (const q of [...cacheMap.keys()]) if (q.startsWith('tbl_')) cacheMap.delete(q);
      const a1 = __api.api_me(M).signatures[k]; data.Config.length = n0; cacheMap.delete('cfg_sign#n'); for (const q of [...cacheMap.keys()]) if (q.startsWith('tbl_')) cacheMap.delete(q);
      ok(F.signatures_()[k] === 'أ. فايزة بخيت الجهني' || a1 === 'أ. فايزة الجهني', 'اسم موجهة المتوسط والثانوي الافتراضي: أ. فايزة بخيت الجهني'); }
    ok(F.signKey_('salamah-g', 'التربية الخاصة', 'middle', 'الموجه') === 'السلامة بنات - التربية الخاصة - الموجهة' && F.signKey_('salamah-g', 'الأهلي', 'middle', 'الموجه') === 'السلامة بنات - الأهلي - المتوسط والثانوي - الموجهة' && F.signKey_('salamah-g', 'الأهلي', 'primary', 'الموجه') === 'السلامة بنات - الأهلي - الابتدائي - الموجهة', 'مفتاح التوقيع موحّد للتربية الخاصة وللمتوسط والثانوي، والابتدائي منفرد');
    const n0 = data.Config.length, png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='; data.Config.push(['السلامة بنات - التربية الخاصة - المتوسط - الموجهة (توقيع)', png, 'x']); cacheMap.delete('cfg_sign#n'); for (const k of [...cacheMap.keys()]) if (k.startsWith('tbl_')) cacheMap.delete(k);
    const sg = __api.api_me(M).signatures; data.Config.length = n0; cacheMap.delete('cfg_sign#n');
    ok(sg['السلامة بنات - التربية الخاصة - الموجهة (توقيع)'] === png && sg['السلامة بنات - التربية الخاصة - الموجهة'] === 'أ. تاله خالد الإمام' && sg['السلامة بنات - التربية الخاصة - الوكيلة'] === 'أ. نورة الحارثي', 'توقيع الموجهة الموحّد يُلتقط من مفتاح المرحلة القديم، والأسماء الافتراضية جاهزة');
  }
  { // السلامة بنات: الدبلوما (كل المراحل) والأهلي (المتوسط والثانوي) بحساب موحّد لكل دور
    const F = __apiFns, G = F.girlsAccounts_().filter(a => a.branch === 'السلامة بنات'), nm = G.map(a => a.username);
    ok(['موجهة مسار الدبلوما - السلامة بنات', 'وكيلة مسار الدبلوما - السلامة بنات', 'موجهة المرحلة المتوسطة والثانوية - السلامة بنات', 'وكيلة المرحلة المتوسطة والثانوية - السلامة بنات'].every(x => nm.includes(x)) && !nm.some(x => /الدبلوما (KG|Primary|Middle|High)|^(موجهة|وكيلة) (المتوسط|الثانوي) -/.test(x)), 'حسابات موحّدة للدبلوما وللمتوسط والثانوي، بلا حسابات المراحل المنفردة');
    ok(['رياض الأطفال', 'الابتدائي'].every(l => ['موجهة', 'وكيلة'].every(r => nm.includes(r + ' ' + l + ' - السلامة بنات'))), 'رياض الأطفال والابتدائي (الأهلي بنات) باقيان بحسابات منفصلة');
    const ctx = u => { const a = G.find(x => x.username === u); return F.ctxOfRow_({ username: a.username, role: a.role, department: a.dept, stage: a.stage, branch: a.branch }); };
    const cd = ctx('موجهة مسار الدبلوما - السلامة بنات'), cm = ctx('وكيلة المرحلة المتوسطة والثانوية - السلامة بنات');
    ok(cd.stages.join() === 'all' && cd.departments.join() === 'diploma' && cm.role === 'deputy' && cm.stages.join() === 'middle,secondary' && cm.departments.join() === 'ahli', 'نطاق الحسابات الموحّدة: الدبلوما كل المراحل؛ الأهلي المتوسط والثانوي فقط');
    ok(F.signKey_('salamah-g', 'الدبلوما الأمريكية', 'kg', 'الموجه') === F.signKey_('salamah-g', 'الدبلوما الأمريكية', 'secondary', 'الموجه') && F.signKey_('salamah-g', 'الأهلي', 'middle', 'الوكيل') === F.signKey_('salamah-g', 'الأهلي', 'secondary', 'الوكيل') && F.signKey_('salamah-g', 'الأهلي', 'primary', 'الوكيل') !== F.signKey_('salamah-g', 'الأهلي', 'middle', 'الوكيل'), 'مفتاح توقيع موحّد للدبلوما وللمتوسط/الثانوي دون الابتدائي');
  }
  { // طلاب مضافون بسكربت (صف بلا شعبة، صياغة «اولى ابتدائي»): يراهم مدير النظام وموجهة التربية الخاصة بنات بالجنس الصحيح
    const F = __apiFns, n0 = data.Students.length;
    data.Students.push(['SG-SPE-P-9001', 'التربية الخاصة', 'الابتدائي', 'اولى ابتدائي', '', 'طالب اختبار س', '', 'نعم', 'السلامة بنات', 'بنين'], ['SG-SPE-P-9002', 'التربية الخاصة', 'الابتدائي', 'اولى ابتدائي', '', 'طالبة اختبار س', '', 'نعم', 'السلامة بنات', 'بنات'], ['SG-SPE-P-9003', 'التربية الخاصة', 'الابتدائي', 'الرابع الابتدائي', '', 'طالبة اختبار ص', '', 'نعم', 'السلامة بنات', 'بنات']);
    for (const k of [...cacheMap.keys()]) if (k.startsWith('tbl_')) cacheMap.delete(k);
    const ga = F.girlsAccounts_().find(a => a.username === 'موجهة قسم التربية الخاصة - السلامة بنات'), cg = F.ctxOfRow_({ username: ga.username, role: ga.role, department: ga.dept, stage: ga.stage, branch: ga.branch });
    const la = __api.api_boot(T('مدير النظام', '864209')).students.filter(x => /^SG-SPE-P-900/.test(x.id)), lg = F.listStudents_(cg).filter(x => /^SG-SPE-P-900/.test(x.id));
    data.Students.length = n0; for (const k of [...cacheMap.keys()]) if (k.startsWith('tbl_')) cacheMap.delete(k);
    ok(la.length === 3 && lg.length === 3 && la.find(x => x.id.endsWith('9001')).gender === 'm' && la.find(x => x.id.endsWith('9002')).gender === 'f' && la.find(x => x.id.endsWith('9003')).gender === 'f' && la[0].stage === 'primary', 'طلاب مضافون بصف بلا شعبة: يراهم مدير النظام وموجهة التربية الخاصة بنات بالجنس الصحيح');
  }
  const sid = __api.api_students(C).filter(x => x.status === 'APPROVED')[0].id;
  ok(/غير مسموحة/.test(err(() => __api.api_transition(M, sid, 'PUBLISHED'))), 'المدير لا يصدّر');
  ok(/معتمد مسبقاً/.test(err(() => __api.api_transition(M, sid, 'APPROVED'))), 'اعتماد تقرير معتمد: «معتمد مسبقاً» بدل «غير مسموحة»');
  ok(/الحالة الحالية: معتمد/.test(err(() => __api.api_transition(M, sid, 'PUBLISHED'))), 'رفض النقلة يذكر الحالة الحالية');
  { const br = __api.api_bulkTransition(M, [sid], 'APPROVED', ''); ok(br.same.length === 1 && br.failed.length === 0 && br.done.length === 0 && /معتمد مسبقاً/.test(br.same[0].reason), 'نقلة جماعية: «معتمد مسبقاً» في same لا في failed');
    const bf = __api.api_bulkTransition(M, [sid], 'PUBLISHED', ''); ok(bf.failed.length === 1 && bf.same.length === 0 && Array.isArray(bf.done), 'نقلة جماعية: الرفض الفعلي في failed'); }
  ok(/للوكيل فقط/.test(err(() => __api.api_transition(M, sid, 'DRAFT', 'سبب'))), 'المدير لا يعيد للمسودة في فرع فيه وكيل');
  ok(/سبب/.test(err(() => __api.api_transition(M, sid, 'SUBMITTED', ''))), 'الإعادة للوكيل تتطلب سبباً مكتوباً');
  { const bustTbl = () => { for (const k of [...cacheMap.keys()]) if (k.startsWith('tbl_')) cacheMap.delete(k); };
    // الدبلوما بنين (السلامة): لا وكيل. موجه القسم يرسل ثم يعتمد ويصدر ويعيد (بدور الوكيل)، والمدير مراقب
    data.Students.push(['DIPB-1', 'الدبلوما الأمريكية', 'ابتدائي', 'Grade 3', 'A', 'Student D', '', 'نعم']);
    data.Staff.push(['موجه قسم الدبلوما', 'موجه قسم الدبلوما', '', '', '5555', 'نعم']); bustTbl();
    const DC = T('موجه قسم الدبلوما', '5555'); fill(DC, 'DIPB-1');
    ok(__api.api_me(DC).role === 'deputy', 'الدبلوما بنين: موجه القسم يعمل بصلاحيات الوكيل');
    const r1 = __api.api_transition(DC, 'DIPB-1', 'SUBMITTED');
    ok(r1.status === 'SUBMITTED', 'الدبلوما بنين: الإرسال يبقى بانتظار الاعتماد (لا إحالة للمدير)');
    ok(/غير|لا تملك|متاح|بلا/.test(err(() => __api.api_transition(T('وكيل الابتدائي', '2222'), 'DIPB-1', 'APPROVED'))), 'الدبلوما بنين: وكيل الأهلي لا يعتمدها');
    ok(/غير مسموحة|للوكيل/.test(err(() => __api.api_transition(M, 'DIPB-1', 'APPROVED'))), 'الدبلوما بنين: المدير لا يعتمد (مراقب)');
    ok(__api.api_transition(DC, 'DIPB-1', 'APPROVED').status === 'APPROVED', 'الدبلوما بنين: الموجه يعتمد بدور الوكيل');
    ok(__api.api_transition(DC, 'DIPB-1', 'PUBLISHED').status === 'PUBLISHED', 'الدبلوما بنين: الموجه يصدّر');
    ok(__api.api_transition(M, 'DIPB-1', 'SUBMITTED', 'مراجعة').status === 'SUBMITTED', 'الدبلوما بنين: المدير يعيد للموجه بسبب مكتوب');
    ok(__api.api_transition(DC, 'DIPB-1', 'DRAFT', 'تعديل').status === 'DRAFT', 'الدبلوما بنين: الموجه يعيد للمسودة');
    // رائد فصل (v12.1.64): يكتب ويرسل للموجه فقط، رمز ثابت، بلا اعتماد/تصدير/طباعة
    data.Students.push(['DIPB-2', 'الدبلوما الأمريكية', 'متوسط', 'Grade 7', 'A', 'Student D2', '', 'نعم']);
    data.Staff.push(['رائد فصل - قسم الدبلوما', 'رائد فصل', 'الدبلوما الأمريكية', 'الكل', '2027', 'نعم', 'رائد فصل', '', 'السلامة بنين']); bustTbl();
    const CL = T('رائد فصل - قسم الدبلوما', '2027');
    ok(__api.api_me(CL).role === 'classlead', 'رائد فصل: الدور المعروف classlead (لا يُرفع لوكيل)');
    ok(__api.api_boot(CL).students.some(x => x.id === 'DIPB-2'), 'رائد فصل: يرى طلاب الدبلوما بنين');
    ok(!__api.api_boot(CL).students.some(x => x.id === 'TEST-1'), 'رائد فصل: لا يرى طلاب الأهلي');
    ok(/لا يوجد تقرير|أكمل/.test(err(() => __api.api_transition(CL, 'DIPB-2', 'SUBMITTED'))) , 'رائد فصل: لا يرسل تقريراً فارغاً');
    fill(CL, 'DIPB-2');
    ok(__api.api_transition(CL, 'DIPB-2', 'SUBMITTED').status === 'SUBMITTED', 'رائد فصل: يرسل للموجه');
    ok(/غير مسموحة/.test(err(() => __api.api_transition(CL, 'DIPB-2', 'APPROVED'))), 'رائد فصل: لا يعتمد');
    ok(/لا صلاحية|مقفل/.test(err(() => fill(CL, 'DIPB-2'))), 'رائد فصل: لا يعدّل بعد الإرسال');
    ok(/غير مصرّح/.test(err(() => __api.api_markPrinted(CL, ['DIPB-2']))), 'رائد فصل: لا يطبع');
    ok(__api.api_transition(DC, 'DIPB-2', 'APPROVED').status === 'APPROVED', 'الموجه يعتمد تقرير رائد الفصل');
    ok(/غير مسموحة/.test(err(() => __api.api_transition(CL, 'DIPB-2', 'PUBLISHED'))), 'رائد فصل: لا يصدّر');
    ok(__api.api_transition(DC, 'DIPB-2', 'DRAFT', 'تعديل').status === 'DRAFT', 'الموجه يعيد تقرير رائد الفصل للمسودة');
    ok(__api.api_transition(CL, 'DIPB-2', 'SUBMITTED').status === 'SUBMITTED', 'رائد فصل: يعيد الإرسال بعد التعديل');
    { const del = (arr, f) => { for (let k = arr.length - 1; k > 0; k--) if (f(arr[k])) arr.splice(k, 1); }; const ids = data.Reports.filter((r, k) => k && r.includes('DIPB-2')).map(r => r[0]); del(data.Reports, r => r.includes('DIPB-2')); del(data.Items, r => ids.includes(r[0])); del(data.Students, r => r[0] === 'DIPB-2'); del(data.Staff, r => r[0] === 'رائد فصل - قسم الدبلوما'); bustTbl(); }  // تنظيف حتى لا تتأثر أعداد إعادة الضبط
    // إعادة ضبط التقارير (v12.1.45): مدير النظام فقط، معاينة ثم حذف بعبارة تأكيد، ضمن الفرع والمسار فقط
    { const AD = T('مدير النظام', '864209'), nRep = () => data.Reports.length - 1, nIt = () => data.Items.length - 1, nAhli = data.Reports.length - 1;
      ok(/غير مصرّح/.test(err(() => __api.api_purgeReports(M, { branch: 'salamah-b', track: 'diploma' }))) && /غير مصرّح/.test(err(() => __api.api_purgeReports(DC, { branch: 'salamah-b', track: 'diploma' }))), 'إعادة الضبط: مدير النظام فقط');
      ok(/اختر الفرع/.test(err(() => __api.api_purgeReports(AD, { track: 'all' }))), 'إعادة الضبط: الفرع إلزامي (لا «الكل»)');
      const pre = __api.api_purgeReports(AD, { branch: 'salamah-b', track: 'diploma' });
      ok(/تغيّر عدد التقارير/.test(err(() => __api.api_purgeReports(AD, { branch: 'salamah-b', track: 'diploma', expect: 99, confirm: 'حذف 1' }))) && nRep() === nAhli, 'إعادة الضبط: تغيّر العدد منذ المعاينة يرفض بسبب واضح');
      { const stg = data.Students.find(x => x[0] === 'DIPB-1'), pk = __api.api_purgeReports(AD, { branch: 'salamah-b', track: 'diploma', stage: 'kg' }), pa = __api.api_purgeReports(AD, { branch: 'salamah-b', track: 'diploma', stage: 'all' });
        ok(pk.reports === 0 && pk.stage === 'kg' && pa.reports === 1 && /مرحلة غير معروفة/.test(err(() => __api.api_purgeReports(AD, { branch: 'salamah-b', stage: 'zz' }))) && /مطابقة|لا تقارير/.test(err(() => __api.api_purgeReports(AD, { branch: 'salamah-b', track: 'diploma', stage: 'kg', confirm: 'حذف 0' }))) && nRep() === nAhli, 'إعادة الضبط: تصفية المرحلة (kg صفر، الكل 1، مرحلة خاطئة ترفض) بلا حذف'); }
      ok(pre.deleted === false && pre.reports === 1 && pre.students === 1 && pre.items >= 3 && nRep() === nAhli, 'إعادة الضبط: المعاينة بالأعداد بلا حذف');
      ok(/مطابقة/.test(err(() => __api.api_purgeReports(AD, { branch: 'salamah-b', track: 'diploma', confirm: 'حذف' }))) && nRep() === nAhli, 'إعادة الضبط: عبارة تأكيد خاطئة لا تحذف');
      ok(/رمز مدير النظام غير صحيح/.test(err(() => __api.api_purgeReports(AD, { branch: 'salamah-b', track: 'diploma', confirm: 'حذف 1', pin: '000000' }))) && /رمز مدير النظام غير صحيح/.test(err(() => __api.api_purgeReports(AD, { branch: 'salamah-b', track: 'diploma', confirm: 'حذف 1' }))) && nRep() === nAhli && data.Audit.some(r => r.includes('PURGE_PIN_FAIL')), 'إعادة الضبط: بلا رمز مدير النظام أو برمز خاطئ لا يحذف ويُسجَّل PURGE_PIN_FAIL');
      const it0 = nIt(), done = __api.api_purgeReports(AD, { branch: 'salamah-b', track: 'diploma', confirm: 'حذف 1', pin: '864209' });
      ok(done.deleted === true && nRep() === nAhli - 1 && nIt() === it0 - pre.items && !data.Reports.some(r => r.includes('DIPB-1')) && data.Reports.length > 1, 'إعادة الضبط: حذف تقارير الدبلوما بنين وبنودها فقط، وبقيت تقارير المسارات الأخرى');
      ok(data.Audit.some(r => r.includes('PURGE_REPORTS') && r.some(c => String(c).includes('reports=1'))) && __api.api_students(AD).some(x => x.id === 'DIPB-1'), 'إعادة الضبط: سجل التدقيق PURGE_REPORTS بالأعداد، والطالب نفسه باقٍ'); }
    { const n0 = data.Config.length; data.Config.push(['مدير المدرسة (EN)', 'Mr. Walid Haidar', 'x'], ['الدبلوما - الموجه', '', 'x']); cacheMap.delete('cfg_sign#n'); bustTbl();
      const sg = __api.api_me(M).signatures; data.Config.length = n0; cacheMap.delete('cfg_sign#n');
      ok(sg['مدير المدرسة (EN)'] === 'Mr. Waleed Bin Essa Haider' && sg['الدبلوما - الموجه'] === 'Mr. Tarek Bin Mansour' && sg['الأهلي - الثانوي - الوكيل'] === 'أ. البدر عبده الشريف' && sg['مديرة فرع السلامة بنات'] === 'أ. ملاك سعد المطيري', 'التوقيعات: الاسم القديم/الفارغ في Config لا يطغى على الأسماء المعتمدة'); }
    data.Students.pop(); data.Staff.pop(); bustTbl(); }
  ok(__api.api_transition(M, sid, 'SUBMITTED', 'يرجى مراجعة العبارات').status === 'SUBMITTED', 'المدير يعيد المعتمد للوكيل بسبب مكتوب');
  ok(/غير مسموحة/.test(err(() => __api.api_transition(M, sid, 'DRAFT', 'سبب'))), 'المدير لا يعيد تقريراً بانتظار الوكيل إلى المسودة (مراقبة لا تداخل)');
  const rm = __api.api_remind(M), rm2 = __api.api_remind(M);
  ok(rm.sent.length === 1 && rm.sent[0].count >= 1, 'تذكير الوكيل يُرسل لفرعه');
  ok(rm2.sent.length === 0 && rm2.wait.length === 1 && rm2.wait[0].minutes > 0 && rm2.wait[0].minutes <= 240, 'التذكير مقيّد مرة كل 4 ساعات لكل فرع');
  ok(/غير مصرّح/.test(err(() => __api.api_remind(C))) && /غير مصرّح/.test(err(() => __api.api_remind(D))) && /غير مصرّح/.test(err(() => __api.api_feed(C))) && /غير مصرّح/.test(err(() => __api.api_feed(D))), 'التذكير والتغذية للمدير/المهندس فقط');
  const rd = __api.api_boot(D).user.remind;
  ok(rd && /^\d{4}-\d\d-\d\dT/.test(rd.at) && !__api.api_boot(C).user.remind, 'الوكيل وحده يصله تنبيه التذكير');
  const fd = __api.api_feed(M), kinds = fd.rows.map(r => r.kind), js = JSON.stringify(fd);
  ok(['approve', 'return', 'remind'].every(k => kinds.includes(k)) && fd.rows.every(r => r.count > 0 && /^\d{4}-\d\d-\d\d/.test(r.hour) && r.role), 'تغذية المتابعة: أعداد مجمّعة بالساعة والدور ونوع الحدث');
  ok(!js.includes(sid) && !js.includes('طالب') && !js.includes('يرجى مراجعة'), 'التغذية بلا معرّفات طلاب ولا أسماء ولا نص الأسباب');
  ok(__api.api_transition(D, sid, 'APPROVED').status === 'APPROVED', 'الوكيل يعتمد بعد إعادة المدير');
  ok(__api.api_transition(C, sid, 'PUBLISHED').status === 'PUBLISHED', 'الموجه يصدّر المعتمد (صدر)');
  ok(__api.api_transition(M, sid, 'SUBMITTED', 'تصحيح بعد الإصدار').status === 'SUBMITTED' && __api.api_getReport(D, sid).status === 'SUBMITTED', 'المدير يعيد المصدَّر للوكيل بسبب');
  // فرع بلا وكيلة (الصالحية بنات): المديرة تعتمد وتعيد للمسودة فقط
  const CG = T('موجهة الابتدائي - الصالحية بنات', '7777'), MG = T('مديرة المدرسة - الصالحية بنات', '593027'), gid = __api.api_students(CG).filter(x => ['NONE', 'DRAFT'].includes(x.status))[0].id;
  fill(CG, gid); ok(__api.api_transition(CG, gid, 'SUBMITTED').status === 'REVIEWED', 'الصالحية: الإرسال يصل مديرة المدرسة مباشرة');
  ok(__api.api_transition(MG, gid, 'APPROVED').status === 'APPROVED', 'الصالحية: المديرة تعتمد');
  ok(/بلا وكيلة/.test(err(() => __api.api_transition(MG, gid, 'SUBMITTED', 'سبب'))), 'الصالحية: لا إعادة «للوكيل» (لا وكيلة)');
  ok(__api.api_transition(MG, gid, 'DRAFT', 'سبب').status === 'DRAFT', 'الصالحية: المديرة تعيد للمسودة');
  ok(!__api.api_feed(MG).rows.some(r => r.kind === 'remind') && __api.api_remind(MG).sent.length === 0, 'نطاق الفرع: مديرة الصالحية لا ترى تذكيرات البنين ولا ترسل لفرع بلا وكيلة'); }
// علامة «طُبع»: مستقلة عن الحالة، بتأكيد، وتُمسح عند الإعادة
{ const T = (u, p) => __api.api_login(u, p).token, err = f => { try { f(); return ''; } catch (e) { return e.message; } };
  const C = T('موجه الابتدائي', '1111'), D = T('وكيل الابتدائي', '2222'), M = T('مدير المدرسة', '482916'), me = id => __api.api_students(C).find(x => x.id === id);
  const sid = __api.api_students(C).filter(x => x.status === 'SUBMITTED')[0].id;
  ok(__api.api_transition(D, sid, 'APPROVED').status === 'APPROVED' && me(sid).printed === false, 'الطباعة: المعتمد بلا علامة طُبع افتراضياً');
  const r1 = __api.api_markPrinted(C, [sid, 'ZZZ-0', sid]);
  ok(r1.marked.length === 1 && r1.marked[0] === sid && r1.skipped.length === 1 && r1.skipped[0].reason === 'غير متاح', 'تسجيل الطباعة: يُسجَّل المعتمد، ويُتخطى المجهول، ولا يتكرر');
  ok(me(sid).printed === true && me(sid).status === 'APPROVED', 'علامة طُبع لا تغيّر الحالة');
  ok(__api.api_transition(C, sid, 'PUBLISHED').status === 'PUBLISHED' && me(sid).printed === true, 'صدر بعد الطباعة يحتفظ بعلامة طُبع');
  ok(/غير مصرّح/.test(err(() => __api.api_markPrinted(M, [sid]))), 'المدير مراقب فقط: لا يسجّل الطباعة');
  ok(/200/.test(err(() => __api.api_markPrinted(C, Array.from({ length: 201 }, (_, i) => 'X' + i)))), 'سقف 200 تقرير');
  // سجل المدير/المديرة (v12.1.45): حركة مستخدمي فرعه فقط، بلا أي سطر لمدير النظام ولا لفروع أخرى
  data.Audit.push([new Date(), 'مدير النظام', 'RESET_PINS', 'x', 'سطر إدارة اختباري']); data.Audit.push([new Date(), 'موجهة الابتدائي - الصالحية بنات', 'TRANSITION', 'x', 'DRAFT -> SUBMITTED سطر فرع آخر']);
  const aM = __api.api_audit(M);
  ok(aM.length > 0 && aM.every(a => a.email !== 'مدير النظام' && a.email !== 'owner' && !/الصالحية/.test(a.email)) && !JSON.stringify(aM).includes('سطر إدارة اختباري') && !JSON.stringify(aM).includes('سطر فرع آخر'), 'سجل مدير السلامة بنين: بلا أسطر مدير النظام ولا فرع آخر');
  ok(__api.api_audit(T('مدير النظام', '864209')).some(a => a.email === 'مدير النظام'), 'سجل مدير النظام يبقى كاملاً');
  ok(JSON.stringify(__api.api_audit(T('مدير النظام', '864209')).filter(a => a.action === 'PRINT_BULK')).includes('n=1') && !JSON.stringify(__api.api_audit(T('مدير النظام', '864209')).filter(a => a.action === 'PRINT_BULK')).includes(sid), 'تدقيق PRINT_BULK بالعدد فقط بلا معرّفات');
  ok(__api.api_transition(M, sid, 'SUBMITTED', 'مراجعة').status === 'SUBMITTED' && me(sid).printed === false && __api.api_markPrinted(C, [sid]).skipped[0].reason === 'غير معتمد', 'الإعادة تمسح علامة طُبع، وغير المعتمد لا يُسجَّل'); }
// عمود «اللغة» (v12.1.77): طلاب الروضة في الأهلي بتقرير إنجليزي يرون المكتبة الإنجليزية
{ const T = (u, p) => __api.api_login(u, p).token, C = T('موجه الابتدائي', '1111'), clr = () => { for (const k of Array.from(cacheMap.keys())) if (/^tbl_/.test(k)) cacheMap.delete(k); };
  const enN = () => __api.api_library(C).filter(l => l.lang === 'en' && l.text !== 'None').length, lib0 = enN();
  const hd = data.Students[0]; let col = hd.indexOf('اللغة'); if (col < 0) { hd.push('اللغة'); col = hd.length - 1; }
  const vis = new Set(__api.api_students(C).map(x => x.id)), row = data.Students.slice(1).find(r => vis.has(r[0])); const bak = row[col];
  const enRow = ['TST-EN-1', 'strength', 'Follows instructions (test).', 'all', 'TRUE', 'en', 'm']; data.Library.push(enRow);
  const lib1 = (clr(), enN()); row[col] = 'en'; clr();
  const st = __api.api_students(C).find(x => x.id === row[0]);
  ok(st && st.lang === 'en' && lib0 === 0 && lib1 === 0 && enN() > 0 && __api.api_boot(C).library.some(l => l.lang === 'en' && l.text !== 'None'), 'عمود «اللغة»=en: يظهر lang للطالب/ة وتُعاد المكتبة الإنجليزية لموجه الأهلي (ولا تُعاد بدونه)');
  row[col] = bak === undefined ? '' : bak; clr();
  const left = enN(); data.Library.splice(data.Library.indexOf(enRow), 1); clr();
  ok(left === 0, 'إزالة العمود تعيد المكتبة العربية فقط');
}
// طلب تعديل بعد الاعتماد (v12.1.76): الموجه وحده، فوري للمسودة، إشعار للوكيل بعدّاد، ملاحظة اختيارية
{ const T = (u, p) => __api.api_login(u, p).token, err = f => { try { f(); return ''; } catch (e) { return e.message; } };
  const C = T('موجه الابتدائي', '1111'), D = T('وكيل الابتدائي', '2222'), M = T('مدير المدرسة', '482916'), me = id => __api.api_students(C).find(x => x.id === id);
  const sid = __api.api_students(C).filter(x => x.status === 'SUBMITTED' || x.status === 'DRAFT')[0].id;
  if (me(sid).status === 'DRAFT') __api.api_transition(C, sid, 'SUBMITTED');
  ok(/للتقرير المعتمد أو الصادر/.test(err(() => __api.api_requestEdit(C, sid, 'x'))), 'طلب التعديل: مرفوض لتقرير غير معتمد');
  __api.api_transition(D, sid, 'APPROVED'); __api.api_markPrinted(C, [sid]);
  ok(/للموجه فقط/.test(err(() => __api.api_requestEdit(D, sid, 'x'))) && /للموجه فقط/.test(err(() => __api.api_requestEdit(M, sid, 'x'))), 'طلب التعديل: للموجه فقط (لا الوكيل ولا المدير)');
  ok(__api.api_editRequests(D).open === 0, 'العدّاد صفر قبل أي طلب');
  const r = __api.api_requestEdit(C, sid, 'تصحيح عبارة');
  ok(r.status === 'DRAFT' && me(sid).status === 'DRAFT' && me(sid).printed === false, 'طلب التعديل: يعود المعتمد للمسودة فوراً بلا موافقة ويُمسح «طُبع»');
  const e1 = __api.api_editRequests(D);
  ok(e1.open === 1 && e1.list[0].studentId === sid && e1.list[0].note === 'تصحيح عبارة' && e1.list[0].fromStatus === 'APPROVED' && e1.list[0].wasPrinted === true && !!e1.list[0].name && !!e1.list[0].classLabel && !!e1.list[0].department, 'الوكيل يرى الطلب: الاسم والصف والقسم والملاحظة وسبق الطباعة');
  ok(__api.api_boot(D).editOpen === 1, 'api_boot يعيد عدّاد طلبات التعديل');
  ok(__api.api_editRequests(M).list.length === 0 && __api.api_editRequests(C).list.length === 0, 'المدير (فرع فيه وكيل) والموجه لا يريان صندوق الطلبات');
  __api.api_transition(C, sid, 'SUBMITTED'); __api.api_transition(D, sid, 'APPROVED'); __api.api_transition(C, sid, 'PUBLISHED');
  const r2 = __api.api_requestEdit(C, sid, '');
  ok(r2.status === 'DRAFT' && __api.api_editRequests(D).open === 2 && __api.api_editRequests(D).list[0].fromStatus === 'PUBLISHED' && __api.api_editRequests(D).list[0].note === '', 'طلب التعديل على الصادر، بلا ملاحظة (اختيارية)، والعدّاد يزيد');
  const a1 = __api.api_ackEditRequests(D, [__api.api_editRequests(D).list[0].id]);
  ok(a1.open === 1, 'تم الاطلاع: ينقص العدّاد بمقدار الطلب المحدد');
  ok(__api.api_ackEditRequests(D, []).open === 0 && __api.api_boot(D).editOpen === 0, 'تم الاطلاع على الكل: العدّاد صفر');
  ok(/EDIT_REQUEST/.test(JSON.stringify(__api.api_audit(T('مدير النظام', '864209')).filter(a => a.action === 'EDIT_REQUEST'))), 'التدقيق يسجّل EDIT_REQUEST');
}
// مفاتيح الخصائص (v12.1.79): الإنفاذ في الخادم بحسب الدور والفرع، ومدير النظام لا يتأثر
{ const T = (u, p) => __api.api_login(u, p).token, err = f => { try { f(); return ''; } catch (e) { return e.message; } };
  const A = T('مدير النظام', '864209'), C = T('موجه الابتدائي', '1111'), D = T('وكيل الابتدائي', '2222'), M = T('مدير المدرسة', '482916');
  const all = __api.api_featuresGet(A); ok(all.features.length === 6 && all.features.every(f => !f.off && !f.r.length && !f.b.length), 'الخصائص: كلها مفعّلة افتراضياً');
  ok(/غير مصرّح/.test(err(() => __api.api_featuresGet(C))) && /غير مصرّح/.test(err(() => __api.api_featuresSet(M, 'messages', { off: true }))), 'الخصائص: لمدير النظام فقط (لا الموجه ولا المدير)');
  ok(/غير معروفة/.test(err(() => __api.api_featuresSet(A, 'nope', { off: true }))), 'الخصائص: ميزة غير معروفة تُرفض');
  ok(__api.api_boot(C).user.features.request_edit === true, 'api_boot يعيد خريطة الخصائص للمستخدم');
  __api.api_featuresSet(A, 'request_edit', { off: true });
  ok(/معطّلة مؤقتاً/.test(err(() => __api.api_requestEdit(C, 'x', ''))) && __api.api_boot(C).user.features.request_edit === false, 'التعطيل للجميع: الخادم يرفض طلب التعديل والواجهة تعرف');
  __api.api_featuresSet(A, 'request_edit', {});
  ok(!/معطّلة مؤقتاً/.test(err(() => __api.api_requestEdit(C, 'x', ''))), 'إعادة التفعيل تعيد عمل الخاصية');
  const v = __api.api_featuresSet(A, 'bulk_actions', { r: ['counselor', 'admin'], b: ['nope'] }).features.find(f => f.id === 'bulk_actions');
  ok(v.r.join() === 'counselor' && v.b.length === 0, 'الخصائص: الأدوار والفروع غير الصالحة تُهمَل (مدير النظام لا يُعطَّل)');
  ok(/معطّلة مؤقتاً/.test(err(() => __api.api_bulkApply(C, ['x'], [], false))) && /معطّلة مؤقتاً/.test(err(() => __api.api_bulkTransition(C, ['x'], 'SUBMITTED', ''))), 'التعطيل بحسب الدور: الموجه ممنوع من الجماعي (تطبيق ونقل)');
  ok(!/معطّلة مؤقتاً/.test(err(() => __api.api_bulkTransition(D, ['x'], 'APPROVED', ''))) && __api.api_boot(D).user.features.bulk_actions === true, 'التعطيل بحسب الدور: الوكيل غير متأثر');
  ok(!/معطّلة مؤقتاً/.test(err(() => __api.api_bulkTransition(A, ['x'], 'APPROVED', ''))), 'مدير النظام لا يتأثر بأي إيقاف');
  const mb = __api.api_me(M).branches.map(b => b.key).filter(k => k !== 'all');
  ok(__api.api_switchList(M).length > 0, 'تبديل المستخدم متاح للمدير افتراضياً');
  __api.api_featuresSet(A, 'switch_user', { b: mb });
  ok(__api.api_switchList(M).length === 0 && /معطّلة مؤقتاً/.test(err(() => __api.api_switchUser(M, 'موجه الابتدائي'))) && __api.api_switchList(A).length > 0, 'التعطيل بحسب الفرع: المدير لا يبدّل ومدير النظام يبقى');
  __api.api_featuresSet(A, 'switch_user', {});
  __api.api_featuresSet(A, 'overview', { r: ['principal'] });
  ok(/معطّلة مؤقتاً/.test(err(() => __api.api_overview(M))) && __api.api_overview(A).rows.length > 0, 'تقرير الحالة الشامل: يُعطَّل للمدير ويبقى لمدير النظام');
  __api.api_featuresSet(A, 'overview', {}); __api.api_featuresSet(A, 'bulk_actions', {});
  ok(__api.api_featuresGet(A).features.every(f => !f.off && !f.r.length && !f.b.length) && JSON.stringify(__api.api_audit(A).filter(a => a.action === 'FEATURE_SET')).includes('FEATURE_SET'), 'الخصائص: عادت كلها مفعّلة، والتدقيق يسجّل FEATURE_SET');
}
// مراسلة مدير النظام (v12.1.79): الطلبات والحالات والردود والعدّادات
{ const T = (u, p) => __api.api_login(u, p).token, err = f => { try { f(); return ''; } catch (e) { return e.message; } };
  const A = T('مدير النظام', '864209'), C = T('موجه الابتدائي', '1111'), D = T('وكيل الابتدائي', '2222'), SECRET = 'تحتاج الواجهة زر تصدير إضافي للطلاب';
  const n0 = __api.api_ticketList(A).list.length, o0 = __api.api_ticketList(A).open;
  ok(__api.api_ticketList(C).list.length === 0, 'المراسلة: الموجه بلا طلبات في البداية');
  ok(/نوع الطلب/.test(err(() => __api.api_ticketCreate(C, 'zzz', SECRET))) && /قصير/.test(err(() => __api.api_ticketCreate(C, 'note', 'ab'))) && /يستقبل الطلبات/.test(err(() => __api.api_ticketCreate(A, 'note', SECRET))), 'المراسلة: التحقق من النوع والطول، ومدير النظام لا يرسل');
  const M = T('مدير المدرسة', '482916');
  ok(__api.api_boot(M).user.features.messages === true && !!__api.api_ticketCreate(M, 'bug', 'بلاغ من مدير المدرسة للتجربة').id, 'المراسلة: مدير المدرسة يرسل أيضاً');
  const t1 = __api.api_ticketCreate(C, 'improve', SECRET).id;
  ok(__api.api_ticketList(C).list.length === 1 && __api.api_ticketList(C).open === 0, 'المراسلة: المرسل يرى طلبه بلا إشعار على نفسه');
  ok(__api.api_ticketList(A).open === o0 + 2 && __api.api_ticketList(A).list[0].unread && __api.api_boot(A).user.ticketOpen === o0 + 2, 'المراسلة: مدير النظام يرى الطلب غير مقروء وعدّاد boot');
  ok(__api.api_ticketList(D).list.length === 0 && /غير مصرّح/.test(err(() => __api.api_ticketGet(D, t1))) && /غير مصرّح/.test(err(() => __api.api_ticketReply(D, t1, 'محاولة اطلاع'))), 'المراسلة: لا يرى المستخدم طلب غيره');
  ok(__api.api_ticketGet(A, t1).open === o0 + 1 && __api.api_ticketGet(A, t1).detail.messages.length === 1, 'المراسلة: فتح الطلب يُعلّمه مقروءاً');
  const r1 = __api.api_ticketReply(A, t1, 'وصلتنا ملاحظتك ونراجعها');
  ok(r1.detail.ticket.status === 'REVIEW' && __api.api_ticketList(C).open === 1 && __api.api_boot(C).user.ticketOpen === 1, 'المراسلة: رد المدير يحوّل «جديد» إلى «تحت المراجعة» ويصل المرسل إشعار');
  ok(__api.api_ticketGet(C, t1).open === 0 && __api.api_ticketGet(C, t1).detail.messages.length === 2, 'المراسلة: المرسل يفتح الرد فينتهي الإشعار');
  ok(/غير مصرّح/.test(err(() => __api.api_ticketStatus(C, t1, 'DONE', '', ''))), 'المراسلة: تغيير الحالة لمدير النظام فقط');
  ok(/ملاحظة/.test(err(() => __api.api_ticketStatus(A, t1, 'REJECTED', '', ''))) && /ملاحظة/.test(err(() => __api.api_ticketStatus(A, t1, 'NEEDINFO', '', ''))) && /غير صالحة/.test(err(() => __api.api_ticketStatus(A, t1, 'NEW', '', ''))), 'المراسلة: «مرفوض» و«يحتاج توضيحاً» تتطلبان ملاحظة، ولا رجوع إلى «جديد» يدوياً');
  __api.api_ticketStatus(A, t1, 'WORKING', '', '');
  ok(__api.api_ticketList(C).list[0].status === 'WORKING' && __api.api_ticketList(C).open === 1, 'المراسلة: «جاري العمل» تصل المرسل كإشعار');
  const cur = __api.api_me(A).version, d1 = __api.api_ticketStatus(A, t1, 'DONE', '', '').detail;
  ok(d1.ticket.status === 'DONE' && d1.ticket.version === cur && /الإصدار/.test(d1.messages[d1.messages.length - 1].text), 'المراسلة: «تم» تُسجَّل بإصدار الخادم الحالي افتراضياً');
  const d2 = __api.api_ticketStatus(A, t1, 'DONE', 'v12.9.9', '').detail; ok(d2.ticket.version === 'v12.9.9', 'المراسلة: يمكن تحديد رقم إصدار آخر');
  const d3 = __api.api_ticketReply(C, t1, 'ما زالت المشكلة قائمة عندي').detail; ok(d3.ticket.status === 'NEW' && d3.ticket.version === '', 'المراسلة: رد المرسل على طلب منتهٍ يعيد فتحه');
  ok(__api.api_ticketStatus(A, t1, 'REJECTED', '', 'خارج نطاق المنصة حالياً').detail.ticket.status === 'REJECTED', 'المراسلة: الرفض بسبب');
  for (let i = 0; i < 5; i++) __api.api_ticketCreate(C, 'note', 'ملاحظة رقم ' + i + ' للتجربة');
  ok(/طلبات مفتوحة/.test(err(() => __api.api_ticketCreate(C, 'note', 'ملاحظة سادسة للتجربة'))), 'المراسلة: سقف خمسة طلبات مفتوحة للمستخدم الواحد');
  __api.api_featuresSet(A, 'messages', { r: ['counselor'] });
  ok(/معطّلة مؤقتاً/.test(err(() => __api.api_ticketCreate(C, 'note', 'ملاحظة بعد التعطيل'))) && /معطّلة مؤقتاً/.test(err(() => __api.api_ticketList(C))) && __api.api_boot(C).user.ticketOpen === 0 && __api.api_ticketList(A).list.length === n0 + 7, 'المراسلة: تعطيلها يمنع الموجه ولا يمس صندوق مدير النظام');
  __api.api_featuresSet(A, 'messages', {});
  const au = JSON.stringify(__api.api_audit(A).filter(a => /^TICKET_/.test(a.action)));
  ok(/TICKET_NEW/.test(au) && /TICKET_STATUS/.test(au) && /TICKET_REPLY/.test(au) && !au.includes(SECRET), 'المراسلة: التدقيق يسجّل الأحداث دون نص الطلب');
}
// أسماء موجهة/وكيلة الروضة بالإنجليزية (v12.1.78): مفاتيح (EN) ضمن التوقيعات بأسماء افتراضية معتمدة
{ const sg = __api.api_me(__api.api_login('موجه الابتدائي', '1111').token).signatures, kc = 'السلامة بنات - الأهلي - رياض الأطفال - الموجهة (EN)', kd = 'السلامة بنات - الأهلي - رياض الأطفال - الوكيلة (EN)';
  ok(sg[kc] === "Ms. Albaida'a Adnan Hafez" && sg[kd] === 'Ms. Hind Hindi Alghanmi', 'الخادم يعيد اسمي موجهة/وكيلة الروضة بالإنجليزية (افتراضياً)'); }
{ const g = __apiFns.doGet(); ok(!/createHtmlOutputFromFile/.test(String(g.h === undefined)) && /fcoodee\.github\.io\/dar-alforsan-behavior-reports\//.test(g.h) && /target="_top"/.test(g.h) && /فتح المنصة/.test(g.h) && !/google\.script\.run|api_login|الرمز/.test(g.h), 'رابط Apps Script (doGet) يحوّل إلى رابط GitHub ولا يعرض واجهة المنصة'); }
ok(errs.filter(e => !/ERR_TUNNEL|fonts/.test(e)).length === 0, 'لا أخطاء JavaScript ' + JSON.stringify(errs));
  console.log(out.join('\n')); await b.close(); process.exit(out.some(x => x.startsWith('فشل')) ? 1 : 0);
})().catch(e => { console.log(out.join('\n')); console.log('ERR', e.message); process.exit(1); });
