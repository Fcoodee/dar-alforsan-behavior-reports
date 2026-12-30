/**
 * تقرير الأداء السلوكي والأكاديمي — الخلفية (Google Sheets + Apps Script)
 *
 * سكربت مرتبط بالشيت (Container-bound). الشيت يملكه مدير النظام فقط ولا يُشارك مع المعلمين؛
 * الجميع يدخل عبر تطبيق الويب أو عبر صفحة GitHub Pages التي تستدعي doPost (الوصول: أي شخص، بلا تسجيل Google)؛ الحماية في رمز كل دور، والتصفية حسب القسم والمرحلة تتم هنا في الخادم.
 *
 * الدخول: بحساب دور (اسم المستخدم = اسم الدور مثل «وكيل الابتدائي») ورمز دخول من ورقة Staff،
 * بلا بريد إلكتروني. تُعطى جلسة (token) تُحفظ في CacheService لست ساعات.
 * لاحقاً يمكن إضافة مستخدمين بأسمائهم الشخصية بصفوف جديدة دون تغيير الكود.
 *
 * الأعمدة تُقرأ بأسمائها (عربية أو إنجليزية)، فلا يتعطل السكربت لو تغيّر ترتيبها أو أُضيف عمود.
 * لا يحتوي هذا الملف أي بيانات طلاب أو رموز دخول. البيانات تُدخل في الشيت فقط.
 */

var VERSION = 'v12.1.80';
var YEAR = '1448-1449';
// الفترات: دورتان في كل فصل دراسي. الفترة الحالية تُضبط من ورقة Config (المفتاح «الفترة الحالية»)؛ الافتراضي S1P1.
// issue = تاريخ إصدار التقرير الافتراضي (ISO) وفق التقويم الرسمي لوزارة التعليم 1448: S1P1 آخر يوم قبل إجازة الخريف (الخميس 19-11-2026)، S1P2 آخر يوم دراسة قبل إجازة منتصف العام (الخميس 7-1-2027).
// يمكن تجاوزه من ورقة Config بالمفتاح «تاريخ إصدار الفترة الحالية» (القيمة yyyy-MM-dd).
var PERIODS = { S1P1: { semester: 'الفصل الدراسي الأول', label: 'الفترة الأولى', issue: '2026-11-19' }, S1P2: { semester: 'الفصل الدراسي الأول', label: 'الفترة الثانية', issue: '2027-01-07' },
                S2P1: { semester: 'الفصل الدراسي الثاني', label: 'الفترة الأولى', issue: '' }, S2P2: { semester: 'الفصل الدراسي الثاني', label: 'الفترة الثانية', issue: '' } };
var DEFAULT_PERIOD = 'S1P1';
// أسماء الموقِّعين في أسفل التقرير. تُقرأ من ورقة Config (المفتاح = اسم الدور كما هنا، والقيمة = الاسم)، وهذه القيم افتراضية إن غاب المفتاح.
// الخانة الفارغة تظهر خط توقيع بلا اسم. مدير المدرسة واحد لكل الأقسام.
var SIGN_DEFAULTS = { 'الأهلي - الابتدائي - الموجه': 'أ. أحمد كمال خلاف', 'الأهلي - الابتدائي - الوكيل': 'أ. محمد بن ناصر آل عامر', 'مدير المدرسة': 'أ. وليد بن عيسى حيدر', 'مدير المدرسة (EN)': 'Mr. Waleed Bin Essa Haider',
  'الأهلي - المتوسط - الوكيل': 'أ. البدر عبده الشريف', 'الأهلي - الثانوي - الوكيل': 'أ. البدر عبده الشريف',
  'الأهلي - المتوسط - الموجه': 'أ. سعد عبدالخالق القرني', 'الأهلي - الثانوي - الموجه': 'أ. سعد عبدالخالق القرني',
  'الدبلوما - الموجه': 'Mr. Tarek Bin Mansour', 'مديرة فرع السلامة بنات': 'أ. ملاك سعد المطيري',
  'السلامة بنات - التربية الخاصة - الموجهة': 'أ. تاله خالد الإمام', 'السلامة بنات - التربية الخاصة - الوكيلة': 'أ. نورة الحارثي',
  'السلامة بنات - الأهلي - المتوسط والثانوي - الموجهة': 'أ. فايزة بخيت الجهني', 'السلامة بنات - الأهلي - المتوسط والثانوي - الوكيلة': 'أ. مها عويض الحارثي',
  'السلامة بنات - الدبلوما - الموجهة': 'Ms. Fawziyah Mobaraki', 'السلامة بنات - الدبلوما - الوكيلة': 'Ms. Amal Hameed Alabssi', 'مديرة فرع السلامة بنات (EN)': 'Ms. Malak Al Moteri',
  'التربية الخاصة - الموجه': 'أ. يوسف أيمن الشرقاوي', 'التربية الخاصة - الوكيل': 'أ. أشرف خيري إبراهيم',
  'السلامة بنات - الأهلي - رياض الأطفال - الموجهة (EN)': "Ms. Albaida'a Adnan Hafez", 'السلامة بنات - الأهلي - رياض الأطفال - الوكيلة (EN)': 'Ms. Hind Hindi Alghanmi' };
var ROLES = ['counselor', 'deputy', 'principal', 'admin', 'classlead'];  // classlead = رائد فصل (الدبلوما بنين): يكتب المسودة ويرسلها للموجه فقط
var STAGES = ['kg', 'primary', 'middle', 'secondary'];
// الفروع: بنين/بنات. خانة «الفرع» الفارغة = السلامة بنين (للتوافق مع البيانات الحالية).
var BRANCHES = { 'salamah-b': { label: 'السلامة بنين', gender: 'm' }, 'salihiyah-g': { label: 'الصالحية بنات', gender: 'f' }, 'salamah-g': { label: 'السلامة بنات', gender: 'f' } };
var DEFAULT_BRANCH = 'salamah-b';
var BRANCH_MAP = { 'السلامة بنين': 'salamah-b', 'salamah-b': 'salamah-b', 'السلامة بنات': 'salamah-g', 'salamah-g': 'salamah-g', 'الصالحية بنات': 'salihiyah-g', 'الصالحية': 'salihiyah-g', 'salihiyah-g': 'salihiyah-g', 'الكل': 'all', 'all': 'all' };
function branchOf_(v) { var t = String(v === null || v === undefined ? '' : v).trim(); return t ? (BRANCH_MAP[t] || t.toLowerCase()) : DEFAULT_BRANCH; }
/** الصفوف المختلطة (بنين وبنات) لكل فرع: الاستثناء الوحيد لقاعدة «جنس الفرع». الصالحية: من الأول إلى الثالث الابتدائي. */
// فروع لا توجد فيها وكيلة: تنتقل التقارير المرسلة مباشرة إلى مديرة المدرسة
var NO_DEPUTY = { 'salihiyah-g': true };
// الدبلوما بنين (السلامة) بلا وكيل حالياً: يعتمد المدير. (على مستوى القسم لا الفرع)
function noDep_(stu) { return !!NO_DEPUTY[branchOf_(stu.branch)]; }
// الدبلوما بنين (السلامة): لا وكيل. موجه القسم هو من يعتمد ويصدر ويقوم بدور الوكيل (قرار المالك)، فيُعامَل سياقه كوكيل في ctxOfRow_؛ والمدير مراقب كبقية الفروع.
// السلامة بنات: الروضة (تمهيدي/روضة/KG) والصفوف 1–3 بمسميات المصدر كما هي (الأهلي «الأول الابتدائية»، الخاصة «اولى ابتدائي»، الدبلوما «1 Grade»/«Grade 2»)
var MIXED_GRADES = { 'salihiyah-g': /^(الأول|الثاني|الثالث) الابتدائي/,
  'salamah-g': /^(KG\s*\d*\b|تمهيدي|تدخل|روضة|(الأول|الثاني|الثالث) الابتدائي|(اول[ىي]?|ثاني|ثالث) ابتدائي|[123] Grade\b|Grade [123]\b)/i };
/** جنس الطالب/ة يحدد صياغة التقرير. افتراضياً جنس الفرع؛ وعمود «الجنس» (بنين/بنات) يُعتمد **فقط** في الصفوف المختلطة المعرّفة أعلاه. التوقيعات بحسب الفرع دائماً. */
function genderOf_(stu, bi) {
  var key = branchOf_(stu && stu.branch), re = MIXED_GRADES[key], g = trim_(stu && stu.gender).toLowerCase();
  if (re && re.test(trim_(stu.grade))) {
    if (['مذكر', 'بنين', 'ذكر', 'ولد', 'طالب', 'm', 'male', 'boy', 'boys'].indexOf(g) >= 0) return 'm';
    if (['مؤنث', 'بنات', 'أنثى', 'انثى', 'بنت', 'طالبة', 'f', 'female', 'girl', 'girls'].indexOf(g) >= 0) return 'f';
  }
  return (bi && bi.gender) || 'm';
}
// الهيكل: الفرع ← المسار (القسم الحالي) ← المراحل
var ORG = [
  { branch: 'salamah-b', tracks: [{ dept: 'الأهلي', stages: ['primary', 'middle', 'secondary'] }, { dept: 'الدبلوما الأمريكية', stages: ['primary', 'middle', 'secondary'] }, { dept: 'التربية الخاصة', stages: ['primary', 'middle', 'secondary'] }] },
  { branch: 'salihiyah-g', tracks: [{ dept: 'الأهلي', stages: ['primary', 'middle'] }] },
  { branch: 'salamah-g', tracks: [{ dept: 'الأهلي', stages: ['kg', 'primary', 'middle', 'secondary'] }, { dept: 'الدبلوما الأمريكية', stages: ['kg', 'primary', 'middle', 'secondary'] }, { dept: 'التربية الخاصة', stages: ['primary', 'middle', 'secondary'] }] }
];
var STAGE_LABEL = { kg: 'رياض الأطفال', primary: 'الابتدائي', middle: 'المتوسط', secondary: 'الثانوي' };
var STAGE_LABEL_DIP = { kg: 'KG', primary: 'Primary', middle: 'Middle', secondary: 'High' };
var TRACK_SHORT = { 'الأهلي': 'الأهلي', 'الدبلوما الأمريكية': 'الدبلوما', 'التربية الخاصة': 'التربية الخاصة' };
/** مفتاح اسم الموقّع في Config. بنين: المفاتيح القديمة كما هي. بنات: الفرع - المسار - المرحلة - الدور. */
function signKey_(branch, dept, stage, role) {
  var tr = TRACK_SHORT[dept] || dept;
  if (branch === 'salamah-b') return (tr === 'الأهلي' ? 'الأهلي - ' + STAGE_LABEL[stage] : tr) + ' - ' + role;
  var rr = role === 'الموجه' ? 'الموجهة' : 'الوكيلة', u = branch === 'salamah-g' ? uniG_(dept, stage) : null;
  if (u) return BRANCHES[branch].label + ' - ' + tr + ' - ' + (u.lab ? u.lab + ' - ' : '') + rr;  // حساب وتوقيع موحّدان (قرار المالك)
  return BRANCHES[branch].label + ' - ' + tr + ' - ' + STAGE_LABEL[stage] + ' - ' + rr;
}
/** السلامة بنات: مجموعات حساب موحّد لكل دور (موجهة/وكيلة) تشمل عدة مراحل. التربية الخاصة والدبلوما: كل المراحل؛ الأهلي: المتوسط والثانوي معاً. */
var UNI_G = [
  { dept: 'التربية الخاصة', lab: '', stages: ['primary', 'middle', 'secondary'], acc: 'قسم التربية الخاصة', stage: 'الكل' },
  { dept: 'الدبلوما الأمريكية', lab: '', stages: ['kg', 'primary', 'middle', 'secondary'], acc: 'مسار الدبلوما', stage: 'الكل' },
  { dept: 'الأهلي', lab: 'المتوسط والثانوي', stages: ['middle', 'secondary'], acc: 'المرحلة المتوسطة والثانوية', stage: 'المتوسط+الثانوي' }];
function uniG_(dept, stage) { for (var i = 0; i < UNI_G.length; i++) if (UNI_G[i].dept === dept && (!stage || UNI_G[i].stages.indexOf(stage) >= 0)) return UNI_G[i]; return null; }
/** مفاتيح التوقيع القديمة (لكل مرحلة) لمجموعة موحّدة: يُرجَع إليها إن خلا المفتاح الموحّد (توافق مع ما سُجّل قبل التوحيد). */
function legacyG_(u, role) { return u.stages.map(function (st) { return BRANCHES['salamah-g'].label + ' - ' + (TRACK_SHORT[u.dept] || u.dept) + ' - ' + STAGE_LABEL[st] + ' - ' + role; }); }
/** حسابات الأدوار للبنات (موجهة ووكيلة لكل مرحلة في كل فرع ومسار) + مديرة لكل فرع. */
function girlsAccounts_() {
  var out = [];
  ORG.forEach(function (o) {
    if (BRANCHES[o.branch].gender !== 'f') return;
    o.tracks.forEach(function (t) {
      var ug = o.branch === 'salamah-g' ? uniG_(t.dept) : null;
      if (ug) {  // حساب واحد لكل دور يشمل مراحل المجموعة (قرار المالك)
        [['موجهة', 'موجهة'], ['وكيلة', 'وكيلة']].forEach(function (w) {
          out.push({ username: w[0] + ' ' + ug.acc + ' - ' + BRANCHES[o.branch].label, role: w[1], dept: t.dept, stage: ug.stage, branch: BRANCHES[o.branch].label, pin: '' });
        });
        if (ug.stages.length === t.stages.length) return;  // المجموعة تغطي كل مراحل المسار
      }
      t.stages.forEach(function (st) {
        if (ug && ug.stages.indexOf(st) >= 0) return;
        var lab = t.dept === 'الأهلي' ? STAGE_LABEL[st] : t.dept === 'الدبلوما الأمريكية' ? 'الدبلوما ' + STAGE_LABEL_DIP[st] : 'التربية الخاصة ' + STAGE_LABEL[st];
        [['موجهة', 'موجهة'], ['وكيلة', 'وكيلة']].filter(function (w) { return !(w[0] === 'وكيلة' && NO_DEPUTY[o.branch]); }).forEach(function (w) {
          out.push({ username: w[0] + ' ' + lab + ' - ' + BRANCHES[o.branch].label, role: w[1], dept: t.dept, stage: STAGE_LABEL[st], branch: BRANCHES[o.branch].label, pin: '' });
        });
      });
    });
    out.push({ username: o.branch === 'salamah-g' ? 'مديرة مدارس البنات' : 'مديرة المدرسة - ' + BRANCHES[o.branch].label, role: 'مديرة المدرسة', dept: 'الكل', stage: 'الكل', branch: BRANCHES[o.branch].label, pin: '' });
  });
  return out;
}
var SIGN_KEYS = (function () {
  var k = [];
  ORG.forEach(function (o) { o.tracks.forEach(function (t) {
    if (o.branch === 'salamah-b' && t.dept === 'الأهلي') t.stages.forEach(function (st) { k.push(signKey_(o.branch, t.dept, st, 'الموجه'), signKey_(o.branch, t.dept, st, 'الوكيل')); });
    else if (o.branch === 'salamah-b') k.push(signKey_(o.branch, t.dept, 'primary', 'الموجه'), signKey_(o.branch, t.dept, 'primary', 'الوكيل'));
    else t.stages.forEach(function (st) { k.push(signKey_(o.branch, t.dept, st, 'الموجه'), signKey_(o.branch, t.dept, st, 'الوكيل')); });
  }); });
  k.push('ختم الدبلوما بنين', 'ختم السلامة بنين', 'ختم التربية الخاصة بنين', 'ختم السلامة بنات الأهلي', 'ختم السلامة بنات الدبلوما', 'مدير المدرسة', 'مدير المدرسة (EN)', 'مديرة فرع الصالحية', 'مديرة فرع السلامة بنات', 'مديرة فرع الصالحية (EN)', 'مديرة فرع السلامة بنات (EN)');
  k.push(signKey_('salamah-g', 'الأهلي', 'kg', 'الموجه') + ' (EN)', signKey_('salamah-g', 'الأهلي', 'kg', 'الوكيل') + ' (EN)');  // اسما موجهة/وكيلة الروضة بالإنجليزية (تقارير KG3)
  UNI_G.forEach(function (u) { ['الموجهة', 'الوكيلة'].forEach(function (r) { legacyG_(u, r).forEach(function (x) { k.push(x); }); }); });
  return k.filter(function (x, i) { return k.indexOf(x) === i; });
})();

var CATS = ['strength', 'improve', 'recommend'];
var MAX = { strength: 4, improve: 4, recommend: 3 };
var MAX_CUSTOM_LEN = 120;
var SESSION_SECONDS = 6 * 3600;
var ADMIN_SESSION_SECONDS = 3600; // مدير النظام: ساعة واحدة فقط
var SESSION_BY_ROLE = { admin: 3600, principal: 3600, deputy: 6 * 3600, counselor: 6 * 3600, classlead: 6 * 3600 }; // مدة الجلسة لكل دور (ثوانٍ)
function sessionSecs_(role) { return SESSION_BY_ROLE[role] || SESSION_SECONDS; }
/** الثواني المتبقية من جلسة token (للعدّاد في الواجهة). */
function tokLeft_(token) {
  var raw = token ? CacheService.getScriptCache().get('tok_' + token) : null; if (!raw) return 0;
  var e = JSON.parse(raw).exp; return e ? Math.max(0, Math.round((e - Date.now()) / 1000)) : 0;
}
var MAX_FAILS = 5;
var LOCK_SECONDS = 60;
var MAX_FAILS_ALL = 40;   // حدّ عام للمحاولات الخاطئة في الدقيقة عبر كل الحسابات (يحدّ من التخمين الموزّع)

// أسماء الأعمدة المقبولة لكل مفتاح داخلي (الأولى هي الاسم المعتمد عند الإنشاء)
var HDR = {
  Students: { id: ['رقم الطالب (داخلي)', 'id'], department: ['القسم', 'department'], stage: ['المرحلة', 'stage'], grade: ['الصف', 'grade'],
              section: ['الشعبة', 'section'], branch: ['الفرع', 'branch'], gender: ['الجنس', 'gender'], lang: ['اللغة', 'lang'], name: ['الاسم بالعربية', 'name'], name_en: ['الاسم بالإنجليزية', 'name_en'], active: ['فعّال', 'active'] },
  Staff:    { username: ['اسم المستخدم', 'username'], role: ['الدور', 'role'], department: ['القسم', 'department'], stage: ['المرحلة', 'stage'],
              pin: ['رمز الدخول', 'pin'], active: ['فعّال', 'active'], name: ['الاسم', 'name'], branch: ['الفرع', 'branch'], email: ['البريد (اختياري)', 'البريد (دومين المدرسة)', 'email'] },
  Library:  { id: ['id'], category: ['category'], text: ['text'], stage: ['stage'], active: ['active'], lang: ['lang', 'اللغة'], gender: ['gender', 'الجنس'] },
  Config:   { key: ['المفتاح', 'key'], value: ['القيمة', 'value'], note: ['ملاحظة', 'note'] },
  Reports:  { id: ['id'], studentId: ['studentId'], year: ['year'], period: ['period'], status: ['status'], createdBy: ['createdBy'], createdAt: ['createdAt'],
              updatedAt: ['updatedAt'], reviewedBy: ['reviewedBy'], approvedBy: ['approvedBy'], pdfUrl: ['pdfUrl'], printedAt: ['printedAt'] },
  Items:    { reportId: ['reportId'], category: ['category'], text: ['text'], source: ['source'], order: ['order'] },
  Audit:    { ts: ['ts'], email: ['email'], action: ['action'], target: ['target'], detail: ['detail'] },
  EditRequests: { id: ['id'], ts: ['ts'], studentId: ['studentId'], branch: ['branch'], fromStatus: ['fromStatus'], wasPrinted: ['wasPrinted'], note: ['note'], by: ['by'], byName: ['byName'], seen: ['seen'], seenBy: ['seenBy'], seenAt: ['seenAt'] },
  Tickets: { id: ['id'], ts: ['ts'], type: ['type'], status: ['status'], version: ['version'], by: ['by'], byName: ['byName'], role: ['role'], branch: ['branch'], preview: ['preview'], lastBy: ['lastBy'], lastAt: ['lastAt'], userReadAt: ['userReadAt'], adminReadAt: ['adminReadAt'], msgCount: ['msgCount'] },
  TicketMsgs: { tid: ['tid'], ts: ['ts'], who: ['who'], by: ['by'], byName: ['byName'], text: ['text'] }
};
var HDR_ORDER = {
  Students: ['id', 'department', 'stage', 'grade', 'section', 'name', 'name_en', 'active', 'branch', 'gender'],
  Staff: ['username', 'role', 'department', 'stage', 'pin', 'active', 'name', 'email', 'branch'],
  Library: ['id', 'category', 'text', 'stage', 'active', 'lang', 'gender'],
  Config: ['key', 'value', 'note'],
  Reports: ['id', 'studentId', 'year', 'period', 'status', 'createdBy', 'createdAt', 'updatedAt', 'reviewedBy', 'approvedBy', 'pdfUrl', 'printedAt'],
  Items: ['reportId', 'category', 'text', 'source', 'order'],
  Audit: ['ts', 'email', 'action', 'target', 'detail'],
  EditRequests: ['id', 'ts', 'studentId', 'branch', 'fromStatus', 'wasPrinted', 'note', 'by', 'byName', 'seen', 'seenBy', 'seenAt'],
  Tickets: ['id', 'ts', 'type', 'status', 'version', 'by', 'byName', 'role', 'branch', 'preview', 'lastBy', 'lastAt', 'userReadAt', 'adminReadAt', 'msgCount'],
  TicketMsgs: ['tid', 'ts', 'who', 'by', 'byName', 'text']
};

