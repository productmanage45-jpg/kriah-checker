// ===== Reports: class overview and student report cards (updates automatically from saved tests) =====
(function(){
// Score thresholds (percent of letters read correctly)
const MASTERED=95,PASSING=85,PRACTICE=70;
const STATUS=[[MASTERED,'Mastered','m'],[PASSING,'Passing','p'],[PRACTICE,'Needs practice','n'],[-1,'Not yet','x']];
const statusOf=s=>s==null?['Not tested','t']:STATUS.find(([min])=>s>=min).slice(1);
const LEVELS=window.KRIAH_LEVELS||[];
let tests=[],cls='',student=null,card=null;

// ---- Scoring ----
function letterCount(text){return splitWords(text).reduce((n,w)=>n+segments(w).length,0);}
// Darga tests store their score (items read correctly out of the sheet); NA = not tested. Older tests: % of letters.
function score(t){if(t.na)return null;if(t.raw_score!=null&&t.max_score)return Math.round(100*t.raw_score/t.max_score);
  const total=letterCount(t.passage_text||'');if(!total)return null;
  const marked=new Set((t.teacher_marks||[]).map(m=>m.w+':'+m.c)).size;return Math.max(0,Math.round(100*(1-marked/total)));}
function mistakeDetails(t){const words=splitWords(t.passage_text||''),out={nikud:[],letter:[],missing:0};
  for(const m of t.teacher_marks||[]){const seg=segments(words[m.w]||'')[m.c]||'';
    if(m.type==='missing'){out.missing++;continue;}
    if(m.type==='letter'){out.letter.push(seg[0]);continue;}
    let name=null;for(const ch of seg)if(VNAME[ch]){name=VNAME[ch];break;}
    if(!name&&seg.includes('ו\u05BC'))name='shuruk';if(!name&&seg[0]==='ו'&&seg.includes('\u05B9'))name='cholam';
    out.nikud.push(name||'other');}
  return out;}
const fmtDate=d=>new Date(d).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});

// ---- Build UI ----
const css=document.createElement('style');css.textContent=`
.rp-chip{display:inline-block;padding:2px 10px;border-radius:999px;font-size:.82rem;font-weight:600;white-space:nowrap}
.rp-m{background:var(--good-bg);color:var(--good)}.rp-p{background:#e3f1e6;color:#3f7a4f}.rp-n{background:var(--yel-bg);color:var(--yel)}
.rp-x{background:var(--miss-bg);color:var(--miss)}.rp-t{background:transparent;color:var(--soft);border:1px dashed var(--line)}
@media (prefers-color-scheme:dark){.rp-p{background:#22392a;color:#9fd8b0}}
.rp-grid{table-layout:fixed;border-collapse:collapse;width:max-content}
.rp-grid td,.rp-grid th{text-align:center;padding:2px;height:44px;font-size:.82rem;width:54px;border-bottom:1px solid var(--line)}
.rp-grid th{height:44px;vertical-align:bottom;padding-bottom:6px}
.rp-grid td:first-child,.rp-grid th:first-child{text-align:start;white-space:nowrap;width:210px;padding-inline-start:8px;position:sticky;inset-inline-start:0;background:var(--card);z-index:1}
.rp-grid td:nth-child(2),.rp-grid th:nth-child(2){width:64px;font-weight:600}
.rp-grid td:last-child,.rp-grid th:last-child{width:100px;white-space:nowrap}
.rp-grid td:first-child b{font-family:'Frank Ruhl Libre',serif;font-size:1.05rem}
.rp-grid tr.click:hover td{background:color-mix(in srgb,var(--accent) 7%,var(--card))}
.rp-grid .sofi{font-size:.72rem}
.rp-cell{display:block;border-radius:6px;padding:3px 0;line-height:1.15;font-weight:600;margin:0 1px;white-space:nowrap}
.rp-cell{direction:ltr;unicode-bidi:isolate}
.rp-cell small{display:block;font-weight:400;font-size:.7rem;opacity:.85}
.rp-g{background:var(--good-bg);color:var(--good)}.rp-y{background:var(--yel-bg);color:var(--yel)}.rp-r{background:var(--miss-bg);color:var(--miss)}
.rp-o{background:#fde4c8;color:#9a4d06}.rp-a{background:color-mix(in srgb,var(--soft) 13%,transparent);color:var(--soft)}
@media (prefers-color-scheme:dark){.rp-o{background:#4a3018;color:#f5b77a}}
.rp-dargas th{text-align:start}.rp-dargas tr.rp-open td:not(:first-child),.rp-dargas tr:not(.rp-slot) td:not(:first-child){direction:ltr;unicode-bidi:isolate;text-align:right}.rp-dargas td{padding:8px;border-bottom:1px solid var(--line);vertical-align:middle;white-space:nowrap}
.rp-dargas tr.rp-older td{color:var(--soft);font-size:.9rem;border-bottom-style:dashed}
.rp-dargas tr.rp-open{cursor:pointer}.rp-dargas tr.rp-open:hover td,.rp-dargas tr.rp-open.on td{background:color-mix(in srgb,var(--accent) 7%,var(--card))}
.rp-arrow{display:inline-block;width:1em;color:var(--soft);transition:transform .15s}.rp-dargas tr.on .rp-arrow{transform:rotate(-90deg)}
.rp-dargas td.rp-detail{white-space:normal;padding:12px 16px 16px;background:color-mix(in srgb,var(--accent) 3%,var(--card));border-bottom:2px solid var(--line)}
.rp-dhead{font-weight:600}.rp-dsec{margin:12px 0 4px}
.rp-lchips{display:flex;flex-direction:row-reverse;justify-content:flex-end;flex-wrap:wrap-reverse;gap:6px;margin-top:6px}.rp-lchips span{font:700 1.4rem/1.3 'Frank Ruhl Libre',serif;border:1px solid var(--line);border-radius:8px;padding:2px 10px;background:var(--card)}
.rp-tries{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
.rp-other summary{cursor:pointer;margin:14px 0 6px;font-weight:600}
@media print{.rp-arrow{display:none}}
.rp-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap}
.rp-big{font-size:1.25rem;font-weight:600;margin:4px 0}
.rp-bar{height:14px;border-radius:999px;background:var(--line);overflow:hidden;margin:6px 0}.rp-bar i{display:block;height:100%;background:var(--good)}
.rp-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px;margin:10px 0}
.rp-cards div{border:1px solid var(--line);border-radius:12px;padding:10px}.rp-cards b{display:block;font-size:1.35rem}
.rp-he{font-family:'Frank Ruhl Libre',serif;font-size:1.15rem}
.rp-ws .verse{font-size:clamp(1.6rem,4.5vw,2.4rem);cursor:default}.rp-ws .verse .L{cursor:default}.rp-ws .verse .L:hover{background:none}
.rp-ws{padding:10px 4px 16px}.rp-ws audio{margin:6px auto}.rp-ws .rec-row{margin-top:4px}
.rp-small{padding:4px 10px;font-size:.85rem}
.rp-sec{font-size:1.05rem;margin:22px 0 8px;padding-top:14px;border-top:2px solid var(--line)}
.rp-skills td{padding:13px 8px;border-bottom:2px solid var(--line);vertical-align:middle}
.rp-skills tr:nth-child(odd) td{background:color-mix(in srgb,var(--accent) 5%,transparent)}
.rp-skills td:first-child{font-size:1.05rem}
.rp-wsbox{border:1px dashed var(--line);border-radius:14px;padding:4px 14px 14px;margin-top:12px}
.rp-chips{display:flex;flex-wrap:wrap;gap:6px 16px}.rp-chips label{display:flex;align-items:center;gap:5px}.rp-chips input{width:18px;height:18px;min-height:0}
@media print{header,#msg,nav,.no-print,section.card:not(#rp-card),#v-reports>.card:not(#rp-card){display:none!important}
  body{background:#fff;color:#000}.wrap{max-width:none;padding:0}#rp-card{border:0;box-shadow:none}.rp-grid{display:none}}`;
