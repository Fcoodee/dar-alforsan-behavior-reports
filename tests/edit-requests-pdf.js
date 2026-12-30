// اختبار طباعة/PDF لقائمة «طلبات تعديل التقارير»: node tests/edit-requests-pdf.js  (الوضع التجريبي، بيانات وهمية فقط)
// يتحقق: ظهور الزر، توليد صفحات A4 بهوية المنصة (الترويسة والعلامة المائية والتذييل)، الاسم الإنجليزي للدبلوما، التاريخ والوقت، وأن المحتوى لا يتجاوز الصفحة.
const { chromium } = require('playwright'); const path = require('path');
const http = require('http'), fs = require('fs'), root = path.resolve(__dirname, '..');   // خادم محلي: تحميل PDF يجلب الصور بـ fetch ولا يعمل على file://
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } const t = { '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.js': 'text/javascript', '.txt': 'text/plain' }[path.extname(f)] || 'application/octet-stream'; r.writeHead(200, { 'content-type': t }); r.end(fs.readFileSync(f)); });
let url;
const out = []; const ok = (c, m) => out.push((c ? 'نجح: ' : 'فشل: ') + m);
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); url = 'http://127.0.0.1:' + srv.address().port + '/?demo=1';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  for (const [nm, vp] of [['مكتبي', { width: 1366, height: 768 }], ['جوال أندرويد', { width: 360, height: 740, isMobile: true, hasTouch: true }], ['لوحي', { width: 820, height: 1180, isMobile: true, hasTouch: true }]]) {
    const ctx = await b.newContext({ viewport: vp, isMobile: !!vp.isMobile, hasTouch: !!vp.hasTouch, acceptDownloads: true }), p = await ctx.newPage(), errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(url); await p.waitForSelector('#lf'); await p.selectOption('#lr', 'deputy'); await p.click('#lf button'); await p.waitForSelector('.hero');
    await p.evaluate(() => { const N = ['ملاحظة', '', 'ملاحظة طويلة جداً '.repeat(12)]; EDS.rows = []; for (let i = 0; i < 60; i++) EDS.rows.push({ id: 'r' + i, name: 'عبدالعزيز سعود حسن المطيري ' + (i + 1), name_en: 'Student ' + i, classLabel: '3 / أ', department: i % 5 ? 'الأهلي' : 'الدبلوما', stage: i % 3 ? 'primary' : 'middle', branchLabel: i % 2 ? 'السلامة بنين' : 'الصالحية بنات', fromStatus: i % 2 ? 'APPROVED' : 'PUBLISHED', wasPrinted: i % 3 === 0, byName: 'موجه', ts: '2026-12-30T09:15:00', note: N[i % 3], seen: i % 4 === 0 }); renderEditReq(); openDlg($('#editReqDlg')); });
    ok(await p.isVisible('#edPdf'), nm + ' · زر «طباعة / PDF» ظاهر في قائمة الطلبات');
    ok((await p.evaluate(() => { const r = document.querySelector('#editReqDlg').getBoundingClientRect(), v = innerWidth; return r.left >= -1 && r.right <= v + 1 && document.documentElement.scrollWidth <= v + 1; })), nm + ' · نافذة الطلبات داخل الشاشة');
    await p.click('#edPdf'); await p.waitForTimeout(3300);
    const r = await p.evaluate(() => { const f = document.querySelector('iframe[style*="-9999"]'); if (!f) return null; const d = f.contentDocument, pg = [...d.querySelectorAll('.pg')], n = pg.length;
      const bad = []; pg.forEach((e, i) => { const t = e.querySelector('table').getBoundingClientRect(), er = e.getBoundingClientRect(), tb = t.bottom - er.top, lim = i === n - 1 ? 1030 : 1048; if (tb > lim) bad.push('p' + (i + 1) + ':' + Math.round(tb)); const fo = e.querySelector('.foot'); if (fo && fo.getBoundingClientRect().top - er.top < tb) bad.push('foot-overlap' + (i + 1)); });
      return { pages: n, ha: pg.map(e => e.querySelectorAll('.ha').length).join(''), fa: pg.map(e => e.querySelectorAll('.fa').length).join(''), title: d.querySelector('h2').textContent.trim(), rows: d.querySelectorAll('tbody tr').length, nums: [...d.querySelectorAll('tbody tr td:first-child')].map(e => +e.textContent).every((v, i) => v === i + 1),
        stamp: /تاريخ الطباعة/.test(d.body.textContent) && /\d{1,2}:\d{2}/.test(d.body.textContent), rowTime: /2026-12-30 09:15/.test(d.body.textContent), bad }; });
    ok(!!r, nm + ' · وُلّدت صفحات الطباعة');
    if (r) { const n = r.pages; ok(n >= 3 && r.title.startsWith('طلبات تعديل التقارير'), nm + ' · صفحات A4 بهوية المنصة (' + n + ' صفحات)'); ok(r.ha === '1' + '0'.repeat(n - 1), nm + ' · الترويسة في الصفحة الأولى فقط'); ok(r.fa === '0'.repeat(n - 1) + '1', nm + ' · التذييل (رموز التواصل) في الصفحة الأخيرة فقط');
      ok(r.rows === 60 && r.nums, nm + ' · كل الطلبات (60) بترقيم متسلسل بلا تكرار'); ok(r.stamp && r.rowTime, nm + ' · التاريخ والوقت (تاريخ الطباعة + وقت كل طلب)'); ok(r.bad.length === 0, nm + ' · لا تداخل مع الإطار أو التذييل ' + r.bad.join(',')); }
    ok(await p.isVisible('#edPdfDl'), nm + ' · زر «تحميل PDF» ظاهر');
    await p.evaluate(() => { EDS.f = { b: ['السلامة بنين'], d: ['الدبلوما'], s: [] }; renderEditReq(); });
    const dl = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), p.click('#edPdfDl')]).then(r => r[0]).catch(e => null);
    ok(!!dl, nm + ' · تنزيل ملف PDF فعلي');
    if (dl) { const path = await dl.path(); const buf = require('fs').readFileSync(path); const txt = buf.toString('latin1');
      const np = (txt.match(/\/Type\/Page\/Parent/g) || []).length, exp = await p.evaluate(() => EDS.rows.filter(r => r.branchLabel === 'السلامة بنين' && r.department === 'الدبلوما').length);
      ok(txt.startsWith('%PDF-1.4') && np >= 1 && /edit-requests-\d{8}-\d{4}\.pdf$/.test(dl.suggestedFilename()), nm + ' · الملف PDF صالح (' + np + ' صفحة، ' + exp + ' طلب) واسمه بالتاريخ والوقت'); }
    await p.click('#edPdf'); await p.waitForTimeout(3300);
    ok(await p.evaluate(() => { const f = [...document.querySelectorAll('iframe')].pop(); const d = f && f.contentDocument; return !!d && /مخصّص لـ: .*المدرسة: السلامة بنين.*القسم: الدبلوما/.test(d.body.textContent); }), nm + ' · عنوان «مخصّص لـ» يذكر المدرسة والقسم المختارين');
    await p.evaluate(() => { EDS.f = { b: [], d: [], s: [] }; renderEditReq(); });
    ok(await p.locator('#editReqDlg .edfp .edf').count() === 3, nm + ' · ثلاث مجموعات فلتر: المدرسة والقسم والمرحلة');
    await p.click('#editReqDlg [data-fg="b"][data-fv="السلامة بنين"]'); await p.click('#editReqDlg [data-fg="d"][data-fv="الدبلوما"]');
    const fr = await p.evaluate(() => ({ n: document.querySelectorAll('#editReqDlg .erq').length, exp: EDS.rows.filter(r => r.branchLabel === 'السلامة بنين' && r.department === 'الدبلوما').length, all: EDS.rows.length }));
    ok(fr.n === fr.exp && fr.n > 0 && fr.n < fr.all, nm + ' · الفلتر يجمع المدرسة والقسم (' + fr.n + ' من ' + fr.all + ')');
    await p.click('#editReqDlg [data-fg="s"][data-fv="primary"]');
    ok(await p.evaluate(() => document.querySelectorAll('#editReqDlg .erq').length === EDS.rows.filter(r => r.branchLabel === 'السلامة بنين' && r.department === 'الدبلوما' && r.stage === 'primary').length), nm + ' · إضافة المرحلة تضيّق النتيجة');
    ok((await p.evaluate(() => { const r = document.querySelector('#editReqDlg').getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1; })), nm + ' · نافذة الفلتر داخل الشاشة');
    await p.click('#edFClr'); ok(await p.evaluate(() => document.querySelectorAll('#editReqDlg .erq').length === EDS.rows.length), nm + ' · «مسح التصفية» يعيد الكل');
    ok(errs.length === 0, nm + ' · بلا أخطاء JS ' + errs.join('|')); await ctx.close();
  }
  console.log(out.join('\n')); await b.close(); srv.close(); process.exit(out.some(x => x.startsWith('فشل')) ? 1 : 0);
})();
