// ===== New Kriah assessments (Rabbi Greenfeld's package, Dec 2026) =====
// The 13 dargas, the rules test (כְּלָלִים) and the grand-test rounds, built from assessments.json and the tablet designs.
// Replaces the old Test screen in this copy of the site. Results save to the tests_v2 table, so the live site's marks are never touched.
(function(){
const W=834;                                   // the designs are drawn for an 834px-wide portrait tablet
const HEB=['','א','ב','ג','ד','ה','ו','ז','ח','ט','י','יא','יב','יג'];
const RL=['א','ב','ג','ד'],RS=['end of year','+1 month','+2 months','+3 months'];
const GLYPH={CHAT:'\u05B2',K:'\u05B8',P:'\u05B7',T:'\u05B5',S:'\u05B6',SH:'\u05B0',CH:'\u05B9',HI:'\u05B4',KU:'\u05BB'};
const LOGO='pre1a-logo.png';
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
let A=null;                                     // assessments.json
let rec=null,chunks=[],blob=null,stream=null;              // recording: always on, playable by admins only
const S={test:'d1',round:1,marks:{},screen:'start',running:false,elapsed:0,startedAt:0,saved:false,cls:[],hist:[],holdN:1,passed:new Set()};
const isRules=()=>S.test==='rules';
const T=()=>A.tests['d'+String(+S.test.slice(1)).padStart(2,'0')];
const heName=t=>String(t.name).replace(/[A-Za-z][A-Za-z ]*\(?|\)/g,'').trim();
const secs=()=>S.running?S.elapsed+(Date.now()-S.startedAt)/1000:S.elapsed;
const clock=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
const touched=()=>Object.keys(S.marks).length>0||S.elapsed>0||S.running;

// ---------- page furniture: hide the old test, add the new one ----------
const css=document.createElement('style');css.textContent=`
#v-test #t-type,#v-test label[for=t-type],#t-darga-box,#t-passage-box,#t-level-info,#t-custom-box,#t-card{display:none!important}
.ka-row{display:flex;flex-wrap:wrap;gap:10px 14px;align-items:flex-end;margin-top:10px}
.ka-wrap{position:relative;overflow:hidden;margin:0 auto;max-width:${W}px;border-radius:18px;box-shadow:0 1px 3px rgba(0,0,0,.08)}
.ka-stage{width:${W}px;transform-origin:top left;position:absolute;top:0;left:0}
.ka-wrap.fs{position:fixed;inset:0;max-width:none;border-radius:0;z-index:60;background:#f4f6f9;box-shadow:none}
.ka{direction:rtl;position:relative;box-sizing:border-box;padding:22px 26px;display:flex;flex-direction:column;gap:14px;background:#f4f6f9;-webkit-user-select:none;user-select:none;min-height:1194px}
.ka *{box-sizing:border-box}
.ka .he{font-family:'Frank Ruhl Libre',serif;font-weight:700;color:#111827}
.ka .en{font-family:Inter,Rubik,system-ui,sans-serif;color:#1f2937}
.ka button{font:inherit;cursor:pointer}
.ka .zone{position:absolute;left:0;right:0;cursor:pointer;touch-action:manipulation}
.ka-bar{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin:10px auto 0;max-width:${W}px}
.ka-wrap.fs+.ka-bar{position:fixed;bottom:10px;left:10px;right:10px;z-index:61;max-width:none}
#ka-ask{border:1px solid var(--line);border-radius:18px;padding:22px;max-width:380px;background:var(--card);color:var(--ink);text-align:center}
#ka-ask::backdrop{background:rgba(0,0,0,.45)}
#ka-ask .rec-row{flex-direction:column;align-items:stretch}#ka-ask .btn{min-height:46px}
@font-face{font-family:x}`;document.head.appendChild(css);
const fontLink=document.createElement('link');fontLink.rel='stylesheet';
fontLink.href='https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap';document.head.appendChild(fontLink);

const setup=$('v-test').querySelector('.card');
const row=document.createElement('div');row.className='ka-row';
row.innerHTML=`<div><label class="f" for="ka-test">Test</label><select id="ka-test"></select></div>
  <div id="ka-round-box" hidden><label class="f" for="ka-round">Round (פַּעַם)</label><select id="ka-round">${RL.map((r,i)=>`<option value="${i+1}">${r} · ${RS[i]}</option>`).join('')}</select></div>
  <p class="muted" id="ka-info" style="margin:0 0 6px"></p>`;
setup.appendChild(row);
const wrap=document.createElement('div');wrap.className='ka-wrap';wrap.innerHTML='<div class="ka-stage" id="ka-stage"></div>';
$('t-card').after(wrap);
const bar=document.createElement('div');bar.className='ka-bar';
bar.innerHTML=`<button class="btn" id="ka-full" type="button">Full screen</button><button class="btn" id="ka-print" type="button">Print paper test</button><span class="muted" id="ka-note"></span><button class="btn" id="ka-na" type="button" title="Not tested / could not be tested (absent, refused…). It never passes the darga.">NA</button><button class="btn" id="ka-next" type="button">Next student ›</button>`;
wrap.after(bar);
const ask=document.createElement('dialog');ask.id='ka-ask';
ask.innerHTML=`<h3 style="margin:0 0 6px">Save this test?</h3><p class="muted" style="margin:0 0 12px" id="ka-ask-who"></p>
  <div class="rec-row"><button class="btn primary" id="ka-a-save" type="button">See results to save</button>
  <button class="btn no" id="ka-a-skip" type="button">Don't save, next student</button><button class="btn" id="ka-a-back" type="button">Go back</button></div>`;
document.body.appendChild(ask);
const stage=$('ka-stage');

// ---------- scaling: the 834px design scales to the screen ----------
function fit(){const fs=wrap.classList.contains('fs');const k=stage.firstElementChild;if(!k)return;
  const h=k.offsetHeight;let s=Math.min(1,(fs?innerWidth:wrap.clientWidth)/W);
  if(fs)s=Math.min(innerWidth/W,(innerHeight-70)/h);
  stage.style.transform=`scale(${s})`;stage.style.left=fs?Math.max(0,(innerWidth-W*s)/2)+'px':'0';
  if(!fs)wrap.style.height=Math.ceil(h*s)+'px';else wrap.style.height='';}
addEventListener('resize',fit);
// The test is first drawn while the sign-in page still hides it (width 0), so size it again once it shows
let lastW=0;new ResizeObserver(()=>{const w=wrap.clientWidth;if(w!==lastW){lastW=w;if(w)requestAnimationFrame(fit);}}).observe(wrap);
$('ka-full').onclick=()=>{const on=!wrap.classList.contains('fs');wrap.classList.toggle('fs',on);document.body.classList.toggle('focus-lock',on);
  $('ka-full').textContent=on?'Exit full screen':'Full screen';
  if(on){try{document.documentElement.requestFullscreen?.().catch(()=>{});}catch{}}else if(document.fullscreenElement)document.exitFullscreen?.();
  requestAnimationFrame(fit);setTimeout(fit,350);};
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&wrap.classList.contains('fs'))$('ka-full').click();});

