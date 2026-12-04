/* ================= أدوات ================= */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const fmtSec = s => { s = Math.floor(s || 0); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const fmtDT = t => new Date(t).toLocaleString('ar-EG', {hour:'2-digit', minute:'2-digit', day:'numeric', month:'short'});
function toast(msg){
  const d = document.createElement('div'); d.className = 'toast'; d.textContent = msg;
  document.body.appendChild(d);
  requestAnimationFrame(() => d.classList.add('show'));
  setTimeout(() => { d.classList.remove('show'); setTimeout(() => d.remove(), 400); }, 2600);
}
function shake(sel){ const el = document.querySelector(sel); if(el){ el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); } }
function download(blob, name){
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name.replace(/[\\/:*?"<>|]/g, '_');
  a.click();
}

/* ================= التخزين ================= */
const KEY = 'cp_db2';
function blank(){ return {adminHash:null, courses:[], students:[], lessons:[], exams:[], grades:[], progress:{}, messages:[], inquiries:[], mail:{publicKey:'',serviceId:'',adminTemplate:'',studentTemplate:'',adminEmail:''}}; }
function load(){ try { return Object.assign(blank(), JSON.parse(localStorage.getItem(KEY)) || {}); } catch(e) { return blank(); } }
let DB = load();
function save(){ try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch(e) { toast('المساحة ممتلئة'); } }

let IDB = null;
function openIDB(){
  return new Promise((res, rej) => {
    const r = indexedDB.open('cp_files2', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('f');
    r.onsuccess = () => { IDB = r.result; res(); };
    r.onerror = () => rej(r.error);
  });
}
function putFile(id, blob){
  return new Promise((res, rej) => {
    const tx = IDB.transaction('f', 'readwrite');
    tx.objectStore('f').put(blob, id);
    tx.oncomplete = res; tx.onerror = () => rej(tx.error);
  });
}
function getFile(id){
  return new Promise((res, rej) => {
    const q = IDB.transaction('f').objectStore('f').get(id);
    q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error);
  });
}
function delFile(id){ if(IDB && id) IDB.transaction('f', 'readwrite').objectStore('f').delete(id); }
const urlCache = {};
async function fileURL(id){
  if(!urlCache[id]){ const b = await getFile(id); if(!b) return null; urlCache[id] = URL.createObjectURL(b); }
  return urlCache[id];
}

/* ================= الحالة ================= */
let SESSION = JSON.parse(sessionStorage.getItem('cp_sess2') || 'null');
let VIEW = 'home';
let ST = {};
let TIMER = null;
let pendingFile = null;
function stopTimer(){ clearInterval(TIMER); TIMER = null; }
function sess(){ sessionStorage.setItem('cp_sess2', JSON.stringify(SESSION)); }
function logout(){ SESSION = null; sessionStorage.removeItem('cp_sess2'); VIEW = 'home'; render(); }

const getCourse = id => DB.courses.find(c => c.id === id);
const getStudent = id => DB.students.find(s => s.id === id);
const courseStudents = cid => DB.students.filter(s => s.courseId === cid);

async function hashOf(s){
  if(window.crypto && crypto.subtle){
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('cp:' + s));
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  }
  let h = 5381; for(const ch of 'cp:' + s) h = ((h << 5) + h + ch.charCodeAt(0)) | 0;
  return 'x' + h;
}
function nextLetter(){
  const used = DB.courses.map(c => c.letter);
  for(let i = 0; i < 26; i++){ const L = String.fromCharCode(65 + i); if(!used.includes(L)) return L; }
  return 'Z' + used.length;
}
function nextCode(c){
  let n = courseStudents(c.id).length + 1;
  while(DB.students.some(s => s.code === c.letter + '-' + n)) n++;
  return c.letter + '-' + n;
}

/* ================= الراوتر ================= */
const ADMIN_VIEWS = ['courses','course','dms','dm','settings','inquiries'];
const STUDENT_VIEWS = ['student','scourse','sdm'];
function render(){
  stopTimer();
  DB = load();
  if(ADMIN_VIEWS.includes(VIEW) && SESSION?.role !== 'admin') VIEW = 'home';
  if(STUDENT_VIEWS.includes(VIEW) && SESSION?.role !== 'student') VIEW = 'home';
  const V = {home:renderHome, setup:renderSetup, alogin:renderAlogin, courses:renderCourses, course:renderCourse,
    dms:renderDMs, dm:renderAdminDM, settings:renderSettings, inquiries:renderInquiries, student:renderStudent, scourse:renderStudentCourse, sdm:renderStudentDM};
  V[VIEW]();
}
function go(v){ VIEW = v; render(); }

/* ================= الرئيسية ================= */
function renderHome(){
  $('#app').innerHTML = `<div class="home-page">
    <div class="home-glow"></div><header class="home-top"><div class="home-brand"><span>✦</span> منصة الكورسات</div><span class="creator-top">تصميم مهندس علي أشرف</span></header>
    <section class="home-hero"><div class="hero-copy"><span class="eyebrow">LEARN • GROW • ACHIEVE</span><h1>ابدأ رحلتك التعليمية<br><em>من هنا</em></h1><p>اكتشف الكورسات، تعرّف على المحتوى والأسعار، وتواصل مع فريق المنصة بسهولة.</p><div class="hero-actions"><a href="#student-entry" class="hero-link">دخول الطالب <b>←</b></a><button class="ghost" onclick="adminEntry()">دخول المدير</button></div></div><div class="hero-art"><div class="art-orbit">🎓</div><div class="art-chip chip-one">تعلم بذكاء</div><div class="art-chip chip-two">خطوتك القادمة تبدأ الآن</div></div></section>
    <section class="home-lower"><div class="card glass student-entry" id="student-entry"><div class="section-kicker">مساحة الطلاب</div><h2>مرحباً بعودتك</h2><p class="muted">سجّل الدخول لمتابعة كورساتك ومحتواك.</p><input id="sName" placeholder="الاسم بالكامل" style="margin-bottom:10px"><input id="sCode" placeholder="كود الطالب مثال A-1" style="direction:ltr"><button class="full" style="margin-top:14px" onclick="studentLogin()">دخول إلى حسابي ←</button><p id="sErr" class="err"></p></div>
      <div class="card glass intro-card"><div class="section-kicker">محتاج تعرف أكتر؟</div><h2>اسأل مساعد المنصة</h2><p class="muted">اسأله عن الكورسات المتاحة، محتوى كل كورس، الأسعار، وطريقة الاشتراك. هيوجهك للخطوة المناسبة.</p><div class="suggestions"><span>الكورسات المتاحة</span><span>الأسعار</span><span>طريقة الاشتراك</span></div></div></section>
    <footer class="home-footer">© ${new Date().getFullYear()} منصة الكورسات <span>تصميم مهندس علي أشرف</span></footer>
    <section class="lead-chat" id="leadChat"><div class="lead-head"><div class="bot-avatar">✦</div><div><b>مساعد المنصة</b><small>اسأل عن الكورسات والاشتراك</small></div><button class="chat-min" onclick="toggleLeadChat()" aria-label="تصغير الشات">−</button></div><div class="lead-messages" id="leadMessages"><div class="bot-bubble">أهلاً بيك! 👋 أنا مساعد المنصة. أقدر أعرّفك بالكورسات المتاحة ومحتواها وأسعارها، وأساعدك تقدم طلب اشتراك. تحب تعرف إيه؟</div><div class="quick-actions"><button onclick="leadQuick('ما هي الكورسات المتاحة وأسعارها؟')">الكورسات والأسعار</button><button onclick="leadQuick('كيف أشترك؟')">طريقة الاشتراك</button></div></div><div class="lead-compose"><input id="leadInput" placeholder="اكتب سؤالك هنا..." onkeydown="if(event.key==='Enter')sendLeadMessage()"><button onclick="sendLeadMessage()">إرسال</button></div></section>
    <button class="chat-launch" id="chatLaunch" onclick="toggleLeadChat()"><span>✦</span> اسأل مساعد المنصة</button>
  </div>`;
  const input=$('#leadInput'); if(input) input.focus();
}
function toggleLeadChat(){ const box=$('#leadChat'); if(!box)return; box.classList.toggle('open'); $('#chatLaunch').classList.toggle('hidden',box.classList.contains('open')); if(box.classList.contains('open')) $('#leadInput').focus(); }
function leadQuick(t){ $('#leadInput').value=t; sendLeadMessage(); }
function leadBubble(text,who='bot'){ const box=$('#leadMessages'); const d=document.createElement('div'); d.className=who==='me'?'user-bubble':'bot-bubble'; d.textContent=text; box.appendChild(d); box.scrollTop=box.scrollHeight; }
function leadCatalog(){ if(!DB.courses.length)return 'لسه مفيش كورسات مضافة حالياً. تقدر تسيب بياناتك وسنتواصل معاك لما تتاح كورسات.'; return 'الكورسات المتاحة حالياً:\n'+DB.courses.map((c,i)=>`${i+1}) ${c.name} — ${Number(c.price||0).toLocaleString('ar-EG')} جنيه\n${c.desc||'تفاصيل المحتوى متاحة من فريق المنصة'}`).join('\n\n')+'\n\nلو حابب تشترك اكتب: عاوز اشترك.'; }
async function leadReply(q){ const t=q.toLowerCase(); if(/(سعر|اسعار|الأسعار|بكام|تكلف|كورسات|الكورسات|متاح|المتاح|courses)/i.test(t)) return leadCatalog(); if(/(محتوى|محتويات|بتدرس|هتعلم|تفاصيل|يشمل|داخل الكورس)/i.test(t)){ if(!DB.courses.length)return 'لا توجد كورسات متاحة حالياً.'; return 'دي تفاصيل الكورسات:\n'+DB.courses.map(c=>`• ${c.name}: ${c.desc||'لم يضف المدير وصفاً تفصيلياً بعد'} — السعر ${Number(c.price||0)} جنيه`).join('\n')+'\nلو عايز تفاصيل أكتر عن كورس معين اكتب اسمه.'; } if(/(اشترك|اشتراك|أسجل|اسجل|التسجيل|عاوز|عايز)/i.test(t)){ if(!DB.courses.length)return 'لا توجد كورسات متاحة للاشتراك حالياً.'; ST.leadStep='course'; return 'ممتاز! اختار الكورس اللي حابب تشترك فيه بكتابة اسمه:\n'+DB.courses.map(c=>`• ${c.name} (${Number(c.price||0)} جنيه)`).join('\n'); } if(ST.leadStep==='course'){ const c=DB.courses.find(x=>t.includes(x.name.toLowerCase())) || (DB.courses.length===1?DB.courses[0]:null); if(c){ST.leadCourse=c.id;ST.leadStep='name';return `اختيار موفق! كورس ${c.name} بسعر ${c.price} جنيه. اكتب اسمك بالكامل من فضلك.`;} return 'مش قادر أحدد الكورس. اكتب اسم الكورس كما هو ظاهر في القائمة.'; } if(ST.leadStep==='name'){ if(q.trim().length<3)return 'اكتب الاسم بالكامل بشكل صحيح.'; ST.leadName=q.trim(); ST.leadStep='email'; return 'تمام يا '+ST.leadName+'، اكتب بريدك الإلكتروني علشان نسجل طلب الاشتراك ونتواصل معاك.'; } if(ST.leadStep==='email'){ if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(q.trim()))return 'البريد الإلكتروني مش واضح. اكتبه بالشكل ده name@example.com'; const sent=await submitLeadRequest(q.trim()); return sent?'تم تسجيل طلبك وإرسال إشعار إلى إدارة المنصة بالبريد الإلكتروني. المشرف هيراجع البيانات ويتواصل معاك بتفاصيل الاشتراك. شكراً لاهتمامك!':'تم حفظ طلبك داخل المنصة، لكن لم يتم إرسال البريد تلقائياً. برجاء التواصل مع إدارة المنصة أو مراجعة إعدادات البريد. شكراً لاهتمامك!'; } return 'أقدر أساعدك تعرف الكورسات المتاحة وأسعارها ومحتواها أو تقدم طلب اشتراك. اكتب مثلاً: عايز أعرف الكورسات.'; }
async function sendLeadMessage(){ const el=$('#leadInput'); const q=el.value.trim(); if(!q)return; el.value=''; leadBubble(q,'me'); const a=await leadReply(q); leadBubble(a); }
async function submitLeadRequest(email){ const c=getCourse(ST.leadCourse); if(!c)return false; const item={id:uid(),name:ST.leadName,email,courseId:c.id,courseName:c.name,price:Number(c.price||0),status:'new',createdAt:Date.now()}; DB.inquiries=DB.inquiries||[]; DB.inquiries.unshift(item); save(); ST.leadStep=''; ST.leadCourse=null; ST.leadName=''; return await sendLeadEmail(item,false); }
async function sendLeadEmail(item,toStudent){ const m=DB.mail||{}; if(!m.publicKey||!m.serviceId||!(toStudent?m.studentTemplate:m.adminTemplate))return false; const templateId=toStudent?m.studentTemplate:m.adminTemplate; const params=toStudent?{to_email:item.email,to_name:item.name,course_name:item.courseName,course_price:item.price,admin_email:m.adminEmail||'',reply:item.reply||''}:{to_email:m.adminEmail,to_name:'إدارة المنصة',student_name:item.name,student_email:item.email,course_name:item.courseName,course_price:item.price,request_date:new Date(item.createdAt).toLocaleString('ar-EG')}; try{ const r=await fetch('https://api.emailjs.com/api/v1.0/email/send',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({service_id:m.serviceId,template_id:templateId,user_id:m.publicKey,template_params:params})}); return r.ok; }catch(e){return false;} }
function adminReplyInquiry(id){ const x=(DB.inquiries||[]).find(v=>v.id===id); if(!x)return; const msg=prompt('اكتب تفاصيل الاشتراك التي تريد إرسالها للطالب:'); if(!msg)return; x.reply=msg; x.status='replied'; x.repliedAt=Date.now(); save(); sendLeadEmail({...x,reply:msg},true).then(ok=>toast(ok?'تم إرسال التفاصيل إلى بريد الطالب':'تم حفظ الرد. راجع إعدادات البريد أو أرسل التفاصيل يدوياً.')); renderInquiries(); }
function renderInquiries(){ const arr=DB.inquiries||[]; const cards=arr.map(x=>`<div class="card inquiry-card"><div class="row"><div class="grow"><h3>${esc(x.name)}</h3><div class="muted small">${esc(x.email)} · ${new Date(x.createdAt).toLocaleString('ar-EG')}</div></div><span class="pill ${x.status==='replied'?'ok':'bad'}">${x.status==='replied'?'تم الرد':'طلب جديد'}</span></div><p>الكورس: <b>${esc(x.courseName)}</b> — ${x.price} جنيه</p>${x.reply?`<div class="prewrap muted">الرد: ${esc(x.reply)}</div>`:''}<button onclick="adminReplyInquiry('${x.id}')">${x.status==='replied'?'تحديث تفاصيل الاشتراك':'إرسال تفاصيل الاشتراك للطالب'}</button></div>`).join(''); $('#app').innerHTML=shell('inquiries',`<h2 class="ph">طلبات الاشتراك <span class="pill ok">${arr.filter(x=>x.status==='new').length} جديد</span></h2>${cards||'<div class="card muted">لا توجد طلبات اشتراك حتى الآن.</div>'}`); }