var DEPT_MAP = { 'الأهلي': 'ahli', 'الاهلي': 'ahli', 'ahli': 'ahli', 'الدبلوما الأمريكية': 'diploma', 'الدبلوما': 'diploma', 'diploma': 'diploma',
                 'التربية الخاصة': 'special', 'special': 'special', 'الكل': 'all', 'all': 'all' };
var STAGE_MAP = { 'الابتدائي': 'primary', 'الابتدائية': 'primary', 'المتوسط': 'middle', 'المتوسطة': 'middle', 'الثانوي': 'secondary', 'الثانوية': 'secondary', 'رياض الأطفال': 'kg', 'رياض اطفال': 'kg', 'روضة': 'kg', 'kg': 'kg', 'kg school': 'kg', 'ابتدائي': 'primary', 'primary': 'primary', 'متوسط': 'middle', 'middle': 'middle', 'ثانوي': 'secondary', 'secondary': 'secondary', 'الكل': 'all', 'all': 'all' };
var ROLE_MAP = { 'موجهة': 'counselor', 'موجهة طلابية': 'counselor', 'وكيلة': 'deputy', 'وكيلة شؤون الطالبات': 'deputy', 'مديرة المدرسة': 'principal', 'مديرة': 'principal', 'موجه طلابي': 'counselor', 'counselor': 'counselor', 'وكيل شؤون الطلاب': 'deputy', 'deputy': 'deputy',
                 'مدير المدرسة': 'principal', 'principal': 'principal', 'مدير النظام': 'admin', 'admin': 'admin', 'رائد فصل': 'classlead', 'classlead': 'classlead' };
// أدوار بمسمى الوظيفة والمرحلة معاً (اسم الدور = اسم المستخدم): تُستنتج المرحلة منها إن تُركت خانة المرحلة فارغة
var POS_MAP = { 'موجه الابتدائي': ['counselor', 'primary'], 'موجه المتوسط': ['counselor', 'middle'], 'موجه الثانوي': ['counselor', 'secondary'],
                'وكيل الابتدائي': ['deputy', 'primary'], 'وكيل المتوسط': ['deputy', 'middle'], 'وكيل الثانوي': ['deputy', 'secondary'],
                'موجه المتوسط والثانوي': ['counselor', ['middle', 'secondary']], 'وكيل المتوسط والثانوي': ['deputy', ['middle', 'secondary']],
                'موجه قسم الدبلوما': ['counselor', ['primary', 'middle', 'secondary'], 'diploma'], 'وكيل قسم الدبلوما': ['deputy', ['primary', 'middle', 'secondary'], 'diploma'], 'رائد فصل - قسم الدبلوما': ['classlead', ['primary', 'middle', 'secondary'], 'diploma'],
                'موجه قسم التربية الخاصة': ['counselor', ['primary', 'middle', 'secondary'], 'special'], 'وكيل قسم التربية الخاصة': ['deputy', ['primary', 'middle', 'secondary'], 'special'] };

// الحالة الحالية -> { الحالة التالية: الأدوار المسموح لها بالنقلة }
var TRANSITIONS = {
  DRAFT:     { SUBMITTED: ['counselor', 'deputy', 'admin', 'classlead'] },
  SUBMITTED: { APPROVED: ['deputy', 'admin'], DRAFT: ['deputy', 'admin'] },  // الوكيل يعتمد مباشرة (REVIEWED للفروع بلا وكيلة فقط: تعتمدها مديرة المدرسة)
  REVIEWED:  { APPROVED: ['principal', 'admin'], DRAFT: ['deputy', 'principal', 'admin'] },
  // «صدر» = PUBLISHED: يصدّره الموجه أو الوكيل. المدير/المديرة مراقب: يعيد للوكيل (SUBMITTED) بسبب مكتوب فقط (وفي فرع بلا وكيلة: للمسودة، يضبطها transition_)
  APPROVED:  { PUBLISHED: ['counselor', 'deputy', 'admin'], DRAFT: ['deputy', 'principal', 'admin'], SUBMITTED: ['principal', 'admin'] },
  PUBLISHED: { DRAFT: ['deputy', 'principal', 'admin'], SUBMITTED: ['principal', 'admin'] }
};
var REMIND_GAP_MS = 4 * 3600 * 1000;
var EDITABLE = { DRAFT: true };

/* ───────────── أدوات الأعمدة والقيم ───────────── */

function trim_(v) { return String(v === null || v === undefined ? '' : v).trim(); }
function period_() {
  var cache = CacheService.getScriptCache(), c = cache.get('cfg_period');
  if (c && PERIODS[c]) return c;
  var p = DEFAULT_PERIOD;
  try {
    var row = table_('Config').filter(function (r) { return ['الفترة الحالية', 'period'].indexOf(trim_(r.key)) >= 0; })[0];
    if (row && PERIODS[trim_(row.value)]) p = trim_(row.value);
  } catch (e) {}
  cache.put('cfg_period', p, 60);
  return p;
}
function issueDate_(c) {
  var d = PERIODS[c].issue;
  try {
    var row = table_('Config').filter(function (r) { return ['تاريخ إصدار الفترة الحالية', 'issue_date'].indexOf(trim_(r.key)) >= 0; })[0];
    if (row) {
      var v = row.value;
      if (v && typeof v.getTime === 'function') d = Utilities.formatDate(v, 'Asia/Riyadh', 'yyyy-MM-dd');
      else if (/^\d{4}-\d{2}-\d{2}$/.test(trim_(v))) d = trim_(v);
    }
  } catch (e) {}
  return d;
}
function signatures_() {
  var cached = cget_('cfg_sign');
  if (cached) return cached;
  var out = {}; SIGN_KEYS.forEach(function (k) { out[k] = SIGN_DEFAULTS[k] || ''; });
  try { table_('Config').forEach(function (r) { var k = trim_(r.key); if (SIGN_KEYS.indexOf(k) >= 0) { var nv = trim_(r.value); /* الخانة الفارغة لا تمحو الاسم الافتراضي؛ والتهجئة القديمة لاسم المدير تُهمَل */
      if (nv && !(k === 'مدير المدرسة (EN)' && /walid|haidar\b/i.test(nv))) out[k] = nv; }
    else if (/ \(توقيع\)$/.test(k) && SIGN_KEYS.indexOf(k.replace(/ \(توقيع\)$/, '')) >= 0) { var v = trim_(r.value); if (/^data:image\/png;base64,[A-Za-z0-9+\/=]{20,60000}$/.test(v)) out[k] = v; } }); } catch (e) {}
  UNI_G.forEach(function (g) { ['الموجهة', 'الوكيلة'].forEach(function (r) {  // السلامة بنات: إن خلا المفتاح الموحّد (صورة أو اسماً) فمن أول مفتاح مرحلة مسجَّل
    var u = signKey_('salamah-g', g.dept, g.stages[0], r === 'الموجهة' ? 'الموجه' : 'الوكيل'), leg = legacyG_(g, r), i;
    if (!/^data:image/.test(out[u + ' (توقيع)'] || '')) for (i = 0; i < leg.length; i++) if (/^data:image/.test(out[leg[i] + ' (توقيع)'] || '')) { out[u + ' (توقيع)'] = out[leg[i] + ' (توقيع)']; break; }
    if (out[u] === (SIGN_DEFAULTS[u] || '')) for (i = 0; i < leg.length; i++) if (out[leg[i]]) { out[u] = out[leg[i]]; break; }
  }); });
  cput_('cfg_sign', out, 60);
  return out;
}
function periodInfo_() { var c = period_(); return { code: c, semester: PERIODS[c].semester, label: PERIODS[c].label, date: issueDate_(c) }; }
function repOf_(r, P) { return r.year === YEAR && (trim_(r.period) || DEFAULT_PERIOD) === P; }

function norm_(map, v) { var t = trim_(v); return map[t] || t.toLowerCase(); }
function list_(map, v) { return trim_(v).split(/[+،,]/).map(trim_).filter(Boolean).map(function (x) { return norm_(map, x); }); }
function truthy_(v) { return v === true || ['نعم', 'true', 'yes', 'y', '1'].indexOf(trim_(v).toLowerCase()) >= 0; }
function roleInfo_(text) {
  var t = trim_(text);
  var m = POS_MAP[t];
  if (m) { var st = [].concat(m[1]); return { role: m[0], stage: st[0], stages: st, dept: m[2] || null }; }
  return { role: norm_(ROLE_MAP, t), stage: null, stages: [], dept: null };
}

/** يقرأ ورقة كمصفوفة كائنات بمفاتيح داخلية، مع رقم الصف _row. */
function table_(name) {
  var sh = SpreadsheetApp.getActive().getSheetByName(name);
  if (!sh) throw new Error('الورقة غير موجودة: ' + name);
  var v = sh.getDataRange().getValues();
  if (!v.length) return [];
  var head = v.shift(), keyAt = [];
  head.forEach(function (h, j) {
    var t = trim_(h), found = null;
    Object.keys(HDR[name]).forEach(function (k) { if (HDR[name][k].indexOf(t) >= 0) found = k; });
    keyAt[j] = found;
  });
  var out = [];
  v.forEach(function (r, i) {
    var o = { _row: i + 2 }, any = false;
    keyAt.forEach(function (k, j) { if (k) { o[k] = r[j]; if (trim_(r[j]) !== '') any = true; } });
    if (any) out.push(o);
  });
  return out;
}

/* ───────────── ذاكرة مؤقتة (تقلّل قراءة الأوراق) ─────────────
   Staff 60ث · Students 300ث · Library 600ث · Reports 90ث (وتُمسح عند كل كتابة). تعديل الورقة يدوياً يظهر خلال هذه المدد، أو شغّل refreshCache(). */
var CHUNK = 40000;
function cget_(key) {
  var c = CacheService.getScriptCache(), n = parseInt(c.get(key + '#n') || '0', 10);
  if (!n) return null;
  var keys = []; for (var i = 0; i < n; i++) keys.push(key + '#' + i);
  var m = c.getAll(keys), str = '';
  for (var j = 0; j < n; j++) { if (m[keys[j]] === undefined || m[keys[j]] === null) return null; str += m[keys[j]]; }
  try { return JSON.parse(str); } catch (e) { return null; }
}
function cput_(key, val, ttl) {
  var str = JSON.stringify(val), o = {}, n = 0;
  for (var i = 0; i < str.length; i += CHUNK) { o[key + '#' + n] = str.slice(i, i + CHUNK); n++; }
  o[key + '#n'] = String(n);
  try { CacheService.getScriptCache().putAll(o, ttl); } catch (e) {}
}
function cdel_(key) {
  var c = CacheService.getScriptCache(), n = parseInt(c.get(key + '#n') || '0', 10), keys = [key + '#n'];
  for (var i = 0; i < n; i++) keys.push(key + '#' + i);
  try { c.removeAll(keys); } catch (e) {}
}
function tableC_(name, ttl) {
  var k = 'tbl_' + name, v = cget_(k);
  if (v) return v;
  v = table_(name); cput_(k, v, ttl); return v;
}
function bust_(name) { cdel_('tbl_' + name); }
function bustAll_() { ['Staff', 'Students', 'Library', 'Reports'].forEach(bust_); CacheService.getScriptCache().remove('cfg_period'); cdel_('cfg_sign'); }
/** شغّلها من المحرر بعد تعديل الأوراق يدوياً لتظهر التغييرات فوراً. */
function refreshCache() { bustAll_(); Logger.log('تم مسح الذاكرة المؤقتة.'); }

/** صفوف بنود تقرير معيّن (مرتبة تصاعدياً): TextFinder إن توفّر، وإلا مسح الورقة. */
function itemRows_(sh, head, id) {
  var c = 0; head.forEach(function (h, j) { if (HDR.Items.reportId.indexOf(trim_(h)) >= 0) c = j + 1; });
  var lr = sh.getLastRow(); if (lr < 2 || !c) return [];
  try {
    var rg = sh.getRange(2, c, lr - 1, 1);
    if (typeof rg.createTextFinder === 'function') {
      return rg.createTextFinder(id).matchEntireCell(true).findAll().map(function (r) { return r.getRow(); }).sort(function (a, b) { return a - b; });
    }
  } catch (e) {}
  return table_('Items').filter(function (i) { return i.reportId === id; }).map(function (i) { return i._row; }).sort(function (a, b) { return a - b; });
}

/** يكتب بنود التقرير دفعة واحدة: يعيد استعمال صفوفه القديمة، ويضيف الباقي في آخر الورقة، ويُفرغ الزائد. */
function writeItems_(id, clean) {
  var sh = SpreadsheetApp.getActive().getSheetByName('Items');
  var head = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0], width = head.length;
  var old = itemRows_(sh, head, id), targets = old.slice(0, clean.length), next = sh.getLastRow() + 1, writes = {};
  while (targets.length < clean.length) targets.push(next++);
  function rowArr(c) {
    return head.map(function (h) {
      var t = trim_(h), v = '';
      Object.keys(HDR.Items).forEach(function (k) { if (HDR.Items[k].indexOf(t) >= 0 && c[k] !== undefined) v = c[k]; });
      return v;
    });
  }
  clean.forEach(function (c, i) { c.reportId = id; writes[targets[i]] = rowArr(c); });
  var blank = head.map(function () { return ''; });
  old.slice(clean.length).forEach(function (r) { writes[r] = blank; });
  var rows = Object.keys(writes).map(Number).sort(function (a, b) { return a - b; }), i = 0;
  while (i < rows.length) {
    var j = i; while (j + 1 < rows.length && rows[j + 1] === rows[j] + 1) j++;
    var vals = []; for (var k = i; k <= j; k++) vals.push(writes[rows[k]]);
    sh.getRange(rows[i], 1, vals.length, width).setValues(vals);
    i = j + 1;
  }
}

/** يضبط عدة خلايا في صف بقراءة الرأس مرة واحدة. */
function setCells_(name, row, obj) {
  var sh = SpreadsheetApp.getActive().getSheetByName(name);
  var head = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0];
  Object.keys(obj).forEach(function (k) {
    var c = 0; head.forEach(function (h, j) { if (HDR[name][k].indexOf(trim_(h)) >= 0) c = j + 1; });
    if (!c) throw new Error('العمود غير موجود: ' + name + '.' + k);
    sh.getRange(row, c).setValue(obj[k]);
  });
}

/** رقم عمود مفتاح داخلي في ورقة (1-based) أو 0 إن لم يوجد. */
function colOf_(name, key) {
  var sh = SpreadsheetApp.getActive().getSheetByName(name);
  var head = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0];
  for (var j = 0; j < head.length; j++) if (HDR[name][key].indexOf(trim_(head[j])) >= 0) return j + 1;
  return 0;
}

function setCell_(name, row, key, value) {
  var c = colOf_(name, key);
  if (!c) throw new Error('العمود غير موجود: ' + name + '.' + key);
  SpreadsheetApp.getActive().getSheetByName(name).getRange(row, c).setValue(value);
}

/** يضيف صفاً بحسب ترتيب الأعمدة الفعلي في الورقة. */
function appendObj_(name, obj) {
  var sh = SpreadsheetApp.getActive().getSheetByName(name);
  var head = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0];
  var row = head.map(function (h) {
    var t = trim_(h), val = '';
    Object.keys(HDR[name]).forEach(function (k) { if (HDR[name][k].indexOf(t) >= 0 && obj[k] !== undefined) val = obj[k]; });
    return val;
  });
  sh.appendRow(row);
}

function deleteRows_(name, rows) {
  var sh = SpreadsheetApp.getActive().getSheetByName(name);
  rows.sort(function (a, b) { return b - a; }).forEach(function (r) { sh.deleteRow(r); });
}

/** حذف صفوف دفعة واحدة بمجموعات متجاورة (أسرع بكثير من حذف صف صف). */
function deleteRowsBulk_(name, rows) {
  var sh = SpreadsheetApp.getActive().getSheetByName(name); rows = rows.slice().sort(function (a, b) { return b - a; });
  var i = 0;
  while (i < rows.length) { var end = rows[i], start = end, j = i + 1; while (j < rows.length && rows[j] === start - 1) { start = rows[j]; j++; } sh.deleteRows(start, end - start + 1); i = j; }
}
/** نطاق إعادة الضبط: فرع واحد (إلزامي) + مسار أو الكل. كل الحالات وكل الفترات. */
function purgeScope_(o) {
  var bk = trim_(o.branch), tk = trim_(o.track || 'all');
  if (['salamah-b', 'salamah-g', 'salihiyah-g'].indexOf(bk) < 0) throw new Error('اختر الفرع.');
  if (['all', 'ahli', 'diploma', 'special'].indexOf(tk) < 0) throw new Error('مسار غير معروف.');
  var sg = trim_(o.stage || 'all'), SG = { all: null, kg: ['kg'], primary: ['primary'], middle: ['middle'], secondary: ['secondary'], ms: ['middle', 'secondary'] };
  if (!(sg in SG)) throw new Error('مرحلة غير معروفة.');
  var sids = {}, n = 0;
  table_('Students').forEach(function (s) { if (branchOf_(s.branch) !== bk) return; if (tk !== 'all' && norm_(DEPT_MAP, s.department) !== tk) return; if (SG[sg] && SG[sg].indexOf(stageOf_(s)) < 0) return; sids[trim_(s.id)] = 1; n++; });
  var reps = table_('Reports').filter(function (r) { return sids[trim_(r.studentId)]; }), rid = {}, by = {};
  reps.forEach(function (r) { rid[trim_(r.id)] = 1; var st = trim_(r.status) || 'DRAFT'; by[st] = (by[st] || 0) + 1; });
  var items = table_('Items').filter(function (i) { return rid[trim_(i.reportId)]; });
  return { branch: bk, track: tk, stage: sg, students: n, reports: reps.length, items: items.length, byStatus: by, _reps: reps, _items: items };
}
/** مدير النظام فقط. بلا confirm = معاينة بالأعداد؛ ومع confirm = «حذف N» (N عدد التقارير المعروض) يحذف التقارير وبنودها نهائياً.
 *  لا يمس الطلاب ولا الحسابات ولا المكتبة ولا سجل التدقيق (يُسجَّل فيه PURGE_REPORTS بالأعداد فقط). */