// ---------- marking: single tap after 280ms, double tap = skip ----------
let pending=null;
function toggle(id,key){const cur=Object.assign({l:false,n:false,m:false},S.marks[id]||{});cur[key]=!cur[key];
  if(key==='m'&&cur.m){cur.l=false;cur.n=false;}if(key!=='m'&&cur[key])cur.m=false;
  if(!cur.l&&!cur.n&&!cur.m)delete S.marks[id];else S.marks[id]=cur;S.saved=false;draw();}
function setRuleMark(id,v){if(S.marks[id]===v)delete S.marks[id];else S.marks[id]=v;S.saved=false;draw();}
function tap(id,key){const rules=isRules();
  if(pending&&pending.id===id){clearTimeout(pending.t);pending=null;rules?setRuleMark(id,'m'):toggle(id,'m');return;}
  if(pending){clearTimeout(pending.t);const p=pending;pending=null;rules?setRuleMark(p.id,'x'):toggle(p.id,p.key);}
  pending={id,key,t:setTimeout(()=>{pending=null;rules?setRuleMark(id,'x'):toggle(id,key);},280)};}
stage.addEventListener('click',ev=>{const z=ev.target.closest('[data-z]');
  if(z){if(S.screen!=='test')return;const[id,key]=z.dataset.z.split('|');tap(id,key);return;}
  const b=ev.target.closest('[data-act]');if(b)ACT[b.dataset.act]?.(b);});
const ACT={
  async begin(){if(S.screen!=='start')return;const ok=await startRec();
    if(!ok){msg('The microphone is off, so the test cannot start. Allow the microphone for this site (iPad: Settings → Safari → Microphone → Allow), then press play again.');return;}
    msg('');S.screen='test';S.running=true;S.startedAt=Date.now();draw();},
  timer(){if(S.screen==='start')return;if(S.running){S.elapsed=secs();S.running=false;if(rec?.state==='recording')rec.pause();}else{if(!rec||rec.state==='inactive'){msg('Recording stopped. Press נִקּוּי and start again to re-test.');return;}rec.resume();S.running=true;S.startedAt=Date.now();}draw();},
  finish(){if(S.running){S.elapsed=secs();S.running=false;}stopRec();S.screen='res';draw();loadClass();},
  back(){S.screen='test';draw();},
  reset(){S.marks={};S.elapsed=0;S.running=false;S.screen='start';S.saved=false;dropRec();draw();},
  save(){save();},
};
setInterval(()=>{if(S.running){const c=stage.querySelector('#ka-clock');if(c)c.textContent=clock(secs());}},500);

// ---------- recording ----------
async function startRec(){dropRec();try{stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});}catch{stream=null;}
  if(!stream||typeof MediaRecorder==='undefined'){stream?.getTracks().forEach(t=>t.stop());stream=null;return false;}
  chunks=[];rec=new MediaRecorder(stream);rec.ondataavailable=ev=>ev.data.size&&chunks.push(ev.data);
  rec.onstop=()=>{blob=chunks.length?new Blob(chunks,{type:rec?.mimeType||'audio/webm'}):null;stream?.getTracks().forEach(t=>t.stop());stream=null;};rec.start();return true;}
function stopRec(){if(rec&&rec.state!=='inactive')rec.stop();}
function dropRec(){if(rec&&rec.state!=='inactive'){rec.onstop=null;rec.stop();}stream?.getTracks().forEach(t=>t.stop());stream=null;rec=null;chunks=[];blob=null;}
const recDone=async()=>{for(let i=0;i<30&&rec&&rec.state!=='inactive';i++)await new Promise(r=>setTimeout(r,100));for(let i=0;i<10&&rec&&!blob&&chunks.length;i++)await new Promise(r=>setTimeout(r,100));};

// ---------- scoring (same rules as the tablet design) ----------
function itemState(it){let total=0,ok=0;it.units.forEach((u,i)=>{if(u.kind==='silent')return;total++;const mk=S.marks[it.n+'-'+i];if(!mk)ok++;});return{total,ok};}
function score(){const t=T(),C=t.cfg,s=secs();
  const PARTS=[['A','א',C.cols[0]],['B','ב',C.cols[1]],['C','ג',C.cols[2]],['D','ד',C.cols[3]??4]].filter(([p])=>t.items.some(x=>x.part===p));
  let tot=0,ok=0,itemsOk=0,aItemsOk=0;const partRows=[];
  const parts=PARTS.map(([p,badge,cols])=>{const its=t.items.filter(x=>x.part===p);let pt=0,po=0;
    const items=its.map(it=>{const st=itemState(it);pt+=st.total;po+=st.ok;if(st.ok===st.total){itemsOk++;if(p==='A')aItemsOk++;}return{it,bad:st.ok<st.total};});
    tot+=pt;ok+=po;partRows.push({badge,po,pt});return{badge,cols,items};});
  // Dec 22: the same printed letter wrong only in the letter (top tap) 3+ times counts at most twice (grouped by base,
  // so shin and sin are one letter). Nikud mistakes, skips and units with both mistakes always count. Raw marks are saved unchanged.
  const lonly={};t.items.forEach(it=>it.units.forEach((u,i)=>{const mk=S.marks[it.n+'-'+i]||{};if(u.kind!=='silent'&&mk.l&&!mk.n&&!mk.m){const b=u.base||(u.t.match(/[\u05D0-\u05EA]/)||[''])[0];lonly[b]=(lonly[b]||0)+1;}}));
  let forgiven=0;for(const k in lonly)forgiven+=Math.max(0,lonly[k]-2);ok+=forgiven;
  const acc=tot?ok/tot:0;
  let color='red';if(acc>=.95&&aItemsOk>=C.aMin)color='green';else if(acc>=.85)color='yellow';
  const navy=!!C.rounds&&S.round>1;
  const le={},ne={};let skips=0,lTot=0,lOk=0,nTot=0,nOk=0;const confused={},pErr={A:0,B:0,C:0,D:0};
  t.items.forEach(it=>it.units.forEach((u,i)=>{const mk=S.marks[it.n+'-'+i]||{};
    if(u.kind!=='silent'){lTot++;if(!mk.l&&!mk.m)lOk++;}
    if(u.kind==='cv'&&u.v){nTot++;if(!mk.n&&!mk.m)nOk++;}
    if(mk.l)le[u.base]=(le[u.base]||0)+1;if(mk.n&&u.v)ne[u.v]=(ne[u.v]||0)+1;if(mk.m)skips++;
    if(mk.l||mk.n||mk.m)pErr[it.part]++;
    if(it.part===C.mixPart&&mk.n&&u.v&&u.v!==C.NEW)confused[u.v]=1;}));
  const practice=[];
  C.rules.forEach(r=>{if(r.part===C.mixPart&&C.confused)Object.keys(confused).forEach(v=>practice.push({step:C.confused,g:'ב'+GLYPH[C.NEW]+'  ב'+GLYPH[v]}));
    if(pErr[r.part]>=r.min)practice.push({step:r.step,g:r.g});});
  const fl=s>5?Math.round(ok/(s/60)):0;
  return{t,C,parts,partRows,tot,ok,itemsOk,acc,lonly,forgiven,pct:Math.round(acc*100),color,navy,le,ne,skips,
    lPct:lTot?Math.round(100*lOk/lTot):null,nPct:nTot?Math.round(100*nOk/nTot):null,practice,fl,secs:s};}
