// ===== Speed color and the resource department (Rabbi Greenfeld's spec, December 20) =====
// window.KS: each new test gets a speed color next to its accuracy color. Speed = fluency (correct sounds a minute)
// against a fixed target per test (and per grand-test round): the median of that test's first 20 approved results,
// school-wide, never old marks. Green ≥ 80% of the target, yellow 60–79%, red under 60% (admins can change these).
// Speed never decides a pass. Approved tests can put a boy on Rabbi Laufer's accuracy list or the fluency list;
// "Boys to watch" shows both lists, "Score changes" logs every change to a boy's score.
// Tables: sql/speed-resource.sql.
(function(){
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const HEB=['','א','ב','ג','ד','ה','ו','ז','ח','ט','י','יא','יב','יג'];
let SET={green:80,yellow:60,accRun:3,speedRun:3,noteGreen:'',noteYellow:'',noteRed:''},TGT={},STAFF=[],ready=false,loadedAt=0,FLU={};
const DB=()=>typeof sb!=='undefined'&&sb?sb:null;
const key=(test,round)=>`${test}|${round||1}`;
const when=t=>t.approved_at||t.created_at||'';
async function load(force){const db=DB();if(!db)return;if(window.KV)await KV.load();if(!force&&ready&&Date.now()-loadedAt<60000)return;
  const[a,b,c]=await Promise.all([db.from('kriah_settings').select('*').eq('key','speed').maybeSingle(),db.from('speed_targets').select('*'),db.from('staff_roles').select('*')]);
  if(a.error||b.error){ready=false;return;}
  SET={...SET,...(a.data?.value||{})};TGT={};for(const t of b.data)TGT[key(t.test,t.round)]=t;STAFF=c.data||[];ready=true;loadedAt=Date.now();
  // which dargas have fluency sheets uploaded (the package will add fluency/home/dNN.pdf for dargas 2–13)
  if(!Object.keys(FLU).length)await Promise.all(Array.from({length:12},(_,i)=>i+2).map(async n=>{try{const r=await fetch(`fluency/home/d${String(n).padStart(2,'0')}.pdf`,{method:'HEAD'});FLU[n]=r.ok;}catch{FLU[n]=false;}}));}
const target=t=>TGT[key(t.test,t.round)]?.target||null;
// green / yellow / red, 'none' (no target yet) or null (no speed: rules test, NA, no reading time)
function color(t){if(!t||t.test==='rules'||t.na||!t.fluency)return null;const tg=target(t);if(!tg)return 'none';
  const p=100*t.fluency/tg;return p>=SET.green?'green':p>=SET.yellow?'yellow':'red';}
const NAME={green:'green',yellow:'yellow',red:'red'};
const BG={green:'#dcefe3',yellow:'#ffe58f',red:'#fbe1d3',none:'#eceff3'},FG={green:'#2f7d52',yellow:'#7a5600',red:'#b8441a',none:'#6b7280'};
// "Accuracy: green · Speed: red" chips (report card, results card, parent page)
function chips(t,{plain}={}){if(!t||t.na)return '';const sp=color(t),acc=(t.round||1)>1||t.test==='rules'?null:t.color;
  const c=(lbl,col,txt)=>plain?`${lbl}: ${txt}`:`<span style="display:inline-block;padding:1px 9px;border-radius:999px;background:${BG[col]};color:${FG[col]};font-weight:600;font-size:.85em;white-space:nowrap">${lbl}: ${e(txt)}</span>`;
  const out=[];if(acc)out.push(c('Accuracy',acc,NAME[acc]||acc));
  if(sp)out.push(c('Speed',sp,sp==='none'?`${t.fluency}/min (no target yet)`:`${NAME[sp]} · ${t.fluency}/min`));
  return out.join(plain?' · ':' ');}
// A grid box split in two: accuracy on top, speed underneath (mode: both / acc / speed)
let mode='both';try{mode=localStorage.getItem('ks-mode')||'both';}catch{}
function box(t,accHtml,accCls){const sp=color(t),fl=t.fluency;
  const top=`<span class="rp-cell ${accCls}" style="border-radius:6px 6px ${mode==='both'&&fl?'0 0':'6px 6px'}">${accHtml}</span>`;
  const bot=fl?`<span class="rp-cell" style="border-radius:${mode==='both'?'0 0 6px 6px':'6px'};background:${BG[sp||'none']};color:${FG[sp||'none']};font-weight:${sp&&sp!=='none'?600:400};font-size:.75rem" title="${e(sp==='none'?'No target speed for this test yet':sp?`Speed ${sp}: ${fl} vs target ${target(t)}`:'')}">${fl}/min</span>`:'';
  return mode==='acc'?top:mode==='speed'?(bot||'<span class="muted" style="font-size:.75rem">–</span>'):top+bot;}
// The switch and the key above a grid
function gridControls(){return `<div class="row ks-ctl" style="align-items:center;gap:8px 14px;margin:6px 0">
  <span class="muted">Show:</span>${[['both','Both'],['acc','Accuracy only'],['speed','Speed only']].map(([v,l])=>`<label style="display:flex;gap:5px;align-items:center"><input type="radio" name="ks-mode" value="${v}" ${mode===v?'checked':''} style="width:18px;height:18px;min-height:0">${l}</label>`).join('')}</div>
  <p class="muted" style="margin:0;font-size:.85rem">Each box: <b>accuracy</b> on top (% of sounds read right: green ≥ 95% and part א, yellow 85–94%, red under 85%), <b>speed</b> underneath (correct sounds a minute against the target for that test: green ${SET.green}% of the target or more, yellow ${SET.yellow}–${SET.green-1}%, red under ${SET.yellow}%; gray = no target yet). Speed never holds a boy back.</p>`;}
document.addEventListener('change',ev=>{if(ev.target.name!=='ks-mode')return;mode=ev.target.value;try{localStorage.setItem('ks-mode',mode);}catch{}
  document.querySelectorAll(`input[name=ks-mode][value=${mode}]`).forEach(i=>i.checked=true);document.dispatchEvent(new Event('ks-mode'));});

// ---- Targets: the median of the first 20 approved results, set once ----
const median=a=>{a=[...a].sort((x,y)=>x-y);const m=a.length>>1;return a.length%2?a[m]:Math.round((a[m-1]+a[m])/2);};
async function ensureTargets(keys){const db=DB();if(!db||!window.IS_ADMIN)return;await load(true);let made=0;
  for(const k of keys){if(TGT[k])continue;const[test,round]=k.split('|');if(test==='rules')continue;
    const r=await db.from('tests_v2').select('fluency').eq('test',test).eq('round',+round).eq('status','approved').not('fluency','is',null).or('na.is.null,na.eq.false').order('approved_at',{ascending:true}).limit(20);
    if(r.error||r.data.length<20)continue;
    const ins=await db.from('speed_targets').upsert({test,round:+round,target:median(r.data.map(x=>x.fluency)),n:20,source:'auto',school_year:schoolYear(),updated_by:(await db.auth.getUser()).data.user?.email,updated_at:new Date().toISOString()});
    if(!ins.error)made++;}
  if(made)await load(true);return made;}
const schoolYear=(d=new Date())=>{const y=d.getMonth()>=7?d.getFullYear():d.getFullYear()-1;return `${y}-${y+1}`;};

// ---- The two lists ----
function lists(approved){const a=(approved||[]).filter(t=>!t.na&&t.test!=='rules').sort((x,y)=>when(x)<when(y)?-1:1);
  const run=(arr,col)=>{let n=0;for(let i=arr.length-1;i>=0&&arr[i].c===col;i--)n++;return n;};
  const acc=a.filter(t=>(t.round||1)===1).map(t=>({t,c:t.color})),flu=a.map(t=>({t,c:color(t)})).filter(x=>x.c&&x.c!=='none');
  const judge=(arr,need,what)=>{const last=arr[arr.length-1];if(!last)return{on:false};const y=run(arr,'yellow');
    if(last.c==='red')return{on:true,t:last.t,reason:`Red ${what} on ${KV.title(last.t.test,last.t.round)}`};
    if(y>=need)return{on:true,t:last.t,reason:`${y} yellows in a row for ${what}`};return{on:false,t:last.t};};
  return{accuracy:judge(acc,SET.accRun||3,'accuracy'),fluency:judge(flu,SET.speedRun||3,'speed')};}
const fmt=t=>!t?'—':t.na?'NA (not tested)':t.test==='rules'?`${t.rules_known}/13 rules`:`${t.pct}% ${(t.round||1)>1?'':t.color||''} · ${t.fluency?`${t.fluency}/min ${color(t)==='none'?'':color(t)||''}`:'no time'}`.replace(/\s+/g,' ').trim();
const staffName=em=>STAFF.find(s=>s.email.toLowerCase()===String(em||'').toLowerCase())?.name||em||'';

// ---- After approval: targets, the score-changes log, the lists and the emails to Rabbi Laufer ----
async function afterApprove(rows){const db=DB();if(!db||!rows?.length)return '';await load(true);
  await ensureTargets([...new Set(rows.filter(t=>!t.na).map(t=>key(t.test,t.round)))]);
  const sids=[...new Set(rows.map(t=>t.student_id))],notes=[];
  const all=await db.from('tests_v2').select('*').in('student_id',sids).eq('status','approved');if(all.error)return '';
  const me=(await db.auth.getUser()).data.user?.email;
  for(const sid of sids){const mine=all.data.filter(t=>t.student_id===sid),s=students.find(x=>x.id===sid),c=classes.find(x=>x.id===s?.class_id);
    for(const r of rows.filter(t=>t.student_id===sid)){const prev=mine.filter(t=>t.id!==r.id&&t.test===r.test&&(t.round||1)===(r.round||1)&&when(t)<=when(mine.find(x=>x.id===r.id)||r)).sort((x,y)=>when(x)<when(y)?-1:1).pop();
      if(prev)await db.from('score_changes').insert({student_id:sid,class_id:r.class_id,test:r.test,round:r.round||1,was:fmt(prev),now:fmt(r),what:'Retest'});
      else{const was=await oldMark(sid,r);if(was)await db.from('score_changes').insert({student_id:sid,class_id:r.class_id,test:r.test,round:r.round||1,was,now:fmt(r),what:'Old mark moved over (retested in the new system)'});}}
    const L=lists(mine);
    for(const list of['accuracy','fluency']){const x=L[list];if(!x.on||!rows.some(r=>r.id===x.t.id))continue;
      const f=await db.from('watch_flags').insert({student_id:sid,class_id:s?.class_id,list,test_id:x.t.id,reason:x.reason}).select('id').single();if(f.error)continue;   // already flagged for this test
      const head=STAFF.filter(z=>z.role==='resource').map(z=>z.email);const nt=list==='fluency'?(await db.from('watch_notes').select('staff_email').eq('student_id',sid).eq('list','fluency').maybeSingle()).data?.staff_email:null;
      const to=[...head,nt].filter(Boolean);if(!to.length||!window.KEM?.sendSimple){notes.push(`${s?studentLabel(s):'?'}: on the ${list} list (no email: ${to.length?'Gmail not set up':'no resource department login yet'})`);continue;}
      const t=x.t,link=new URL('school.html#watch',location.href).href;
      const html=`<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#222"><p><b>${e(s?studentLabel(s):'')}</b> (${e(s?.name||'')}) is now on the <b>${list} list</b>.</p>
        <p>Class: ${e(c?.name||'')}${c?.melamed?` · Melamed: <span dir="rtl">${e(c.melamed)}</span>`:''}<br>Test: <span dir="rtl">${e(KV.title(t.test,t.round))}</span> · ${new Date(when(t)).toLocaleDateString()}<br>
        ${chips(t,{plain:true})}<br>Fluency: ${t.fluency||'–'} correct sounds a minute${target(t)?` · target ${target(t)}`:''}<br>Why: ${e(x.reason)}</p><p><a href="${e(link)}">Open Boys to watch</a></p></div>`;
      const res=await KEM.sendSimple(to.join(', '),`Kriah: ${s?.name||''} on the ${list} list`,html);
      if(res?.ok)await db.from('watch_flags').update({emailed_at:new Date().toISOString(),emailed_to:res.to}).eq('id',f.data.id);
      notes.push(`${s?studentLabel(s):'?'}: on the ${list} list${res?.ok?' · emailed':` · email not sent (${res?.err||'?'})`}`);}}
  return notes.join('\n');}
// The old system's mark on this darga, if he had one and this is his first approved new test on it
async function oldMark(sid,r){const m=/^d(\d+)$/.exec(r.test);if(!m||(r.round||1)!==1||!window.KO)return '';
  try{const rows=await KO.rows('tests',KO.COLS,[sid]);const x=KO.convert(rows).marks[+m[1]];if(!x||x.also||x.assumed)return '';
    return `${x.res?`${x.res.correct}/${x.res.total} `:''}${x.color||''} (old system${x.old?`, old ${x.old}`:''})`.replace(/\s+/g,' ');}catch{return '';}}
// A new test saved while an earlier one for the same darga still waits for approval, or a boy marked NA over a result
async function logSave(prev,row){const db=DB();if(!db||!prev||!row?.student_id)return;
  if(row.na){if(prev.na)return;await db.from('score_changes').insert({student_id:row.student_id,class_id:row.class_id,test:row.test,round:row.round||1,was:fmt(prev)+(prev.status==='approved'?'':' (waiting)'),now:'NA (not tested)',what:'Changed to not tested'});return;}
  if(prev.status!=='pending')return;            // over an approved result it is a retest, logged when approved
  await db.from('score_changes').insert({student_id:row.student_id,class_id:row.class_id,test:row.test,round:row.round||1,was:fmt(prev)+' (waiting)',now:fmt(row)+' (waiting)',what:'Result changed before approval'});}
async function logDelete(t){const db=DB();if(!db||!t)return;await db.from('score_changes').insert({student_id:t.student_id,class_id:t.class_id,test:t.test,round:t.round||1,was:fmt(t)+(t.status==='approved'?'':' (waiting)'),now:'—',what:t.status==='approved'?'Result deleted':'Result deleted before approval'});}

// Just the speed: colored chip, or plain fluency when there's no target yet
function speedChip(t){if(!t?.fluency)return '–';const sp=color(t);if(!sp||sp==='none')return `${t.fluency}/min`;
  return `<span style="display:inline-block;padding:1px 9px;border-radius:999px;background:${BG[sp]};color:${FG[sp]};font-weight:600;font-size:.85em">${t.fluency}/min · ${sp}</span>`;}
window.KS={load,color,target,chips,speedChip,box,gridControls,lists,ensureTargets,afterApprove,logDelete,logSave,fmt,staffName,
  get mode(){return mode;},get SET(){return SET;},get STAFF(){return STAFF;},hasFluency:n=>!!FLU[n],ROLE:null};

// ---- Screens: Boys to watch, Score changes; admin settings for speed ----
const css=document.createElement('style');css.textContent=`
#v-watch .ks-cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,520px),1fr));gap:14px}
#v-watch table,#v-changes table{width:100%;border-collapse:collapse;font-size:.9rem}#v-watch td,#v-watch th,#v-changes td,#v-changes th{padding:6px;border-bottom:1px solid var(--line);vertical-align:top;text-align:start}
#v-watch textarea{width:100%;min-height:44px;font:inherit;font-size:.85rem}#v-watch .he,#v-changes .he{font-family:'Frank Ruhl Libre',serif;font-weight:700;direction:rtl;unicode-bidi:isolate}
#v-watch .ks-box{display:inline-block;width:64px;text-align:center}`;document.head.append(css);
function addTab(id,label,html,before){const b=document.createElement('button');b.className='btn';b.type='button';b.dataset.view=id;b.textContent=label;b.hidden=true;
  $('signout').before(b);const s=document.createElement('section');s.id='v-'+id;s.hidden=true;s.innerHTML=html;$('v-classes').after(s);
  document.querySelectorAll('#nav [data-view]').forEach(x=>{if(x!==b)x.addEventListener('click',()=>{s.hidden=true;b.classList.remove('on');});});
  b.onclick=async()=>{document.querySelectorAll('section[id^="v-"]').forEach(x=>{if(x!==s)x.hidden=true;});document.querySelectorAll('#nav [data-view]').forEach(x=>x.classList.toggle('on',x===b));s.hidden=false;msg('');await before();};
  return b;}
const watchBtn=addTab('watch','Boys to watch',`<div class="card"><div class="row" style="align-items:flex-end">
    <div><label class="f" for="kw-class">Class</label><select id="kw-class"></select></div>
    <div><label class="f" for="kw-staff">Working with him</label><select id="kw-staff"></select></div>
    <button class="btn" id="kw-refresh" type="button">Refresh</button></div>
    <p class="muted" style="margin:8px 0 0">From approved tests. <b>Accuracy list</b>: a red for accuracy, or several yellows in a row (the count is in the settings); off when his latest test passes. <b>Fluency list</b>: a red for speed, or several yellow speeds in a row; off when his latest speed is green, or yellow but not the last of a run. The rules test doesn't count.</p></div>
  <div class="ks-cols"><div class="card scroll"><h2 style="margin-top:0;font-size:1.1rem">Accuracy <span class="muted" id="kw-na"></span></h2><table id="kw-acc"></table></div>
    <div class="card scroll"><h2 style="margin-top:0;font-size:1.1rem">Fluency <span class="muted" id="kw-nf"></span></h2><table id="kw-flu"></table></div></div>
  <div class="card" id="kw-settings" hidden></div>`,()=>drawWatch());
const chgBtn=addTab('changes','Score changes',`<div class="card"><div class="row" style="align-items:flex-end">
    <div><label class="f" for="kc-class">Class</label><select id="kc-class"></select></div>
    <div><label class="f" for="kc-darga">Darga</label><select id="kc-darga"></select></div>
    <div><label class="f" for="kc-boy">Boy</label><input id="kc-boy" placeholder="name"></div>
    <div><label class="f" for="kc-by">By</label><select id="kc-by"></select></div></div></div>
  <div class="card scroll"><table id="kc-table"></table></div>`,()=>drawChanges());
const origRole=window.applyRole;window.applyRole=async function(){if(origRole)await origRole();await load(true);
  const{data:u}=await sb.auth.getUser();const me=(u.user?.email||'').toLowerCase(),r=STAFF.find(s=>s.email.toLowerCase()===me);KS.ROLE=window.IS_ADMIN?'admin':r?.role||'teacher';
  watchBtn.hidden=false;chgBtn.hidden=KS.ROLE==='fluency';
  const who=$('who');if(who&&r&&!window.IS_ADMIN)who.textContent=`${u.user?.email} · ${r.role==='resource'?'resource department':'fluency'}`;};

let W={boys:[],notes:{}};
async function drawWatch(){await load(true);const db=DB();const ids=students.map(s=>s.id);
  const keepC=$('kw-class').value,keepS=$('kw-staff').value;
  $('kw-class').innerHTML='<option value="">All classes</option>'+classes.map(c=>`<option value="${c.id}">${e(c.name)}</option>`).join('');$('kw-class').value=keepC;
  $('kw-staff').innerHTML='<option value="">Anyone</option>'+STAFF.filter(s=>s.role==='fluency').map(s=>`<option value="${e(s.email)}">${e(s.name||s.email)}</option>`).join('');$('kw-staff').value=keepS;
  $('kw-acc').innerHTML=$('kw-flu').innerHTML='<tr><td class="muted">Loading…</td></tr>';
  let news,olds,notes,flags;try{[news,olds,notes,flags]=await Promise.all([KO.rows('tests_v2','*',ids),KO.rows('tests',KO.COLS,ids),db.from('watch_notes').select('*'),db.from('watch_flags').select('*').order('created_at')]);}
  catch(err){console.error(err);$('kw-acc').innerHTML='<tr><td>Could not load.</td></tr>';return;}
  if(notes.error){$('kw-acc').innerHTML='<tr><td>Run <code>sql/speed-resource.sql</code> in Supabase first.</td></tr>';$('kw-flu').innerHTML='';return;}
  W.notes={};for(const n of notes.data)W.notes[n.student_id+'|'+n.list]=n;
  const nb=KO.byBoy(news.filter(t=>t.status==='approved')),ob=KO.byBoy(olds),fl={};for(const f of flags.data||[])fl[f.student_id+'|'+f.list]=f;
  W.boys=students.map(s=>{const L=lists(nb[s.id]||[]),b=KO.boy(ob[s.id],nb[s.id],s.class_id);return{s,c:classes.find(c=>c.id===s.class_id),L,hold:b.hold,flag:{accuracy:fl[s.id+'|accuracy'],fluency:fl[s.id+'|fluency']}};});
  drawLists();drawSettings();}
function drawLists(){const cf=$('kw-class').value,sf=$('kw-staff').value,canEdit=['admin','resource'].includes(KS.ROLE),me=KS.ROLE;
  $('kw-acc').closest('.card').hidden=me==='fluency';
  for(const[list,tid,cnt]of[['accuracy','kw-acc','kw-na'],['fluency','kw-flu','kw-nf']]){
    const on=W.boys.filter(x=>x.L[list].on&&(!cf||x.s.class_id===cf)&&(!sf||W.notes[x.s.id+'|'+list]?.staff_email===sf)).sort((a,b)=>when(b.L[list].t)<when(a.L[list].t)?-1:1);
    $(cnt).textContent=`(${on.length})`;
    $(tid).innerHTML='<tr><th>Boy</th><th>Holding</th><th>Why</th><th>Last result</th><th>Working with him</th><th>Note</th></tr>'+(on.length?on.map(x=>{const t=x.L[list].t,n=W.notes[x.s.id+'|'+list]||{},k=x.s.id+'|'+list;
      const edit=canEdit||(list==='fluency'&&me==='fluency');
      return `<tr><td><b class="he">${e(studentLabel(x.s))}</b><br><span class="muted">${e(x.c?.name||'')}${x.c?.melamed?` · <bdi>${e(x.c.melamed)}</bdi>`:''}</span></td>
        <td class="he">${x.hold>13?'סיים':HEB[x.hold]}</td><td>${e(x.L[list].reason)}${x.flag[list]?.emailed_at?'<br><span class="muted" style="font-size:.8rem">emailed ✓</span>':''}</td>
        <td><span class="he">${e(KV.title(t.test,t.round))}</span><br>${chips(t)}<br><span class="muted">${new Date(when(t)).toLocaleDateString()}</span>${list==='fluency'&&+t.test.slice(1)>=2?`<br><a href="fluency/staff/d${String(+t.test.slice(1)).padStart(2,'0')}.pdf" target="_blank" rel="noopener">Staff sheets</a> · <a href="fluency/home/d${String(+t.test.slice(1)).padStart(2,'0')}.pdf" target="_blank" rel="noopener">Home sheets</a>`:''}</td>
        <td>${list==='fluency'&&canEdit?`<select data-kstaff="${k}" style="font-size:.85rem"><option value="">—</option>${STAFF.filter(s=>s.role==='fluency').map(s=>`<option value="${e(s.email)}"${n.staff_email===s.email?' selected':''}>${e(s.name||s.email)}</option>`).join('')}</select><br>`:n.staff_email?e(staffName(n.staff_email))+'<br>':''}
          <label style="display:flex;gap:5px;align-items:center;font-size:.85rem"><input type="checkbox" data-kwork="${k}" ${n.working?'checked':''} ${edit?'':'disabled'} style="width:18px;height:18px;min-height:0"> working with him</label></td>
        <td>${edit?`<textarea data-knote="${k}" placeholder="Note">${e(n.note||'')}</textarea>`:e(n.note||'')}</td></tr>`;}).join(''):`<tr><td colspan="6" class="muted">No boys on this list${cf?' in this class':''}.</td></tr>`);}}
async function saveNote(k,patch){const[student_id,list]=k.split('|');const cur=W.notes[k]||{};const{data:u}=await sb.auth.getUser();
  const row={student_id,list,note:cur.note??null,working:!!cur.working,staff_email:cur.staff_email??null,...patch,updated_by:u.user?.email,updated_at:new Date().toISOString()};
  const r=await sb.from('watch_notes').upsert(row);if(r.error){msg('Could not save.');return;}W.notes[k]=row;msg('Saved ✓');
  if(patch.staff_email&&patch.staff_email!==cur.staff_email&&window.KEM?.sendSimple){const x=W.boys.find(b=>b.s.id===student_id),t=x?.L.fluency.t;
    if(x&&t){const n=+t.test.slice(1),sheets=n>=2?`<p><a href="${e(new URL(`fluency/staff/d${String(n).padStart(2,'0')}.pdf`,location.href).href)}">His fluency staff sheets</a></p>`:'';
      const res=await KEM.sendSimple(patch.staff_email,`Kriah: ${x.s.name} is yours for fluency`,`<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6"><p><b>${e(studentLabel(x.s))}</b> (${e(x.s.name)}) was given to you for fluency.</p><p>Class: ${e(x.c?.name||'')}${x.c?.melamed?` · Melamed: <span dir="rtl">${e(x.c.melamed)}</span>`:''}<br>Test: <span dir="rtl">${e(KV.title(t.test,t.round))}</span><br>${chips(t,{plain:true})}${target(t)?` · target ${target(t)}/min`:''}<br>Why: ${e(x.L.fluency.reason)}</p>${sheets}<p><a href="${e(new URL('school.html#watch',location.href).href)}">Open Boys to watch</a></p></div>`);
      msg(res?.ok?`Saved ✓ ${staffName(patch.staff_email)} was emailed.`:`Saved ✓ (email not sent: ${res?.err||'?'})`);}}}
$('v-watch').addEventListener('change',ev=>{const d=ev.target.dataset;
  if(d.kwork)saveNote(d.kwork,{working:ev.target.checked});if(d.knote!=null)saveNote(d.knote,{note:ev.target.value.trim()||null});if(d.kstaff!=null)saveNote(d.kstaff,{staff_email:ev.target.value||null});
  if(ev.target.id==='kw-class'||ev.target.id==='kw-staff')drawLists();});
$('kw-refresh').onclick=drawWatch;
// Admin settings: the lines, the runs, the two speed notes, the targets
function drawSettings(){const box=$('kw-settings');box.hidden=!window.IS_ADMIN;if(!window.IS_ADMIN)return;
  const rows=[];for(let n=1;n<=13;n++)for(const r of(n===13?[1,2,3,4]:[1]))rows.push(['d'+n,r]);
  box.innerHTML=`<h2 style="margin-top:0;font-size:1.1rem">Speed settings (admins)</h2>
   <div class="row" style="align-items:flex-end;gap:10px 18px">${[['green','Green at % of target'],['yellow','Yellow at % of target'],['accRun','Accuracy yellows in a row'],['speedRun','Speed yellows in a row']].map(([k,l])=>`<div><label class="f">${l}</label><input type="number" data-kset="${k}" value="${e(SET[k])}" style="width:7em"></div>`).join('')}</div>
   <div class="row" style="gap:12px;margin-top:10px">${[['noteGreen','green · Fluent'],['noteYellow','yellow · Approaching Benchmark'],['noteRed','red · Needs Support']].map(([k,l])=>`<div style="flex:1;min-width:220px"><label class="f">Speed message: ${l}</label><textarea data-kset="${k}" style="width:100%;min-height:80px">${e(SET[k]||'')}</textarea></div>`).join('')}</div>
   <p class="muted" style="margin:4px 0 0;font-size:.85rem">The same for every darga. The right one goes under the accuracy message, after the line "Fluency: {fluency} sounds per minute — Benchmark: …". Left out when accuracy is red. Placeholders like {first} and {fluency} work. Rabbi Greenfeld will send the wording.</p>
   <button class="btn primary" id="kw-saveset" type="button" style="margin-top:8px">Save settings</button>
   <h3 style="margin:18px 0 6px;font-size:1rem">Target speed per test</h3><p class="muted" style="margin:0 0 6px;font-size:.85rem">Set automatically from the first 20 approved results on each test (median), then fixed for the year. Change one by typing a number. "Work out again" (end of year) recalculates every automatic target from this year's results.</p>
   <div class="scroll"><table><tr><th>Test</th><th>Target</th><th>From</th><th></th></tr>${rows.map(([t,r])=>{const x=TGT[key(t,r)];return `<tr><td class="he">${e(KV.title(t,r))}</td><td><input type="number" data-ktgt="${t}|${r}" value="${x?x.target:''}" placeholder="not set" style="width:6em"></td><td class="muted">${x?x.source==='admin'?`set by ${e(x.updated_by||'admin')}`:`first ${x.n||20} results`:'waiting for 20 approved results'}</td><td></td></tr>`;}).join('')}</table></div>
   <button class="btn" id="kw-redo" type="button" style="margin-top:8px">Work out again</button>`;}
$('v-watch').addEventListener('click',async ev=>{
  if(ev.target.id==='kw-saveset'){const v={...SET};document.querySelectorAll('[data-kset]').forEach(i=>{const k=i.dataset.kset;v[k]=i.type==='number'?+i.value:i.value;});
    if(!(v.green>v.yellow&&v.yellow>0)){msg('Green must be higher than yellow.');return;}
    const r=await sb.from('kriah_settings').upsert({key:'speed',value:v,updated_by:(await sb.auth.getUser()).data.user?.email,updated_at:new Date().toISOString()});msg(r.error?'Could not save.':'Saved ✓');await load(true);drawSettings();drawLists();}
  if(ev.target.id==='kw-redo'){if(!confirm('Work out every automatic target again from the first 20 approved results of this school year? Targets you typed by hand stay.'))return;
    const del=await sb.from('speed_targets').delete().eq('source','auto');if(del.error){msg('Could not reset.');return;}await load(true);
    const keys=[];for(let n=1;n<=13;n++)for(const r of(n===13?[1,2,3,4]:[1]))keys.push(key('d'+n,r));const made=await ensureTargets(keys);msg(`Done ✓ ${made||0} targets set.`);drawSettings();drawLists();}});
$('v-watch').addEventListener('change',async ev=>{const k=ev.target.dataset.ktgt;if(!k)return;const[test,round]=k.split('|'),v=+ev.target.value;
  const r=v>0?await sb.from('speed_targets').upsert({test,round:+round,target:v,source:'admin',school_year:schoolYear(),updated_by:(await sb.auth.getUser()).data.user?.email,updated_at:new Date().toISOString()}):await sb.from('speed_targets').delete().eq('test',test).eq('round',+round);
  msg(r.error?'Could not save the target.':'Target saved ✓');await load(true);drawSettings();});

// Score changes
let CH=[];
async function drawChanges(){const db=DB();const r=await db.from('score_changes').select('*').order('created_at',{ascending:false}).limit(1000);
  if(r.error){$('kc-table').innerHTML='<tr><td>Run <code>sql/speed-resource.sql</code> in Supabase first.</td></tr>';return;}CH=r.data;
  const kc=$('kc-class').value,kd=$('kc-darga').value,kb=$('kc-by').value;
  $('kc-class').innerHTML='<option value="">All</option>'+classes.map(c=>`<option value="${c.id}">${e(c.name)}</option>`).join('');$('kc-class').value=kc;
  $('kc-darga').innerHTML='<option value="">All</option>'+Array.from({length:13},(_,i)=>`<option value="d${i+1}">${e(KV.title('d'+(i+1)))}</option>`).join('')+'<option value="rules">כְּלָלִים</option>';$('kc-darga').value=kd;
  $('kc-by').innerHTML='<option value="">Anyone</option>'+[...new Set(CH.map(x=>x.by_email).filter(Boolean))].map(x=>`<option>${e(x)}</option>`).join('');$('kc-by').value=kb;
  drawChangeRows();}
function changeTable(list,withBoy=true){return '<tr><th>When</th><th>Darga</th>'+(withBoy?'<th>Class</th><th>Boy</th>':'')+'<th>Was</th><th>Now</th><th>What happened</th><th>By</th></tr>'+(list.length?list.map(x=>{const s=students.find(z=>z.id===x.student_id),c=classes.find(z=>z.id===x.class_id);
  return `<tr><td>${new Date(x.created_at).toLocaleString(undefined,{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}</td><td class="he">${e(KV.title(x.test,x.round))}</td>${withBoy?`<td>${e(c?.name||'')}</td><td class="he">${e(s?studentLabel(s):'')}</td>`:''}<td>${e(x.was)}</td><td>${e(x.now)}</td><td>${e(x.what)}</td><td>${e(staffName(x.by_email))}</td></tr>`;}).join(''):`<tr><td colspan="8" class="muted">No changes.</td></tr>`);}
function drawChangeRows(){const kc=$('kc-class').value,kd=$('kc-darga').value,kb=$('kc-by').value,q=$('kc-boy').value.trim();
  $('kc-table').innerHTML=changeTable(CH.filter(x=>(!kc||x.class_id===kc)&&(!kd||x.test===kd)&&(!kb||x.by_email===kb)&&(!q||studentLabel(students.find(s=>s.id===x.student_id)||{name:''}).includes(q)||(students.find(s=>s.id===x.student_id)?.name||'').toLowerCase().includes(q.toLowerCase()))));}
$('v-changes').addEventListener('change',drawChangeRows);$('kc-boy').addEventListener('input',drawChangeRows);
// A boy's own changes, for his report card
KS.changesFor=async sid=>{const db=DB();if(!db)return '';const r=await db.from('score_changes').select('*').eq('student_id',sid).order('created_at',{ascending:false});
  if(r.error||!r.data.length)return '';return `<details class="rp-other"><summary>Score changes (${r.data.length})</summary><div class="scroll"><table class="rp-dargas">${changeTable(r.data,false)}</table></div></details>`;};
if(location.hash==='#watch')addEventListener('load',()=>setTimeout(()=>{if(!watchBtn.hidden)watchBtn.click();},2500));
})();