function api_purgeReports(token, o) {
  var ctx = adminCtx_(token); o = o || {};
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var sc = purgeScope_(o), out = { branch: sc.branch, track: sc.track, stage: sc.stage, students: sc.students, reports: sc.reports, items: sc.items, byStatus: sc.byStatus, deleted: false };
    if (!trim_(o.confirm)) return out;
    var typed = trim_(o.confirm).replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\u00a0]/g, ' ').replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }).replace(/\s+/g, ' ');
    if (o.expect !== undefined && o.expect !== null && Number(o.expect) !== sc.reports) throw new Error('تغيّر عدد التقارير منذ المعاينة (كان ' + Number(o.expect) + '، الآن ' + sc.reports + '). اضغط «احسب ما سيُحذف» من جديد.');
    if (typed !== 'حذف ' + sc.reports) throw new Error('عبارة التأكيد غير مطابقة: المطلوب «حذف ' + sc.reports + '» (المُرسَل: «' + typed.slice(0, 20) + '»).');
    if (!sc.reports) throw new Error('لا تقارير للحذف في هذا النطاق.');
    var cache = CacheService.getScriptCache(), pf = parseInt(cache.get('fail_purge') || '0', 10);
    if (pf >= MAX_FAILS) throw new Error('محاولات كثيرة. حاول بعد دقيقة.');
    var me = staffRow_(ctx.username);
    if (!me || !pinOk_(me.pin, o.pin)) {
      cache.put('fail_purge', String(pf + 1), LOCK_SECONDS);
      try { audit_(ctx.username, 'PURGE_PIN_FAIL', sc.branch + '/' + sc.track + '/' + sc.stage, 'رمز مدير النظام خاطئ عند تأكيد الحذف'); } catch (e) {}
      throw new Error('رمز مدير النظام غير صحيح. لم يُحذف شيء.');
    }
    cache.remove('fail_purge');
    deleteRowsBulk_('Items', sc._items.map(function (i) { return i._row; }));
    deleteRowsBulk_('Reports', sc._reps.map(function (r) { return r._row; }));
    sc._reps.forEach(function (r) { cdel_('itm_' + trim_(r.id)); }); bustAll_();
    audit_(ctx.username, 'PURGE_REPORTS', sc.branch + '/' + sc.track + '/' + sc.stage, 'reports=' + sc.reports + ' items=' + sc.items + ' students=' + sc.students + ' | ' + Object.keys(sc.byStatus).map(function (k) { return k + ':' + sc.byStatus[k]; }).join(','));
    out.deleted = true; return out;
  } finally { lock.releaseLock(); }
}

/* ───────────── الإعداد (يُشغَّل مرة واحدة من مدير النظام) ───────────── */

/** يضيف حسابات الأدوار الناقصة إلى Staff (بلا رموز؛ المدير والمهندس يُضافان يدوياً برمز). آمنة للتكرار. */
function addMissingStaff() {
  var roles = [['موجه الابتدائي', 'الأهلي'], ['وكيل الابتدائي', 'الأهلي'], ['موجه المتوسط والثانوي', 'الأهلي'], ['وكيل المتوسط والثانوي', 'الأهلي'],
               ['موجه قسم الدبلوما', 'الدبلوما الأمريكية'],
               ['موجه قسم التربية الخاصة', 'التربية الخاصة'], ['وكيل قسم التربية الخاصة', 'التربية الخاصة']];
  var have = {}; table_('Staff').forEach(function (x) { have[trim_(x.username)] = 1; });
  var added = [];
  roles.forEach(function (r) {
    if (have[r[0]]) return;
    appendObj_('Staff', { username: r[0], role: r[0], department: r[1], stage: '', pin: '', active: 'نعم' }); added.push(r[0]);
  });
  girlsAccounts_().forEach(function (g) {
    if (have[g.username]) return;
    appendObj_('Staff', { username: g.username, role: g.role, department: g.dept, stage: g.stage, pin: g.pin, active: 'نعم', branch: g.branch }); added.push(g.username);
  });
  Logger.log(added.length ? 'أُضيف: ' + added.join('، ') : 'كل حسابات الأدوار موجودة.');
}

function setup() {
  var ss = SpreadsheetApp.getActive(), msgs = [];
  Object.keys(HDR_ORDER).forEach(function (name) {
    var sh = ss.getSheetByName(name) || ss.insertSheet(name);
    var heads = HDR_ORDER[name].map(function (k) { return HDR[name][k][0]; });
    // ورقة فارغة، أو Staff بلا صفوف بيانات: اكتب الرؤوس المعتمدة
    if (sh.getLastRow() === 0 || (name === 'Staff' && sh.getLastRow() <= 1)) {
      sh.getRange(1, 1, 1, heads.length).setValues([heads]).setFontWeight('bold');
      sh.setFrozenRows(1);
      if (name === 'Staff') msgs.push('كُتبت رؤوس Staff الجديدة: ' + heads.join(' | '));
    }
  });
  var cf = ss.getSheetByName('Config');
  if (cf && cf.getLastRow() <= 1) { cf.appendRow(['الفترة الحالية', DEFAULT_PERIOD, 'S1P1 أولى/أول · S1P2 ثانية/أول · S2P1 أولى/ثاني · S2P2 ثانية/ثاني']); }
  if (cf) {
    var have = {}; table_('Config').forEach(function (r) { have[trim_(r.key)] = 1; });
    SIGN_KEYS.forEach(function (k) { if (!have[k]) cf.appendRow([k, SIGN_DEFAULTS[k] || '', 'اسم الموقّع في أسفل التقرير (يُترك فارغاً إن لم يُحدَّد بعد)']); });
  }
  msgs.push('تم التأكد من الأوراق. أضف مستخدمي الأدوار في Staff (اسم المستخدم، الدور، القسم، المرحلة، رمز الدخول، فعّال).');
  Logger.log(msgs.join('\n'));
  return msgs;
}

/* ───────────── رمز الدخول والجلسات ───────────── */

function sha256hex_(t) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, t, Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
}

/** شغّلها من المحرر: hashPin('رمز') تطبع سطراً تلصقه في عمود «رمز الدخول» بدل الرمز الصريح. */
function hashPin(pin) {
  var salt = Utilities.getUuid().slice(0, 8);
  var line = 'sha256:' + salt + ':' + sha256hex_(salt + ':' + trim_(pin));
  Logger.log(line);
  return line;
}


/* ───────────── توليد رموز العبور وإعادة تعيينها ───────────── */

/** رمز عشوائي من أرقام (بلا انحياز)، ويرفض الأنماط الضعيفة (تكرار/تسلسل). */
function randomPin_(len) {
  for (var tries = 0; tries < 50; tries++) {
    var s = '', u = '';
    while (s.length < len) {
      if (u.length < 2) u = Utilities.getUuid().replace(/-/g, '');
      var b = parseInt(u.substr(0, 2), 16); u = u.substr(2);
      if (b < 250) s += String(b % 10);
    }
    var same = /^(\d)\1+$/.test(s), asc = '0123456789012'.indexOf(s) >= 0, desc = '9876543210987'.indexOf(s) >= 0;
    if (!same && !asc && !desc) return s;
  }
  return s;
}
/** مفتاح تشفير نسخة الرمز القابلة للعرض لمدير النظام: يُحفظ في خصائص السكربت (Script Properties) لا في الشيت. */
function pinKey_() {
  var sp = PropertiesService.getScriptProperties(), k = sp.getProperty('PIN_KEY');
  if (!k) { k = Utilities.getUuid() + Utilities.getUuid(); sp.setProperty('PIN_KEY', k); }
  return k;
}
function pinStream_(salt, n) { var b = Utilities.computeHmacSha256Signature(salt, pinKey_()), o = []; for (var i = 0; i < n; i++) o.push(b[i % b.length] & 255); return o; }
function pinEnc_(salt, pin) { var ks = pinStream_(salt, pin.length); return pin.split('').map(function (c, i) { return ('0' + (c.charCodeAt(0) ^ ks[i]).toString(16)).slice(-2); }).join(''); }
/** صيغة التخزين: sha256:salt:hash:enc — hash للتحقق عند الدخول، وenc نسخة مشفّرة بمفتاح خصائص السكربت لعرضها لمدير النظام فقط. */
function newPinLine_(pin) { pin = String(pin); var salt = Utilities.getUuid().replace(/-/g, '').slice(0, 12); return 'sha256:' + salt + ':' + sha256hex_(salt + ':' + pin) + ':' + pinEnc_(salt, pin); }
/** يعيد الرمز الحالي إن أمكن (نص صريح قديم أو نسخة مشفّرة)، وإلا ''. */
function pinReveal_(stored) {
  var st = trim_(stored); if (!st) return '';
  if (st.indexOf('sha256:') !== 0) return st;
  var q = st.split(':'); if (q.length < 4 || !q[3]) return '';
  var ks = pinStream_(q[1], q[3].length / 2), out = '';
  for (var i = 0; i < q[3].length / 2; i++) out += String.fromCharCode(parseInt(q[3].substr(i * 2, 2), 16) ^ ks[i]);
  return sha256hex_(q[1] + ':' + out) === q[2] ? out : '';
}

/* ───────── لوحة رموز العبور (مدير النظام فقط) ───────── */
function adminCtx_(token) { var c = ctx_(token); if (c.role !== 'admin') throw new Error('غير مصرّح.'); return c; }
/** مدير النظام (كل شيء) أو مدير/مديرة المدرسة (إعادة تعيين فقط لموجهي/وكلاء فرعه). غيرهما ممنوع. */
function pinCtx_(token) { var c = ctx_(token); if (c.role !== 'admin' && c.role !== 'principal') throw new Error('غير مصرّح.'); return c; }
/** هل يحق لهذا السياق إدارة رمز هذا الصف؟ المدير: فرعه فقط، موجه/وكيل فقط (لا مدير نظام ولا مدراء آخرون). */
function pinScope_(c, r) {
  if (c.role === 'admin') return true;
  var role = roleInfo_(r.role).role;
  if (role !== 'counselor' && role !== 'deputy') return false;
  var tb; try { tb = ctxOfRow_(r).branches; } catch (e) { return false; }
  return tb.some(function (b) { return c.branches.indexOf(b) >= 0 || c.branches.indexOf('all') >= 0; });
}
function api_pinList(token) {
  var c = pinCtx_(token);
  audit_(c.username, 'VIEW_PINS', 'Staff', c.role === 'admin' ? 'عرض لوحة الرموز' : 'عرض رموز فرعه (مدير/مديرة)');
  return table_('Staff').filter(function (r) { return trim_(r.username) && truthy_(r.active) && pinScope_(c, r); }).map(function (r) {
    var cx = null; try { cx = ctxOfRow_(r); } catch (e) {}
    var o = { username: trim_(r.username), role: roleInfo_(r.role).role, branch: cx ? cx.branches.join('+') : trim_(r.branch), dept: cx ? cx.departments.join('+') : '', stage: cx ? cx.stages.join('+') : '', has: !!trim_(r.pin), canView: true };
    o.pin = pinReveal_(r.pin);
    return o;
  });
}
/** pin فارغ = رمز عشوائي من 6 أرقام. التعيين اليدوي لمدير النظام فقط. يعيد الرمز الجديد للفاعل. */
function api_setPin(token, username, pin) {
  var c = pinCtx_(token), u = trim_(username);
  var r = table_('Staff').filter(function (x) { return trim_(x.username) === u && truthy_(x.active); })[0];
  if (!r || !pinScope_(c, r)) throw new Error('الحساب غير موجود أو خارج صلاحيتك.');
  pin = trim_(pin);
  if (pin && c.role !== 'admin') throw new Error('إعادة التعيين العشوائي فقط.');
  if (pin && !/^\d{4,12}$/.test(pin)) throw new Error('الرمز أرقام فقط (4 إلى 12).');
  if (pin) {
    var tr = roleInfo_(r.role).role;
    if ((tr === 'principal' || tr === 'admin') && pin.length < 6) throw new Error('رمز المدير/مدير النظام 6 أرقام فأكثر (للدخول من صفحة الهبوط).');
    var dup = table_('Staff').some(function (x) { return trim_(x.username) !== u && truthy_(x.active) && pinOk_(x.pin, pin); });
    if (dup) throw new Error('هذا الرمز مستخدم لحساب آخر. اختر رمزاً مختلفاً.');
  }
  var manual = !!pin; if (!pin) pin = randomPin_(6);
  setCells_('Staff', r._row, { pin: newPinLine_(pin) });
  bust_('Staff'); audit_(c.username, 'SET_PIN', u, manual ? 'تعيين يدوي' : 'إعادة تعيين عشوائي');
  return { username: u, pin: pin };
}
/** إعادة تعيين عشوائية لقائمة حسابات (دفعات صغيرة من الواجهة لإظهار التقدّم). المدير: ضمن فرعه فقط. admin لا يُعاد تعيين رمزه بهذه الدالة. */
function api_resetPins(token, usernames) {
  var c = pinCtx_(token);
  if (!usernames || !usernames.length) throw new Error('لا حسابات.');
  if (usernames.length > 12) throw new Error('الحد الأقصى 12 حساباً في الدفعة.');
  var want = {}; usernames.forEach(function (u) { want[trim_(u)] = true; });
  var out = [];
  table_('Staff').filter(function (r) { return want[trim_(r.username)] && truthy_(r.active) && roleInfo_(r.role).role !== 'admin' && pinScope_(c, r); }).forEach(function (r) {
    var pin = randomPin_(6); setCells_('Staff', r._row, { pin: newPinLine_(pin) }); out.push({ username: trim_(r.username), pin: pin });
  });
  bust_('Staff'); audit_(c.username, 'RESET_PINS', 'Staff', out.length + ' حساب: ' + out.map(function (x) { return x.username; }).join('، ').slice(0, 400));
  return out;
}
/** (قديمة) إعادة تعيين الكل دفعة واحدة، لمدير النظام فقط. */
function api_resetAllPins(token, confirm) {
  var c = adminCtx_(token); if (confirm !== true) throw new Error('يلزم التأكيد.');
  var out = [];
  table_('Staff').filter(function (r) { return trim_(r.username) && truthy_(r.active) && roleInfo_(r.role).role !== 'admin'; }).forEach(function (r) {
    var pin = randomPin_(6); setCells_('Staff', r._row, { pin: newPinLine_(pin) }); out.push({ username: trim_(r.username), pin: pin });
  });
  bust_('Staff'); audit_(c.username, 'RESET_ALL_PINS', 'Staff', out.length + ' حساب');
  return out;
}

/**
 * تولّد رمز عبور (6 أرقام، فريداً لكل مستخدم) لكل حساب فعّال في Staff ما عدا مدير النظام (يبقى رمزه كما هو).
 * الحسابات التي لها رمز تُترك دون تغيير إلا إذا مُرِّر force=true. تُخزَّن الرموز مجزّأة، وتُطبع صريحة مرة واحدة في سجل التنفيذ فقط.
 * احفظ السجل في مكان آمن ووزّع كل رمز على صاحبه بشكل خاص، ثم امسح سجل التنفيذ.
 */
function generatePins(force) {
  var used = {}, out = [];
  table_('Staff').forEach(function (r) { var p = trim_(r.pin); if (p && p.indexOf('sha256:') < 0) used[p] = true; });
  table_('Staff').filter(function (r) { return trim_(r.username) && truthy_(r.active); }).forEach(function (r) {
    var u = trim_(r.username);
    if (roleInfo_(r.role).role === 'admin') { out.push('— ' + u + ': (مدير النظام) رمزه كما هو'); return; }
    if (trim_(r.pin) && !force) { out.push('— ' + u + ': له رمز سابق (لم يتغيّر)'); return; }
    var pin; do { pin = randomPin_(6); } while (used[pin]); used[pin] = true;
    setCells_('Staff', r._row, { pin: newPinLine_(pin) });
    out.push(u + '  ←  ' + pin);
  });
  bust_('Staff');
  Logger.log('رموز العبور (احفظها ثم امسح هذا السجل):\n' + out.join('\n'));
}

/** إعادة تعيين رمز حساب واحد (يستعملها مدير النظام عند طلب موجّه/وكيل/مديرة). */
function resetPin_(username) {
  var r = table_('Staff').filter(function (x) { return trim_(x.username) === trim_(username); })[0];
  if (!r) throw new Error('الحساب غير موجود: ' + username);
  if (roleInfo_(r.role).role === 'admin') throw new Error('رمز مدير النظام لا يُعاد تعيينه من هنا.');
  var pin = randomPin_(6);
  setCells_('Staff', r._row, { pin: newPinLine_(pin) });
  bust_('Staff');
  Logger.log(trim_(username) + '  ←  ' + pin);
}
/** يضبط رمز مدير النظام (أرقام فقط، 4 فأكثر) ويخزّنه مجزّأً. للمالك فقط. */
function setAdminPin_(pin) {
  pin = String(pin);
  if (!/^\d{4,12}$/.test(pin)) throw new Error('الرمز أرقام فقط (4 إلى 12).');
  var n = 0;
  table_('Staff').forEach(function (r) { if (trim_(r.username) && roleInfo_(r.role).role === 'admin') { setCells_('Staff', r._row, { pin: newPinLine_(pin) }); n++; } });
  bust_('Staff'); audit_('owner', 'SET_ADMIN_PIN', 'Staff', n + ' حساب');
  Logger.log('تم ضبط رمز مدير النظام (' + n + ' حساب).');
}
/** لضبط رمز مدير النظام دون كتابته في أي ملف: أضف خاصية NEW_ADMIN_PIN في «إعدادات المشروع ← خصائص السكربت»، ثم شغّل هذه الدالة (تُحذف الخاصية بعد التطبيق). */
function setAdminPin() {
  var sp = PropertiesService.getScriptProperties(), v = sp.getProperty('NEW_ADMIN_PIN');
  if (!v) throw new Error('أضف الخاصية NEW_ADMIN_PIN في إعدادات المشروع ← خصائص السكربت ثم أعد التشغيل.');
  setAdminPin_(v); sp.deleteProperty('NEW_ADMIN_PIN');
}
/** مثال: غيّر الاسم ثم شغّلها. */
function resetPinExample() { resetPin_('موجهة الابتدائي - الصالحية بنات'); }

function pinOk_(stored, pin) {
  var s = trim_(stored), p = trim_(pin);
  if (!s || !p) return false;
  if (s.indexOf('sha256:') === 0) { var q = s.split(':'); return sha256hex_(q[1] + ':' + p) === q[2]; }
  return s === p;
}

function staffRow_(username) {
  var u = trim_(username);
  return tableC_('Staff', 60).filter(function (s) { return trim_(s.username) === u && truthy_(s.active); })[0] || null;
}

/** يبني سياق المستخدم من صف Staff. */
function ctxFor_(username) {
  var s = staffRow_(username);
  if (!s) throw new Error('الحساب غير مصرّح له.');
  return ctxOfRow_(s);
}

function ctxOfRow_(s) {
  var ri = roleInfo_(s.role);
  if (ROLES.indexOf(ri.role) < 0) throw new Error('دور غير معروف في Staff.');
  var stages = list_(STAGE_MAP, s.stage), depts = list_(DEPT_MAP, s.department);
  if (!stages.length && ri.stages.length) stages = ri.stages.slice();
  if (['principal', 'admin'].indexOf(ri.role) >= 0) { if (!stages.length) stages = ['all']; if (!depts.length) depts = ['all']; }
  else if (!depts.length) depts = [ri.dept || 'ahli'];
  if (!stages.length) throw new Error('حساب بلا مرحلة.');
  var brs = list_(BRANCH_MAP, s.branch);
  if (ri.role === 'admin') brs = ['all']; else if (!brs.length) brs = [DEFAULT_BRANCH];
  var eff = ri.role;
  if (eff === 'counselor' && depts.length === 1 && depts[0] === 'diploma' && brs.length === 1 && brs[0] === 'salamah-b') eff = 'deputy';  // موجه الدبلوما بنين يقوم بدور الوكيل
  return { email: trim_(s.username), username: trim_(s.username), name: trim_(s.name) || trim_(s.username), role: eff, departments: depts, stages: stages, branches: brs };
}

function ctx_(token) {
  var raw = token ? CacheService.getScriptCache().get('tok_' + token) : null;
  if (!raw) throw new Error('انتهت الجلسة، سجّل الدخول من جديد.');
  return ctxFor_(JSON.parse(raw).username);
}

/** الرمز مطلوب لمدير المدرسة ومدير النظام فقط؛ الموجه والوكيل بلا رمز (قرار المالك). */
function ctx_branches_(c) { return c.branches.map(function (b) { return b === 'all' ? { key: 'all', label: 'كل الفروع', gender: '' } : { key: b, label: (BRANCHES[b] || { label: b }).label, gender: (BRANCHES[b] || { gender: 'm' }).gender }; }); }
// كل الحسابات تتطلب رمز عبور خاصاً بها (مخزّناً مجزّأً في عمود «رمز الدخول» بورقة Staff). التحقق في الخادم فقط.
function needsPin_(s) { return true; }

