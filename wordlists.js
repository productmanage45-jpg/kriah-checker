// ===== Word lists (admins): the fixed sheet for each darga, edit and print =====
// The generator's sheets are in dargas.js; a saved edit goes to the test_banks table (sql/test-banks.sql) and replaces it.
// Printing makes the same page the boy reads from, so the paper and the Test screen always match.
(function(){
const css=document.createElement('style');css.textContent=`
#v-words textarea{width:100%;font:500 1.5rem/1.6 'Frank Ruhl Libre',serif;direction:rtl}
#v-words .wl-sheet{border:1px solid var(--line);border-radius:12px;padding:12px;margin:12px 0}
#v-words .wl-head{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between}
#v-words .wl-print-list{columns:3 200px;margin:10px 0}
#v-words .wl-print-list label{display:block;break-inside:avoid;margin:2px 0}
#v-words input[type=checkbox]{width:18px;height:18px;min-height:0;vertical-align:middle}`;
document.head.append(css);

const btn=document.createElement('button');btn.className='btn';btn.type='button';btn.dataset.view='words';btn.textContent='Word lists';btn.hidden=true;
$('signout').before(btn);
const sec=document.createElement('section');sec.id='v-words';sec.hidden=true;
sec.innerHTML=`<div class="card">
  <div class="row"><div><label class="f" for="wl-darga">Darga</label><select id="wl-darga"></select></div>
    <button class="btn" id="wl-print-open" type="button">Print sheets…</button></div>
  <p class="muted">These are the exact letters and words on each printed sheet, one line per printed row, read right to left.
    Teachers see the same sheet on the Test screen. Saving here changes it for everyone from the next test on; tests already saved keep their own words.</p>
  <div id="wl-body"></div></div>
  <div class="card" id="wl-print" hidden><h2 style="margin-top:0;font-size:1.05rem">Print sheets</h2>
    <p class="muted">Tick the sheets to print. Each one prints on its own page.</p>
    <div><button class="btn" id="wl-all" type="button">Tick all</button> <button class="btn" id="wl-none" type="button">Untick all</button></div>
    <div class="wl-print-list" id="wl-print-list"></div>
    <button class="btn primary" id="wl-print-go" type="button">Print</button> <button class="btn" id="wl-print-close" type="button">Close</button></div>`;
$('v-classes').after(sec);
document.querySelectorAll('#nav [data-view]').forEach(b=>{if(b!==btn)b.addEventListener('click',()=>{sec.hidden=true;btn.classList.remove('on');});});
btn.onclick=async()=>{document.querySelectorAll('main > section, body > section, section[id^="v-"]').forEach(s=>{if(s!==sec)s.hidden=true;});
  document.querySelectorAll('#nav [data-view]').forEach(b=>b.classList.toggle('on',b===btn));sec.hidden=false;msg('');await KB.load(sb);draw();};
const origRole=window.applyRole;window.applyRole=async function(){if(origRole)await origRole();btn.hidden=!window.IS_ADMIN;};

let cur='l4';
const count=rows=>rows.join(' ').split(/\s+/).filter(Boolean).length;
function draw(){
  const sel=$('wl-darga');sel.innerHTML=KB.list.map(d=>`<option value="${d.id}">${esc(d.title)}${d.counts?'':' (extra)'}${d.fromApp?' · app words':''}${Object.keys(d.edited||{}).length?' · edited':''}</option>`).join('');
  if(!KB.byId(cur))cur=KB.list[0].id;sel.value=cur;
  const d=KB.byId(cur);
  $('wl-body').innerHTML=`<label class="f" for="wl-title">Title on the sheet</label><input id="wl-title" dir="rtl" value="${esc(d.title)}" style="font-size:1.2rem;max-width:360px">
    ${d.fromApp?'<p class="muted">This darga isn\'t in the test generator yet, so these words were made by the app. Replace them with the real sheet.</p>':''}
    ${d.versions.map((rows,i)=>{const v=i+1,isDefault=v<=d.defaults.length;return `<div class="wl-sheet">
      <div class="wl-head"><b>Sheet ${v}${d.edited?.[v]?' · edited':isDefault?' · from the generator':''}</b>
        <span class="muted" id="wl-n${v}">${count(rows)} ${d.kind==='letters'?'letters':'words'}</span></div>
      <textarea id="wl-t${v}" rows="${Math.max(4,rows.length+1)}" lang="he">${esc(rows.join('\n'))}</textarea>
      <div class="rec-row" style="justify-content:flex-start">
        <button class="btn primary" type="button" data-save="${v}">Save sheet ${v}</button>
        <button class="btn" type="button" data-print="${v}">Print</button>
        ${d.edited?.[v]&&isDefault?`<button class="btn" type="button" data-reset="${v}">Back to the generator's words</button>`:''}
        ${!isDefault?`<button class="btn no" type="button" data-del="${v}">Delete this sheet</button>`:''}</div></div>`;}).join('')}
    <button class="btn" id="wl-add" type="button">Add another sheet for this darga</button>`;
  d.versions.forEach((_,i)=>{const v=i+1;$('wl-t'+v).oninput=e=>{const rows=e.target.value.split('\n');$('wl-n'+v).textContent=`${count(rows)} ${d.kind==='letters'?'letters':'words'} (not saved)`;};});
}
$('wl-darga').onchange=e=>{cur=e.target.value;draw();};
const rowsFrom=v=>$('wl-t'+v).value.split('\n').map(r=>r.trim().replace(/\s+/g,' ')).filter(Boolean);
async function save(v,rows){const d=KB.byId(cur),title=$('wl-title').value.trim()||d.title;
  const up=[{level_id:cur,version:v,title:v===1?title:null,rows}];
  if(v!==1&&title!==d.title)up.push({level_id:cur,version:1,title,rows:d.versions[0]});   // title lives on sheet 1
  const r=await sb.from('test_banks').upsert(up);
  if(r.error){console.error(r.error);msg('Could not save. Only admins can change word lists.');return false;}
  await KB.load(sb);window.fillDargas?.();msg(`Saved ✓ ${title} sheet ${v}`);draw();return true;}
$('wl-body').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const d=KB.byId(cur);
  if(b.dataset.save){const v=+b.dataset.save,rows=rowsFrom(v);if(!rows.length){msg('The sheet is empty.');return;}
    const before=count(d.versions[v-1]),after=count(rows);
    if(before!==after&&!confirm(`Sheet ${v} had ${before} ${d.kind==='letters'?'letters':'words'} and now has ${after}. The score will be out of ${after}. Save?`))return;
    await save(v,rows);}
  if(b.dataset.print)printSheets([[cur,+b.dataset.print]]);
  if(b.dataset.reset){const v=+b.dataset.reset;if(!confirm(`Put back the generator's words on sheet ${v}?`))return;
    const r=v===1&&d.title!==d.defaultTitle?await sb.from('test_banks').update({rows:d.defaults[0]}).match({level_id:cur,version:1})
      :await sb.from('test_banks').delete().match({level_id:cur,version:v});
    if(r.error){msg('Could not change it.');return;}await KB.load(sb);window.fillDargas?.();msg('Done ✓');draw();}
  if(b.dataset.del){const v=+b.dataset.del;if(v!==d.versions.length){msg('Delete the last sheet first.');return;}
    if(!confirm(`Delete sheet ${v} of ${d.title}? Tests already saved on it keep their words.`))return;
    const r=await sb.from('test_banks').delete().match({level_id:cur,version:v});if(r.error){msg('Could not delete it.');return;}
    await KB.load(sb);window.fillDargas?.();msg('Deleted ✓');draw();}
  if(b.id==='wl-add'){await save(d.versions.length+1,[...d.versions[0]]);msg('Added a sheet (a copy of sheet 1). Change the words and save.');}
});

