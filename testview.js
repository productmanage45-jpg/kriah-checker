// ===== Draws a finished assessment with its marks, as on the tablet (Reports, parent pages) =====
// Sizes are in cqw, so the 834px design scales to whatever box it is put in.
(function(){
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const HEB=['','א','ב','ג','ד','ה','ו','ז','ח','ט','י','יא','יב','יג'];
const VOWEL={CHAT:['chataf','ֲ'],K:['komatz','ָ'],P:['patach','ַ'],T:['tzeirei','ֵ'],S:['segol','ֶ'],SH:['sheva','ְ'],CH:['cholam','ֹ'],HI:['chirik','ִ'],KU:['kubutz','ֻ']};
const W=782,u=px=>(100*px/W).toFixed(3)+'cqw';
const css=document.createElement('style');css.textContent=`
.kv{container-type:inline-size;direction:rtl;color:#111827;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.kv *{box-sizing:border-box}.kv .kh{font-family:'Frank Ruhl Libre','Times New Roman',serif;font-weight:700}
.kv-part{display:flex;justify-content:space-between;align-items:baseline;margin:${u(14)} 0 ${u(6)};color:#6b7280;font-size:max(12px,${u(17)})}
.kv-grid{display:grid;gap:${u(8)}}
.kv-item{display:flex;justify-content:center;align-items:center;background:#fff;border:1.5px solid #d5dbe4;border-radius:${u(12)};padding:${u(3)} ${u(4)};min-width:0}
.kv-item.bad{border-color:#f97316}
.kv-u{display:inline-block;border-radius:${u(6)};padding:0 ${u(1)};line-height:1.22}
.kv-l{background:linear-gradient(to bottom,rgba(249,115,22,.35) 0 50%,transparent 50%);color:#c2410c}
.kv-n{background:linear-gradient(to bottom,transparent 0 50%,rgba(59,130,246,.32) 50%)}
.kv-l.kv-n{background:linear-gradient(to bottom,rgba(249,115,22,.35) 0 50%,rgba(59,130,246,.32) 50%)}
.kv-m{background:#e5e7eb;outline:1.5px dashed #6b7280;color:#8b919b}.kv-s{color:#9ca3af}
.kv-key{display:flex;flex-wrap:wrap;gap:4px 16px;justify-content:center;font-size:.85rem;color:#4b5563;direction:ltr;margin:6px 0}
.kv-key b{font-size:1.25rem;border-radius:5px;padding:0 5px;margin-right:5px;display:inline-block;line-height:1.3;color:#111827}
.kv-rules{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:8px}
.kv-rule{display:flex;align-items:center;gap:10px;background:#fff;border:1.5px solid #d5dbe4;border-radius:12px;padding:6px 10px}.kv-rule.bad{border-color:#f97316}
.kv-rule .no{flex:none;width:28px;height:28px;border-radius:14px;background:#1e3a5f;color:#fff;display:grid;place-items:center}.kv-rule.bad .no{background:#c2410c}
.kv-rule .ws{flex:1;display:flex;flex-wrap:wrap;gap:2px 14px;font-size:1.35rem}.kv-rule .x{color:#c2410c}
.kv-rule .sc{font:700 .85rem Rubik,sans-serif;direction:ltr;color:#15803d}.kv-rule.bad .sc{color:#9a3412}`;
document.head.append(css);

let A=null,loading=null;
const load=()=>A?Promise.resolve(A):loading||(loading=fetch('assessments.json?v=3').then(r=>{if(!r.ok)throw new Error('assessments.json');return r.json();}).then(j=>A=j).catch(err=>{loading=null;throw err;}));
const testOf=id=>{const m=/^d(\d+)$/.exec(id||'');return m?A.tests['d'+m[1].padStart(2,'0')]:null;};
const heName=n=>String(testOf('d'+n).name).replace(/[A-Za-z][A-Za-z ]*\(?|\)/g,'').trim();
const title=(id,round)=>id==='rules'?'כְּלָלִים':`דרגא ${HEB[+id.slice(1)]} · ${heName(+id.slice(1))}`+((round||1)>1?` · פַּעַם ${HEB[round]}`:'');

// What he got wrong: letters and nikud as lists (one entry per mistake), skips
const unitsOf=(it,ed)=>(ed&&ed[it.n])||it._orig||it.units;   // ed = the boxes that were changed when this test was taken
// Dec 22: a printed letter wrong only in the letter 3+ times counts at most twice. Returns {lonly:{base:n}, forgiven}
function letterCap(id,marks,ed){const lonly={},t=testOf(id);let forgiven=0;if(!t||id==='rules')return{lonly,forgiven};
  t.items.forEach(it=>unitsOf(it,ed).forEach((x,i)=>{const m=(marks||{})[it.n+'-'+i];if(m&&x.kind!=='silent'&&m.l&&!m.n&&!m.m){const b=x.base||(x.t.match(/[\u05D0-\u05EA]/)||[''])[0];lonly[b]=(lonly[b]||0)+1;}}));
  for(const k in lonly)forgiven+=Math.max(0,lonly[k]-2);return{lonly,forgiven};}
function mistakes(id,marks,ed){const out={letter:[],nikud:[],skips:0},t=testOf(id);if(!t)return out;
  t.items.forEach(it=>unitsOf(it,ed).forEach((x,i)=>{const m=(marks||{})[it.n+'-'+i];if(!m||x.kind==='silent')return;
    if(m.m){out.skips++;return;}if(m.l)out.letter.push(x.base);if(m.n&&x.v&&VOWEL[x.v])out.nikud.push(VOWEL[x.v][0]);}));
  return out;}
// Rules words can be edited too: ed[(rule+1)*100+(item+1)*10+(word+1)] = the word's segments [{t,rule}]
const rcode=(ri,ii,wi)=>(ri+1)*100+(ii+1)*10+wi+1;
const segsOf=(w,ri,ii,wi,ed)=>(ed&&ed[rcode(ri,ii,wi)])||w._orig||w.segments;
const wordOf=(w,ri,ii,wi,ed)=>segsOf(w,ri,ii,wi,ed).map(g=>g.t).join('');
function rulesOf(marks,ed){return A.rules.rules.map((r,ri)=>{const oks=r.items.map((it,ii)=>it.every((w,wi)=>segsOf(w,ri,ii,wi,ed).every((g,si)=>!g.rule||!(marks||{})[`${ri}-${ii}-${wi}-${si}`])));
  return{r,oks,n:oks.filter(Boolean).length};});}

const KEY=`<div class="kv-key"><span><b class="kh kv-l">בֶ</b>letter mistake</span><span><b class="kh kv-n">בֶ</b>nikud mistake</span><span><b class="kh kv-m">בֶ</b>skipped</span></div>`;
function html(id,marks,ed){marks=marks||{};
  if(id==='rules')return `<div class="kv"><div class="kv-rules">${rulesOf(marks,ed).map(({r,oks,n},ri)=>`<div class="kv-rule${n<3?' bad':''}"><span class="no kh">${e(r.heb)}</span><span class="ws kh">${
    r.items.map((it,ii)=>`<span class="${oks[ii]?'':'x'}">${e(it.map((w,wi)=>wordOf(w,ri,ii,wi,ed)).join(' – '))}</span>`).join('')}</span><span class="sc">${n===3?'✓':n+'/3'}</span></div>`).join('')}</div></div>`;
  const t=testOf(id);if(!t)return '';const C=t.cfg;let h='';
  ['A','B','C','D'].forEach((p,pi)=>{const its=t.items.filter(x=>x.part===p);if(!its.length)return;const cols=C.cols[pi]??4;let tot=0,ok=0;
    const cells=its.map(it=>{let bad=false;const us=unitsOf(it,ed).map((x,i)=>{const m=marks[it.n+'-'+i]||{},wrong=x.kind!=='silent'&&(m.l||m.n||m.m);
        if(x.kind!=='silent'){tot++;if(!wrong)ok++;}if(wrong)bad=true;
        return `<span class="kv-u${x.kind==='silent'?' kv-s':''}${m.l?' kv-l':''}${m.n?' kv-n':''}${m.m?' kv-m':''}">${e(x.t)}</span>`;}).join('');
      return `<div class="kv-item${bad?' bad':''}"${it.span?` style="grid-column:span ${it.span}"`:''}><div class="kh" style="font-size:${u(C.fs)};white-space:nowrap">${us}</div></div>`;}).join('');
    h+=`<div class="kv-part"><span class="kh">${HEB[pi+1]}</span><span dir="ltr">${ok} / ${tot}</span></div><div class="kv-grid" style="grid-template-columns:repeat(${cols||60},minmax(0,1fr))">${cells}</div>`;});
  return KEY+`<div class="kv">${h}</div>`;}
// Which practice booklet a result points to. Dargas 1–12: that darga's own booklet.
// Darga 13 (grand test, round א only): the booklet of the nikud he missed most (spec: "the booklet of the nikud he missed most").
// A skip counts against the nikud too. Ties go to the nikud learned first. Chataf counts as sheva.
const NIKUD_DARGA={K:2,P:3,T:5,S:7,SH:8,CHAT:8,CH:9,HI:11,KU:12};
function topNikud(id,marks,ed){const t=testOf(id),c={};if(!t)return null;
  t.items.forEach(it=>unitsOf(it,ed).forEach((x,i)=>{const m=(marks||{})[it.n+'-'+i];if(!m||x.kind==='silent'||!x.v||!NIKUD_DARGA[x.v])return;if(m.n||m.m){const d=NIKUD_DARGA[x.v];c[d]=(c[d]||0)+1;}}));
  const best=Object.entries(c).sort((a,b)=>b[1]-a[1]||a[0]-b[0])[0];return best?{darga:+best[0],count:best[1]}:null;}
// Dec 21: each practice step links straight to its page in practice/dNN.pdf (step → page, from the booklet design)
const STEP_PAGE={"d01":{"3":2,"4":2,"5":3},"d02":{"1":1,"2":2,"3":2,"4":2,"5":3},"d03":{"1":1,"2":2,"3":2,"4":2,"5":3,"6":3},"d04":{"1":1,"2":1,"3":1,"4":2,"5":2,"6":2},"d05":{"1":1,"2":2,"3":2,"4":2,"5":3,"6":3,"7":3},"d06":{"1":1,"2":1,"3":1,"4":2,"5":2,"6":2},"d07":{"1":1,"2":2,"3":2,"4":2,"5":3,"6":3,"7":4},"d08":{"1":1,"2":2,"3":2,"4":3,"6":3,"7":4},"d09":{"1":1,"2":2,"3":2,"4":2,"5":3,"6":3,"7":4,"8":4},"d10":{"1":1,"2":1,"3":1,"4":2,"5":2,"6":2},"d11":{"1":1,"2":2,"3":2,"4":2,"5":3,"6":3,"7":4},"d12":{"1":1,"2":2,"3":2,"4":2,"5":3,"6":3,"7":4}};
function stepLink(t,step){const b=booklet(t);if(!b)return null;const pages=STEP_PAGE['d'+String(b.darga).padStart(2,'0')]||{},s=parseInt(String(step),10);
  let pg=1;for(const k in pages)if(+k<=s)pg=Math.max(pg,pages[k]);return `${b.file}#page=${pg}`;}
function booklet(t){if(!t||t.na||t.test==='rules'||t.color==='green')return null;const n=+String(t.test).slice(1);if(!(n>=1))return null;
  let d=n,count=null;if(n===13){if((t.round||1)>1)return null;const top=topNikud(t.test,t.marks,t.edits);if(!top)return null;d=top.darga;count=top.count;}
  if(d>12)return null;return{darga:d,grand:n===13,count,file:`practice/d${String(d).padStart(2,'0')}.pdf`,name:heName(d),heb:HEB[d]};}
window.KV={stepLink,letterCap,rcode,segsOf,wordOf,load,get A(){return A;},HEB,VOWEL,title,heName,mistakes,rulesOf,html,topNikud,booklet};
})();