function rulesScore(){const R=A.rules.rules;let known=0;
  const per=R.map((r,ri)=>{const oks=r.items.map((it,ii)=>it.every((w,wi)=>w.segments.every((sg,si)=>!sg.rule||!S.marks[`${ri}-${ii}-${wi}-${si}`])));
    const n=oks.filter(Boolean).length;if(n===3)known++;return{r,oks,n};});
  return{per,known};}
const COL={green:['#16a34a','#e5f4e4'],yellow:['#eab308','#fdf6d3'],red:['#dc2626','#fbebeb'],navy:['#1e3a5f','#eef2f7']};

// ---------- drawing ----------
const legend=(hasNikud,big)=>`<div style="display:flex;gap:18px;align-items:center;justify-content:center">
  <span style="display:inline-flex;align-items:center;gap:6px"><span class="he" style="font-size:${big?24:22}px;line-height:1;padding:0 6px;border-radius:6px;background:linear-gradient(to bottom,rgba(249,115,22,.35) 0 50%,transparent 50%);color:#c2410c">בֶ</span><span class="he" style="font-size:${big?16:15}px;color:#374151">אוֹת</span></span>
  ${hasNikud?`<span style="display:inline-flex;align-items:center;gap:6px"><span class="he" style="font-size:${big?24:22}px;line-height:1;padding:0 6px;border-radius:6px;background:linear-gradient(to bottom,transparent 0 50%,rgba(59,130,246,.32) 50%)">בֶ</span><span class="he" style="font-size:${big?16:15}px;color:#374151">נְקוּדָה</span></span>`:''}
  <span style="display:inline-flex;align-items:center;gap:6px"><span class="he" style="font-size:${big?24:22}px;line-height:1;padding:0 6px;border-radius:6px;background:#e5e7eb;opacity:.55;outline:1.5px dashed #6b7280">בֶ</span><span class="he" style="font-size:${big?16:15}px;color:#374151">דִלוּג</span><span class="en" style="font-size:12px;font-weight:700;color:#6b7280;border:1.5px solid #9ca3af;border-radius:6px;padding:0 5px;direction:ltr">×2</span></span></div>`;
// Training (no student): recorded for the AI only, never a boy's mark (status 'training', never approved or emailed)
const isTraining=()=>$('t-student').value==='training';
const who=()=>{const o=$('t-student').selectedOptions[0];return o&&o.value?(o.value==='training'?'אימון (Training)':o.text):'';};
function head(dargaHe,name){return `<div style="display:flex;align-items:center;gap:14px;background:#fff;border-radius:16px;padding:10px 16px;box-shadow:0 1px 2px rgba(0,0,0,.06)">
  <img src="${LOGO}" alt="Oholei Torah Pre-1A" style="width:58px;height:54px;object-fit:contain">
  <div style="flex:1;display:flex;flex-direction:column"><span class="he" style="font-size:15px;color:#6b7280">${e(dargaHe)}</span><span class="he" style="font-size:28px;color:#1e3a5f;line-height:1.2">${e(name)}</span></div>
  <div style="display:flex;align-items:center;gap:8px;border:1.5px solid #c9d2de;border-radius:10px;padding:8px 12px;min-width:170px"><span class="he" style="font-size:16px">שֵׁם</span><span class="he" style="font-size:18px;color:#1e3a5f;flex:1">${e(who())||'—'}</span></div>
  ${!isRules()&&T().cfg.rounds?`<div style="display:flex;align-items:center;gap:3px;background:#eef2f7;border-radius:10px;padding:4px 8px"><span class="he" style="font-size:14px;color:#6b7280">פַּעַם</span><select data-round aria-label="Round" ${S.screen==='start'?'':'disabled'} class="he" style="font:700 17px 'Frank Ruhl Libre',serif;color:#fff;background:#1e3a5f;border:none;border-radius:8px;padding:2px 6px;cursor:pointer">${RL.map((r,i)=>`<option value="${i+1}"${S.round===i+1?' selected':''}>${r}</option>`).join('')}</select></div>`:''}
  <div style="display:flex;align-items:center;gap:10px;background:#1e3a5f;border-radius:12px;padding:6px 8px 6px 14px">
    <span class="en" id="ka-clock" style="font-size:22px;font-weight:700;color:#fff;min-width:62px;text-align:center;direction:ltr">${clock(secs())}</span>
    <button data-act="timer" aria-label="Start or stop the timer" style="width:44px;height:44px;border-radius:10px;border:none;background:#fff;display:flex;align-items:center;justify-content:center">${S.running?'<svg width="18" height="18" viewBox="0 0 24 24" fill="#b91c1c"><rect x="5" y="5" width="14" height="14" rx="2"/></svg>':'<svg width="18" height="18" viewBox="0 0 24 24" fill="#15803d"><path d="M7 4l13 8-13 8z"/></svg>'}</button></div></div>`;}
function startLayer(dargaHe,name,chips,hasNikud){return `<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;z-index:5;background:radial-gradient(120% 80% at 50% 0%,rgba(42,82,134,.80) 0%,rgba(30,58,95,.84) 55%,rgba(21,43,71,.90) 100%);color:#fff">
  <div style="display:flex;flex-direction:column;align-items:center;gap:28px;width:100%;max-width:640px;padding:0 40px">
  <div style="background:#fff;border-radius:30px;padding:20px 26px;box-shadow:0 10px 30px rgba(0,0,0,.25)"><img src="${LOGO}" alt="Oholei Torah Pre-1A" style="display:block;width:150px;height:140px;object-fit:contain"></div>
  <div style="width:70px;height:3px;border-radius:2px;background:#d4b04c"></div>
  <div style="display:flex;flex-direction:column;align-items:center;gap:2px"><span class="he" style="font-size:28px;color:#c9d8ec;line-height:1.2">${e(dargaHe)}</span><span class="he" style="font-size:80px;color:#fff;line-height:1.15;text-align:center">${e(name)}</span></div>
  <div style="display:flex;align-items:center;gap:10px;background:rgba(255,255,255,.10);border:1.5px solid rgba(255,255,255,.28);border-radius:14px;padding:10px 18px;min-width:270px;justify-content:center"><span class="he" style="font-size:17px;color:#c9d8ec">שֵׁם</span><span class="he" style="font-size:23px;color:#fff">${e(who())||'בחר תלמיד'}</span></div>
  <div style="display:flex;gap:10px">${chips.map(c=>`<span style="display:inline-flex;align-items:center;gap:8px;background:rgba(255,255,255,.10);border-radius:999px;padding:6px 14px 6px 8px"><span class="he" style="display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:14px;background:rgba(255,255,255,.18);color:#fff;font-size:16px">${e(c[0])}</span><span class="en" style="font-size:16px;color:#e2ebf6">${e(c[1])}</span></span>`).join('')}</div>
  <button data-act="begin" aria-label="Start: the timer starts" ${who()?'':'disabled'} style="margin-top:6px;width:150px;height:150px;border-radius:75px;border:none;background:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 14px rgba(255,255,255,.12),0 0 0 30px rgba(255,255,255,.06),0 12px 30px rgba(0,0,0,.3);${who()?'':'opacity:.5;cursor:not-allowed'}"><svg width="62" height="62" viewBox="0 0 24 24" fill="#1e3a5f" style="margin-left:8px"><path d="M7 4l13 8-13 8z"/></svg></button>
  <div style="display:flex;flex-direction:column;align-items:center;gap:8px;margin-top:14px"><span class="he" style="font-size:32px;color:#fff">הַתְחָלָה</span><span class="he" style="font-size:18px;color:#c9d8ec">${who()?'הַשָּׁעוֹן וְהַהַקְלָטָה מַתְחִילִים בִּלְחִיצָה':'בחרו תלמיד למעלה'}</span></div></div>
  <div style="position:absolute;bottom:34px;background:#fff;border-radius:999px;padding:8px 22px">${legend(hasNikud,false)}</div></div>`;}
