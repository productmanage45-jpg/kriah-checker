// ===== Results tab for the new assessments (tests_v2) =====
// Everyone sees their classes' new results. Admins approve them; approval is what will let the parent email go out.
(function(){
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const HEB=['','א','ב','ג','ד','ה','ו','ז','ח','ט','י','יא','יב','יג'];
const testName=(t,r)=>t==='rules'?'כְּלָלִים':`דרגא ${HEB[+t.slice(1)]}`+(t==='d13'?` · פַּעַם ${['א','ב','ג','ד'][(r||1)-1]}`:'');
const DOT={green:'#16a34a',yellow:'#eab308',red:'#dc2626',na:'#f59e0b'};
const btn=document.createElement('button');btn.className='btn';btn.type='button';btn.dataset.view='results2';btn.textContent='Results';
document.querySelector('#nav [data-view=review]').before(btn);
const sec=document.createElement('section');sec.id='v-results2';sec.hidden=true;
sec.innerHTML=`<div class="card"><div class="row">
   <div><label class="f" for="rv-class">Class</label><select id="rv-class"></select></div>
   <div><label class="f" for="rv-show">Show</label><select id="rv-show"><option value="pending">Waiting for approval</option><option value="all">All results</option><option value="training">Training recordings (AI only)</option></select></div>
   <button class="btn primary" id="rv-approve-all" type="button">Approve all shown</button></div>
   <audio id="rv-audio" controls hidden style="width:min(100%,440px);margin-top:10px"></audio><p class="muted" style="margin:8px 0 0">New-system results. An admin approves a result before its parent email goes out. After you approve, the app offers to send those parent emails (in test mode they go only to the test recipient).</p></div>
  <div class="card scroll"><table id="rv-table"></table></div>
  <div class="card scroll"><h3 style="margin:0 0 4px">Where each boy is holding</h3>
   <p class="muted" style="margin:0 0 8px">The first darga he has not passed. <b>Dashed boxes are old marks</b>, moved to the new darga numbers; the marks themselves were not changed.</p>
   <p id="rv-counts" dir="rtl" style="margin:0 0 10px"></p><table id="rv-hold" dir="rtl"></table></div>`;
$('v-review').before(sec);
document.querySelectorAll('#nav [data-view]').forEach(b=>{if(b!==btn)b.addEventListener('click',()=>{sec.hidden=true;btn.classList.remove('on');});});
btn.onclick=async()=>{document.querySelectorAll('main > section, .wrap > section').forEach(s=>{if(s!==sec&&/^v-/.test(s.id))s.hidden=true;});
  document.querySelectorAll('#nav [data-view]').forEach(b=>b.classList.toggle('on',b===btn));sec.hidden=false;msg('');
  await loadRoster();const keep=$('rv-class').value;
  $('rv-class').innerHTML='<option value="">All my classes</option>'+classes.map(c=>`<option value="${c.id}">${e(c.name)}</option>`).join('');$('rv-class').value=keep;
  $('rv-approve-all').hidden=!window.IS_ADMIN;await draw();await drawHold();};
const st2=document.createElement('style');st2.textContent=`#rv-hold th,#rv-hold td{text-align:center;padding:6px 5px;white-space:nowrap}#rv-hold th:first-child,#rv-hold td:first-child{text-align:right}
.rv-c{display:inline-block;min-width:38px;padding:3px 5px;border-radius:7px;border:1.5px solid transparent;font-size:.85rem;color:#111827;unicode-bidi:isolate;direction:ltr}.rv-c.old{border:1.5px dashed #6b7280}
.rv-green{background:#cdeccb}.rv-yellow{background:#fbeeb0}.rv-red{background:#f6c9c9}.rv-na{background:#fde4c8;color:#9a4d06}`;document.head.append(st2);
let holdReq=0;
async function drawHold(){const req=++holdReq,cid=$('rv-class').value,T=$('rv-hold');$('rv-counts').textContent='';T.innerHTML='<tr><td class="muted">Loading…</td></tr>';
  let olds,news;try{const ids=cid?students.filter(s=>s.class_id===cid).map(s=>s.id):null;[olds,news]=await Promise.all([KO.rows('tests',KO.COLS,ids),KO.rows('tests_v2','student_id,test,color,round,pct,created_at,na',ids)]);}
  catch(err){console.error(err);if(req===holdReq)T.innerHTML='<tr><td>Could not load the marks.</td></tr>';return;}
  if(req!==holdReq)return;
  const o=KO.byBoy(olds),n=KO.byBoy(news),count={};
  let h='';for(const c of classes.filter(c=>!cid||c.id===cid)){const boys=students.filter(s=>s.class_id===c.id);if(!boys.length)continue;
    const sk=(c.skipped_dargas||[]).map(n=>HEB[n]).join(' ');
    h+=`<tr><th>${e(c.name)}${window.IS_ADMIN?`<div style="font-weight:400;font-size:.8rem">${sk?`Skips: ${sk}`:'Skips: none'} <button class="btn" style="padding:1px 8px;font-size:.75rem" data-skip="${c.id}" type="button" title="Dargas this whole class was allowed to skip. They count as passed for every boy in it.">change</button></div>`:''}</th>${HEB.slice(1).map(x=>`<th>${x}</th>`).join('')}<th>מחזיק ב</th></tr>`;
    for(const s of boys){const b=KO.boy(o[s.id],n[s.id],s.class_id);count[b.hold]=(count[b.hold]||0)+1;
      h+=`<tr><td><b>${e(studentLabel(s))}</b></td>`+HEB.slice(1).map((x,i)=>{const m=b.marks[i+1];if(!m)return '<td></td>';
        const txt=m.skip?'skip':m.na?'NA':m.isNew?m.pct+'%':m.res?`${m.res.correct}/${m.res.total}`:'✓';
        const tip=m.skip?'His class skips this darga, so it counts as passed':m.na?'NA (not tested)':m.isNew?'New test':m.assumed?'Counted as passed in the old system':m.also?'Passed old ז, so he counts as past ה too':`Old darga ${m.old}`;
        return `<td><span class="rv-c rv-${m.na?'na':m.color}${m.isNew||m.skip?'':' old'}" title="${e(tip)}">${txt}</span></td>`;}).join('')+`<td><b>${b.hold>13?'סיים':HEB[b.hold]}</b></td></tr>`;}}
  T.innerHTML=h||'<tr><td class="muted">No boys.</td></tr>';
  $('rv-counts').innerHTML=Object.keys(count).map(Number).sort((a,b)=>a-b).map(k=>`<b>${k>13?'סיים':'דרגא '+HEB[k]}</b>: ${count[k]}`).join(' · ');}
let rows=[];
async function draw(){if(window.KS)await KS.load();let q=sb.from('tests_v2').select('*').order('created_at',{ascending:false}).limit(500);
  if($('rv-class').value)q=q.eq('class_id',$('rv-class').value);if($('rv-show').value==='pending')q=q.eq('status','pending');else if($('rv-show').value==='training')q=q.eq('status','training');
  const r=await q;window.__rvName=id=>{if(!id)return '★ Training';const s=students.find(x=>x.id===id);return s?studentLabel(s):'?';};if(r.error){$('rv-table').innerHTML='<tr><td>The new results table is not set up yet (run sql/tests-v2.sql).</td></tr>';return;}
  rows=r.data;const name=id=>{if(!id)return '★ Training';const s=students.find(x=>x.id===id);return s?studentLabel(s):'?';};
  $('rv-table').innerHTML='<tr><th>Date</th><th>Boy</th><th>Test</th><th>Score</th><th>Fluency</th><th>Status</th><th></th></tr>'+(rows.length?rows.map(t=>`<tr>
    <td>${new Date(t.created_at).toLocaleDateString()}</td><td><b>${e(name(t.student_id))}</b></td><td class="he">${e(testName(t.test,t.round))}</td>
    <td><span style="display:inline-block;width:12px;height:12px;border-radius:6px;background:${DOT[t.color]||'#9ca3af'};margin-right:6px"></span>${t.na?'<b>NA</b> <span class="muted">(not tested)</span>':t.test==='rules'?`${t.rules_known}/13 rules`:`${t.pct}% <span class="muted">(${t.correct}/${t.total})</span>`}</td>
    <td>${window.KS?KS.speedChip(t):t.fluency?t.fluency+'/min':'–'}${window.IS_ADMIN&&t.audio_path?` <button class="btn" style="padding:3px 10px;font-size:.85rem" data-play="${t.id}" type="button">▶ Listen</button>`:''}${!t.na?` <button class="btn" style="padding:3px 10px;font-size:.85rem" data-view="${t.id}" type="button">See marks</button>`:''}</td><td>${t.status==='approved'?'Approved ✓':t.status==='training'?'Training (AI only)':'Waiting'}${t.emailed_at?`<br><span class="muted" style="font-size:.85rem" title="${e(t.emailed_to||'')}">${/^TEST/.test(t.emailed_to||'')?'Test email':'Emailed'} ${new Date(t.emailed_at).toLocaleDateString()}</span>`:''}</td>
    <td>${window.IS_ADMIN&&t.status==='pending'?`<button class="btn" style="padding:3px 10px;font-size:.85rem" data-ok="${t.id}" type="button">Approve</button> `:''}${window.IS_ADMIN||t.status!=='approved'?`<button class="btn no" style="padding:3px 10px;font-size:.85rem" data-del="${t.id}" type="button">Delete</button>`:''}</td></tr>`).join(''):'<tr><td colspan="7" class="muted">Nothing here.</td></tr>');}
async function approve(ids){if(!ids.length)return;const{data:u}=await sb.auth.getUser();
  const r=await sb.from('tests_v2').update({status:'approved',approved_by:u.user?.email,approved_at:new Date().toISOString()}).in('id',ids);
  msg(r.error?'Could not approve.':`Approved ✓ ${ids.length} result${ids.length>1?'s':''}.`);const done=rows.filter(t=>ids.includes(t.id)).map(t=>({...t,status:'approved'}));await draw();
  if(!r.error&&window.KS){try{const n=await KS.afterApprove(done);if(n)msg(n);}catch(err){console.error(err);}}
  if(!r.error&&window.KEM){try{await KEM.sendFor(done);}catch(err){console.error(err);msg('Approved ✓, but the parent emails could not be prepared. Send them from Emails → Send.');}await draw();}}
// Skipped dargas: a darga the menahel lets a whole class skip counts as passed for every boy in it (admin only)
$('rv-hold').addEventListener('click',async ev=>{const id=ev.target.dataset.skip;if(!id||!window.IS_ADMIN)return;const c=classes.find(x=>x.id===id);
  const v=prompt(`Dargas ${c.name} skips, as letters with spaces (e.g. ו ז). Leave empty for none.\nThey count as passed for every boy in this class.`,(c.skipped_dargas||[]).map(n=>HEB[n]).join(' '));if(v===null)return;
  const parts=v.replace(/[,،]/g,' ').split(/\s+/).filter(Boolean),nums=parts.map(p=>/^\d+$/.test(p)?+p:HEB.indexOf(p.replace(/[\u0591-\u05C7'"׳״]/g,'')));
  if(nums.some(n=>!(n>=1&&n<=13))){alert('Use the darga letters א to יג (or numbers 1 to 13), with spaces between them.');return;}
  const list=[...new Set(nums)].sort((a,b)=>a-b);const r=await sb.from('classes').update({skipped_dargas:list}).eq('id',id);
  if(r.error){alert('Could not save: '+r.error.message);return;}c.skipped_dargas=list;drawHold();});
$('rv-show').onchange=draw;$('rv-class').onchange=()=>{draw();drawHold();};
$('rv-approve-all').onclick=()=>{const ids=rows.filter(t=>t.status==='pending').map(t=>t.id);if(ids.length&&confirm(`Approve ${ids.length} result${ids.length>1?'s':''}?`))approve(ids);};
// See marks: the test as he read it, with each mistake marked (also for training tests)
const vd=document.createElement('dialog');vd.style.cssText='max-width:min(980px,96vw);width:96vw;border:none;border-radius:16px;padding:16px 18px';document.body.append(vd);
vd.addEventListener('click',ev=>{if(ev.target===vd||ev.target.dataset.close!=null)vd.close();});
async function showMarks(t){await KV.load();const tm=t.secs?`${Math.floor(t.secs/60)}:${String(t.secs%60).padStart(2,'0')}`:'–';
  vd.innerHTML=`<div style="display:flex;align-items:center;gap:10px;margin-bottom:8px"><b style="flex:1">${e(window.__rvName(t.student_id))} · <span dir="rtl">${e(testName(t.test,t.round))}</span> · ${new Date(t.created_at).toLocaleString()}</b><button class="btn" data-close type="button">Close</button></div>
    <p style="margin:0 0 10px">${t.test==='rules'?`${t.rules_known}/13 rules`:`${t.pct}% (${t.correct}/${t.total} sounds) · fluency ${t.fluency||'–'}/min · time ${tm}`}${t.teacher_email?` · tested by ${e(t.teacher_email)}`:''}</p>${KV.html(t.test,t.marks,t.edits)}`;
  vd.showModal();}
$('rv-table').onclick=async ev=>{const d=ev.target.dataset;if(d.ok)approve([d.ok]);
  if(d.view){const t=rows.find(x=>x.id===d.view);if(t)showMarks(t);}
  if(d.play&&window.IS_ADMIN){const t=rows.find(x=>x.id===d.play);const u=await sb.storage.from('recordings').createSignedUrl(t.audio_path,3600);
    if(u.error){msg('Could not open the recording.');return;}const a=$('rv-audio');a.hidden=false;a.src=u.data.signedUrl;a.play().catch(()=>{});a.scrollIntoView({behavior:'smooth',block:'center'});msg(`Playing: ${window.__rvName(t.student_id)} · ${testName(t.test,t.round)}`);}
  if(d.del){if(!confirm('Delete this result? This cannot be undone.'))return;const gone=rows.find(x=>x.id===d.del);const r=await sb.from('tests_v2').delete().eq('id',d.del);if(!r.error&&window.KS)KS.logDelete(gone);msg(r.error?'Could not delete.':'Deleted.');draw();drawHold();}};
})();
