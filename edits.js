// ===== Live editing of the new assessments (admins) — Rabbi Greenfeld's feedback, Dec 17, point 6 =====
// Each box keeps its place, its part and the number of boxes; only what is inside a box can change.
// Every change is a row in assessment_edits (history); the newest row that isn't undone wins. Undo marks it undone.
// assess.js applies the edits to tests from then on and saves the changed boxes with each result (tests_v2.edits),
// so a saved result always shows the words the boy actually read. Printing uses the paper design (paper/dNN.html).
(function(){
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const HEB=['','א','ב','ג','ד','ה','ו','ז','ח','ט','י','יא','יב','יג'];
let rows=[],cur={};
const pad=id=>'d'+String(+id.slice(1)).padStart(2,'0');
async function load(){if(typeof sb==='undefined'||!sb)return cur;const r=await sb.from('assessment_edits').select('*').order('edited_at');
  rows=r.error?[]:r.data;cur={};for(const x of rows){if(x.undone)continue;(cur[x.test]??={})[x.item_n]=x.units;}return cur;}
const forTest=id=>cur[id]||{};
// Put the edits into the loaded assessments (the originals are kept on each item)
function apply(A){for(const[k,t]of Object.entries(A.tests)){const id='d'+(+k.slice(1));
  for(const it of t.items){it._orig??=it.units;it.units=cur[id]?.[it.n]||it._orig;}}
  (A.rules?.rules||[]).forEach((r,ri)=>r.items.forEach((it,ii)=>it.forEach((w,wi)=>{w._orig??=w.segments;w._otext??=w.text;
    const ed=cur.rules?.[rcode(ri,ii,wi)];w.segments=ed||w._orig;w.text=ed?text(ed):w._otext;})));return A;}
// Rules test: one box per word, numbered (rule+1)*100+(item+1)*10+(word+1); a word is its segments [{t,rule}], rule = the underlined part
const rcode=(ri,ii,wi)=>(ri+1)*100+(ii+1)*10+wi+1;
const rword=(A,n)=>{const ri=Math.floor(n/100)-1,ii=Math.floor(n%100/10)-1,wi=n%10-1;return A.rules.rules[ri]?.items[ii]?.[wi];};
const rorig=w=>(w._orig||w.segments).map(g=>({t:g.t,rule:!!g.rule}));
const VOW=[['\u05B2','CHAT'],['\u05B1','CHAT'],['\u05B3','CHAT'],['\u05B8','K'],['\u05C7','K'],['\u05B7','P'],['\u05B5','T'],['\u05B6','S'],['\u05B9','CH'],['\u05BA','CH'],['\u05B4','HI'],['\u05BB','KU'],['\u05B0','SH']];
// One sound from its text: kind 'cv' (letter + nikud), 'bare' (letter only) or 'silent'
function unit(text,kind){text=String(text||'').trim();const base=(text.match(/[\u05D0-\u05EA]/)||[''])[0];
  if(kind==='silent')return{t:text,kind:'silent'};
  let v=null;if(/\u05D5\u05BC/.test(text)&&!VOW.some(([m])=>text.includes(m)))v='KU';else if(/\u05D5\u05B9/.test(text))v='CH';else for(const[m,code]of VOW)if(text.includes(m)){v=code;break;}
  return kind==='bare'||!v?{t:text,kind:'bare',base}:{t:text,kind:'cv',v,base};}
const text=us=>(us||[]).map(u=>u.t).join('');

// ---- Printing from the paper design, with the edits in place ----
async function printTest(id){
  if(id==='rules'){window.open('paper/rules.pdf','_blank');return;}
  const w=window.open('','_blank');if(!w){msg('Allow pop-ups for this site to print.');return;}
  await load();const ed=forTest(id);
  const html=await (await fetch(`paper/${pad(id)}.html?v=2`)).text();
  const doc=new DOMParser().parseFromString(html,'text/html');
  for(const el of doc.querySelectorAll('[data-n]')){const us=ed[el.dataset.n];if(us)el.textContent=text(us);}
  const base=new URL('paper/',location.href).href;
  w.document.open();w.document.write(`<!doctype html><html lang="he"><head><base href="${base}">${doc.head.innerHTML}</head><body>${doc.body.innerHTML}<script>addEventListener('load',()=>setTimeout(()=>print(),600))<\/script></body></html>`);w.document.close();}

window.KE={load,forTest,apply,unit,text,printTest,get rows(){return rows;}};

// ---- Admin tab: Edit tests (replaces the old Word lists screen) ----
const css=document.createElement('style');css.textContent=`
#v-edit .ed-part{margin:14px 0 6px;color:#6b7280;font-weight:600}
#v-edit .ed-grid{display:grid;gap:6px;direction:rtl}
#v-edit .ed-box{background:#fff;border:1.5px solid #d5dbe4;border-radius:10px;padding:4px;text-align:center;font:700 1.7rem 'Frank Ruhl Libre',serif;color:#111827;cursor:pointer;min-height:52px;position:relative}
#v-edit .ed-box.chg{border-color:#c8371e;background:#fff5f2}#v-edit .ed-box.sel{outline:3px solid var(--accent);outline-offset:1px}
#v-edit .ed-box .s{color:#9ca3af}#v-edit .ed-box i{position:absolute;top:2px;left:5px;font:500 .65rem Rubik,sans-serif;color:#9ca3af}
#v-edit .ed-units{display:flex;flex-wrap:wrap;gap:10px;direction:rtl;margin:8px 0}
#v-edit .ed-u{display:flex;flex-direction:column;gap:4px;align-items:center;border:1px solid var(--line);border-radius:10px;padding:6px}
#v-edit .ed-u input{width:5.5em;text-align:center;font:700 1.8rem 'Frank Ruhl Libre',serif;direction:rtl}
#v-edit .ed-u select{font-size:.85rem}
#v-edit table td,#v-edit table th{padding:5px 8px;border-bottom:1px solid var(--line);vertical-align:middle}
#v-edit .he{font-family:'Frank Ruhl Libre',serif;font-weight:700;font-size:1.3rem;direction:rtl;unicode-bidi:isolate}`;
document.head.append(css);
const btn=document.createElement('button');btn.className='btn';btn.type='button';btn.dataset.view='edit';btn.textContent='Edit tests';btn.hidden=true;
$('signout').before(btn);
const sec=document.createElement('section');sec.id='v-edit';sec.hidden=true;
sec.innerHTML=`<div class="card"><div class="row" style="align-items:flex-end">
    <div><label class="f" for="ed-test">Test</label><select id="ed-test"></select></div>
    <button class="btn" id="ed-print" type="button">Print this test (with changes)</button>
    <a class="btn" id="ed-pdf" target="_blank" rel="noopener">Original PDF</a></div>
  <p class="muted" style="margin:8px 0 0">Tap a box to change what's in it. The boxes, their order and the parts stay exactly the same. A change counts for tests from now on; saved results keep the words the boy read. Only admins can edit.</p></div>
  <div class="card"><p id="ed-say" hidden style="margin:0 0 10px;padding:8px 12px;border-radius:10px;background:var(--ok-bg,#e5f4e4);color:var(--ok,#15803d);font-weight:600"></p><div id="ed-grid"></div></div>
  <dialog id="ed-dlg" style="max-width:min(680px,94vw);border:none;border-radius:16px;padding:18px 20px"><div id="ed-panel"></div><p id="ed-err" style="margin:10px 0 0;color:var(--miss,#b91c1c);font-weight:600"></p></dialog>
  <div class="card scroll"><h2 style="margin-top:0;font-size:1.05rem">History</h2><table id="ed-hist"></table></div>`;
$('v-classes').after(sec);
document.querySelectorAll('#nav [data-view]').forEach(b=>{if(b!==btn)b.addEventListener('click',()=>{sec.hidden=true;btn.classList.remove('on');});});
let A=null,sel=null;
btn.onclick=async()=>{document.querySelectorAll('section[id^="v-"]').forEach(s=>{if(s!==sec)s.hidden=true;});
  document.querySelectorAll('#nav [data-view]').forEach(b=>b.classList.toggle('on',b===btn));sec.hidden=false;msg('');
  A=await KV.load();if(!$('ed-test').options.length)$('ed-test').innerHTML=Array.from({length:13},(_,i)=>`<option value="d${i+1}">${e(KV.title('d'+(i+1)))}</option>`).join('')+`<option value="rules">${e(KV.title('rules'))} (rules test)</option>`;
  await load();draw();};
$('ed-test').onchange=()=>{sel=null;draw();};
$('ed-print').onclick=()=>printTest($('ed-test').value);
const testObj=id=>A.tests[pad(id)];
function drawRulesGrid(){const ed=forTest('rules');$('ed-pdf').href='paper/rules.pdf';
  $('ed-grid').innerHTML=`<p class="muted" style="margin:0 0 8px">Underlined = the part of the word the rule is about (only it can be marked wrong).</p>`+A.rules.rules.map((r,ri)=>`<div class="ed-part">${e(r.heb)} · ${e(r.name)}</div><div class="ed-grid" style="grid-template-columns:repeat(3,minmax(0,1fr))">${
    r.items.map((it,ii)=>it.map((w,wi)=>{const n=rcode(ri,ii,wi),segs=ed[n]||rorig(w);
      return `<div class="ed-box${ed[n]?' chg':''}${sel===n?' sel':''}" data-n="${n}"><i>${ii+1}</i>${segs.map(g=>g.rule?`<u>${e(g.t)}</u>`:e(g.t)).join('')}</div>`;}).join('')).join('')}</div>`).join('');
  drawPanel();drawHist();}
function draw(){const id=$('ed-test').value;if(id==='rules')return drawRulesGrid();const t=testObj(id),ed=forTest(id);$('ed-pdf').href=`paper/${pad(id)}.pdf`;
  $('ed-grid').innerHTML=['A','B','C','D'].map((p,pi)=>{const its=t.items.filter(x=>x.part===p);if(!its.length)return '';const cols=t.cfg.cols[pi]||12;
    return `<div class="ed-part">${HEB[pi+1]}</div><div class="ed-grid" style="grid-template-columns:repeat(${Math.min(cols,12)},minmax(0,1fr))">${its.map(it=>{const us=ed[it.n]||it._orig||it.units;
      return `<div class="ed-box${ed[it.n]?' chg':''}${sel===it.n?' sel':''}" data-n="${it.n}"><i>${it.n}</i>${us.map(u=>`<span class="${u.kind==='silent'?'s':''}">${e(u.t)}</span>`).join('')}</div>`;}).join('')}</div>`;}).join('');
  drawPanel();drawHist();}
let draft=null;
const say=t=>{$('ed-err').textContent=t;msg(t);};
const done=t=>{const p=$('ed-say');p.textContent=t;p.hidden=!t;msg(t);};
function drawPanel(){const id=$('ed-test').value,t=testObj(id),dlg=$('ed-dlg');if(!sel){$('ed-panel').innerHTML='';if(dlg.open)dlg.close();return;}
  $('ed-err').textContent='';if(!dlg.open)dlg.showModal();
  if(id==='rules'){const w=rword(A,sel),orig=rorig(w),now=forTest('rules')[sel];draft??=(now||orig).map(g=>({...g}));
    $('ed-panel').innerHTML=`<h3 style="margin:0 0 4px">Rule ${e(A.rules.rules[Math.floor(sel/100)-1].heb)} · word <span class="he">${e(text(now||orig))}</span>${now?` <span class="muted" style="font-weight:400">· original <span class="he">${e(text(orig))}</span></span>`:''}</h3>
      <p class="muted" style="margin:0">The word is split into pieces. Tick "Underlined" on the piece the rule is about; only that piece can be marked wrong.</p>
      <div class="ed-units">${draft.map((g,i)=>`<div class="ed-u"><input data-ui="${i}" value="${e(g.t)}" lang="he" autocomplete="off">
        <label style="font-size:.85rem"><input type="checkbox" data-ur="${i}"${g.rule?' checked':''}> Underlined</label>
        <button class="btn" type="button" data-urm="${i}" style="padding:2px 8px;font-size:.8rem" ${draft.length<2?'disabled':''}>Remove</button></div>`).join('')}
        <button class="btn" type="button" id="ed-add" style="align-self:center">+ Piece</button></div>
      <div class="row"><button class="btn primary" id="ed-save" type="button">Save change</button><button class="btn" id="ed-cancel" type="button">Cancel</button>
        ${now?'<button class="btn no" id="ed-orig" type="button">Back to the original</button>':''}</div>`;return;}
  const it=t.items.find(x=>x.n===sel),orig=it._orig||it.units;draft??=(forTest(id)[sel]||orig).map(u=>({...u}));
  $('ed-panel').innerHTML=`<h3 style="margin:0 0 4px">Box ${sel} <span class="muted" style="font-weight:400">· now <span class="he">${e(text(forTest(id)[sel]||orig))}</span>${forTest(id)[sel]?` · original <span class="he">${e(text(orig))}</span>`:''}</span></h3>
    <p class="muted" style="margin:0">Each piece is one sound (a letter with its nikud). "Silent" letters are grayed and don't count.</p>
    <div class="ed-units">${draft.map((u,i)=>`<div class="ed-u"><input data-ui="${i}" value="${e(u.t)}" lang="he" autocomplete="off">
      <select data-uk="${i}"><option value="cv"${u.kind==='cv'?' selected':''}>Letter + nikud</option><option value="bare"${u.kind==='bare'?' selected':''}>Letter only</option><option value="silent"${u.kind==='silent'?' selected':''}>Silent</option></select>
      <button class="btn" type="button" data-urm="${i}" style="padding:2px 8px;font-size:.8rem" ${draft.length<2?'disabled':''}>Remove</button></div>`).join('')}
      <button class="btn" type="button" id="ed-add" style="align-self:center">+ Sound</button></div>
    <div class="row"><button class="btn primary" id="ed-save" type="button">Save change</button><button class="btn" id="ed-cancel" type="button">Cancel</button>
      ${forTest(id)[sel]?'<button class="btn no" id="ed-orig" type="button">Back to the original</button>':''}</div>`;}
sec.addEventListener('click',async ev=>{const b=ev.target.closest('[data-n],#ed-add,[data-urm],#ed-save,#ed-cancel,#ed-orig,[data-undo]');if(!b)return;const id=$('ed-test').value;
  if(b.dataset.n&&b.classList.contains('ed-box')){sel=+b.dataset.n;draft=null;done('');draw();setTimeout(()=>$('ed-panel').querySelector('[data-ui]')?.select(),50);return;}
  if(b.id==='ed-add'){draft.push(id==='rules'?{t:'',rule:false}:{t:'',kind:'cv'});drawPanel();return;}
  if(b.dataset.urm!=null){draft.splice(+b.dataset.urm,1);drawPanel();return;}
  if(b.id==='ed-cancel'){sel=null;draft=null;draw();return;}
  if(b.id==='ed-save'||b.id==='ed-orig'){if(!window.IS_ADMIN){say('Only admins can edit tests.');return;}
    if(id==='rules'){const w=rword(A,sel),orig=rorig(w),now=forTest('rules')[sel];let units;
      if(b.id==='ed-orig')units=orig;
      else{units=draft.map(g=>({t:String(g.t||'').trim(),rule:!!g.rule}));
        if(units.some(g=>!/[\u05D0-\u05EA]/.test(g.t))){say('Every piece needs a Hebrew letter. Remove empty pieces.');return;}
        if(!units.some(g=>g.rule)){say('Tick "Underlined" on the piece the rule is about.');return;}}
      if(JSON.stringify(units)===JSON.stringify(now||orig)){say('Nothing changed.');return;}
      const r=await sb.from('assessment_edits').insert({test:'rules',item_n:sel,units});
      if(r.error){console.error(r.error);say('Could not save the change: '+(r.error.message||'unknown error'));return;}
      done(`Saved ✓ The rules test now has ${text(units)} in place of ${text(now||orig)}. Tests from now on use it.`);sel=null;draft=null;await load();draw();return;}
    const it=testObj(id).items.find(x=>x.n===sel);let units;
    if(b.id==='ed-orig')units=(it._orig||it.units).map(u=>({...u}));
    else{units=draft.map(u=>unit(u.t,u.kind));
      if(units.some(u=>!/[\u05D0-\u05EA]/.test(u.t))){say('Every piece needs a Hebrew letter. Remove empty pieces.');return;}
      if(!units.some(u=>u.kind!=='silent')){say('A box needs at least one sound that counts.');return;}}
    if(text(units)===text(forTest(id)[sel]||it._orig||it.units)&&JSON.stringify(units.map(u=>u.kind))===JSON.stringify((forTest(id)[sel]||it._orig||it.units).map(u=>u.kind))){say('Nothing changed. Type the new letter or nikud in the box, then press Save change.');return;}
    const r=await sb.from('assessment_edits').insert({test:id,item_n:sel,units});
    if(r.error){console.error(r.error);say(/assessment_edits/.test(r.error.message||'')?'Run sql/assessment-edits.sql in Supabase first.':'Could not save the change: '+(r.error.message||'unknown error'));return;}
    done(`Saved ✓ Box ${sel} of ${KV.title(id)} now reads ${text(units)}. Tests from now on use it.`);sel=null;draft=null;await load();draw();return;}
  if(b.dataset.undo){if(!confirm('Undo this change? The box goes back to what it was before it.'))return;
    const r=await sb.from('assessment_edits').update({undone:true,undone_at:new Date().toISOString(),undone_by:(await sb.auth.getUser()).data.user?.email}).eq('id',b.dataset.undo);
    done(r.error?'Could not undo.':'Undone ✓');await load();draw();}});
$('ed-dlg').addEventListener('close',()=>{if(sel){sel=null;draft=null;draw();}});
sec.addEventListener('input',ev=>{const i=ev.target.dataset.ui;if(i!=null&&draft)draft[+i].t=ev.target.value;});
sec.addEventListener('change',ev=>{const i=ev.target.dataset.uk;if(i!=null&&draft)draft[+i].kind=ev.target.value;const r=ev.target.dataset.ur;if(r!=null&&draft)draft[+r].rule=ev.target.checked;});
function drawHist(){const id=$('ed-test').value,t=id==='rules'?null:testObj(id),list=rows.filter(x=>x.test===id).slice().reverse();
  // the change that is in force for each box (only it can be undone)
  const live=new Set();const seen=new Set();for(const x of list){if(x.undone||seen.has(x.item_n))continue;seen.add(x.item_n);live.add(x.id);}
  const before=x=>{const older=rows.filter(y=>y.test===id&&y.item_n===x.item_n&&y.id<x.id&&!y.undone).pop();if(older)return text(older.units);if(id==='rules'){const w=rword(A,x.item_n);return w?text(rorig(w)):'';}const it=t.items.find(i=>i.n===x.item_n);return text(it?._orig||it?.units);};
  $('ed-hist').innerHTML='<tr><th>When</th><th>Who</th><th>Box</th><th>From</th><th>To</th><th></th></tr>'+(list.length?list.map(x=>`<tr${x.undone?' style="opacity:.5"':''}>
    <td>${new Date(x.edited_at).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}</td><td>${e(x.edited_by||'')}</td><td>${id==='rules'?`${e(A.rules.rules[Math.floor(x.item_n/100)-1]?.heb||'')} · ${Math.floor(x.item_n%100/10)}`:x.item_n}</td>
    <td class="he">${e(before(x))}</td><td class="he">${e(text(x.units))}</td>
    <td>${x.undone?`Undone${x.undone_by?' by '+e(x.undone_by):''}`:live.has(x.id)?`<button class="btn" type="button" data-undo="${x.id}" style="padding:3px 10px;font-size:.85rem">Undo</button>`:''}</td></tr>`).join(''):'<tr><td colspan="6" class="muted">No changes to this test yet.</td></tr>');}

// Admins see Edit tests; nobody sees the old Word lists; teachers don't see the old Review list (point 7)
const origRole=window.applyRole;window.applyRole=async function(){if(origRole)await origRole();const admin=!!window.IS_ADMIN;
  btn.hidden=!admin;document.querySelectorAll('#nav [data-view=words]').forEach(b=>b.hidden=true);
  document.querySelectorAll('#nav [data-view=review]').forEach(b=>{b.hidden=!admin;if(admin)b.textContent='Review (old system)';});};
})();