function studentLogin(){
  const n = $('#sName').value.trim().toLowerCase();
  const c = $('#sCode').value.trim().toUpperCase();
  const s = DB.students.find(x => x.name.trim().toLowerCase() === n && x.code.toUpperCase() === c);
  if(!s){ $('#sErr').textContent = 'الاسم أو الكود غير صحيح'; shake('.login-grid .card'); return; }
  SESSION = {role:'student', id:s.id}; sess(); VIEW = 'student'; render();
}

function authPage(inner){
  return `<div class="hero"><div class="blob b1"></div><div class="blob b2"></div>
    <div class="hero-in"><div class="card glass narrow">${inner}</div></div></div>`;
}
function adminEntry(){ VIEW = DB.adminHash ? 'alogin' : 'setup'; render(); }
function renderSetup(){
  $('#app').innerHTML = authPage(`<h2>اختار رمز المدير</h2>
    <p class="muted">الرمز ده هيتحفظ مشفّر ومحدش غيرك هيعرفه (4 حروف أو أرقام على الأقل)</p>
    <input id="ac1" type="password" placeholder="الرمز" style="margin-bottom:10px">
    <input id="ac2" type="password" placeholder="أكد الرمز">
    <button class="full" style="margin-top:14px" onclick="saveSetup()">حفظ والدخول</button>
    <button class="ghost full" style="margin-top:8px" onclick="VIEW='home';render()">رجوع</button>`);
}
async function saveSetup(){
  const a = $('#ac1').value, b = $('#ac2').value;
  if(a.length < 4) return toast('الرمز قصير (4 على الأقل)');
  if(a !== b) return toast('الرمزين مش متطابقين');
  DB.adminHash = await hashOf(a); save();
  SESSION = {role:'admin'}; sess(); VIEW = 'courses'; render();
}
function renderAlogin(){
  $('#app').innerHTML = authPage(`<h2>لوحة المدير</h2>
    <input id="al" type="password" placeholder="الرمز" style="margin:12px 0" onkeydown="if(event.key==='Enter')adminLogin()">
    <button class="full" onclick="adminLogin()">دخول</button>
    <p id="alErr" class="err"></p>
    <button class="ghost full" style="margin-top:8px" onclick="VIEW='home';render()">رجوع</button>`);
}
async function adminLogin(){
  if(await hashOf($('#al').value) !== DB.adminHash){ $('#alErr').textContent = 'الرمز غلط'; shake('.narrow'); return; }
  SESSION = {role:'admin'}; sess(); VIEW = 'courses'; render();
}

