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
    // البنات: فرعا الصالحية والسلامة (بيانات افتراضية: طالبة تجريبية N / Student G-NN)
    // الصالحية بنات: نفس بنية شيت الفرع (أعداد حقيقية بأسماء افتراضية): ابتدائي 1–6 + الأول المتوسط
    var SLH = [['الأول الابتدائي', 'ابتدائي', 'أ', 12], ['الأول الابتدائي', 'ابتدائي', 'ب', 12], ['الثاني الابتدائي', 'ابتدائي', 'أ', 6], ['الثالث الابتدائي', 'ابتدائي', 'أ', 6], ['الثالث الابتدائي', 'ابتدائي', 'ب', 4], ['الرابع الابتدائي', 'ابتدائي', 'أ', 8], ['الخامس الابتدائي', 'ابتدائي', 'أ', 18], ['السادس الابتدائي', 'ابتدائي', 'أ', 7], ['الأول المتوسط', 'متوسط', 'أ', 6]], hn = { 'ابتدائي': 0, 'متوسط': 0 };
    SLH.forEach(function (c) { for (var i = 0; i < c[3]; i++) { hn[c[1]]++; S.push(['SLH-' + (c[1] === 'ابتدائي' ? 'P' : 'M') + '-' + pad(hn[c[1]], 4), 'الأهلي', c[1], c[0], c[2], ((/^(الأول|الثاني|الثالث) الابتدائي/.test(c[0]) && i % 4 === 3) ? 'طالب تجريبي ص' : 'طالبة تجريبية ص') + (hn.ابتدائي + hn.متوسط), '', 'نعم', 'الصالحية بنات', (/^(الأول|الثاني|الثالث) الابتدائي/.test(c[0]) && i % 4 === 3) ? 'بنين' : '']); } });
    var GRL = [
      ['السلامة بنات', 'SLG', 'الأهلي', [['رياض الأطفال', 'K', ['رياض أطفال 1', 'رياض أطفال 2', 'رياض أطفال 3']], ['ابتدائي', 'P', ['الأول الابتدائي', 'الثاني الابتدائي', 'الثالث الابتدائي', 'الرابع الابتدائي', 'الخامس الابتدائي', 'السادس الابتدائي']], ['متوسط', 'M', ['الأول المتوسط', 'الثاني المتوسط', 'الثالث المتوسط']], ['ثانوي', 'S', ['الأول الثانوي', 'الثاني الثانوي', 'الثالث الثانوي']]]],
      ['السلامة بنات', 'SGD', 'الدبلوما الأمريكية', [['رياض الأطفال', 'K', ['KG 1', 'KG 2', 'KG 3']], ['ابتدائي', 'P', ['Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5', 'Grade 6']], ['متوسط', 'M', ['Grade 7', 'Grade 8', 'Grade 9']], ['ثانوي', 'S', ['Grade 10', 'Grade 11', 'Grade 12']]]],
      ['السلامة بنات', 'SGS', 'التربية الخاصة', [['ابتدائي', 'P', ['الرابع الابتدائي فصل البراعم', 'الخامس الابتدائي فصل الورود']], ['متوسط', 'M', ['الأول المتوسط فصل الياسمين']], ['ثانوي', 'S', ['الأول الثانوي فصل الأمل']]]]
    ], gc = {};
    GRL.forEach(function (g) { g[3].forEach(function (st) { st[2].forEach(function (gr) {
      var spl = gr.split(' فصل '), grade = spl[0], sec = spl[1] ? 'فصل ' + spl[1] : 'أ', key = g[1] + st[1];
      for (var i = 1; i <= 5; i++) { gc[key] = (gc[key] || 0) + 1; var nm = g[2] === 'الدبلوما الأمريكية' ? 'Student F' + grade.replace(/\D/g, '') + '-' + pad(i, 2) : 'طالبة تجريبية ' + gc[key] + (st[1] === 'K' ? ' (روضة)' : '');
        S.push([g[1] + '-' + st[1] + '-' + pad(gc[key], 4), g[2], st[0], grade, sec, nm, g[2] === 'الدبلوما الأمريكية' ? nm : '', 'نعم', g[0]]); } }); }); });
    // الموظفون: حسابات الأدوار (الرمز للمدير والمهندس فقط)
    var T = data.Staff;
    [['موجه الابتدائي', 'الأهلي'], ['وكيل الابتدائي', 'الأهلي'], ['موجه المتوسط والثانوي', 'الأهلي'], ['وكيل المتوسط والثانوي', 'الأهلي'], ['موجه قسم الدبلوما', 'الدبلوما الأمريكية'], ['وكيل قسم الدبلوما', 'الدبلوما الأمريكية'], ['موجه قسم التربية الخاصة', 'التربية الخاصة'], ['وكيل قسم التربية الخاصة', 'التربية الخاصة']]
      .forEach(function (r) { T.push([r[0], r[0], r[1], '', '', 'نعم', '', '']); });
    T.push(['مدير المدرسة', 'مدير المدرسة', 'الكل', 'الكل', '1111', 'نعم', '', '']);
    T.push(['مدير النظام', 'مدير النظام', 'الكل', 'الكل', '2222', 'نعم', '', '']);
    addMissingStaff(); // Code.gs: حسابات البنات (موجهة/وكيلة لكل مرحلة) ومديرة كل فرع
    T.forEach(function (r) { if (r[0] === 'مديرة المدرسة - الصالحية بنات') r[4] = '3333'; if (r[0] === 'مديرة المدرسة - السلامة بنات') r[4] = '4444'; });
    // المكتبة: عربي + إنجليزي
    var L = data.Library, EN = window.__LIB_EN;
    D.library.forEach(function (l) { L.push([l.id, l.category, l.text, 'all', 'TRUE', 'ar']); });
    D.library.forEach(function (l) { if (EN[l.id]) L.push([l.id + '-EN', l.category, EN[l.id], 'all', 'TRUE', 'en']); });
    D.library.forEach(function (l) { L.push([l.id + '-F', l.category, window.__LIB_AR_F[l.id] || l.text, 'all', 'TRUE', 'ar', 'f']); if (window.__LIB_EN_F[l.id]) L.push([l.id + '-EN-F', l.category, window.__LIB_EN_F[l.id], 'all', 'TRUE', 'en', 'f']); });
    // تقارير نموذجية بحالات مختلفة لترى المعاينة حيّة
    var R = data.Reports, I = data.Items, now = new Date().toISOString();
    function sample(sid, status, lang, n, g) {
      g = g || 'm'; var rid = 'R-demo' + pad(R.length, 3), pick = function (cat, c) { return L.filter(function (r) { return r[1] === cat && r[5] === lang && (r[6] || 'm') === g; }).slice(n, n + c); };
      R.push([rid, sid, '1448-1449', 'S1P1', status, 'موجه الابتدائي', now, now, status === 'APPROVED' || status === 'REVIEWED' ? 'وكيل الابتدائي' : '', status === 'APPROVED' ? 'مدير المدرسة' : '', '']);
      [['strength', 3], ['improve', 3], ['recommend', 2]].forEach(function (cc) { pick(cc[0], cc[1]).forEach(function (r, i) { I.push([rid, cc[0], r[2], 'library', i + 1]); }); });
    }
    sample('AHL-P-0001', 'APPROVED', 'ar', 0); sample('AHL-P-0002', 'SUBMITTED', 'ar', 3); sample('AHL-P-0003', 'DRAFT', 'ar', 6);
    sample('AHL-P-0004', 'REVIEWED', 'ar', 9); sample('SLG-P-0001', 'APPROVED', 'ar', 0, 'f'); sample('SLG-K-0001', 'DRAFT', 'ar', 4, 'f'); sample('SGD-P-0001', 'APPROVED', 'en', 0, 'f'); sample('SLH-P-0001', 'SUBMITTED', 'ar', 6, 'f'); sample('DIP-P-0001', 'APPROVED', 'en', 0); sample('SPE-P-0001', 'APPROVED', 'ar', 12);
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