document.head.append(css);

const btn=document.createElement('button');btn.className='btn';btn.type='button';btn.dataset.view='reports';btn.textContent='Reports';
$('signout').before(btn);
const sec=document.createElement('section');sec.id='v-reports';sec.hidden=true;
sec.innerHTML=`<div class="card no-print"><div class="row">
    <div><label class="f" for="rp-class">Class</label><select id="rp-class"></select></div>
    <button class="btn" id="rp-refresh" type="button">Refresh</button>
    <button class="btn primary" id="rp-email" type="button">Email parents (this class)</button></div>
    <p class="muted">Each box shows <b>correct / total</b> with the fluency (per minute) under it, in each darga's own green / yellow / red, the same cut-offs as the parent emails.
      Orange = NA. Gray = counted as passed (darga <bdi>א</bdi> and darga <bdi>ב</bdi>, for everyone) or skipped (darga <bdi>ה</bdi>). For <bdi>א</bdi> and <bdi>ב</bdi> the box shows the Correct LPM over the LPM.
      Point at a box for the date, errors and letters missed. Click a student for the report card.</p></div>
  <div class="card scroll no-print" id="rp-bulk" hidden></div>
  <div class="card scroll no-print" id="rp-overview" dir="rtl"></div>
  <div class="card" id="rp-card" hidden></div>`;
$('v-classes').after(sec);

// Show/hide alongside the other tabs
document.querySelectorAll('#nav [data-view]').forEach(b=>{if(b!==btn)b.addEventListener('click',()=>{sec.hidden=true;btn.classList.remove('on');});});
btn.onclick=async()=>{for(const v of['setup','login','test','review','classes'])$('v-'+v).hidden=true;
  document.querySelectorAll('#nav [data-view]').forEach(b=>b.classList.toggle('on',b===btn));sec.hidden=false;msg('');
  fillClasses();await load();};
function fillClasses(){const keep=$('rp-class').value;$('rp-class').innerHTML=classes.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('');if(keep)$('rp-class').value=keep;}
$('rp-class').onchange=()=>{$('rp-bulk').hidden=true;load();};$('rp-refresh').onclick=load;

async function load(){
  cls=$('rp-class').value;if(!cls){$('rp-overview').innerHTML='<p>Add a class first.</p>';return;}
  msg('Loading…');
  const r=await sb.from('tests').select('id,student_id,passage_title,passage_text,teacher_marks,created_at,audio_path,duration,level_id,raw_score:score,max_score,na,fluency,errors,letters_missed,source').eq('class_id',cls).order('created_at',{ascending:true}).limit(5000);
  if(r.error){msg('Could not load tests.');return;}msg('');
  tests=r.data.map(t=>({...t,score:score(t),level:KB.levelOf(t)}));
  drawOverview();if(student&&students.some(s=>s.id===student&&s.class_id===cls))drawCard(student);else $('rp-card').hidden=true;
}
// ---- Each test as the old sheet showed it: correct / total, fluency, errors, letters missed; colors from each darga's cut-offs ----
const GRID=LEVELS.filter(l=>l.counts);                    // ה-ח is an extra sheet, not a darga of its own
const ASSUMED=['l1','l2'],FOLLOWS={l5:'l4'};             // same rules as banks.js (§6.5)
const kbt=t=>t?{...t,score:t.raw_score}:null;              // banks.js reads the raw score
const hasMark=t=>t.level&&(t.na||t.score!=null||t.raw_score!=null);
function latestByLevel(list){const m=new Map();for(const t of list)if(hasMark(t))m.set(t.level.id,t);return m;}
const passedFn=by=>KB.passedWith(id=>kbt(by.get(id)));
function holding(by){const p=passedFn(by);return KB.SEQUENCE.find(l=>!p(l.id))||null;}
// g / y / r = the darga's green / yellow / red, o = NA, a = counted as passed, t = not tested
function colorFor(l,t,passed){if(ASSUMED.includes(l.id))return 'a';
  if(!t)return FOLLOWS[l.id]&&passed?.(l.id)?'a':'t';if(t.na)return 'o';
  const c=KB.colorOf(KB.result(kbt(t)),l.id);return c==='na'?'t':c[0];}
const LABEL={g:'Green',y:'Yellow',r:'Red',o:'NA',a:'Counted as passed',t:'Not tested'};
const PARENT={g:'Mastered',y:'Passing',r:'Not yet',o:'NA',a:'Passed',t:'Not tested'};
const rnd=x=>x==null?'':Math.round(x);
const isLpm=t=>ASSUMED.includes(t?.level?.id);            // א / ב: Letters Per Minute and Correct LPM
function markOf(t){if(!t)return '';if(t.na)return 'NA';
  if(t.raw_score!=null&&t.max_score)return `${t.raw_score}/${t.max_score}`;
  if(t.raw_score!=null)return String(t.raw_score);
  return t.score!=null?t.score+'%':'';}
function tipOf(t){if(!t)return '';const p=[fmtDate(t.created_at)];
  if(isLpm(t)){if(t.fluency!=null)p.push(`LPM ${rnd(t.fluency)}`);if(t.raw_score!=null)p.push(`Correct LPM ${t.raw_score}`);}
  else if(t.fluency!=null&&!t.na)p.push(`Fluency ${rnd(t.fluency)}/min`);
  if(t.errors!=null)p.push(`${t.errors} error${t.errors===1?'':'s'}`);if(t.letters_missed)p.push(`Missed: ${t.letters_missed}`);
  if(t.source==='old-sheet')p.push('from the old system');return p.join(' · ');}