/* ================= هيكل المدير ================= */
function shell(active, body){
  const nav = [['courses','📚','الكورسات'],['dms','💬','الرسائل'],['inquiries','📨','طلبات الاشتراك'],['settings','⚙️','الإعدادات']];
  return `<div class="app-shell">
    <aside class="side">
      <div class="brand">🎓 منصة الكورسات</div>
      ${nav.map(([k,i,l]) => `<button class="nav ${active===k?'on':''}" onclick="go('${k}')"><span>${i}</span>${l}</button>`).join('')}
      <button class="ghost nav-out" onclick="logout()">خروج</button>
    </aside>
    <main class="main"><div class="page">${body}</div></main>
  </div>`;
}

/* --- الكورسات --- */
function renderCourses(){ $('#app').innerHTML = shell('courses', coursesPage()); }
function coursesPage(){
  const cards = DB.courses.map((c,i) => {
    const sts = courseStudents(c.id), paid = sts.filter(s => s.paid).length;
    return `<div class="card course-card" style="--d:${i*0.06}s">
      <div class="row"><span class="letter">${esc(c.letter)}</span>
        <div class="grow"><h3>${esc(c.name)}</h3><div class="muted small">${esc(c.desc||'')}</div></div></div>
      <div class="stats"><div><b>${sts.length}</b><small>طالب</small></div><div><b>${paid}</b><small>دفعوا</small></div><div><b>${c.price}</b><small>ج.م</small></div></div>
      <div class="row"><button onclick="openCourse('${c.id}')">إدارة</button><button class="ghost sm danger-txt" onclick="delCourse('${c.id}')">حذف</button></div>
    </div>`;
  }).join('');
  return `<h2 class="ph">الكورسات</h2>
    <div class="card"><h3>كورس جديد</h3>
      <div class="row">
        <input id="cName" class="grow" placeholder="اسم الكورس">
        <input id="cPrice" type="number" min="0" placeholder="السعر ج.م" style="max-width:160px">
        <input id="cDesc" class="grow" placeholder="وصف مختصر (اختياري)">
        <button onclick="addCourse()">+ إضافة</button>
      </div>
      <p class="muted small" style="margin:10px 0 0">كل كورس بياخد حرف مميز (A, B, C...) وأكواد طلابه بتبدأ بيه.</p>
    </div>
    <div class="grid">${cards || '<p class="muted">ابدأ بإضافة أول كورس</p>'}</div>`;
}
function addCourse(){
  const name = $('#cName').value.trim();
  if(!name) return toast('اكتب اسم الكورس');
  DB.courses.push({id:uid(), name, price:Number($('#cPrice').value)||0, desc:$('#cDesc').value.trim(), letter:nextLetter(), createdAt:Date.now()});
  save(); toast('تم إنشاء الكورس'); render();
}
function delCourse(id){
  if(!confirm('حذف الكورس وكل طلابه ومحتواه وامتحاناته وشاته؟')) return;
  const sIds = courseStudents(id).map(s => s.id);
  DB.lessons.filter(l => l.courseId === id).forEach(l => delFile(l.fileId));
  DB.messages.filter(m => m.fileId && (m.channel === 'c:' + id || sIds.some(sid => m.channel === 'd:' + sid))).forEach(m => delFile(m.fileId));
  const exIds = DB.exams.filter(e => e.courseId === id).map(e => e.id);
  DB.courses = DB.courses.filter(c => c.id !== id);
  DB.students = DB.students.filter(s => s.courseId !== id);
  DB.lessons = DB.lessons.filter(l => l.courseId !== id);
  DB.exams = DB.exams.filter(e => e.courseId !== id);
  DB.grades = DB.grades.filter(g => !exIds.includes(g.examId) && !sIds.includes(g.studentId));
  DB.messages = DB.messages.filter(m => m.channel !== 'c:' + id && !sIds.some(sid => m.channel === 'd:' + sid));
  sIds.forEach(sid => Object.keys(DB.progress).forEach(k => { if(k.startsWith(sid + '|')) delete DB.progress[k]; }));
  save(); render();
}
function openCourse(id){ ST.courseId = id; ST.ctab = 'students'; VIEW = 'course'; render(); }
function setPrice(cid){ const c = getCourse(cid); c.price = Number($('#price').value) || 0; save(); toast('تم حفظ السعر'); render(); }