function unitHtml(it,u,i,fs,lh){const id=it.n+'-'+i,mk=S.marks[id]||{};let bg='transparent';
  if(mk.l&&mk.n)bg='linear-gradient(to bottom,rgba(249,115,22,.35) 0 50%,rgba(59,130,246,.32) 50%)';else if(mk.l)bg='linear-gradient(to bottom,rgba(249,115,22,.35) 0 50%,transparent 50%)';
  else if(mk.n)bg='linear-gradient(to bottom,transparent 0 50%,rgba(59,130,246,.32) 50%)';else if(mk.m)bg='#e5e7eb';
  const color=u.kind==='silent'?'#9ca3af':mk.l?'#c2410c':'#111827';
  const zones=u.kind==='silent'?'':u.kind==='cv'?`<span class="zone" style="top:0;bottom:50%" data-z="${id}|l"></span><span class="zone" style="top:50%;bottom:0" data-z="${id}|n"></span>`:`<span class="zone" style="top:0;bottom:0" data-z="${id}|l"></span>`;
  return `<span style="position:relative;display:inline-block;padding:0 1px;border-radius:6px;background:${bg};${mk.m?'outline:1.5px dashed #6b7280;':''}"><span class="he" style="display:block;font-size:${fs}px;line-height:${lh};color:${color};${mk.m?'opacity:.45;':''}">${e(u.t)}</span>${zones}</span>`;}
function drawDarga(){const R=score(),t=R.t,C=R.C,dh='דַרְגָא '+t.darga_heb,nm=heName(t);
  const [col,soft]=COL[R.navy?'navy':R.color];
  let h=`<div class="ka">`;
  if(S.screen==='start')h+=startLayer(dh,nm,R.parts.map(p=>[p.badge,String(p.items.length)]),C.hasNikud);
  h+=head(dh,nm);
  if(S.screen!=='res'){
    h+=legend(C.hasNikud,true);
    for(const p of R.parts){const grid=p.cols===0?'grid-template-columns:repeat(60,minmax(0,1fr))':`grid-template-columns:repeat(${p.cols},minmax(0,1fr))`;
      h+=`<div style="display:flex;flex-direction:column;gap:8px"><span class="he" style="color:#cdd4de;font-size:24px;line-height:1">${p.badge}</span><div style="display:grid;${grid};gap:8px">`+
        p.items.map(({it,bad})=>`<div style="position:relative;display:flex;align-items:center;justify-content:center;background:#fff;border:1.5px solid ${bad?'#f97316':'#d5dbe4'};border-radius:12px;padding:${C.pad}${it.span?';grid-column:span '+it.span:''}"><div style="display:flex;justify-content:center;align-items:center;direction:rtl">${it.units.map((u,i)=>unitHtml(it,u,i,C.fs,C.lh)).join('')}</div></div>`).join('')+`</div></div>`;}
    h+=`<div style="margin-top:auto;display:flex;align-items:center;gap:14px;background:#fff;border-radius:16px;padding:12px 16px;box-shadow:0 1px 2px rgba(0,0,0,.06)">
      <span style="width:22px;height:22px;border-radius:11px;background:${col}"></span><span class="en" style="font-size:26px;font-weight:700;color:#1e3a5f;direction:ltr">${R.pct}%</span><span class="en" style="font-size:15px;color:#4b5563;direction:ltr">${R.ok} / ${R.tot}</span><span style="flex:1"></span>
      <button data-act="reset" style="height:48px;padding:0 18px;border-radius:12px;border:1.5px solid #c9d2de;background:#fff"><span class="he" style="font-size:18px;color:#374151">נִקּוּי</span></button>
      <button data-act="finish" style="height:48px;padding:0 26px;border-radius:12px;border:none;background:#1e3a5f"><span class="he" style="font-size:20px;color:#fff">סִיּוּם</span></button></div>`;
  }else h+=resultsDarga(R,col,soft);
  return h+'</div>';}
