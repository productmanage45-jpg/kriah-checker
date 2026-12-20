// ===== Patterns over several tests (Rabbi Greenfeld's spec + tablet design "Patterns.dc.html") =====
// For one boy on one darga, once he has about 3 tests there. Everything is computed from the saved marks:
//  • the score of each test over time
//  • letter % vs nikud %, and the letters / nikud he missed in 2 or more tests
//  • accuracy by word length (1, 2, 3, 4 sounds) and by position in the word (first, middle, last)
//  • one focus box naming his weakest length and position
// Silent letters never count. A skip counts as both a letter and a nikud mistake. Edited boxes use the words he read.
(function(){
const MIN_TESTS=3,MIN_N=8;   // a length / position needs at least 8 sounds before it can be "weakest"
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const testOf=id=>{const m=/^d(\d+)$/.exec(id||'');return m?KV.A?.tests['d'+m[1].padStart(2,'0')]:null;};
const unitsOf=(it,ed)=>(ed&&ed[it.n])||it._orig||it.units;
const POS=['רִאשׁוֹנָה','אֶמְצָעִית','אַחֲרוֹנָה'];
const LEN=n=>n===1?'הֲבָרָה אַחַת':`${n} הֲבָרוֹת`;
const pct=(ok,n)=>n?Math.round(100*ok/n):null;
const COL=p=>p==null?'#9ca3af':p>=95?'#16a34a':p>=85?'#eab308':'#dc2626';
const TXT=p=>p==null?'#6b7280':p>=95?'#15803d':p>=85?'#a16207':'#b91c1c';
const hdate=d=>window.KEM?.hebDate?.(d)||new Date(d).toLocaleDateString();

// The darga's own nikud (the most common one on the test), for the sample tiles
function mainVowel(t){const c={};for(const it of t.items)for(const u of it.units)if(u.v)c[u.v]=(c[u.v]||0)+1;
  const v=Object.entries(c).sort((a,b)=>b[1]-a[1])[0]?.[0];return v?KV.VOWEL[v]?.[1]||'':'';}

function compute(tests){const out={len:{},pos:[{ok:0,n:0},{ok:0,n:0},{ok:0,n:0}],let:{ok:0,n:0},nik:{ok:0,n:0},missL:{},missN:{}};
  for(const t of tests){const T=testOf(t.test);if(!T)continue;const marks=t.marks||{},seenL=new Set(),seenN=new Set();
    for(const it of T.items){const us=unitsOf(it,t.edits),idx=us.map((u,i)=>i).filter(i=>us[i].kind!=='silent'),L=idx.length;if(!L)continue;
      idx.forEach((i,k)=>{const u=us[i],m=marks[it.n+'-'+i]||{},bad=!!(m.l||m.n||m.m);
        (out.len[L]??={ok:0,n:0}).n++;if(!bad)out.len[L].ok++;
        if(L>1){const p=k===0?0:k===L-1?2:1;out.pos[p].n++;if(!bad)out.pos[p].ok++;}
        out.let.n++;if(!(m.l||m.m))out.let.ok++;else if(u.base)seenL.add(u.base);
        if(u.v){out.nik.n++;if(!(m.n||m.m))out.nik.ok++;else seenN.add(u.v);}});}
    for(const x of seenL)out.missL[x]=(out.missL[x]||0)+1;for(const x of seenN)out.missN[x]=(out.missN[x]||0)+1;}
  return out;}

// Which tests count together: the same darga (the grand test's rounds count together)
const groups=tests=>{const g={};for(const t of tests)if(t.test!=='rules'&&!t.na&&testOf(t.test))(g[t.test]??=[]).push(t);
  for(const k in g)g[k].sort((a,b)=>a.created_at<b.created_at?-1:1);return g;};

function html(name,tests){const T=testOf(tests[0].test),D=compute(tests),vow=mainVowel(T),SAMPLE=['ב','ד','ג','ל'];
  const tile=(i,hot)=>`<span class="he" style="display:inline-flex;align-items:center;justify-content:center;width:34px;height:38px;border-radius:8px;border:1.5px solid ${hot?'#f97316':'#c9d2de'};background:${hot?'#fff1e6':'#fff'};font-size:24px">${SAMPLE[i]}${vow}</span>`;
  const tiles=(n,hot)=>`<span style="display:inline-flex;gap:4px;direction:rtl">${Array.from({length:n},(_,i)=>tile(i,i===hot)).join('')}</span>`;
  const bar=(p,n)=>`<span style="flex:1;height:14px;border-radius:7px;background:#e5e7eb;overflow:hidden;direction:ltr;display:flex;justify-content:flex-end"><i style="display:block;height:100%;width:${p??0}%;background:${COL(p)};border-radius:7px"></i></span>
    <span class="en" style="font-weight:700;font-size:20px;color:${TXT(p)};min-width:56px;text-align:center;direction:ltr">${p==null?'–':p+'%'}</span><span class="en" style="font-size:12px;color:#6b7280;min-width:48px;direction:ltr">n=${n}</span>`;
  const card=(title,body)=>`<div style="background:#fff;border-radius:16px;padding:14px 18px;display:flex;flex-direction:column;gap:12px"><span class="he" style="font-size:19px;color:#1e3a5f">${title}</span>${body}</div>`;
  // scores over time
  let h=`<div dir="rtl" style="display:flex;align-items:center;gap:14px;flex-wrap:wrap"><img src="pre1a-logo.png" alt="" style="width:58px;height:54px;object-fit:contain">
    <span class="he" style="font-size:26px;color:#1e3a5f">${e(KV.title(tests[0].test))}</span><span class="he" style="font-size:20px;color:#374151;background:#fff;border-radius:10px;padding:4px 14px">${e(name)}</span>
    <span style="flex:1"></span><span class="he" style="font-size:18px;color:#6b7280">${tests.length} מִבְחָנִים</span></div>`;
  h+=`<div dir="rtl" style="background:#fff;border-radius:16px;padding:16px 18px;display:flex;align-items:flex-end;justify-content:space-around;gap:10px;overflow-x:auto">${tests.map(t=>{const later=(t.round||1)>1,c=later?'#1e3a5f':COL(t.pct);
    return `<div style="display:flex;flex-direction:column;align-items:center;gap:4px;min-width:60px"><span class="en" style="font-weight:700;font-size:18px;color:${later?'#1e3a5f':TXT(t.pct)}">${t.pct}%</span>
      <span style="display:block;width:38px;height:${Math.max(8,Math.round((t.pct-40)*1.3))}px;background:${c};border-radius:6px 6px 2px 2px"></span>
      <span class="he" style="font-size:13px;color:#4b5563;white-space:nowrap">${e(hdate(t.created_at))}${later?` · פַּעַם ${'אבגד'[t.round-1]}`:''}</span>${t.status!=='approved'?'<span class="en" style="font-size:11px;color:#9ca3af">waiting</span>':''}</div>`;}).join('')}</div>`;
  // focus box: weakest length and position (only those with enough sounds)
  const lens=Object.entries(D.len).map(([k,v])=>({k:+k,...v,p:pct(v.ok,v.n)})).filter(x=>x.n>=MIN_N).sort((a,b)=>a.p-b.p||b.k-a.k);
  const poss=D.pos.map((v,i)=>({i,...v,p:pct(v.ok,v.n)})).filter(x=>x.n>=MIN_N).sort((a,b)=>a.p-b.p);
  const wl=lens[0],wp=poss[0];
  if(wl||wp){const len=wl?.k||3,hot=wp?(wp.i===0?0:wp.i===2?len-1:Math.min(1,len-1)):-1;
    h+=`<div dir="rtl" style="background:#fff7ed;border:2px solid #f59e0b;border-radius:16px;padding:14px 18px;display:flex;align-items:center;gap:16px">
      <div style="display:flex;flex-direction:column;gap:8px;flex:1"><span class="he" style="font-size:20px;color:#9a3412">${[wl?LEN(wl.k):'',wp?`הַהֲבָרָה הָ${POS[wp.i]}`:''].filter(Boolean).join(' · ')}</span>${tiles(len,hot)}
      <span class="en" dir="ltr" style="font-size:13px;color:#7c2d12;text-align:right">His weakest spot so far${wl?`: words of ${wl.k} sound${wl.k>1?'s':''} (${wl.p}%)`:''}${wp?`${wl?', ':': '}the ${['first','middle','last'][wp.i]} sound (${wp.p}%)`:''}.</span></div>
      <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#9a3412" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="#9a3412"/></svg></div>`;}
  // letters vs nikud, and what he missed in 2+ tests
  const chips=[...Object.entries(D.missL).filter(([,k])=>k>=2).map(([x,k])=>`<span style="display:inline-flex;align-items:center;gap:6px;background:#fff1e6;border-radius:10px;padding:4px 12px"><span class="he" style="font-size:22px;color:#9a3412">${e(x)}</span><span class="en" style="font-size:13px;color:#9a3412;direction:ltr">×${k}</span></span>`),
    ...Object.entries(D.missN).filter(([,k])=>k>=2).map(([v,k])=>`<span style="display:inline-flex;align-items:center;gap:6px;background:#eaf1ff;border-radius:10px;padding:4px 12px"><span class="he" style="font-size:22px;color:#1e40af">ב${KV.VOWEL[v]?.[1]||''}</span><span class="en" style="font-size:13px;color:#1e40af;direction:ltr">×${k}</span></span>`)];
  const row=(label,color,p,n)=>`<div style="display:flex;align-items:center;gap:12px;direction:rtl"><span class="he" style="font-size:17px;color:${color};min-width:80px">${label}</span>${bar(p,n)}</div>`;
  h+=card('אוֹת · נְקוּדָה',row('אוֹתִיּוֹת','#c2410c',pct(D.let.ok,D.let.n),D.let.n)+(D.nik.n?row('נְקוּדוֹת','#1d4ed8',pct(D.nik.ok,D.nik.n),D.nik.n):'')+
    (chips.length?`<div style="display:flex;flex-wrap:wrap;gap:8px;direction:rtl">${chips.join('')}</div><span class="en" style="font-size:12px;color:#6b7280">Missed in 2 or more tests (× = in how many tests)</span>`:`<span class="en" style="font-size:13px;color:#6b7280">No letter or nikud missed in 2 or more tests.</span>`));
  // by word length
  const L=Object.keys(D.len).map(Number).sort((a,b)=>a-b);
  if(L.length>1||L[0]>1)h+=card('כַּמָּה הֲבָרוֹת',L.map(k=>`<div style="display:flex;align-items:center;gap:12px;direction:rtl"><span style="min-width:${Math.min(4,k)*38+12}px">${tiles(Math.min(k,6),-1)}</span>${bar(pct(D.len[k].ok,D.len[k].n),D.len[k].n)}</div>`).join(''));
  // by position
  if(D.pos.some(x=>x.n))h+=card('אֵיזוֹ הֲבָרָה',`<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;direction:rtl">${D.pos.map((v,i)=>{const p=pct(v.ok,v.n),bg=p==null?'#f3f4f6':p>=95?'#e5f4e4':p>=85?'#fef6d8':'#fdecec';
    return `<div style="background:${bg};border-radius:14px;padding:12px;display:flex;flex-direction:column;align-items:center;gap:6px">${tiles(3,i)}<span class="he" style="font-size:17px;color:#374151">${POS[i]}</span>
      <span class="en" style="font-weight:700;font-size:24px;color:${TXT(p)}">${p==null?'–':p+'%'}</span><span class="en" style="font-size:12px;color:#6b7280">n=${v.n}</span></div>`;}).join('')}</div>`);
  return `<div dir="rtl" style="box-sizing:border-box;padding:20px 22px;display:flex;flex-direction:column;gap:14px;background:#f4f6f9;border-radius:16px">${h}</div>`;}

// ---- In the boy's Reports card: one button per darga with 3+ tests ----
function buttons(tests){const g=groups(tests),ks=Object.keys(g).filter(k=>g[k].length>=MIN_TESTS).sort((a,b)=>+a.slice(1)-+b.slice(1));
  const few=Object.keys(g).filter(k=>g[k].length<MIN_TESTS);
  if(!ks.length)return `<p class="muted no-print" style="margin:6px 0 0">Patterns show once he has ${MIN_TESTS} tests on the same darga.</p>`;
  return `<div class="no-print" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:8px"><b>Patterns:</b> ${ks.map(k=>`<button class="btn" type="button" data-patterns="${k}">${e(KV.title(k))} · ${g[k].length} tests</button>`).join('')}</div>`;}

const dlg=document.createElement('dialog');dlg.id='kp-dlg';
dlg.style.cssText='max-width:min(860px,96vw);width:860px;border:none;border-radius:18px;padding:0;background:#f4f6f9';
dlg.innerHTML=`<div style="display:flex;justify-content:flex-end;gap:8px;padding:10px 12px 0"><button class="btn" type="button" id="kp-print">Print</button><button class="btn" type="button" id="kp-close">Close</button></div><div id="kp-body"></div>`;
document.body.append(dlg);
dlg.querySelector('#kp-close').onclick=()=>dlg.close();
dlg.querySelector('#kp-print').onclick=()=>{const w=window.open('','_blank');if(!w)return;
  w.document.write(`<!doctype html><html lang="he"><head><meta charset="utf-8"><base href="${location.href}"><link href="https://fonts.googleapis.com/css2?family=Frank+Ruhl+Libre:wght@500;700&family=Inter:wght@400;600;700&display=swap" rel="stylesheet">
    <style>body{margin:12px;font-family:Inter,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}.he{font-family:'Frank Ruhl Libre',serif;font-weight:700}</style></head><body>${$('kp-body').innerHTML}<script>addEventListener('load',()=>setTimeout(()=>print(),500))<\/script></body></html>`);w.document.close();};
const css=document.createElement('style');css.textContent=`#kp-dlg .he{font-family:'Frank Ruhl Libre',serif;font-weight:700;color:#111827}#kp-dlg .en{font-family:Inter,system-ui,sans-serif}#kp-dlg::backdrop{background:rgba(17,24,39,.45)}`;document.head.append(css);

// open(name, tests of one darga)
async function open(name,tests){await KV.load();$('kp-body').innerHTML=html(name,tests);dlg.showModal();dlg.scrollTop=0;}
window.KP={compute,groups,html,buttons,open,MIN_TESTS};
})();