/* --- صفحة الكورس --- */
function renderCourse(){
  const c = getCourse(ST.courseId);
  if(!c){ VIEW = 'courses'; return render(); }
  const t = ST.ctab || 'students';
  const tabs = [['students','👥 الطلاب'],['content','🎬 الفيديوهات والمحتوى'],['exams','📝 الامتحانات'],['progress','📊 التقدم'],['chat','💬 الشات']];
  const bodies = {students:studentsTab, content:contentTab, exams:examsTab, progress:progressTab};
  const body = t === 'chat' ? '<div class="card"><div id="chatBox"></div></div>' : bodies[t](c);
  $('#app').innerHTML = shell('courses', `
    <div class="row"><button class="ghost sm" onclick="go('courses')">← كل الكورسات</button></div>
    <div class="card course-head" style="margin-top:14px">
      <span class="letter">${esc(c.letter)}</span>
      <div class="grow"><h2 style="margin:0">${esc(c.name)}</h2><div class="muted small">${courseStudents(c.id).length} طالب${c.desc ? ' • ' + esc(c.desc) : ''}</div></div>
      <div class="row"><input id="price" type="number" min="0" value="${c.price}" style="max-width:130px"><button class="sm" onclick="setPrice('${c.id}')">حفظ السعر</button></div>
    </div>
    <div class="tabs">${tabs.map(([k,l]) => `<button class="tab ${t===k?'on':''}" onclick="ST.ctab='${k}';render()">${l}</button>`).join('')}</div>
    ${body}`);
  if(t === 'chat') startChat('c:' + c.id, true);
}

/* --- الطلاب داخل الكورس --- */
function studentsTab(c){
  const sts = courseStudents(c.id);
  const rows = sts.map((s,i) => `<tr class="rowin" style="--d:${i*0.04}s">
    <td><span class="code">${esc(s.code)}</span></td>
    <td>${esc(s.name)}</td>
    <td class="muted">${esc(s.phone||'-')}</td>
    <td><button class="pill ${s.paid?'ok':'bad'}" onclick="togglePaid('${s.id}')">${s.paid?'✔ دفع':'✖ لم يدفع'}</button></td>
    <td><div class="row" style="gap:6px"><button class="ghost sm" onclick="dlCard('${s.id}')">📄 الملف</button><button class="ghost sm danger-txt" onclick="delStudent('${s.id}')">حذف</button></div></td>
  </tr>`).join('');
  return `<div class="card"><h3>تسجيل طالب في ${esc(c.name)}</h3>
      <div class="row">
        <input id="nName" class="grow" placeholder="اسم الطالب">
        <input id="nPhone" placeholder="الموبايل (اختياري)" style="max-width:200px">
        <button onclick="addStudent('${c.id}')">+ إضافة وتوليد الكود</button>
      </div></div>
    <div class="card">
      <div class="row" style="justify-content:space-between;margin-bottom:10px">
        <h3 style="margin:0">الطلاب (${sts.length})</h3>
        ${sts.length ? `<button class="ghost sm" onclick="zipCards('${c.id}')">⬇ كل الملفات ZIP</button>` : ''}
      </div>
      <div class="tbl"><table>
        <tr><th>الكود</th><th>الاسم</th><th>الموبايل</th><th>الدفع</th><th></th></tr>
        ${rows || '<tr><td colspan="5" class="muted">لا يوجد طلاب في الكورس بعد</td></tr>'}
      </table></div>
    </div>`;
}
function addStudent(cid){
  const name = $('#nName').value.trim();
  if(!name) return toast('اكتب اسم الطالب');
  const c = getCourse(cid);
  const code = nextCode(c);
  DB.students.push({id:uid(), name, phone:$('#nPhone').value.trim(), courseId:cid, code, paid:false, createdAt:Date.now()});
  save(); toast('تم تسجيل ' + name + ' — الكود ' + code); render();
}
function togglePaid(id){
  const s = getStudent(id); s.paid = !s.paid; save();
  toast(s.paid ? 'تم تأكيد الدفع ✔' : 'تم إلغاء الدفع'); render();
}
function delStudent(id){
  if(!confirm('حذف الطالب وكل بياناته؟')) return;
  const s = getStudent(id);
  DB.students = DB.students.filter(x => x.id !== id);
  DB.grades = DB.grades.filter(g => g.studentId !== id);
  DB.messages = DB.messages.filter(m => m.channel !== 'd:' + id);
  Object.keys(DB.progress).forEach(k => { if(k.startsWith(id + '|')) delete DB.progress[k]; });
  save(); toast('تم حذف ' + (s?.name || 'الطالب')); render();
}
function cardText(s, c){
  return `بطاقة الطالب
━━━━━━━━━━━━━━━━━━
الاسم: ${s.name}
الكود: ${s.code}
الكورس: ${c.name}

لتسجيل الدخول: اكتب اسمك والكود في صفحة المنصة.
`;
}
function dlCard(id){
  const s = getStudent(id), c = getCourse(s.courseId);
  download(new Blob(['﻿' + cardText(s, c)], {type:'text/plain;charset=utf-8'}), `${s.code} - ${s.name}.txt`);
}
function zipCards(cid){
  const c = getCourse(cid);
  const entries = courseStudents(cid).map(s => ({name: `${s.code} - ${s.name}.txt`, data: new TextEncoder().encode('﻿' + cardText(s, c))}));
  download(makeZip(entries), `${c.letter}-cards.zip`);
}