/** قائمة الدخول: الاسم والدور والقسم، وهل يلزم رمز، وهل القسم/الدور مهيّأ (فيه طلاب ضمن صلاحيته). */
function api_users() {
  var studs = tableC_('Students', 300).filter(function (x) { return truthy_(x.active); });
  return tableC_('Staff', 60).filter(function (s) { return truthy_(s.active) && trim_(s.username); })
    .map(function (s) {
      var ready = false, dept = 'all', branch = 'all', stage = 'all';
      try {
        var c = ctxOfRow_(s); dept = c.departments.length === 1 ? c.departments[0] : 'all'; branch = c.branches.length === 1 ? c.branches[0] : 'all'; stage = c.stages.join('+');
        ready = c.role === 'principal' || c.role === 'admin' || studs.some(function (x) { return canSee_(c, x); });
      } catch (e) {}
      return { username: trim_(s.username), role: trim_(s.role), needsPin: needsPin_(s), dept: dept, ready: ready, branch: branch, stage: stage };
    });
}

function api_login(username, pin) {
  var cache = CacheService.getScriptCache(), key = 'fail_' + trim_(username);
  var fails = parseInt(cache.get(key) || '0', 10);
  if (fails >= MAX_FAILS) throw new Error('محاولات كثيرة. حاول بعد دقيقة.');
  var failsAll = parseInt(cache.get('fail_all') || '0', 10);
  if (failsAll >= MAX_FAILS_ALL) throw new Error('محاولات كثيرة على النظام. حاول بعد دقيقة.');
  var s = staffRow_(username);
  if (!s || (needsPin_(s) && !pinOk_(s.pin, pin))) {
    cache.put(key, String(fails + 1), LOCK_SECONDS);
    cache.put('fail_all', String(failsAll + 1), LOCK_SECONDS);
    try {
      audit_(trim_(username).slice(0, 60), 'LOGIN_FAIL', s ? 'رمز خاطئ' : 'حساب غير معروف', '');
      if (fails + 1 === MAX_FAILS) audit_(trim_(username).slice(0, 60), 'LOGIN_LOCK', '-', 'قُفل الدخول ' + LOCK_SECONDS + ' ثانية بعد ' + MAX_FAILS + ' محاولات خاطئة');
    } catch (e) {}
    throw new Error(s ? 'رمز العبور خاطئ. الرجاء التواصل مع مدير المدرسة أو مدير النظام لطلب رمز العبور أو لإعادة تعيينه.' : 'بيانات الدخول غير صحيحة.');
  }
  cache.remove(key);
  var ctx = ctxFor_(username);
  if (ctx.role !== 'principal' && ctx.role !== 'admin' && !tableC_('Students', 300).some(function (x) { return truthy_(x.active) && canSee_(ctx, x); }))
    throw new Error('القسم المطلوب قيد عمليات تهيئة قواعد البيانات.');
  var token = Utilities.getUuid() + Utilities.getUuid().replace(/-/g, '');
  var secs = sessionSecs_(ctx.role);
  cache.put('tok_' + token, JSON.stringify({ username: ctx.username, exp: Date.now() + secs * 1000 }), secs);
  audit_(ctx.username, 'LOGIN', '-', '');
  return { token: token, user: { name: ctx.name, role: ctx.role, stage: ctx.stages.join('+'), department: ctx.departments.join('+'), ttl: secs } };
}

/* ───────────── وضع الاختبار المؤقت: تبديل المستخدم بلا رموز عبور ─────────────
 * يُفعَّل من المحرر فقط (enableTestMode) ويُعطَّل تلقائياً بعد المدة (افتراضياً 7 أيام) أو بـ disableTestMode().
 * من دخل **برمز عبوره** كمدير نظام (كل الحسابات) أو مدير/مديرة مدرسة (موجهو/وكلاء فرعه فقط) يتنقل بين الحسابات بلا رموز،
 * وتبقى الجلسة مرتبطة بالأصل (origin) فيعود لحسابه دون رمز. كل تبديل يُسجَّل SWITCH_USER. لا يُخزَّن أي رمز. */
function testMode_() { var v = Number(PropertiesService.getScriptProperties().getProperty('TEST_NOPIN_UNTIL') || 0); return v > Date.now() ? v : 0; }
function enableTestMode(days) {
  days = Number(days) > 0 ? Number(days) : 7;
  PropertiesService.getScriptProperties().setProperty('TEST_NOPIN_UNTIL', String(Date.now() + days * 86400000));
  audit_('owner', 'TEST_MODE_ON', '-', days + ' يوم'); bustAll_();
  Logger.log('وضع الاختبار مفعّل ' + days + ' يوماً: التبديل بين المستخدمين بلا رموز لمن دخل كمدير نظام أو مدير/مديرة. عطّله بـ disableTestMode().');
}
function disableTestMode() { PropertiesService.getScriptProperties().setProperty('TEST_NOPIN_UNTIL', '0'); audit_('owner', 'TEST_MODE_OFF', '-', ''); Logger.log('تم تعطيل وضع الاختبار؛ عادت الرموز مطلوبة لكل الأدوار.'); }
function tokRec_(token) { var raw = token ? CacheService.getScriptCache().get('tok_' + token) : null; if (!raw) throw new Error('انتهت الجلسة، سجّل الدخول من جديد.'); return JSON.parse(raw); }
/** سياق الأصل (من دخل برمزه) إن كان الوضع مفعّلاً وكان مدير نظام أو مدير/مديرة، وإلا خطأ. */
function switchOrigin_(token) {
  var rec = tokRec_(token), o = ctxFor_(rec.origin || rec.username);
  if (o.role !== 'admin' && o.role !== 'principal') throw new Error('غير مصرّح.');
  // تبديل دائم لمدير النظام (كل الحسابات) وللمدير/المديرة (موجهو/وكلاء فرعه فقط، `pinScope_`) — قرار المالك
  return { ctx: o, rec: rec };
}
function switchTargets_(o) {
  return table_('Staff').filter(function (r) {
    if (!trim_(r.username) || !truthy_(r.active)) return false;
    if (trim_(r.username) === o.username) return true;
    return o.role === 'admin' || pinScope_(o, r);
  });
}
function api_switchList(token) {
  var o = switchOrigin_(token).ctx;
  if (!featureOn_(o, 'switch_user')) return [];
  return switchTargets_(o).map(function (r) { var ri = roleInfo_(r.role); return { username: trim_(r.username), role: ri.role, branch: branchOf_(r.branch), self: trim_(r.username) === o.username }; });
}
function api_switchUser(token, username) {
  var so = switchOrigin_(token), o = so.ctx, u = trim_(username);
  if (u !== o.username) requireFeature_(o, 'switch_user');  // العودة لحسابه الأصلي مسموحة دائماً
  var t = switchTargets_(o).filter(function (r) { return trim_(r.username) === u; })[0];
  if (!t) throw new Error('الحساب خارج صلاحيتك.');
  var ctx = ctxFor_(u), secs = tokLeft_(token); if (secs <= 0) throw new Error('انتهت الجلسة، سجّل الدخول من جديد.');
  var nt = Utilities.getUuid() + Utilities.getUuid().replace(/-/g, '');
  CacheService.getScriptCache().put('tok_' + nt, JSON.stringify({ username: ctx.username, origin: o.username, exp: Date.now() + secs * 1000 }), secs);
  audit_(o.username, 'SWITCH_USER', u, 'وضع الاختبار (بلا رمز)');
  return { token: nt, user: { name: ctx.name, role: ctx.role, stage: ctx.stages.join('+'), department: ctx.departments.join('+'), ttl: secs } };
}

/** الدخول من صفحة الهبوط بالرمز وحده (6 أرقام فأكثر): مدير النظام دائماً، ومدير/مديرة المدرسة إن كان فرعه من جنس القسم المختار
 *  (section: 'b' بنين | 'g' بنات؛ الفارغ = مدير النظام فقط، كالضغطة المطوّلة على الشعار). عدّاد محاولات مستقل ومحدود، والرسالة عامة. */
function api_adminLogin(pin, section) {
  var cache = CacheService.getScriptCache();
  var fails = parseInt(cache.get('fail_land') || '0', 10), failsAll = parseInt(cache.get('fail_all') || '0', 10);
  if (fails >= MAX_FAILS) throw new Error('محاولات كثيرة. حاول بعد دقيقة.');
  if (failsAll >= MAX_FAILS_ALL) throw new Error('محاولات كثيرة على النظام. حاول بعد دقيقة.');
  var want = section === 'b' ? 'm' : section === 'g' ? 'f' : '';
  var hit = table_('Staff').filter(function (r) {
    if (!trim_(r.username) || !truthy_(r.active)) return false;
    var role = roleInfo_(r.role).role;
    if (role === 'admin') return true;
    if (role !== 'principal' || !want) return false;
    var c; try { c = ctxOfRow_(r); } catch (e) { return false; }
    return c.branches.length > 0 && c.branches.every(function (b) { return (BRANCHES[b] || {}).gender === want; });
  }).filter(function (r) { return pinOk_(r.pin, pin); })
    .sort(function (a, b) { return (roleInfo_(a.role).role === 'admin' ? 0 : 1) - (roleInfo_(b.role).role === 'admin' ? 0 : 1); })[0];
  if (!hit) {
    cache.put('fail_land', String(fails + 1), LOCK_SECONDS); cache.put('fail_all', String(failsAll + 1), LOCK_SECONDS);
    try {
      audit_('(الهبوط)', 'LOGIN_FAIL', 'landing', 'رمز غير صحيح من صفحة الهبوط');
      if (fails + 1 === MAX_FAILS) audit_('(الهبوط)', 'LOGIN_LOCK', 'landing', 'قُفل دخول الهبوط ' + LOCK_SECONDS + ' ثانية');
    } catch (e) {}
    throw new Error('الرمز غير صحيح.');
  }
  cache.remove('fail_land');
  var r = api_login(trim_(hit.username), pin);
  audit_(trim_(hit.username), roleInfo_(hit.role).role === 'admin' ? 'ADMIN_LOGIN' : 'LANDING_LOGIN', 'landing', 'دخول من صفحة الهبوط');
  return r;
}
/** تقرير الحالة الشامل (مدير النظام: كل المدارس، ومدير/مديرة المدرسة: فرعه فقط): أعداد التقارير حسب الحالة لكل مدرسة (فرع) ← مرحلة ← قسم (مسار) للفترة الحالية. أعداد فقط، بلا أسماء طلاب. */
function api_overview(token) {
  var ctx = pinCtx_(token);  // مدير النظام: كل المدارس. مدير/مديرة المدرسة: فرعه فقط.
  requireFeature_(ctx, 'overview');
  var st = statusMap_(), by = {};
  tableC_('Students', 300).filter(function (s) { return truthy_(s.active); }).forEach(function (s) {
    var b = branchOf_(s.branch), sg = stageOf_(s) || 'other', d = norm_(DEPT_MAP, s.department) || 'other', k = b + '|' + sg + '|' + d;
    var o = by[k] || (by[k] = { branch: b, branchLabel: (BRANCHES[b] || { label: b }).label, stage: sg, dept: d, total: 0, NONE: 0, DRAFT: 0, SUBMITTED: 0, REVIEWED: 0, APPROVED: 0, PUBLISHED: 0 });
    var x = st[trim_(s.id)] || 'NONE'; if (o[x] === undefined) x = 'NONE';
    o.total++; o[x]++;
  });
  var bo = ['salamah-b', 'salamah-g', 'salihiyah-g'], so = STAGES.concat(['other']), dord = ['ahli', 'diploma', 'special', 'other'];
  var rows = Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) {
    return (bo.indexOf(a.branch) - bo.indexOf(b.branch)) || (so.indexOf(a.stage) - so.indexOf(b.stage)) || (dord.indexOf(a.dept) - dord.indexOf(b.dept));
  });
  if (ctx.role !== 'admin') rows = rows.filter(function (x) { return ctx.branches.indexOf('all') >= 0 || ctx.branches.indexOf(x.branch) >= 0; });
  return { period: periodInfo_(), rows: rows };
}
/** تنبيهات الإعداد للوحة مدير النظام (لا أسماء ولا رموز). */
function api_health(token) { adminCtx_(token); return checkSetup(); }

function api_logout(token) {
  if (token) {
    var cache = CacheService.getScriptCache(), raw = cache.get('tok_' + token);
    try { if (raw) audit_(JSON.parse(raw).username, 'LOGOUT', '-', ''); } catch (e) {}
    cache.remove('tok_' + token);
  }
  return true;
}

/* ───────────── الصلاحيات ───────────── */

function canSee_(ctx, s) {
  if (ctx.role === 'admin') return true;
  var b = branchOf_(s.branch);
  if (ctx.branches.indexOf('all') < 0 && ctx.branches.indexOf(b) < 0) return false;
  if (ctx.role === 'principal') return true;
  var d = norm_(DEPT_MAP, s.department), st = norm_(STAGE_MAP, s.stage);
  return (ctx.departments.indexOf('all') >= 0 || ctx.departments.indexOf(d) >= 0) && (ctx.stages.indexOf('all') >= 0 || ctx.stages.indexOf(st) >= 0);
}

function studentFor_(ctx, studentId) {
  var s = tableC_('Students', 300).filter(function (x) { return trim_(x.id) === studentId && truthy_(x.active); })[0];
  if (!s || !canSee_(ctx, s)) throw new Error('الطالب غير متاح.');
  return s;
}

function stageOf_(s) { return norm_(STAGE_MAP, s.stage); }

/* ───────────── واجهة برمجية (تُستدعى من الصفحة؛ الوسيط الأول دائماً token) ───────────── */

function api_me(token) { var c = ctx_(token); return { name: c.name, role: c.role, stage: c.stages.join('+'), department: c.departments.join('+'), period: periodInfo_(), version: VERSION, signatures: signatures_(), branches: ctx_branches_(c), features: featuresFor_(c), ticketOpen: ticketOpen_(c) }; }

function api_students(token) { return listStudents_(ctx_(token)); }

function statusMap_() {
  var P = period_(), m = {};
  tableC_('Reports', 90).filter(function (r) { return repOf_(r, P); }).forEach(function (r) { m[r.studentId] = r.status; });
  return m;
}
function printedMap_() {
  var P = period_(), m = {};
  tableC_('Reports', 90).filter(function (r) { return repOf_(r, P); }).forEach(function (r) { if (trim_(r.printedAt) && (r.status === 'APPROVED' || r.status === 'PUBLISHED')) m[r.studentId] = true; });
  return m;
}
function visibleStudents_(ctx) { return tableC_('Students', 300).filter(function (s) { return truthy_(s.active) && canSee_(ctx, s); }); }

function listStudents_(ctx, studs, reports) {
  reports = reports || statusMap_();
  var pm = printedMap_();
  var multi = ctx.branches.indexOf('all') >= 0 || ctx.branches.length > 1;
  return (studs || visibleStudents_(ctx))
    .map(function (s) {
      var b = branchOf_(s.branch), bi = BRANCHES[b] || { label: b, gender: 'm' }, base = (trim_(s.grade) + ' ' + trim_(s.section)).trim();
      return { id: trim_(s.id), name: trim_(s.name), name_en: trim_(s.name_en), department: trim_(s.department), stage: stageOf_(s),
               grade: trim_(s.grade), section: trim_(s.section), classLabel: base, class: base + (multi ? ' — ' + bi.label : ''), status: reports[trim_(s.id)] || 'NONE', printed: !!pm[trim_(s.id)],
               branch: b, branchLabel: bi.label, gender: genderOf_(s, bi), branchGender: bi.gender, lang: trim_(s.lang).toLowerCase() === 'en' ? 'en' : '' };
    });
}

/** إحصاءات المتابعة لكل مرحلة ضمن صلاحية المستخدم. */
function api_stats(token) { return stats_(ctx_(token)); }

function stats_(ctx, studs, status) {
  var out = {};
  STAGES.forEach(function (st) { out[st] = { total: 0, NONE: 0, DRAFT: 0, SUBMITTED: 0, REVIEWED: 0, APPROVED: 0, PUBLISHED: 0 }; });
  status = status || statusMap_();
  (studs || visibleStudents_(ctx)).forEach(function (s) {
    var st = stageOf_(s); if (!out[st]) return;
    var k = status[trim_(s.id)] || 'NONE';
    out[st].total++; out[st][k]++;
  });
  Object.keys(out).forEach(function (st) { if (!out[st].total) delete out[st]; });
  return { stages: out };
}

/** العبارات الإنجليزية (lang = en) تُعاد لمن يرى الدبلوما فقط (موجه/وكيل الدبلوما والمدير والمهندس). الفارغ = عربي. */
/** خيار «لا يوجد» في «نقاط تحتاج إلى دعم وتحسين» لكل الأقسام والمراحل (بنين/بنات، عربي/إنجليزي) دون تعديل ورقة Library. */
var NONE_IMPROVE = [['NONE-AR-M', 'لا يوجد', 'ar', 'm'], ['NONE-AR-F', 'لا يوجد', 'ar', 'f'], ['NONE-EN-M', 'None', 'en', 'm'], ['NONE-EN-F', 'None', 'en', 'f']];
function noneTexts_() { return { 'لا يوجد': true, 'None': true }; }
function library_(ctx) {
  var en = !ctx || ctx.role === 'principal' || ctx.role === 'admin' || ctx.departments.indexOf('diploma') >= 0 || ctx.departments.indexOf('all') >= 0
    || visibleStudents_(ctx).some(function (s) { return trim_(s.lang).toLowerCase() === 'en'; });  // طلاب بتقرير إنجليزي خارج الدبلوما (عمود «اللغة» = en)
  var rows = tableC_('Library', 600).filter(function (l) { return truthy_(l.active) && (en || (trim_(l.lang) || 'ar') !== 'en'); })
    .map(function (l) { return { id: l.id, category: trim_(l.category), text: trim_(l.text), stage: l.stage, lang: trim_(l.lang) || 'ar', gender: trim_(l.gender) || 'm' }; });
  var have = {}; rows.forEach(function (r) { if (r.category === 'improve' && noneTexts_()[r.text]) have[r.lang + '|' + r.gender] = 1; });
  var extra = NONE_IMPROVE.filter(function (n) { return (en || n[2] !== 'en') && !have[n[2] + '|' + n[3]]; })
    .map(function (n) { return { id: n[0], category: 'improve', text: n[1], stage: '', lang: n[2], gender: n[3] }; });
  return rows.concat(extra);
}
function api_library(token) { return library_(ctx_(token)); }

/** كل ما تحتاجه الواجهة بعد الدخول في استدعاء واحد (بدل me + students + library + stats). */
function api_boot(token) {
  var ctx = ctx_(token), studs = visibleStudents_(ctx), st = statusMap_();
  return { user: { username: ctx.username, name: ctx.name, role: ctx.role, stage: ctx.stages.join('+'), department: ctx.departments.join('+'), period: periodInfo_(), version: VERSION, signatures: signatures_(), branches: ctx_branches_(ctx), features: featuresFor_(ctx), ticketOpen: ticketOpen_(ctx), ttl: tokLeft_(token), test: testInfo_(token), remind: remindFor_(ctx) },
           students: listStudents_(ctx, studs, st), library: library_(ctx), stats: stats_(ctx, studs, st), editOpen: editList_(ctx, studs).open };
}

function testInfo_(token) {
  var until = testMode_();
  try { var rec = tokRec_(token), o = ctxFor_(rec.origin || rec.username);
    return { until: until, canSwitch: o.role === 'admin' || (o.role === 'principal' && featureOn_(o, 'switch_user')), origin: o.username, always: true };  // تبديل دائم لمدير النظام وللمدير/المديرة ضمن فرعهما
  } catch (e) { return until ? { until: until, canSwitch: false } : null; }
}

