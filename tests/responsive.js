// اختبار التجاوب: node tests/responsive.js  (Chromium بمحاكاة أحجام وأجهزة؛ لا يغني عن تجربة Safari وFirefox الحقيقيين)
const {chromium}=require('playwright');const path=require('path');
const url='file://'+path.resolve(__dirname,'../index.html')+'?demo=1';
const out=[];const ok=(c,m)=>out.push((c?'نجح: ':'فشل: ')+m);
const SIZES=[['حاسوب 1440',{width:1440,height:900}],['حاسوب محمول 1280',{width:1280,height:720}],['لوحي عمودي 820',{width:820,height:1180,isMobile:true,hasTouch:true}],['لوحي أفقي 1180',{width:1180,height:820,isMobile:true,hasTouch:true}],['جوال 390',{width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:3}],['جوال صغير 360',{width:360,height:740,isMobile:true,hasTouch:true}]];
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 for(const [name,vp] of SIZES){
  const ctx=await b.newContext({viewport:{width:vp.width,height:vp.height},isMobile:!!vp.isMobile,hasTouch:!!vp.hasTouch,deviceScaleFactor:vp.deviceScaleFactor||1});
  const p=await ctx.newPage();await p.goto(url);await p.waitForSelector('#lf');
  const ov=async()=>p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
  ok((await ov())<=1,name+' · شاشة الدخول بلا تمرير أفقي');
  if(vp.width<768){const fs=await p.$eval('#lr',e=>parseFloat(getComputedStyle(e).fontSize));ok(fs>=16,name+' · حقل الدخول 16px فأكثر (يمنع تكبير iOS) = '+fs);}
  await p.screenshot({path:'resp-login-'+vp.width+'.png'});
  await p.selectOption('#lr','principal');await p.click('#lf button');await p.waitForSelector('.hero');await p.waitForTimeout(500);
  ok((await ov())<=1,name+' · الصفحة الرئيسية بلا تمرير أفقي ('+await ov()+')');
  const g=await p.evaluate(()=>{const r=document.querySelector('.scaled').getBoundingClientRect(),w=document.querySelector('#pw').getBoundingClientRect();return{sw:r.width,ww:w.width,sc:getComputedStyle(document.documentElement).getPropertyValue('--sc')};});
  ok(g.sw<=g.ww+1,name+' · معاينة A4 تتسع للحاوية ('+Math.round(g.sw)+' ≤ '+Math.round(g.ww)+'، مقياس '+g.sc.trim()+')');
  const small=await p.$$eval('button.btn,.chip,.st',els=>els.filter(e=>e.offsetParent&&e.getBoundingClientRect().height<40).length);
  ok(small===0,name+' · أهداف اللمس ≥40px (المخالف: '+small+')');
  const cols=await p.evaluate(()=>[...document.querySelectorAll('.c1,.c2,.c3')].map(e=>Math.round(e.getBoundingClientRect().top)));
  ok(vp.width>=1280?(Math.max(...cols)-Math.min(...cols)<40):(vp.width<768?(cols[0]<cols[1]&&cols[1]<cols[2]):true),name+' · ترتيب الأعمدة مناسب '+JSON.stringify(cols));
  await p.screenshot({path:'resp-main-'+vp.width+'.png',fullPage:false});
  await ctx.close();
 }
 // ── الهبوط ولوحة PIN وشاشة الدخول الحقيقية عبر أجهزة وأنظمة متنوعة (Windows/Mac/Android/iOS/لابتوب/مكتبي/لوحي/جوال) ──
 const DEV=[['Windows مكتبي 1920×1080',1920,1080,1,0],['Windows لابتوب 1366×768',1366,768,1,0],['Mac 1440×900 (Retina)',1440,900,2,0],['MacBook 1280×800',1280,800,2,0],
  ['iPad عمودي 768×1024',768,1024,2,1],['iPad أفقي 1024×768',1024,768,2,1],['Android لوحي 800×1280',800,1280,2,1],['Pixel 7 · 412×915',412,915,2.625,1],['Galaxy S 360×740',360,740,3,1],
  ['iPhone 14 · 390×844',390,844,3,1],['iPhone SE 375×667',375,667,2,1],['جوال أفقي 740×360',740,360,3,1],['شاشة صغيرة 320×568',320,568,2,1]];
 for(const [name,w,h,dsf,mob] of DEV){
  const ctx=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:dsf,isMobile:!!mob,hasTouch:!!mob});const p=await ctx.newPage();
  await p.goto(url.replace('?demo=1',''));await p.waitForSelector('.sec-card');
  const ov=()=>p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
  ok((await ov())<=1,name+' · الهبوط بلا تمرير أفقي');
  await p.click('.sec-card[data-sec=b]');await p.waitForSelector('.pinp');
  const pb=await p.$eval('.pinbx',e=>{const r=e.getBoundingClientRect();return{t:r.top,b:r.bottom,l:r.left,r:r.right,sh:e.scrollHeight,ch:e.clientHeight};});
  ok(pb.l>=0&&pb.r<=w+1&&(pb.b<=h+1||pb.sh>pb.ch),name+' · لوحة PIN داخل الشاشة (أو قابلة للتمرير)');
  const kb=await p.$$eval('.pinp button',els=>Math.min(...els.map(e=>e.getBoundingClientRect().height)));
  ok(kb>=30,name+' · أزرار لوحة PIN قابلة للّمس ('+Math.round(kb)+'px)');
  await p.keyboard.press('Escape');
  await p.evaluate(()=>{B.users=async()=>[{username:'موجه الابتدائي',role:'موجه',dept:'ahli',branch:'salamah-b',ready:true},{username:'مدير المدرسة',role:'مدير المدرسة',branch:'salamah-b',ready:true}];setSec('b');Gate.mark('b',true);return showGasLogin();});
  await p.waitForSelector('#gu');ok((await ov())<=1,name+' · شاشة الدخول الحقيقية بلا تمرير أفقي ('+await ov()+')');
  await ctx.close();}
 // لوحة PIN: لا يظهر مربع «جاري العمل» خلفها، وتُعرض حالة التحقق داخلها
 {const ctx=await b.newContext({viewport:{width:390,height:780},isMobile:true,hasTouch:true});const p=await ctx.newPage();await p.goto(url.replace('?demo=1',''));await p.waitForSelector('.sec-card');
  await p.evaluate(()=>{PinPad.pad({label:'t',title:'ر',max:12,dots:6,confirm:true,async verify(){await Busy.run(()=>new Promise(r=>setTimeout(r,1800)));return{ok:false,msg:'x'};}});});
  await p.waitForSelector('.pinp');for(const d of '123456')await p.click('.pinp [data-k="'+d+'"]');await p.click('.pinp .pkc');await p.waitForTimeout(700);
  ok(await p.$('.pinw')!==null&&!(await p.evaluate(()=>{const e=document.querySelector('.busy');return !!e&&getComputedStyle(e).display!=='none';})),'لوحة PIN: حالة «جارٍ التحقق» داخلها ولا مربع انتظار خلفها');
  await ctx.close();}
 console.log(out.join('\n'));await b.close();process.exit(out.some(x=>x.startsWith('فشل'))?1:0);
})();