function cellOf(l,t,passed){const c=colorFor(l,t,passed);
  if(!t)return c==='a'?(ASSUMED.includes(l.id)?'<span class="rp-cell rp-a" title="Everyone counts as passed">✓<small>passed</small></span>'
    :`<span class="rp-cell rp-a" title="Skipped (passes with ד)">skipped</span>`):'';
  const flu=!t.na&&t.fluency!=null?`<small>${rnd(t.fluency)}/min</small>`:'';
  return `<span class="rp-cell rp-${c}" title="${esc(tipOf(t))}">${esc(markOf(t))||'✓'}${flu}</span>`;}

function drawOverview(){
  const kids=students.filter(s=>s.class_id===cls);
  // Only dargas someone in this class has marks on (plus א / ב, and ה once ד is in), so the grid stays short
  const ids=new Set(kids.length?tests.filter(t=>hasMark(t)&&kids.some(k=>k.id===t.student_id)).map(t=>t.level.id):[]);
  const COLS=GRID.filter(l=>ASSUMED.includes(l.id)||ids.has(l.id)||(FOLLOWS[l.id]&&ids.has(FOLLOWS[l.id])));
  const head=`<tr><th>Student</th><th>Now on</th>${COLS.map(l=>`<th title="${esc(l.title)}" dir="rtl"${l.num?' class="rp-he"':' class="sofi"'}>${esc(l.n)}</th>`).join('')}<th>Last test</th></tr>`;
  const rows=kids.map(s=>{const mine=tests.filter(t=>t.student_id===s.id),by=latestByLevel(mine),passed=passedFn(by),h=KB.SEQUENCE.find(l=>!passed(l.id));
    const last=mine[mine.length-1];
    return `<tr class="click" data-sid="${s.id}"><td><b>${esc(studentLabel(s))}</b></td><td>${h?`<span class="rp-he" dir="rtl">${esc(h.n)}</span>`:'✓ all'}</td>`+
      COLS.map(l=>`<td>${cellOf(l,by.get(l.id),passed)}</td>`).join('')+
      `<td>${last?fmtDate(last.created_at):'—'}</td></tr>`;}).join('');
  $('rp-overview').innerHTML=kids.length?`<table class="rp-grid" dir="rtl">${head}${rows}</table>`:'<p>No students in this class.</p>';
}
$('rp-overview').onclick=e=>{const tr=e.target.closest('tr[data-sid]');if(tr)drawCard(tr.dataset.sid);};

// Report card table: one short row per darga (his latest test). Click a row to open everything about that test underneath.
const correctOf=t=>t.na?'NA':isLpm(t)?(t.raw_score!=null?`${t.raw_score} <span class="muted">correct LPM</span>`:''):esc(markOf(t));
const fluOf=t=>!t.na&&t.fluency!=null?`${rnd(t.fluency)} <span class="muted">${isLpm(t)?'LPM':'/min'}</span>`:'';
function dargaTable(mine,passed){
  const name=l=>`<b class="rp-he" dir="rtl">${esc(l.title)}</b>`;
  const out=[];
  for(const l of GRID){const list=mine.filter(t=>t.level?.id===l.id&&hasMark(t));
    if(!list.length){const c=colorFor(l,null,passed);
      if(c==='a')out.push(`<tr><td><span class="rp-arrow"></span> ${name(l)}</td><td><span class="rp-chip rp-a">${ASSUMED.includes(l.id)?'Counted as passed':'Skipped'}</span></td><td></td><td></td><td></td><td></td></tr>`);
      continue;}
    const t=list[list.length-1],c=colorFor(l,t,passed);
    out.push(`<tr class="rp-open" data-open="${t.id}" data-slot="${l.id}"><td><span class="rp-arrow">◂</span> ${name(l)}${list.length>1?` <span class="muted">· ${list.length} tries</span>`:''}</td>
      <td><span class="rp-chip rp-${c}">${LABEL[c]}</span></td><td>${correctOf(t)}</td><td>${fluOf(t)}</td><td>${t.errors??''}</td><td>${fmtDate(t.created_at)}</td></tr>
      <tr class="rp-slot" id="slot-${l.id}" hidden><td colspan="6" class="rp-detail rp-ws" dir="ltr"></td></tr>`);}
  return out.join('');}
// Readings that aren't a darga test (older practice passages)
function otherTable(mine){const list=mine.filter(t=>!t.level).reverse();if(!list.length)return '';
  return `<details class="rp-other"><summary>Other readings (${list.length})</summary><div class="scroll"><table class="rp-dargas" dir="rtl">${list.map(t=>
    `<tr class="rp-open" data-open="${t.id}" data-slot="o${t.id}"><td><span class="rp-arrow">◂</span> <span class="rp-he" dir="rtl">${esc(t.passage_title||'')}</span></td><td>${t.score!=null?t.score+'%':''}</td><td>${fmtDate(t.created_at)}</td></tr>
     <tr class="rp-slot" id="slot-o${t.id}" hidden><td colspan="3" class="rp-detail rp-ws" dir="ltr"></td></tr>`).join('')}</table></div></details>`;}
