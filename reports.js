// ===== Reports for the 13 new dargas: class grid and report cards =====
// New results come from tests_v2; old marks come from tests, converted to the new darga numbers by oldmarks.js.
// Parents only ever get approved results, and only an admin can make a parent link.
(function(){
let news=[],olds=[],cls='',student=null,boys={};
const fmtDate=d=>new Date(d).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});
const HEB=KV.HEB,N13=HEB.slice(1).map((_,i)=>i+1);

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
.rp-old{outline:1.5px dashed var(--soft);outline-offset:-1.5px}.rp-v{background:#e3eaf4;color:#1e3a5f}
.rp-steps{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.rp-steps span{border:1px solid var(--line);border-radius:10px;padding:3px 10px;background:var(--card)}
.rp-sheet{max-width:640px;margin-top:8px;background:#f4f6f9;border-radius:14px;padding:8px 12px 14px}
.rp-cards .rp-he{font-size:1.2rem}
@media print{header,#msg,nav,.no-print,section.card:not(#rp-card),#v-reports>.card:not(#rp-card){display:none!important}
  body{background:#fff;color:#000}.wrap{max-width:none;padding:0}#rp-card{border:0;box-shadow:none}.rp-grid{display:none}}`;
document.head.append(css);

const btn=document.createElement('button');btn.className='btn';btn.type='button';btn.dataset.view='reports';btn.textContent='Reports';
$('signout').before(btn);
const sec=document.createElement('section');sec.id='v-reports';sec.hidden=true;
sec.innerHTML=`<div class="card no-print"><div class="row">
    <div><label class="f" for="rp-class">Class</label><select id="rp-class"></select></div>
    <button class="btn" id="rp-refresh" type="button">Refresh</button></div>
    <p class="muted">Each box is green, yellow or red, with the score and the fluency (correct sounds per minute). <b>Dashed boxes are old marks</b>, moved to the new darga numbers.
      ✓ = counted as passed. Click a boy for his report card.</p></div>
  <div class="card no-print" id="rp-ksctl" style="padding-block:8px"></div>
  <div class="card scroll no-print" id="rp-overview" dir="rtl"></div>
  <div class="card" id="rp-card" hidden></div>`;
$('v-classes').after(sec);

// Show/hide alongside the other tabs
document.querySelectorAll('#nav [data-view]').forEach(b=>{if(b!==btn)b.addEventListener('click',()=>{sec.hidden=true;btn.classList.remove('on');});});
btn.onclick=async()=>{for(const v of['setup','login','test','review','classes'])$('v-'+v).hidden=true;
  document.querySelectorAll('#nav [data-view]').forEach(b=>b.classList.toggle('on',b===btn));sec.hidden=false;msg('');
  fillClasses();await load();};
function fillClasses(){const keep=$('rp-class').value;$('rp-class').innerHTML=classes.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('')+(window.IS_ADMIN||window.KS?.ROLE==='resource'?'<option value="*">All classes (whole school)</option>':'');if(keep)$('rp-class').value=keep;}
$('rp-class').onchange=load;$('rp-refresh').onclick=load;

let req=0;
async function load(){
  const my=++req;cls=$('rp-class').value;if(!cls){$('rp-overview').innerHTML='<p>Add a class first.</p>';return;}
  msg('Loading…');const ids=students.filter(s=>cls==='*'||s.class_id===cls).map(s=>s.id);let o,n;
  try{[o,n]=await Promise.all([KO.rows('tests','*',ids),KO.rows('tests_v2','*',ids),KV.load(),window.KS?KS.load():null]);}
  catch(err){console.error(err);if(my===req)msg('Could not load the results. Check the internet connection and press Refresh.');return;}
  if(my!==req)return;msg('');
  const t=(a,b)=>new Date(a.created_at)-new Date(b.created_at);olds=o.sort(t);news=n.sort(t);
  const bo=KO.byBoy(olds),bn=KO.byBoy(news);boys={};for(const id of ids)boys[id]=KO.boy(bo[id],bn[id],students.find(s=>s.id===id)?.class_id);
  drawOverview();if(student&&boys[student])drawCard(student);else{student=null;$('rp-card').hidden=true;}
}
const boyOf=sid=>boys[sid]||KO.boy([],[]);
const newOf=sid=>news.filter(t=>t.student_id===sid),oldOf=sid=>olds.filter(t=>t.student_id===sid);
const isRules=t=>t.test==='rules',laterRound=t=>(t.round||1)>1;
const CLS={green:'g',yellow:'y',red:'r'},LABEL={green:'Green',yellow:'Yellow',red:'Red'},MEANS={green:'Mastered',yellow:'Passing',red:'Not yet'};
const scoreOf=t=>isRules(t)?`${t.rules_known}/13`:t.pct+'%';
const colorCls=t=>isRules(t)||laterRound(t)?'v':CLS[t.color]||'t';
const holdTitle=b=>b.hold>13?'All 13 dargas passed':KV.title('d'+b.hold);

// ---- Class grid ----
function cell(m){if(!m)return '';
  if(m.skip)return `<span class="rp-cell rp-a" title="His class skips this darga, so it counts as passed">skip</span>`;
  if(m.na)return `<span class="rp-cell rp-o" title="${esc(`NA (not tested) · ${fmtDate(m.t.created_at)}${m.t.status==='approved'?'':' · waiting for approval'}`)}">NA</span>`;
  if(m.isNew){const t=m.t,tip=esc(`${fmtDate(t.created_at)} · ${t.correct}/${t.total} sounds${t.status==='approved'?'':' · waiting for approval'}`);
    if(window.KS)return `<span style="display:block" title="${tip}">${KS.box(t,m.pct+'%','rp-'+CLS[m.color])}</span>`;return `<span class="rp-cell rp-${CLS[m.color]}" title="${esc(`${fmtDate(t.created_at)} · ${t.correct}/${t.total} sounds${t.status==='approved'?'':' · waiting for approval'}`)}">${m.pct}%${t.fluency?`<small>${t.fluency}/min</small>`:''}</span>`;}
  if(!m.res)return `<span class="rp-cell rp-a rp-old" title="${m.also?'Passed old ז, so he counts as past ה too':'Counted as passed in the old system'}">✓</span>`;
  return `<span class="rp-cell rp-${CLS[m.color]} rp-old" title="${esc(`Old darga ${m.old} · ${fmtDate(m.t.created_at)}`)}">${m.res.correct}/${m.res.total}</span>`;}
function drawOverview(){
  const kids=cls==='*'?classes.flatMap(c=>students.filter(s=>s.class_id===c.id)):students.filter(s=>s.class_id===cls);
  if($('rp-ksctl')&&window.KS)$('rp-ksctl').innerHTML=KS.gridControls();let lastCls=null;
  // All 13 dargas, the rules test and the grand-test rounds ב–ד (Rabbi Greenfeld's spec), each boy's latest result
  const cols=N13,rules=true,RND=[2,3,4];
  const head=`<tr><th>Student</th><th>Now on</th>${cols.map(n=>`<th class="rp-he" title="${esc(KV.title('d'+n))}">${HEB[n]}</th>`).join('')}${RND.map(r=>`<th class="rp-he" title="${esc(KV.title('d13',r))}">יג·${'אבגד'[r-1]}</th>`).join('')}${rules?'<th class="rp-he">כללים</th>':''}<th>Last test</th></tr>`;
  const round=(mine,r)=>{const t=mine.filter(x=>x.test==='d13'&&x.round===r&&!x.na).pop();
    if(t&&window.KS)return `<span style="display:block" title="${esc(`${KV.title('d13',r)} · ${fmtDate(t.created_at)} · ${t.correct}/${t.total} sounds`)}">${KS.box(t,t.pct+'%','rp-v')}</span>`;
    return t?`<span class="rp-cell rp-v" title="${esc(`${KV.title('d13',r)} · ${fmtDate(t.created_at)} · ${t.correct}/${t.total} sounds${t.status==='approved'?'':' · waiting for approval'}`)}">${t.pct}%${t.fluency?`<small>${t.fluency}/min</small>`:''}</span>`:'';};
  $('rp-overview').innerHTML=kids.length?`<table class="rp-grid" dir="rtl">${head}${kids.map(s=>{const sep=cls==='*'&&s.class_id!==lastCls?`<tr><td colspan="20" style="background:color-mix(in srgb,var(--accent) 9%,var(--card));font-weight:700">${esc(classes.find(c=>c.id===s.class_id)?.name||'')}</td></tr>`:'';lastCls=s.class_id;const b=boyOf(s.id),mine=newOf(s.id),r=mine.filter(t=>isRules(t)&&!t.na).pop(),last=mine[mine.length-1]||oldOf(s.id).pop();
    return sep+`<tr class="click" data-sid="${s.id}"><td><b>${esc(studentLabel(s))}</b></td><td>${b.hold>13?'✓ all':`<span class="rp-he">${HEB[b.hold]}</span>`}</td>`+cols.map(n=>`<td>${cell(b.marks[n])}</td>`).join('')+RND.map(r=>`<td>${round(mine,r)}</td>`).join('')+
      (rules?`<td>${r?`<span class="rp-cell rp-v">${scoreOf(r)}</span>`:''}</td>`:'')+`<td>${last?fmtDate(last.created_at):'—'}</td></tr>`;}).join('')}</table>`:'<p>No students in this class.</p>';
}
document.addEventListener('ks-mode',()=>{if(cls&&!sec.hidden)drawOverview();});
$('rp-overview').onclick=e=>{const tr=e.target.closest('tr[data-sid]');if(tr)drawCard(tr.dataset.sid);};

// ---- Report card ----
// One short row per darga (newest try); click it to open the whole test underneath
const keyOf=t=>t.test+(laterRound(t)?'r'+t.round:'');
function dargaTable(sid){const b=boyOf(sid),mine=newOf(sid),out=[],name=x=>`<b class="rp-he">${esc(x)}</b>`;
  const row=list=>{const t=list[list.length-1],k=keyOf(t);
    out.push(`<tr${t.na?'':` class="rp-open" data-open="${t.id}" data-slot="${k}"`}><td><span class="rp-arrow">${t.na?"":"◂"}</span> ${name(KV.title(t.test,t.round))}${list.length>1?` <bdi dir="ltr" class="muted">(${list.length} tries)</bdi>`:''}</td>
      <td>${t.na?'<span class="rp-chip rp-o" title="Not tested / could not be tested">NA</span>':`<span class="rp-chip rp-${colorCls(t)}">${isRules(t)?'Rules':laterRound(t)?'Progress':LABEL[t.color]||''}</span>${window.KS&&!t.na&&KS.color(t)&&KS.color(t)!=='none'?' Speed: '+KS.speedChip(t):''}`}</td><td>${t.na?'':scoreOf(t)}${isRules(t)||t.na?'':` <span class="muted">${t.correct}/${t.total}</span>`}</td><td>${t.fluency?t.fluency+' <span class="muted">/min</span>':''}</td><td>${fmtDate(t.created_at)}</td><td>${t.status==='approved'?'Approved ✓':'Waiting'}</td></tr>
      <tr class="rp-slot" id="slot-${k}" hidden><td colspan="6" class="rp-detail" dir="ltr"></td></tr>`);};
  for(const n of N13){const list=mine.filter(t=>t.test==='d'+n&&!laterRound(t)),m=b.old.marks[n];
    if(list.length)row(list);
    else if(b.marks[n]?.skip)out.push(`<tr><td><span class="rp-arrow"></span> ${name(KV.title('d'+n))}</td><td><span class="rp-chip rp-a">Class skips it</span></td><td></td><td></td><td></td><td></td></tr>`);
    else if(m)out.push(`<tr><td><span class="rp-arrow"></span> ${name(KV.title('d'+n))}</td><td><span class="rp-chip rp-${m.res?CLS[m.color]:'a'} rp-old">${m.res?LABEL[m.color]:'Counted as passed'}</span></td><td>${m.res?`${m.res.correct}/${m.res.total}`:''}</td><td>${m.res?.fluency!=null?Math.round(m.res.fluency)+' <span class="muted">/min</span>':''}</td><td>${m.t?fmtDate(m.t.created_at):''}</td><td><span class="muted">Old mark</span></td></tr>`);}
  for(const r of[2,3,4]){const list=mine.filter(t=>t.test==='d13'&&t.round===r);if(list.length)row(list);}
  const rules=mine.filter(isRules);if(rules.length)row(rules);
  return out.join('');}
// Every old mark exactly as it was, under its old darga name (old ו is only shown here)
function oldTable(sid){const list=oldOf(sid).filter(t=>t.source==='old-sheet'||KB.levelOf(t)).sort((a,b)=>KB.list.indexOf(KB.levelOf(a))-KB.list.indexOf(KB.levelOf(b)));if(!list.length)return '';
  return `<details class="rp-other"><summary>Marks from the old system (${list.length})</summary><p class="muted" style="margin:0 0 6px">As they were, with the old darga names. Old darga <bdi>ו</bdi> no longer counts.</p><div class="scroll"><table class="rp-dargas" dir="rtl"><tr><th>Old darga</th><th>Mark</th><th>Fluency</th><th>Errors</th><th>Letters missed</th><th>Date</th></tr>${list.map(t=>{const r=KB.result(t);
    return `<tr><td><b class="rp-he">${esc(KB.levelOf(t)?.title||t.passage_title||'')}</b></td><td>${t.na?'NA':t.score!=null?(t.max_score?`${t.score}/${t.max_score}`:t.score):r?.pct!=null?r.pct+'%':''}</td><td>${t.fluency!=null?Math.round(t.fluency):''}</td><td>${t.errors??''}</td><td><bdi class="rp-he">${esc(t.letters_missed||'')}</bdi></td><td>${fmtDate(t.created_at)}</td></tr>`;}).join('')}</table></div></details>`;}
const tally=a=>Object.entries(a.reduce((o,x)=>(o[x]=(o[x]||0)+1,o),{})).sort((x,y)=>y[1]-x[1]);
const glyph=n=>NK_SHOW[n]||'ב'+(Object.values(KV.VOWEL).find(v=>v[0]===n)?.[1]||'');
function detailHtml(t,others){
  const d=KV.mistakes(t.test,t.marks,t.edits),facts=[fmtDate(t.created_at)];
  if(t.secs)facts.push('⏱ '+fmtTime(t.secs));
  if(isRules(t))facts.push(`${t.rules_known} of 13 rules known`);
  else{facts.push(`${t.correct} of ${t.total} sounds correct`);if(t.fluency)facts.push(`${t.fluency}/min`);facts.push(`letters ${t.letter_pct}%`);if(t.nikud_pct!=null)facts.push(`nikud ${t.nikud_pct}%`);if(t.skips)facts.push(`${t.skips} skipped`);}
  if(t.teacher_email)facts.push(t.teacher_email);
  const cap=KV.letterCap?KV.letterCap(t.test,t.marks,t.edits):{lonly:{},forgiven:0};
  const lt=tally(d.letter),nk=tally(d.nikud),steps=(t.practice||[]).filter(p=>p&&p.step),rules=isRules(t)?KV.rulesOf(t.marks,t.edits).map((x,i)=>({...x,i})).filter(x=>x.n<3):[];
  return `<div class="rp-dhead">${facts.map(esc).join(' · ')}</div>
    ${lt.length||nk.length?`<div class="rp-dsec"><b>Missed</b><div class="rp-lchips">${[...lt.map(([x,k])=>[x,k,(cap.lonly[x]||0)>2]),...nk.map(([x,k])=>[glyph(x),k,false])].map(([x,k,c])=>`<span>${esc(x)}${k>1?` <small class="muted" dir="ltr">×${k}${c?' (counted 2)':''}</small>`:''}</span>`).join('')}</div>${cap.forgiven?`<div class="muted" style="font-size:.85rem;margin-top:4px">Repeated letter mistakes counted at most twice: ${cap.forgiven} not counted again</div>`:''}</div>`:''}
    ${steps.length?`<div class="rp-dsec"><b>To practice</b> ${(b=>b?`<a class="no-print" href="${b.file}" target="_blank" rel="noopener">${b.grand?`The <bdi class="rp-he">${esc(b.name)}</bdi> booklet, the nikud he missed most (PDF)`:'Practice pages for this darga (PDF)'}</a>`:'')(KV.booklet(t))}<div class="rp-steps">${steps.map(p=>{const h=KV.stepLink(t,p.step);return `<span>${h?`<a href="${h}" target="_blank" rel="noopener">`:''}Step ${esc(p.step)} <bdi class="rp-he">${esc(p.g||'')}</bdi>${h?'</a>':''}</span>`;}).join('')}</div></div>`:''}
    ${rules.length?`<div class="rp-dsec"><b>Rules to practice</b><div class="rp-steps">${rules.map(x=>`<span><a href="practice/r${String(x.i+1).padStart(2,'0')}.pdf" target="_blank" rel="noopener"><bdi class="rp-he">${esc(x.r.heb)}</bdi> ${esc(x.r.name)}</a></span>`).join('')}</div></div>`:''}
    <div class="rp-dsec"><b>The test as he read it</b><div class="rp-sheet">${KV.html(t.test,t.marks,t.edits)}</div><audio controls preload="none" hidden></audio></div>
    <div class="rec-row no-print" style="justify-content:flex-start">
      ${window.IS_ADMIN&&t.status==='approved'?`<button class="btn rp-small" type="button" data-share-test="${t.id}">Copy link for parents</button>`:''}
      ${d.letter.length||d.nikud.length?`<button class="btn rp-small" type="button" data-ws-from="${t.id}">Practice worksheet from these mistakes</button>`:''}
      ${window.IS_ADMIN?`<button class="btn rp-small no" type="button" data-del="${t.id}">Delete</button>`:''}</div>
    ${others.length?`<div class="rp-dsec"><b>Other tries</b><div class="rp-tries">${others.map(o=>`<button class="btn rp-small" type="button" data-try="${o.id}">${fmtDate(o.created_at)} · ${esc(scoreOf(o))}</button>`).join('')}</div></div>`:''}`;}
async function openDetail(slot,id){const t=news.find(x=>x.id===id);if(!t||!slot)return;
  const others=newOf(t.student_id).filter(x=>x!==t&&keyOf(x)===keyOf(t)).reverse(),td=slot.querySelector('td');td.innerHTML=detailHtml(t,others);
  if(!window.IS_ADMIN||!t.audio_path)return;                                  // only admins can play recordings
  const url=await signed(t.audio_path,3600),a=td.querySelector('audio');if(url&&a){a.src=url;a.hidden=false;}}

function drawCard(sid){
  student=sid;const s=students.find(x=>x.id===sid),c=classes.find(x=>x.id===s?.class_id),b=boyOf(sid),mine=newOf(sid),n=Math.min(13,[...b.passed].length);
  const all={letter:[],nikud:[],skips:0};for(const t of mine){const d=KV.mistakes(t.test,t.marks,t.edits);all.letter.push(...d.letter);all.nikud.push(...d.nikud);all.skips+=d.skips;}
  const lt=tally(all.letter).slice(0,4),nk=tally(all.nikud).slice(0,4);
  const missed=[...new Set(oldOf(sid).flatMap(t=>(t.letters_missed||'').split(',').map(x=>x.trim()).filter(Boolean)))];
  const wsLetters=(lt.length?lt.map(([x])=>x):missed.map(x=>x[0])).filter((x,i,a)=>a.indexOf(x)===i).slice(0,3);
  const full=mine.filter(t=>!isRules(t)&&!t.na),avg=full.length?Math.round(full.reduce((a,t)=>a+t.pct,0)/full.length):null,wait=mine.filter(t=>t.status!=='approved').length;
  $('rp-card').innerHTML=`
    <div class="rp-head" dir="rtl"><div><h2 style="margin:0" class="rp-he">${esc(studentLabel(s))}</h2><p class="muted" style="margin:2px 0">${esc(c?.name||'')} · Kriah report · ${fmtDate(Date.now())}</p></div>
      <div class="no-print" style="display:flex;gap:8px;flex-wrap:wrap">${window.IS_ADMIN?'<button class="btn" type="button" data-share-report="1">Copy link for parents</button>':''}
      <button class="btn primary" type="button" onclick="window.print()">Print / Save as PDF</button></div></div>
    <p class="rp-big">${b.hold>13?'All 13 dargas passed ✓':`Now working on: <bdi class="rp-he">${esc(holdTitle(b))}</bdi>`}</p>
    <div class="rp-bar" title="${n} of 13"><i style="width:${Math.round(100*n/13)}%"></i></div>
    <p class="muted" style="margin:0">${n} of 13 dargas passed${wait?` · ${wait} result${wait>1?'s':''} waiting for approval`:''}</p>
    <h3 class="rp-sec">Dargas</h3>
    <div class="scroll"><table class="rp-dargas" dir="rtl"><tr><th>Darga</th><th>Result</th><th>Score</th><th>Fluency</th><th>Date</th><th>Status</th></tr>${dargaTable(sid)||'<tr><td colspan="6">No tests yet.</td></tr>'}</table></div>
    <p class="muted no-print" style="margin:6px 0 0">Click a new test to see exactly what he got wrong.</p>
    ${window.KP?KP.buttons(mine):''}
    ${oldTable(sid)}
    <div id="rp-changes"></div>
    <h3 class="rp-sec">What to practice</h3>
    <p style="margin:0">${nk.length?'Nikud mistakes: '+nk.map(([x,k])=>`<b>${esc(x)}</b> <bdi class="rp-he">${glyph(x)}</bdi> ×${k}`).join(', ')+'. ':''}${lt.length?'Letter mistakes: '+lt.map(([x,k])=>`<bdi class="rp-he">${esc(x)}</bdi> ×${k}`).join(', ')+'. ':''}${all.skips?`Skipped sounds: ${all.skips}. `:''}${missed.length?`Letters missed in the old system: <bdi class="rp-he">${esc(missed.join(', '))}</bdi>.`:''}${!nk.length&&!lt.length&&!all.skips&&!missed.length?'No mistakes recorded yet.':''}</p>
    <div class="no-print rp-wsbox">
      <h3 style="font-size:1rem;margin:14px 0 6px">Practice worksheet</h3>
      <div class="rp-chips">${Object.keys(NK).map(x=>`<label><input type="checkbox" value="${x}" data-wsn ${nk.slice(0,3).some(([y])=>y===x)?'checked':''}> ${x} <span class="rp-he">${NK_SHOW[x]}</span></label>`).join('')}</div>
      <div class="row" style="margin-top:8px">
        <div><label class="f" for="ws-letters">Letters (optional)</label><input id="ws-letters" dir="rtl" style="width:9em" value="${esc(wsLetters.join(' '))}"></div>
        <div><label class="f" for="ws-per">Words per section</label><select id="ws-per">${[4,8,12,16,20,24].map(k=>`<option${k===8?' selected':''}>${k}</option>`).join('')}</select></div>
        <button class="btn primary" type="button" data-ws-make="1">Create worksheet</button></div>
    </div>
    <h3 class="rp-sec">Overview</h3>
    <div class="rp-cards">
      <div><b>${mine.length}</b>new tests taken</div>
      <div><b>${avg!=null?avg+'%':'—'}</b>average score</div>
      <div><b>${mine.length?fmtDate(mine[mine.length-1].created_at):'—'}</b>last new test</div></div>`;
  $('rp-card').hidden=false;$('rp-card').scrollIntoView({behavior:'smooth'});
  if(window.KS)KS.changesFor(sid).then(h=>{if(student===sid&&$('rp-changes'))$('rp-changes').innerHTML=h;});
}

// ---- What parents get: approved results only ----
const testPayload=t=>({sp:window.KS?KS.color(t):null,spTxt:window.KS?KS.chips(t,{plain:true}):'',v2:1,date:t.created_at,test:t.test,round:t.round||1,marks:t.marks||{},edits:t.edits||null,pct:t.pct,color:t.color,correct:t.correct,total:t.total,rules_known:t.rules_known,fluency:t.fluency,secs:t.secs,
  steps:(t.practice||[]).filter(p=>p&&p.step)});
function payload(sid,only){const s=students.find(x=>x.id===sid),c=classes.find(x=>x.id===s?.class_id),ok=only?[only]:newOf(sid).filter(t=>t.status==='approved');
  const base={v:2,name:studentLabel(s),cls:c?.name||'',made:Date.now(),tests:ok.filter(t=>!t.na).slice(-10).reverse().map(testPayload)};if(only)return base;
  const b=KO.boy(oldOf(sid),ok,students.find(s=>s.id===sid)?.class_id);
  return{...base,holding:b.hold>13?'All 13 dargas passed':KV.title('d'+b.hold),passed:b.passed.size,total:13,
    skills:N13.map(n=>{const m=b.marks[n];return{n:HEB[n],name:KV.heName(n),st:!m||m.na?'Not tested':m.res||m.isNew?MEANS[m.color]:'Passed',sc:m?.isNew&&!m.na?m.pct:null};})};}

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
  const h=boyOf(sid).hold,hold=h>13?99:h>5?h+1:h;        // the word pools still use the old numbers; after ה each darga moved down one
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

// ---- Parent links ----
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
$('rp-card').addEventListener('click',async e=>{
  const at=k=>e.target.closest(`[data-${k}]`),op=e.target.closest('tr.rp-open'),tr=at('try'),wf=at('ws-from'),st=at('share-test'),sr=at('share-report'),mk=at('ws-make'),del=at('del');
  const pt=at('patterns');if(pt&&window.KP){const s=students.find(x=>x.id===student);KP.open(studentLabel(s),newOf(student).filter(t=>t.test===pt.dataset.patterns&&!t.na).sort((a,b)=>a.created_at<b.created_at?-1:1));return;}
  if(del){const t=news.find(x=>x.id===del.dataset.del);if(!t)return;
    if(!confirm(`Delete this test (${KV.title(t.test,t.round)}, ${fmtDate(t.created_at)}) and its recording? This cannot be undone.`))return;
    const r=await sb.from('tests_v2').delete().eq('id',t.id);if(r.error){msg('Could not delete the test.');return;}
    if(t.audio_path)await sb.storage.from('recordings').remove([t.audio_path]);
    await load();msg('Test deleted ✓');return;}
  if(mk){const c=wsChoice();if(!c.nikud.length&&!c.letters.length){msg('Choose at least one nekudah or letter.');return;}
    msg('Making the worksheet…');const sections=await practiceSections(student,c.nikud,c.letters,c.per);msg('');openWorksheet(studentLabel(students.find(x=>x.id===student)),sections);return;}
  if(tr){await openDetail(tr.closest('tr.rp-slot'),tr.dataset.try);return;}
  if(op){const slot=$('slot-'+op.dataset.slot),was=!slot.hidden;          // one test open at a time
    $('rp-card').querySelectorAll('tr.rp-slot').forEach(x=>x.hidden=true);$('rp-card').querySelectorAll('tr.rp-open').forEach(x=>x.classList.remove('on'));
    if(!was){slot.hidden=false;op.classList.add('on');await openDetail(slot,op.dataset.open);}return;}
  if(wf){const t=news.find(x=>x.id===wf.dataset.wsFrom);if(!t)return;const d=KV.mistakes(t.test,t.marks,t.edits),nk=new Set(d.nikud);
    $('rp-card').querySelectorAll('[data-wsn]').forEach(i=>i.checked=nk.has(i.value));$('ws-letters').value=[...new Set(d.letter)].slice(0,4).join(' ');
    $('rp-card').querySelector('.rp-wsbox').scrollIntoView({behavior:'smooth',block:'center'});msg('Worksheet set from this test. Press Create worksheet.');return;}
  if(st){const t=news.find(x=>x.id===st.dataset.shareTest);msg('Preparing link…');await share(payload(student,t));return;}
  if(sr){msg('Preparing link…');await share(payload(student));}
});
})();