function chip(bg,fg,t,c){return `<span style="display:inline-flex;align-items:center;gap:4px;background:${bg};border-radius:8px;padding:2px 10px"><span class="he" style="font-size:26px">${e(t)}</span><span class="en" style="font-size:13px;color:${fg}">×${c}</span></span>`;}
function resultsDarga(R,col,soft){const C=R.C,ico=(d)=>`<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#1e3a5f" stroke-width="2" stroke-linecap="round">${d}</svg>`;
  let h=`<div style="display:flex;gap:14px"><div style="flex:0 0 280px;display:flex;flex-direction:column;align-items:center;gap:10px;background:#fff;border-radius:18px;padding:22px 16px">
    <div style="width:170px;height:170px;border-radius:85px;display:flex;align-items:center;justify-content:center;background:${soft};border:10px solid ${col}"><span class="en" style="font-size:46px;font-weight:700;color:#1e3a5f;direction:ltr">${R.pct}%</span></div>
    <span class="en" style="font-size:17px;color:#374151;direction:ltr">${R.ok} / ${R.tot} sounds</span>${C.bySound?'':`<span class="en" style="font-size:15px;color:#6b7280;direction:ltr">${R.itemsOk} / ${C.nItems} items</span>`}
    <div style="display:flex;gap:18px;margin-top:6px"><div style="display:flex;flex-direction:column;align-items:center">${ico('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>')}<span class="en" style="font-size:18px;font-weight:700;direction:ltr">${clock(R.secs)}</span></div>
    <div style="display:flex;flex-direction:column;align-items:center">${ico('<path d="M4 18a8 8 0 1 1 16 0"/><path d="M12 18l4-6"/>')}<span class="en" style="font-size:18px;font-weight:700;direction:ltr">${R.fl?R.fl+'/min':'–'}</span></div></div>${window.KS&&!S.saved?(()=>{const c=KS.chips({test:S.test,round:S.round,fluency:R.fl,color:R.navy?null:R.color});return c?`<div style="display:flex;flex-direction:column;gap:4px;align-items:center;font-size:15px;margin-top:4px">${c.split('</span> ').join('</span><br>')}</div>`:'';})():''}</div>
    <div style="flex:1;display:flex;flex-direction:column;gap:10px">${R.partRows.map(r=>`<div style="display:flex;align-items:center;gap:10px;background:#fff;border-radius:14px;padding:12px 14px"><span class="he" style="min-width:30px;color:#cdd4de;font-size:24px;line-height:1">${r.badge}</span><div style="flex:1;height:12px;border-radius:6px;background:#e5e7eb;overflow:hidden"><div style="width:${r.pt?Math.round(100*r.po/r.pt):0}%;height:100%;background:#1e3a5f;border-radius:6px"></div></div><span class="en" style="font-size:17px;font-weight:700;color:#1e3a5f;min-width:60px;text-align:left;direction:ltr">${r.po} / ${r.pt}</span></div>`).join('')}</div></div>
  <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px">
    <div style="background:#fff;border-radius:16px;padding:14px;display:flex;flex-direction:column;gap:10px"><div style="display:flex;justify-content:space-between;align-items:baseline"><span class="he" style="font-size:18px;color:#c2410c">אוֹתִיּוֹת</span><span class="en" style="font-size:24px;font-weight:700;color:#c2410c;direction:ltr">${R.lPct??'–'}%</span></div><div style="display:flex;flex-wrap:wrap;gap:8px">${Object.entries(R.le).map(([k,c])=>chip('#fff1e6','#9a3412',k,(R.lonly[k]||0)>2?`${c} (counted 2)`:c)).join('')}</div>${R.forgiven?`<div class="en" style="font-size:12px;color:#9a3412">Repeated letter mistakes counted at most twice: ${R.forgiven} not counted again</div>`:''}</div>
    <div style="background:#fff;border-radius:16px;padding:14px;display:flex;flex-direction:column;gap:10px"><div style="display:flex;justify-content:space-between;align-items:baseline"><span class="he" style="font-size:18px;color:#1d4ed8">נְקוּדוֹת</span><span class="en" style="font-size:24px;font-weight:700;color:#1d4ed8;direction:ltr">${R.nPct==null?'–':R.nPct+'%'}</span></div><div style="display:flex;flex-wrap:wrap;gap:8px">${Object.entries(R.ne).map(([k,c])=>chip('#eaf1ff','#1e40af','ב'+GLYPH[k],c)).join('')}</div></div>
    <div style="background:#fff;border-radius:16px;padding:14px;display:flex;flex-direction:column;gap:10px"><span class="he" style="font-size:18px;color:#4b5563">דִלּוּג</span><span class="en" style="font-size:30px;font-weight:700;color:#4b5563">${R.skips}</span></div></div>
  <div style="background:#fff;border-radius:16px;padding:14px 16px;display:flex;flex-direction:column;gap:10px"><div style="display:flex;align-items:center;gap:8px">${ico('<path d="M4 19V5a2 2 0 0 1 2-2h12v18H6a2 2 0 0 1-2-2z"/><path d="M8 7h6M8 11h6"/>')}<span class="he" style="font-size:18px;color:#1e3a5f">תִּרְגּוּל</span><span style="flex:1"></span>${(b=>b?`<a class="en" href="${b.file}" target="_blank" rel="noopener" style="font-size:14px;color:#1e3a5f">${b.grand?`<span class="he">${e(b.name)}</span> booklet, the nikud he missed most (PDF)`:'Practice pages for this darga (PDF)'}</a>`:'')(R.practice.length?KV.booklet({test:S.test,round:S.test==='d13'?S.round:1,marks:S.marks,edits:window.KE?KE.forTest(S.test):null,color:R.color}):null)}</div>
    <div style="display:flex;flex-wrap:wrap;gap:10px">${R.practice.length?R.practice.map(p=>`<a ${(h=>h?`href="${h}" target="_blank" rel="noopener"`:'')(KV.stepLink({test:S.test,round:S.test==='d13'?S.round:1,marks:S.marks,edits:window.KE?KE.forTest(S.test):null,color:R.color},p.step))} style="display:inline-flex;align-items:center;gap:8px;border:1.5px solid #c9d2de;border-radius:12px;padding:6px 12px;color:inherit;text-decoration:none"><span class="en" style="display:inline-flex;align-items:center;justify-content:center;min-width:26px;height:26px;padding:0 6px;border-radius:13px;background:#1e3a5f;color:#fff;font-size:14px;font-weight:700;direction:ltr">${e(p.step)}</span><span class="he" style="font-size:24px">${e(p.g)}</span></a>`).join(''):'<span class="en" style="color:#6b7280">Nothing extra to practice.</span>'}</div></div>`;
  h+=classCard(R.fl)+progressCard(R.fl);
  h+=`<div style="margin-top:auto;display:flex;gap:12px;align-items:center">
    <button data-act="back" style="height:52px;padding:0 22px;border-radius:12px;border:1.5px solid #c9d2de;background:#fff"><span class="he" style="font-size:19px;color:#374151">חֲזָרָה</span></button>
    <button data-act="save" ${S.saved||!who()?'disabled':''} style="height:52px;padding:0 30px;border-radius:12px;border:none;background:${S.saved?'#6b7280':'#15803d'}"><span class="he" style="font-size:20px;color:#fff">${S.saved?'נִשְׁמַר ✓':'שְׁמִירָה'}</span></button>
    <span class="en" style="font-size:14px;color:#6b7280">${S.saved?'Saved. Waiting for approval before any parent email.':''}</span></div>`;
  return h;}
function classCard(fl){const cls=S.cls;if(!(fl>0&&cls.length>=2))return '';
  const all=cls.concat([fl]),mn=Math.min(...all),mx=Math.max(...all),sp=Math.max(1,mx-mn),avg=Math.round(all.reduce((a,b)=>a+b,0)/all.length),rank=1+cls.filter(v=>v>fl).length;
  const pos=v=>(100*(v-mn)/sp).toFixed(1);
  return `<div style="background:#fff;border-radius:16px;padding:14px 16px;display:flex;flex-direction:column;gap:12px"><span class="he" style="font-size:18px;color:#1e3a5f">שֶׁטֶף · בְּהַשְׁוָאָה לַכִּתָּה</span>
   <div style="display:flex;align-items:baseline;gap:26px"><div style="display:flex;flex-direction:column"><span class="en" style="font-size:30px;font-weight:700;color:#1e3a5f;direction:ltr">${fl}/min</span><span class="he" style="font-size:15px;color:#6b7280">שֶׁלּוֹ</span></div>
   <div style="display:flex;flex-direction:column"><span class="en" style="font-size:30px;font-weight:700;color:#6b7280;direction:ltr">${avg}/min</span><span class="he" style="font-size:15px;color:#6b7280">מְמֻצָּע הַכִּתָּה</span></div>
   <div style="display:flex;flex-direction:column"><span class="en" style="font-size:30px;font-weight:700;color:#1e3a5f;direction:ltr">${rank} / ${all.length}</span><span class="he" style="font-size:15px;color:#6b7280">מָקוֹם בַּכִּתָּה</span></div></div>
   <div style="position:relative;height:34px;direction:ltr"><div style="position:absolute;left:0;right:0;top:15px;height:4px;border-radius:2px;background:#e5e7eb"></div>
   ${cls.map(v=>`<span style="position:absolute;top:11px;left:calc(${pos(v)}% - 6px);width:12px;height:12px;border-radius:6px;background:#c9d2de"></span>`).join('')}
   <span style="position:absolute;top:5px;left:calc(${pos(avg)}% - 1px);width:2px;height:24px;background:#6b7280"></span>
   <span style="position:absolute;top:7px;left:calc(${pos(fl)}% - 10px);width:20px;height:20px;border-radius:10px;background:#1e3a5f;border:3px solid #fff;box-shadow:0 0 0 1.5px #1e3a5f"></span></div>
   <div style="display:flex;justify-content:space-between;direction:ltr"><span class="en" style="font-size:13px;color:#6b7280">${mn} slowest</span><span class="en" style="font-size:13px;color:#6b7280">fastest ${mx}</span></div></div>`;}