// Everything about one test
function detailHtml(t,others){
  const d=mistakeDetails(t),marked=(t.teacher_marks||[]).length,hasText=!!(t.passage_text||'').trim();
  const lm=(t.letters_missed||'').split(',').map(x=>x.trim()).filter(Boolean);
  const facts=[fmtDate(t.created_at)];
  if(t.duration)facts.push('⏱ '+readTime(t));
  if(isLpm(t)){if(t.fluency!=null)facts.push(`LPM ${rnd(t.fluency)}`);if(t.raw_score!=null)facts.push(`Correct LPM ${t.raw_score}`);}
  else if(!t.na&&markOf(t)){facts.push(`Correct ${markOf(t)}`);if(t.fluency!=null&&!t.duration)facts.push(`${rnd(t.fluency)}/min`);}
  if(t.errors!=null)facts.push(`${t.errors} error${t.errors===1?'':'s'}`);
  if(t.source==='old-sheet')facts.push('from the old system');
  return `<div class="rp-dhead">${facts.map(esc).join(' · ')}</div>
    ${t.na?'<p style="margin:6px 0">Marked NA: he has not been tested on this darga yet.</p>':''}
    ${lm.length?`<div class="rp-dsec"><b>Letters missed</b><div class="rp-lchips">${lm.map(x=>`<span>${esc(x)}</span>`).join('')}</div></div>`:''}
    ${hasText?`<div class="rp-dsec"><b>Mistakes</b> <span class="muted">${d.nikud.length} nikud · ${d.letter.length} letter · ${d.missing} skipped</span>
        <ul class="legend"><li><i style="background:var(--yel-bg)"></i>Letter mistake</li><li><i style="background:var(--miss-bg)"></i>Nikud mistake</li><li><i style="background:var(--blue-bg)"></i>Skipped</li></ul>
        <div class="verse" dir="rtl" lang="he"></div><audio controls preload="none" hidden></audio></div>`
      :t.errors?'<p class="muted" style="margin:6px 0">The old system kept how many errors, not which words.</p>':''}
    <div class="rec-row no-print" style="justify-content:flex-start">
      ${hasText?`<button class="btn rp-small" type="button" data-share-test="${t.id}">Copy link for parents</button>`:''}
      ${marked||lm.length?`<button class="btn rp-small" type="button" data-ws-from="${t.id}">Practice worksheet from these mistakes</button>`:''}
      <button class="btn rp-small no" type="button" data-del="${t.id}">Delete</button></div>
    ${others.length?`<div class="rp-dsec"><b>Other tries on this darga</b><div class="rp-tries">${others.map(o=>`<button class="btn rp-small" type="button" data-try="${o.id}">${fmtDate(o.created_at)} · ${esc(markOf(o)||'—')}</button>`).join('')}</div></div>`:''}`;}
async function openDetail(slot,tid){const t=tests.find(x=>x.id===tid);if(!t||!slot)return;
  const others=t.level?tests.filter(x=>x.student_id===t.student_id&&x!==t&&x.level?.id===t.level.id&&hasMark(x)).reverse():[];
  const cell=slot.querySelector('td');cell.innerHTML=detailHtml(t,others);
  const v=cell.querySelector('.verse');if(!v)return;drawVerse(v,t.passage_text,listToMarks(t.teacher_marks));
  const u=await signed(t.audio_path,3600),a=cell.querySelector('audio');if(u&&a){a.src=u;a.hidden=false;}}

function drawCard(sid){
  student=sid;const s=students.find(x=>x.id===sid),c=classes.find(x=>x.id===s?.class_id);
  const mine=tests.filter(t=>t.student_id===sid),by=latestByLevel(mine),passed=passedFn(by),h=KB.SEQUENCE.find(l=>!passed(l.id));
  const nPassed=KB.SEQUENCE.filter(l=>passed(l.id)).length,total=KB.SEQUENCE.length;
  const scored=mine.filter(t=>t.score!=null),avg=scored.length?Math.round(scored.reduce((a,t)=>a+t.score,0)/scored.length):null;
  const recent=scored.slice(-5),trend=recent.length>1?recent[recent.length-1].score-recent[0].score:0;
  // mistake patterns (marked tests) and letters missed (letter tests, as on the old sheet)
  const nk={},lt={};let miss=0;for(const t of mine){const d=mistakeDetails(t);d.nikud.forEach(n=>nk[n]=(nk[n]||0)+1);d.letter.forEach(x=>lt[x]=(lt[x]||0)+1);miss+=d.missing;}
  const top=(o,k)=>Object.entries(o).sort((a,b)=>b[1]-a[1]).slice(0,k);
  const nkTop=top(nk,4),ltTop=top(lt,4);
  const missed=[...new Set(['l1','l2','l3'].flatMap(id=>(by.get(id)?.letters_missed||'').split(',').map(x=>x.trim()).filter(Boolean)))];
  const wsLetters=ltTop.length?ltTop.slice(0,3).map(([x])=>x):missed.map(x=>x[0]).filter((x,i,a)=>a.indexOf(x)===i).slice(0,3);
  $('rp-card').innerHTML=`
    <div class="rp-head" dir="rtl"><div><h2 style="margin:0" class="rp-he" dir="rtl">${esc(studentLabel(s))}</h2><p class="muted" style="margin:2px 0">${esc(c?.name||'')} · Kriah report · ${fmtDate(Date.now())}</p></div>
      <div class="no-print" style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" type="button" data-share-report="1">Copy link for parents</button>
      <button class="btn primary" type="button" onclick="window.print()">Print / Save as PDF</button></div></div>
    <p class="rp-big">${h?`Now working on: <span class="rp-he" dir="rtl">${esc(h.title)}</span>`:'All dargas passed ✓'}</p>
    <div class="rp-bar" title="${nPassed} of ${total}"><i style="width:${Math.round(100*nPassed/total)}%"></i></div>
    <p class="muted" style="margin:0">${nPassed} of ${total} dargas passed</p>
    <h3 class="rp-sec">Dargas</h3>
    <div class="scroll"><table class="rp-dargas" dir="rtl"><tr><th>Darga</th><th>Result</th><th>Correct</th><th>Fluency</th><th>Errors</th><th>Date</th></tr>${dargaTable(mine,passed)||'<tr><td colspan="6">No tests yet.</td></tr>'}</table></div>
    <p class="muted no-print" style="margin:6px 0 0">Click a darga to see exactly what he got wrong, hear the recording, and see other tries.</p>
    ${otherTable(mine)}
    <h3 class="rp-sec">What to practice</h3>
    <p style="margin:0">${missed.length?`Letters missed on the letter tests: <b class="rp-he" dir="rtl">${esc(missed.join(', '))}</b>. `:''}${nkTop.length?'Nikud mistakes: '+nkTop.map(([n,k])=>`<b>${esc(n)}</b> ×${k}`).join(', ')+'. ':''}${ltTop.length?'Letter mistakes: '+ltTop.map(([n,k])=>`<b class="rp-he">${esc(n)}</b> ×${k}`).join(', ')+'. ':''}${miss?`Skipped letters: ${miss}.`:''}${!missed.length&&!nkTop.length&&!ltTop.length&&!miss?'No mistakes recorded yet.':''}</p>
    <div class="no-print rp-wsbox">
      <h3 style="font-size:1rem;margin:14px 0 6px">Practice worksheet</h3>
      <div class="rp-chips">${Object.keys(NK).map(n=>`<label><input type="checkbox" value="${n}" data-wsn ${nkTop.slice(0,3).some(([x])=>x===n)?'checked':''}> ${n} <span class="rp-he">${NK_SHOW[n]}</span></label>`).join('')}</div>
      <div class="row" style="margin-top:8px">
        <div><label class="f" for="ws-letters">Letters (optional)</label><input id="ws-letters" dir="rtl" style="width:9em" value="${esc(wsLetters.join(' '))}"></div>
        <div><label class="f" for="ws-per">Words per section</label><select id="ws-per">${[4,8,12,16,20,24].map(n=>`<option${n===8?" selected":""}>${n}</option>`).join("")}</select></div>
        <button class="btn primary" type="button" data-ws-make="1">Create worksheet</button>
        <button class="btn" type="button" data-ws-test="1">Test with these words</button></div>
    </div>
    <h3 class="rp-sec">Overview</h3>
    <div class="rp-cards">
      <div><b>${mine.length}</b>tests taken</div>
      <div><b>${avg!=null?avg+'%':'—'}</b>average accuracy</div>
      <div><b>${recent.length>1?(trend>0?'▲ ':trend<0?'▼ ':'')+Math.abs(trend)+' pts':'—'}</b>trend (last ${recent.length} tests)</div>
      <div><b>${mine.length?fmtDate(mine[mine.length-1].created_at):'—'}</b>last test</div></div>`;
  card=summarize(sid);
  $('rp-card').hidden=false;$('rp-card').scrollIntoView({behavior:'smooth'});
}

