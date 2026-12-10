/* تهيئة المعاينة: بذر بيانات افتراضية بكل الأقسام، ثم google.script.run يستدعي Code.gs الحقيقي. */
(function () {
  var D = window.DEMO, data = window.__DATA, LATENCY = [120, 320];
  var AR = { primary: 'ابتدائي', middle: 'متوسط', secondary: 'ثانوي' };
  function pad(n, w) { return String(n).padStart(w, '0'); }
  if (!window.__seeded) {
    setup(); // Code.gs: ينشئ الأوراق والرؤوس وصفوف Config
    var S = data.Students, cnt = { P: 0, M: 0, S: 0 };
    D.students.forEach(function (s) { S.push([s.id, 'الأهلي', AR[s.stage], s.grade, s.section, s.name, '', 'نعم']); });
    // الدبلوما: أسماء افتراضية واضحة (Student G-NN)
    var G = [[3, '', 13], [4, '', 20], [5, '', 14], [6, '', 20], [7, '', 18], [8, 'A', 18], [8, 'B', 15], [9, '', 13], [10, '', 17]], dc = { P: 0, M: 0, S: 0 };
    G.forEach(function (g) { var st = g[0] <= 6 ? 'P' : g[0] <= 9 ? 'M' : 'S', stAr = g[0] <= 6 ? 'ابتدائي' : g[0] <= 9 ? 'متوسط' : 'ثانوي';
      for (var i = 1; i <= g[2]; i++) { dc[st]++; var nm = 'Student ' + g[0] + (g[1] || '') + '-' + pad(i, 2); S.push(['DIP-' + st + '-' + pad(dc[st], 4), 'الدبلوما الأمريكية', stAr, 'Grade ' + g[0], g[1], nm, nm, 'نعم']); } });
    // التربية الخاصة: 12 فصلاً بأسماء رمزية
    var SP = [['ابتدائي', 'الرابع الابتدائي', 'فصل المجد', 7], ['ابتدائي', 'الرابع الابتدائي', 'فصل التعاون', 6], ['ابتدائي', 'الخامس الابتدائي', 'فصل الزهور', 6], ['ابتدائي', 'الخامس الابتدائي', 'فصل العُلا', 7],
      ['ابتدائي', 'السادس الابتدائي', 'فصل الأوائل', 7], ['ابتدائي', 'السادس الابتدائي', 'فصل الرواد', 7], ['ابتدائي', 'السادس الابتدائي', 'فصل النجوم', 7],
      ['متوسط', 'الأول المتوسط', 'فصل الأبطال', 6], ['متوسط', 'الثاني المتوسط', 'فصل القمة', 6], ['متوسط', 'الثالث المتوسط', 'فصل المستقبل', 6], ['ثانوي', 'الأول الثانوي', 'فصل الفرسان', 7], ['ثانوي', 'الثاني الثانوي', 'فصل الهمة', 7]], sc = { 'ابتدائي': 0, 'متوسط': 0, 'ثانوي': 0 }, k = 0;
    SP.forEach(function (c) { var pf = c[0] === 'ابتدائي' ? 'P' : c[0] === 'متوسط' ? 'M' : 'S';
      for (var i = 0; i < c[3]; i++) { sc[c[0]]++; k++; S.push(['SPE-' + pf + '-' + pad(sc[c[0]], 4), 'التربية الخاصة', c[0], c[1], c[2], 'طالب تجريبي ' + k, '', 'نعم']); } });
    // الموظفون: حسابات الأدوار (الرمز للمدير والمهندس فقط)
    var T = data.Staff;
    [['موجه الابتدائي', 'الأهلي'], ['وكيل الابتدائي', 'الأهلي'], ['موجه المتوسط والثانوي', 'الأهلي'], ['وكيل المتوسط والثانوي', 'الأهلي'], ['موجه قسم الدبلوما', 'الدبلوما الأمريكية'], ['وكيل قسم الدبلوما', 'الدبلوما الأمريكية'], ['موجه قسم التربية الخاصة', 'التربية الخاصة'], ['وكيل قسم التربية الخاصة', 'التربية الخاصة']]
      .forEach(function (r) { T.push([r[0], r[0], r[1], '', '', 'نعم', '', '']); });
    T.push(['مدير المدرسة', 'مدير المدرسة', 'الكل', 'الكل', '1111', 'نعم', '', '']);
    T.push(['مدير النظام', 'مدير النظام', 'الكل', 'الكل', '2222', 'نعم', '', '']);
    // المكتبة: عربي + إنجليزي
    var L = data.Library, EN = window.__LIB_EN;
    D.library.forEach(function (l) { L.push([l.id, l.category, l.text, 'all', 'TRUE', 'ar']); });
    D.library.forEach(function (l) { if (EN[l.id]) L.push([l.id + '-EN', l.category, EN[l.id], 'all', 'TRUE', 'en']); });
    // تقارير نموذجية بحالات مختلفة لترى المعاينة حيّة
    var R = data.Reports, I = data.Items, now = new Date().toISOString();
    function sample(sid, status, lang, n) {
      var rid = 'R-demo' + pad(R.length, 3), pick = function (cat, c) { return L.filter(function (r) { return r[1] === cat && r[5] === lang; }).slice(n, n + c); };
      R.push([rid, sid, '1448-1449', 'S1P1', status, 'موجه الابتدائي', now, now, status === 'APPROVED' || status === 'REVIEWED' ? 'وكيل الابتدائي' : '', status === 'APPROVED' ? 'مدير المدرسة' : '', '']);
      [['strength', 3], ['improve', 3], ['recommend', 2]].forEach(function (cc) { pick(cc[0], cc[1]).forEach(function (r, i) { I.push([rid, cc[0], r[2], 'library', i + 1]); }); });
    }
    sample('AHL-P-0001', 'APPROVED', 'ar', 0); sample('AHL-P-0002', 'SUBMITTED', 'ar', 3); sample('AHL-P-0003', 'DRAFT', 'ar', 6);
    sample('AHL-P-0004', 'REVIEWED', 'ar', 9); sample('DIP-P-0001', 'APPROVED', 'en', 0); sample('SPE-P-0001', 'APPROVED', 'ar', 12);
    window.__persist();
  }
  // google.script.run: كل استدعاء يشغّل دالة Code.gs الحقيقية مع تأخير يشبه الشبكة
  function mk(ok, fail) {
    return new Proxy({}, { get: function (_, name) {
      if (name === 'withSuccessHandler') return function (f) { return mk(f, fail); };
      if (name === 'withFailureHandler') return function (f) { return mk(ok, f); };
      return function () {
        var a = Array.prototype.slice.call(arguments);
        setTimeout(function () {
          try { var v = window[name].apply(null, a); window.__persist(); ok && ok(JSON.parse(JSON.stringify(v === undefined ? null : v))); }
          catch (e) { fail && fail({ message: e.message }); }
        }, LATENCY[0] + Math.random() * (LATENCY[1] - LATENCY[0]));
      };
    } });
  }
  window.google = { script: { run: mk() } };
})();
