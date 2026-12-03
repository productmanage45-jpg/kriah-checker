// ===== Darga tests: the fixed sheets (dargas.js + admin edits in test_banks) and each test's result =====
// Loaded after levels.js and dargas.js, before reports.js / emails.js.
// window.KRIAH_LEVELS becomes the official darga list (the generator's order); the old random-word list stays as KRIAH_OLD_LEVELS
// so tests saved before this change still find their darga by title.
(function(){
const OLD=window.KRIAH_LEVELS||[];
const oldById=Object.fromEntries(OLD.map(l=>[l.id,l]));
// Dargas are always named by Hebrew letter (א, ב, ג … יא, טו), never 1, 2, 3
function hebNum(n){n=+n;if(n===15)return 'טו';if(n===16)return 'טז';
  return['','י','כ','ל'][Math.floor(n/10)]+['','א','ב','ג','ד','ה','ו','ז','ח','ט'][n%10];}
const LIST=(window.KRIAH_DARGAS||[]).map(d=>{
  const m=/^l(\d+)$/.exec(d.id),old=m&&+m[1]<=8?oldById[d.id]:null;   // after 8 the old descriptions don't match the generator's sheets
  const num=m?+m[1]:null,n=m?hebNum(num):d.id==='sofi1'?'סופי':d.title;
  const title=m&&/^דרגה\s/.test(d.title)?`דרגה ${n}`:d.title;       // the generator mixes "דרגה 5" and "דרגה ג'"
  return{...d,title,num,n,p:'',d:old?old.d:title,ex:old?old.ex:'',
    counts:d.counts!==false,edited:{},defaultTitle:title,defaults:d.versions.map(v=>[...v])};});
window.KRIAH_OLD_LEVELS=OLD;
window.KRIAH_LEVELS=LIST;
const byId=id=>LIST.find(d=>d.id===id);

// Old tests (random words) were titled "דרגא 6 · פרשת ויצא"; new ones store level_id.
const oldTitle=new Map(OLD.map(l=>[`דרגא ${l.n}${l.p?' · '+l.p:''}`,l.id]));
function levelOf(t){return byId(t.level_id)||byId(oldTitle.get(t.passage_title))||null;}

const items=rows=>rows.join(' ').split(/\s+/).filter(Boolean);
// One sheet: rows (as printed) and the flat list of items
function sheet(id,ver){const d=byId(id);if(!d)return null;const v=Math.min(Math.max(1,ver||1),d.versions.length);
  const rows=d.versions[v-1];return{level:d,version:v,rows,items:items(rows),text:items(rows).join(' '),
    cols:Math.max(1,...rows.map(r=>r.split(/\s+/).filter(Boolean).length))};}
const titleFor=(d,ver)=>d.title+(d.versions.length>1?` (גליון ${ver})`:'');

// Admin edits from the database replace the generator's sheets
async function load(sb){
  const r=await sb.from('test_banks').select('level_id,version,title,rows');
  if(r.error){console.warn('test_banks',r.error.message);return false;}
  for(const d of LIST){d.versions=d.defaults.map(v=>[...v]);d.edited={};d.title=d.defaultTitle;}
  for(const row of r.data.sort((a,b)=>a.version-b.version)){const d=byId(row.level_id);if(!d)continue;
    if(row.rows?.length){d.versions[row.version-1]=row.rows;d.edited[row.version]=true;}
    if(row.title&&row.version===1)d.title=row.title;}
  for(const d of LIST)d.versions=d.versions.filter(Boolean);
  return true;}

// Result of a test: items read correctly out of the items on the sheet. A word with any mistake counts as wrong.
function result(t){
  if(!t)return null;
  if(t.na)return{na:true,pct:null};
  if(t.score!=null&&t.max_score)return{correct:t.score,total:t.max_score,pct:Math.round(100*t.score/t.max_score),fluency:t.fluency??null};
  const words=splitWords(t.passage_text||'');if(!words.length)return null;
  const wrong=new Set((t.teacher_marks||[]).map(m=>m.w)).size,correct=Math.max(0,words.length-wrong);
  return{correct,total:words.length,pct:Math.round(100*correct/words.length),
    fluency:t.duration?Math.round(words.length/t.duration*60):null};}
// Live score while testing
function liveResult(text,marks,seconds){const n=splitWords(text).length,wrong=new Set([...marks].map(k=>k.split(':')[0])).size;
  return{correct:Math.max(0,n-wrong),total:n,fluency:seconds>0?Math.round(n/seconds*60):null};}

// Colors: per-darga cut-offs from the Messages tab (email_templates); default 95 / 85
let CUT={};
async function loadCutoffs(sb){const r=await sb.from('email_templates').select('level_id,green_min,yellow_min');
  if(!r.error)CUT=Object.fromEntries(r.data.map(x=>[x.level_id,x]));}
function colorOf(res,id){if(!res||res.na||res.pct==null)return 'na';const c=CUT[id]||{green_min:95,yellow_min:85};
  return res.pct>=c.green_min?'green':res.pct>=c.yellow_min?'yellow':'red';}

// Progress rules from the old system (§6.5): א and ב count as passed for everyone; ה passes with ד;
// otherwise green or yellow on his latest test. counts:false sheets (ה-ח) never hold a boy back.
const ASSUMED_PASSED=['l1','l2'],FOLLOWS_PREVIOUS={l5:'l4'};
const SEQUENCE=LIST.filter(d=>d.counts&&d.id!=='sofi2');
function passedWith(latest){const passed=id=>{if(ASSUMED_PASSED.includes(id))return true;if(FOLLOWS_PREVIOUS[id])return passed(FOLLOWS_PREVIOUS[id]);
  const c=colorOf(result(latest(id)),id);return c==='green'||c==='yellow';};return passed;}
// Index (in SEQUENCE) of the first darga he hasn't passed; latest(id) = his latest test on that darga
function currentIndex(latest){const passed=passedWith(latest);for(let i=0;i<SEQUENCE.length;i++)if(!passed(SEQUENCE[i].id))return i;return SEQUENCE.length;}

window.KB={list:LIST,byId,hebNum,levelOf,sheet,titleFor,load,result,liveResult,loadCutoffs,colorOf,SEQUENCE,currentIndex,passedWith,
  cutoffs:()=>CUT};
})();
