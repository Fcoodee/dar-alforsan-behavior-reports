#!/usr/bin/env node
/**
 * يبني معاينة حقيقية للمنصة للنشر كـ Artifact (بلا خادم): الواجهة نفسها + Code.gs الحقيقي فوق شيتات وهمية في المتصفح.
 * الاستعمال: node tools/build-preview.js <مجلد الإخراج>
 * ملاحظة: بيانات افتراضية فقط؛ لا تُدخل بيانات حقيقية هنا.
 */
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const out = path.resolve(process.argv[2] || path.join(root, 'preview-dist'));
fs.mkdirSync(path.join(out, 'assets'), { recursive: true });
const src = fs.readFileSync(path.join(root, '_src', 'index.src.html'), 'utf8');
const head = src.match(/<head>([\s\S]*?)<\/head>/)[1], body = src.match(/<body>([\s\S]*?)<\/body>/)[1];
const title = '<title>منصة تقارير الأداء السلوكي</title>';
const font = (head.match(/<link href="https:\/\/fonts\.googleapis\.com[^>]*>/) || [''])[0];
const style = head.match(/<style>[\s\S]*?<\/style>/)[0];
const tags = '<script src="data.js"></script>\n<script src="access.js"></script>';
if (!body.includes(tags)) throw new Error('لم أجد وسمي data.js وaccess.js');
const page = title + '\n<meta name="claude:search" content="معاينة حقيقية لمنصة تقارير الأداء السلوكي في مدارس دار الفرسان: شاشة الدخول بالأقسام والأدوار، وإعداد التقارير ومراجعتها واعتمادها، وتصدير الشكل النهائي للتقرير، ببيانات افتراضية. نسخة عمل للمراجعة قبل الإطلاق.">\n' + font + '\n' + style +
  '\n<script>document.documentElement.lang="ar";document.documentElement.dir="rtl";</script>\n' +
  body.replace(tags, '<script src="data.js"></script>\n<script src="prelude.js"></script>\n<script src="code.js"></script>\n<script src="boot.js"></script>');
fs.writeFileSync(path.join(out, 'index.html'), page);
fs.copyFileSync(path.join(root, 'data.js'), path.join(out, 'data.js'));
fs.copyFileSync(path.join(root, 'tools', 'preview', 'prelude.js'), path.join(out, 'prelude.js'));
// Code.gs داخل دالة معزولة حتى لا تتعارض متغيراته العامة (VERSION, MAX…) مع سكربت الواجهة؛ تُكشَف فقط دوال الواجهة البرمجية
fs.writeFileSync(path.join(out, 'code.js'), '(function(){\n' + fs.readFileSync(path.join(root, 'apps-script', 'Code.gs'), 'utf8') + '\n;Object.keys(API_MAP).forEach(function(k){window[k]=API_MAP[k];});window.setup=setup;window.addMissingStaff=addMissingStaff;window.selfTest=selfTest;window.checkSetup=checkSetup;\n})();');
const en = fs.readFileSync(path.join(root, 'tools', 'preview', 'library_en.json'), 'utf8');
const arf = fs.readFileSync(path.join(root, 'tools', 'preview', 'library_ar_f.json'), 'utf8'), enf = fs.readFileSync(path.join(root, 'tools', 'preview', 'library_en_f.json'), 'utf8');
fs.writeFileSync(path.join(out, 'boot.js'), 'window.__LIB_EN=' + en + ';window.__LIB_AR_F=' + arf + ';window.__LIB_EN_F=' + enf + ';\n' + fs.readFileSync(path.join(root, 'tools', 'preview', 'boot.js'), 'utf8'));
fs.readdirSync(path.join(root, 'assets')).filter(f => f.endsWith('.png')).forEach(f => fs.copyFileSync(path.join(root, 'assets', f), path.join(out, 'assets', f)));
console.log('بُنيت المعاينة في', out, '·', (page.length / 1024).toFixed(0) + 'KB');