/* --- الفيديوهات والمحتوى --- */
function contentTab(c){
  const ls = DB.lessons.filter(l => l.courseId === c.id);
  return `
    <label class="drop" id="dropV" ondragover="dragOn(event,'dropV')" ondragleave="dragOff('dropV')" ondrop="dropVideos(event,'${c.id}')">
      <input type="file" accept="video/*" multiple hidden onchange="uploadVideos(this.files,'${c.id}')">
      <div class="drop-ico">🎬</div>
      <div><b>اسحب الفيديوهات هنا</b> أو <span class="link-txt">اختار من جهازك</span></div>
      <small class="muted">تقدر ترفع أكتر من فيديو مرة واحدة</small>
      <div class="bar" style="width:min(420px,100%)"><div id="upBar"></div></div>
      <div id="upTxt" class="muted small"></div>
    </label>
    <div class="card"><h3>إضافة ملف أو نص</h3>
      <div class="row">
        <input id="lTitle" class="grow" placeholder="العنوان">
        <select id="lType" style="max-width:170px" onchange="lTypeChange(this.value)">
          <option value="file">ملف (PDF / كود)</option><option value="text">نص</option>
        </select>
      </div>
      <div class="row" style="margin-top:10px" id="lExtra"><input type="file" id="lFile" class="grow"></div>
      <div class="row" style="margin-top:12px"><button onclick="addLesson('${c.id}')">إضافة</button></div>
    </div>
    <div class="grid">${ls.map((l,i) => lessonCard(l,i)).join('') || '<p class="muted">لا توجد محتويات بعد</p>'}</div>`;
}
function lessonCard(l, i){
  const icon = l.type === 'video' ? '🎬' : l.type === 'file' ? '📄' : '📝';
  const kind = l.type === 'video' ? 'فيديو' : l.type === 'file' ? 'ملف' : 'نص';
  return `<div class="card lesson" style="--d:${i*0.05}s">
    <div class="lic">${icon}</div>
    <div class="grow"><b>${esc(l.title)}</b><div class="muted small">${kind}${l.fileName ? ' • ' + esc(l.fileName) : ''}</div></div>
    <button class="ghost sm danger-txt" onclick="delLesson('${l.id}')">حذف</button>
  </div>`;
}
function dragOn(e, id){ e.preventDefault(); document.getElementById(id)?.classList.add('over'); }
function dragOff(id){ document.getElementById(id)?.classList.remove('over'); }
function dropVideos(e, cid){ e.preventDefault(); dragOff('dropV'); uploadVideos(e.dataTransfer.files, cid); }
function setUp(txt, pct){
  const t = $('#upTxt'), b = $('#upBar');
  if(t) t.textContent = txt;
  if(b) b.style.width = pct + '%';
}
async function uploadVideos(files, cid){
  const list = [...files].filter(f => f.type.startsWith('video/') || /\.(mp4|webm|mov|mkv)$/i.test(f.name));
  if(!list.length) return toast('اختار ملفات فيديو');
  let i = 0;
  for(const f of list){
    i++;
    setUp(`جاري رفع ${i} من ${list.length}: ${f.name}`, Math.round((i - 0.5) / list.length * 100));
    const l = {id:uid(), courseId:cid, type:'video', title:f.name.replace(/\.[^.]+$/, ''), fileId:uid(), fileName:f.name, createdAt:Date.now()};
    await putFile(l.fileId, f);
    DB.lessons.push(l); save();
    setUp(`تم ${i} من ${list.length}`, Math.round(i / list.length * 100));
  }
  toast('تم رفع ' + list.length + ' فيديو'); render();
}
function lTypeChange(v){
  $('#lExtra').innerHTML = v === 'text'
    ? '<textarea id="lText" rows="4" placeholder="اكتب المحتوى"></textarea>'
    : '<input type="file" id="lFile" class="grow">';
}
async function addLesson(cid){
  const title = $('#lTitle').value.trim(), type = $('#lType').value;
  if(!title) return toast('اكتب العنوان');
  const l = {id:uid(), courseId:cid, title, type:type, createdAt:Date.now()};
  if(type === 'text'){
    l.text = $('#lText')?.value || '';
    if(!l.text.trim()) return toast('اكتب المحتوى');
  } else {
    const f = $('#lFile').files[0];
    if(!f) return toast('اختار الملف');
    l.fileId = uid(); l.fileName = f.name; await putFile(l.fileId, f);
  }
  DB.lessons.push(l); save(); toast('تمت الإضافة'); render();
}
function delLesson(id){
  if(!confirm('حذف المحتوى؟')) return;
  const l = DB.lessons.find(x => x.id === id); if(l) delFile(l.fileId);
  DB.lessons = DB.lessons.filter(x => x.id !== id); save(); render();
}

/* --- الامتحانات --- */
function parseQuestions(text){
  return text.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
    const p = l.split('|').map(s => s.trim());
    return {q:p[0], opts:p.slice(1,5).filter(Boolean), correct:Math.max(0, (parseInt(p[5]) || 1) - 1)};
  }).filter(q => q.q && q.opts.length >= 2 && q.correct < q.opts.length);
}
function parseExam(text){
  const t = text.trim();
  if(t.startsWith('[')){
    try {
      return JSON.parse(t).map(x => ({
        q: String(x.q || x.question || ''),
        opts: (x.opts || x.options || []).map(String),
        correct: Math.max(0, (Number(x.correct) || 1) - 1)
      })).filter(q => q.q && q.opts.length >= 2 && q.correct < q.opts.length);
    } catch(e) { return []; }
  }
  return parseQuestions(text);
}
function examsTab(c){
  const exs = DB.exams.filter(e => e.courseId === c.id);
  const grades = ST.gradeExam && exs.some(e => e.id === ST.gradeExam) ? gradesCard(c, ST.gradeExam) : '';
  return `
    <label class="drop" id="dropE" ondragover="dragOn(event,'dropE')" ondragleave="dragOff('dropE')" ondrop="dropExam(event,'${c.id}')">
      <input type="file" accept=".txt,.json" hidden onchange="uploadExam(this.files[0],'${c.id}')">
      <div class="drop-ico">📝</div>
      <div><b>اسحب ملف الامتحان هنا</b> أو <span class="link-txt">اختار ملف</span></div>
      <small class="muted">.txt بصيغة: السؤال | اختيار1 | اختيار2 | اختيار3 | اختيار4 | رقم الإجابة الصحيحة — أو ملف .json</small>
    </label>
    <div class="card">
      <details class="fmt"><summary>أو اكتب الامتحان يدوي</summary>
        <input id="exTitle" placeholder="عنوان الامتحان" style="margin:12px 0">
        <textarea id="exQ" rows="6" placeholder="ما هو ناتج 2+2؟ | 3 | 4 | 5 | 6 | 2"></textarea>
        <button style="margin-top:12px" onclick="addExamManual('${c.id}')">حفظ الامتحان</button>
      </details>
    </div>
    <div class="grid">${exs.map((ex,i) => `<div class="card" style="--d:${i*0.05}s">
      <h3>${esc(ex.title)}</h3><p class="muted small">${ex.questions.length} سؤال</p>
      <div class="row"><button class="sm" onclick="ST.gradeExam='${ex.id}';render()">الدرجات</button>
      <button class="ghost sm danger-txt" onclick="delExam('${ex.id}')">حذف</button></div></div>`).join('') || '<p class="muted">لا توجد امتحانات</p>'}</div>
    ${grades}`;
}
function uploadExam(file, cid){
  if(!file) return;
  file.text().then(text => {
    const qs = parseExam(text);
    if(!qs.length) return toast('الملف مش بالصيغة الصحيحة');
    DB.exams.push({id:uid(), courseId:cid, title:file.name.replace(/\.[^.]+$/, ''), questions:qs});
    save(); toast('تم رفع الامتحان (' + qs.length + ' سؤال)'); render();
  });
}
function dropExam(e, cid){ e.preventDefault(); dragOff('dropE'); uploadExam(e.dataTransfer.files[0], cid); }
function addExamManual(cid){
  const title = $('#exTitle').value.trim();
  const qs = parseQuestions($('#exQ').value);
  if(!title || !qs.length) return toast('اكتب عنوان وسؤال واحد على الأقل');
  DB.exams.push({id:uid(), courseId:cid, title, questions:qs}); save(); toast('تم حفظ الامتحان'); render();
}
function delExam(id){
  if(!confirm('حذف الامتحان ودرجاته؟')) return;
  DB.exams = DB.exams.filter(e => e.id !== id);
  DB.grades = DB.grades.filter(g => g.examId !== id);
  if(ST.gradeExam === id) ST.gradeExam = null;
  save(); render();
}
function gradesCard(c, exId){
  const ex = DB.exams.find(e => e.id === exId); if(!ex) return '';
  const max = ex.questions.length;
  const rows = courseStudents(c.id).map(s => {
    const g = DB.grades.find(x => x.studentId === s.id && x.examId === exId);
    return `<tr><td>${esc(s.name)}</td>
      <td>${g ? `<b>${g.score}</b> / ${g.max} <small class="muted">${g.source === 'auto' ? 'تلقائي' : 'يدوي'}</small>` : '-'}</td>
      <td><input type="number" min="0" max="${max}" class="gIn" data-sid="${s.id}" placeholder="من ${max}" style="max-width:150px"></td></tr>`;
  }).join('');
  return `<div class="card"><h3>درجات: ${esc(ex.title)}</h3>
    <div class="tbl"><table><tr><th>الطالب</th><th>الدرجة</th><th>درجة يدوية</th></tr>
    ${rows || '<tr><td colspan="3" class="muted">لا يوجد طلاب</td></tr>'}</table></div>
    <div class="row" style="margin-top:12px"><button onclick="saveGrades('${exId}')">حفظ الدرجات</button></div></div>`;
}
function saveGrades(exId){
  const ex = DB.exams.find(e => e.id === exId);
  document.querySelectorAll('.gIn').forEach(inp => {
    if(inp.value === '') return;
    const sid = inp.dataset.sid;
    const score = Math.max(0, Math.min(ex.questions.length, Number(inp.value)));
    const g = DB.grades.find(x => x.studentId === sid && x.examId === exId);
    if(g){ g.score = score; g.max = ex.questions.length; g.source = 'manual'; g.date = Date.now(); }
    else DB.grades.push({id:uid(), studentId:sid, examId:exId, score, max:ex.questions.length, source:'manual', date:Date.now()});
  });
  save(); toast('تم حفظ الدرجات'); render();
}