function api_audit(token) {
  var ctx = ctx_(token);
  if (['principal', 'admin'].indexOf(ctx.role) < 0) throw new Error('غير مصرّح.');
  var rowsA = table_('Audit');
  if (ctx.role === 'principal') {  // المدير/المديرة: حركة مستخدمي فرعه فقط، ولا أي سطر لمدير النظام أو لفروع أخرى أو لأحداث النظام
    var by = {}; table_('Staff').forEach(function (x) { try { by[trim_(x.username)] = ctxOfRow_(x); } catch (e) {} });
    rowsA = rowsA.slice(-1500).filter(function (a) {
      var c = by[trim_(a.email)];
      return !!c && c.role !== 'admin' && c.branches.some(function (b) { return b !== 'all' && ctx.branches.indexOf(b) >= 0; });
    });
  }
  return rowsA.slice(-60).reverse().map(function (a) {
    var ts = a.ts instanceof Date ? Utilities.formatDate(a.ts, 'Asia/Riyadh', "yyyy-MM-dd'T'HH:mm:ss") : trim_(a.ts);
    return { ts: ts, email: a.email, action: a.action, target: a.target, detail: a.detail };
  });
}

/* ───────── عرض سجل التدقيق لمدير النظام بتبويبات (أمن الحسابات / الدخول / حركة التقارير) ─────────
 * لا رموز ولا أسماء طلاب: الأهداف معرّفات داخلية. «حدث حساس» = مدير/مديرة غيّر رمزاً، قفل دخول، تبديل مستخدم، وضع الاختبار. */
var AUDIT_TABS = {
  sec: ['PURGE_REPORTS', 'PURGE_PIN_FAIL', 'SET_PIN', 'RESET_PINS', 'RESET_ALL_PINS', 'SET_ADMIN_PIN', 'VIEW_PINS', 'SWITCH_USER', 'LOGIN_FAIL', 'LOGIN_LOCK', 'TEST_MODE_ON', 'TEST_MODE_OFF', 'FEATURE_SET'],
  login: ['LOGIN', 'ADMIN_LOGIN', 'LANDING_LOGIN', 'LOGOUT', 'LOGIN_FAIL', 'LOGIN_LOCK'],
  rep: ['TRANSITION', 'BULK_APPLY', 'PRINT_BULK', 'REMIND', 'EDIT_REQUEST', 'EDIT_SEEN']
};
function auditSens_(action, actorRole) {
  if (['SET_PIN', 'RESET_PINS', 'RESET_ALL_PINS'].indexOf(action) >= 0 && actorRole === 'principal') return 'مدير/مديرة غيّر رمز عبور';
  if (action === 'PURGE_REPORTS') return 'حذف تقارير (إعادة ضبط)';
  if (action === 'PURGE_PIN_FAIL') return 'رمز خاطئ عند تأكيد حذف التقارير';
  if (action === 'LOGIN_LOCK') return 'قفل دخول بعد محاولات خاطئة';
  if (action === 'SWITCH_USER') return 'تبديل مستخدم (وضع الاختبار)';
  if (action === 'TEST_MODE_ON' || action === 'TEST_MODE_OFF') return 'تغيير وضع الاختبار';
  return '';
}
function api_auditView(token, o) {
  adminCtx_(token); o = o || {};
  var tab = AUDIT_TABS[o.tab] ? o.tab : 'sec';
  var days = Math.min(Math.max(parseInt(o.days, 10) || 7, 1), 90), limit = Math.min(Math.max(parseInt(o.limit, 10) || 200, 1), 500);
  var since = Date.now() - days * 86400000, actor = trim_(o.actor || '');
  var staff = {}, branchOf = {};
  table_('Staff').forEach(function (r) { var u = trim_(r.username); if (!u) return; staff[u] = roleInfo_(r.role).role; var cx = null; try { cx = ctxOfRow_(r); } catch (e) {} branchOf[u] = cx ? cx.branches.join('+') : trim_(r.branch); });
  var branch = trim_(o.branch || ''), allRows = table_('Audit').slice(-4000);
  var fmt = function (a) { return a.ts instanceof Date ? Utilities.formatDate(a.ts, 'Asia/Riyadh', "yyyy-MM-dd'T'HH:mm:ss") : trim_(a.ts); };
  var t0 = function (a) { return a.ts instanceof Date ? a.ts.getTime() : new Date(trim_(a.ts)).getTime(); };
  var sensCount = 0, rows = [], daily = {}, lastLogin = {};
  for (var i = allRows.length - 1; i >= 0; i--) {
    var a = allRows[i], act = trim_(a.action), who = trim_(a.email), t = t0(a);
    if (['LOGIN', 'ADMIN_LOGIN', 'LANDING_LOGIN'].indexOf(act) >= 0 && !lastLogin[who]) lastLogin[who] = fmt(a);
    if (t < since) continue;
    var why = auditSens_(act, staff[who]);
    if (why) sensCount++;
    if (AUDIT_TABS[tab].indexOf(act) < 0) continue;
    if (actor && who !== actor) continue;
    if (branch && (branchOf[who] || '').split('+').indexOf(branch) < 0) continue;
    if (tab === 'rep' && act === 'TRANSITION') {
      var m = String(a.detail || '').match(/->\s*([A-Z]+)(?:\s|$|\()/g), to = m ? m[m.length - 1].replace(/[^A-Z]/g, '') : '';
      var d = fmt(a).slice(0, 10), dd = daily[d] || (daily[d] = { SUBMITTED: 0, REVIEWED: 0, APPROVED: 0, PUBLISHED: 0, DRAFT: 0 });
      if (to && dd[to] !== undefined) dd[to]++;
    }
    if (rows.length < limit) rows.push({ ts: fmt(a), email: who, role: staff[who] || '', branch: branchOf[who] || '', action: act, target: trim_(a.target), detail: trim_(a.detail), sens: why });
  }
  var out = { tab: tab, days: days, rows: rows, sensitive: sensCount, scanned: allRows.length };
  if (tab === 'rep') out.daily = Object.keys(daily).sort().reverse().map(function (d) { return { day: d, sent: daily[d].SUBMITTED, reviewed: daily[d].REVIEWED, approved: daily[d].APPROVED, published: daily[d].PUBLISHED, returned: daily[d].DRAFT }; });
  if (tab === 'login') out.lastLogins = Object.keys(staff).filter(function (u) { return staff[u] !== 'admin'; }).map(function (u) { return { username: u, role: staff[u], branch: branchOf[u] || '', last: lastLogin[u] || '' }; })
    .sort(function (x, y) { return (x.last || '').localeCompare(y.last || ''); });
  return out;
}

function api_getReport(token, studentId) { return getReport_(ctx_(token), studentId); }

function getReport_(ctx, studentId) {
  studentFor_(ctx, studentId);
  var P = period_();
  var rep = tableC_('Reports', 90).filter(function (r) { return r.studentId === studentId && repOf_(r, P); })[0];
  if (!rep) return { status: 'NONE', items: [] };
  var items = cget_('itm_' + rep.id);
  if (!items) {
    items = table_('Items').filter(function (i) { return i.reportId === rep.id; })
      .sort(function (a, b) { return a.order - b.order; })
      .map(function (i) { return { category: i.category, text: i.text, source: i.source }; });
    cput_('itm_' + rep.id, items, 600);
  }
  return { id: rep.id, status: rep.status, items: items, pdfUrl: rep.pdfUrl };
}

/** items: [{category, text}] */
function api_saveReport(token, studentId, items) { return saveReport_(ctx_(token), studentId, items); }

function saveReport_(ctx, studentId, items) {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    studentFor_(ctx, studentId);
    var rep = table_('Reports').filter(function (r) { return r.studentId === studentId && repOf_(r, period_()); })[0];
    if (rep && !EDITABLE[rep.status]) throw new Error('التقرير مقفل بحالته الحالية.');
    if (['counselor', 'deputy', 'admin', 'classlead'].indexOf(ctx.role) < 0) throw new Error('لا صلاحية للتعديل.');

    var counts = { strength: 0, improve: 0, recommend: 0 };
    var libTexts = {}, prevTexts = null;
    tableC_('Library', 600).forEach(function (l) { libTexts[trim_(l.text)] = true; });
    Object.keys(noneTexts_()).forEach(function (k) { libTexts[k] = true; });
    var clean = items.map(function (it, i) {
      if (CATS.indexOf(it.category) < 0) throw new Error('فئة غير صالحة.');
      var t = trim_(it.text);
      if (!t) throw new Error('عبارة فارغة.');
      if (noneTexts_()[t] && it.category !== 'improve') throw new Error('«لا يوجد» متاح في نقاط التحسين فقط.');
      var source = libTexts[t] ? 'library' : 'custom';
      // v11.0: لا عبارات إضافية؛ الاختيار من المكتبة فقط (يُبقى فقط ما حُفظ سابقاً في التقرير نفسه)
      if (source === 'custom') {
        if (!prevTexts) { prevTexts = {}; if (rep) (cget_('itm_' + rep.id) || table_('Items').filter(function (x) { return x.reportId === rep.id; })).forEach(function (x) { prevTexts[trim_(x.text)] = true; }); }
        if (!prevTexts[t]) throw new Error('العبارات الإضافية غير متاحة؛ اختر من مكتبة العبارات.');
      }
      counts[it.category]++;
      if (counts[it.category] > MAX[it.category]) throw new Error('تجاوز الحد الأقصى للفئة.');
      return { category: it.category, text: t, source: source, order: i + 1 };
    });

    var now = new Date(), id;
    if (!rep) {
      id = 'R-' + Utilities.getUuid().slice(0, 8);
      appendObj_('Reports', { id: id, studentId: studentId, year: YEAR, period: period_(), status: 'DRAFT', createdBy: ctx.username, createdAt: now, updatedAt: now });
    } else {
      id = rep.id;
      setCell_('Reports', rep._row, 'updatedAt', now);
    }
    writeItems_(id, clean);
    cput_('itm_' + id, clean.map(function (c) { return { category: c.category, text: c.text, source: c.source }; }), 600);
    bust_('Reports');
    audit_(ctx.username, 'SAVE', id, clean.length + ' بنود');
    return { id: id, status: rep ? rep.status : 'DRAFT', stats: stats_(ctx) };
  } finally { lock.releaseLock(); }
}

/** يضيف عدة صفوف دفعة واحدة (كتابة واحدة بدل appendRow لكل صف). */
function appendObjs_(name, objs) {
  if (!objs.length) return;
  var sh = SpreadsheetApp.getActive().getSheetByName(name);
  var head = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0];
  var rows = objs.map(function (obj) {
    return head.map(function (h) {
      var t = trim_(h), val = '';
      Object.keys(HDR[name]).forEach(function (k) { if (HDR[name][k].indexOf(t) >= 0 && obj[k] !== undefined) val = obj[k]; });
      return val;
    });
  });
  sh.getRange(sh.getLastRow() + 1, 1, rows.length, head.length).setValues(rows);
}

/** قراءة تقارير عدة طلاب باستدعاء واحد (للتصدير الجماعي). */
function api_getReports(token, studentIds) { return getReports_(ctx_(token), studentIds); }
function getReports_(ctx, ids) {
  if (!ids || !ids.length) return {};
  if (ids.length > 60) throw new Error('الحد الأقصى 60 طالباً في المرة الواحدة.');
  var P = period_(), reps = {};
  table_('Reports').filter(function (r) { return repOf_(r, P); }).forEach(function (r) { reps[r.studentId] = r; });
  var byRep = null, out = {};
  ids.forEach(function (id) {
    studentFor_(ctx, id);
    var rep = reps[id];
    if (!rep) { out[id] = { status: 'NONE', items: [] }; return; }
    var items = cget_('itm_' + rep.id);
    if (!items) {
      if (!byRep) { byRep = {}; table_('Items').sort(function (a, b) { return a.order - b.order; }).forEach(function (i) { (byRep[i.reportId] = byRep[i.reportId] || []).push({ category: i.category, text: i.text, source: i.source }); }); }
      items = byRep[rep.id] || []; cput_('itm_' + rep.id, items, 600);
    }
    out[id] = { id: rep.id, status: rep.status, items: items };
  });
  return out;
}

/** تطبيق العبارات نفسها (من المكتبة فقط) على مجموعة طلاب كمسودات. لا يمس المُرسَل/المعتمد، ولا يستبدل مسودة إلا بتأكيد overwrite. */
function api_bulkApply(token, studentIds, items, overwrite) { var ctx = ctx_(token); requireFeature_(ctx, 'bulk_actions'); return bulkApply_(ctx, studentIds, items, overwrite === true); }
function bulkApply_(ctx, ids, items, overwrite) {
  if (['counselor', 'deputy', 'admin', 'classlead'].indexOf(ctx.role) < 0) throw new Error('لا صلاحية للتعديل.');
  if (!ids || !ids.length) throw new Error('اختر طلاباً أولاً.');
  if (ids.length > 60) throw new Error('الحد الأقصى 60 طالباً في المرة الواحدة.');
  var counts = { strength: 0, improve: 0, recommend: 0 }, libTexts = {};
  tableC_('Library', 600).forEach(function (l) { libTexts[trim_(l.text)] = true; });
  Object.keys(noneTexts_()).forEach(function (k) { libTexts[k] = true; });
  var clean = (items || []).map(function (it, i) {
    if (CATS.indexOf(it.category) < 0) throw new Error('فئة غير صالحة.');
    var t = trim_(it.text);
    if (!t) throw new Error('عبارة فارغة.');
    if (!libTexts[t]) throw new Error('العبارات الإضافية غير متاحة؛ اختر من مكتبة العبارات.');
    if (noneTexts_()[t] && it.category !== 'improve') throw new Error('«لا يوجد» متاح في نقاط التحسين فقط.');
    if (++counts[it.category] > MAX[it.category]) throw new Error('تجاوز الحد الأقصى للفئة.');
    return { category: it.category, text: t, source: 'library', order: i + 1 };
  });
  if (!clean.length) throw new Error('اختر عبارات للتطبيق.');
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var P = period_(), byStu = {}, now = new Date();
    table_('Reports').filter(function (r) { return repOf_(r, P); }).forEach(function (r) { byStu[r.studentId] = r; });
    var newReps = [], newItems = [], audits = [], applied = [], skipped = [], seen = {}, haveItems = null;
    // مسودة بلا أي عبارة ليست «مسودة عمل»: لا تمنع التطبيق الجماعي (v12.1.73)
    var hasItems = function (rp) {
      var c = cget_('itm_' + rp.id); if (c) return c.length > 0;
      if (!haveItems) { haveItems = {}; table_('Items').forEach(function (i) { haveItems[i.reportId] = true; }); }
      return !!haveItems[rp.id];
    };
    ids.forEach(function (id) {
      if (seen[id]) return; seen[id] = true;
      try { studentFor_(ctx, id); } catch (e) { skipped.push({ id: id, reason: 'غير متاح' }); return; }
      var rep = byStu[id];
      if (rep && !EDITABLE[rep.status]) { skipped.push({ id: id, reason: 'مقفل' }); return; }
      if (rep && !overwrite && hasItems(rep)) { skipped.push({ id: id, reason: 'لديه مسودة' }); return; }
      var rid;
      if (rep) {
        rid = rep.id;
        writeItems_(rid, clean.map(function (c) { return { category: c.category, text: c.text, source: c.source, order: c.order }; }));
        setCell_('Reports', rep._row, 'updatedAt', now);
      } else {
        rid = 'R-' + Utilities.getUuid().slice(0, 8);
        newReps.push({ id: rid, studentId: id, year: YEAR, period: P, status: 'DRAFT', createdBy: ctx.username, createdAt: now, updatedAt: now });
        clean.forEach(function (c) { newItems.push({ reportId: rid, category: c.category, text: c.text, source: c.source, order: c.order }); });
      }
      cput_('itm_' + rid, clean.map(function (c) { return { category: c.category, text: c.text, source: c.source }; }), 600);
      audits.push({ ts: now, email: ctx.username, action: 'BULK_APPLY', target: rid, detail: clean.length + ' بنود (تطبيق جماعي)' });
      applied.push(id);
    });
    appendObjs_('Reports', newReps);
    appendObjs_('Items', newItems);
    appendObjs_('Audit', audits);
    bust_('Reports');
    return { applied: applied, skipped: skipped, stats: stats_(ctx) };
  } finally { lock.releaseLock(); }
}

/** نقلة جماعية (إرسال/مراجعة/اعتماد/إعادة) لمجموعة طلاب: كل طالب يمرّ بالتحقق نفسه في transition_ (الدور، الحالة، السبب، الاكتمال). */
function api_bulkTransition(token, ids, to, reason) {
  var ctx = ctx_(token); requireFeature_(ctx, 'bulk_actions');
  if (!ids || !ids.length) throw new Error('اختر تقارير أولاً.');
  if (ids.length > 60) throw new Error('الحد الأقصى 60 تقريراً في المرة الواحدة.');
  var done = [], failed = [], same = [], seen = {}, audits = [];
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var reps = {}, P = period_();
    table_('Reports').forEach(function (r) { if (repOf_(r, P) && !reps[r.studentId]) reps[r.studentId] = r; });  // قراءة واحدة للورقة بدل قراءة لكل تقرير
    ids.forEach(function (id) {
      if (seen[id]) return; seen[id] = true;
      try {
        var stu = studentFor_(ctx, id), rep = reps[id];
        var w = transitionCore_(ctx, stu, rep, to, reason);
        setCells_('Reports', rep._row, w.upd);
        audits.push({ ts: new Date(), email: ctx.username, action: 'TRANSITION', target: rep.id, detail: w.detail });
        rep.status = w.upd.status;  // يبقى المخزَّن متسقاً داخل الدفعة
        done.push({ id: id, status: w.upd.status });
      } catch (e) { (e.same ? same : failed).push({ id: id, reason: String(e.message || e) }); }
    });
    if (done.length) { appendObjs_('Audit', audits); bust_('Reports'); }
  } finally { lock.releaseLock(); }
  return { done: done, failed: failed, same: same, stats: stats_(ctx) };
}

function api_transition(token, studentId, to, reason) { return transition_(ctx_(token), studentId, to, reason); }

/* ───────────── طلب تعديل تقرير بعد اعتماده/تصديره (v12.1.76) ─────────────
 * الموجه وحده يطلب: يعود التقرير المعتمد/الصادر للمسودة فوراً دون موافقة الوكيل، وتُسجَّل ملاحظة اختيارية.
 * يصل الطلب لوكيل المرحلة (وللمدير/ـة في فرع بلا وكيل، ولمدير النظام) في ورقة EditRequests، بعدّاد غير المقروء. */