function progressCard(fl){if(isRules()||!T().cfg.rounds||S.round<2||!fl)return '';
  const hist=S.hist.slice(0,S.round-1);if(hist.length<S.round-1)return '';
  const vals=hist.map(h=>h.fl).concat([fl]),avgs=hist.map(h=>h.avg??h.fl).concat([S.cls.length?Math.round((S.cls.reduce((a,b)=>a+b,0)+fl)/(S.cls.length+1)):fl]);
  const pMax=Math.max(1,...vals,...avgs)*1.12,d=fl-hist[hist.length-1].fl;
  return `<div style="background:#fff;border-radius:16px;padding:14px 16px;display:flex;flex-direction:column;gap:12px"><div style="display:flex;align-items:center;gap:8px"><span class="he" style="font-size:18px;color:#1e3a5f">הִתְקַדְּמוּת · שֶׁטֶף</span><span style="flex:1"></span><span class="en" style="font-size:15px;font-weight:700;color:${d>=0?'#15803d':'#b91c1c'};direction:ltr">${d>=0?'+':''}${d}/min since round ${RL[S.round-2]}</span></div>
   <div style="display:flex;align-items:flex-end;gap:18px;height:150px;padding:0 6px;border-bottom:2px solid #e5e7eb">${RL.map((l,i)=>{const has=i<vals.length,cur=i===vals.length-1;
     return `<div style="flex:1;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:4px;position:relative"><span class="en" style="font-size:15px;font-weight:700;color:${cur?'#1e3a5f':'#6b7280'};direction:ltr">${has?vals[i]:''}</span><div style="width:56px;height:${has?Math.round(110*vals[i]/pMax):0}px;border-radius:8px 8px 0 0;background:${cur?'#1e3a5f':'#9fb3cc'}"></div>${has?`<span style="position:absolute;bottom:${Math.round(110*avgs[i]/pMax)}px;width:76px;height:3px;border-radius:2px;background:#d4b04c"></span>`:''}</div>`;}).join('')}</div>
   <div style="display:flex;gap:18px;padding:0 6px;margin-top:-6px">${RL.map((l,i)=>`<div style="flex:1;display:flex;flex-direction:column;align-items:center"><span class="he" style="font-size:16px;color:#374151">פַּעַם ${l}</span><span class="en" style="font-size:12px;color:#6b7280;direction:ltr">${RS[i]}</span></div>`).join('')}</div></div>`;}
// ---------- rules test ----------
function drawRules(){const R=A.rules.rules,RS_=rulesScore(),FS=40;let h=`<div class="ka">`;
  if(S.screen==='start')h+=startLayer('מִבְחָן','כְּלָלִים',[['יג','13 rules · 39 items']],false);
  h+=head('מִבְחָן','כְּלָלִים');
  if(S.screen!=='res'){
    h+=`<div style="display:flex;gap:18px;justify-content:center;align-items:center"><span style="display:inline-flex;align-items:center;gap:6px"><span class="he" style="font-size:24px;padding:0 6px;border-radius:6px;background:rgba(249,115,22,.35);color:#c2410c">בֶ</span><span class="he" style="font-size:16px;color:#374151">טָעוּת</span></span>
      <span style="display:inline-flex;align-items:center;gap:6px"><span class="he" style="font-size:24px;padding:0 6px;border-radius:6px;background:#e5e7eb;opacity:.55;outline:1.5px dashed #6b7280">בֶ</span><span class="he" style="font-size:16px;color:#374151">דִלּוּג</span><span class="en" style="font-size:12px;font-weight:700;color:#6b7280;border:1.5px solid #9ca3af;border-radius:6px;padding:0 5px">×2</span></span>
      <span class="en" style="font-size:13px;color:#6b7280">Only the underlined part counts</span></div>
     <div style="display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:10px">`;
    R.forEach((r,ri)=>{const pr=RS_.per[ri],pair=r.items.some(it=>it.length>1);
      h+=`<div style="grid-column:${pair?'1 / -1':'span 2'};display:flex;flex-direction:column;gap:2px;background:#fff;border:1.5px solid ${pr.n===3?'#d5dbe4':'#f97316'};border-radius:14px;padding:8px 8px 6px">
        <div style="display:flex;align-items:center;gap:8px"><span class="he" style="display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:15px;background:#1e3a5f;color:#fff;font-size:16px">${e(r.heb)}</span><span style="flex:1"></span>${pr.n<3?`<span class="en" style="font-size:14px;font-weight:700;color:#c2410c;direction:ltr">${pr.n} / 3</span>`:''}</div>
        <div style="display:flex;${pair?'flex-direction:row;justify-content:space-around':'flex-direction:column'};gap:2px">`+
        r.items.map((it,ii)=>`<div style="display:flex;justify-content:center;align-items:flex-end;gap:26px;direction:rtl;border-radius:8px;padding:0 4px;${pr.oks[ii]?'':'box-shadow:inset 0 0 0 1.5px #f97316'}">`+
          it.map((w,wi)=>`<span style="display:inline-flex">`+w.segments.map((sg,si)=>{const id=`${ri}-${ii}-${wi}-${si}`,mk=S.marks[id];
            const bg=mk==='x'?'rgba(249,115,22,.35)':mk==='m'?'#e5e7eb':'transparent';
            return `<span style="position:relative;display:inline-block;border-radius:6px;background:${bg};${sg.rule?'box-shadow:inset 0 -3px 0 -1px #93b4dd;':''}${mk==='m'?'outline:1.5px dashed #6b7280;':''}">${sg.rule&&r.star?`<span style="position:absolute;top:2px;left:50%;transform:translateX(-50%);font:700 ${Math.round(FS*.45)}px Inter,Arial;color:#111827;pointer-events:none">*</span>`:''}<span class="he" style="display:block;font-size:${FS}px;line-height:1.3;padding-top:${r.star?8:0}px;color:${mk==='x'?'#c2410c':'#111827'};${mk==='m'?'opacity:.45;':''}">${e(sg.t)}</span>${sg.rule?`<span class="zone" style="top:0;bottom:0" data-z="${id}|x"></span>`:''}</span>`;}).join('')+`</span>`).join('')+`</div>`).join('')+`</div></div>`;});
    h+=`</div><div style="margin-top:auto;display:flex;align-items:center;gap:14px;background:#fff;border-radius:16px;padding:12px 16px">
      <span class="en" style="font-size:26px;font-weight:700;color:#1e3a5f;direction:ltr">${RS_.known} / 13</span><span class="en" style="font-size:15px;color:#4b5563">rules known</span><span style="flex:1"></span>
      <button data-act="reset" style="height:48px;padding:0 18px;border-radius:12px;border:1.5px solid #c9d2de;background:#fff"><span class="he" style="font-size:18px;color:#374151">נִקּוּי</span></button>
      <button data-act="finish" style="height:48px;padding:0 26px;border-radius:12px;border:none;background:#1e3a5f"><span class="he" style="font-size:20px;color:#fff">סִיּוּם</span></button></div>`;
  }else{const col=RS_.known===13?'#16a34a':'#1e3a5f';
    h+=`<div style="display:flex;gap:14px;align-items:center;background:#fff;border-radius:18px;padding:18px"><div style="width:150px;height:150px;border-radius:75px;display:flex;align-items:center;justify-content:center;border:10px solid ${col};background:#eef2f7"><span class="en" style="font-size:38px;font-weight:700;color:#1e3a5f;direction:ltr">${RS_.known}/13</span></div>
      <div style="display:flex;flex-direction:column;gap:6px"><span class="en" style="font-size:18px">rules known</span><span class="en" style="font-size:16px;color:#6b7280;direction:ltr">${clock(secs())}</span></div></div>
     <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px">`+R.map((r,ri)=>{const pr=RS_.per[ri],pair=r.items.some(it=>it.length>1);
      return `<div style="display:flex;align-items:center;gap:10px;background:#fff;border-radius:14px;padding:8px 12px${pair?';grid-column:1 / -1':''}"><span class="he" style="display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:15px;background:${pr.n===3?'#1e3a5f':'#c2410c'};color:#fff;font-size:16px">${e(r.heb)}</span>
        <span style="flex:1;display:flex;gap:14px;flex-wrap:wrap">${r.items.map((it,ii)=>`<span class="he" style="font-size:22px;color:${pr.oks[ii]?'#111827':'#c2410c'};${pr.oks[ii]?'':'text-decoration:line-through;text-decoration-color:rgba(194,65,12,.5)'}">${e(it.map(w=>w.text).join(' – '))}</span>`).join('')}</span>
        <span class="en" style="font-size:14px;font-weight:700;padding:2px 10px;border-radius:999px;${pr.n===3?'background:#e5f4e4;color:#15803d':'background:#fdecdf;color:#9a3412'};direction:ltr">${pr.n===3?'✓':pr.n+'/3'}</span></div>`;}).join('')+`</div>`;
    const miss=RS_.per.map((p,i)=>({p,i})).filter(x=>x.p.n<3);
    h+=`<div style="background:#fff;border-radius:16px;padding:14px 16px;display:flex;flex-direction:column;gap:8px"><span class="he" style="font-size:18px;color:#1e3a5f">כְּלָלִים לְתִרְגּוּל</span>`+
      (miss.length?miss.map(({p,i})=>`<a href="practice/r${String(i+1).padStart(2,'0')}.pdf" target="_blank" rel="noopener" style="display:flex;align-items:center;gap:10px;color:#111827;text-decoration:none"><span class="he" style="display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:15px;background:#c2410c;color:#fff;font-size:16px">${e(p.r.heb)}</span><span class="en" style="flex:1">${e(p.r.name)}</span><span class="en" style="font-weight:700;color:#c2410c;direction:ltr">${p.n} / 3</span></a>`).join(''):'<span class="en" style="color:#6b7280">All 13 rules known.</span>')+`</div>
     <div style="margin-top:auto;display:flex;gap:12px;align-items:center"><button data-act="back" style="height:52px;padding:0 22px;border-radius:12px;border:1.5px solid #c9d2de;background:#fff"><span class="he" style="font-size:19px;color:#374151">חֲזָרָה</span></button>
      <button data-act="save" ${S.saved||!who()?'disabled':''} style="height:52px;padding:0 30px;border-radius:12px;border:none;background:${S.saved?'#6b7280':'#15803d'}"><span class="he" style="font-size:20px;color:#fff">${S.saved?'נִשְׁמַר ✓':'שְׁמִירָה'}</span></button></div>`;}
  return h+'</div>';}
