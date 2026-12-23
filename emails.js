// ===== Parent emails (admins) =====
// Ported from the old Google Sheets "Send Marks to Parents" system:
//  • Settings: test mode, sender, subject, intro line, signature, CC the melamed
//  • Messages: per darga, a green / yellow / red / orange (not tested) message, color cut-offs, attachment links
//  • Parents: parent email(s) per boy, melamed name + email per class (paste-import from the old sheet)
//  • Send: pick a darga + classes → each boy gets the message for his color, a progress bar and the signature
// Tables: email_settings, email_templates, email_log, classes.melamed / melamed_email (sql/email-system.sql)
(function(){
// New system (v2 branch): the 13 dargas and the rules test. Messages are kept under n1 … n13 and nrules, so the old
// system's messages (l1, l2 …) stay untouched. Only APPROVED results from tests_v2 are ever sent.
let LEVELS=[],NUMBERED=[];
function mkLevels(){LEVELS=Array.from({length:13},(_,i)=>({id:'n'+(i+1),num:i+1,test:'d'+(i+1),round:1,d:KV.heName(i+1)}))
    .concat([2,3,4].map(r=>({id:'n13r'+r,num:13,test:'d13',round:r,d:KV.heName(13)+' · round '+'אבגד'[r-1]})))
    .concat([{id:'nrules',test:'rules',round:1,title:'כְּלָלִים',d:'Rules test'}]);NUMBERED=LEVELS.filter(l=>l.num&&l.round===1);}
// The message slot for a result: grand-test rounds ב–ד without their own messages use darga יג's
const levelIdOf=t=>t.test==='rules'?'nrules':t.test==='d13'&&(t.round||1)>1?'n13r'+t.round:'n'+(+t.test.slice(1));
// Dec 21: one SHARED set of messages ('nall') for every darga, with {description} from one line per darga.
// A darga can still have its own messages (its own row wins). Rounds ב–ד of the grand test fall back to יג's own, then the shared set.
const SHARED='nall';
const msgsFor=id=>T[id]||(/^n13r/.test(id)&&T.n13)||T[SHARED]||tpl(id);
const DESC_DEFAULT={n1:'אַלֶף-בֵּית (the Alef-Beis)',n2:'אוֹתִיּוֹת עם קָמַץ (Oisiyos with Komatz)',n3:'אוֹתִיּוֹת עם קָמַץ וּפַתָּח (Oisiyos with Komatz and Patach)',
  n4:'מִילִּים עם קָמַץ וּפַתָּח (Milim with Komatz and Patach)',n5:'מִילִּים עם קָמַץ – צֵירֶה, שְׁתֵּי הֲבָרוֹת (Milim with Komatz through Tzeirei, two syllables)',
  n6:'מִילִּים עם קָמַץ – צֵירֶה, שָׁלֹשׁ הֲבָרוֹת (Milim with Komatz through Tzeirei, three syllables)',n7:'מִילִּים עם קָמַץ – סֶגוֹל (Milim with Komatz through Segol)',
  n8:'מִילִּים עם שְׁבָא נָע בִּתְחִלַּת הַמִּלָּה (Milim with a Sheva Na at the beginning of the word)',n9:'מִילִּים עם קָמַץ – חוֹלָם (Milim with Komatz through Cholam)',
  n10:'מִילִּים עם שְׁבָא נָח (Milim with a silent Sheva)',n11:'מִילִּים עם קָמַץ – חִירִיק (Milim with Komatz through Chirik)',
  n12:'מִילִּים עם קָמַץ – קֻבּוּץ וְשׁוּרֻק (Milim with Komatz through Kubutz and Shuruk)',n13:'מִבְחַן סִיּוּם: מִילִּים עם כָּל הַנְּקֻדּוֹת (Grand Test: Milim with all the nekudos)',
  nrules:'מִבְחַן כְּלָלִים (Kriah Rules Test)'};
const descKey=id=>/^n13r/.test(id)?'n13':id;
const descOf=id=>{const k=descKey(id);return (S.descriptions&&S.descriptions[k])||DESC_DEFAULT[k]||'';};
// The school year starts on Aug 1: a boy's first LIVE email after that starts with the long introduction (S.first_intro)
const yearStart=()=>{const d=new Date(),y=d.getMonth()>=7?d.getFullYear():d.getFullYear()-1;return new Date(y,7,1).toISOString();};
// The school's Google OAuth Client ID (not a secret). Empty = no "Send" button; copy into Gmail instead.
const GOOGLE_CLIENT_ID=window.KRIAH_GOOGLE_CLIENT_ID||'';
// Progress rules from the old system: א and ב count as passed for everyone; ה is not tested on its own (it passes with ד).
const ASSUMED_PASSED=['l1','l2'],FOLLOWS_PREVIOUS={l5:'l4'};
const COLORS=[['green','🟢 Green message','Mastered'],['yellow','🟡 Yellow message','Approaching'],['red','🔴 Red message','Needs reinforcement'],['na','🟠 Not tested message','Not tested']];
const PLACEHOLDERS='{first} {last} {student} {hename} {class} {melamed} {darga} {description} {hdate} {score} {max} {percent} {fluency} {classfluency} {time} {classtime} {speed}';

let S=null,T={},tests=[],logRows=[],items=[],tab='send';

// ---- Helpers ----
function hebNum(n){n=+n;if(n===15)return 'טו';if(n===16)return 'טז';
  return['','י','כ','ל'][Math.floor(n/10)]+['','א','ב','ג','ד','ה','ו','ז','ח','ט'][n%10];}
const dargaName=l=>!l?'':l.num?`דרגא ${hebNum(l.num)}`+(l.round>1?` · פַּעַם ${'אבגד'[l.round-1]}`:''):/^sofi/.test(l.id)?'מבחן סופי':l.title;
// Hebrew date with Hebrew numerals, e.g. ז׳ טבת תשפ״ז
function gem(n){const L=[[400,'ת'],[300,'ש'],[200,'ר'],[100,'ק'],[90,'צ'],[80,'פ'],[70,'ע'],[60,'ס'],[50,'נ'],[40,'מ'],[30,'ל'],[20,'כ'],[10,'י'],[9,'ט'],[8,'ח'],[7,'ז'],[6,'ו'],[5,'ה'],[4,'ד'],[3,'ג'],[2,'ב'],[1,'א']];
  let o='';n%=1000;while(n>0){if(n===15||n===16){o+=n===15?'טו':'טז';break;}const[v,c]=L.find(([v])=>v<=n);o+=c;n-=v;}
  return o.length>1?o.slice(0,-1)+'״'+o.slice(-1):o+'׳';}
function hebDate(d){try{const p=Object.fromEntries(new Intl.DateTimeFormat('he-u-ca-hebrew',{day:'numeric',month:'long',year:'numeric'}).formatToParts(new Date(d)).map(x=>[x.type,x.value]));
  return `${gem(+p.day)} ${String(p.month).replace(/^ב/,'')} ${gem(+p.year)}`;}catch{return '';}}
const mmss=s=>s?`${Math.floor(s/60)}:${String(Math.round(s%60)).padStart(2,'0')}`:'';
// For dropdowns: "Darga 8 · ‹דרגא ח› · description" (the Hebrew is isolated so it doesn't flip the line)
const dargaLabel=l=>`${l.num?'Darga '+l.num+(l.round>1?' round '+l.round:''):'Rules'} · ⁨${dargaName(l)}⁩ · ${l.d}`;
const byId=id=>LEVELS.find(l=>l.id===id);
const emailsIn=v=>String(v||'').split(/[,;\s]+/).filter(e=>/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e));
const realEmails=v=>emailsIn(v).filter(e=>!/@example\.com$/i.test(e));
const fmtWhen=d=>new Date(d).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
const nl2br=s=>esc(s).replace(/\r?\n/g,'<br>');
const tpl=id=>T[id]||{level_id:id,green:'',yellow:'',red:'',na:'',green_min:95,yellow_min:85,attachments:''};

// Words read correctly on a darga test: words with no mistake marked, out of all the words
// (stored score on darga tests; NA = not tested)
function wordScore(t){const r=window.KB.result(t);return r&&!r.na?r:null;}
// The app's usual score: % of letters read correctly (same as the Reports tab)
function letterPct(t){if(t.score!=null&&t.max_score)return Math.round(100*t.score/t.max_score);if(t.na)return '';const total=splitWords(t.passage_text||'').reduce((n,w)=>n+segments(w).length,0);if(!total)return '';
  return Math.max(0,Math.round(100*(1-new Set((t.teacher_marks||[]).map(m=>m.w+':'+m.c)).size/total)));}
function colorOf(sc,t){if(!sc)return 'na';return sc.pct>=t.green_min?'green':sc.pct>=t.yellow_min?'yellow':'red';}
function latestOn(sid,lid){let x=null;for(const t of tests)if(t.student_id===sid&&t.level?.id===lid)x=t;return x;}
// The first darga he hasn't passed (green or yellow = passed)
function progressFor(sid){
  const passed=id=>{if(ASSUMED_PASSED.includes(id))return true;if(FOLLOWS_PREVIOUS[id])return passed(FOLLOWS_PREVIOUS[id]);
    const t=latestOn(sid,id);if(!t)return false;const c=colorOf(wordScore(t),tpl(id));return c==='green'||c==='yellow';};
  let cur=NUMBERED.length;for(let i=0;i<NUMBERED.length;i++)if(!passed(NUMBERED[i].id)){cur=i;break;}
  return{current:cur,done:cur,total:NUMBERED.length};}

// Placeholders: {first} {student} … (any case). Values are escaped; the template itself is trusted HTML.
function fill(html,v){return String(html||'').replace(/\{(\w+)\}/g,(m,k)=>{k=k.toLowerCase();return k in v?esc(v[k]):m;});}
// Keep only bold / italic / underline / links / line breaks from the editors
function cleanHtml(root){
  const out=[];
  const walk=(n,inBlock)=>{for(const c of n.childNodes){
    if(c.nodeType===3){out.push(esc(c.nodeValue).replace(/\r?\n/g,'<br>'));continue;}if(c.nodeType!==1)continue;
    const tag=c.tagName.toLowerCase();
    if(tag==='br'){out.push('<br>');continue;}
    const block=tag==='div'||tag==='p';
    if(block&&out.length&&!/<br>$/.test(out[out.length-1]))out.push('<br>');
    const fw=c.style?.fontWeight,bold=tag==='b'||tag==='strong'||fw==='bold'||+fw>=600,ital=tag==='i'||tag==='em',und=tag==='u';
    const href=tag==='a'&&/^(https?:|mailto:)/i.test(c.getAttribute('href')||'')?c.getAttribute('href'):null;
    const open=[],close=[];
    if(href){open.push(`<a href="${esc(href)}">`);close.unshift('</a>');}
    if(bold){open.push('<b>');close.unshift('</b>');}if(ital){open.push('<i>');close.unshift('</i>');}if(und){open.push('<u>');close.unshift('</u>');}
    out.push(...open);walk(c);out.push(...close);}};
  walk(root);return out.join('').replace(/(<br>)+$/,'');}

// ---- The email ----
function progressHtml(p){
  let cells='',labels='';
  NUMBERED.forEach((l,i)=>{const isCur=i===p.current,bg=i<p.current?'#34a853':isCur?'#fbbc04':'#e3e3e3';
    cells+=`<td style="height:22px;background:${bg};border-radius:3px;${isCur?'border:2px solid #1f3864;':''}">&nbsp;</td>`;
    labels+=`<td style="font-size:11px;line-height:1.2;text-align:center;padding-top:2px;${isCur?'color:#1f3864;font-weight:bold':'color:#777'}">${hebNum(i+1)}</td>`;});
  const line=p.current>=p.total?`Completed all ${p.total} dargas!`:`${p.done} of ${p.total} dargas completed &nbsp;·&nbsp; Now working on: <b><span dir="rtl">${dargaName(NUMBERED[p.current])}</span></b>`;
  const key=c=>`<span style="display:inline-block;width:10px;height:10px;background:${c};border-radius:2px;vertical-align:middle"></span> `;
  return `<div style="margin:20px 0 8px"><div style="font-size:16px;font-weight:bold;color:#1f3864;margin-bottom:8px">Kriah Progress</div>
<table dir="rtl" cellpadding="0" cellspacing="2" style="width:100%;border-collapse:separate;table-layout:fixed"><tr>${cells}</tr><tr>${labels}</tr></table>
<div style="font-size:14px;margin-top:8px">${line}</div>
<div style="font-size:11px;color:#888;margin-top:4px">${key('#34a853')}Completed &nbsp; ${key('#fbbc04')}Working on now</div></div>`;}
function attachHtml(text){const links=String(text||'').split(/\s+/).filter(x=>/^https?:\/\//.test(x));if(!links.length)return '';
  return `<div style="margin:18px 0 6px">${links.map((u,i)=>`<a href="${esc(u)}" style="display:inline-block;margin:0 8px 8px 0;padding:8px 14px;border:1px solid #1f3864;border-radius:6px;color:#1f3864;text-decoration:none;font-size:14px">📎 ${links.length>1?`Attachment ${i+1}`:'Assessment sheet'}</a>`).join('')}</div>`;}
// The result in a box: score and color, sounds read, speed and time next to the class, steps to practice
const MEAN={green:['#1a7f37','Green','mastered'],yellow:['#9a6700','Yellow','passed, please practice'],red:['#b42318','Red','he will practice and read it again']};
function resultHtml(it){const t=it.test,v=it.vars,k=it.klass;if(!t)return '';const rules=t.test==='rules',later=(t.round||1)>1;let h='';
  if(rules)h+=`<div style="font-size:17px"><b>He knew ${t.rules_known} of the 13 rules.</b></div>`;
  else{if(!later){const m=MEAN[t.color]||MEAN.red;h+=`<div style="font-size:17px"><b style="color:${m[0]};font-size:22px">${t.pct}%</b> &nbsp;<b style="color:${m[0]}">${m[1]}</b> · ${m[2]}</div>`;}
    h+=`<div>He read <b>${t.correct} of ${t.total}</b> sounds correctly.</div>`;
    if(later){const prev=it.prevRound;h+=`<div>Reading speed this round (פַּעַם ${'אבגד'[t.round-1]}): <b>${t.fluency||'–'}</b> correct sounds a minute${prev?.fluency?` · last round ${prev.fluency}${t.fluency?` (${t.fluency-prev.fluency>=0?'+':''}${t.fluency-prev.fluency})`:''}`:''}${k.fl?` · class average ${k.fl}`:''}</div>`;}
    else if(t.fluency)h+=`<div>Reading speed: <b>${t.fluency}</b> correct sounds a minute${k.fl?` · class average ${k.fl}`:''}${k.fl&&k.of?` · ${k.faster} of ${k.of} boys in his class read this darga more fluently`:''}</div>`;
    if(t.secs)h+=`<div>Reading time: <b>${mmss(t.secs)}</b>${k.secs?` · class average ${mmss(k.secs)}`:''}</div>`;}
  if(!rules&&window.KS){const c=KS.chips(t);if(c)h+=`<div style="margin-top:4px">${c}</div>`;}
  const steps=[...new Set((t.practice||[]).filter(p=>p&&p.step).map(p=>p.step))];
  if(!rules&&!later&&it.color!=='green'&&steps.length)h+=`<div>To practice: booklet step${steps.length>1?'s':''} ${steps.map(s=>{const l=KV.stepLink({...t,color:it.color},s);return l?`<a href="${esc(new URL(l,location.href).href)}">${esc(s)}</a>`:esc(s);}).join(', ')}</div>`;
  if(rules){const miss=KV.rulesOf(t.marks,t.edits).filter(x=>x.n<3);if(miss.length)h+=`<div>Rules to practice: <span dir="rtl">${miss.map(x=>esc(x.r.heb)).join(' · ')}</span></div>`;}
  return `<div style="border:1px solid #d0d7de;border-radius:8px;padding:10px 14px;margin:14px 0;font-size:15px;line-height:1.7">${h}</div>`;}
function emailHtml(it,note){
  const v=it.vars,t=msgsFor(it.level.id),msgHtml=t[it.color]||'';
  let h='<div style="font-family:Georgia,\'Times New Roman\',Times,serif;font-size:15px;color:#222;max-width:640px;line-height:1.6">';
  if(S.test_mode)h+=`<div style="background:#fff4ce;border:1px solid #e0b600;padding:8px 10px;margin-bottom:14px;font-size:13px"><b>TEST EMAIL.</b> In live mode this would go to: ${esc(it.liveTo||'(no parent email yet)')}${S.cc_melamed?` &nbsp;·&nbsp; CC: ${esc(it.liveCc||'(no melamed email yet)')}`:''}</div>`;
  h+=`<div style="border-bottom:3px solid #1f3864;padding-bottom:8px;margin-bottom:16px"><div style="font-size:20px;font-weight:bold;color:#1f3864">Kriah Report – <span dir="rtl">${esc(v.hename||v.student)}</span></div>
<div style="font-size:13px;color:#555;margin-top:4px">${[v.class,v.melamed?'כיתת '+v.melamed:'',it.test?KV.title(it.test.test,it.test.round):v.darga,v.hdate].filter(x=>String(x||'').trim()).map(x=>`<span dir="rtl">${esc(x)}</span>`).join(' &nbsp;·&nbsp; ')}</div></div>`;
  if(S.intro)h+=`<p>${fill(S.intro,v)}</p>`;                       // "ב"ה / To the parents of …"
  if(it.firstOfYear&&S.first_intro)h+=`<p>${fill(S.first_intro,v)}</p>`;
  // Speed message (Dec 21): goes where the message has {speed} (under the score line), only when accuracy is green or yellow.
  // A message without {speed} gets it right after the message.
  const sp=speedHtml(it);
  if(msgHtml){const parts=String(msgHtml).split(/\{speed\}/i);h+=`<p>${parts.map(x=>fill(x,v)).join(sp?`</p><p>${sp}</p><p>`:'')}</p>`.replace(/<p>(\s|<br>)*<\/p>/g,'');if(parts.length<2&&sp)h+=`<p>${sp}</p>`;}
  else if(sp)h+=`<p>${sp}</p>`;
  if(note)h+=`<p>${nl2br(note)}</p>`;
  h+=resultHtml(it);
  h+=`<div style="margin:16px 0">${it.url?`<a href="${esc(it.url)}" style="display:inline-block;padding:10px 16px;background:#1f3864;color:#fff;border-radius:6px;text-decoration:none;font-size:15px">See his test and how he is doing</a>`:'<span style="color:#888;font-size:13px">[A button to his results page is added when the email is sent]</span>'}</div>`;
  const prac=[...practiceFiles(it),...fluencyFiles(it)];
  if(prac.length)h+=`<div style="margin:6px 0 12px">${prac.map(([u,l])=>`<a href="${esc(new URL(u,location.href).href)}" style="display:inline-block;margin:0 8px 8px 0;padding:8px 14px;border:1px solid #1f3864;border-radius:6px;color:#1f3864;text-decoration:none;font-size:14px">📎 ${esc(l)}</a>`).join('')}</div>`;
  h+=progressHtml(it.progress);
  h+=attachHtml(t.attachments);
  if(S.signature)h+=`<p style="margin-top:18px">${fill(S.signature,{})}</p>`;
  return h+'</div>';}
// The speed message: KS.SET.noteGreen / noteYellow / noteRed (Boys to watch → Speed settings). First line is the bold "Fluency: …" line.
function speedHtml(it){const t0=it.test;if(!window.KS||!t0||t0.na||t0.test==='rules'||(t0.round||1)>1||!(it.color==='green'||it.color==='yellow'))return '';
  const sp=KS.color(t0);if(!sp||sp==='none')return '';
  const bm={green:'Benchmark: Fluent',yellow:'Approaching Benchmark',red:'Needs Support'}[sp];
  const note=String(KS.SET[{green:'noteGreen',yellow:'noteYellow',red:'noteRed'}[sp]]||'').trim()||`Fluency: {fluency} sounds per minute — ${bm}`;
  const[head,...rest]=note.split(/\r?\n/);return `<b>${fill(esc(head),it.vars)}</b>${rest.length?'<br>'+fill(nl2br(rest.join('\n')),it.vars):''}`;}
// The practice PDFs for a yellow or red result: that darga's pages, or the pages of the rules he missed
function practiceFiles(it){const t=it.test;if(!t||it.color==='green'||(t.round||1)>1)return [];
  if(t.test==='rules')return KV.rulesOf(t.marks,t.edits).map((x,i)=>({...x,i})).filter(x=>x.n<3).map(x=>[`practice/r${String(x.i+1).padStart(2,'0')}.pdf`,`Rule ${x.r.heb}`]);
  const b=KV.booklet({...t,color:it.color});return b?[[b.file,b.grand?`Practice ${b.name}`:'Practice pages']]:[];}
// Red speed (Dec 20 spec): that darga's fluency sheets for home, fluency/home/dNN.pdf (dargas 2–13), when the package has them
function fluencyFiles(it){const t=it.test;if(!t||!window.KS||it.color==='red'||KS.color(t)!=='red')return [];const n=+String(t.test).slice(1);
  return n>=2&&KS.hasFluency(n)?[[`fluency/home/d${String(n).padStart(2,'0')}.pdf`,'Fluency practice']]:[];}
const subjectFor=it=>(S.test_mode?'[TEST] ':'')+String(S.subject||'{darga} Results – {student}').replace(/\{(\w+)\}/g,(m,k)=>it.vars[k.toLowerCase()]??m);

// ---- UI ----
const css=document.createElement('style');css.textContent=`
#v-emails .em-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}
#v-emails .em-tabs .btn.on{background:var(--accent);color:var(--accent-ink);border-color:var(--accent)}
#v-emails .em-ed{border:1px solid var(--line);border-radius:10px;padding:10px 12px;min-height:90px;background:var(--card);line-height:1.6;white-space:pre-wrap;overflow-wrap:anywhere}
#v-emails .em-ed:focus{outline:2px solid var(--accent);outline-offset:1px}
#v-emails .em-tool{display:flex;gap:4px;margin:4px 0}#v-emails .em-tool button{padding:2px 10px;font-size:.85rem;min-height:0}
#v-emails .em-lab{display:block;font-weight:600;margin:16px 0 2px;padding:4px 10px;border-radius:8px;width:fit-content}
#v-emails .em-green{background:#d9ead3;color:#1f3a1a}#v-emails .em-yellow{background:#fff2cc;color:#4d3b00}#v-emails .em-red{background:#f4cccc;color:#5a1414}#v-emails .em-na{background:#fce5cd;color:#5a3000}
#v-emails .em-grid{display:grid;grid-template-columns:max-content 1fr;gap:10px 14px;align-items:start}
#v-emails .em-grid>label{font-weight:600;padding-top:8px}
@media (max-width:640px){#v-emails .em-grid{grid-template-columns:1fr}#v-emails .em-grid>label{padding-top:0}}
#v-emails table.em-list th{text-align:start}#v-emails table.em-list td,#v-emails table.em-list th{padding:6px 8px;border-bottom:1px solid var(--line);vertical-align:middle}
#v-emails .em-dot{display:inline-block;padding:2px 10px;border-radius:999px;font-size:.8rem;font-weight:600;white-space:nowrap}
#v-emails .em-he{direction:rtl;unicode-bidi:isolate}
#v-emails .em-classes{display:flex;flex-wrap:wrap;gap:6px 18px;margin:8px 0}#v-emails .em-classes label{display:flex;gap:6px;align-items:center}
#v-emails input[type=checkbox]{width:20px;height:20px;min-height:0}
#v-emails iframe.em-prev{width:100%;height:70vh;border:1px solid var(--line);border-radius:10px;background:#fff}
#v-emails .em-parents input{width:100%;min-width:180px}`;
document.head.append(css);

const btn=document.createElement('button');btn.className='btn';btn.type='button';btn.dataset.view='emails';btn.textContent='Emails';btn.hidden=true;
$('signout').before(btn);
const sec=document.createElement('section');sec.id='v-emails';sec.hidden=true;
sec.innerHTML=`<div class="card"><div class="em-tabs">
    <button class="btn" type="button" data-tab="send">Send</button><button class="btn" type="button" data-tab="messages">Messages per darga</button>
    <button class="btn" type="button" data-tab="settings">Settings</button><button class="btn" type="button" data-tab="parents">Parents &amp; melamdim</button></div>
  <div id="em-body"></div></div>`;
$('v-classes').after(sec);
const OTHER=['setup','login','test','review','classes','reports','teachers','progress'];
document.querySelectorAll('#nav [data-view]').forEach(b=>{if(b!==btn)b.addEventListener('click',()=>{sec.hidden=true;btn.classList.remove('on');});});
btn.onclick=async()=>{for(const v of OTHER){const el=$('v-'+v);if(el)el.hidden=true;}document.querySelectorAll('section[id^="v-"]').forEach(x=>{if(x!==sec)x.hidden=true;});
  document.querySelectorAll('#nav [data-view]').forEach(b=>b.classList.toggle('on',b===btn));sec.hidden=false;msg('');await open(tab);};
// Admins only (the database also enforces it)
const origRole=window.applyRole;window.applyRole=async function(){if(origRole)await origRole();btn.hidden=!window.IS_ADMIN;};
sec.querySelector('.em-tabs').onclick=e=>{const b=e.target.closest('[data-tab]');if(b)open(b.dataset.tab);};

async function loadSettings(){
  const a=await sb.from('email_settings').select('*').eq('id',1).maybeSingle(),b=await sb.from('email_templates').select('*');
  if(a.error||b.error){$('em-body').innerHTML=`<p><b>The email tables are not set up yet.</b> Run <code>sql/email-system.sql</code> once in Supabase (SQL Editor → New query → paste → Run), then click Emails again.</p>`;return false;}
  S=a.data||{id:1,test_mode:true,cc_melamed:true,subject:'{darga} Results – {student}'};T={};for(const t of b.data)T[t.level_id]=t;return true;}
async function open(which){tab=which;sec.querySelectorAll('.em-tabs [data-tab]').forEach(b=>b.classList.toggle('on',b.dataset.tab===which));
  $('em-body').onchange=null;$('em-body').innerHTML='<p class="muted">Loading…</p>';await loadRoster();await KV.load();if(!LEVELS.length)mkLevels();if(!await loadSettings())return;
  ({send:drawSend,messages:drawMessages,settings:drawSettings,parents:drawParents})[which]();}

const editor=(id,html)=>`<div class="em-tool"><button class="btn" type="button" data-cmd="bold" data-for="${id}"><b>B</b></button><button class="btn" type="button" data-cmd="italic" data-for="${id}"><i>I</i></button><button class="btn" type="button" data-cmd="underline" data-for="${id}"><u>U</u></button><button class="btn" type="button" data-cmd="link" data-for="${id}">Link</button><button class="btn" type="button" data-cmd="removeFormat" data-for="${id}">Plain</button></div><div class="em-ed" id="${id}" contenteditable="true" dir="auto">${html||''}</div>`;
sec.addEventListener('mousedown',e=>{if(e.target.closest('[data-cmd]'))e.preventDefault();});   // keep the text selection
sec.addEventListener('click',e=>{const b=e.target.closest('[data-cmd]');if(!b)return;const ed=$(b.dataset.for);ed.focus();
  if(b.dataset.cmd==='link'){const u=prompt('Link address (https://…):');if(u&&/^(https?:|mailto:)/i.test(u.trim()))document.execCommand('createLink',false,u.trim());return;}
  document.execCommand(b.dataset.cmd);if(b.dataset.cmd==='removeFormat')document.execCommand('unlink');});
// Pasting: keep it plain text so formatting from Word / Sheets doesn't come along
sec.addEventListener('paste',e=>{if(!e.target.closest('.em-ed'))return;e.preventDefault();document.execCommand('insertText',false,e.clipboardData.getData('text/plain'));});
const edVal=id=>cleanHtml($(id));
async function whoAmI(){const{data}=await sb.auth.getUser();return data.user?.email||'';}

// ---- Settings tab ----
function drawSettings(){
  $('em-body').innerHTML=`<div class="em-grid">
    <label for="es-test">Test mode</label><div><label style="display:flex;gap:8px;align-items:center;font-weight:600"><input type="checkbox" id="es-test" ${S.test_mode?'checked':''}> ON: every email goes to the test recipient, not to parents</label>
      <p class="muted" style="margin:4px 0 0">Turn OFF only when you are ready to email real parents.</p></div>
    <label for="es-rcpt">Test recipient</label><input id="es-rcpt" type="email" value="${esc(S.test_recipient||'')}" placeholder="kria@oholeitorah.com">
    <label for="es-name">Sender name</label><input id="es-name" value="${esc(S.sender_name||'')}" placeholder="Pre1א Kriah Team - Oholei Torah">
    <label for="es-reply">Reply-to email</label><input id="es-reply" type="email" value="${esc(S.reply_to||'')}" placeholder="Optional">
    <label for="es-subj">Subject</label><div><input id="es-subj" value="${esc(S.subject||'')}" style="width:100%"><p class="muted" style="margin:4px 0 0">Placeholders: ${PLACEHOLDERS}</p></div>
    <label>Intro line</label><div>${editor('es-intro',S.intro)}</div>
    <label>Signature</label><div>${editor('es-sig',S.signature)}</div>
    <label for="es-cc">CC the melamed</label><label style="display:flex;gap:8px;align-items:center;font-weight:400"><input type="checkbox" id="es-cc" ${S.cc_melamed?'checked':''}> Each email is CCed to that boy's melamed (never in test mode)</label>
  </div><p style="margin-top:16px"><button class="btn primary" id="es-save" type="button">Save settings</button></p>`;
  $('es-save').onclick=async()=>{
    const row={id:1,test_mode:$('es-test').checked,test_recipient:$('es-rcpt').value.trim()||null,sender_name:$('es-name').value.trim()||null,reply_to:$('es-reply').value.trim()||null,
      subject:$('es-subj').value.trim()||'{darga} Results – {student}',intro:edVal('es-intro'),signature:edVal('es-sig'),cc_melamed:$('es-cc').checked,updated_at:new Date().toISOString(),updated_by:await whoAmI()};
    if(row.test_mode&&!emailsIn(row.test_recipient).length){msg('Test mode is on: type a test recipient first.');return;}
    if(!row.test_mode&&S.test_mode&&!confirm('Turn OFF test mode?\n\nFrom now on, clicking Send will email REAL parents.'))return;
    const r=await sb.from('email_settings').upsert(row);msg(r.error?'Could not save the settings.':'Settings saved ✓');if(!r.error)S=row;};}

// ---- Messages tab ----
let msgLevel=null;
function drawMessages(){
  msgLevel=msgLevel||SHARED;const shared=msgLevel===SHARED;
  const t=T[msgLevel]||tpl(msgLevel);
  const opts=`<option value="${SHARED}" ${shared?'selected':''}>★ Shared messages (every darga without its own)${T[SHARED]?' ✓':''}</option>`+LEVELS.map(l=>`<option value="${l.id}" ${l.id===msgLevel?'selected':''}>${esc(dargaLabel(l))}${T[l.id]?' ✓':''}</option>`).join('');
  $('em-body').innerHTML=`<div class="row"><div><label class="f" for="em-lvl">Darga</label><select id="em-lvl">${opts}</select></div>
      <div><label class="f" for="em-copy">Start from another darga's messages</label><select id="em-copy"><option value="">—</option>${LEVELS.filter(l=>T[l.id]&&l.id!==msgLevel).map(l=>`<option value="${l.id}">${esc(dargaName(l))}</option>`).join('')}</select></div></div>
    ${shared?`<p style="background:#eef6ff;padding:6px 10px;border-radius:8px">These messages go to every darga that has no messages of its own. <b>{description}</b> is filled from the line for that darga below. Put <b>{speed}</b> where the speed message goes (it is left out when accuracy is red).</p>`:
      T[msgLevel]?`<p style="background:var(--yel-bg);color:var(--yel);padding:6px 10px;border-radius:8px">This darga has its own messages, so the shared messages are not used for it. <button class="btn" id="em-unown" type="button">Use the shared messages instead</button></p>`:
      `<p class="muted">This darga uses the shared messages. Write here only to give it its own.</p>`}
    ${/^n13r/.test(msgLevel)&&!T[msgLevel]?'<p style="background:var(--yel-bg);color:var(--yel);padding:6px 10px;border-radius:8px">No messages of its own yet: this round uses darga יג\'s messages. Write here to give it its own.</p>':''}
    <p class="muted">Each boy gets the message for the color of his latest <b>approved</b> test on this darga (the color comes from the test itself). Placeholders: ${PLACEHOLDERS}. <b>{score}</b> = sounds read correctly, <b>{max}</b> = sounds on the test, <b>{fluency}</b> = his correct sounds a minute, <b>{classfluency}</b> = his class's average.</p>
    <div class="row" hidden><div><label class="f" for="em-gmin">Green from (% correct)</label><input id="em-gmin" type="number" min="0" max="100" value="${t.green_min}" style="width:7em"></div>
      <div><label class="f" for="em-ymin">Yellow from (% correct)</label><input id="em-ymin" type="number" min="0" max="100" value="${t.yellow_min}" style="width:7em"></div>
      <p class="muted" id="em-cut" style="margin:0;align-self:end"></p></div>
    ${COLORS.map(([k,label])=>`<span class="em-lab em-${k}">${label}</span>${k==='na'?'<p class="muted" style="margin:2px 0">For boys with no test on this darga. They are not ticked by default in the Send list.</p>':''}${editor('em-'+k,t[k])}`).join('')}
    <label class="f" for="em-att" style="margin-top:16px">📎 Attachment links (one per line, e.g. a Google Drive link to the assessment sheet)</label>
    <textarea id="em-att" rows="3" style="width:100%">${esc(t.attachments||'')}</textarea>
    <p class="muted" style="margin:2px 0 0">They appear as buttons in the email. Make sure each file is shared as "Anyone with the link can view".</p>
    <p style="margin-top:16px"><button class="btn primary" id="em-save" type="button">Save messages</button></p>
    ${shared?`<div class="card" style="margin-top:18px"><h3 style="margin-top:0">Descriptions ({description})</h3>
      <div style="display:grid;grid-template-columns:auto 1fr;gap:6px 10px;align-items:center">${[...NUMBERED,byId('nrules')].map(l=>`<label for="ds-${l.id}">${esc(l.num?'Darga '+l.num:'Rules')}</label><input id="ds-${l.id}" data-desc="${l.id}" dir="auto" value="${esc(descOf(l.id))}" style="width:100%">`).join('')}</div>
      <p class="muted" style="margin:4px 0 0">The grand-test rounds use darga 13's line.</p>
      <h3>First email of the school year</h3><p class="muted" style="margin:0 0 4px">A boy's first email after Aug 1 starts with this introduction.</p>${editor('em-first',S.first_intro||'')}
      <p><button class="btn primary" id="em-dsave" type="button">Save descriptions and introduction</button></p></div>`:''}`;
  if($('em-unown'))$('em-unown').onclick=async()=>{if(!confirm('Delete this darga\'s own messages? It will use the shared messages.'))return;
    const r=await sb.from('email_templates').delete().eq('level_id',msgLevel);if(r.error){msg('Could not remove them.');return;}delete T[msgLevel];msg('This darga now uses the shared messages ✓');drawMessages();};
  if($('em-dsave'))$('em-dsave').onclick=async()=>{const d={};document.querySelectorAll('[data-desc]').forEach(i=>{if(i.value.trim())d[i.dataset.desc]=i.value.trim();});
    const r=await sb.from('email_settings').update({descriptions:d,first_intro:edVal('em-first')||null}).eq('id',1);
    if(r.error){msg(/descriptions|first_intro/.test(r.error.message||'')?'Run sql/email-system.sql (Dec 21 part) in Supabase first.':'Could not save.');return;}S.descriptions=d;S.first_intro=edVal('em-first')||null;msg('Saved ✓');};
  const cut=()=>{const g=+$('em-gmin').value,y=+$('em-ymin').value;$('em-cut').textContent=`On a 20-word test: green ${Math.ceil(g/5)}+, yellow ${Math.ceil(y/5)}–${Math.ceil(g/5)-1}, red ${Math.ceil(y/5)-1} or less`;};
  $('em-gmin').oninput=$('em-ymin').oninput=cut;cut();
  $('em-lvl').onchange=()=>{msgLevel=$('em-lvl').value;drawMessages();};
  $('em-copy').onchange=()=>{const src=T[$('em-copy').value];if(!src)return;
    for(const[k]of COLORS)$('em-'+k).innerHTML=src[k]||'';$('em-gmin').value=src.green_min;$('em-ymin').value=src.yellow_min;$('em-att').value=src.attachments||'';cut();
    msg(`Copied from ${dargaName(byId(src.level_id))}. Change what you need, then Save.`);};
  $('em-save').onclick=async()=>{const g=+$('em-gmin').value,y=+$('em-ymin').value;
    if(!(g>y&&y>0&&g<=100)){msg('Green must be higher than yellow, and both between 1 and 100.');return;}
    const row={level_id:msgLevel,green_min:g,yellow_min:y,attachments:$('em-att').value.trim()||null,updated_at:new Date().toISOString(),updated_by:await whoAmI()};
    for(const[k]of COLORS)row[k]=edVal('em-'+k)||null;
    const r=await sb.from('email_templates').upsert(row);msg(r.error?'Could not save the messages.':`Messages for ${msgLevel===SHARED?'every darga (shared)':dargaName(byId(msgLevel))} saved ✓`);if(!r.error){T[msgLevel]=row;}};}

// ---- Parents tab ----
const norm=s=>String(s||'').replace(/[‎‏‪-‮]/g,'').replace(/[֑-ׇ]/g,'').replace(/[׳'"`]/g,'').replace(/[\s\-–־]+/g,' ').trim().toLowerCase();
function drawParents(){
  const missing=students.filter(s=>!realEmails(s.parent_email).length).length;
  $('em-body').innerHTML=`<p class="muted">Several parent emails can go in one box, separated by commas. Changes save when you leave a box. ${missing?`<b>${missing}</b> boy${missing===1?' has':'s have'} no parent email yet.`:'Every boy has a parent email ✓'}</p>
    ${classes.map(c=>{const kids=students.filter(s=>s.class_id===c.id);return `<h3 style="margin:22px 0 6px">${esc(c.name)}</h3>
      <div class="row"><div><label class="f">Melamed (as it should appear in emails)</label><input data-cls="${c.id}" data-field="melamed" dir="auto" value="${esc(c.melamed||'')}" placeholder="ר' גולדשטיין"></div>
        <div style="flex:1"><label class="f">Melamed email (for CC)</label><input data-cls="${c.id}" data-field="melamed_email" type="email" value="${esc(c.melamed_email||'')}" style="width:100%"></div></div>
      <div class="scroll"><table class="em-list em-parents" dir="rtl"><tr><th>Boy</th><th>Parent email(s)</th></tr>${kids.map(s=>`<tr><td class="em-he" style="white-space:nowrap"><b>${esc(studentLabel(s))}</b></td><td><input data-sid="${s.id}" value="${esc(s.parent_email||'')}" dir="ltr"></td></tr>`).join('')||'<tr><td colspan="2">No boys in this class.</td></tr>'}</table></div>`;}).join('')}
    <details style="margin-top:24px"><summary><b>Paste from the old system</b></summary>
      <p class="muted">In the old spreadsheet, open the hidden <b>Parent Emails</b> tab, select the rows (Class, Melamed, First Name, Last Name, Parent Email(s)), copy, and paste them here. Boys are matched by class and name. Existing emails are replaced; melamed names fill in only where empty.</p>
      <textarea id="ep-paste" rows="6" style="width:100%" dir="auto"></textarea><p><button class="btn primary" id="ep-import" type="button">Import</button></p><div id="ep-result"></div></details>`;
  $('em-body').onchange=async e=>{const el=e.target;
    if(el.dataset.sid){const v=el.value.trim(),bad=v&&!emailsIn(v).length;if(bad){msg('That does not look like an email address.');return;}
      const r=await sb.from('students').update({parent_email:v||null}).eq('id',el.dataset.sid);msg(r.error?'Could not save the email.':'Saved ✓');
      if(!r.error){const s=students.find(x=>x.id===el.dataset.sid);if(s)s.parent_email=v||null;}return;}
    if(el.dataset.cls){const r=await sb.from('classes').update({[el.dataset.field]:el.value.trim()||null}).eq('id',el.dataset.cls).select();
      msg(r.error||!r.data?.length?'Could not save. Run sql/email-system.sql in Supabase first.':'Saved ✓');
      if(!r.error){const c=classes.find(x=>x.id===el.dataset.cls);if(c)c[el.dataset.field]=el.value.trim()||null;}}};
  $('ep-import').onclick=importPaste;}
async function importPaste(){
  const rows=$('ep-paste').value.split(/\r?\n/).map(l=>l.split('\t').map(x=>x.trim())).filter(r=>r.length>=5&&r[0]&&r[2]&&!/^class$/i.test(r[0]));
  if(!rows.length){msg('Paste the rows copied from the sheet (they are separated by tabs).');return;}
  const clsBy=new Map(classes.map(c=>[norm(c.name),c])),done=[],nomatch=[];let melamdim=0;
  for(const[cn,mel,first,last,em]of rows){const c=clsBy.get(norm(cn));
    const s=c&&students.find(x=>x.class_id===c.id&&norm(x.name)===norm(first+' '+last));
    if(!s){nomatch.push(`${cn} · ${first} ${last}`);continue;}
    const list=emailsIn(em);if(list.length&&list.join(', ')!==s.parent_email){const r=await sb.from('students').update({parent_email:list.join(', ')}).eq('id',s.id);if(!r.error){s.parent_email=list.join(', ');done.push(s.name);}}
    if(mel&&!c.melamed){const r=await sb.from('classes').update({melamed:mel}).eq('id',c.id).select();if(!r.error&&r.data?.length){c.melamed=mel;melamdim++;}}}
  drawParents();$('em-body').querySelector('details').open=true;
  $('ep-result').innerHTML=`<p><b>${done.length}</b> parent email${done.length===1?'':'s'} saved${melamdim?`, ${melamdim} melamed name${melamdim===1?'':'s'} filled in`:''}.</p>`+
    (nomatch.length?`<p><b>${nomatch.length} not matched</b> (the class or name is spelled differently here; fix them in the boxes above):</p><ul class="em-he">${nomatch.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:'');
  msg('Import finished ✓');}

// ---- Send tab ----
let sendLevel=null,sendClasses=null,previewIdx=0;
function drawSend(){
  sendLevel=sendLevel||NUMBERED.filter(l=>T[l.id]).pop()?.id||'n1';sendClasses=sendClasses||classes.map(c=>c.id);
  $('em-body').innerHTML=`${S.test_mode?`<p style="background:var(--yel-bg);color:var(--yel);padding:8px 12px;border-radius:10px"><b>Test mode is ON.</b> Every email goes to ${esc(S.test_recipient||'(no test recipient set)')}, not to parents.</p>`:
      `<p style="background:var(--miss-bg);color:var(--miss);padding:8px 12px;border-radius:10px"><b>LIVE.</b> Send emails real parents.</p>`}
    <div class="row"><div><label class="f" for="sd-lvl">Darga</label><select id="sd-lvl">${LEVELS.map(l=>`<option value="${l.id}" ${l.id===sendLevel?'selected':''}>${esc(dargaLabel(l))}${T[l.id]?'':' (no messages yet)'}</option>`).join('')}</select></div></div>
    <div class="em-classes">${classes.map(c=>`<label><input type="checkbox" data-sc="${c.id}" ${sendClasses.includes(c.id)?'checked':''}> ${esc(c.name)}</label>`).join('')}</div>
    <label class="f" for="sd-note">Extra note for this batch (optional, plain text)</label><textarea id="sd-note" rows="2" style="width:100%" dir="auto"></textarea>
    <p><button class="btn primary" id="sd-load" type="button">Show the list</button></p><div id="sd-list"></div>`;
  $('sd-lvl').onchange=()=>{sendLevel=$('sd-lvl').value;$('sd-list').innerHTML='';};
  $('em-body').querySelectorAll('[data-sc]').forEach(i=>i.onchange=()=>{sendClasses=[...$('em-body').querySelectorAll('[data-sc]:checked')].map(x=>x.dataset.sc);$('sd-list').innerHTML='';});
  $('sd-load').onclick=buildList;}
async function buildList(){
  if(!sendClasses.length){msg('Choose at least one class.');return;}
  msg('Loading results…');const r=await buildItems(sendLevel,sendClasses);if(!r)return;items=r;msg('');drawList();}
async function buildItems(levelId,classIds){if(window.KS)await KS.load();
  const level=byId(levelId),t=msgsFor(levelId),sendLevel=levelId,sendClasses=classIds;
  const kids=students.filter(s=>sendClasses.includes(s.class_id)),ids=kids.map(s=>s.id);
  let news,olds;try{[news,olds]=await Promise.all([KO.rows('tests_v2','*',ids),KO.rows('tests',KO.COLS||'*',ids)]);}catch{msg('Could not load the results.');return null;}
  news.sort((a,b)=>a.created_at<b.created_at?-1:1);
  const lg=await sb.from('email_log').select('student_id,sent_at,mode,sent_to').eq('level_id',sendLevel).eq('status','Sent').order('sent_at',{ascending:true});
  logRows=lg.data||[];
  const yr=await sb.from('email_log').select('student_id').eq('status','Sent').eq('mode','LIVE').gte('sent_at',yearStart()).in('student_id',ids.length?ids:['00000000-0000-0000-0000-000000000000']);
  const hadEmail=new Set((yr.data||[]).map(x=>x.student_id));
  const onThis=x=>x.test===level.test&&(x.round||1)===(level.round||1);
  // the class on this darga: each boy's latest approved try; averages, rank and time only with 3 or more boys (spec)
  const klass={};for(const c of sendClasses){const last={};for(const x of news)if(x.class_id===c&&onThis(x)&&x.status==='approved'&&!x.na)last[x.student_id]=x;
    const v=Object.values(last),fl=v.filter(x=>x.fluency).map(x=>x.fluency),sc=v.filter(x=>x.secs).map(x=>x.secs),avg=a=>a.length>=3?Math.round(a.reduce((p,q)=>p+q,0)/a.length):'';
    klass[c]={fl:avg(fl),secs:avg(sc),all:fl};}
  const items=kids.map(s=>{
    const c=classes.find(x=>x.id===s.class_id),mine=news.filter(x=>x.student_id===s.id&&onThis(x)),approved=mine.filter(x=>x.status==='approved');
    const lastOk=approved[approved.length-1]||null,test=lastOk&&!lastOk.na?lastOk:null,waiting=mine.length&&mine[mine.length-1].status!=='approved';
    const sc=test?{correct:test.test==='rules'?test.rules_known:test.correct,total:test.test==='rules'?13:test.total,pct:test.pct}:null,color=test?(test.color==='green'||test.color==='yellow'||test.color==='red'?test.color:'red'):'na';
    const{first,last}=splitName(s.name),liveTo=realEmails(s.parent_email).join(', '),liveCc=S.cc_melamed?realEmails(c?.melamed_email).join(', '):'';
    const k0=klass[s.class_id]||{},k={...k0,of:k0.fl?k0.all.length:0,faster:test?.fluency?k0.all.filter(f=>f>test.fluency).length:0};
    const prevRound=test&&level.round>1?news.filter(x=>x.student_id===s.id&&x.test==='d13'&&(x.round||1)<level.round&&x.status==='approved'&&!x.na).pop()||null:null;
    const vars={first:first||s.name,last,student:s.name,hename:studentLabel(s),class:c?.name||'',melamed:c?.melamed||'',darga:dargaName(level),description:descOf(level.id),hdate:test?hebDate(test.created_at):'',score:sc?sc.correct:'',max:sc?sc.total:'',percent:test?test.pct:'',fluency:test?.fluency||'',classfluency:k.fl,time:test?mmss(test.secs):'',classtime:mmss(k.secs)};
    const sent=logRows.filter(x=>x.student_id===s.id&&(x.mode==='LIVE'||S.test_mode)).pop();
    const b=KO.boy(olds.filter(x=>x.student_id===s.id),news.filter(x=>x.student_id===s.id&&x.status==='approved'),s.class_id);
    let reason='';if(waiting)reason='Newest test is waiting for approval';
    else if(!t[color])reason=`No ${color==='na'?'"not tested"':color} message for this darga yet`;
    else if(!S.test_mode&&!liveTo)reason='No parent email';
    else if(S.test_mode&&!emailsIn(S.test_recipient).length)reason='No test recipient in Settings';
    return{s,c,level,test,sc,color,vars,klass:k,prevRound,liveTo,liveCc,reason,sent,firstOfYear:!hadEmail.has(s.id),approvedNews:news.filter(x=>x.student_id===s.id&&x.status==='approved'),olds:olds.filter(x=>x.student_id===s.id),
      progress:{current:Math.min(b.hold,14)-1,done:b.passed.size,total:13},pick:!reason&&color!=='na'&&!sent};});
  return items;}
// The parent page (share.html): approved results only, made when the email is sent or copied
async function shareUrl(it){if(it.url)return it.url;const s=it.s,b=KO.boy(it.olds,it.approvedNews,s.class_id),ok=it.approvedNews;
  const tp=t=>({sp:window.KS?KS.color(t):null,spTxt:window.KS?KS.chips(t,{plain:true}):'',v2:1,date:t.created_at,test:t.test,round:t.round||1,marks:t.marks||{},edits:t.edits||null,pct:t.pct,color:t.color,correct:t.correct,total:t.total,rules_known:t.rules_known,fluency:t.fluency,secs:t.secs,steps:(t.practice||[]).filter(p=>p&&p.step)});
  const MEANS={green:'Mastered',yellow:'Passing',red:'Not yet'};
  const payload={v:2,name:studentLabel(s),cls:it.c?.name||'',made:Date.now(),tests:ok.filter(t=>!t.na).slice(-10).reverse().map(tp),classFluency:it.vars.classfluency||null,myFluency:it.test?.fluency||null,classOn:it.test?KV.title(it.test.test,it.test.round):null,
    holding:b.hold>13?'All 13 dargas passed':KV.title('d'+b.hold),passed:b.passed.size,total:13,
    skills:NUMBERED.map(l=>{const m=b.marks[l.num];return{n:hebNum(l.num),name:KV.heName(l.num),st:!m||m.na?'Not tested':m.res||m.isNew?MEANS[m.color]||'':'Passed',sc:m?.isNew&&!m.na?m.pct:null};})};
  const r=await sb.from('shares').insert({payload}).select('id').single();if(r.error)throw new Error('Could not make the parent page link.');
  return it.url=new URL('share.html?id='+r.data.id,location.href).href;}
const chip=c=>{const[,label]=COLORS.find(x=>x[0]===c)||[];const m={green:['#d9ead3','#1f3a1a'],yellow:['#fff2cc','#4d3b00'],red:['#f4cccc','#5a1414'],na:['#fce5cd','#5a3000']}[c];
  return `<span class="em-dot" style="background:${m[0]};color:${m[1]}">${({green:'Green',yellow:'Yellow',red:'Red',na:'Not tested'})[c]}</span>`;};
function drawList(){
  const n=items.filter(x=>x.pick).length,gm=!!GOOGLE_CLIENT_ID;
  const counts=['green','yellow','red','na'].map(c=>`${items.filter(x=>x.color===c).length} ${({green:'green',yellow:'yellow',red:'red',na:'not tested'})[c]}`).join(' · ');
  $('sd-list').innerHTML=`<p class="muted">${items.length} boys · ${counts}</p>
    <div class="row"><button class="btn" type="button" data-all="1">Tick all that can be sent</button><button class="btn" type="button" data-none="1">Untick all</button>
      <button class="btn" type="button" data-prev="${Math.max(0,items.findIndex(x=>x.pick))}">Preview</button>
      ${gm?`<button class="btn primary" type="button" id="sd-send" ${n?'':'disabled'}>Send ${n} email${n===1?'':'s'}${S.test_mode?' (test)':''}</button>`:''}</div>
    ${gm?'':`<p class="muted">Sending straight from the app needs a one-time Google setup (docs/parent-emails-setup.md). Until then, for each boy click <b>Copy email</b>, then <b>Gmail</b>, paste into the message (Ctrl+V) and press Send.</p>`}
    <div id="sd-prog" class="muted"></div>
    <div class="scroll"><table class="em-list" dir="rtl"><tr><th></th><th>Boy</th><th>Result</th><th>Sends to</th><th></th></tr>${items.map((x,i)=>`<tr>
      <td><input type="checkbox" data-pick="${i}" ${x.pick?'checked':''} ${x.reason?'disabled':''}></td>
      <td class="em-he" style="white-space:nowrap"><b>${esc(studentLabel(x.s))}</b><br><span class="muted">${esc(x.c?.name||'')}</span></td>
      <td>${chip(x.color)} ${x.sc?`${x.sc.correct}/${x.sc.total}`:''}</td>
      <td>${x.reason?`<span style="color:var(--miss)">${esc(x.reason)}</span>`:esc(S.test_mode?S.test_recipient:x.liveTo)}${x.sent?`<br><span class="muted">Sent ${fmtWhen(x.sent.sent_at)}${x.sent.mode==='TEST'?' (test)':''}</span>`:''}</td>
      <td style="white-space:nowrap"><button class="btn rp-small" type="button" data-prev="${i}">Preview</button>${!gm&&!x.reason?` <button class="btn rp-small" type="button" data-copy="${i}">Copy email</button> <button class="btn rp-small" type="button" data-gmail="${i}">Gmail</button>`:''}</td></tr>`).join('')}</table></div>
    <div id="sd-preview" hidden></div>`;
  if(gm)loadGis();}
$('v-emails').addEventListener('change',e=>{const i=e.target.dataset.pick;if(i==null)return;items[+i].pick=e.target.checked;
  const n=items.filter(x=>x.pick).length,b=$('sd-send');if(b){b.disabled=!n;b.textContent=`Send ${n} email${n===1?'':'s'}${S.test_mode?' (test)':''}`;}});
$('v-emails').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||!$('sd-list')?.contains(b))return;const d=b.dataset;
  if(d.all){items.forEach(x=>x.pick=!x.reason);drawList();return;}
  if(d.none){items.forEach(x=>x.pick=false);drawList();return;}
  if(d.prev!=null){previewIdx=+d.prev;showPreview();return;}
  if(d.nav){previewIdx=(previewIdx+(+d.nav)+items.length)%items.length;showPreview();return;}
  if(d.closeprev){$('sd-preview').hidden=true;return;}
  if(b.id==='sd-send'){await sendPicked();return;}
  const it=items[+(d.copy??d.gmail)];if(!it)return;const to=S.test_mode?S.test_recipient:it.liveTo,cc=S.test_mode?'':it.liveCc;
  if(d.copy!=null){try{await shareUrl(it);}catch(err){msg(err.message);return;}const html=emailHtml(it,$('sd-note').value.trim());
    try{await navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([html],{type:'text/html'}),'text/plain':new Blob([html.replace(/<[^>]+>/g,' ')],{type:'text/plain'})})]);
      b.textContent='Copied ✓';msg(`Email for ${studentLabel(it.s)} copied. Now click Gmail and paste it into the message.`);}catch{msg('This browser could not copy the email. Use Chrome or Edge.');}return;}
  window.open(`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to)}${cc?`&cc=${encodeURIComponent(cc)}`:''}&su=${encodeURIComponent(subjectFor(it))}`,'_blank');b.textContent='Opened ✓';});
function showPreview(){const it=items[previewIdx];if(!it)return;const p=$('sd-preview');p.hidden=false;
  const to=S.test_mode?S.test_recipient:it.liveTo,cc=S.test_mode?'':it.liveCc;
  p.innerHTML=`<div class="row" style="margin-top:16px;align-items:center"><button class="btn" type="button" data-nav="-1">‹ Previous</button><b class="em-he">${esc(studentLabel(it.s))}</b> ${chip(it.color)}<button class="btn" type="button" data-nav="1">Next ›</button><button class="btn" type="button" data-closeprev="1">Close</button></div>
    <p style="margin:6px 0"><b>To:</b> ${esc(to||'—')}${cc?` · <b>CC:</b> ${esc(cc)}`:''}${S.reply_to?` · <b>Reply-to:</b> ${esc(S.reply_to)}`:''}<br><b>Subject:</b> <span dir="auto">${esc(subjectFor(it))}</span>${it.reason?`<br><span style="color:var(--miss)">Won't be sent: ${esc(it.reason)}</span>`:''}</p>
    <iframe class="em-prev" title="Email preview"></iframe>`;
  p.querySelector('iframe').srcdoc=`<!doctype html><meta charset="utf-8"><body style="margin:16px;background:#fff">${emailHtml(it,$('sd-note').value.trim())}</body>`;
  p.scrollIntoView({behavior:'smooth'});}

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
const hdr=s=>/^[\x20-\x7e]*$/.test(s)?s:`=?UTF-8?B?${utf8b64(s)}?=`;
const bytesB64=b=>{let x='';for(let i=0;i<b.length;i+=8192)x+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(x);};
const wrap76=x=>x.replace(/.{1,76}/g,m=>m+'\r\n');
async function mime(it,me,note){const to=S.test_mode?S.test_recipient:it.liveTo,cc=S.test_mode?'':it.liveCc;
  const files=[];
  // Attachment 1 (spec): the one-page results PDF, made from the saved marks
  if(it.test&&window.KR){let data;try{data=await KR.pdf(it);}catch(err){throw new Error('Could not make the results PDF: '+(err?.message||err));}
    files.push({name:`Results - ${String(it.vars.student||'').replace(/[^\w\u0590-\u05FF .'-]+/g,'').trim()||'Kriah'}.pdf`,data});}
  for(const[u,label]of[...practiceFiles(it),...fluencyFiles(it)]){const r=await fetch(u);if(!r.ok)throw new Error('Could not load '+u);
    files.push({name:`${label.replace(/[^\w\u0590-\u05FF ]+/g,'').trim()||'Practice'} - ${u.split('/').pop()}`,data:bytesB64(new Uint8Array(await r.arrayBuffer()))});}
  const lines=[`To: ${to}`];if(cc)lines.push(`Cc: ${cc}`);if(S.reply_to)lines.push(`Reply-To: ${S.reply_to}`);
  lines.push(`From: ${S.sender_name?`${hdr(S.sender_name)} <${me}>`:me}`,`Subject: ${hdr(subjectFor(it))}`,'MIME-Version: 1.0');
  const body=wrap76(utf8b64(`<!doctype html><html><body>${emailHtml(it,note)}</body></html>`));
  if(!files.length)lines.push('Content-Type: text/html; charset="UTF-8"','Content-Transfer-Encoding: base64','',body);
  else{const B='kriah_'+Math.random().toString(36).slice(2);lines.push(`Content-Type: multipart/mixed; boundary="${B}"`,'',`--${B}`,'Content-Type: text/html; charset="UTF-8"','Content-Transfer-Encoding: base64','',body);
    for(const f of files)lines.push(`--${B}`,`Content-Type: application/pdf; name="${hdr(f.name)}"`,`Content-Disposition: attachment; filename="${hdr(f.name)}"`,'Content-Transfer-Encoding: base64','',wrap76(f.data));
    lines.push(`--${B}--`);}
  return{raw:utf8b64(lines.join('\r\n')).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),to,cc,files:files.length};}
async function gmailSend(raw){
  for(let attempt=0;attempt<4;attempt++){
    const res=await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send',{method:'POST',headers:{Authorization:'Bearer '+gToken,'Content-Type':'application/json'},body:JSON.stringify({raw})});
    if(res.ok)return null;if(res.status===401){gToken=null;throw new Error('The Google permission ran out. Click Send again to continue.');}
    if(res.status===429||res.status>=500){await new Promise(x=>setTimeout(x,2000*2**attempt));continue;}
    return `Gmail error ${res.status}`;}
  return 'Gmail is busy, try again later';}
async function sendPicked(){
  const list=items.filter(x=>x.pick&&!x.reason);if(!list.length)return;
  const r=await sendList(list,$('sd-note').value.trim(),$('sd-prog'));if(r)drawList();}
async function sendList(list,note,prog){
  const again=list.filter(x=>x.sent).length,live=!S.test_mode,names=[...new Set(list.map(x=>dargaName(x.level)))].join(', ');
  if(!confirm(`${live?'LIVE: send to REAL parents':'TEST: send to '+S.test_recipient}\n\n${list.length} email${list.length>1?'s':''} for ${names}.${again?`\n${again} of them already got this darga's email.`:''}\n\nSend now?`))return null;
  try{await getToken();}catch(err){msg(err.message);return null;}
  prog=prog||{set textContent(v){msg(v);}};const me=await whoAmI();let ok=0,fail=0;
  for(let k=0;k<list.length;k++){const it=list[k];prog.textContent=`Sending ${k+1} of ${list.length}…`;
    try{await shareUrl(it);}catch(e3){fail++;continue;}
    let m,err;try{m=await mime(it,me,note);}catch(e4){fail++;console.error(e4);continue;}
    try{err=await gmailSend(m.raw);}catch(e2){prog.textContent=e2.message;break;}
    if(err)fail++;else{ok++;const at=new Date().toISOString();it.sent={sent_at:at,mode:live?'LIVE':'TEST',sent_to:m.to};it.pick=false;
      if(it.test?.id){const u=await sb.from('tests_v2').update({emailed_at:at,emailed_to:(live?'':'TEST: ')+m.to}).eq('id',it.test.id);if(u.error)console.warn('could not mark the test as emailed',u.error);}}
    const det=[];if(S.test_mode)det.push(`Live would go to: ${it.liveTo||'(no parent email)'}${S.cc_melamed?`, CC ${it.liveCc||'(no melamed email)'}`:''}`);if(err)det.push(err);
    await sb.from('email_log').insert({mode:live?'LIVE':'TEST',level_id:it.level.id,class_id:it.s.class_id,student_id:it.s.id,sent_to:m.to,cc:m.cc||null,color:it.color,status:err?'FAILED':'Sent',details:det.join(' · ')||null});}
  const done=`Sent ${ok} email${ok===1?'':'s'}${live?'':' (test)'} ✓${fail?` · ${fail} failed (see Emails → Send and try again)`:''}`;msg(done);return{ok,fail,done};}

// ---- Right after approval (Results tab): the parent emails for exactly these results ----
async function sendFor(rows){if(!window.IS_ADMIN||!rows?.length)return;
  await loadRoster();await KV.load();if(!LEVELS.length)mkLevels();if(!await loadSettings()){msg('The email tables are not set up yet.');return;}
  const groups={};for(const t of rows)(groups[levelIdOf(t)]??=[]).push(t);
  const ready=[],skipped=[];
  for(const[lid,ts]of Object.entries(groups)){const got=await buildItems(lid,[...new Set(ts.map(t=>t.class_id))]);if(!got)return;
    for(const t of ts){const it=got.find(x=>x.test?.id===t.id);
      if(!it)skipped.push([t,'a newer result on this darga is the one that counts']);else if(it.reason)skipped.push([t,it.reason]);else ready.push(it);}}
  const why=skipped.length?`\n\nNot sent (${skipped.length}): `+[...new Set(skipped.map(x=>x[1]))].join('; '):'';
  if(!ready.length){alert('No parent emails to send for these results.'+why);return;}
  if(!GOOGLE_CLIENT_ID){const lid=levelIdOf(rows[0]);
    if(confirm(`${ready.length} parent email${ready.length>1?'s are':' is'} ready.${why}\n\nSending straight from the app is not set up yet (docs/parent-emails-setup.md), so they are copied into Gmail one by one.\n\nOpen Emails → Send now?`)){
      sendLevel=lid;sendClasses=[...new Set(rows.map(t=>t.class_id))];tab='send';await btn.onclick();await buildList();}
    return;}
  loadGis();await new Promise(r=>setTimeout(r,window.google?.accounts?0:1500));
  if(why)msg(why.trim());await sendList(ready,'',null);}
// A plain email from the signed-in admin (used for Rabbi Laufer's flags). Test mode sends to the test address.
async function sendSimple(to,subject,html){if(!S&&!await loadSettings())return{ok:false,err:'email tables missing'};
  if(!GOOGLE_CLIENT_ID)return{ok:false,err:'Gmail sending is not set up'};
  const dest=S.test_mode?S.test_recipient:to;if(!dest)return{ok:false,err:'no address'};
  loadGis();await new Promise(r=>setTimeout(r,window.google?.accounts?0:1500));try{await getToken();}catch(err){return{ok:false,err:err.message};}
  const me=await whoAmI(),lines=[`To: ${dest}`,`From: ${S.sender_name?`${hdr(S.sender_name)} <${me}>`:me}`,`Subject: ${hdr((S.test_mode?'[TEST] ':'')+subject)}`,'MIME-Version: 1.0','Content-Type: text/html; charset="UTF-8"','Content-Transfer-Encoding: base64',''
    ,wrap76(utf8b64(`<!doctype html><html><body>${S.test_mode?`<p style="background:#fff4ce;padding:6px 10px"><b>TEST EMAIL.</b> In live mode this goes to: ${esc(to)}</p>`:''}${html}</body></html>`))];
  const err=await gmailSend(utf8b64(lines.join('\r\n')).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''));return err?{ok:false,err}:{ok:true,to:(S.test_mode?'TEST: ':'')+dest};}
window.KEM={sendFor,sendSimple,hebDate,_t:{mime,emailHtml,buildItems,sendList}};   // _t: for testing on localhost
})();