function editSheet_() {
  var ss = SpreadsheetApp.getActive(), sh = ss.getSheetByName('EditRequests');
  if (!sh) {
    sh = ss.insertSheet('EditRequests');
    var heads = HDR_ORDER.EditRequests.map(function (k) { return HDR.EditRequests[k][0]; });
    sh.getRange(1, 1, 1, heads.length).setValues([heads]).setFontWeight('bold'); sh.setFrozenRows(1);
  }
  return sh;
}
function api_requestEdit(token, studentId, note) {
  var ctx = ctx_(token);
  if (ctx.role !== 'counselor') throw new Error('طلب التعديل للموجه فقط.');
  requireFeature_(ctx, 'request_edit');
  studentId = trim_(studentId); note = trim_(note).slice(0, 300);
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var stu = studentFor_(ctx, studentId);
    var rep = table_('Reports').filter(function (r) { return trim_(r.studentId) === studentId && repOf_(r, period_()); })[0];
    if (!rep) throw new Error('لا يوجد تقرير.');
    if (rep.status !== 'APPROVED' && rep.status !== 'PUBLISHED') throw new Error('طلب التعديل للتقرير المعتمد أو الصادر فقط (الحالة الحالية: ' + ({ DRAFT: 'مسودة', SUBMITTED: 'بانتظار الوكيل', REVIEWED: 'بانتظار المدير' }[rep.status] || rep.status) + ').');
    var from = rep.status, printed = !!(colOf_('Reports', 'printedAt') && trim_(rep.printedAt));
    var upd = { status: 'DRAFT', updatedAt: new Date(), approvedBy: '' }; if (colOf_('Reports', 'printedAt')) upd.printedAt = '';
    setCells_('Reports', rep._row, upd);
    editSheet_();
    appendObj_('EditRequests', { id: 'ER-' + Utilities.getUuid().slice(0, 8), ts: new Date(), studentId: studentId, branch: branchOf_(stu.branch), fromStatus: from, wasPrinted: printed ? '1' : '', note: note, by: ctx.username, byName: ctx.name, seen: '' });
    bust_('Reports');
    audit_(ctx.username, 'EDIT_REQUEST', rep.id, from + ' -> DRAFT (طلب تعديل)' + (printed ? ' [سبق طباعته]' : '') + (note ? ' | ' + note : ''));
    return { status: 'DRAFT', stats: stats_(ctx) };
  } finally { lock.releaseLock(); }
}
/** طلبات التعديل الظاهرة للمستخدم: الوكيل (طلاب مرحلته)، والمدير/ـة في فرع بلا وكيل فقط، ومدير النظام للكل. */
function editList_(ctx, studs) {
  if (['deputy', 'principal', 'admin'].indexOf(ctx.role) < 0 || !SpreadsheetApp.getActive().getSheetByName('EditRequests')) return { open: 0, list: [] };
  var vis = {}; (studs || visibleStudents_(ctx)).forEach(function (s) { vis[trim_(s.id)] = s; });
  var out = [], open = 0;
  table_('EditRequests').reverse().forEach(function (r) {
    var s = vis[trim_(r.studentId)]; if (!s) return;
    if (ctx.role === 'principal' && !noDep_(s)) return;
    var seen = trim_(r.seen) === '1'; if (!seen) open++;
    if (out.length >= 100) return;
    var b = branchOf_(s.branch), bi = BRANCHES[b] || { label: b }, ts = r.ts instanceof Date ? Utilities.formatDate(r.ts, 'Asia/Riyadh', "yyyy-MM-dd'T'HH:mm:ss") : trim_(r.ts);
    out.push({ id: trim_(r.id), ts: ts, studentId: trim_(r.studentId), name: trim_(s.name), name_en: trim_(s.name_en), classLabel: (trim_(s.grade) + ' ' + trim_(s.section)).trim(), department: trim_(s.department), stage: stageOf_(s),
               branchLabel: bi.label, fromStatus: trim_(r.fromStatus), wasPrinted: trim_(r.wasPrinted) === '1', note: trim_(r.note), byName: trim_(r.byName), seen: seen });
  });
  return { open: open, list: out };
}
function api_editRequests(token) { return editList_(ctx_(token)); }
/** «تم الاطلاع»: يُعلّم الطلبات المحددة (أو كل غير المقروء إن لم تُحدَّد) مقروءة. */
function api_ackEditRequests(token, ids) {
  var ctx = ctx_(token);
  if (['deputy', 'principal', 'admin'].indexOf(ctx.role) < 0) throw new Error('غير مصرّح.');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    if (!SpreadsheetApp.getActive().getSheetByName('EditRequests')) return { open: 0, list: [] };
    var mine = {}; editList_(ctx).list.forEach(function (x) { if (!x.seen) mine[x.id] = 1; });
    var want = (ids && ids.length) ? ids.map(trim_) : Object.keys(mine), n = 0, now = new Date();
    table_('EditRequests').forEach(function (r) {
      var id = trim_(r.id); if (want.indexOf(id) < 0 || !mine[id]) return;
      setCells_('EditRequests', r._row, { seen: '1', seenBy: ctx.username, seenAt: now }); n++;
    });
    if (n) audit_(ctx.username, 'EDIT_SEEN', 'EditRequests', 'n=' + n);
    return editList_(ctx);
  } finally { lock.releaseLock(); }
}


/** يتحقق من نقلة واحدة ويحسب ما سيُكتب دون كتابته (يشترك فيه التنفيذ الفردي والجماعي). يرمي خطأً (e.same=true إن كان التقرير في الحالة المطلوبة أصلاً). */
function transitionCore_(ctx, stu, rep, to, reason) {
  if (!rep) throw new Error('لا يوجد تقرير.');
  var eff0 = (to === 'SUBMITTED' && rep.status === 'REVIEWED' && noDep_(stu)) ? 'REVIEWED' : to;  // الصالحية بنات: الإرسال يصير REVIEWED
  if (rep.status === eff0) {
    var se = new Error('التقرير ' + ({ DRAFT: 'في المسودة', SUBMITTED: 'مُرسَل للاعتماد', REVIEWED: 'بانتظار اعتماد المدير', APPROVED: 'معتمد', PUBLISHED: 'صادر' }[eff0] || 'بهذه الحالة') + ' مسبقاً.');
    se.same = true; throw se;
  }
  var allowed = (TRANSITIONS[rep.status] || {})[to];
  if (!allowed || allowed.indexOf(ctx.role) < 0) throw new Error('هذه النقلة غير مسموحة لدورك (الحالة الحالية: ' + ({ DRAFT: 'مسودة', SUBMITTED: 'بانتظار الوكيل', REVIEWED: 'بانتظار المدير', APPROVED: 'معتمد', PUBLISHED: 'صدر' }[rep.status] || rep.status) + ').');
  if (to === 'DRAFT' && !trim_(reason)) throw new Error('سبب الإعادة مطلوب.');
  var nd0 = noDep_(stu);
  if (ctx.role === 'principal') {  // مراقبة لا تداخل
    if (!nd0 && to === 'DRAFT') throw new Error('الإعادة من المدير/المديرة تكون للوكيل فقط.');
    if (nd0 && to === 'SUBMITTED') throw new Error('هذا الفرع بلا وكيلة: الإعادة للمسودة.');
  }
  if (to === 'SUBMITTED' && (rep.status === 'APPROVED' || rep.status === 'PUBLISHED') && !trim_(reason)) throw new Error('سبب الإعادة للوكيل مطلوب.');
  if (to === 'SUBMITTED') {
    var got = { strength: 0, improve: 0, recommend: 0 };
    (cget_('itm_' + rep.id) || table_('Items').filter(function (i) { return i.reportId === rep.id; })).forEach(function (i) { got[i.category]++; });
    if (!got.strength || !got.improve || !got.recommend) throw new Error(!got.strength && !got.improve && !got.recommend ? 'التقرير بلا أي عبارة: اختر نقطة قوة وتحسين وتوصية على الأقل.' : 'أكمل نقطة قوة وتحسين وتوصية على الأقل (ينقص: ' + [!got.strength ? 'قوة' : '', !got.improve ? 'تحسين' : '', !got.recommend ? 'توصية' : ''].filter(Boolean).join(' و') + ').');
  }
  if (to === 'APPROVED' && rep.status === 'SUBMITTED' && nd0) throw new Error('هذا الفرع بلا وكيلة: يعتمد التقرير مدير/مديرة المدرسة.');
  var from = rep.status, auto = false;
  // فروع بلا وكيلة (الصالحية بنات): الإرسال يُحال مباشرة لمديرة المدرسة للاعتماد (REVIEWED) دون مرحلة الوكيل
  if (to === 'SUBMITTED' && nd0) { to = 'REVIEWED'; auto = true; }
  var upd = { status: to, updatedAt: new Date() };
  if (auto) upd.reviewedBy = 'بدون وكيلة';
  else if (to === 'REVIEWED') upd.reviewedBy = ctx.username;
  if (to === 'APPROVED') { upd.approvedBy = ctx.username; if (from === 'SUBMITTED') upd.reviewedBy = ctx.username; }
  var back = (from === 'APPROVED' || from === 'PUBLISHED') && to !== 'APPROVED' && to !== 'PUBLISHED';
  if (back) upd.approvedBy = '';
  if (back && colOf_('Reports', 'printedAt')) upd.printedAt = '';
  return { upd: upd, detail: from + ' -> ' + (auto ? 'SUBMITTED->REVIEWED (لا وكيلة)' : to) + (reason ? ' | ' + reason : '') };
}

function transition_(ctx, studentId, to, reason) {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var stu = studentFor_(ctx, studentId);
    var rep = table_('Reports').filter(function (r) { return r.studentId === studentId && repOf_(r, period_()); })[0];
    var w = transitionCore_(ctx, stu, rep, to, reason);
    setCells_('Reports', rep._row, w.upd);
    bust_('Reports');
    audit_(ctx.username, 'TRANSITION', rep.id, w.detail);
    return { status: w.upd.status, pdfUrl: '', stats: stats_(ctx) };
  } finally { lock.releaseLock(); }
}

/** تسجيل «طُبع» بعد تأكيد المستخدم. علامة مستقلة: لا تغيّر الحالة. للموجه/الوكيل/المهندس، المعتمد والصادر فقط، حتى 200 تقرير. */
function api_markPrinted(token, ids) {
  var ctx = ctx_(token); requireFeature_(ctx, 'print_export');
  if (['counselor', 'deputy', 'admin'].indexOf(ctx.role) < 0) throw new Error('غير مصرّح.');
  ids = (ids || []).map(trim_).filter(Boolean);
  if (!ids.length) throw new Error('لا تقارير محددة.');
  if (ids.length > 200) throw new Error('الحد الأقصى 200 تقرير في المرة الواحدة.');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    if (!colOf_('Reports', 'printedAt')) {
      var sh = SpreadsheetApp.getActive().getSheetByName('Reports');
      sh.getRange(1, Math.max(1, sh.getLastColumn()) + 1).setValue('printedAt');
    }
    var P = period_(), reps = {}, now = new Date().toISOString(), marked = [], skipped = [], seen = {};
    table_('Reports').filter(function (r) { return repOf_(r, P); }).forEach(function (r) { reps[r.studentId] = r; });
    ids.forEach(function (id) {
      if (seen[id]) return; seen[id] = true;
      try { studentFor_(ctx, id); } catch (e) { skipped.push({ id: id, reason: 'غير متاح' }); return; }
      var r = reps[id];
      if (!r || (r.status !== 'APPROVED' && r.status !== 'PUBLISHED')) { skipped.push({ id: id, reason: 'غير معتمد' }); return; }
      setCells_('Reports', r._row, { printedAt: now }); marked.push(id);
    });
    bust_('Reports');
    audit_(ctx.username, 'PRINT_BULK', 'bulk', 'n=' + marked.length + (skipped.length ? ' skipped=' + skipped.length : ''));
    return { marked: marked, skipped: skipped };
  } finally { lock.releaseLock(); }
}

/** تذكير الوكيل: لا يغيّر أي حالة. للمدير/المديرة (والمهندس) فقط، ومرة كل 4 ساعات لكل فرع. */
function api_remind(token) {
  var ctx = ctx_(token);
  if (['principal', 'admin'].indexOf(ctx.role) < 0) throw new Error('غير مصرّح.');
  var st = statusMap_(), per = {};
  visibleStudents_(ctx).forEach(function (s) { if (st[trim_(s.id)] === 'SUBMITTED') { var b = branchOf_(s.branch); per[b] = (per[b] || 0) + 1; } });
  var props = PropertiesService.getScriptProperties(), now = Date.now(), sent = [], wait = [];
  Object.keys(per).forEach(function (b) {
    if (NO_DEPUTY[b]) return;
    var last = parseInt(props.getProperty('REMIND_' + b) || '0', 10);
    if (now - last < REMIND_GAP_MS) { wait.push({ branch: b, label: (BRANCHES[b] || { label: b }).label, minutes: Math.ceil((REMIND_GAP_MS - (now - last)) / 60000) }); return; }
    props.setProperty('REMIND_' + b, String(now));
    audit_(ctx.username, 'REMIND', b, 'n=' + per[b]);
    sent.push({ branch: b, label: (BRANCHES[b] || { label: b }).label, count: per[b] });
  });
  return { sent: sent, wait: wait, pending: per };
}

/** آخر تذكير للوكيل خلال 72 ساعة لفروعه (للوكيل فقط). */
function remindFor_(ctx) {
  if (ctx.role !== 'deputy') return null;
  var since = Date.now() - 72 * 3600 * 1000, best = null;
  table_('Audit').slice(-400).forEach(function (a) {
    if (a.action !== 'REMIND') return;
    var d = a.ts instanceof Date ? a.ts : new Date(a.ts);
    if (isNaN(d.getTime()) || d.getTime() < since) return;
    var b = trim_(a.target);
    if (ctx.branches.indexOf('all') < 0 && ctx.branches.indexOf(b) < 0) return;
    if (!best || d > best) best = d;
  });
  return best ? { at: Utilities.formatDate(best, 'Asia/Riyadh', "yyyy-MM-dd'T'HH:mm:ss") } : null;
}

/** تغذية متابعة للمدير/المديرة (cc): أعداد مجمّعة بالساعة والدور ونوع الحدث لفرعه فقط؛ لا أسماء طلاب ولا معرّفات. */
function api_feed(token) {
  var ctx = ctx_(token);
  if (['principal', 'admin'].indexOf(ctx.role) < 0) throw new Error('غير مصرّح.');
  var since = Date.now() - 72 * 3600 * 1000, roleOf = {}, stuBr = {}, repStu = {}, agg = {};
  table_('Staff').forEach(function (x) { roleOf[trim_(x.username)] = roleInfo_(x.role).role; });
  tableC_('Students', 300).forEach(function (x) { stuBr[trim_(x.id)] = branchOf_(x.branch); });
  tableC_('Reports', 90).forEach(function (x) { repStu[trim_(x.id)] = trim_(x.studentId); });
  var all = ctx.role === 'admin' || ctx.branches.indexOf('all') >= 0;
  table_('Audit').slice(-800).forEach(function (a) {
    var d = a.ts instanceof Date ? a.ts : new Date(a.ts);
    if (isNaN(d.getTime()) || d.getTime() < since) return;
    var kind, b;
    if (a.action === 'REMIND') { kind = 'remind'; b = trim_(a.target); }
    else if (a.action === 'TRANSITION') {
      var m = /^(\w+) -> (?:SUBMITTED->)?(\w+)/.exec(trim_(a.detail)); if (!m) return;
      b = stuBr[repStu[trim_(a.target)]];
      kind = m[2] === 'APPROVED' ? 'approve' : m[2] === 'PUBLISHED' ? 'publish' : m[2] === 'DRAFT' ? 'return_draft'
           : (m[2] === 'SUBMITTED' && m[1] !== 'DRAFT') ? 'return' : 'submit';
    } else return;
    if (!b || (!all && ctx.branches.indexOf(b) < 0)) return;
    if (ctx.role === 'principal' && (roleOf[trim_(a.email)] === 'admin' || !roleOf[trim_(a.email)])) return;  // لا حركة لمدير النظام ولا لمجهول في تغذية المدير
    var hour = Utilities.formatDate(d, 'Asia/Riyadh', 'yyyy-MM-dd HH'), role = roleOf[trim_(a.email)] || '', k = hour + '|' + role + '|' + kind;
    agg[k] = agg[k] || { hour: hour, role: role, kind: kind, count: 0 }; agg[k].count++;
  });
  var rows = Object.keys(agg).map(function (k) { return agg[k]; }).sort(function (x, y) { return x.hour < y.hour ? 1 : x.hour > y.hour ? -1 : 0; });
  return { rows: rows.slice(0, 40) };
}

function audit_(who, action, target, detail) {
  appendObj_('Audit', { ts: new Date(), email: who, action: action, target: target, detail: detail || '' });
}


/* ───────────── تشخيص (آمن: لا أسماء طلاب ولا رموز) ───────────── */

/** شغّلها إن لم تظهر أسماء الطلاب: تطبع كيف تُقرأ الأعمدة وكم طالباً يرى كل مستخدم. */
function diagnose() {
  var log = [], sh = SpreadsheetApp.getActive().getSheetByName('Students');
  var head = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0];
  log.push('رؤوس Students → مفتاح: ' + head.map(function (h) {
    var t = trim_(h), k = '؟';
    Object.keys(HDR.Students).forEach(function (key) { if (HDR.Students[key].indexOf(t) >= 0) k = key; });
    return '«' + t + '»→' + k;
  }).join(' | '));
  var rows = table_('Students');
  log.push('صفوف Students المقروءة: ' + rows.length + ' | الفعّالة: ' + rows.filter(function (r) { return truthy_(r.active); }).length);
  if (rows.length) log.push('مثال: فعّال=«' + rows[0].active + '» (' + typeof rows[0].active + ') | القسم=«' + rows[0].department + '» | المرحلة=«' + rows[0].stage + '»');
  var by = {};
  rows.forEach(function (r) { var k = norm_(DEPT_MAP, r.department) + '/' + norm_(STAGE_MAP, r.stage) + (truthy_(r.active) ? '' : ' (غير فعّال)'); by[k] = (by[k] || 0) + 1; });
  log.push('التوزيع: ' + Object.keys(by).map(function (k) { return k + '=' + by[k]; }).join('، '));
  table_('Staff').forEach(function (st) {
    try { var c = ctxFor_(st.username); log.push(trim_(st.username) + ' → ' + c.role + ' | أقسام=' + c.departments.join('+') + ' | مراحل=' + c.stages.join('+') + ' | يرى ' + listStudents_(c).length + ' طالباً'); }
    catch (e) { log.push(trim_(st.username) + ' → خطأ: ' + e.message); }
  });
  Logger.log(log.join('\n'));
  return log;
}

/* ───────────── فحص الإعداد (آمن: لا يطبع رمزاً ولا اسم طالب) ───────────── */

/**
 * شغّل checkSetup() بعد ملء Staff وقبل selfTest. يفحص صيغة الأوراق ويطبع في السجل «سليم / راجع / تنبيه»
 * بأرقام الصفوف وأعدادها فقط، فيمكن إرسال السجل لمهندس النظام دون كشف بيانات.
 */
function checkSetup() {
  var log = [], bad = 0, pass = 0;
  // لا تُطبع البنود السليمة (سجل Apps Script يُقتطع إن كبر)؛ تُعدّ فقط، وتُطبع المخالفات والتنبيهات والملخص
  function ok(c, m) { if (c) pass++; else { log.push('راجع: ' + m); bad++; } }
  function warn(m) { log.push('تنبيه: ' + m); }
  var staff = table_('Staff'), studs = table_('Students'), lib = table_('Library');
  var tm = testMode_(); if (tm) warn('وضع الاختبار مفعّل حتى ' + Utilities.formatDate(new Date(tm), 'Asia/Riyadh', 'yyyy-MM-dd HH:mm') + ': التبديل بين المستخدمين بلا رموز لمن دخل كمدير نظام أو مدير/مديرة. عطّله بتشغيل disableTestMode() عند انتهاء الاختبارات.');

  var mixed = studs.filter(function (x) { return branchOf_(x.branch) === 'salihiyah-g' && /^(الأول|الثاني|الثالث) الابتدائي/.test(trim_(x.grade)) && !trim_(x.gender); });
  if (mixed.length) warn('الصالحية (صفوف 1–3 مختلطة): ' + mixed.length + ' طالب/ة بلا «الجنس»؛ يُعدّون بنات افتراضياً. حدّد «بنين» أو «بنات» لكل واحد/ة.');
  var stray = studs.filter(function (x) { var re = MIXED_GRADES[branchOf_(x.branch)]; return trim_(x.gender) && !(re && re.test(trim_(x.grade))); });
  if (stray.length) warn('«الجنس» مكتوب لـ ' + stray.length + ' طالب/ة خارج الصفوف المختلطة؛ يُتجاهل (يُعتمد جنس الفرع).');
  ok(staff.length > 0, 'ورقة Staff فارغة');
  log.push('عدد المستخدمين في Staff: ' + staff.length);
  var seen = {}, activeRoles = {}, cover = {};
  staff.forEach(function (s) {
    var n = 'Staff صف ' + s._row, u = trim_(s.username), ri = roleInfo_(s.role);
    ok(!!u, n + ': اسم المستخدم موجود');
    ok(!seen[u], n + ': اسم المستخدم غير مكرر'); seen[u] = 1;
    ok(ROLES.indexOf(ri.role) >= 0, n + ': الدور معروف («' + trim_(s.role) + '»)');
    var ds = list_(DEPT_MAP, s.department), ss = list_(STAGE_MAP, s.stage);
    if (!ss.length && ri.stages.length) ss = ri.stages.slice();
    if (!ds.length && ['counselor', 'deputy'].indexOf(ri.role) >= 0) ds = [ri.dept || 'ahli'];
    ok(ds.every(function (d) { return ['ahli', 'diploma', 'special', 'all'].indexOf(d) >= 0; }), n + ': القسم معروف («' + trim_(s.department) + '»)');
    ok(ss.length > 0 && ss.every(function (x) { return STAGES.indexOf(x) >= 0 || x === 'all'; }), n + ': المرحلة معروفة («' + trim_(s.stage) + '»)');
    ok(list_(BRANCH_MAP, s.branch).every(function (b) { return b === 'all' || !!BRANCHES[b]; }), n + ': الفرع معروف («' + trim_(s.branch) + '»)');
    if (ri.role === 'principal' || ri.role === 'admin') ok(trim_(s.pin).length >= 4, n + ': رمز الدخول موجود (4 خانات فأكثر)');
    else if (truthy_(s.active) && trim_(s.pin).length < 4) warn(n + ': لا رمز عبور بعد؛ شغّل generatePins()');
    if (trim_(s.pin) && trim_(s.pin).indexOf('sha256:') !== 0) warn(n + ': الرمز مخزّن صريحاً؛ الأفضل hashPin()');
    ok(['نعم', 'لا'].indexOf(trim_(s.active)) >= 0, n + ': «فعّال» نعم أو لا');
    if (truthy_(s.active)) {
      activeRoles[ri.role] = (activeRoles[ri.role] || 0) + 1;
      if (['counselor', 'deputy'].indexOf(ri.role) >= 0 && ds.indexOf('ahli') >= 0 && branchOf_(s.branch) === DEFAULT_BRANCH) ss.forEach(function (x) { cover[ri.role + '|' + x] = true; });
    }
  });
  ok(activeRoles.principal >= 1, 'يوجد مدير مدرسة فعّال');
  ok(activeRoles.admin >= 1, 'يوجد مدير نظام فعّال');

  var ids = {}, perStage = {};
  studs.forEach(function (s) {
    var id = trim_(s.id), st = norm_(STAGE_MAP, s.stage);
    ok(!!id && !ids[id], 'Students صف ' + s._row + ': رقم داخلي موجود وغير مكرر'); ids[id] = 1;
    ok(STAGES.indexOf(st) >= 0, 'Students صف ' + s._row + ': المرحلة معروفة («' + trim_(s.stage) + '»)');
    ok(!trim_(s.branch) || !!BRANCHES[branchOf_(s.branch)], 'Students صف ' + s._row + ': الفرع معروف («' + trim_(s.branch) + '»)');
    ok(!!trim_(s.name) && !!trim_(s.grade), 'Students صف ' + s._row + ': الاسم والصف معبّأان');
    if (truthy_(s.active)) perStage[st] = (perStage[st] || 0) + 1;
  });
  log.push('عدد الطلاب الفعّالين: ' + Object.keys(perStage).map(function (k) { return k + '=' + perStage[k]; }).join('، '));
  STAGES.forEach(function (st) {
    if (perStage[st]) ['counselor', 'deputy'].forEach(function (r) { if (!cover[r + '|' + st]) warn('لا يوجد ' + r + ' فعّال للأهلي/' + st + ' (طلابها لن يظهروا لأحد غير المدير)'); });
  });

  var cats = {}; lib.forEach(function (l) { if (truthy_(l.active)) cats[trim_(l.category)] = (cats[trim_(l.category)] || 0) + 1; });
  CATS.forEach(function (c) { ok((cats[c] || 0) >= MAX[c], 'المكتبة: ' + c + ' = ' + (cats[c] || 0) + ' (الحد الأدنى ' + MAX[c] + ')'); });
  log.push('عدد الفحوص السليمة: ' + pass);
  log.push(bad ? ('النتيجة: ' + bad + ' بند يحتاج مراجعة.') : 'النتيجة: كل البنود سليمة.');
  Logger.log(log.join('\n'));
  return log;
}