/* --- التقدم --- */
function progressTab(c){
  const vids = DB.lessons.filter(l => l.courseId === c.id && l.type === 'video');
  const sts = courseStudents(c.id);
  if(!vids.length) return '<div class="card muted">ارفع فيديوهات الأول</div>';
  if(!sts.length) return '<div class="card muted">لا يوجد طلاب في الكورس</div>';
  const head = vids.map(v => `<th>${esc(v.title)}</th>`).join('');
  const rows = sts.map(s => `<tr><td><span class="code">${esc(s.code)}</span> ${esc(s.name)}</td>${vids.map(v => {
    const p = DB.progress[s.id + '|' + v.id];
    if(!p) return '<td class="muted">لم يشاهد</td>';
    return `<td><div class="bar"><div style="width:${p.pct}%"></div></div><small>${fmtSec(p.sec)} / ${fmtSec(p.dur)} (${p.pct}%)</small></td>`;
  }).join('')}</tr>`).join('');
  return `<div class="card"><div class="row" style="justify-content:space-between;margin-bottom:8px"><h3 style="margin:0">تقدم المشاهدة</h3><button class="ghost sm" onclick="render()">تحديث</button></div>
    <div class="tbl"><table><tr><th>الطالب</th>${head}</tr>${rows}</table></div></div>`;
}

/* ================= رسائل المدير ================= */
function renderDMs(){
  const groups = DB.courses.map(c => {
    const sts = courseStudents(c.id);
    if(!sts.length) return '';
    return `<div class="card"><h3><span class="letter sm-l">${esc(c.letter)}</span> ${esc(c.name)}</h3>
      ${sts.map(s => `<div class="row list-row"><span class="code">${esc(s.code)}</span><div class="grow">${esc(s.name)}</div><button class="sm" onclick="openDM('${s.id}')">فتح الشات</button></div>`).join('')}</div>`;
  }).join('');
  $('#app').innerHTML = shell('dms', `<h2 class="ph">رسائل الطلاب</h2>${groups || '<p class="muted">لا يوجد طلاب بعد</p>'}`);
}
function openDM(id){ ST.dmStudent = id; VIEW = 'dm'; render(); }
function renderAdminDM(){
  const s = getStudent(ST.dmStudent);
  if(!s){ VIEW = 'dms'; return render(); }
  $('#app').innerHTML = shell('dms', `<div class="row"><button class="ghost sm" onclick="go('dms')">← الرسائل</button>
    <h2 class="ph" style="margin:0">${esc(s.name)}</h2><span class="code">${esc(s.code)}</span></div>
    <div class="card" style="margin-top:14px"><div id="chatBox"></div></div>`);
  startChat('d:' + s.id, true);
}

/* --- الإعدادات --- */
function renderSettings(){
  const m=DB.mail||{};
  $('#app').innerHTML = shell('settings', `<h2 class="ph">الإعدادات</h2>
    <div class="card" style="max-width:680px"><h3>إعدادات البريد الإلكتروني</h3><p class="muted small">اربط المنصة بخدمة EmailJS لإرسال طلبات الاشتراك إلى الإدارة وإرسال تفاصيل الاشتراك للطالب. أنشئ قالبين: قالب للإدارة وقالب للطالب، واستخدم متغيرات القوالب الموضحة أدناه.</p>
      <label class="small">Public Key</label><input id="mailPublic" value="${esc(m.publicKey||'')}" placeholder="EmailJS Public Key" style="margin:6px 0 12px">
      <label class="small">Service ID</label><input id="mailService" value="${esc(m.serviceId||'')}" placeholder="service_xxxxx" style="margin:6px 0 12px">
      <label class="small">Template ID — إشعار الإدارة</label><input id="mailAdminTpl" value="${esc(m.adminTemplate||'')}" placeholder="template_admin" style="margin:6px 0 12px">
      <label class="small">Template ID — تفاصيل الطالب</label><input id="mailStudentTpl" value="${esc(m.studentTemplate||'')}" placeholder="template_student" style="margin:6px 0 12px">
      <label class="small">بريد الإدارة المستلم</label><input id="mailAdmin" type="email" value="${esc(m.adminEmail||'')}" placeholder="admin@example.com" style="margin:6px 0 14px">
      <button onclick="saveMailSettings()">حفظ إعدادات البريد</button>
      <details class="fmt"><summary>متغيرات قالب EmailJS</summary><p class="small muted">قالب الإدارة: {{to_email}}، {{student_name}}، {{student_email}}، {{course_name}}، {{course_price}}، {{request_date}}.</p><p class="small muted">قالب الطالب: {{to_email}}، {{to_name}}، {{course_name}}، {{course_price}}، {{admin_email}}، {{reply}}. أضف متغير {{reply}} داخل رسالة القالب لإظهار التفاصيل التي يكتبها المشرف.</p></details>
    </div>
    <div class="card" style="max-width:460px"><h3>تغيير رمز المدير</h3><input id="oc" type="password" placeholder="الرمز الحالي" style="margin-bottom:10px"><input id="nc" type="password" placeholder="الرمز الجديد (4 على الأقل)"><div class="row" style="margin-top:14px"><button onclick="changeCode()">تغيير</button></div></div>`);
}
function saveMailSettings(){ DB.mail={publicKey:$('#mailPublic').value.trim(),serviceId:$('#mailService').value.trim(),adminTemplate:$('#mailAdminTpl').value.trim(),studentTemplate:$('#mailStudentTpl').value.trim(),adminEmail:$('#mailAdmin').value.trim()}; save(); toast('تم حفظ إعدادات البريد'); }

async function changeCode(){
  const o = $('#oc').value, n = $('#nc').value;
  if(await hashOf(o) !== DB.adminHash) return toast('الرمز الحالي غلط');
  if(n.length < 4) return toast('الرمز الجديد قصير');
  DB.adminHash = await hashOf(n); save(); toast('تم تغيير الرمز');
}

