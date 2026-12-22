// ===== Old marks → the 13 new dargas (Rabbi Greenfeld's spec, "Moving over from the current app") =====
// The old marks stay in the tests table exactly as they are; they are only read here and converted on the fly.
// To change the conversion, change MAP. Rabbi Greenfeld still has to confirm it.
(function(){
const HEB=['','א','ב','ג','ד','ה','ו','ז','ח','ט','י','יא','יב','יג'];
// old level_id → new darga. Old ו (l6) is removed for every boy. Old ה (l5) was never tested.
// Old י and up are left out on purpose: no boy has a mark there, and the old list has two cholam dargas, so the match isn't certain.
const MAP={l1:1,l2:2,l3:3,l4:4,l7:6,l8:7,l9:8};
const ALSO={l7:5};                     // whoever passed old ז counts as past new ה too
const ASSUMED=['l1','l2'];             // the old system counted א and ב as passed for every boy in it
const ok=c=>c==='green'||c==='yellow';
const when=t=>t.created_at||'';
// rows = one boy's rows from tests. Returns passed (Set of new darga numbers) and marks ({new darga: {color,res,old}})
function convert(rows){
  const latest={};for(const t of rows||[]){const id=KB.levelOf(t)?.id;if(!id)continue;
    const r=KB.result(t);if(!r||r.na)continue;if(!latest[id]||when(t)>when(latest[id]))latest[id]=t;}
  const passed=new Set(),marks={};
  if((rows||[]).some(t=>t.source==='old-sheet'))for(const id of ASSUMED){passed.add(MAP[id]);marks[MAP[id]]={color:'green',res:null,old:HEB[MAP[id]],assumed:true};}
  for(const id in MAP){const t=latest[id];if(!t||ASSUMED.includes(id))continue;
    const res=KB.result(t),color=KB.colorOf(res,id),n=MAP[id];marks[n]={color,res,old:KB.byId(id).n,t};
    if(ok(color)){passed.add(n);if(ALSO[id]){passed.add(ALSO[id]);marks[ALSO[id]]={color,res:null,old:KB.byId(id).n,also:true};}}}
  return{passed,marks};}
// rows = one boy's rows from tests_v2: green or yellow on any try passes; rounds ב–ד of the grand test never count.
// An NA row (not tested / could not be tested) never passes and never hides a real result.
// Dec 21 decision: the NEWEST result on a darga counts (an old pass followed by a new red = red). Approved results win over
// ones still waiting; a waiting result counts only while the darga has no approved one. NA never replaces a result.
function fromNew(rows){const passed=new Set(),marks={},by={};
  for(const t of [...(rows||[])].filter(t=>t.status!=='training').sort((a,b)=>when(a)<when(b)?-1:1)){const m=/^d(\d+)$/.exec(t.test);if(!m||(t.round||1)!==1)continue;(by[+m[1]]=by[+m[1]]||[]).push(t);}
  for(const n in by){const all=by[n],appr=all.filter(t=>t.status==='approved'),use=(appr.length?appr:all).filter(t=>!t.na),last=use[use.length-1];
    if(!last){marks[n]={color:'na',na:true,isNew:true,t:all[all.length-1]};continue;}
    marks[n]={color:last.color,pct:last.pct,isNew:true,t:last};if(ok(last.color))passed.add(+n);}
  return{passed,marks};}
// Dargas a whole class was allowed to skip (classes.skipped_dargas, set by an admin in Classes). They count as passed for every boy in it.
function skipsOf(classId){const list=typeof classes!=='undefined'?classes:(window.KO_CLASSES||[]);
  const c=classId&&list.find(x=>x.id===classId);return (c?.skipped_dargas||[]).map(Number).filter(n=>n>=1&&n<=13);}
// The first darga he has not passed (14 = finished all 13)
function holding(passed){let n=1;while(n<=13&&passed.has(n))n++;return n;}
function boy(oldRows,newRows,classId){const o=convert(oldRows),v=fromNew(newRows),skip={};
  // a darga with a new result is decided by it; the old system's mark stays in his history (o.marks) but no longer counts
  const passed=new Set([...[...o.passed].filter(n=>!v.marks[n]||v.marks[n].na),...v.passed]);
  for(const n of skipsOf(classId))if(!passed.has(n)){passed.add(n);skip[n]={color:'green',res:null,skip:true};}
  const marks={...skip,...o.marks,...v.marks};for(const n in skip)if(marks[n].na)marks[n]=skip[n];
  return{old:o,now:v,passed,marks,skipped:Object.keys(skip).map(Number),hold:holding(passed)};}
// Every row of a table for a list of boys, or for everyone (Supabase returns at most 1000 rows at a time)
async function rows(table,cols,ids){const out=[];for(let i=0;;i+=1000){let q=sb.from(table).select(cols).not('student_id','is',null).order('id').range(i,i+999);
  if(ids)q=q.in('student_id',ids);const r=await q;if(r.error)throw r.error;out.push(...r.data);if(r.data.length<1000)return out;}}
const byBoy=list=>{const m={};for(const t of list)(m[t.student_id]=m[t.student_id]||[]).push(t);return m;};
window.KO={HEB,MAP,rows,byBoy,convert,fromNew,holding,boy,skipsOf,
  COLS:'student_id,level_id,passage_title,passage_text,teacher_marks,duration,score,max_score,fluency,na,source,created_at'};
})();
