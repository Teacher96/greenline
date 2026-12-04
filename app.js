(()=>{
const D=window.GREEN_BUS,$=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const reduce=matchMedia('(prefers-reduced-motion:reduce)').matches,fine=matchMedia('(hover:hover)').matches;
const norm=s=>s.replace(/\s+(up|down)$/i,'').trim(),pad=n=>String(n).padStart(2,'0');
const mins=t=>{const m=/(\d+):(\d+)\s*(AM|PM)/i.exec(t);return (m[1]%12+(/PM/i.test(m[3])?12:0))*60+ +m[2]};
const fmtT=s=>{const m=Math.round(s/60),h=Math.floor(m/60)%24;return `${pad(h%12||12)}:${pad(m%60)} ${h<12?'AM':'PM'}`};
const first=d=>d.trips[0][0],last=d=>d.trips[d.trips.length-1][0];
const store={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}};
D.routes.forEach(r=>r.directions.forEach(d=>{d.S=d.trips.map(t=>t.map(x=>mins(x)*60));d.U=d.stops.map((s,i)=>({n:norm(s),i})).filter((x,k,a)=>!k||x.n!==a[k-1].n)}));
const ALL=D.routes.flatMap(r=>r.directions.map(d=>({r,d})));
const TZ='Asia/Karachi',fp=new Intl.DateTimeFormat('en-GB',{timeZone:TZ,hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
const nowS=()=>{const p=fp.formatToParts(new Date()),g=t=>+p.find(x=>x.type===t).value;return g('hour')*3600+g('minute')*60+g('second')};
const hms=s=>{s=Math.max(0,Math.round(s));return `${pad(Math.floor(s/3600))}:${pad(Math.floor(s%3600/60))}:${pad(s%60)}`};
const human=s=>{const m=Math.ceil(s/60);return s<60?'under a minute':m<60?m+' min':Math.floor(m/60)+' h '+(m%60)+' min'};
const ago=s=>s<60?'under a minute':Math.floor(s/60)+' min';
const setH=(el,h)=>{if(el&&el._h!==h){el._h=h;el.innerHTML=h}};
const flap=t=>[...t].map((c,i)=>`<i style="--i:${i}">${c===' '?'&nbsp;':c}</i>`).join('');
const active=(d,now)=>d.S.map((s,k)=>k).filter(k=>now>=d.S[k][0]&&now<=d.S[k][d.S[k].length-1]);
const upcoming=(d,i,now,n=3)=>d.S.map((s,k)=>({a:s[i],t:d.trips[k][i],k})).filter(x=>x.a>=now-20).slice(0,n);
$('#yr').textContent=new Date().getFullYear();
/* ---------- theme + text size ---------- */
const root=document.documentElement;
function setTheme(t,anim){if(anim){root.classList.add('theming');setTimeout(()=>root.classList.remove('theming'),600)}root.dataset.theme=t;$('#thBtn').textContent=t==='dark'?'☀️':'🌙';store.set('tgb-theme',t)}
setTheme(store.get('tgb-theme')||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'));
$('#thBtn').onclick=()=>setTheme(root.dataset.theme==='dark'?'light':'dark',true);
const FS=[100,112,125];let fi=+store.get('tgb-fs')||0;const setFs=()=>{root.style.setProperty('--fs',FS[fi]+'%');store.set('tgb-fs',fi)};setFs();
$('#fsBtn').onclick=()=>{fi=(fi+1)%3;setFs()};
/* ---------- hero headline ---------- */
(()=>{const h=$('#h1');if(reduce)return;let i=0;const w=(t,c)=>t.split(' ').map(x=>`<span class="w ${c||''}" style="--i:${i++}">${x}</span>`).join(' ');
h.innerHTML=w('Moving Talagang Towards a')+' <span class="g">'+w('Greener Future.','')+'</span>';h.classList.add('split')})();
/* ---------- status + lines ---------- */
function updStatus(now){let run=0,nx=null;ALL.forEach(({d})=>{run+=active(d,now).length;const k=d.S.findIndex(s=>s[0]>now);if(k>-1&&(!nx||d.S[k][0]<nx.s))nx={s:d.S[k][0],d,t:d.trips[k][0]}});
setH($('#status'),run?`<i class="gd on"></i>${run} bus${run>1?'es':''} on the road now`:nx?`<i class="gd"></i>Next departure: ${esc(norm(nx.d.stops[0]))} · ${nx.t} (in ${human(nx.s-now)})`:`<i class="gd"></i>Today's scheduled service has ended`)}
const cards=$('#cards');
cards.innerHTML=D.routes.map((r,i)=>{const a=r.directions[0],b=r.directions[1];return `<button class="lc rv" style="--c:${r.color};--d:${i*.12}s" data-l="${i}" aria-label="Open ${esc(r.name)} map and timetable">
<span class="badge">${r.no}</span><h3>${esc(r.name)}</h3><div class="facts"><span>${a.stops.length} / ${b.stops.length} stops</span><span>${a.trips.length} / ${b.trips.length} trips</span><span>${first(a)} – ${last(b)}</span></div><div class="cl" data-r="${i}"></div></button>`}).join('');
const ld=$('#ldots');ld.innerHTML=D.routes.map((_,i)=>`<i class="${i?'':'on'}"></i>`).join('');
cards.addEventListener('scroll',()=>{const c=cards.firstElementChild;if(!c)return;const i=Math.round(cards.scrollLeft/(c.offsetWidth+14));[...ld.children].forEach((d,k)=>d.classList.toggle('on',k===i))},{passive:true});
function updCards(now){$$('.cl').forEach(el=>setH(el,D.routes[+el.dataset.r].directions.map(d=>{const a=active(d,now).length,k=d.S.findIndex(s=>s[0]>now);
return `<span><i class="gd ${a?'on':''}"></i> <b>${esc(d.from)}</b> · ${a?a+(a>1?' buses':' bus')+' running':k>-1?'next in '+human(d.S[k][0]-now):'service ended'}</span>`}).join('')))}
/* ---------- explorer state ---------- */
let ln=0,dr=0,tab='map',ct=0,full=false,sel=-1,hl=null,view='diag',M=null;
const cur=()=>D.routes[ln].directions[dr];
function stopLive(d,i,now){let nx=null,pv=null;for(let k=0;k<d.S.length;k++){const a=d.S[k][i];if(a>=now-20){if(!nx||a<nx.a)nx={a,k}}else if(pv===null||a>pv)pv=a}
if(!nx)return{c:'done',t:'Last bus has passed · first tomorrow '+d.trips[0][i]};const diff=nx.a-now,st=now>=d.S[nx.k][0],pr=pv!==null&&now-pv<600?' · last bus '+ago(now-pv)+' ago':'';
if(diff<=60)return{c:'now',t:i===0?'Departing now':'Arriving now'};if(st)return{c:'near',t:'Bus on the way · arrives in '+human(diff)+pr};return{c:'next',t:'Next bus '+(i===0?'departs':'arrives')+' in '+human(diff)+' · '+d.trips[nx.k][i]+pr}}
function drawX(){const r=D.routes[ln];
$('#lpills').innerHTML=D.routes.map((x,i)=>`<button class="lp" style="--c:${x.color}" aria-pressed="${i===ln}" data-l="${i}"><b>${x.no}</b>${esc(x.name)}</button>`).join('');
$('#dseg').innerHTML=r.directions.map((x,i)=>`<button aria-pressed="${i===dr}" data-d="${i}">${esc(x.from)} → ${esc(x.to)}</button>`).join('');
$$('#xtabs button').forEach(b=>b.setAttribute('aria-selected',b.dataset.t===tab));$('#pmap').hidden=tab!=='map';$('#ptt').hidden=tab!=='tt';
tab==='map'?drawMap():drawTT();tick()}
/* ---------- animated route map ---------- */
const bz=(s,t)=>{const u=1-t;return[u*u*u*s.a[0]+3*u*u*t*s.c1[0]+3*u*t*t*s.c2[0]+t*t*t*s.b[0],u*u*u*s.a[1]+3*u*u*t*s.c1[1]+3*u*t*t*s.c2[1]+t*t*t*s.b[1]]};
const at=(s,f)=>s.t==='L'?[s.a[0]+(s.b[0]-s.a[0])*f,s.a[1]+(s.b[1]-s.a[1])*f]:bz(s,f);
const wrap=(s,m)=>{const L=[''];s.split(/\s+/).forEach(x=>{const c=L[L.length-1];if(c&&(c+' '+x).length>m)L.push(x);else L[L.length-1]=(c+' '+x).trim()});return L.slice(0,3)};
const modeOf=w=>w>=900?'h7':w>=560?'h4':'v';
function layout(d){const n=d.U.length,mode=modeOf($('#mapbox').clientWidth),wide=mode!=='v';let pts=[],W,H,step=0,hw=124;
if(wide){const per=mode==='h7'?7:4,rowH=160,rows=Math.ceil(n/per);W=mode==='h7'?1000:700;step=(W-180)/(per-1);hw=Math.min(124,step-8);H=rows*rowH+30;d.U.forEach((u,k)=>{const r=Math.floor(k/per),c=k%per;pts.push([r%2?W-90-c*step:90+c*step,100+r*rowH,r])})}
else{W=380;H=n*60+50;d.U.forEach((u,k)=>pts.push([64,54+k*60,0]))}
const seg=[];for(let k=0;k<n-1;k++){const a=pts[k],b=pts[k+1];let s;if(a[1]===b[1]||!wide)s={t:'L',a,b,len:Math.hypot(b[0]-a[0],b[1]-a[1])};
else{const dx=a[2]%2?-85:85;s={t:'C',a,b,c1:[a[0]+dx,a[1]],c2:[b[0]+dx,b[1]],len:0};let p=a,L=0;for(let q=1;q<=24;q++){const z=bz(s,q/24);L+=Math.hypot(z[0]-p[0],z[1]-p[1]);p=z}s.len=L}seg.push(s)}
const cum=[0];seg.forEach(s=>cum.push(cum[cum.length-1]+s.len));return{mode,wide,pts,seg,cum,tot:cum[cum.length-1],W,H,step,hw}}
function drawMap(){const d=cur(),r=D.routes[ln];M=layout(d);const{wide,pts,seg,W,H}=M;
let pd='M'+pts[0][0]+' '+pts[0][1]+seg.map(s=>s.t==='L'?` L${s.b[0]} ${s.b[1]}`:` C${s.c1[0]} ${s.c1[1]} ${s.c2[0]} ${s.c2[1]} ${s.b[0]} ${s.b[1]}`).join('');
const grid=Array.from({length:Math.ceil(W/60)},(_,i)=>`<line class="mg" x1="${i*60}" y1="0" x2="${i*60}" y2="${H}"/>`).join('')+Array.from({length:Math.ceil(H/60)},(_,i)=>`<line class="mg" x1="0" y1="${i*60}" x2="${W}" y2="${i*60}"/>`).join('');
const stops=d.U.map((u,k)=>{const[x,y]=pts[k];const L=wrap(u.n,wide?(M.step>150?22:19):32);let cls='st'+(k===sel?' sel':'')+(hl&&hl.l===ln&&hl.d===dr?(u.n===hl.a?' hb':u.n===hl.b?' ha':''):'');
const ts=(a,y0)=>`<text text-anchor="${wide?'middle':'start'}">${L.map((l,j)=>`<tspan x="${a}" ${j?'dy="15"':`y="${y0}"`}>${esc(l)}</tspan>`).join('')}</text>`;
const lab=wide?ts(x,k%2?y+36:y-26-(L.length-1)*15):ts(x+26,y+5-(L.length-1)*7.5);
const tag=hl&&hl.l===ln&&hl.d===dr&&(u.n===hl.a||u.n===hl.b)?`<text class="tg" x="${x}" y="${y+4}" text-anchor="middle" style="font-size:9px">${u.n===hl.a?'BOARD':'GET OFF'}</text>`:'';
return `<g class="${cls}" data-k="${k}" style="--i:${k}" tabindex="0" role="button" aria-label="${esc(u.n)}, stop ${k+1} of ${d.U.length}">${wide?`<rect class="hit" x="${x-M.hw/2}" y="${k%2?y-22:y-78}" width="${M.hw}" height="100"/>`:`<rect class="hit" x="${x-30}" y="${y-30}" width="${W-x-12}" height="60"/>`}<circle class="dot" cx="${x}" cy="${y}" r="9"/>${lab}</g>`}).join('');
$('#mapbox').innerHTML=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Route diagram for ${esc(d.label)}" style="--c:${r.color};--fz:${wide?13:15}px"><rect width="${W}" height="${H}" fill="none"/>${grid}<ellipse class="mb" cx="${W*.25}" cy="${H*.3}" rx="140" ry="60"/><ellipse class="mb" cx="${W*.75}" cy="${H*.7}" rx="170" ry="70"/>
<path class="t0" d="${pd}"/><path class="rl" pathLength="1000" d="${pd}"/><path class="prog" id="prog" pathLength="1000" d="${pd}"/>${stops}<g id="mk"></g></svg>`}
const flip=(el,html)=>setH(el,html);
function statusOf(d,now){const act=active(d,now),nk=d.S.findIndex(s=>s[0]>now),n=d.stops.length,m=[];let eta,etaL;
act.slice(0,2).forEach(k=>{const s=d.S[k];let i=0;while(i+1<n&&s[i+1]<=now)i++;if(i>=n-1){m.push(`✅ Trip ${k+1} is arriving at ${esc(norm(d.stops[n-1]))}`);return}const j=i+1;
m.push(i===0&&now-s[0]<180?`🚀 Trip ${k+1} has <b>departed ${esc(norm(d.stops[0]))}</b> — on its way to ${esc(norm(d.stops[j]))}`:`🚌 Trip ${k+1} left ${esc(norm(d.stops[i]))} ${ago(now-s[i])} ago — <b>on the way to ${esc(norm(d.stops[j]))}</b>, arriving in ${human(s[j]-now)}`)});
const ar=d.S.map((s,k)=>k).filter(k=>d.S[k][n-1]<now&&now-d.S[k][n-1]<300).pop();if(ar!==undefined)m.push(`✅ Trip ${ar+1} arrived at ${esc(norm(d.stops[n-1]))} at ${d.trips[ar][n-1]}`);
if(nk>-1)m.push(`🚏 Next bus (Trip ${nk+1}) departs ${esc(norm(d.stops[0]))} at ${d.trips[nk][0]} — in ${human(d.S[nk][0]-now)}`);else if(!act.length)m.push(`🌙 Today's scheduled service has ended. First bus tomorrow: ${first(d)}`);
if(act.length){etaL='Arrives at '+norm(d.stops[n-1])+' in';eta=hms(Math.min(...act.map(k=>d.S[k][n-1]))-now)}else if(nk>-1){etaL='Next departure from '+norm(d.stops[0])+' in';eta=hms(d.S[nk][0]-now)}else{etaL='Service ended';eta='--:--:--'}
return{act,m,eta,etaL}}
function busPos(d,k,now){const s=d.S[k],U=d.U;let u=0;while(u<U.length-2&&s[U[u+1].i]<=now)u++;const t0=s[U[u].i],t1=s[U[u+1].i],f=t1>t0?Math.min(1,Math.max(0,(now-t0)/(t1-t0))):1,sg=M.seg[u];return{p:at(sg,f),d:M.cum[u]+sg.len*f}}
function updMap(now){const d=cur();$('#clock').textContent='Pakistan time '+hms(now);const st=statusOf(d,now);$('#etaL').textContent=st.etaL;$('#eta').textContent=st.eta;setH($('#msgs'),st.m.map(x=>`<p>${x}</p>`).join(''));
const mk=$('#mk');if(!mk||!M)return;const want=st.act.length?st.act:[-1],have=new Map([...mk.children].map(e=>[e.dataset.k,e]));let lead=0;
want.forEach(k=>{let e=have.get(String(k));if(!e){e=document.createElementNS('http://www.w3.org/2000/svg','g');e.setAttribute('class','mk'+(k<0?' pk':''));e.dataset.k=k;e.innerHTML='<circle class="ring" r="20"/><circle class="bgc" r="19"/><use href="#busSym" x="-17" y="-7" width="34" height="14"/>';mk.appendChild(e)}have.delete(String(k));
const b=k<0?{p:M.pts[0],d:0}:busPos(d,k,now);e.style.transform=`translate(${b.p[0]}px,${b.p[1]}px)`;lead=Math.max(lead,b.d)});have.forEach(e=>e.remove());
const pr=$('#prog');if(pr)pr.style.strokeDasharray=`${lead/M.tot*1000} 1000`}
let inX=false;const narrow=()=>matchMedia('(max-width:820px)').matches;
function syncSheet(){$('#stopInfo').classList.toggle('open',sel>=0&&tab==='map'&&view==='diag'&&inX)}
function updStopInfo(now){const d=cur(),el=$('#stopInfo');if(sel<0||sel>=d.U.length){setH(el,'<p class="hint">👆 Tap any stop on the diagram to see its next buses.</p>');syncSheet();return}
const u=d.U[sel],up=upcoming(d,u.i,now);setH(el,`<button class="x" data-close aria-label="Close">✕</button><div class="dep-h"><b>${esc(u.n)}</b><span>Next buses</span></div>`+(up.length?`<div class="deps">${up.map(x=>`<div class="dep"><span class="flap">${flap(x.t)}</span><span class="cdn" data-s="${x.a}"></span></div>`).join('')}</div>`:`<p class="hint">No more buses today. First tomorrow: ${d.trips[0][u.i]}</p>`));syncSheet()}
$('#stopInfo').addEventListener('click',e=>{if(e.target.closest('[data-close]')){sel=-1;$$('#mapbox .st').forEach(g=>g.classList.remove('sel'));updStopInfo(nowS())}});
new IntersectionObserver(es=>{inX=es[0].isIntersecting;syncSheet()}).observe($('#explore'));
$('#jump').onclick=()=>{const m=$('#mk .mk');if(!m)return;smoothTo(scrollY+m.getBoundingClientRect().top-innerHeight/2,700)};
$('#mapbox').addEventListener('click',e=>{const g=e.target.closest('.st');if(g)pick(+g.dataset.k)});$('#mapbox').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){const g=e.target.closest('.st');if(g){e.preventDefault();pick(+g.dataset.k)}}});
function pick(k){sel=k;$$('#mapbox .st').forEach(g=>g.classList.toggle('sel',+g.dataset.k===k));updStopInfo(nowS())}
$('#vseg').onclick=e=>{const b=e.target.closest('[data-v]');if(!b)return;view=b.dataset.v;$$('#vseg button').forEach(x=>x.setAttribute('aria-pressed',x===b));$('#mapbox').hidden=view!=='diag';$('#gbox').hidden=view!=='g';$('#stopInfo').hidden=view!=='diag';
if(view==='g'&&!$('#gframe').firstChild)$('#gframe').innerHTML='<iframe title="Google Map of Talagang" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://www.google.com/maps?q=Talagang,+Punjab,+Pakistan&output=embed" allowfullscreen></iframe>'};
/* ---------- timetable tab ---------- */
function drawTT(){const d=cur(),r=D.routes[ln];ct=Math.min(ct,d.trips.length-1);
let h=`<div class="meta"><b>${d.stops.length}</b> stops · <b>${d.trips.length}</b> trips · first <b>${first(d)}</b> · last <b>${last(d)}</b></div><h4 class="sh">Choose a trip — departs ${esc(norm(d.stops[0]))}</h4>
<div class="chips">${d.trips.map((t,i)=>`<button class="chip" aria-pressed="${i===ct}" data-t="${i}"><small>Trip ${i+1}</small>${t[0]}</button>`).join('')}</div>`;
if(d.note)h+=`<p class="note">ℹ ${esc(d.note)}</p>`;
h+=`<h4 class="sh">Trip ${ct+1} — stops with live countdown</h4><ol class="tl" style="--c:${r.color}">${d.stops.map((s,i)=>`<li><div class="si"><span>${esc(s)}</span><span class="live next" data-i="${i}"></span></div><span class="t">${d.trips[ct][i]}</span></li>`).join('')}</ol>
<button class="btn btn-ghost sm" id="fullBtn">${full?'Hide':'Show'} full timetable (all trips)</button>`;
if(full)h+=`<p class="meta swipe" style="margin-top:10px">Swipe sideways to see all trips →</p><div class="scroller"><table class="mx"><thead><tr><th>Stop</th>${d.trips.map((_,i)=>`<th>Trip ${i+1}</th>`).join('')}</tr></thead><tbody>${d.stops.map((s,i)=>`<tr><th scope="row">${esc(s)}</th>${d.trips.map(t=>`<td>${t[i]}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
$('#ptt').innerHTML=h}
$('#ptt').onclick=e=>{const c=e.target.closest('[data-t]');if(c){ct=+c.dataset.t;drawTT();centerChip();tick()}if(e.target.closest('#fullBtn')){full=!full;drawTT();tick()}};
function centerChip(){const ch=$('#ptt .chips'),c=ch&&ch.querySelector('[aria-pressed=true]');if(c)ch.scrollLeft=c.offsetLeft-ch.clientWidth/2+c.clientWidth/2}
function updStops(now){const d=cur();$$('#ptt .live').forEach(el=>{const r=stopLive(d,+el.dataset.i,now),k=r.c+r.t;if(el._k!==k){el._k=k;el.className='live '+r.c;el.textContent=r.t}})}
$('#lpills').onclick=e=>{const b=e.target.closest('[data-l]');if(b){ln=+b.dataset.l;dr=0;ct=0;sel=-1;drawX()}};
$('#dseg').onclick=e=>{const b=e.target.closest('[data-d]');if(b){dr=+b.dataset.d;ct=0;sel=-1;drawX()}};
$('#xtabs').onclick=e=>{const b=e.target.closest('[data-t]');if(b){tab=b.dataset.t;drawX()}};
cards.addEventListener('click',e=>{const c=e.target.closest('.lc');if(c){ln=+c.dataset.l;dr=0;ct=0;sel=-1;hl=null;tab='map';drawX();smoothTo($('#explore'))}});
/* ---------- trip planner (direct + one change) ---------- */
const names=[...new Set(ALL.flatMap(({d})=>d.stops.map(norm)))].sort((a,b)=>a.localeCompare(b)),opt=names.map(s=>`<option>${esc(s)}</option>`).join('');
const nr=matchMedia('(max-width:820px)').matches;$('#fFrom').innerHTML=`<option value="">${nr?'📍 From: select a stop…':'Select start stop…'}</option>`+opt;$('#fTo').innerHTML=`<option value="">${nr?'🏁 To: select a stop…':'Select destination…'}</option>`+opt;
$('#swap').onclick=function(){const a=$('#fFrom'),b=$('#fTo'),v=a.value;a.value=b.value;b.value=v;this.classList.toggle('r')};
const depRow=(up)=>`<div class="deps">${up.map(x=>`<div class="dep"><span class="flap">${flap(x.t)}</span><span class="cdn" data-s="${x.a}"></span></div>`).join('')}</div>`;
function plan(a,b,quiet){const res=$('#result'),now=nowS(),out=[];
if(!a||!b||a===b){setH(res,'<div class="rc"><p class="hint">Please choose two different stops.</p></div>');return}
ALL.forEach(({r,d},idx)=>{const s=d.stops.map(norm),i=s.indexOf(a),j=s.indexOf(b);if(i>-1&&j>i){const up=upcoming(d,i,now),ride=Math.round((d.S[0][j]-d.S[0][i])/60);
out.push(`<div class="rc" style="--c:${r.color}"><div class="rh"><span class="badge">${r.no}</span><div><b>Direct · ${esc(d.label)}</b><small>${j-i} stops · about ${ride} min on board</small></div></div>${up.length?depRow(up):`<p class="hint">No more buses from ${esc(a)} today. First tomorrow: ${d.trips[0][i]}</p>`}<div class="ra"><button class="btn btn-ghost sm" data-map="${D.routes.indexOf(r)},${r.directions.indexOf(d)}">🗺️ View on map</button><button class="btn btn-ghost sm" data-share>🔗 Share</button></div></div>`)}});
if(!out.length){const opts=[];ALL.forEach(A=>ALL.forEach(B=>{if(A.d===B.d)return;const sA=A.d.stops.map(norm),sB=B.d.stops.map(norm),i=sA.indexOf(a),j=sB.indexOf(b);if(i<0||j<0)return;
sA.forEach((c,ic)=>{const m=sB.indexOf(c);if(ic<=i||m<0||m>=j)return;const ka=A.d.S.findIndex(s=>s[i]>=now);if(ka<0)return;const arr=A.d.S[ka][ic],kb=B.d.S.findIndex(s=>s[m]>=arr+60);if(kb<0)return;
opts.push({A,B,c,i,ic,m,j,ka,kb,end:B.d.S[kb][j],dep:A.d.S[ka][i]})})}));
const seen=new Set();opts.sort((x,y)=>x.end-y.end).filter(o=>{const k=o.A.d.label+o.B.d.label+o.c;if(seen.has(k))return false;seen.add(k);return true}).slice(0,2).forEach(o=>{const tA=o.A.d.trips[o.ka],tB=o.B.d.trips[o.kb];
out.push(`<div class="rc" style="--c:#B7791F"><div class="rh"><span class="badge">⇄</span><div><b>One change at ${esc(o.c)}</b><small>Total about ${human(o.end-o.dep)} · arrive ${fmtT(o.end)}</small></div></div><div class="tn"><span>1️⃣ <b>Route ${o.A.r.no}</b> (${esc(o.A.d.label)}) — depart <b>${tA[o.i]}</b>, arrive ${tA[o.ic]}</span><span>2️⃣ <b>Route ${o.B.r.no}</b> (${esc(o.B.d.label)}) — depart <b>${tB[o.m]}</b>, arrive ${tB[o.j]}</span></div><p class="hint" style="margin-top:8px">Based on timetable times; allow a little extra time to change buses.</p><div class="ra"><button class="btn btn-ghost sm" data-share>🔗 Share</button></div></div>`)})}
setH(res,out.length?out.join(''):`<div class="rc"><p class="hint">No bus connection found from ${esc(a)} to ${esc(b)} in the available timetable.</p></div>`);
if(!quiet)res.scrollIntoView({behavior:reduce?'auto':'smooth',block:'nearest'});hl={a,b};if(!quiet&&out.length)saveRecent(a,b)}
const rec=()=>{try{return JSON.parse(store.get('tgb-recent')||'[]').filter(x=>names.includes(x[0])&&names.includes(x[1]))}catch(e){return[]}};
function drawRecent(){const r=rec();setH($('#recent'),r.length?'<span class="rl2">Recent</span>'+r.map((x,i)=>`<button data-r="${i}">${esc(x[0])} → ${esc(x[1])}</button>`).join(''):'')}
function saveRecent(a,b){const r=rec().filter(x=>!(x[0]===a&&x[1]===b));r.unshift([a,b]);store.set('tgb-recent',JSON.stringify(r.slice(0,3)));drawRecent()}
$('#recent').addEventListener('click',e=>{const b=e.target.closest('[data-r]');if(!b)return;const x=rec()[+b.dataset.r];$('#fFrom').value=x[0];$('#fTo').value=x[1];plan(x[0],x[1])});drawRecent();
$('#fGo').onclick=()=>plan($('#fFrom').value,$('#fTo').value);
$('#result').addEventListener('click',e=>{const m=e.target.closest('[data-map]');if(m){const[l,d]=m.dataset.map.split(',').map(Number);ln=l;dr=d;tab='map';sel=-1;hl={l,d,a:$('#fFrom').value,b:$('#fTo').value};drawX();smoothTo($('#explore'))}
if(e.target.closest('[data-share]')){const u=location.origin+location.pathname+'?from='+encodeURIComponent($('#fFrom').value)+'&to='+encodeURIComponent($('#fTo').value);const t=e.target.closest('[data-share]');
if(navigator.share)navigator.share({title:'Talagang Green Bus',url:u}).catch(()=>{});else if(navigator.clipboard){navigator.clipboard.writeText(u).then(()=>{t.textContent='✅ Link copied';setTimeout(()=>t.textContent='🔗 Share',1800)}).catch(()=>{})}}});
(()=>{const q=new URLSearchParams(location.search),a=q.get('from'),b=q.get('to');if(a&&b&&names.includes(a)&&names.includes(b)){$('#fFrom').value=a;$('#fTo').value=b;plan(a,b,true)}})();
/* ---------- tick ---------- */
function tick(){const now=nowS();updStatus(now);updCards(now);if(tab==='map'){updMap(now);updStopInfo(now)}else{updStops(now);syncSheet()}
$$('.cdn').forEach(el=>{const df=+el.dataset.s-now;el.textContent=df<=-20?'departed':df<=60?'now':'in '+human(df)})}
/* ---------- premium scrolling & effects ---------- */
let sid=0;function smoothTo(el,dur=950){const y=typeof el==='number'?el:Math.max(0,el.getBoundingClientRect().top+scrollY-70),y0=scrollY,id=++sid;if(reduce){scrollTo(0,y);return}
const t0=performance.now(),ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;(function f(n){if(id!==sid)return;const p=Math.min(1,(n-t0)/dur);scrollTo(0,y0+(y-y0)*ease(p));if(p<1)requestAnimationFrame(f)})(t0)}
['wheel','touchstart'].forEach(ev=>addEventListener(ev,()=>{sid++},{passive:true}));
document.addEventListener('click',e=>{const a=e.target.closest('a[href^="#"]');if(!a)return;const id=a.getAttribute('href').slice(1),t=id==='home'?0:document.getElementById(id);if(t===null)return;e.preventDefault();smoothTo(t||0);history.replaceState(null,'','#'+id)});
$('#top').onclick=()=>smoothTo(0,800);
document.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&navigator.vibrate&&e.target.closest('.btn,.chip,.lp,.seg button,.seg2 button,.xtabs button,.bnav a,.st,.lc,.swap'))navigator.vibrate(8);const b=e.target.closest('.btn');if(!b)return;const r=b.getBoundingClientRect(),s=document.createElement('span'),z=Math.max(r.width,r.height)*2;s.className='rip';s.style.cssText=`width:${z}px;height:${z}px;left:${e.clientX-r.left-z/2}px;top:${e.clientY-r.top-z/2}px`;b.appendChild(s);setTimeout(()=>s.remove(),650)});
const hero=$('#home');
if(fine&&!reduce){hero.addEventListener('pointermove',e=>{const r=hero.getBoundingClientRect();hero.style.setProperty('--mx',(e.clientX-r.left)+'px');hero.style.setProperty('--my',(e.clientY-r.top)+'px')});
cards.addEventListener('pointermove',e=>{const c=e.target.closest('.lc');if(!c||e.pointerType!=='mouse')return;const r=c.getBoundingClientRect();c.style.setProperty('--rx',(-((e.clientY-r.top)/r.height-.5)*7)+'deg');c.style.setProperty('--ry',(((e.clientX-r.left)/r.width-.5)*9)+'deg')});
cards.addEventListener('pointerout',e=>{const c=e.target.closest('.lc');if(c){c.style.setProperty('--rx','0deg');c.style.setProperty('--ry','0deg')}});
$$('.btn-primary,.ib').forEach(b=>{b.addEventListener('pointermove',e=>{const r=b.getBoundingClientRect();b.style.translate=((e.clientX-r.left-r.width/2)*.15)+'px '+((e.clientY-r.top-r.height/2)*.25)+'px'});b.addEventListener('pointerleave',()=>b.style.translate='')})}
/* nav + spy */
const hd=$('#header'),ind=$('.ind'),links=$$('.nav a'),bl=$$('.bnav a');
function moveInd(id){const a=links.find(l=>l.hash==='#'+id);bl.forEach(l=>l.classList.toggle('on',l.hash==='#'+id));links.forEach(l=>l.classList.toggle('on',l===a));if(!a){ind.style.width=0;return}ind.style.width=a.offsetWidth+'px';ind.style.transform=`translateX(${a.offsetLeft}px)`}
const spy=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)moveInd(e.target.id==='home'||e.target.id==='plan'?'plan':e.target.id)}),{rootMargin:'-40% 0px -55% 0px'});['home','lines','explore','info'].forEach(id=>spy.observe(document.getElementById(id)));
/* scroll road bus */
const rb=$('#rbus'),rs=$('#roadSec'),bub=$('#bubble'),bm=$('#bmsg'),prog=$('#progress');
const BM=[[0,.06,'🚏 Waiting at the stop…'],[.06,.22,'🚌 Departed — on the way!'],[.22,.52,'🌿 Cruising on clean electric power'],[.52,.84,'📍 Approaching the next stop'],[.84,2,'✅ Arrived — thank you for riding green!']];let goT,msgNow='';
function bus(){if(reduce)return;const r=rs.getBoundingClientRect(),h=innerHeight,p=Math.min(1,Math.max(0,(h-r.top)/(h+r.height))),W=rs.clientWidth,bw=rb.clientWidth,x=p*(W-bw);rb.style.transform=`translateX(${x}px)`;
const t=BM.find(b=>p>=b[0]&&p<b[1])[2];if(t!==msgNow){msgNow=t;bm.textContent=t;bub.classList.remove('swap');void bub.offsetWidth;bub.classList.add('swap')}
const w=bub.offsetWidth,bx=Math.min(W-w-8,Math.max(8,x+bw/2-w/2));bub.style.transform=`translateX(${bx}px)`;bub.style.setProperty('--ax',(x+bw/2-bx)+'px')}
let ly=0;const bn=$('.bnav');
const onScroll=()=>{const y=scrollY,mx=document.documentElement.scrollHeight-innerHeight;if(Math.abs(y-ly)>8){bn.classList.toggle('hide',y>ly&&y>300&&y<mx-60);ly=y}hd.classList.toggle('scrolled',y>20);$('#top').classList.toggle('show',y>700);prog.style.transform=`scaleX(${mx>0?y/mx:0})`;if(y<1000)hero.style.setProperty('--py',y);bus();
rb.classList.add('go');rs.classList.add('go');clearTimeout(goT);goT=setTimeout(()=>{rb.classList.remove('go');rs.classList.remove('go')},180)};
$$('.feat article,#faq details').forEach((el,i)=>el.style.setProperty('--d',(i%4)*.08+'s'));
const io=new IntersectionObserver(es=>es.forEach(e=>{if(!e.isIntersecting)return;const el=e.target;el.classList.add('in');io.unobserve(el);if(el.matches('.lc'))setTimeout(()=>el.classList.remove('rv','in'),1500)}),{threshold:.1});$$('.rv').forEach(el=>io.observe(el));
let wasMode=null;addEventListener('resize',()=>{onScroll();const cw=$('#mapbox').clientWidth;if(tab==='map'&&cw>0){const m=modeOf(cw);if(wasMode!==null&&m!==wasMode){drawMap();tick()}wasMode=m}moveInd(((links.find(l=>l.classList.contains('on'))||{}).hash||'').slice(1))});
addEventListener('scroll',onScroll,{passive:true});
drawX();wasMode=modeOf($('#mapbox').clientWidth);setInterval(()=>{if(!document.hidden)tick()},1000);onScroll();
addEventListener('load',()=>setTimeout(()=>{const l=$('#loader');l.classList.add('hide');setTimeout(()=>l.remove(),700)},reduce?0:(narrow()?250:600)));
})();
