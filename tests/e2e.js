// اختبار المتصفح الشامل: node tests/e2e.js   (يتطلب playwright وChromium؛ CHROMIUM_PATH اختياري)
const {chromium}=require('playwright');const path=require('path');const http=require('http');const fs=require('fs');
const root=path.resolve(__dirname,'..');
const out=[];const ok=(c,m)=>out.push((c?'نجح: ':'فشل: ')+m);
function serve(){return new Promise(r=>{const s=http.createServer((q,res)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/,'/index.html'));fs.readFile(f,(e,d)=>{if(e){res.writeHead(404);return res.end();}res.writeHead(200,{'content-type':f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.txt')?'text/plain; charset=utf-8':f.endsWith('.js')?'text/javascript; charset=utf-8':'image/png'});res.end(d);});}).listen(0,()=>r(s));});}
async function login(p,u,pw){await p.fill('#lu',u);await p.fill('#lp',pw);await p.click('#lf button');await p.waitForTimeout(500);}
async function relog(p,url,u,pw){await p.evaluate(()=>sessionStorage.clear());await p.goto(url);await p.waitForSelector('#lf');await login(p,u,pw);await p.waitForSelector('.hero');await p.waitForTimeout(300);}
async function suite(b,url,tag){
 const ctx=await b.newContext({viewport:{width:1440,height:1100}});await ctx.addInitScript(()=>{new MutationObserver(()=>{if(window.__keepFold)return;document.querySelectorAll('details.fd:not([open])').forEach(d=>d.setAttribute('open',''));}).observe(document,{childList:true,subtree:true});});const p=await ctx.newPage();const errs=[];
 p.on('pageerror',e=>errs.push(e.message));
 await p.goto(url);await p.waitForSelector('#lf');
 ok(await p.$('.sheet')===null&&await p.$('.hero')===null,tag+' المحتوى مخفي قبل الدخول');
 await login(p,'dar0','خطأ');ok((await p.textContent('#lerr')).includes('غير صحيحة'),tag+' كلمة مرور خاطئة ترفض');
 // دخول الموجه
 await login(p,'dar0','048');await p.waitForSelector('.hero');
 ok((await p.textContent('.hero')).includes('موجه المرحلة الابتدائية'),tag+' دخول dar0 كموجه ابتدائي');
 ok((await p.$$eval('[data-cls]',e=>e.length))===8,tag+' الموجه يرى 8 شعب ابتدائية فقط');
 ok(await p.$('.ub')===null,tag+' الموجه لا يرى شريط الفريق');
 {const c0=await p.evaluate(()=>S.cur);await p.click('#navNext');await p.waitForTimeout(300);const c1=await p.evaluate(()=>S.cur);
  ok(c0!==c1&&await p.$('#clsSel')!==null&&(await p.textContent('.navb')).includes('2 من'),tag+' تنقّل «التالي» بين طلاب الفصل وقائمة الفصول المنسدلة');
  await p.click('#navPrev');await p.waitForTimeout(300);ok(await p.evaluate(()=>S.cur)===c0,tag+' تنقّل «السابق» يعود للطالب الأول');
  const total=await p.evaluate(()=>S.students.filter(s=>s.class===S.cls).length);ok((await p.$$eval('[data-stu]',e=>e.length))===total,tag+' قائمة الفصل تعرض كل طلابه');}
 // يحرر ويرسل AHL-P-0001
 await p.evaluate(async()=>{await pick('AHL-P-0001');await toggle('strength',S.lib.find(l=>l.category==='strength').text);await toggle('improve',S.lib.find(l=>l.category==='improve').text);await toggle('recommend',S.lib.find(l=>l.category==='recommend').text);});
 await p.click('[data-go=SUBMITTED]');await p.waitForTimeout(300);
 ok((await p.textContent('.badge.b-SUBMITTED'))==='بانتظار الوكيل',tag+' الموجه يرسل للوكيل');
 ok((await p.textContent('.hero .pl.ok b'))==='1',tag+' شارة الموجه بجانب اسمه: أُرسل 1');
 // وكيل الابتدائي (dep0/admin48)
 await relog(p,url,'dep0','admin48');
 ok((await p.textContent('.hero')).includes('الابتدائي')&&!(await p.textContent('.hero .badge')).includes('المتوسط'),tag+' dep0/admin48 وكيل الابتدائي');
 ok((await p.textContent('.hero .pl.act b'))==='1',tag+' شارة الوكيل: بانتظارك 1');
 await p.click('[data-flt=todo]');await p.waitForTimeout(200);
 ok((await p.$$eval('[data-stu]',e=>e.length))===1,tag+' فلتر «بانتظار إجرائي» يعرض تقريراً واحداً');
 await p.click('[data-stu="AHL-P-0001"]');await p.waitForTimeout(200);
 ok(await p.$('[data-go=APPROVED]')!==null&&await p.$('[data-go=REVIEWED]')===null,tag+' الوكيل يعتمد مباشرة بعد الموجه (لا مرحلة مدير)');
 ok(await p.$eval('#drv',e=>e.getAttribute('aria-disabled')==='true'&&getComputedStyle(e).cursor==='not-allowed'),tag+' أيقونة رفع Drive ظاهرة وغير مفعّلة للوكيل');
 await p.click('#drv',{force:true});await p.waitForTimeout(150);
 ok((await p.textContent('#drvm')).includes('قيد المعالجة'),tag+' الضغط على رفع Drive يعرض رسالة «قيد المعالجة»');
 await p.click('[data-go=APPROVED]');await p.waitForTimeout(300);
 // موجه المتوسط والثانوي (dar1)
 await relog(p,url,'dar1','كلمة مرور');
 ok((await p.$$eval('[data-cls]',e=>e.length))===15,tag+' dar1 موجه المتوسط والثانوي يرى 15 شعبة');
 ok(await p.$('.ub')===null,tag+' موجه المتوسط لا يرى شريط الفريق');
 // وكيل المتوسط والثانوي
 await relog(p,url,'dep1','admin148');
 const cl=await p.$$eval('[data-cls]',e=>e.map(x=>x.dataset.cls));
 ok(cl.length===15&&cl.every(c=>/المتوسط|الثانوي/.test(c)),tag+' dep1/admin148 وكيل المتوسط والثانوي: يرى 15 شعبة');
 ok((await p.textContent('.hero .pl.act b'))==='0',tag+' وكيل المتوسط: بانتظارك 0');
 const stagesRows=await p.$$eval('.dt tbody tr',e=>e.length);ok(stagesRows===3,tag+' جدول المتابعة: المتوسط والثانوي + إجمالي');
 // المدير
 await relog(p,url,'mgr','min');
 ok((await p.$$eval('[data-cls]',e=>e.length))===23,tag+' المدير يرى 23 شعبة');
 ok(await p.$('.ub')!==null,tag+' المدير يرى شريط الفريق');
 await p.click('#audit');await p.waitForTimeout(400);ok(await p.$eval('#auditDlg',d=>d.open),tag+' نافذة سجل التدقيق مفتوحة');
 await p.mouse.click(3,3);await p.waitForTimeout(250);ok(!(await p.$eval('#auditDlg',d=>d.open)),tag+' النقر خارج النافذة يغلقها');
 await p.click('#audit');await p.waitForTimeout(300);await p.click('#auditBody',{position:{x:5,y:5}});await p.waitForTimeout(200);ok(await p.$eval('#auditDlg',d=>d.open),tag+' النقر داخل النافذة لا يغلقها');
 await p.click('#auditDlg button');await p.waitForTimeout(200);
 await p.click('[data-stu="AHL-P-0001"]');await p.waitForTimeout(300);
 ok(await p.$('[data-go=DRAFT]')===null&&await p.$('[data-go=PUBLISHED]')===null&&await p.$('[data-go=APPROVED]')===null&&await p.$('[data-go=SUBMITTED]')!==null,tag+' المدير مراقب: لا مسودة ولا تصدير ولا اعتماد، والإعادة للوكيل فقط');
 await p.click('[data-go=SUBMITTED]');await p.waitForTimeout(300);
 ok((await p.textContent('#msg')).includes('سبب'),tag+' الإعادة للوكيل بلا سبب مرفوضة');
 await p.fill('#reason','يرجى مراجعة العبارات');await p.click('[data-go=SUBMITTED]');await p.waitForTimeout(300);
 ok((await p.textContent('.badge.b-SUBMITTED'))==='بانتظار الوكيل',tag+' المدير يعيد التقرير المعتمد للوكيل بسبب مكتوب');
 ok(await p.$('.mon')!==null&&!(await p.$eval('#monRem',e=>e.disabled)),tag+' لوحة المتابعة وزر «تذكير الوكيل» ظاهران للمدير');
 await p.click('#monRem');await p.waitForTimeout(400);ok((await p.textContent('#monMsg')).includes('أُرسل التذكير'),tag+' تذكير الوكيل يُرسل');
 await p.click('#monRem');await p.waitForTimeout(400);ok((await p.textContent('#monMsg')).includes('سبق التذكير'),tag+' التذكير مقيّد مرة كل 4 ساعات');
 await p.click('#monRef');await p.waitForTimeout(400);{const ft=await p.textContent('#monFeed');ok(ft.includes('أعاد للوكيل')&&ft.includes('أرسل تذكيراً'),tag+' تغذية المتابعة (cc) تعرض أعداداً بلا أسماء طلاب');ok(!/AHL-P-|\u0637\u0627\u0644\u0628 \d/.test(ft),tag+' التغذية بلا معرّفات');}
 await relog(p,url,'dep0','admin48');await p.click('[data-stu="AHL-P-0001"]');await p.waitForTimeout(200);await p.click('[data-go=APPROVED]');await p.waitForTimeout(300);
 await p.click('[data-go=PUBLISHED]');await p.waitForTimeout(300);
 ok((await p.textContent('.badge.b-PUBLISHED'))==='صدر · بانتظار الطباعة',tag+' الوكيل يصدّر بعد اعتماده (صدر)');
 
 // مهندس النظام
 await relog(p,url,'syseng','eng');
 ok((await p.$$eval('[data-cls]',e=>e.length))===23,tag+' syseng يرى 23 شعبة');
 ok(await p.$('#reset')!==null&&await p.$('#audit')!==null,tag+' syseng يرى التصفير وسجل التدقيق');
 ok((await p.textContent('#app')).includes('ملاحظات الصيانة'),tag+' syseng يرى ملاحظات الصيانة');
 await relog(p,url,'mgr','min');
 ok(await p.$('#reset')===null&&!(await p.textContent('#app')).includes('ملاحظات الصيانة'),tag+' المدير لا يرى التصفير ولا ملاحظات الصيانة');
 await relog(p,url,'dep0','admin48');
 ok(await p.$('#audit')===null&&await p.$('#reset')===null,tag+' الوكيل لا يرى أدوات المهندس');
 // معرّف مشترك قديم لم يعد مقبولاً
 await p.evaluate(()=>{sessionStorage.clear();localStorage.removeItem('dfa_try_v1');});await p.goto(url);await p.waitForSelector('#lf');
 await login(p,'admin','min');ok((await p.textContent('#lerr')).includes('غير صحيحة'),tag+' المعرّف المشترك admin لم يعد يعمل');
 // قفل المحاولات
 await p.evaluate(()=>{sessionStorage.clear();localStorage.removeItem('dfa_try_v1');});await p.goto(url);await p.waitForSelector('#lf');
 for(let i=0;i<5;i++){await login(p,'dar0','x'+i);}
 await login(p,'dar0','048');ok((await p.textContent('#lerr')).includes('محاولات كثيرة'),tag+' قفل بعد 5 محاولات خاطئة حتى مع كلمة صحيحة');
 ok(errs.filter(e=>!/ERR_TUNNEL|fonts/.test(e)).length===0,tag+' لا أخطاء JavaScript '+JSON.stringify(errs));
 await ctx.close();
}

// الدخول الحالي: قائمة منسدلة لنوع المستخدم (كلمات المرور مجمّدة)
async function pick_(p,role,stage){await p.selectOption('#lr',role);if(stage)await p.selectOption('#ls',stage);await p.click('#lf button');await p.waitForSelector('.hero');await p.waitForTimeout(400);}
async function dd(b,url,tag){
 const ctx=await b.newContext({viewport:{width:1440,height:1100}});await ctx.addInitScript(()=>{new MutationObserver(()=>{if(window.__keepFold)return;document.querySelectorAll('details.fd:not([open])').forEach(d=>d.setAttribute('open',''));}).observe(document,{childList:true,subtree:true});});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(url);await p.waitForSelector('#lf');
 ok(await p.$('#lu')===null&&await p.$('#lp')===null,tag+' لا حقول اسم مستخدم/كلمة مرور في وضع القائمة');
 const nt=await p.textContent('#ticker');
 ok(nt.includes('آخر التحديثات')&&nt.includes('12-11-2026')&&nt.includes('إطلاق النسخة v11.0')&&nt.includes('09-11-2026')&&nt.includes('اكتملت تهيئة قواعد بيانات الأقسام'),tag+' شريط التحديثات: التاريخ والتحديث تباعاً من 12-11 إلى 09-11');
 const tk=async()=>p.evaluate(()=>{const e=document.getElementById('ticker'),t=document.getElementById('tkt');return{top:Math.round(e.getBoundingClientRect().top),x:t.getBoundingClientRect().left,anim:getComputedStyle(t).animationName,state:getComputedStyle(t).animationPlayState,dur:getComputedStyle(t).animationDuration,h:Math.round(e.getBoundingClientRect().height)};});
 let k1=await tk();await p.waitForTimeout(500);let k2=await tk();
 ok(k1.top<=1&&k1.h<=60&&k1.anim==='tkmove'&&k1.state==='running'&&k1.x!==k2.x,tag+' شريط التحديثات أعلى الصفحة ومتحرك بلا توقف ('+Math.round(k1.x)+'→'+Math.round(k2.x)+'، المدة '+k1.dur+')');
 await p.click('#tkb');await p.waitForTimeout(150);k1=await tk();await p.waitForTimeout(300);k2=await tk();
 ok(k1.state==='paused'&&k1.x===k2.x&&(await p.getAttribute('#tkb','aria-pressed'))==='true',tag+' زر الإيقاف المؤقت يوقف الشريط (إتاحة الوصول)');
 await p.click('#tkb');k1=await tk();ok(k1.state==='running',tag+' زر التشغيل يعيد حركة الشريط');
 const bar=async()=>p.$eval('#clk',e=>{const r=e.getBoundingClientRect();return{pos:getComputedStyle(e).position,vis:r.bottom<=innerHeight+1&&r.top>0,txt:e.textContent};});
 let cb=await bar();ok(cb.pos==='fixed'&&cb.vis&&/جمادى|ربيع|محرم|صفر|رجب|شعبان|رمضان|شوال|ذو/.test(cb.txt)&&/\d{4}/.test(cb.txt)&&/[:٠-٩\d]+:\d\d/.test(cb.txt),tag+' شريط التاريخ والوقت ثابت في صفحة الدخول: '+cb.txt.slice(0,60));
 const opts=await p.$$eval('#lr option',e=>e.map(x=>x.textContent));
 ok(JSON.stringify(opts)===JSON.stringify(['الموجه الطلابي','وكيل شؤون الطلاب','مدير المدرسة','مدير النظام 🔒']),tag+' خيارات القائمة: '+opts.join('، '));
 await p.selectOption('#lr','principal');ok(!(await p.isVisible('#ls')),tag+' المرحلة تختفي للمدير');
 await p.selectOption('#lr','counselor');ok(await p.isVisible('#ls'),tag+' المرحلة تظهر للموجه');
 ok((await p.textContent('#lf button'))==='تسجيل الدخول',tag+' زر «تسجيل الدخول»');
 ok(!(await p.isVisible('#au')),tag+' حقول التصريح مخفية لغير مدير النظام');
 await p.selectOption('#lr','admin');
 ok(await p.isVisible('#au')&&await p.isVisible('#ap')&&!(await p.isVisible('#ls')),tag+' اختيار مدير النظام يطلب المعرّف وكلمة المرور ويخفي المرحلة');
 await p.fill('#au','syseng');await p.fill('#ap','خطأ');await p.click('#lf button');await p.waitForTimeout(500);
 ok((await p.textContent('#lerr')).includes('غير صحيحة')&&await p.isVisible('#lf'),tag+' كلمة مرور خاطئة لمدير النظام ترفض');
 await p.fill('#au','dar0');await p.fill('#ap','048');await p.click('#lf button');await p.waitForTimeout(500);
 ok((await p.textContent('#lerr')).includes('غير صحيحة'),tag+' حساب موجه لا يدخل من بوابة مدير النظام');
 await p.selectOption('#lr','counselor');
 // منع التحديد والنسخ لغير مدير النظام
 await p.selectOption('#lr','counselor');
 // الموجه (متوسط)
 await pick_(p,'counselor','middle');
 ok((await p.$$eval('[data-cls]',e=>e.length))===9,tag+' الموجه (متوسط) يرى 9 شعب فقط');
 cb=await bar();ok(cb.pos==='fixed'&&cb.vis&&await p.$$eval('#clk',e=>e.length)===1,tag+' شريط التاريخ والوقت ثابت أيضاً في الصفحة الرئيسية ولا يتكرر');
 const guard=async(want)=>p.evaluate(()=>{const el=document.querySelector('.sheet');const mk=t=>{const e=new Event(t,{bubbles:true,cancelable:true});el.dispatchEvent(e);return e.defaultPrevented;};const k=new KeyboardEvent('keydown',{key:'c',ctrlKey:true,bubbles:true,cancelable:true});el.dispatchEvent(k);return{us:getComputedStyle(el).userSelect,copy:mk('copy'),ctx:mk('contextmenu'),sel:mk('selectstart'),key:k.defaultPrevented};});
 let g=await guard();ok(g.us==='none'&&g.copy&&g.ctx&&g.sel&&g.key,tag+' غير المدير: التحديد والنسخ وقائمة الزر الأيمن واختصار Ctrl+C كلها ممنوعة '+JSON.stringify(g));
 ok(await p.$('.ub')===null&&await p.$('#reset')===null&&await p.$('#audit')===null,tag+' الموجه لا يرى أدوات المدير/المهندس');
 // إجراءات جماعية (وضع التجربة)
 await p.click('#bulk');await p.waitForSelector('#bulkDlg[open]');await p.click('#bsall');
 await p.click('input[data-bt=strength] >> nth=0');await p.click('input[data-bt=improve] >> nth=0');await p.click('input[data-bt=recommend] >> nth=0');
 await p.click('#bapply');ok(await p.isVisible('#bgo'),tag+' التطبيق الجماعي يطلب تأكيداً');await p.click('#bgo');
 await p.waitForFunction(()=>/طُبّقت/.test(document.querySelector('#bmsg').textContent),null,{timeout:10000});
 ok((await p.evaluate(()=>S.students.filter(s=>s.class===S.bulk.cls&&s.status==='DRAFT').length))>1,tag+' التطبيق الجماعي أنشأ مسودات لعدة طلاب');
 await p.keyboard.press('Escape');
 // إرسال تقرير من الابتدائي
 await p.click('#logout');await p.waitForSelector('#lf');
 await pick_(p,'counselor','primary');
 await p.evaluate(async()=>{await pick('AHL-P-0001');await toggle('strength',S.lib.find(l=>l.category==='strength').text);await toggle('improve',S.lib.find(l=>l.category==='improve').text);await toggle('recommend',S.lib.find(l=>l.category==='recommend').text);});
 await p.click('[data-go=SUBMITTED]');await p.waitForTimeout(300);
 ok((await p.textContent('.badge.b-SUBMITTED'))==='بانتظار الوكيل',tag+' الموجه يرسل للوكيل');
 await p.click('#logout');await p.waitForSelector('#lf');
 await pick_(p,'deputy','middle');ok((await p.textContent('.hero .pl.act b'))==='0',tag+' وكيل المتوسط: بانتظارك 0');
 await p.click('#logout');await p.waitForSelector('#lf');
 await pick_(p,'deputy','primary');ok((await p.textContent('.hero .pl.act b'))==='1',tag+' وكيل الابتدائي: بانتظارك 1');
 await p.click('[data-stu="AHL-P-0001"]');await p.waitForTimeout(200);await p.click('[data-go=APPROVED]');await p.waitForTimeout(300);
 await p.click('#logout');await p.waitForSelector('#lf');
 await pick_(p,'principal');ok((await p.$$eval('[data-cls]',e=>e.length))===23,tag+' المدير يرى 23 شعبة');
 ok(await p.$('.ub')!==null&&await p.$('#audit')!==null&&await p.$('#reset')===null,tag+' المدير: شريط الفريق وسجل التدقيق دون التصفير');
 ok((await p.textContent('.hero .pl.act b').catch(()=>'0'))==='0'&&await p.$('#apprOpen')===null,tag+' المدير: لا اعتماد ينتظره (الاعتماد للوكيل)');
 await p.click('[data-stu="AHL-P-0001"]');await p.waitForTimeout(200);
 ok(await p.$('[data-go=APPROVED]')===null&&await p.$('.badge.b-APPROVED')!==null,tag+' المدير يرى المعتمد من الوكيل دون زر اعتماد');
 ok(await p.$('[data-go=PUBLISHED]')===null&&await p.$('[data-go=DRAFT]')===null&&await p.$('[data-go=SUBMITTED]')!==null,tag+' المدير مراقب: لا تصدير ولا مسودة، ويعيد للوكيل فقط');
 await p.click('#logout');await p.waitForSelector('#lf');
 await pick_(p,'counselor','primary');await p.click('[data-stu="AHL-P-0001"]');await p.waitForTimeout(200);
 ok(await p.$('[data-go=PUBLISHED]')!==null,tag+' الموجه يرى زر التصدير للمعتمد');
 await p.click('[data-go=PUBLISHED]');await p.waitForTimeout(300);
 ok((await p.textContent('.badge.b-PUBLISHED'))==='صدر · بانتظار الطباعة',tag+' الموجه يصدّر المعتمد (صدر)');
 await p.click('#logout');await p.waitForSelector('#lf');
 await p.selectOption('#lr','admin');await p.fill('#au','syseng');await p.fill('#ap','eng');await p.click('#lf button');await p.waitForSelector('.hero');await p.waitForTimeout(400);
 g=await guard();ok(g.us!=='none'&&!g.copy&&!g.ctx&&!g.sel&&!g.key,tag+' مدير النظام وحده يحدّد وينسخ '+JSON.stringify(g));
 ok(await p.$('#reset')!==null&&await p.$('#audit')!==null&&(await p.textContent('#app')).includes('ملاحظات الصيانة'),tag+' مدير النظام: التصفير وسجل التدقيق وملاحظات الصيانة');
 ok(errs.filter(e=>!/ERR_TUNNEL|fonts/.test(e)).length===0,tag+' لا أخطاء JavaScript '+JSON.stringify(errs));
 await ctx.close();
}
(async()=>{
 const txt=fs.readFileSync(path.join(root,'access.txt'),'utf8');
 ok(!/,(048|admin48|admin148|min|eng|كلمة مرور),/.test(txt),'access.txt لا يحوي كلمات مرور صريحة');
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 await suite(b,'file://'+path.join(root,'index.html')+'?demo=1&auth=password','[file·كلمة مرور]');
 await dd(b,'file://'+path.join(root,'index.html')+'?demo=1','[file·قائمة]');
 const srv=await serve();await suite(b,'http://127.0.0.1:'+srv.address().port+'/index.html?demo=1&auth=password','[http·كلمة مرور]');
 await dd(b,'http://127.0.0.1:'+srv.address().port+'/index.html?demo=1','[http·قائمة]');srv.close();
 console.log(out.join('\n'));
 await b.close();process.exit(out.some(x=>x.startsWith('فشل'))?1:0);
})().catch(e=>{console.log(out.join('\n'));console.log('ERR',e.message);process.exit(1)});