function draw(){if(!A)return;stage.innerHTML=isRules()?drawRules():drawDarga();fit();}

// ---------- data ----------
async function loadClass(){S.cls=[];S.hist=[];if(!sb)return;const sid=$('t-student').value,cid=$('t-class').value;if(!sid||sid==='training')return;
  const q=await sb.from('tests_v2').select('student_id,fluency,round,created_at').eq('class_id',cid).eq('test',S.test).order('created_at');
  if(q.error){draw();return;}
  const latest={};for(const r of q.data)if((r.round||1)===S.round&&r.student_id!==sid&&r.fluency)latest[r.student_id]=r.fluency;
  S.cls=Object.values(latest);
  if(S.test==='d13'){for(let k=1;k<S.round;k++){const mine=q.data.filter(r=>r.student_id===sid&&r.round===k).pop();
      if(!mine)break;const others={};for(const r of q.data)if(r.round===k&&r.fluency)others[r.student_id]=r.fluency;const v=Object.values(others);
      S.hist.push({fl:mine.fluency,avg:v.length?Math.round(v.reduce((a,b)=>a+b,0)/v.length):mine.fluency});}}
  if(S.screen==='res')draw();}
let holdReq=0;
async function refreshHold(){if(!sb||!A)return;const sid=$('t-student').value,sel=$('ka-test'),req=++holdReq;S.passed=new Set();S.oldPassed=new Set();S.skipped=new Set();S.holdN=1;S.holdErr=false;
  if(sid&&sid!=='training'){
    const[r,o]=await Promise.all([sb.from('tests_v2').select('test,color,round,pct,created_at,na,status').eq('student_id',sid),sb.from('tests').select(KO.COLS).eq('student_id',sid)]);
    if(req!==holdReq)return;                       // another boy was picked meanwhile
    S.holdErr=!!(r.error||o.error);
    const b=KO.boy(o.data,r.data,$('t-class').value);b.passed.forEach(n=>S.passed.add('d'+n));
    S.oldPassed=new Set([...b.old.passed].filter(n=>!b.now.passed.has(n)));S.skipped=new Set(b.skipped);S.holdN=Math.min(13,b.hold);}
  [...sel.options].forEach(o=>{const n=/^d(\d+)$/.exec(o.value);const lock=n&&+n[1]>S.holdN&&!window.IS_ADMIN&&sid!=='training';o.disabled=lock;
    o.textContent=(lock?'🔒 ':'')+o.dataset.label+(n&&S.passed.has(o.value)?(S.skipped.has(+n[1])?' ✓ (class skips it)':S.oldPassed.has(+n[1])?' ✓ (old mark)':' ✓'):'');});
  if(sel.selectedOptions[0]?.disabled||sel.dataset.auto!=='0'){sel.value='d'+S.holdN;}
  pick();}
function pick(){const v=$('ka-test').value;S.test=v;S.round=+$('ka-round').value||1;$('ka-round-box').hidden=true;
  ACT.reset();const sid=$('t-student').value;
  $('ka-info').textContent=!sid?'Pick a boy to start.':sid==='training'?'Training only: the test is recorded for the AI. It is not a boy\'s mark and never goes to parents. Any darga can be picked.':isRules()?'13 rules, 3 items each. Only the underlined part of each word can be marked.':
    S.holdErr?'Could not load his earlier marks, so this may not be the darga he is holding. Check the internet connection and pick him again.':
    S.passed.has('d13')&&S.holdN===13?'He passed all 13 dargas.':
    `He is holding on darga ${HEB[S.holdN]}.${S.oldPassed.size?` Passed in the old system: ${[...S.oldPassed].sort((a,b)=>a-b).map(n=>HEB[n]).join(', ')}.`:''}${S.skipped.size?` His class skips: ${[...S.skipped].sort((a,b)=>a-b).map(n=>HEB[n]).join(', ')}.`:''}${+v.slice(1)>S.holdN?' (Admin: testing ahead.)':''} Green or yellow passes; red keeps it locked.`;
  loadClass();}