function summarize(sid){const s=students.find(x=>x.id===sid),c=classes.find(x=>x.id===s?.class_id);
  const mine=tests.filter(t=>t.student_id===sid),by=latestByLevel(mine),passed=passedFn(by),h=KB.SEQUENCE.find(l=>!passed(l.id));
  const scored=mine.filter(t=>t.score!=null);
  return{s,name:s?.name||'',cls:c?.name||'',holding:h?h.title:'All dargas passed',
    passed:KB.SEQUENCE.filter(l=>passed(l.id)).length,total:KB.SEQUENCE.length,
    avg:scored.length?Math.round(scored.reduce((a,t)=>a+t.score,0)/scored.length):null,
    skills:GRID.map(l=>{const t=by.get(l.id);return{n:l.n,d:l.d,ex:l.ex,st:PARENT[colorFor(l,t,passed)],sc:t?.score??null};}),tests:mine};}
async function reportPayload(sum){const list=[];for(const t of sum.tests.slice(-10).reverse())list.push(testPayload(t,null));          // parents see the marked reading, not the recording
  return{v:1,name:sum.name,cls:sum.cls,made:Date.now(),holding:sum.holding,passed:sum.passed,total:sum.total,avg:sum.avg,skills:sum.skills,tests:list};}
// ---- Parent emails: designed HTML email, sent from the teacher's Gmail or pasted into Gmail ----
// The school's Google OAuth Client ID (not a secret). Empty = the "Send from my Gmail" buttons stay hidden.
const GOOGLE_CLIENT_ID='';
function emailText(r){
  const first=splitName(r.name).first||r.name;
  return{subject:`Kriah report: ${r.name}`,
    body:`Dear Parents of ${r.name} sheyichye,\n\nHere is ${first}'s kriah report from ${r.cls}. You can see each reading test with the mistakes marked:\n\n${r.link}\n\nThank you,\nOholei Torah`};}
const scoreColors=s=>s==null?['#5b6b62','#eef2ef']:s>=95?['#2f7d52','#dcefe3']:s>=85?['#3f7a4f','#e3f1e6']:s>=70?['#7a5600','#ffe58f']:['#b8441a','#fbe1d3'];
function emailHtml(r){
  const e=esc,first=splitName(r.name).first||r.name,pct=r.total?Math.round(100*r.passed/r.total):0,[fg,bg]=scoreColors(r.latest?.score);
  const latest=r.latest?`<tr><td style="padding:14px 18px;border-top:1px solid #e3e9e4">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
        <td style="font-size:13px;color:#5b6b62">Latest test</td>
        <td rowspan="2" align="right" style="vertical-align:middle"><span style="display:inline-block;background:${bg};color:${fg};font-weight:bold;font-size:18px;padding:6px 14px;border-radius:999px">${r.latest.score!=null?r.latest.score+'%':'—'}</span></td></tr>
        <tr><td style="font-size:16px;font-weight:bold;color:#1f2a24"><span dir="auto">${e(r.latest.title)}</span> <span style="font-weight:normal;color:#5b6b62;font-size:13px">· ${e(new Date(r.latest.date).toLocaleDateString())}</span></td></tr></table></td></tr>`:'';
  return `<!doctype html><html><body style="margin:0;padding:0;background:#f3f6f1">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f6f1;font-family:Arial,Helvetica,sans-serif"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #d8e0d9;border-radius:14px;overflow:hidden">
  <tr><td style="background:#24577a;padding:18px 22px">
    <table role="presentation" cellpadding="0" cellspacing="0"><tr>
      <td style="width:46px;height:46px;background:#ffffff;border-radius:11px;text-align:center;vertical-align:middle;font:bold 30px Georgia,'Times New Roman',serif;color:#24577a">א</td>
      <td style="padding-left:14px;color:#ffffff"><div style="font-size:19px;font-weight:bold">Kriah Report</div><div style="font-size:13px;color:#d6e4ee">Oholei Torah · ${e(r.cls||'')}</div></td></tr></table></td></tr>
  <tr><td style="padding:22px 24px 8px;font-size:15px;line-height:1.6;color:#1f2a24">
    Dear Parents of <b>${e(r.name)}</b> sheyichye,<br><br>Here is ${e(first)}'s kriah report. You can see each reading test with the mistakes marked.</td></tr>
  <tr><td style="padding:10px 24px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7faf8;border:1px solid #e3e9e4;border-radius:12px">
      <tr><td style="padding:16px 18px 6px"><div style="font-size:13px;color:#5b6b62">Now working on</div>
        <div style="font-size:17px;font-weight:bold;color:#1f2a24;margin-top:2px;text-align:left"><span dir="auto">${e(r.holding||'')}</span></div></td></tr>
      <tr><td style="padding:6px 18px 4px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#d8e0d9;border-radius:999px"><tr>
        ${pct>0?`<td width="${pct}%" style="background:#2f7d52;height:12px;border-radius:999px;font-size:1px;line-height:1px">&nbsp;</td>`:''}${pct<100?`<td style="height:12px;font-size:1px;line-height:1px">&nbsp;</td>`:''}</tr></table></td></tr>
      <tr><td style="padding:2px 18px 14px;font-size:13px;color:#5b6b62">${r.passed} of ${r.total} reading levels passed${r.avg!=null?` · average accuracy ${r.avg}%`:''}</td></tr>
      ${latest}
    </table></td></tr>
  <tr><td align="center" style="padding:20px 24px 6px">
    <a href="${e(r.link)}" style="display:inline-block;background:#24577a;color:#ffffff;text-decoration:none;font-weight:bold;font-size:16px;padding:14px 28px;border-radius:10px">View the full report</a></td></tr>
  <tr><td style="padding:14px 24px 22px;font-size:12.5px;line-height:1.6;color:#5b6b62">
    Thank you,<br><b style="color:#1f2a24">Oholei Torah</b></td></tr>
</table></td></tr></table></body></html>`;}
const csvCell=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
let bulkRows=[];
$('rp-email').onclick=async()=>{
  const kids=students.filter(s=>s.class_id===cls);if(!kids.length){msg('No students in this class.');return;}
  $('rp-email').disabled=true;bulkRows=[];let n=0;
  try{for(const k of kids){n++;msg(`Preparing parent emails… ${n} of ${kids.length}`);const sum=summarize(k.id);
      if(!sum.tests.length){bulkRows.push({name:k.name,first_he:k.first_he,last_he:k.last_he,email:k.parent_email||'',link:null});continue;}
      const last=sum.tests[sum.tests.length-1];
      const link=await makeLink(await reportPayload(sum));
      bulkRows.push({name:k.name,first_he:k.first_he,last_he:k.last_he,email:k.parent_email||'',link,cls:sum.cls,holding:sum.holding,passed:sum.passed,total:sum.total,avg:sum.avg,
        latest:{title:last.passage_title,score:last.score,date:last.created_at}});}
    drawBulk();msg('Parent emails ready ✓');}
  catch(e){console.error(e);msg('Could not prepare the emails. Check the internet connection.');}
  finally{$('rp-email').disabled=false;}};
