/** ترحيل v12 (يُشغَّل مرة واحدة من محرر Apps Script بعد لصق Code.gs الجديد).
 *  يضيف الرؤوس الناقصة فقط (الفرع / lang / gender) ولا يمسّ أي صف بيانات، ثم يشغّل setup وaddMissingStaff.
 *  بيانات الطالبات والعبارات المؤنثة تُلصق من ملفي Excel خارج المستودع. */
function migrateV12() {
  var ss = SpreadsheetApp.getActive(), log = [];
  function ensureHeader(sheetName, header, aliases) {
    var sh = ss.getSheetByName(sheetName); if (!sh) { log.push('لا توجد ورقة ' + sheetName); return; }
    var last = Math.max(sh.getLastColumn(), 1), heads = sh.getRange(1, 1, 1, last).getValues()[0].map(function (h) { return String(h).trim(); });
    if (heads.some(function (h) { return h === header || (aliases || []).indexOf(h) >= 0; })) { log.push(sheetName + ': «' + header + '» موجود'); return; }
    var blank = heads.indexOf('');
    var col = blank >= 0 ? blank + 1 : last + 1;
    sh.getRange(1, col).setValue(header).setFontWeight('bold');
    log.push(sheetName + ': أُضيف «' + header + '» في العمود ' + col);
  }
  ensureHeader('Students', 'الفرع', ['branch']);
  ensureHeader('Students', 'الجنس', ['gender']);
  ensureHeader('Staff', 'الفرع', ['branch']);
  ensureHeader('Library', 'lang', ['اللغة']);
  ensureHeader('Library', 'gender', ['الجنس']);
  setup();
  addMissingStaff();
  refreshCache();
  Logger.log(log.join('\n'));
}


/** الصالحية بنات بلا وكيلة: يحذف حسابي «وكيلة…» ويعيد تسمية حساب المديرة إلى «مديرة المدرسة - الصالحية بنات» (الرمز كما هو). شغّلها مرة واحدة بعد لصق الكود. */
function migrateNoDeputy() {
  var del = table_('Staff').filter(function (r) { return /^وكيلة /.test(trim_(r.username)) && /الصالحية بنات/.test(trim_(r.username)); }).map(function (r) { return r._row; });
  if (del.length) deleteRows_('Staff', del);
  var pr = table_('Staff').filter(function (r) { return trim_(r.username) === 'مديرة فرع الصالحية'; })[0];
  if (pr) setCells_('Staff', pr._row, { username: 'مديرة المدرسة - الصالحية بنات' });
  addMissingStaff();
  refreshCache();
  Logger.log('حُذف ' + del.length + ' حساب وكيلة، ' + (pr ? 'وأُعيدت تسمية حساب المديرة.' : 'ولم أجد حساب «مديرة فرع الصالحية» (ربما سُمّي سابقاً).'));
}