// ---- Printing: a hidden frame with one page per sheet ----
function pageHtml(id,v){const s=KB.sheet(id,v),letters=s.level.kind==='letters';
  const cells=s.rows.map(r=>r.split(/\s+/).filter(Boolean));
  return `<section class="pg"><div class="bsd">בס"ד</div><h1>${esc(s.level.title)}${s.level.versions.length>1?` <small>(${v})</small>`:''}</h1>
    <table class="${letters?'letters':'words'}">${cells.map(r=>`<tr>${r.map(c=>`<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table></section>`;}
function printSheets(list){if(!list.length){msg('Tick at least one sheet.');return;}
  const f=document.createElement('iframe');f.style.cssText='position:fixed;width:0;height:0;border:0;right:0;bottom:0';document.body.append(f);
  f.srcdoc=`<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8">
  <link href="https://fonts.googleapis.com/css2?family=Frank+Ruhl+Libre:wght@500;700&display=swap" rel="stylesheet">
  <style>@page{size:letter;margin:.6in}body{margin:0;font-family:'Frank Ruhl Libre',serif;color:#000}
  .pg{page-break-after:always;position:relative}.pg:last-child{page-break-after:auto}
  .bsd{text-align:right;font-size:14pt}h1{text-align:center;font-size:30pt;margin:6px 0 26px}h1 small{font-size:16pt}
  table{margin:0 auto;border-collapse:collapse}td{text-align:center;padding:10px 18px}
  table.words td{font-size:40pt;padding:16px 26px}table.letters td{font-size:34pt;padding:6px 14px}</style></head>
  <body>${list.map(([id,v])=>pageHtml(id,v)).join('')}</body></html>`;
  f.onload=()=>{setTimeout(()=>{f.contentWindow.focus();f.contentWindow.print();setTimeout(()=>f.remove(),60000);},600);};}
$('wl-print-open').onclick=()=>{$('wl-print').hidden=false;
  $('wl-print-list').innerHTML=KB.list.map(d=>d.versions.map((_,i)=>`<label><input type="checkbox" data-id="${d.id}" data-v="${i+1}"> <span dir="rtl">${esc(d.title)}</span>${d.versions.length>1?` · sheet ${i+1}`:''}</label>`).join('')).join('');
  $('wl-print').scrollIntoView({behavior:'smooth'});};
$('wl-all').onclick=()=>$('wl-print-list').querySelectorAll('input').forEach(i=>i.checked=true);
$('wl-none').onclick=()=>$('wl-print-list').querySelectorAll('input').forEach(i=>i.checked=false);
$('wl-print-close').onclick=()=>{$('wl-print').hidden=true;};
$('wl-print-go').onclick=()=>printSheets([...$('wl-print-list').querySelectorAll('input:checked')].map(i=>[i.dataset.id,+i.dataset.v]));
})();
