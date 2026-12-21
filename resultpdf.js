// ===== The one-page results PDF attached to every parent email (Rabbi Greenfeld's spec, "Attachment 1") =====
// Layout follows "Parent email and results page - example.pdf" (paper design, Receipt page):
// header (logo, boy, darga, melamed, Hebrew date) · score circle + "X of Y sounds" + meaning · class box ·
// key to the marks · the test exactly as he read it with every mark · what to practice.
// Drawn in the page with the site's own layout (KV.html), photographed with html-to-image and put on one letter page with jsPDF.
(function(){
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const LIBS=['https://cdn.jsdelivr.net/npm/html-to-image@1.11.11/dist/html-to-image.js','https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js'];
let libs=null;
const loadLibs=()=>libs||(libs=Promise.all(LIBS.map(src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;
  s.onerror=()=>{libs=null;no(new Error('Could not load the PDF maker. Check the internet connection and try again.'));};document.head.append(s);}))));
const COL={green:['#16a34a','#e5f4e4','Green','Mastered.'],yellow:['#ca8a04','#fdf6d3','Yellow','Passed. Please practice the booklet pages attached.'],
  red:['#dc2626','#fbebeb','Red','Not yet. He will practice and read it again.']};
const NAVY=['#1e3a5f','#eef2f7'];
const mmss=s=>s?Math.floor(s/60)+':'+String(Math.round(s%60)).padStart(2,'0'):'';
const W=816,H=1056,PAD=40;
const css=document.createElement('style');css.textContent=`.kr-page .kh{font-family:'Frank Ruhl Libre','Times New Roman',serif;font-weight:700}
.kr-page .kv-part span,.kr-page .kv-key span{white-space:nowrap}
.kr-page table.kr-meta{border-collapse:collapse;width:auto;margin:0;background:none}.kr-page table.kr-meta td{border:none;padding:1px 0;background:none;white-space:nowrap}`;document.head.append(css);