let saving=false;
async function save(){if(S.saved||!who()||saving)return;saving=true;try{await save1();}finally{saving=false;}}
async function save1(){const tr=isTraining(),sid=tr?null:$('t-student').value,cid=tr?null:$('t-class').value;const{data:u}=await sb.auth.getUser();
  let row={student_id:sid,class_id:cid,...(tr?{status:'training'}:{}),teacher_email:u.user?.email,test:S.test,round:S.test==='d13'?S.round:1,marks:S.marks,secs:Math.round(secs())};
  if(isRules()){const RS_=rulesScore();Object.assign(row,{rules_known:RS_.known,total:13,correct:RS_.known,pct:Math.round(100*RS_.known/13),color:RS_.known===13?'green':'red',
      practice:RS_.per.map((p,i)=>p.n<3?A.rules.rules[i].heb:null).filter(Boolean)});}
  else{const R=score();Object.assign(row,{correct:R.ok,total:R.tot,items_ok:R.itemsOk,pct:R.pct,color:R.color,fluency:R.fl||null,letter_pct:R.lPct,nikud_pct:R.nPct,skips:R.skips,practice:R.practice});}
  await recDone();
  if(blob){const ext=/mp4|aac/.test(blob.type)?'m4a':/ogg/.test(blob.type)?'ogg':'webm',path=`v2/${crypto.randomUUID()}.${ext}`;
    const up=await sb.storage.from('recordings').upload(path,blob,{contentType:blob.type||'audio/webm'});
    if(!up.error){row.audio_path=path;row.audio_type=blob.type||'audio/webm';}else console.warn('recording upload failed',up.error);}
  {const ed=window.KE?KE.forTest(S.test):{};if(Object.keys(ed).length)row.edits=ed;}
  const prev=tr?null:(await sb.from('tests_v2').select('*').eq('student_id',sid).eq('test',row.test).eq('round',row.round).order('created_at',{ascending:false}).limit(1)).data?.[0];
  const r=await sb.from('tests_v2').insert(row);
  if(!r.error&&prev&&window.KS?.logSave)KS.logSave(prev,row).catch(()=>{});
  if(r.error){console.error(r.error);msg(/tests_v2/.test(r.error.message||'')?'The new results table is not set up yet (run sql/tests-v2.sql).':'Could not save. Check the internet connection and try again.');return;}
  S.saved=true;if(tr){draw();msg('Saved ✓ training recording (for the AI only). Find it in Results → Show → Training recordings.');return;}const done=who();nextStudent();msg(`Saved ✓ ${done}. It waits for approval before anything goes to parents. Now: ${who()||'end of class'}.`);}
// NA: "not tested / could not be tested" (the old sheet's NA). Saves a result with no marks; it never passes the darga and waits for approval like any result.
async function saveNA(){const sid=$('t-student').value,cid=$('t-class').value;if(!who()||!sid||sid==='training'){msg('Pick a boy first.');return;}
  if(touched()&&!S.saved&&!confirm('This test has marks that are not saved. Mark him NA instead and lose them?'))return;
  if(!confirm(`Mark ${who()} NA (not tested) on ${isRules()?'the rules test':`darga ${HEB[+S.test.slice(1)]}${S.test==='d13'&&S.round>1?` (round ${HEB[S.round]})`:''}`}?`))return;
  const{data:u}=await sb.auth.getUser();
  const naRow={student_id:sid,class_id:cid,teacher_email:u.user?.email,test:S.test,round:S.test==='d13'?S.round:1,marks:{},na:true,color:'na'};
  const prev=(await sb.from('tests_v2').select('*').eq('student_id',sid).eq('test',naRow.test).eq('round',naRow.round).order('created_at',{ascending:false}).limit(1)).data?.[0];
  const r=await sb.from('tests_v2').insert(naRow);
  if(!r.error&&prev&&window.KS?.logSave)KS.logSave(prev,naRow).catch(()=>{});
  if(r.error){console.error(r.error);msg(/\bna\b/.test(r.error.message||'')?'NA is not set up yet (run sql/class-skips.sql).':'Could not save. Check the internet connection and try again.');return;}
  const done=who();S.saved=true;nextStudent();msg(`Saved NA ✓ ${done}. Now: ${who()||'end of class'}.`);}
$('ka-na').onclick=saveNA;
async function refreshHoldQuiet(){const sel=$('ka-test');sel.dataset.auto='0';await refreshHold();}
function nextStudent(){const el=$('t-student');if(el.value!=='training'&&el.selectedIndex<el.options.length-1)el.selectedIndex++;$('ka-test').dataset.auto='1';refreshHold();}
$('ka-next').onclick=()=>{if(touched()&&!S.saved){$('ka-ask-who').textContent=`${who()||'This student'}: this test is not saved yet.`;ask.showModal();return;}nextStudent();msg('');};
$('ka-a-back').onclick=()=>ask.close();
$('ka-a-skip').onclick=()=>{ask.close();nextStudent();msg('Test not saved.');};
$('ka-a-save').onclick=()=>{ask.close();if(S.screen!=='res')ACT.finish();};
$('ka-test').onchange=()=>{$('ka-test').dataset.auto='0';pick();};
$('ka-round').onchange=()=>pick();
stage.addEventListener('change',ev=>{if(ev.target.matches('[data-round]')&&S.screen==='start'){$('ka-round').value=ev.target.value;pick();}});
$('ka-print').onclick=()=>window.KE?KE.printTest(S.test):window.open('paper/'+(isRules()?'rules':'d'+String(+S.test.slice(1)).padStart(2,'0'))+'.pdf','_blank');
// pick up admins' latest box changes before each test
const _pick=pick;pick=function(){_pick();if(window.KE&&A)KE.load().then(()=>{if(S.screen==='start'){KE.apply(A);draw();}}).catch(()=>{});};
const oldStudent=$('t-student').onchange;$('t-student').onchange=e=>{oldStudent?.(e);$('ka-test').dataset.auto='1';refreshHold();};
const oldClass=$('t-class').onchange;$('t-class').onchange=e=>{oldClass?.(e);$('ka-test').dataset.auto='1';refreshHold();};
document.querySelectorAll('#nav [data-view=test]').forEach(b=>b.addEventListener('click',()=>setTimeout(()=>{fit();refreshHold();},50)));

fetch('assessments.json?v=3').then(r=>r.json()).then(async j=>{A=j;try{await window.KE?.load();KE.apply(A);}catch{}
  const sel=$('ka-test');
  for(let n=1;n<=13;n++){const t=A.tests['d'+String(n).padStart(2,'0')];const o=new Option('',`d${n}`);o.dataset.label=`דרגא ${t.darga_heb} · ${heName(t)}`;o.textContent=o.dataset.label;sel.add(o);}
  const o=new Option('','rules');o.dataset.label='כְּלָלִים · rules test';o.textContent=o.dataset.label;sel.add(o);
  pick();let tm;new MutationObserver(()=>{clearTimeout(tm);tm=setTimeout(()=>{$('ka-test').dataset.auto='1';refreshHold();},300);}).observe($('t-student'),{childList:true});});
window.KA={S,score,rulesScore,draw,get A(){return A;}};
})();