/* ================= الطالب ================= */
function studentShell(body){
  return `<div class="topbar"><b>🎓 منصة الكورسات</b><button class="ghost sm" onclick="logout()">خروج</button></div>
    <main class="wrap"><div class="page">${body}</div></main>`;
}
function renderStudent(){
  const s = getStudent(SESSION.id);
  if(!s) return logout();
  const c = getCourse(s.courseId);
  $('#app').innerHTML = studentShell(`
    <h2 class="ph">أهلاً ${esc(s.name)} 👋</h2>
    ${c ? `<div class="card course-card">
        <div class="row"><span class="letter">${esc(c.letter)}</span>
          <div class="grow"><h3>${esc(c.name)}</h3><div class="muted small">${esc(c.desc||'')}</div></div>
          <span class="pill ${s.paid?'ok':'bad'}">${s.paid?'مفعّل':'غير مفعّل'}</span></div>
        ${s.paid ? '' : `<p class="muted">السعر ${c.price} ج.م — كلم المدير لتأكيد الدفع</p>`}
        <button style="margin-top:12px" onclick="ST.stab='lessons';VIEW='scourse';render()">فتح الكورس</button>
      </div>` : '<div class="card muted">مش مسجل في كورس</div>'}
    <div class="row"><button class="ghost" onclick="VIEW='sdm';render()">💬 رسالة للمدير</button></div>`);
}
function renderStudentCourse(){
  const s = getStudent(SESSION.id), cid = ST.courseId, c = getCourse(cid);
  if(!s || !c || s.courseId !== cid){ VIEW = 'student'; return render(); }
  const back = `<button class="ghost sm" onclick="VIEW='student';render()">← رجوع</button>`;
  if(!s.paid){
    $('#app').innerHTML = studentShell(`${back}<div class="card lock" style="margin-top:14px">
      <div class="lockic">🔒</div><h3>الكورس مقفول</h3>
      <p class="muted">بعد تأكيد دفع <b>${c.price} ج.م</b> من المدير هتفتح المحتوى والامتحانات والشات.</p></div>`);
    return;
  }
  const t = ST.stab || 'lessons';
  const tabs = [['lessons','🎬 المحتوى'],['exams','📝 الامتحانات'],['chat','💬 الشات']];
  const body = t === 'lessons' ? studentLessons(cid) : t === 'exams' ? studentExams(cid) : '<div class="card"><div id="chatBox"></div></div>';
  $('#app').innerHTML = studentShell(`${back}
    <h2 class="ph" style="margin-top:14px">${esc(c.name)}</h2>
    <div class="tabs">${tabs.map(([k,l]) => `<button class="tab ${t===k?'on':''}" onclick="ST.stab='${k}';render()">${l}</button>`).join('')}</div>${body}`);
  if(t === 'chat') startChat('c:' + cid, true);
  hydrate();
}
function studentLessons(cid){
  const ls = DB.lessons.filter(l => l.courseId === cid);
  if(!ls.length) return '<div class="card muted">لم يُضف المدير محتوى بعد</div>';
  return `<div class="grid wide">${ls.map((l,i) => {
    const p = DB.progress[SESSION.id + '|' + l.id];
    if(l.type === 'video') return `<div class="card" style="--d:${i*0.06}s"><h3>${esc(l.title)}</h3>
      <video data-file="${l.fileId}" data-lesson="${l.id}" controls preload="metadata"></video>
      <div class="bar"><div style="width:${p ? p.pct : 0}%"></div></div>
      <p class="muted small">${p ? `شاهدت ${fmtSec(p.sec)} (${p.pct}%)` : 'لم تبدأ المشاهدة بعد'}</p></div>`;
    if(l.type === 'file') return `<div class="card" style="--d:${i*0.06}s"><h3>${esc(l.title)}</h3>
      <a class="link-btn" data-file="${l.fileId}" download="${esc(l.fileName)}" style="display:inline-block;margin-top:8px;padding:9px 16px;border-radius:10px;background:linear-gradient(135deg,var(--acc),var(--acc2));color:#fff;text-decoration:none">⬇ تحميل ${esc(l.fileName)}</a></div>`;
    return `<div class="card" style="--d:${i*0.06}s"><h3>${esc(l.title)}</h3><div class="prewrap">${esc(l.text)}</div></div>`;
  }).join('')}</div>`;
}
async function hydrate(){
  for(const el of document.querySelectorAll('[data-file]')){
    const url = await fileURL(el.dataset.file);
    if(!url) continue;
    if(el.tagName === 'VIDEO'){ el.src = url; trackVideo(el, el.dataset.lesson, SESSION.id); }
    else el.href = url;
  }
}
function trackVideo(v, lid, sid){
  const key = sid + '|' + lid;
  let last = 0, w = DB.progress[key]?.sec || 0, lastSave = 0;
  const put = () => {
    const dur = Number.isFinite(v.duration) ? v.duration : (DB.progress[key]?.dur || 0);
    DB.progress[key] = {sec:Math.round(w), dur:Math.round(dur), pct:dur ? Math.min(100, Math.round(w / dur * 100)) : 0};
    save();
  };
  v.addEventListener('timeupdate', () => {
    const now = v.currentTime, d = now - last;
    if(d > 0 && d < 2) w += d;
    last = now;
    if(Date.now() - lastSave > 5000){ lastSave = Date.now(); put(); }
  });
  v.addEventListener('seeked', () => { last = v.currentTime; });
  v.addEventListener('pause', put);
  v.addEventListener('ended', put);
}
function studentExams(cid){
  const exs = DB.exams.filter(e => e.courseId === cid);
  if(!exs.length) return '<div class="card muted">لا توجد امتحانات</div>';
  return exs.map((ex,i) => {
    const g = DB.grades.find(x => x.studentId === SESSION.id && x.examId === ex.id);
    if(g) return `<div class="card" style="--d:${i*0.05}s"><h3>${esc(ex.title)}</h3><p>درجتك: <b style="font-size:22px">${g.score}</b> / ${g.max}</p></div>`;
    return `<div class="card" style="--d:${i*0.05}s"><h3>${esc(ex.title)}</h3>
      ${ex.questions.map((q,qi) => `<div style="margin:14px 0"><div>${qi+1}. ${esc(q.q)}</div>
        ${q.opts.map((o,j) => `<label style="display:flex;gap:8px;padding:6px;border-radius:8px;cursor:pointer"><input type="radio" name="q_${ex.id}_${qi}" value="${j}" style="width:auto"> ${esc(o)}</label>`).join('')}</div>`).join('')}
      <button onclick="submitExam('${ex.id}')">تسليم الامتحان</button></div>`;
  }).join('');
}
function submitExam(exId){
  const ex = DB.exams.find(e => e.id === exId);
  let score = 0; const missing = [];
  ex.questions.forEach((q,i) => {
    const r = document.querySelector(`input[name="q_${exId}_${i}"]:checked`);
    if(!r) missing.push(i + 1);
    else if(Number(r.value) === q.correct) score++;
  });
  if(missing.length && !confirm(`فيه أسئلة مش متجاوب عليها (${missing.join('، ')}). تسلم quand؟`)) return;
  DB.grades.push({id:uid(), studentId:SESSION.id, examId:exId, score, max:ex.questions.length, source:'auto', date:Date.now()});
  save(); toast('تم تسليم الامتحان'); render();
}
function renderStudentDM(){
  const s = getStudent(SESSION.id);
  if(!s) return logout();
  $('#app').innerHTML = studentShell(`<button class="ghost sm" onclick="VIEW='student';render()">← رجوع</button>
    <h2 class="ph" style="margin-top:14px">رسائل المدير</h2>
    <div class="card"><div id="chatBox"></div></div>`);
  startChat('d:' + s.id, true);
}