/* ───────────── اختبار الصلاحيات بمستخدمين وهميين ───────────── */

/**
 * شغّل selfTest() من المحرر. يُنشئ مستخدمين وطلاباً وهميين (TEST_) ثم يتحقق ويحذفها.
 * لا تضع بيانات حقيقية هنا.
 */
function selfTest() {
  var log = [];
  function ok(cond, msg) { log.push((cond ? 'نجح: ' : 'فشل: ') + msg); }
  function throws(fn, msg) { try { fn(); log.push('فشل: ' + msg); } catch (e) { log.push('نجح: ' + msg); } }

  appendObj_('Staff', { username: 'TEST_موجه ابتدائي', role: 'موجه الابتدائي', department: 'الأهلي', stage: '', pin: '9999', active: 'نعم' });
  appendObj_('Staff', { username: 'TEST_وكيل متوسط', role: 'وكيل المتوسط', department: 'الأهلي', stage: '', pin: '9999', active: 'نعم' });
  appendObj_('Staff', { username: 'TEST_موجه دبلوما', role: 'موجه طلابي', department: 'الدبلوما الأمريكية', stage: 'ابتدائي', pin: '9999', active: 'نعم' });
  appendObj_('Staff', { username: 'TEST_مدير', role: 'مدير المدرسة', department: 'الكل', stage: 'الكل', pin: '9999', active: 'نعم' });
  appendObj_('Staff', { username: 'TEST_معطّل', role: 'موجه الابتدائي', department: 'الأهلي', stage: '', pin: '9999', active: 'لا' });
  appendObj_('Staff', { username: 'TEST_موجه م/ث', role: 'موجه المتوسط والثانوي', department: '', stage: '', pin: '9999', active: 'نعم' });
  appendObj_('Staff', { username: 'TEST_موجه خاصة', role: 'موجه قسم التربية الخاصة', department: '', stage: '', pin: '9999', active: 'نعم' });
  appendObj_('Staff', { username: 'TEST_وكيل دبلوما', role: 'وكيل قسم الدبلوما', department: '', stage: '', pin: '9999', active: 'نعم' });
  appendObj_('Students', { id: 'TEST-1', department: 'الأهلي', stage: 'ابتدائي', grade: 'الثالث الابتدائي', section: 'أ', name: 'TEST_طالب ابتدائي', active: 'نعم' });
  appendObj_('Students', { id: 'TEST-2', department: 'الأهلي', stage: 'متوسط', grade: 'الأول المتوسط', section: 'أ', name: 'TEST_طالب متوسط', active: 'نعم' });
  appendObj_('Students', { id: 'TEST-4', department: 'الأهلي', stage: 'رياض الأطفال', grade: 'رياض أطفال 1', section: 'أ', name: 'TEST_طالبة روضة', active: 'نعم', branch: 'السلامة بنات' });
  appendObj_('Students', { id: 'TEST-5', department: 'الأهلي', stage: 'ابتدائي', grade: 'الأول الابتدائي', section: 'أ', name: 'TEST_طالبة صالحية', active: 'نعم', branch: 'الصالحية بنات' });
  appendObj_('Staff', { username: 'TEST_موجهة روضة', role: 'موجهة', department: 'الأهلي', stage: 'رياض الأطفال', pin: '', active: 'نعم', branch: 'السلامة بنات' });
  appendObj_('Staff', { username: 'TEST_مديرة الصالحية', role: 'مديرة المدرسة', department: 'الكل', stage: 'الكل', pin: '9999', active: 'نعم', branch: 'الصالحية بنات' });
  appendObj_('Staff', { username: 'TEST_مهندس', role: 'مدير النظام', department: 'الكل', stage: 'الكل', pin: '9999', active: 'نعم' });
  appendObj_('Students', { id: 'TEST-3', department: 'الدبلوما الأمريكية', stage: 'ابتدائي', grade: 'Grade 3', section: 'A', name: 'TEST_طالب دبلوما', active: 'نعم' });
  bustAll_();
  try {
    var c = ctxFor_('TEST_موجه ابتدائي'), d = ctxFor_('TEST_وكيل متوسط'), p = ctxFor_('TEST_مدير'), cd = ctxFor_('TEST_موجه دبلوما');
    var ids = function (ctx) { return listStudents_(ctx).filter(function (s) { return /^TEST-/.test(s.id); }).map(function (s) { return s.id; }).join(); };
    ok(c.role === 'counselor' && c.stages.join() === 'primary', 'اسم الدور «موجه الابتدائي» يُستنتج منه الدور والمرحلة');
    ok(ids(c) === 'TEST-1', 'موجه الأهلي/الابتدائي يرى TEST-1 فقط');
    ok(ids(d) === 'TEST-2', 'وكيل الأهلي/المتوسط يرى TEST-2 فقط');
    ok(ids(cd) === 'TEST-3', 'موجه الدبلوما يرى طلاب الدبلوما فقط');
    ok(ids(p).split(',').sort().join() === 'TEST-1,TEST-2,TEST-3', 'مدير البنين يرى كل أقسام فرعه');
    var gk = ctxFor_('TEST_موجهة روضة'), gp = ctxFor_('TEST_مديرة الصالحية'), ad = ctxFor_('TEST_مهندس');
    ok(ids(gk) === 'TEST-4' && ids(gp) === 'TEST-5' && ids(ad).split(',').sort().join() === 'TEST-1,TEST-2,TEST-3,TEST-4,TEST-5', 'البنات: الموجهة ترى فرعها ومرحلتها فقط، ومديرة كل فرع ترى فرعها، والمهندس يرى الكل');
    ok(ids(c).indexOf('TEST-4') < 0 && ids(p).indexOf('TEST-4') < 0 && ids(p).indexOf('TEST-5') < 0, 'مدير/موجه البنين لا يريان طالبات');
    throws(function () { getReport_(c, 'TEST-4'); }, 'موجه البنين لا يقرأ طالبة');
    throws(function () { getReport_(gk, 'TEST-1'); }, 'موجهة البنات لا تقرأ طالباً');
    var lk = listStudents_(gk).filter(function (x) { return x.id === 'TEST-4'; })[0];
    ok(lk.gender === 'f' && lk.stage === 'kg' && lk.branchLabel === 'السلامة بنات' && lk.classLabel === 'رياض أطفال 1 أ', 'قائمة الطالبات تعيد gender=f ومرحلة kg والفرع');
    ok(Object.keys(stats_(gk).stages).join() === 'kg', 'إحصاءات رياض الأطفال تظهر لموجهة الروضة فقط');
    ok(listStudents_(ad).some(function (x) { return x.id === 'TEST-4' && /—/.test(x.class); }), 'للمهندس: اسم الفصل يحمل اسم الفرع حين تتعدد الفروع');
    ok(genderOf_({ branch: 'الصالحية بنات', grade: 'الثاني الابتدائي', gender: 'بنين' }, { gender: 'f' }) === 'm' && genderOf_({ branch: 'الصالحية بنات', grade: 'الرابع الابتدائي', gender: 'بنين' }, { gender: 'f' }) === 'f' && genderOf_({ branch: 'الصالحية بنات', grade: 'الأول المتوسط', gender: 'بنين' }, { gender: 'f' }) === 'f' && genderOf_({ branch: 'السلامة بنين', grade: 'الأول الابتدائي', gender: 'بنات' }, { gender: 'm' }) === 'm' && genderOf_({ branch: 'الصالحية بنات', grade: 'الأول الابتدائي' }, { gender: 'f' }) === 'f', 'جنس الطالب: العمود يُعتمد فقط في صفوف الصالحية 1–3 المختلطة، وغير ذلك جنس الفرع');
    ok(genderOf_({ branch: 'السلامة بنات', grade: 'اولى ابتدائي', gender: 'مذكر' }, { gender: 'f' }) === 'm' && genderOf_({ branch: 'السلامة بنات', grade: 'اولى ابتدائي', gender: 'مؤنث' }, { gender: 'f' }) === 'f' && genderOf_({ branch: 'السلامة بنات', grade: 'الرابع الابتدائي', gender: 'مذكر' }, { gender: 'f' }) === 'f', 'عمود الجنس يقبل «مذكر/مؤنث» في الصفوف المختلطة فقط');
    ok(girlsAccounts_().length === 14, 'حسابات البنات مولّدة: 10 للسلامة بنات (حساب موحّد لكل دور: التربية الخاصة، الدبلوما، المتوسط والثانوي) + موجهتا الصالحية + مديرتان (' + girlsAccounts_().length + ')');
    throws(function () { getReport_(c, 'TEST-2'); }, 'موجه الابتدائي لا يقرأ طالباً من المتوسط');
    throws(function () { getReport_(c, 'TEST-3'); }, 'موجه الأهلي لا يقرأ طالباً من الدبلوما');
    throws(function () { ctxFor_('TEST_معطّل'); }, 'الحساب المعطّل مرفوض');
    throws(function () { ctxFor_('لا أحد'); }, 'حساب غير موجود مرفوض');
    // الدخول برمز
    ok(ids(ctxFor_('TEST_موجه م/ث')) === 'TEST-2', 'موجه المتوسط والثانوي يرى المتوسط (أهلي) فقط');
    ok(ids(ctxFor_('TEST_وكيل دبلوما')) === 'TEST-3', 'وكيل قسم الدبلوما يرى الدبلوما فقط');
    var hasSp = tableC_('Students', 300).some(function (x) { return !/^TEST-/.test(trim_(x.id)) && truthy_(x.active) && norm_(DEPT_MAP, x.department) === 'special'; });
    if (hasSp) { var lsp = api_login('TEST_موجه خاصة', '9999'); ok(!!lsp.token, 'قسم التربية الخاصة مهيّأ (فيه طلاب): الدخول متاح'); api_logout(lsp.token); }
    else throws(function () { api_login('TEST_موجه خاصة', '9999'); }, 'قسم التربية الخاصة بلا طلاب: رسالة قيد التهيئة');
    var us = api_users(); function uf(n) { return us.filter(function (u) { return u.username === n; })[0]; }
    ok(uf('TEST_موجه خاصة').ready === hasSp && uf('TEST_موجه خاصة').dept === 'special' && uf('TEST_موجه م/ث').ready === true, 'api_users تعيد ready وdept');
    var lg = api_login('TEST_موجه ابتدائي', '9999');
    ok(!!lg.token && lg.user.role === 'counselor', 'الموجه يدخل بلا رمز ويحصل على جلسة');
    ok(api_users().filter(function (u) { return u.username === 'TEST_مدير'; })[0].needsPin === true && api_users().filter(function (u) { return u.username === 'TEST_موجه ابتدائي'; })[0].needsPin === true, 'الرمز مطلوب لكل المستخدمين (المدير والموجه)');
    ok(api_me(lg.token).stage === 'primary', 'الجلسة تعيد مرحلة المستخدم');
    ok(api_me(lg.token).signatures['مدير المدرسة'] === 'أ. وليد بن عيسى حيدر' && api_me(lg.token).signatures['الأهلي - الابتدائي - الموجه'].length > 3, 'التوقيعات: مدير المدرسة والموجه/الوكيل (الابتدائي) من Config أو الافتراضي');
    ok(api_me(lg.token).period.code === period_() && !!PERIODS[period_()], 'الجلسة تعيد الفترة الحالية (' + period_() + ')');
    throws(function () { api_login('TEST_مدير', 'خطأ'); }, 'رمز المدير الخاطئ مرفوض');
    throws(function () { api_login('TEST_مدير', ''); }, 'دخول المدير بلا رمز مرفوض');
    throws(function () { api_students('رمز-جلسة-وهمي'); }, 'جلسة غير صالحة مرفوضة');
    api_logout(lg.token);
    throws(function () { api_me(lg.token); }, 'الخروج يُنهي الجلسة');
    var items = [{ category: 'strength', text: 'يشارك بفاعلية أثناء الحصة الدراسية.' }, { category: 'improve', text: 'يحتاج إلى تعزيز التركيز أثناء الشرح.' }, { category: 'recommend', text: 'تنمية مهارات التواصل والحوار الإيجابي' }];
    var sv = saveReport_(c, 'TEST-1', items);
    ok(!!sv.stats && !!sv.stats.stages.primary, 'الحفظ يعيد الإحصاءات (بلا استدعاء إضافي)');
    var lg2 = api_login('TEST_موجه ابتدائي', '9999'), bt = api_boot(lg2.token);
    ok(bt.user.role === 'counselor' && !!bt.user.period && bt.students.some(function (x) { return x.id === 'TEST-1' && x.status === 'DRAFT'; }) && !!bt.stats.stages.primary, 'api_boot يعيد المستخدم والطلاب والمكتبة والإحصاءات في استدعاء واحد، وحالة الحفظ تظهر رغم الذاكرة المؤقتة');
    ok(getReport_(c, 'TEST-1').items.length === 3 && getReport_(c, 'TEST-1').items.length === 3, 'قراءة بنود التقرير (من الذاكرة) صحيحة');
    saveReport_(c, 'TEST-1', items.slice(0, 2));
    ok(getReport_(c, 'TEST-1').items.length === 2 && table_('Items').filter(function (i) { return i.reportId === sv.id; }).length === 2, 'إعادة الحفظ تُفرغ البنود الزائدة ولا تكرّرها');
    saveReport_(c, 'TEST-1', items);
    throws(function () { saveReport_(c, 'TEST-1', items.concat([1, 2, 3, 4, 5].map(function () { return { category: 'strength', text: 'x' }; }))); }, 'تجاوز حد النقاط مرفوض');
    var rp = table_('Reports').filter(function (r) { return r.studentId === 'TEST-1'; })[0];
    ok(!!rp && trim_(rp.period) === period_(), 'التقرير يُخزَّن بفترته (' + (rp ? trim_(rp.period) : '-') + ')');
    var bk = bulkApply_(c, ['TEST-1', 'TEST-2', 'TEST-1'], items, false);
    ok(bk.applied.length === 0 && bk.skipped.length === 2, 'التطبيق الجماعي: يتخطى من لديه مسودة ومن خارج صلاحيته');
    bk = bulkApply_(c, ['TEST-1'], items.slice(0, 2), true);
    ok(bk.applied.join() === 'TEST-1' && getReport_(c, 'TEST-1').items.length === 2, 'التطبيق الجماعي مع التأكيد يستبدل المسودة');
    saveReport_(c, 'TEST-1', []);
    bk = bulkApply_(c, ['TEST-1'], items.slice(0, 2), false);
    ok(bk.applied.join() === 'TEST-1' && getReport_(c, 'TEST-1').items.length === 2, 'مسودة بلا أي عبارة لا تمنع التطبيق الجماعي (بلا حاجة للاستبدال)');
    saveReport_(c, 'TEST-1', items);
    throws(function () { bulkApply_(c, ['TEST-1'], [{ category: 'strength', text: 'خارج المكتبة' }], true); }, 'التطبيق الجماعي يرفض عبارة خارج المكتبة');
    ok(getReports_(c, ['TEST-1']).hasOwnProperty('TEST-1') && getReports_(c, ['TEST-1'])['TEST-1'].items.length === 3, 'getReports يعيد بنود التقارير دفعة واحدة');
    throws(function () { saveReport_(c, 'TEST-1', [{ category: 'improve', text: 'نص خارج مكتبة العبارات' }]); }, 'العبارة الإضافية (خارج المكتبة) مرفوضة في v11.0');
    transition_(c, 'TEST-1', 'SUBMITTED');
    var stC = stats_(c), stD = stats_(d), stP = stats_(p);
    ok(Object.keys(stC.stages).join() === 'primary' && Object.keys(stD.stages).join() === 'middle', 'الإحصاءات مقيّدة بمرحلة المستخدم');
    ok(stC.stages.primary.SUBMITTED >= 1, 'الإرسال يظهر في الإحصاءات');
    ok(stP.stages.primary && stP.stages.middle, 'إحصاءات المدير تشمل المراحل');
    throws(function () { transition_(c, 'TEST-1', 'APPROVED'); }, 'الموجه لا يعتمد');
    throws(function () { saveReport_(c, 'TEST-1', items); }, 'التقرير المُرسَل مقفل للتعديل');
    throws(function () { transition_(d, 'TEST-1', 'REVIEWED'); }, 'وكيل المتوسط لا يراجع طالب الابتدائي');
  } catch (e) { log.push('خطأ غير متوقع: ' + e.message); }
  // تنظيف
  var rids = table_('Reports').filter(function (r) { return /^TEST-/.test(r.studentId); });
  deleteRows_('Items', table_('Items').filter(function (i) { return rids.some(function (r) { return r.id === i.reportId; }); }).map(function (i) { return i._row; }));
  deleteRows_('Reports', rids.map(function (r) { return r._row; }));
  deleteRows_('Audit', table_('Audit').filter(function (a) { return /^TEST_/.test(trim_(a.email)); }).map(function (a) { return a._row; }));
  deleteRows_('Staff', table_('Staff').filter(function (r) { return /^TEST_/.test(trim_(r.username)); }).map(function (r) { return r._row; }));
  deleteRows_('Students', table_('Students').filter(function (r) { return /^TEST-/.test(trim_(r.id)); }).map(function (r) { return r._row; }));
  bustAll_();
  Logger.log(log.join('\n'));
  return log;
}