function drawBulk(){
  const ready=bulkRows.filter(r=>r.link&&r.email).length,noEmail=bulkRows.filter(r=>r.link&&!r.email).length,noTests=bulkRows.filter(r=>!r.link).length;
  const gm=!!GOOGLE_CLIENT_ID,firstReady=bulkRows.findIndex(r=>r.link);
  $('rp-bulk').innerHTML=`<div class="rp-head"><h2 style="margin:0;font-size:1.05rem">Parent emails</h2>
      <div style="display:flex;gap:8px;flex-wrap:wrap">${gm&&ready?`<button class="btn primary" type="button" data-bulk-sendall="1">Send all ${ready} from my Gmail</button>`:''}
        ${firstReady>=0?`<button class="btn" type="button" data-bulk-preview="${firstReady}">Preview email</button>`:''}
        <button class="btn" type="button" data-bulk-csv="1">Download list (CSV)</button><button class="btn" type="button" data-bulk-close="1">Close</button></div></div>
    <p class="muted">${ready} ready to send${noEmail?` · ${noEmail} without a parent email (add it in Classes)`:''}${noTests?` · ${noTests} with no tests yet`:''}.
      ${gm?'Send them all at once from your Gmail, or one by one.':'For each family: click <b>Copy email</b>, then <b>Gmail</b>, paste into the message (Ctrl+V) and press Send.'}</p>
    <div id="rp-sendprog" class="muted" hidden></div>
    <table><tr><th>Student</th><th>Parent email</th><th></th></tr>${bulkRows.map((r,i)=>`<tr><td><b><bdi>${esc(studentLabel(r))}</bdi></b></td><td>${r.email?esc(r.email):'<span class="muted">—</span>'}</td><td id="rp-row-${i}">${!r.link?'<span class="muted">no tests yet</span>':
      (gm&&r.email?`<button class="btn rp-small primary" type="button" data-bulk-send="${i}">${r.sent?'Sent ✓':'Send'}</button> `:'')+
      `<button class="btn rp-small" type="button" data-bulk-copyhtml="${i}">Copy email</button> <button class="btn rp-small" type="button" data-bulk-gmail="${i}">Gmail</button> <button class="btn rp-small" type="button" data-bulk-copy="${i}">Copy link</button>`}</td></tr>`).join('')}</table>`;
  $('rp-bulk').hidden=false;$('rp-bulk').scrollIntoView({behavior:'smooth'});
  if(gm)loadGis();}

// ---- Gmail sending (only when GOOGLE_CLIENT_ID is set) ----
let gToken=null,gExp=0;
function loadGis(){if(window.google?.accounts||document.getElementById('gis-script'))return;const s=document.createElement('script');s.id='gis-script';s.src='https://accounts.google.com/gsi/client';s.async=true;document.head.append(s);}
function getToken(){return new Promise((res,rej)=>{
  if(gToken&&Date.now()<gExp-60000)return res(gToken);
  if(!window.google?.accounts?.oauth2)return rej(new Error('Google is still loading. Click again in a moment.'));
  const SEND='https://www.googleapis.com/auth/gmail.send';
  google.accounts.oauth2.initTokenClient({client_id:GOOGLE_CLIENT_ID,scope:SEND,
    callback:t=>{if(t.error||!google.accounts.oauth2.hasGrantedAllScopes(t,SEND))return rej(new Error('Google did not give permission. Click again and tick every box.'));
      gToken=t.access_token;gExp=Date.now()+t.expires_in*1000;res(gToken);},
    error_callback:e=>rej(new Error(e?.type==='popup_closed'?'The Google window was closed.':'Allow pop-ups for this site and try again.'))}).requestAccessToken();});}
const utf8b64=s=>{const b=new TextEncoder().encode(s);let x='';for(let i=0;i<b.length;i+=8192)x+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(x);};
const wrap76=s=>s.replace(/.{1,76}/g,m=>m+'\r\n');
function mimeMessage(r){const m=emailText(r),b='alt_'+Math.random().toString(36).slice(2);
  return[`To: ${r.email}`,`Subject: =?UTF-8?B?${utf8b64(m.subject)}?=`,'MIME-Version: 1.0',`Content-Type: multipart/alternative; boundary="${b}"`,'',
    `--${b}`,'Content-Type: text/plain; charset="UTF-8"','Content-Transfer-Encoding: base64','',wrap76(utf8b64(m.body)),
    `--${b}`,'Content-Type: text/html; charset="UTF-8"','Content-Transfer-Encoding: base64','',wrap76(utf8b64(emailHtml(r))),`--${b}--`,''].join('\r\n');}
