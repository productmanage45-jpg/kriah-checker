// ===== AI Progress (admins): export training data + track the AI's score over time =====
(function(){
const css=document.createElement('style');
css.textContent=`#v-progress table td,#v-progress table th{text-align:center}
#pg-chart svg{width:100%;height:auto;display:block}
#pg-chart .ax{stroke:var(--line)}#pg-chart text{fill:var(--soft);font:12px Rubik,sans-serif}
#pg-chart .ln{fill:none;stroke:var(--accent);stroke-width:2.5}#pg-chart .dot{fill:var(--accent)}`;
document.head.append(css);

const btn=document.createElement('button');btn.className='btn';btn.type='button';btn.dataset.view='progress';btn.textContent='AI Progress';btn.hidden=true;
$('signout').before(btn);
const sec=document.createElement('section');sec.id='v-progress';sec.hidden=true;
sec.innerHTML=`<div class="card">
    <h2 style="margin-top:0;font-size:1.05rem">How good is the AI? (score over time)</h2>
    <p class="muted">About 3 in every 10 recordings are set aside automatically as the <b>benchmark</b>. The AI is never trained on them, so they are a fair test.
    Click <b>Score the AI now</b> after each AI update to save a new score. Higher is better.</p>
    <div class="row"><button class="btn primary" id="pg-score" type="button">Score the AI now</button><span class="muted" id="pg-bench"></span></div>
    <div id="pg-chart" style="margin-top:14px"></div>
  </div>
  <div class="card scroll"><h2 style="margin-top:0;font-size:1.05rem">Saved scores</h2><table id="pg-table"></table>
    <p class="muted">Overall score: 100 means the AI marked exactly what the teacher marked. It goes down for every mistake the AI missed and every false alarm.</p></div>
  <div class="card">
    <h2 style="margin-top:0;font-size:1.05rem">Export training data</h2>
    <p class="muted">Downloads one .zip with every recording and the teacher's marks, ready for training the AI. Student names are replaced with codes (S001, S002…).
    The benchmark recordings are kept in a separate file so they are not used for training.</p>
    <label style="display:flex;gap:8px;align-items:center;margin:8px 0"><input type="checkbox" id="pg-students" checked style="min-height:0;width:20px;height:20px"> Include student test recordings (not only ★ Training)</label>
    <button class="btn primary" id="pg-export" type="button">Download training data (.zip)</button>
  </div>`;
$('v-classes').after(sec);

document.querySelectorAll('#nav [data-view]').forEach(b=>{if(b!==btn)b.addEventListener('click',()=>{sec.hidden=true;btn.classList.remove('on');});});
btn.onclick=async()=>{for(const v of['setup','login','test','review','classes','reports','teachers'])if($('v-'+v))$('v-'+v).hidden=true;
  document.querySelectorAll('#nav [data-view]').forEach(b=>b.classList.toggle('on',b===btn));sec.hidden=false;msg('');await draw();};
const origRole=window.applyRole;
window.applyRole=async function(){await origRole?.();btn.hidden=!window.IS_ADMIN;if(!window.IS_ADMIN)sec.hidden=true;};

// ---- Benchmark: a fixed ~30% of recordings, chosen from the test's id so it never changes ----
function isBenchmark(id){let h=2166136261;for(const ch of String(id)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}return(h>>>0)%10<3;}
window.isBenchmark=isBenchmark;

async function allTests(){const out=[];for(let from=0;;from+=1000){
  const r=await sb.from('tests').select('*').order('created_at').range(from,from+999);if(r.error)throw r.error;out.push(...r.data);if(r.data.length<1000)break;}
  return out.filter(t=>t.audio_path&&t.passage_text);}

function score(list){const by={letter:{a:0,m:0,e:0},nikud:{a:0,m:0,e:0},missing:{a:0,m:0,e:0}};
  for(const t of list){const T=listToMarks(t.teacher_marks),A=listToMarks(t.ai_marks);
    for(const k of T){const ty=k.split(':')[2];if(by[ty])A.has(k)?by[ty].a++:by[ty].m++;}
    for(const k of A){const ty=k.split(':')[2];if(by[ty]&&!T.has(k))by[ty].e++;}}
  let a=0,m=0,e=0;for(const v of Object.values(by)){a+=v.a;m+=v.m;e+=v.e;}
  const overall=a+m+e?Math.round(200*a/(2*a+m+e)):100;return{by,overall};}

// ---- Saved scores live in Supabase storage (recordings bucket, folder ai-scores) ----
const LS='kriah-ai-scores';
function localScores(){try{return JSON.parse(localStorage.getItem(LS)||'[]');}catch{return[];}}
async function loadScores(){const list=[];
  const r=await sb.storage.from('recordings').list('ai-scores',{limit:1000});
  if(!r.error)for(const f of r.data||[]){if(!f.name.endsWith('.json'))continue;
    const d=await sb.storage.from('recordings').download('ai-scores/'+f.name);if(!d.error)try{list.push(JSON.parse(await d.data.text()));}catch{}}
  for(const s of localScores())if(!list.some(x=>x.saved_at===s.saved_at))list.push(s);
  return list.sort((x,y)=>x.saved_at.localeCompare(y.saved_at));}
async function saveScore(s){const name=`ai-scores/${s.saved_at.replace(/[:.]/g,'-')}.json`;
  const r=await sb.storage.from('recordings').upload(name,new Blob([JSON.stringify(s)],{type:'application/json'}),{contentType:'application/json'});
  if(r.error){const l=localScores();l.push(s);try{localStorage.setItem(LS,JSON.stringify(l));}catch{}return false;}return true;}

const pct=(a,b)=>b?Math.round(100*a/b)+'%':'—';
async function draw(){
  let tests=[];try{tests=await allTests();}catch{msg('Could not load tests.');return;}
  const bench=tests.filter(t=>isBenchmark(t.id));
  $('pg-bench').textContent=`Benchmark: ${bench.length} of ${tests.length} recordings · AI version now: ${AI_VERSION}`;
  const scores=await loadScores();
  $('pg-table').innerHTML='<tr><th>Date</th><th>AI version</th><th>Tests</th><th>Letter mistakes caught</th><th>Nikud mistakes caught</th><th>Missing caught</th><th>False alarms</th><th>Overall score</th></tr>'+
    (scores.length?scores.slice().reverse().map(s=>{const b=s.by,fa=b.letter.e+b.nikud.e+b.missing.e;
      return `<tr><td>${new Date(s.saved_at).toLocaleDateString()}</td><td>${esc(s.ai_version)}</td><td>${s.tests}</td>
      <td>${b.letter.a}/${b.letter.a+b.letter.m} (${pct(b.letter.a,b.letter.a+b.letter.m)})</td>
      <td>${b.nikud.a}/${b.nikud.a+b.nikud.m} (${pct(b.nikud.a,b.nikud.a+b.nikud.m)})</td>
      <td>${b.missing.a}/${b.missing.a+b.missing.m}</td><td>${fa} <span class="muted">(${(fa/Math.max(1,s.tests)).toFixed(1)} per test)</span></td><td><b>${s.overall}</b></td></tr>`;}).join('')
    :'<tr><td colspan="8" class="muted">No scores saved yet. Click "Score the AI now".</td></tr>');
  drawChart(scores);}

function drawChart(scores){const el=$('pg-chart');if(scores.length<1){el.innerHTML='';return;}
  const W=640,H=220,L=36,R=14,T=14,B=34,n=scores.length;
  const x=i=>n===1?(L+W-R)/2:L+i*(W-L-R)/(n-1),y=v=>T+(100-v)*(H-T-B)/100;
  let g='';for(const v of[0,25,50,75,100])g+=`<line class="ax" x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L-6}" y="${y(v)+4}" text-anchor="end">${v}</text>`;
  const pts=scores.map((s,i)=>`${x(i)},${y(s.overall)}`).join(' ');
  const dots=scores.map((s,i)=>`<circle class="dot" cx="${x(i)}" cy="${y(s.overall)}" r="4.5"><title>${esc(s.ai_version)} · ${new Date(s.saved_at).toLocaleDateString()} · ${s.overall}</title></circle>
    <text x="${x(i)}" y="${H-12}" text-anchor="middle">${new Date(s.saved_at).toLocaleDateString(undefined,{month:'short',day:'numeric'})}</text>`).join('');
  el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Overall AI score over time">${g}<polyline class="ln" points="${pts}"/>${dots}</svg>`;}

$('pg-score').onclick=async()=>{const b=$('pg-score');b.disabled=true;
  try{const bench=(await allTests()).filter(t=>isBenchmark(t.id));
    if(!bench.length){msg('No benchmark recordings yet. Record a few more training tests first.');return;}
    const todo=bench.filter(t=>!t.ai_marks||t.ai_version!==AI_VERSION);
    if(todo.length){const session=await loadModel();let n=0;
      for(const t of todo){n++;msg(`AI checking benchmark recording ${n} of ${todo.length}…`);await aiCheckTest(session,t);}}
    const done=bench.filter(t=>t.ai_marks&&t.ai_version===AI_VERSION);
    const{by,overall}=score(done);const{data:u}=await sb.auth.getUser();
    const ok=await saveScore({saved_at:new Date().toISOString(),ai_version:AI_VERSION,tests:done.length,test_ids:done.map(t=>t.id),by,overall,saved_by:u.user?.email||''});
    await draw();msg(ok?`Score saved ✓ Overall score ${overall} on ${done.length} benchmark recordings.`:`Score ${overall} saved on this computer only (the school storage refused it).`);
  }catch(e){console.error(e);msg('Scoring stopped. Check the internet connection and try again.');}
  finally{b.disabled=false;$('r-prog').hidden=true;}};

// ---- Export ----
$('pg-export').onclick=async()=>{const b=$('pg-export');b.disabled=true;
  try{if(!window.JSZip)throw new Error('zip');
    let tests=await allTests();if(!$('pg-students').checked)tests=tests.filter(t=>!t.student_id);
    if(!tests.length){msg('No recordings to export.');return;}
    const codes={};let next=1;for(const t of tests)if(t.student_id&&!codes[t.student_id])codes[t.student_id]='S'+String(next++).padStart(3,'0');
    const cname=id=>classes.find(c=>c.id===id)?.name||'';
    const zip=new JSZip(),train=[],benchL=[];let n=0,failed=0;
    const queue=tests.slice();
    async function worker(){for(let t;(t=queue.shift());){
      const d=await sb.storage.from('recordings').download(t.audio_path);n++;msg(`Downloading recordings… ${n} of ${tests.length}`);
      if(d.error){failed++;continue;}
      const audio='audio/'+t.audio_path.split('/').pop();zip.file(audio,d.data);
      const words=splitWords(t.passage_text);
      const marks=(t.teacher_marks||[]).map(m=>({...m,word:words[m.w]||'',letter:segments(words[m.w]||'')[m.c]||''}));
      const row={id:t.id,split:isBenchmark(t.id)?'benchmark':'train',audio,audio_type:t.audio_type||'',duration_sec:t.duration,
        recorded:t.created_at,kind:t.student_id?'student':'training',student:codes[t.student_id]||'',class:cname(t.class_id),
        passage_title:t.passage_title,passage_text:t.passage_text,pronunciation:t.pronunciation||'chabad',words,teacher_marks:marks,
        ai_version:t.ai_version||'',ai_marks:t.ai_marks||null};
      (row.split==='benchmark'?benchL:train).push(row);}}
    await Promise.all([worker(),worker(),worker(),worker()]);
    const byDate=(a,b)=>a.recorded.localeCompare(b.recorded);train.sort(byDate);benchL.sort(byDate);
    const jl=a=>a.map(r=>JSON.stringify(r)).join('\n')+(a.length?'\n':'');
    zip.file('train.jsonl',jl(train));zip.file('benchmark.jsonl',jl(benchL));
    zip.file('README.txt',`Kriah training data — exported ${new Date().toLocaleString()}
Recordings: ${train.length+benchL.length} (train: ${train.length}, benchmark: ${benchL.length})${failed?`\nRecordings that could not be downloaded: ${failed}`:''}

Files
  audio/            the recordings (webm / m4a / ogg)
  train.jsonl       one line per recording, used to TRAIN the AI
  benchmark.jsonl   one line per recording, used only to TEST the AI. Never train on these.

Each line
  audio           file in audio/
  passage_text    the Hebrew text the child read (with nikud)
  words           the passage split into words (w = index in this list)
  teacher_marks   the teacher's marks = the correct answers
                    w = word number, c = letter number in that word (both start at 0)
                    type = letter | nikud | missing
                    word / letter = the actual Hebrew word and letter (with its nikud)
  pronunciation   reading tradition (chabad = Ashkenazi)
  student         anonymous code; the same child keeps the same code within this export
  ai_marks        what the current AI marked (for comparison only)
`);
    msg('Building the zip file…');
    const out=await zip.generateAsync({type:'blob',compression:'STORE'},m=>msg(`Building the zip file… ${Math.floor(m.percent)}%`));
    const a=document.createElement('a');a.href=URL.createObjectURL(out);a.download=`kriah-training-data-${new Date().toISOString().slice(0,10)}.zip`;
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
    msg(`Exported ✓ ${train.length+benchL.length} recordings (${train.length} train, ${benchL.length} benchmark)${failed?`, ${failed} could not be downloaded`:''}.`);
  }catch(e){console.error(e);msg('The export stopped. Check the internet connection and try again.');}
  finally{b.disabled=false;}};
})();