// it = one email item from emails.js (test, klass, vars, prevRound, color)
function page(it){const t=it.test,v=it.vars,k=it.klass||{},rules=t.test==='rules',later=(t.round||1)>1;
  const c=rules?(t.rules_known===13?COL.green:COL.red):later?[NAVY[0],NAVY[1],'Progress',`Round ${'אבגד'[t.round-1]} of the grand test measures progress.`]:COL[t.color]||COL.red;
  const big=rules?`${t.rules_known}/13`:`${t.pct}%`;
  const line1=rules?`He knew <b>${t.rules_known} of the 13 rules</b>.`:`He read <b>${t.correct} of ${t.total}</b> sounds correctly.`;
  const meaning=rules?(t.rules_known===13?'Mastered.':'Please practice the rule pages attached.'):c[3];
  // class box
  let cls='';
  if(!rules){const all=(k.all||[]).filter(Boolean),fl=t.fluency;
    if(later){const prev=it.prevRound;cls=`<div style="font-size:15px">Fluency this round <b>${fl||'–'}</b> correct sounds a minute${prev?.fluency?` · last round ${prev.fluency}${fl?` (${fl-prev.fluency>=0?'+':''}${fl-prev.fluency})`:''}`:''}${k.fl?` · class average <b>${k.fl}</b>`:''}</div>`;}
    else cls=`<div style="font-size:15px">Fluency <b>${fl||'–'}</b> correct sounds a minute${k.fl?` · class average <b>${k.fl}</b>`:''}</div>`;
    const sub=[k.fl&&k.of&&!later?`${k.faster} of ${k.of} boys in his class read this darga more fluently`:'',t.secs?`reading time ${mmss(t.secs)}${k.secs?` (class average ${mmss(k.secs)})`:''}`:''].filter(Boolean).join(' · ');
    if(sub)cls+=`<div style="font-size:12.5px;color:#6b7280;margin-top:3px">${sub.charAt(0).toUpperCase()+sub.slice(1)}</div>`;
    if(k.fl&&all.length>=3&&fl){const lo=Math.min(...all,fl),hi=Math.max(...all,fl),pos=x=>hi>lo?(100*(x-lo)/(hi-lo)):50;
      cls+=`<div style="position:relative;height:30px;margin:14px 6px 0"><div style="position:absolute;left:0;right:0;top:9px;height:6px;border-radius:3px;background:linear-gradient(to right,#fde2e2,#fef3c7,#dcfce7)"></div>
        <div style="position:absolute;top:3px;left:calc(${pos(k.fl)}% - 1px);width:2px;height:18px;background:#374151"></div>
        <div style="position:absolute;top:2px;left:calc(${pos(fl)}% - 10px);width:20px;height:20px;border-radius:10px;background:#1e3a5f;border:3px solid #fff;box-shadow:0 0 0 1px #94a3b8"></div></div>
        <div style="display:flex;justify-content:space-between;font-size:12px;color:#6b7280;margin:0 2px"><span>slowest ${lo}</span><span>fastest ${hi}</span></div>`;}}
  else{const miss=KV.rulesOf(t.marks,t.edits).filter(x=>x.n<3);cls=`<div style="font-size:15px">${miss.length?`Rules to practice: <span dir="rtl" class="kh">${miss.map(x=>e(x.r.heb)).join(' · ')}</span>`:'Every rule right.'}</div>`;}
  // practice line
  const steps=[...new Set((t.practice||[]).filter(p=>p&&p.step).map(p=>p.step))];
  const bk=KV.booklet(t);
  const prac=rules?(t.rules_known<13?'The attached page for each rule he missed.':''):later?'':it.color==='green'?'':
    steps.length&&bk?`Booklet step${steps.length>1?'s':''} ${e(steps.join(', '))} of the attached <span class="kh" dir="rtl">${e(bk.name)}</span> booklet${bk.grand?', the nikud he missed most':''}.`:'The attached practice pages.';
  const darga=KV.title(t.test,t.round);
  return `<div class="kr-page" style="width:${W}px;height:${H}px;box-sizing:border-box;padding:${PAD}px ${PAD+4}px;background:#fff;color:#1f2937;font-family:Rubik,system-ui,sans-serif;display:flex;flex-direction:column;gap:14px;overflow:hidden">
  <div style="display:flex;align-items:center;gap:14px;padding-bottom:10px;border-bottom:2px solid #1e3a5f">
    <img src="pre1a-logo.png" alt="" style="width:62px;height:58px;object-fit:contain">
    <div style="flex:1;min-width:0"><div style="font-size:12px;letter-spacing:.08em;color:#64748b;font-weight:600;white-space:nowrap">KRIAH ASSESSMENT · RESULTS</div>
      <div class="kh" dir="rtl" style="font-size:24px;color:#1e3a5f;text-align:left">${e(v.hename||v.student)}</div></div>
    <table class="kr-meta" dir="rtl" style="font-size:15px">${[['דַּרְגָּא',darga],['מְלַמֵּד',v.melamed],['תַּאֲרִיךְ',v.hdate]].filter(r=>r[1]).map(([a,b])=>
      `<tr><td style="color:#64748b;padding-left:12px;font-size:13px" class="kh">${a}</td><td class="kh">${e(b)}</td></tr>`).join('')}</table>
  </div>
  <div style="display:flex;gap:14px">
    <div style="flex:1;background:${c[1]};border-radius:14px;padding:16px;display:flex;align-items:center;gap:16px">
      <div style="flex:none;width:92px;height:92px;border-radius:50%;border:7px solid ${c[0]};background:#fff;box-sizing:border-box;display:grid;place-items:center;font-weight:700;font-size:${big.length>4?22:26}px;color:#1f2937">${big}</div>
      <div><div style="font-weight:700;font-size:17px;color:${c[0]}">${c[2]}</div><div style="font-size:15px">${line1}</div><div style="font-size:14px;color:#374151;margin-top:2px">${meaning}</div></div></div>
    <div style="flex:1;background:#f1f5f9;border-radius:14px;padding:14px 16px">${cls}</div>
  </div>
  <div class="kr-test" style="flex:1;min-height:0;display:flex;flex-direction:column;align-items:center"><div class="kr-fit" style="width:${W-2*PAD-8}px">${KV.html(t.test,t.marks,t.edits)}</div></div>
  ${prac?`<div style="border:1.5px solid #c9d2de;border-radius:12px;padding:10px 16px;display:flex;gap:16px;align-items:center;font-size:14px"><b style="color:#1e3a5f;white-space:nowrap">To practice at home</b><span>${prac}</span></div>`:''}
</div>`;}

// Draw it off-screen, shrink the test to fit the page, and return the element
async function build(it){await KV.load();const host=document.createElement('div');host.style.cssText='position:fixed;left:-12000px;top:0;z-index:-1';
  host.innerHTML=page(it);document.body.append(host);const el=host.firstElementChild,box=el.querySelector('.kr-test'),fit=el.querySelector('.kr-fit');
  await document.fonts.ready;await Promise.all([...el.querySelectorAll('img')].map(i=>i.complete?0:new Promise(r=>{i.onload=i.onerror=r;})));
  for(let i=0;i<4&&fit.scrollHeight>box.clientHeight;i++)fit.style.width=Math.floor(fit.offsetWidth*box.clientHeight/fit.scrollHeight)+'px';
  return{host,el};}
// → base64 PDF (no data: prefix)
async function pdf(it){await loadLibs();const{host,el}=await build(it);
  try{const url=await window.htmlToImage.toJpeg(el,{quality:0.9,pixelRatio:2,backgroundColor:'#fff',width:W,height:H});
    const doc=new window.jspdf.jsPDF({unit:'pt',format:'letter'});doc.addImage(url,'JPEG',0,0,612,792);
    return doc.output('datauristring').split(',')[1];}
  finally{host.remove();}}
// For checking: open the PDF in a new tab
async function open(it){const b=await pdf(it),w=window.open('','_blank');if(!w)return;
  const bytes=Uint8Array.from(atob(b),ch=>ch.charCodeAt(0));w.location=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));}
window.KR={page,build,pdf,open};
})();