/* ───────────── واجهة JSON للصفحة المستضافة على GitHub Pages ───────────── */


/* ───────────── مفاتيح الخصائص (v12.1.79) ─────────────
 * مدير النظام يفعّل/يعطّل ميزة لدور أو لفرع أو للجميع. تُخزَّن في Config بالمفتاح «ميزة:<المعرّف>» وقيمتها JSON: {"off":1,"r":[أدوار],"b":[فروع]}.
 * الإنفاذ في الخادم (إخفاء الزر وحده لا يكفي). مدير النظام لا يتأثر أبداً (لئلا يُقفل على نفسه). غياب المفتاح أو تلف قيمته = الميزة تعمل. */
var FEATURES = {
  request_edit: { label: 'طلب تعديل التقرير بعد اعتماده', note: 'زر «طلب تعديل» للموجه على التقرير المعتمد أو الصادر', roles: ['counselor'] },
  bulk_actions: { label: 'الإجراءات الجماعية', note: 'تطبيق عبارات موحّدة، والإرسال والاعتماد والإعادة الجماعية (بما فيها «اعتماد الكل»)', roles: ['counselor', 'classlead', 'deputy', 'principal'] },
  print_export: { label: 'طباعة المحدد وتسجيل «طُبع»', note: 'زر «طباعة المحدد» وتسجيل علامة الطباعة (الطباعة الفردية لا تتأثر)', roles: ['counselor', 'deputy'] },
  switch_user: { label: 'تبديل المستخدم', note: 'قائمة التبديل لمدير/مديرة المدرسة ضمن فرعه', roles: ['principal'] },
  overview: { label: 'تقرير الحالة الشامل', note: 'للمدير/ـة (لفرعه فقط)', roles: ['principal'] },
  messages: { label: 'مراسلة مدير النظام', note: 'إرسال الملاحظات والتحسينات وطلبات الترقية ومتابعة حالتها', roles: ['counselor', 'classlead', 'deputy', 'principal'] }
};
var FEATURE_PREFIX = 'ميزة:';
function featureCfg_() {
  var c = cget_('cfg_feat'); if (c) return c;
  var out = {};
  try {
    table_('Config').forEach(function (r) {
      var k = trim_(r.key); if (k.indexOf(FEATURE_PREFIX) !== 0) return;
      var id = k.slice(FEATURE_PREFIX.length); if (!FEATURES[id]) return;
      try { var v = JSON.parse(trim_(r.value) || '{}'); out[id] = { off: v.off ? 1 : 0, r: [].concat(v.r || []).filter(function (x) { return FEATURES[id].roles.indexOf(x) >= 0; }), b: [].concat(v.b || []).filter(function (x) { return !!BRANCHES[x]; }) }; } catch (e) {}
    });
  } catch (e) {}
  cput_('cfg_feat', out, 60);
  return out;
}
function featureOn_(ctx, id) {
  if (!FEATURES[id] || ctx.role === 'admin') return true;
  var f = featureCfg_()[id]; if (!f) return true;
  if (f.off) return false;
  if (f.r.indexOf(ctx.role) >= 0) return false;
  if (f.b.length) { var bs = ctx.branches || []; if (bs.length && bs.indexOf('all') < 0 && bs.every(function (b) { return f.b.indexOf(b) >= 0; })) return false; }
  return true;
}
function requireFeature_(ctx, id) { if (!featureOn_(ctx, id)) throw new Error('هذه الخاصية معطّلة مؤقتاً من إدارة النظام (' + FEATURES[id].label + ').'); }
function featuresFor_(ctx) { var o = {}; Object.keys(FEATURES).forEach(function (id) { o[id] = featureOn_(ctx, id); }); return o; }
function cfgSet_(key, value, note) {
  var row = table_('Config').filter(function (r) { return trim_(r.key) === key; })[0];
  if (row) setCells_('Config', row._row, { value: value }); else appendObj_('Config', { key: key, value: value, note: note || '' });
}
function featuresView_() {
  var cfg = featureCfg_();
  return { features: Object.keys(FEATURES).map(function (id) { var f = cfg[id] || { off: 0, r: [], b: [] };
              return { id: id, label: FEATURES[id].label, note: FEATURES[id].note, roles: FEATURES[id].roles, off: !!f.off, r: f.r, b: f.b }; }),
           branches: Object.keys(BRANCHES).map(function (k) { return { key: k, label: BRANCHES[k].label }; }) };
}
function api_featuresGet(token) { adminCtx_(token); return featuresView_(); }
/** st = {off:bool, r:[أدوار معطّلة], b:[فروع معطّلة]} */
function api_featuresSet(token, id, st) {
  var c = adminCtx_(token); id = trim_(id);
  if (!FEATURES[id]) throw new Error('ميزة غير معروفة.');
  st = st || {};
  var v = { off: st.off ? 1 : 0, r: [].concat(st.r || []).filter(function (x) { return FEATURES[id].roles.indexOf(x) >= 0; }), b: [].concat(st.b || []).filter(function (x) { return !!BRANCHES[x]; }) };
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    cfgSet_(FEATURE_PREFIX + id, JSON.stringify(v), 'مفتاح خاصية (يُدار من لوحة الخصائص — لا تعدّله يدوياً)');
    cdel_('cfg_feat');
    audit_(c.username, 'FEATURE_SET', id, v.off ? 'معطّلة للجميع' : (v.r.length || v.b.length ? 'معطّلة: أدوار=' + v.r.join('+') + ' فروع=' + v.b.join('+') : 'مفعّلة للجميع'));
    return featuresView_();
  } finally { lock.releaseLock(); }
}

/* ───────────── مراسلة مدير النظام: الملاحظات والتحسينات وطلبات الترقية (v12.1.79) ─────────────
 * ورقتان تُنشآن تلقائياً: Tickets (الطلب وحالته) وTicketMsgs (سلسلة الردود). المستخدم يرى طلباته فقط، ومدير النظام يرى الكل.
 * الحالات: جديد ← تحت المراجعة ← جاري العمل ← تم (برقم الإصدار) · يحتاج توضيحاً · مرفوض (بسبب). لا يدخل نص الطلب سجل التدقيق (قد يحوي أسماء). */
var TICKET_TYPES = { note: 'ملاحظة', improve: 'اقتراح تحسين', upgrade: 'طلب ترقية خدمة', bug: 'بلاغ خلل' };
var TICKET_STATUS = { NEW: 'جديد', REVIEW: 'تحت المراجعة', WORKING: 'جاري العمل على ملاحظتكم', NEEDINFO: 'يحتاج توضيحاً منكم', DONE: 'تم', REJECTED: 'مرفوض' };
var TICKET_OPEN_MAX = 5, TICKET_TEXT_MAX = 1000, TICKET_MSG_MAX = 60;
function tkSheets_() {
  var ss = SpreadsheetApp.getActive();
  ['Tickets', 'TicketMsgs'].forEach(function (n) {
    if (ss.getSheetByName(n)) return;
    var sh = ss.insertSheet(n), heads = HDR_ORDER[n].map(function (k) { return HDR[n][k][0]; });
    sh.getRange(1, 1, 1, heads.length).setValues([heads]).setFontWeight('bold'); sh.setFrozenRows(1);
  });
}
function tkExists_() { var ss = SpreadsheetApp.getActive(); return !!(ss.getSheetByName('Tickets') && ss.getSheetByName('TicketMsgs')); }
function tkIso_(v) { return v instanceof Date ? Utilities.formatDate(v, 'Asia/Riyadh', "yyyy-MM-dd'T'HH:mm:ss") : trim_(v); }
function tkNum_(v) { var n = Number(v); return isFinite(n) ? n : 0; }
function tkClosed_(st) { return st === 'DONE' || st === 'REJECTED'; }
function tkText_(t, what) { t = trim_(t); if (t.length < 5) throw new Error(what + ' قصير جداً.'); if (t.length > TICKET_TEXT_MAX) throw new Error(what + ' أطول من ' + TICKET_TEXT_MAX + ' حرف.'); return t; }
function tkRow_(id) { return table_('Tickets').filter(function (r) { return trim_(r.id) === trim_(id); })[0]; }
function tkAccess_(ctx, r) {
  if (!r) throw new Error('الطلب غير موجود.');
  if (ctx.role !== 'admin' && trim_(r.by) !== ctx.username) throw new Error('غير مصرّح.');
}
function tkOut_(ctx, r) {
  var bi = BRANCHES[branchOf_(r.branch)] || { label: trim_(r.branch) }, st = trim_(r.status) || 'NEW', lastBy = trim_(r.lastBy), lastAt = tkNum_(r.lastAt);
  var unread = ctx.role === 'admin' ? (lastBy === 'user' && lastAt > tkNum_(r.adminReadAt)) : (lastBy === 'admin' && lastAt > tkNum_(r.userReadAt));
  return { id: trim_(r.id), ts: tkIso_(r.ts), type: trim_(r.type), typeLabel: TICKET_TYPES[trim_(r.type)] || trim_(r.type), status: st, statusLabel: TICKET_STATUS[st] || st, version: trim_(r.version),
           byName: trim_(r.byName), role: trim_(r.role), branchLabel: bi.label, preview: trim_(r.preview), lastBy: lastBy, lastAt: lastAt, unread: unread, msgCount: tkNum_(r.msgCount) };
}
function tkList_(ctx) {
  if (!tkExists_()) return { open: 0, list: [] };
  var rows = table_('Tickets').filter(function (r) { return ctx.role === 'admin' || trim_(r.by) === ctx.username; }).map(function (r) { return tkOut_(ctx, r); });
  rows.sort(function (a, b) { return b.lastAt - a.lastAt; });
  var open = rows.filter(function (x) { return x.unread; }).length;
  return { open: open, list: rows.slice(0, 150) };
}
/** عدّاد غير المقروء للصفحة بعد الدخول (0 إن عُطّلت الخاصية). */
function ticketOpen_(ctx) { try { return featureOn_(ctx, 'messages') || ctx.role === 'admin' ? tkList_(ctx).open : 0; } catch (e) { return 0; } }
function tkMsgs_(id) {
  return table_('TicketMsgs').filter(function (m) { return trim_(m.tid) === trim_(id); }).map(function (m) { return { ts: tkIso_(m.ts), who: trim_(m.who), byName: trim_(m.byName), text: trim_(m.text) }; });
}
function tkDetail_(ctx, id) { var r = tkRow_(id); tkAccess_(ctx, r); return { ticket: tkOut_(ctx, r), messages: tkMsgs_(id) }; }
/** ختم زمني متزايد دائماً (يتفادى تساوي المللي ثانية بين قراءة وحدث لاحق فيضيع الإشعار). */
function tkStamp_(r) { return Math.max(Date.now(), tkNum_(r.lastAt), tkNum_(r.userReadAt), tkNum_(r.adminReadAt)) + 1; }
function tkMarkRead_(ctx, r) { var t = Math.max(Date.now(), tkNum_(r.lastAt)); setCells_('Tickets', r._row, ctx.role === 'admin' ? { adminReadAt: t } : { userReadAt: t }); }
function api_ticketList(token) { var ctx = ctx_(token); if (ctx.role !== 'admin') requireFeature_(ctx, 'messages'); return tkList_(ctx); }
function api_ticketCreate(token, type, text) {
  var ctx = ctx_(token);
  if (ctx.role === 'admin') throw new Error('مدير النظام يستقبل الطلبات ولا يرسلها.');
  requireFeature_(ctx, 'messages');
  type = trim_(type); if (!TICKET_TYPES[type]) throw new Error('اختر نوع الطلب.');
  text = tkText_(text, 'نص الطلب');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    tkSheets_();
    var mine = table_('Tickets').filter(function (r) { return trim_(r.by) === ctx.username && !tkClosed_(trim_(r.status) || 'NEW'); });
    if (mine.length >= TICKET_OPEN_MAX) throw new Error('لديك ' + mine.length + ' طلبات مفتوحة؛ انتظر الرد عليها أو أغلق بعضها قبل إرسال طلب جديد.');
    var id = 'TK-' + Utilities.getUuid().slice(0, 8), now = Date.now(), br = ctx.branches && ctx.branches.length === 1 ? ctx.branches[0] : '';
    appendObj_('Tickets', { id: id, ts: new Date(), type: type, status: 'NEW', version: '', by: ctx.username, byName: ctx.name, role: ctx.role, branch: br, preview: text.replace(/\s+/g, ' ').slice(0, 90), lastBy: 'user', lastAt: now, userReadAt: now, adminReadAt: 0, msgCount: 1 });
    appendObj_('TicketMsgs', { tid: id, ts: new Date(), who: 'user', by: ctx.username, byName: ctx.name, text: text });
    audit_(ctx.username, 'TICKET_NEW', id, type);
    return { id: id, list: tkList_(ctx) };
  } finally { lock.releaseLock(); }
}
function api_ticketGet(token, id) {
  var ctx = ctx_(token); if (ctx.role !== 'admin') requireFeature_(ctx, 'messages');
  var r = tkRow_(id); tkAccess_(ctx, r); tkMarkRead_(ctx, r);
  return { detail: tkDetail_(ctx, id), open: tkList_(ctx).open };
}
function api_ticketReply(token, id, text) {
  var ctx = ctx_(token); if (ctx.role !== 'admin') requireFeature_(ctx, 'messages');
  text = tkText_(text, 'الرد');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var r = tkRow_(id); tkAccess_(ctx, r);
    var n = tkNum_(r.msgCount); if (n >= TICKET_MSG_MAX) throw new Error('بلغت المحادثة الحدّ الأقصى للرسائل (' + TICKET_MSG_MAX + ').');
    var isAdmin = ctx.role === 'admin', st = trim_(r.status) || 'NEW', now = tkStamp_(r), upd = { lastBy: isAdmin ? 'admin' : 'user', lastAt: now, msgCount: n + 1 };
    if (isAdmin) { upd.adminReadAt = now; if (st === 'NEW') upd.status = 'REVIEW'; }
    else { upd.userReadAt = now; if (tkClosed_(st) || st === 'NEEDINFO') { upd.status = tkClosed_(st) ? 'NEW' : 'REVIEW'; if (tkClosed_(st)) upd.version = ''; } }
    appendObj_('TicketMsgs', { tid: trim_(id), ts: new Date(), who: isAdmin ? 'admin' : 'user', by: ctx.username, byName: ctx.name, text: text });
    setCells_('Tickets', r._row, upd);
    audit_(ctx.username, 'TICKET_REPLY', trim_(id), isAdmin ? 'admin' : 'user');
    return { detail: tkDetail_(ctx, id), open: tkList_(ctx).open };
  } finally { lock.releaseLock(); }
}
/** مدير النظام: تغيير حالة الطلب. «تم» تُسجَّل برقم الإصدار (الافتراضي إصدار الخادم الحالي). «مرفوض» و«يحتاج توضيحاً» تتطلبان ملاحظة تصل لصاحب الطلب. */
function api_ticketStatus(token, id, status, version, note) {
  var ctx = adminCtx_(token); status = trim_(status);
  if (!TICKET_STATUS[status] || status === 'NEW') throw new Error('حالة غير صالحة.');
  note = trim_(note);
  if ((status === 'REJECTED' || status === 'NEEDINFO') && note.length < 5) throw new Error('اكتب ملاحظة تصل لصاحب الطلب (' + (status === 'REJECTED' ? 'سبب الرفض' : 'ما المطلوب توضيحه') + ').');
  if (note.length > TICKET_TEXT_MAX) throw new Error('الملاحظة أطول من ' + TICKET_TEXT_MAX + ' حرف.');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var r = tkRow_(id); tkAccess_(ctx, r);
    var n = tkNum_(r.msgCount), now = tkStamp_(r), ver = status === 'DONE' ? (trim_(version).slice(0, 30) || VERSION) : '';
    var line = 'الحالة: ' + TICKET_STATUS[status] + (status === 'DONE' ? ' (الإصدار ' + ver + ')' : '') + (note ? ' — ' + note : '');
    appendObj_('TicketMsgs', { tid: trim_(id), ts: new Date(), who: 'system', by: ctx.username, byName: ctx.name, text: line });
    setCells_('Tickets', r._row, { status: status, version: ver, lastBy: 'admin', lastAt: now, adminReadAt: now, msgCount: n + 1 });
    audit_(ctx.username, 'TICKET_STATUS', trim_(id), status + (ver ? ' ' + ver : ''));
    return { detail: tkDetail_(ctx, id), open: tkList_(ctx).open };
  } finally { lock.releaseLock(); }
}

// الدوال المسموح استدعاؤها عن بعد (قائمة بيضاء). الوسيط الأول للمحمية دائماً token.
var API_MAP = { api_users: api_users, api_login: api_login, api_logout: api_logout, api_me: api_me, api_students: api_students,
                api_library: api_library, api_getReport: api_getReport, api_saveReport: api_saveReport, api_transition: api_transition,
                api_stats: api_stats, api_audit: api_audit, api_auditView: api_auditView, api_boot: api_boot, api_requestEdit: api_requestEdit, api_editRequests: api_editRequests, api_ackEditRequests: api_ackEditRequests, api_getReports: api_getReports, api_bulkApply: api_bulkApply, api_bulkTransition: api_bulkTransition, api_remind: api_remind, api_markPrinted: api_markPrinted, api_feed: api_feed, api_pinList: api_pinList, api_adminLogin: api_adminLogin, api_health: api_health, api_overview: api_overview, api_switchList: api_switchList, api_switchUser: api_switchUser, api_setPin: api_setPin, api_resetAllPins: api_resetAllPins, api_resetPins: api_resetPins, api_purgeReports: api_purgeReports, api_featuresGet: api_featuresGet, api_featuresSet: api_featuresSet, api_ticketList: api_ticketList, api_ticketCreate: api_ticketCreate, api_ticketGet: api_ticketGet, api_ticketReply: api_ticketReply, api_ticketStatus: api_ticketStatus };

/**
 * يستقبل POST بنص JSON: {"fn":"api_login","args":["اسم","رمز"]} (Content-Type: text/plain لتجنّب طلب preflight)
 * ويعيد {ok:true,value} أو {ok:false,error}. لا يُسرَّب أي أثر خطأ.
 */
function doPost(e) {
  var out;
  try {
    var raw = (e && e.postData && e.postData.contents) || '';
    if (raw.length > 200000) throw new Error('الطلب كبير.');
    var req = JSON.parse(raw || '{}');
    if (!req.fn || !Object.prototype.hasOwnProperty.call(API_MAP, req.fn)) throw new Error('طلب غير مسموح.');
    out = { ok: true, value: API_MAP[req.fn].apply(null, Array.isArray(req.args) ? req.args : []) };
  } catch (err) {
    out = { ok: false, error: String((err && err.message) || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

/* ───────────── تطبيق الويب ───────────── */

/* v12.1.80: رابط Apps Script لا يعرض المنصة بعد الآن؛ المدخل الوحيد هو رابط GitHub Pages (PLATFORM_URL). doPost (الواجهة البرمجية) يعمل كما هو. */
var PLATFORM_URL = 'https://fcoodee.github.io/dar-alforsan-behavior-reports/';
function doGet() {
  var u = PLATFORM_URL;
  var html = '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><base target="_top"><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#eef2f5;font-family:Tahoma,Arial,sans-serif;color:#16222d;text-align:center}'
    + '.c{max-width:420px;margin:16px;padding:26px 22px;background:#fff;border:1px solid #d3dce3;border-radius:14px}h1{font-size:18px;margin:0 0 8px;color:#14577a}p{margin:0 0 16px;line-height:1.8;font-size:15px}'
    + 'a{display:inline-block;padding:12px 22px;background:#1b6a96;color:#fff;border-radius:10px;text-decoration:none;font-weight:700;font-size:16px}</style></head><body><div class="c"><h1>منصة تقارير الأداء السلوكي</h1>'
    + '<p>تعمل المنصة الآن من الرابط الرسمي الجديد. اضغط الزر أدناه لفتحها، وننصح بحفظه في المفضلة.</p><a href="' + u + '" target="_top" rel="noopener">فتح المنصة</a></div>'
    + '<script>try{window.top.location.replace(' + JSON.stringify(u) + ');}catch(e){}</script></body></html>';
  return HtmlService.createHtmlOutput(html).setTitle('منصة تقارير الأداء السلوكي — دار الفرسان')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setFaviconUrl(PLATFORM_URL + 'assets/favicon.png')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}