/* ================= الشات ================= */
function chatUI(channel, canSend){
  return `<div class="msgs" id="msgs"></div>
  ${canSend ? `<div class="row" style="margin-top:10px">
      <input id="chatTxt" class="grow" placeholder="اكتب رسالة..." onkeydown="if(event.key==='Enter')sendChat('${channel}')">
      <button class="ghost" onclick="$('#chatFile').click()">📎</button>
      <input type="file" id="chatFile" hidden accept="image/*,video/*,.pdf,.zip,.doc,.docx,.txt,.js,.py,.html,.css" onchange="pickChat(this)">
      <button onclick="sendChat('${channel}')">إرسال</button>
    </div><div id="pend" class="muted small" style="margin-top:6px"></div>` : ''}
  <div class="row" style="margin-top:12px"><button class="ghost sm" onclick="exportChat('${channel}')">⬇ تحميل الشات كملف ZIP</button></div>`;
}
function startChat(channel, canSend){
  $('#chatBox').innerHTML = chatUI(channel, canSend);
  drawChat(channel, true);
  TIMER = setInterval(() => drawChat(channel), 2500);
}
function pickChat(input){
  pendingFile = input.files[0] || null;
  $('#pend').textContent = pendingFile ? '📎 ' + pendingFile.name : '';
}
function senderName(){ return SESSION.role === 'admin' ? 'المدير' : (getStudent(SESSION.id)?.name || 'طالب'); }
async function sendChat(channel){
  const txt = $('#chatTxt').value.trim();
  if(!txt && !pendingFile) return;
  const m = {id:uid(), channel, role:SESSION.role, senderId:SESSION.id || 'admin', senderName:senderName(), text:txt, t:Date.now()};
  if(pendingFile){
    m.fileId = uid(); m.fileName = pendingFile.name; m.fileType = pendingFile.type || '';
    await putFile(m.fileId, pendingFile);
  }
  DB = load(); DB.messages.push(m); save();
  $('#chatTxt').value = ''; pendingFile = null; $('#pend').textContent = ''; $('#chatFile').value = '';
  drawChat(channel, true);
}
async function drawChat(channel, force){
  DB = load();
  const box = $('#msgs'); if(!box) return;
  const list = DB.messages.filter(m => m.channel === channel);
  const sig = list.length + ':' + (list[list.length-1]?.id || '');
  if(!force && box.dataset.sig === sig) return;
  box.dataset.sig = sig;
  const near = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
  let html = '';
  for(const m of list){
    const me = SESSION.role === m.role && (m.role === 'admin' || m.senderId === SESSION.id);
    let media = '';
    if(m.fileId){
      const url = await fileURL(m.fileId);
      if(url){
        if((m.fileType||'').startsWith('image/')) media = `<img src="${url}">`;
        else if((m.fileType||'').startsWith('video/')) media = `<video src="${url}" controls></video>`;
        else media = `<a href="${url}" download="${esc(m.fileName)}" style="color:#9fb4ff">📄 ${esc(m.fileName)}</a>`;
      }
    }
    html += `<div class="msg ${me?'me':''}"><div class="who">${esc(m.senderName)} • ${fmtDT(m.t)}</div>
      ${m.text ? `<div>${esc(m.text)}</div>` : ''}${media}</div>`;
  }
  box.innerHTML = html || '<p class="muted" style="margin:auto">لا توجد رسائل بعد</p>';
  if(near || force) box.scrollTop = box.scrollHeight;
}

/* ================= ZIP ================= */
const CRC_T = (() => { const t = new Uint32Array(256); for(let n = 0; n < 256; n++){ let c = n; for(let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u8){ let c = 0xFFFFFFFF; for(let i = 0; i < u8.length; i++) c = CRC_T[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function makeZip(entries){
  const enc = new TextEncoder(), parts = [], central = [];
  let offset = 0;
  for(const e of entries){
    const nameB = enc.encode(e.name), crc = crc32(e.data), size = e.data.length;
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true);
    lh.setUint16(8, 0, true); lh.setUint16(10, 0, true); lh.setUint16(12, 0x21, true);
    lh.setUint32(14, crc, true); lh.setUint32(18, size, true); lh.setUint32(22, size, true);
    lh.setUint16(26, nameB.length, true); lh.setUint16(28, 0, true);
    parts.push(new Uint8Array(lh.buffer), nameB, e.data);
    const cd = new DataView(new ArrayBuffer(46));
    cd.setUint32(0, 0x02014b50, true); cd.setUint16(4, 20, true); cd.setUint16(6, 20, true); cd.setUint16(8, 0x0800, true);
    cd.setUint16(10, 0, true); cd.setUint16(12, 0, true); cd.setUint16(14, 0x21, true);
    cd.setUint32(16, crc, true); cd.setUint32(20, size, true); cd.setUint32(24, size, true);
    cd.setUint16(28, nameB.length, true); cd.setUint16(30, 0, true); cd.setUint16(32, 0, true);
    cd.setUint16(34, 0, true); cd.setUint16(36, 0, true); cd.setUint32(38, 0, true); cd.setUint32(42, offset, true);
    central.push(new Uint8Array(cd.buffer), nameB);
    offset += 30 + nameB.length + size;
  }
  const cdSize = central.reduce((a, p) => a + p.length, 0);
  const eocd = new DataView(new ArrayBuffer(22));
  eocd.setUint32(0, 0x06054b50, true); eocd.setUint16(8, entries.length, true); eocd.setUint16(10, entries.length, true);
  eocd.setUint32(12, cdSize, true); eocd.setUint32(16, offset, true);
  return new Blob([...parts, ...central, new Uint8Array(eocd.buffer)], {type:'application/zip'});
}
async function exportChat(channel){
  DB = load();
  const list = DB.messages.filter(m => m.channel === channel);
  if(!list.length) return toast('مفيش رسائل في الشات ده');
  const entries = []; let txt = '', i = 0;
  for(const m of list){
    let line = `[${new Date(m.t).toLocaleString('ar-EG')}] ${m.senderName}: ${m.text || ''}`;
    if(m.fileId){
      const b = await getFile(m.fileId);
      if(b){
        i++;
        const name = `media/${String(i).padStart(3,'0')}_${(m.fileName || 'file').replace(/[\\/:*?"<>|]/g, '_')}`;
        entries.push({name, data: new Uint8Array(await b.arrayBuffer())});
        line += ` [مرفق: ${name}]`;
      }
    }
    txt += line + '\n';
  }
  entries.unshift({name:'chat.txt', data: new TextEncoder().encode('﻿' + txt)});
  download(makeZip(entries), 'chat-' + channel.replace(/:/g, '-') + '.zip');
}

/* ================= التشغيل ================= */
(async function init(){
  try { await openIDB(); } catch(e) { console.warn('IndexedDB unavailable', e); }
  if(SESSION?.role === 'admin') VIEW = 'courses';
  else if(SESSION?.role === 'student') VIEW = 'student';
  render();
})();
