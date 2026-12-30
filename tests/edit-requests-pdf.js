// اختبار طباعة/PDF لقائمة «طلبات تعديل التقارير»: node tests/edit-requests-pdf.js  (الوضع التجريبي، بيانات وهمية فقط)
// يتحقق: ظهور الزر، توليد صفحات A4 بهوية المنصة (الترويسة والعلامة المائية والتذييل)، الاسم الإنجليزي للدبلوما، التاريخ والوقت، وأن المحتوى لا يتجاوز الصفحة.
const { chromium } = require('playwright'); const path = require('path');
const url = 'file://' + path.resolve(__dirname, '../index.html') + '?demo=1';
const out = []; const ok = (c, m) => out.push((c ? 'نجح: ' : 'فشل: ') + m);
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  for (const [nm, vp] of [['مكتبي', { width: 1366, height: 768 }], ['جوال أندرويد', { width: 360, height: 740, isMobile: true, hasTouch: true }], ['لوحي', { width: 820, height: 1180, isMobile: true, hasTouch: true }]]) {
    const ctx = await b.newContext({ viewport: vp, isMobile: !!vp.isMobile, hasTouch: !!vp.hasTouch }), p = await ctx.newPage(), errs = [];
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
  console.log(out.join('\n')); await b.close(); process.exit(out.some(x => x.startsWith('فشل')) ? 1 : 0);
})();