async function gmailSend(r){const raw=btoa(mimeMessage(r)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  for(let attempt=0;attempt<4;attempt++){
    const res=await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send',{method:'POST',headers:{Authorization:'Bearer '+gToken,'Content-Type':'application/json'},body:JSON.stringify({raw})});
    if(res.ok)return true;if(res.status===401){gToken=null;throw new Error('The Google permission ran out. Click Send again to continue.');}
    if(res.status===429||res.status>=500){await new Promise(x=>setTimeout(x,2000*2**attempt));continue;}return false;}
  return false;}
async function sendRows(list){
  const prog=$('rp-sendprog');prog.hidden=false;let ok=0,fail=0;
  for(let k=0;k<list.length;k++){const r=list[k];prog.textContent=`Sending ${k+1} of ${list.length}…`;
    try{if(await gmailSend(r)){r.sent=true;ok++;}else fail++;}catch(e){prog.textContent=e.message;drawBulk();return;}}
  drawBulk();msg(`Sent ${ok} email${ok===1?'':'s'} ✓${fail?` · ${fail} could not be sent (try again)`:''}`);}

$('rp-bulk').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.bulkClose){$('rp-bulk').hidden=true;return;}
  if(d.bulkSendall||d.bulkSend!=null){
    let token;try{token=await getToken();}catch(err){msg(err.message);return;}
    const list=d.bulkSendall?bulkRows.filter(r=>r.link&&r.email):[bulkRows[+d.bulkSend]];
    const again=list.filter(r=>r.sent).length;
    if(!confirm(`Send ${list.length} email${list.length>1?'s':''} from your Gmail now?${again?`\n\n${again} of them were already sent today and will get it again.`:''}`))return;
    await sendRows(list);return;}
  if(d.bulkCsv){const lines=[['Student','Parent email','Subject','Message','Link'].map(csvCell).join(',')];
    for(const r of bulkRows)if(r.link){const m=emailText(r);lines.push([r.name,r.email,m.subject,m.body,r.link].map(csvCell).join(','));}
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+lines.join('\r\n')],{type:'text/csv'}));
    a.download=`kriah-parent-emails-${($('rp-class').selectedOptions[0]?.text||'class').replace(/\W+/g,'-')}.csv`;a.click();return;}
  const i=+(d.bulkPreview??d.bulkCopyhtml??d.bulkGmail??d.bulkCopy),r=bulkRows[i];if(!r)return;
  if(d.bulkPreview!=null){const w=window.open('','_blank');if(w){w.document.write(emailHtml(r));w.document.close();}return;}
  if(d.bulkCopy!=null){try{await navigator.clipboard.writeText(r.link);msg(`Link for ${r.name} copied ✓`);}catch{prompt('Copy this link:',r.link);}return;}
  if(d.bulkCopyhtml!=null){const html=emailHtml(r),text=emailText(r).body;
    try{await navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([html],{type:'text/html'}),'text/plain':new Blob([text],{type:'text/plain'})})]);
      b.textContent='Copied ✓';msg(`Email for ${r.name} copied. Now click Gmail and paste it into the message.`);}
    catch{msg('This browser could not copy the designed email. Use Chrome or Safari.');}return;}
  const m=emailText(r);
  window.open(`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(r.email)}&su=${encodeURIComponent(m.subject)}`,'_blank');
  b.textContent='Opened ✓';});

// ---- Tailored practice worksheets ----
const NK={komatz:'\u05B8',patach:'\u05B7',tzeirei:'\u05B5',segol:'\u05B6',chirik:'\u05B4',cholam:'\u05B9',kubutz:'\u05BB',shuruk:'\u05D5\u05BC',sheva:'\u05B0'};
const NK_SHOW={komatz:'בָ',patach:'בַ',tzeirei:'בֵ',segol:'בֶ',chirik:'בִ',cholam:'בֹ',kubutz:'בֻ',shuruk:'בוּ',sheva:'בְ'};
const POOL_LEVEL={'4':4,'6':6,'7':7,'8':8,'9':9,'10':10,'11':11,'12':12,'13':13,'sofi1':13.5,'15':15,'16':16,'18':18,'21':21,'sofi2':28};
const pickR=a=>a[Math.floor(Math.random()*a.length)],shuf=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
const PLAIN='בגדזטכלמנסצקרשת'.split(''),FIN={'כ':'ך','מ':'ם','נ':'ן','פ':'ף','צ':'ץ'};
const withDots=(c,first)=>c==='ש'?'ש\u05C1':('בכפת'.includes(c)&&first?c+'\u05BC':c);
function practiceSyllable(mark,letter){                      // made-up practice word using the focus nikud or letter
  const v=[NK.komatz,NK.patach,NK.tzeirei,NK.segol,NK.chirik];
  const a=letter||pickR(PLAIN),b=pickR(PLAIN),m1=mark||pickR(v);
  const vow=m=>m===NK.shuruk?'\u05D5\u05BC':m;
  if(m1===NK.sheva)return withDots(a,true)+NK.sheva+withDots(b,false)+pickR(v)+(FIN[pickR(PLAIN)]||'');
  return withDots(a,true)+(a==='ו'?'':'')+vow(m1)+withDots(b,false)+vow(mark&&Math.random()<.5?mark:pickR(v))+(Math.random()<.5?(FIN[pickR(PLAIN)]||pickR('דלרת'.split(''))):'');}
async function practiceSections(sid,nikud,letters,per){
  let pools={};try{pools=await window.loadRealWords?.()||{};}catch{}
  const mine=tests.filter(t=>t.student_id===sid),h=holding(latestByLevel(mine));
  const hold=!h?99:h.id==='sofi1'?13.5:h.id==='sofi2'?28:(h.num||1);
  const allowed=[...new Set(Object.entries(pools).filter(([k])=>(POOL_LEVEL[k]??99)<=Math.max(hold,4)).flatMap(([,v])=>v))];
  const sections=[];
  for(const n of nikud){const m=NK[n];const real=shuf(allowed.filter(w=>w.includes(m))).slice(0,per);
    const out=[...real];let g=0;while(out.length<per&&g++<200){const w=practiceSyllable(m);if(!out.includes(w))out.push(w);}
    sections.push({title:`${n} ${NK_SHOW[n]}`,words:shuf(out).map(w=>window.cleanDagesh?cleanDagesh(w,''):w)});}
  for(const l of letters){const forms=[l,FIN[l]].filter(Boolean);const real=shuf(allowed.filter(w=>forms.some(f=>w.includes(f)))).slice(0,per);
    const out=[...real];let g=0;while(out.length<per&&g++<200){const w=practiceSyllable(null,l);if(!out.includes(w))out.push(w);}
    sections.push({title:`Letter ${l}`,words:shuf(out).map(w=>window.cleanDagesh?cleanDagesh(w,''):w)});}
  return sections;}
function wsChoice(){const nikud=[...$('rp-card').querySelectorAll('[data-wsn]:checked')].map(i=>i.value);
  const letters=[...new Set(($('ws-letters').value||'').replace(/[^\u05D0-\u05EA]/g,' ').split(/\s+/).filter(Boolean).map(x=>x[0]))];
  const per=Math.min(24,Math.max(4,Math.ceil((+$('ws-per').value||8)/4)*4));   // always full rows of 4
  return{nikud,letters,per};}
function openWorksheet(name,sections){
  const w=window.open('','_blank');if(!w){msg('Allow pop-ups for this site to open the worksheet.');return;}
  const cells=s=>s.words.map(x=>`<div class="c">${esc(x)}</div>`).join('');
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Kriah practice · ${esc(name)}</title>
<link href="https://fonts.googleapis.com/css2?family=Frank+Ruhl+Libre:wght@700&family=Rubik:wght@400;600&display=swap" rel="stylesheet">
<style>body{font-family:Rubik,sans-serif;margin:24px;color:#1f2a24}h1{font-size:1.4rem;margin:0}p{margin:4px 0 14px;color:#5b6b62}
h2{font-size:1.05rem;margin:18px 0 8px;border-bottom:2px solid #24577a;padding-bottom:4px}
.g{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;direction:rtl}.g .c{flex:0 0 calc((100% - 30px)/4);box-sizing:border-box}.c{border:1px solid #cfd8d1;border-radius:10px;padding:14px 6px;text-align:center;font:700 2.2rem/1.3 'Frank Ruhl Libre',serif}
.top{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}button{font:600 1rem Rubik;padding:10px 16px;border-radius:10px;border:0;background:#24577a;color:#fff;cursor:pointer}
@media print{button{display:none}body{margin:10mm}.c{break-inside:avoid}}</style></head><body>
<div class="top"><div><h1>Kriah practice: ${esc(name)}</h1><p>${new Date().toLocaleDateString()} · Read each word clearly. Practice every day until it's easy.</p></div><button onclick="print()">Print</button></div>
${sections.map(s=>`<h2>${esc(s.title)}</h2><div class="g">${cells(s)}</div>`).join('')}</body></html>`);
  w.document.close();}

// ---- Worksheets (marked passage + recording) and parent links ----
// Reading time and speed, e.g. "0:23 · 31 words/min"
function readTime(t){const n=splitWords(t.passage_text||'').length;return `${fmtTime(t.duration)}${t.duration>0?` · ${Math.round(n/(t.duration/60))} words/min`:''}`;}
function testPayload(t,audio){const d=mistakeDetails(t);
  return{date:t.created_at,title:t.passage_title,score:t.score,text:t.passage_text,marks:(t.teacher_marks||[]).map(m=>[m.w,m.c,m.type[0]]),
    mk:[d.nikud.length,d.letter.length,d.missing],audio:audio||null,time:t.duration?readTime(t):null};}
async function signed(path,secs){if(!path)return null;const r=await sb.storage.from('recordings').createSignedUrl(path,secs);return r.data?.signedUrl||null;}
async function encode(obj){const bytes=new TextEncoder().encode(JSON.stringify(obj));
  const z=new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
  let s='';for(const b of z)s+=String.fromCharCode(b);return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
async function makeLink(obj){
  const base=new URL('share.html',location.href).href;
  const r=await sb.from('shares').insert({payload:obj}).select('id').single();
  if(!r.error&&r.data)return base+'?id='+r.data.id;
  return base+'#'+await encode(obj);}
async function share(obj){
  const url=await makeLink(obj);
  try{await navigator.clipboard.writeText(url);msg('Parent link copied ✓ Paste it into an email or WhatsApp.');}
  catch{prompt('Copy this link for the parents:',url);}
}
const MONTH=60*60*24*30;
$('rp-card').addEventListener('click',async e=>{
  const op=e.target.closest('tr.rp-open'),tr=e.target.closest('[data-try]'),wf=e.target.closest('[data-ws-from]'),sh=e.target.closest('[data-share-test]'),rp=e.target.closest('[data-share-report]');
  const mk=e.target.closest('[data-ws-make]'),wt=e.target.closest('[data-ws-test]'),del=e.target.closest('[data-del]');
  if(del){const t=tests.find(x=>x.id===del.dataset.del);if(!t)return;
    if(!confirm(`Delete this test (${t.passage_title}, ${fmtDate(t.created_at)}) and its recording? This cannot be undone.`))return;
    if(t.audio_path)await sb.storage.from('recordings').remove([t.audio_path]);
    const r=await sb.from('tests').delete().eq('id',t.id);if(r.error){msg('Could not delete the test.');return;}
    msg('Test deleted ✓');await load();drawCard(student);return;}
  if(mk||wt){const c=wsChoice();if(!c.nikud.length&&!c.letters.length){msg('Choose at least one nekudah or letter.');return;}
    msg('Making the worksheet…');const sections=await practiceSections(student,c.nikud,c.letters,c.per);msg('');
    const st=students.find(x=>x.id===student);
    if(mk){openWorksheet(studentLabel(st),sections);return;}
    const words=sections.flatMap(s=>s.words);
    document.querySelector('[data-view=test]').click();$('t-class').value=st.class_id;fillStudents('t-class','t-student',false);$('t-student').value=student;
    $('t-type').value='passage';await setupReading();$('t-source').value='custom';await loadSource();$('t-custom').value=words.join(' ');
    tMarks.clear();drawTest();msg('Practice words loaded. Press Record when ready.');return;}
  if(op){const slot=$('slot-'+op.dataset.slot),wasOpen=!slot.hidden;          // one darga open at a time
    $('rp-card').querySelectorAll('tr.rp-slot').forEach(x=>x.hidden=true);$('rp-card').querySelectorAll('tr.rp-open').forEach(x=>x.classList.remove('on'));
    if(!wasOpen){slot.hidden=false;op.classList.add('on');await openDetail(slot,op.dataset.open);}return;}
  if(tr){await openDetail(tr.closest('tr.rp-slot'),tr.dataset.try);return;}
  if(wf){const t=tests.find(x=>x.id===wf.dataset.wsFrom);if(!t)return;const d=mistakeDetails(t),nk=new Set(d.nikud);
    $('rp-card').querySelectorAll('[data-wsn]').forEach(i=>i.checked=nk.has(i.value));
    const lets=[...new Set([...d.letter,...(t.letters_missed||'').split(',').map(x=>x.trim()[0])])].filter(x=>/[א-ת]/.test(x||'')).slice(0,4);
    $('ws-letters').value=lets.join(' ');$('rp-card').querySelector('.rp-wsbox').scrollIntoView({behavior:'smooth',block:'center'});
    msg('Worksheet set from this test. Press Create worksheet.');return;}
  if(sh){const t=tests.find(x=>x.id===sh.dataset.shareTest);msg('Preparing link…');
    await share({v:1,name:card.name,cls:card.cls,made:Date.now(),tests:[testPayload(t,null)]});return;}
  if(rp&&card){msg('Preparing link…');await share(await reportPayload(summarize(student)));}
});
})();
