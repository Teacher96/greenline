(async()=>{
/* ---- live timetable: timetable.json is refreshed automatically by GitHub; the copy built into this page is the safety net ---- */
const OKT=/^\d{2}:\d{2} (AM|PM)$/;
const validTT=d=>{try{return !!d&&Array.isArray(d.routes)&&d.routes.length>=1&&d.routes.every(r=>Array.isArray(r.directions)&&r.directions.length===2&&r.directions.every(x=>Array.isArray(x.stops)&&x.stops.length>=2&&Array.isArray(x.trips)&&x.trips.length>=1&&x.trips.every(t=>Array.isArray(t)&&t.length===x.stops.length&&t.every(s=>OKT.test(s)))))}catch(e){return false}};
let ttUpdated='';
try{const ac=new AbortController(),to=setTimeout(()=>ac.abort(),5000);const r=await fetch('timetable.json?v='+Date.now(),{cache:'no-store',signal:ac.signal});clearTimeout(to);
if(r.ok){const j=await r.json();if(validTT(j)){window.GREEN_BUS=j;ttUpdated=j.updated||''}else console.warn('[timetable] file looks invalid — using built-in timetable')}}catch(e){console.warn('[timetable] could not load timetable.json — using built-in timetable')}
const D=window.GREEN_BUS,$=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const reduce=matchMedia('(prefers-reduced-motion:reduce)').matches,fine=matchMedia('(hover:hover)').matches;
const narrow=()=>matchMedia('(max-width:820px)').matches;
const store={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}};
const pad=n=>String(n).padStart(2,'0');
const mins=t=>{const m=/(\d+):(\d+)\s*(AM|PM)/i.exec(t);return (m[1]%12+(/PM/i.test(m[3])?12:0))*60+ +m[2]};
const fmtT=s=>{const m=Math.round(s/60),h=Math.floor(m/60)%24;return `${pad(h%12||12)}:${pad(m%60)} ${h<12?'AM':'PM'}`};
const first=d=>d.trips[0][0],last=d=>d.trips[d.trips.length-1][0];
/* ---------- stop names: canonical English + Urdu ---------- */
const UR={'nakka kahout':'ناکہ کہوٹ','kalma chowk talagang':'کلمہ چوک تلہ گنگ','chabeel/ dhok jhamal':'چھبیل / ڈھوک جھمال','mudhwal town/ attock pump':'مڈھوال ٹاؤن / اٹک پمپ','nadra office talagang':'نادرا آفس تلہ گنگ','gbs talagang':'جی بی ایس تلہ گنگ','fatima jinnah road':'فاطمہ جناح روڈ','mundial chowk/ tehsil office':'منڈیال چوک / تحصیل آفس','city hospital':'سٹی ہسپتال','chinji chowk':'چنجی چوک','old bus stand talagang':'پرانا بس اسٹینڈ تلہ گنگ','siddiq akbar chowk/ jahaz chowk':'صدیق اکبر چوک / جہاز چوک','al-mumtaz hospital/ ghara town':'الممتاز ہسپتال / گھرا ٹاؤن','bypass chowk talagang':'بائی پاس چوک تلہ گنگ','judicial complex morr':'جوڈیشل کمپلیکس موڑ','akwal':'اکوال','dhok shataal':'ڈھوک شاتال','gulshan barwal':'گلشن بروال','dhoke gujral':'ڈھوک گجرال','dhoke awan':'ڈھوک اعوان','saghar morr':'ساغر موڑ','sangwala':'سنگوالہ','misrial morr':'مصریال موڑ','budhial':'بدھیال','dhoke muniyan':'ڈھوک منیاں','girls college, tamman':'گرلز کالج، ٹمن','rhc tamman':'آر ایچ سی ٹمن','tamman':'ٹمن','nurpur morr':'نورپور موڑ','khuiyan':'کھوئیاں','gulshan saadat':'گلشن سادات','multan khurd':'ملتان خورد','madrissah zahoor ul islam':'مدرسہ ظہور الاسلام','chak gharkial':'چک گھرکیال','bilal abad':'بلال آباد','saghar':'ساغر','bait ul islam madrissah':'مدرسہ بیت الاسلام','dhok hum/ dhok baza':'ڈھوک ہم / ڈھوک بازہ','dhoke phulari':'ڈھوک پھلاری','dhoke faqira':'ڈھوک فقیرہ','bidhar wanhar':'بدھر وانہار','dhulli morr':'ڈھلی موڑ','dhok sher dastal':'ڈھوک شیر دستال','tamman morr':'ٹمن موڑ','mial':'میال','latti':'لٹی','tarhadda':'ترہڈہ','talagang':'تلہ گنگ','bypass chowk':'بائی پاس چوک'};
const norm=s=>s.replace(/\s+(up|down)$/i,'').trim(),ck=s=>norm(s).toLowerCase().replace('dastaal','dastal');
const CAN={};D.routes.forEach(r=>r.directions.forEach(d=>d.stops.forEach(s=>{const k=ck(s),n=norm(s),c=x=>(x.match(/[A-Z]/g)||[]).length;if(!CAN[k]||c(n)>c(CAN[k]))CAN[k]=n})));
const cn=s=>CAN[ck(s)]||norm(s);
D.routes.forEach(r=>r.directions.forEach(d=>{d.S=d.trips.map(t=>t.map(x=>mins(x)*60));d.U=d.stops.map((s,i)=>({n:cn(s),i})).filter((x,k,a)=>!k||x.n!==a[k-1].n)}));
const ALL=D.routes.flatMap(r=>r.directions.map(d=>({r,d})));
/* ---------- language ---------- */
const qp=new URLSearchParams(location.search);
let lang=['en','ur'].includes(qp.get('lang'))?qp.get('lang'):(store.get('tgb-lang')||((navigator.language||'').toLowerCase().startsWith('ur')?'ur':'en'));
const trn=s=>{const n=norm(s);return lang==='ur'?(UR[ck(n)]||n):(CAN[ck(n)]||n)},rawS=s=>lang==='ur'?trn(s):s;
const dirLabel=d=>lang==='ur'?`${trn(d.from)} سے ${trn(d.to)}`:d.label;
const routeName=r=>dirLabel(r.directions[0]);
const partOf=t=>{const m=/(\d+):(\d+)\s*(AM|PM)/i.exec(t),h=(m[1]%12)+(/PM/i.test(m[3])?12:0);return h<5?'رات':h<12?'صبح':h<16?'دوپہر':h<20?'شام':'رات'};
const tf=t=>lang==='ur'?`${t.slice(0,5)} ${partOf(t)}`:t;
const fmtS=s=>tf(fmtT(s));
const flap=t=>[...t].map((c,i)=>`<i style="--i:${i}">${c}</i>`).join('');
const flapT=t=>lang==='ur'?`<span class="bt">${tf(t)}</span>`:`<span class="flap">${flap(t.slice(0,5))}</span><span class="ap">${t.slice(6)}</span>`;
const E={
step1:'Choose a route',step2:'Choose direction',dFrom:'From',dTo:'To',
ttUpd:d=>`Timetable updated: ${d}`,
cFirst:x=>'First bus '+x,cLast:x=>'Last bus '+x,aBig:'Aa',aNorm:'Aa',
skip:'Skip to content',brand:'TALAGANG <b>GREEN BUS</b>',nPlan:'Plan',nLines:'Lines',nExplore:'Map & Timetable',nInfo:'Info',nFb:'Feedback',bPlan:'Plan',bLines:'Lines',bMap:'Map',bInfo:'Info',bFb:'Feedback',
aTheme:'Toggle dark mode',aFs:'Change text size',aLang:'Switch to Urdu',aHome:'Talagang Green Bus home',aNav:'Main',aQuick:'Quick navigation',aTop:'Back to top',aSwap:'Swap start and destination',aMail:'Email',aWa:'WhatsApp',aCall:'Call',
eyebrow:'Electric public transport · Talagang, Punjab',h1a:'Moving Talagang Towards a',h1b:'Greener Future.',lead:"Explore Talagang's Electric Green Bus Service. Find routes, stops, and schedules — all in one place.",
pTitle:'Plan your trip',lFrom:'From',lTo:'To',find:'Find buses',phFrom:()=>narrow()?'📍 From: select a stop…':'Select start stop…',phTo:()=>narrow()?'🏁 To: select a stop…':'Select destination…',recent:'Recent',
kLines:'3 routes · 6 directions',hLines:'Green Bus Lines',sLines:'Pick a line to open its animated map and full timetable.',
kExplore:'Interactive',hExplore:'Map & Timetable',tabMap:'🗺️ Live map',tabTT:'🕐 Timetable',vDiag:'Route diagram',vG:'Google Map of Talagang',jump:'🚌 Jump to bus',
gnote:'This is Google Maps for the Talagang area. Individual bus-stop pins are not plotted because the official route data does not include stop coordinates.',gopen:'Open in Google Maps ↗',
rb0:'🚏 Waiting at the stop…',rb1:'🚌 Departed — on the way!',rb2:'🌿 Cruising on clean electric power',rb3:'📍 Approaching the next stop',rb4:'✅ Arrived — thank you for riding green!',
kAbout:'About the service',hAbout:'A Smarter, Cleaner Way to Travel.',sAbout:'Electric buses bring modern, quieter and cleaner public transport to everyday journeys.',
f1t:'Cleaner air',f1d:'No tailpipe emissions on the road.',f2t:'Sustainable',f2d:'Shared transport, lighter footprint.',f3t:'Convenient',f3d:'Fixed routes and stops.',f4t:'Modern',f4d:'Quiet, smooth electric rides.',
kFaq:'Good to know',hFaq:'Quick answers',q1:'Where does the information come from?',a1:'Route names, stops and timings come from the official Punjab e-Transit route planner. This site adds no data of its own.',
q2:'Is this live bus tracking?',a2:'No. Countdowns and bus positions are calculated from the published timetable and Pakistan time. A delayed bus will not show as delayed.',
q3:'Do buses run both ways?',a3:'Yes. Each of the three routes has an outward and a return direction.',q4:'Why is there no pin for each stop on Google Maps?',a4:'The official route data lists stop names and times but not coordinates, so stops are shown in the route diagram instead.',
kFb:'Your voice matters',hFb:'How was your experience?',sFb:'Tell us what you think of this website. Your feedback helps us make it better for everyone in Talagang.',fbRate:'Rate us — tap a bus',fbTap:'Tap a bus below: 1 bus = poor, 5 buses = excellent',e5:'Please tap a bus first to give your rating.',fbLike:'What did you like?',fbMsg:'Your message',fbMsgPh:'What did you like? What can we improve?',fbName:'Name (optional)',fbEmail:'Email (optional — so we can reply)',fbSendT:'Send feedback',fbMailAlt:'Prefer your email app? Send from there',fbPriv:'Your feedback is sent privately to the website owner.',fbDoneT:'Thank you!',fbDoneD:'Your feedback has been sent. Have a green journey! 🌿',fbAgain:'Send another',
rl1:'Poor',rl2:'Okay',rl3:'Good',rl4:'Very good',rl5:'Excellent',tg1:'Easy to use',tg2:'Accurate timings',tg3:'Looks great',tg4:'Map & routes',tg5:'Urdu language',tg6:'Needs improvement',
fp0:'Waiting at the stop',fp1:'Departed',fp2:'On the way',fp3:'Almost there',fp4:'Ready to send!',e1:'Please write a short message.',e2:'Please enter a valid email or leave it empty.',e3:'Could not send right now. Please try again, or use your email app.',e4:'Please wait a minute before sending again.',sending:'Sending…',
fDesc:'An independent public information website for the electric Green Bus service in Talagang. Not an official government website.',fContact:'Contact',fSrc:'Official Punjab e-Transit route planner ↗',fCopy:'Talagang Green Bus',fCredit:'Designed & Developed by <b>Mati</b>',
title:'Talagang Green Bus | Electric Bus Routes, Stops, Timings & Live Schedule',desc:'Talagang Green Bus (Electric Bus): plan your trip, see route maps, stops and timings for Nakka Kahout–Bypass Chowk, Talagang–Multan Khurd and Talagang–Tarhadda.',
lt1:'under a minute',mn:m=>`${m} min`,hm:(h,r)=>`${h} h ${r} min`,inH:s=>'in '+human(s),agoH:s=>(s<60?'under a minute':Math.floor(s/60)+' min')+' ago',
stRun:n=>`${n} bus${n>1?'es':''} on the road now`,stNext:(a,tm,w)=>`Next departure: ${a} · ${tm} (${w})`,stEnd:"Today's scheduled service has ended",
facts1:(a,b)=>`${a} / ${b} stops`,facts2:(a,b)=>`${a} / ${b} trips`,cardAria:n=>`Open ${n} map and timetable`,
clRun:n=>`${n} ${n>1?'buses':'bus'} running`,clNext:w=>`next ${w}`,clEnd:'service ended',
sDone:f=>`Last bus has passed · first tomorrow ${f}`,sDep:'Departing now',sArr:'Arriving now',sNear:(w,p)=>`Bus on the way · arrives ${w}${p}`,sNextD:(w,tm,p)=>`Next bus departs ${w} · ${tm}${p}`,sNextA:(w,tm,p)=>`Next bus arrives ${w} · ${tm}${p}`,sPrev:a=>` · last bus ${a}`,
mArr:(k,x)=>`✅ Trip ${k} is arriving at ${x}`,mDep:(k,x,y)=>`🚀 Trip ${k} has <b>departed ${x}</b> — on its way to ${y}`,mLeft:(k,x,a,y,w)=>`🚌 Trip ${k} left ${x} ${a} — <b>on the way to ${y}</b>, arriving ${w}`,mArrived:(k,x,tm)=>`✅ Trip ${k} arrived at ${x} at ${tm}`,mNext:(k,x,tm,w)=>`🚏 Next bus (Trip ${k}) departs ${x} at ${tm} — ${w}`,mEnd:f=>`🌙 Today's scheduled service has ended. First bus tomorrow: ${f}`,
etaA:x=>`Arrives at ${x} in`,etaD:x=>`Next departure from ${x} in`,etaE:'Service ended',clock:'Pakistan time ',
hint:'👆 Tap any stop on the diagram to see its next buses.',nextBuses:'Next buses',noMore:f=>`No more buses today. First tomorrow: ${f}`,close:'Close',stopAria:(n,k,t)=>`${n}, stop ${k} of ${t}`,svgAria:l=>`Route diagram for ${l}`,board:'BOARD',alight:'GET OFF',
ttMeta:(s,t,f,l)=>`<b>${s}</b> stops · <b>${t}</b> trips · first <b>${f}</b> · last <b>${l}</b>`,ttChoose:x=>`Choose a trip — departs ${x}`,trip:n=>`Trip ${n}`,ttStops:n=>`Trip ${n} — stops with live countdown`,full:'Show full timetable (all trips)',fullH:'Hide full timetable (all trips)',swipe:'Swipe sideways to see all trips →',stopH:'Stop',note5:'The official page lists Tarhadda twice and shows extra columns (Trip 9–16) containing only Tarhadda times. Here, each trip shows its Tarhadda arrival time.',
direct:l=>`Direct · ${l}`,pride:(n,m)=>`${n} stops · about ${m} min on board`,pnone:(a,f)=>`No more buses from ${a} today. First tomorrow: ${f}`,vmap:'🗺️ View on map',share:'🔗 Share',copied:'✅ Link copied',
chg:c=>`One change at ${c}`,chgT:(h,tm)=>`Total about ${h} · arrive ${tm}`,chgS:(n,l,d,a)=>`<b>Route ${n}</b> (${l}) — depart <b>${d}</b>, arrive ${a}`,chgH:'Based on timetable times; allow a little extra time to change buses.',
pNo:(a,b)=>`No bus connection found from ${a} to ${b} in the available timetable.`,pTwo:'Please choose two different stops.',cdPast:'departed',cdNow:'now'},
U={
step1:'اپنا روٹ چنیں',step2:'کس طرف جانا ہے؟',dFrom:'کہاں سے',dTo:'کہاں تک',
ttUpd:d=>`اوقات آخری بار بدلے: ${d}`,
cFirst:x=>`پہلی بس ${x}`,cLast:x=>`آخری بس ${x}`,aBig:'بڑا',aNorm:'عام',
skip:'اصل صفحے پر جائیں',brand:'تلہ گنگ <b>گرین بس</b>',nPlan:'بس تلاش کریں',nLines:'روٹ',nExplore:'اوقات اور نقشہ',nInfo:'معلومات',nFb:'آپ کی رائے',bPlan:'تلاش',bLines:'روٹ',bMap:'اوقات',bInfo:'معلومات',bFb:'رائے',
aTheme:'رنگ بدلیں',aFs:'لکھائی کا سائز بدلیں',aLang:'انگریزی',aHome:'پہلا صفحہ',aNav:'مینو',aQuick:'جلدی راستہ',aTop:'اوپر جائیں',aSwap:'جگہیں بدلیں',aMail:'ای میل',aWa:'واٹس ایپ',aCall:'فون کریں',
eyebrow:'بجلی سے چلنے والی بسیں · تلہ گنگ',h1a:'تلہ گنگ کو',h1b:'سرسبز مستقبل کی طرف لے چلیں۔',lead:'تلہ گنگ کی بجلی والی گرین بس کے روٹ، اسٹاپ اور اوقات — سب کچھ ایک ہی جگہ۔',
pTitle:'آپ کو کہاں جانا ہے؟',lFrom:'کہاں سے',lTo:'کہاں تک',find:'بس دیکھیں',phFrom:'📍 کہاں سے چلنا ہے؟ اسٹاپ چنیں',phTo:'🏁 کہاں جانا ہے؟ اسٹاپ چنیں',recent:'پچھلی تلاش',
kLines:'تین روٹ',hLines:'ہماری بس سروس',sLines:'اپنا روٹ چنیں اور اس کے اوقات دیکھیں۔',
kExplore:'اوقات',hExplore:'بسوں کے اوقات اور نقشہ',tabMap:'🗺️ نقشہ',tabTT:'🕐 اوقات',vDiag:'راستے کا نقشہ',vG:'گوگل نقشہ',jump:'🚌 بس کی جگہ',
gnote:'یہ تلہ گنگ کا گوگل نقشہ ہے۔',gopen:'گوگل میپ کھولیں ↗',
rb0:'🚏 اسٹاپ پر انتظار…',rb1:'🚌 بس چل پڑی!',rb2:'🌿 صاف ستھرا سفر جاری ہے',rb3:'📍 اگلا اسٹاپ آنے والا ہے',rb4:'✅ منزل آ گئی — شکریہ!',
kAbout:'ہمارے بارے میں',hAbout:'سفر کا آسان اور صاف طریقہ',sAbout:'بجلی والی بسیں دھوئیں اور شور کے بغیر چلتی ہیں۔ یہ روزانہ کے سفر کا صاف اور آرام دہ ذریعہ ہیں۔',
f1t:'صاف ہوا',f1d:'دھواں نہیں۔',f2t:'ماحول دوست',f2d:'کم نقصان۔',f3t:'آسان',f3d:'مقررہ روٹ۔',f4t:'آرام دہ',f4d:'خاموش سفر۔',
kFaq:'کچھ باتیں',hFaq:'آپ کے سوالوں کے جواب',q1:'یہ معلومات کہاں سے لی گئی ہیں؟',a1:'یہ سب معلومات پنجاب کی سرکاری ای ٹرانزٹ ویب سائٹ سے لی گئی ہیں۔ ہم نے اپنی طرف سے کچھ شامل نہیں کیا۔',
q2:'کیا یہ بس کی اصل جگہ دکھاتی ہے؟',a2:'نہیں۔ بس کا باقی وقت مقررہ اوقات کے حساب سے بتایا جاتا ہے۔ اگر بس دیر سے چلے تو یہاں پتا نہیں چلے گا۔',
q3:'کیا بس واپس بھی آتی ہے؟',a3:'جی ہاں۔ ہر روٹ پر بس جاتی بھی ہے اور واپس بھی آتی ہے۔',q4:'گوگل نقشے پر ہر اسٹاپ کیوں نہیں؟',a4:'سرکاری معلومات میں اسٹاپ کی جگہ شامل نہیں، اس لیے اسٹاپ راستے کے نقشے میں دکھائے گئے ہیں۔',
kFb:'آپ کی رائے',hFb:'ویب سائٹ کیسی لگی؟',sFb:'ہمیں بتائیں کہ یہ ویب سائٹ آپ کو کیسی لگی۔ آپ کی رائے سے ہم اسے اور بہتر بنائیں گے۔',fbRate:'ہمیں ریٹنگ دیں — بس پر ٹیپ کریں',fbTap:'نیچے بس پر ٹیپ کریں: 1 بس = کم، 5 بسیں = بہت اچھا',e5:'پہلے کسی بس پر ٹیپ کر کے ریٹنگ دیں۔',fbLike:'کیا پسند آیا؟',fbMsg:'اپنی بات لکھیں',fbMsgPh:'یہاں لکھیں…',fbName:'نام (چاہیں تو)',fbEmail:'ای میل (چاہیں تو)',fbSendT:'رائے بھیجیں',fbMailAlt:'ای میل ایپ سے بھیجیں',fbPriv:'آپ کی رائے صرف ہمیں ملتی ہے۔',fbDoneT:'شکریہ!',fbDoneD:'آپ کی رائے ہمیں مل گئی ہے۔ اللہ آپ کا سفر آسان کرے! 🌿',fbAgain:'ایک اور رائے لکھیں',
rl1:'بہت برا',rl2:'ٹھیک ٹھاک',rl3:'اچھا',rl4:'بہت اچھا',rl5:'بہت ہی اچھا',tg1:'استعمال میں آسان',tg2:'ٹھیک اوقات',tg3:'خوبصورت',tg4:'نقشہ اور روٹ',tg5:'اردو زبان',tg6:'بہتری چاہیے',
fp0:'شروع کریں',fp1:'چل پڑے',fp2:'راستے میں',fp3:'بس پہنچنے والے ہیں',fp4:'اب بھیج دیں!',e1:'پہلے اپنی بات لکھیں۔',e2:'ای میل ٹھیک نہیں ہے۔',e3:'ابھی رائے نہیں جا سکی۔ دوبارہ کوشش کریں یا ای میل ایپ سے بھیجیں۔',e4:'ایک منٹ بعد دوبارہ کوشش کریں۔',sending:'بھیج رہے ہیں…',
fDesc:'تلہ گنگ کی بجلی والی گرین بس کے روٹ، اسٹاپ اور اوقات کی ایک عوامی معلوماتی ویب سائٹ۔ یہ سرکاری ویب سائٹ نہیں ہے۔',fContact:'رابطہ',fSrc:'سرکاری ویب سائٹ دیکھیں ↗',fCopy:'تلہ گنگ گرین بس',fCredit:'ڈیزائن اور ڈیولپمنٹ: <b>Mati</b>',
title:'تلہ گنگ گرین بس | بجلی والی بسوں کے روٹ، اسٹاپ اور اوقات',desc:'تلہ گنگ گرین بس: اپنا سفر دیکھیں۔ ناکہ کہوٹ سے بائی پاس چوک، تلہ گنگ سے ملتان خورد اور تلہ گنگ سے ترہڈہ کے روٹ، اسٹاپ اور اوقات۔',
lt1:'ایک منٹ سے کم',mn:m=>`${m} منٹ`,hm:(h,r)=>r?`${h} گھنٹے ${r} منٹ`:`${h} گھنٹے`,inH:s=>s<60?'ایک منٹ سے بھی کم میں':human(s)+' میں',agoH:s=>s<60?'ابھی':Math.floor(s/60)+' منٹ پہلے',
stRun:n=>n>1?`اس وقت ${n} بسیں چل رہی ہیں`:'اس وقت 1 بس چل رہی ہے',stNext:(a,tm,w)=>`اگلی بس: ${a} سے ${tm} (${w})`,stEnd:'آج کی بسیں ختم ہو چکی ہیں',
facts1:(a,b)=>`${a} اسٹاپ`,facts2:(a,b)=>`${a} بسیں`,cardAria:n=>`${n} کے اوقات اور نقشہ کھولیں`,
clRun:n=>n>1?`${n} بسیں چل رہی ہیں`:'1 بس چل رہی ہے',clNext:w=>`اگلی بس ${w}`,clEnd:'آج کی بسیں ختم',
sDone:f=>`آج کی آخری بس جا چکی۔ کل پہلی بس ${f}`,sDep:'ابھی چل رہی ہے',sArr:'ابھی پہنچ رہی ہے',sNear:(w,p)=>`بس آ رہی ہے · ${w} پہنچے گی${p}`,sNextD:(w,tm,p)=>`اگلی بس ${w} چلے گی · ${tm}${p}`,sNextA:(w,tm,p)=>`اگلی بس ${w} پہنچے گی · ${tm}${p}`,sPrev:a=>` · پچھلی بس ${a} گئی`,
mArr:(k,x)=>`✅ بس ${k} ${x} پر پہنچ رہی ہے`,mDep:(k,x,y)=>`🚀 بس ${k} ${x} سے چل پڑی — ${y} کی طرف جا رہی ہے`,mLeft:(k,x,a,y,w)=>`🚌 بس ${k} ${x} سے ${a} چلی — اب ${y} کی طرف ہے، ${w} پہنچے گی`,mArrived:(k,x,tm)=>`✅ بس ${k} ${tm} پر ${x} پہنچ گئی`,mNext:(k,x,tm,w)=>`🚏 اگلی بس ${x} سے ${tm} پر چلے گی — ${w}`,mEnd:f=>`🌙 آج کی بسیں ختم۔ کل پہلی بس ${f} پر ملے گی`,
etaA:x=>`${x} پہنچنے میں باقی`,etaD:x=>`${x} سے اگلی بس چلنے میں باقی`,etaE:'آج کی بسیں ختم',clock:'وقت ',
hint:'👆 کسی اسٹاپ پر انگلی رکھیں، اگلی بسیں دیکھیں۔',nextBuses:'اگلی بسیں',noMore:f=>`آج مزید بس نہیں۔ کل پہلی بس: ${f}`,close:'بند',stopAria:(n,k,t)=>`${n}، اسٹاپ ${k} از ${t}`,svgAria:l=>`${l} کا نقشہ`,board:'یہاں چڑھیں',alight:'یہاں اتریں',
ttMeta:(s,t,f,l)=>`<b>${s}</b> اسٹاپ · <b>${t}</b> بسیں · پہلی <b>${f}</b> · آخری <b>${l}</b>`,ttChoose:x=>`بس چنیں — ${x} سے چلنے کا وقت`,trip:n=>`بس ${n}`,ttStops:n=>`بس ${n} — ہر اسٹاپ کا وقت`,full:'سارے اوقات دیکھیں',fullH:'سارے اوقات چھپائیں',swipe:'← باقی بسیں دیکھنے کے لیے سائیڈ پر کھینچیں',stopH:'اسٹاپ',note5:'سرکاری صفحے پر ترہڈہ دو بار لکھا ہے۔ یہاں ہر بس کے ترہڈہ پہنچنے کا وقت دکھایا گیا ہے۔',
direct:l=>`سیدھی بس · ${l}`,pride:(n,m)=>`${n} اسٹاپ · سفر میں تقریباً ${m} منٹ`,pnone:(a,f)=>`آج ${a} سے مزید بس نہیں۔ کل پہلی بس: ${f}`,vmap:'🗺️ نقشے پر دیکھیں',share:'🔗 شیئر کریں',copied:'✅ لنک کاپی ہو گیا',
chg:c=>`ایک بار بس بدلنی ہوگی (${c} پر)`,chgT:(h,tm)=>`کل وقت تقریباً ${h} · پہنچنے کا وقت ${tm}`,chgS:(n,l,d,a)=>`<b>روٹ ${n}</b> کی بس (${l}) ${d} پر چلے گی، ${a} پر پہنچے گی`,chgH:'بس بدلنے کے لیے تھوڑا وقت زیادہ رکھیں۔',
pNo:(a,b)=>`${a} سے ${b} کے لیے کوئی بس نہیں ملی۔`,pTwo:'دو الگ اسٹاپ چنیں۔',cdPast:'جا چکی',cdNow:'ابھی'};
const L={en:E,ur:U};
const t=(k,...a)=>{const v=L[lang][k]!==undefined?L[lang][k]:E[k];return typeof v==='function'?v(...a):v};
const human=s=>{if(s<60)return t('lt1');const m=Math.ceil(s/60),h=Math.floor(m/60);return h?t('hm',h,m%60):t('mn',m)};
const inH=s=>t('inH',s),agoH=s=>t('agoH',s);
const TZ='Asia/Karachi',fp=new Intl.DateTimeFormat('en-GB',{timeZone:TZ,hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
const nowS=()=>{const p=fp.formatToParts(new Date()),g=x=>+p.find(y=>y.type===x).value;return g('hour')*3600+g('minute')*60+g('second')};
const hms=s=>{s=Math.max(0,Math.round(s));return `${pad(Math.floor(s/3600))}:${pad(Math.floor(s%3600/60))}:${pad(s%60)}`};
const setH=(el,h)=>{if(el&&el._h!==h){el._h=h;el.innerHTML=h}};
const active=(d,now)=>d.S.map((s,k)=>k).filter(k=>now>=d.S[k][0]&&now<=d.S[k][d.S[k].length-1]);
const upcoming=(d,i,now,n=3)=>d.S.map((s,k)=>({a:s[i],t:d.trips[k][i],k})).filter(x=>x.a>=now-20).slice(0,n);
$('#yr').textContent=new Date().getFullYear();
/* ---------- theme + text size ---------- */
const root=document.documentElement;
function setTheme(th,anim){if(anim){root.classList.add('theming');setTimeout(()=>root.classList.remove('theming'),600)}root.dataset.theme=th;$('#thBtn').textContent=th==='dark'?'☀️':'🌙';store.set('tgb-theme',th)}
setTheme(store.get('tgb-theme')||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'));
$('#thBtn').onclick=()=>setTheme(root.dataset.theme==='dark'?'light':'dark',true);
const FS=[100,112,125];let fi=+store.get('tgb-fs')||0;const setFs=()=>{root.style.setProperty('--fs',FS[fi]+'%');store.set('tgb-fs',fi);$('#fsBtn').textContent=lang==='ur'?t(fi<2?'aBig':'aNorm'):'Aa'};setFs();$('#fsBtn').onclick=()=>{fi=(fi+1)%3;setFs()};
/* ---------- static i18n ---------- */
const fmtUpd=()=>{try{return new Date(ttUpdated).toLocaleString('en-GB',{timeZone:'Asia/Karachi',day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:true})}catch(e){return''}};
function drawUpd(){const el=$('#ttUpd');if(el)el.textContent=ttUpdated&&fmtUpd()?t('ttUpd',fmtUpd()):''}
function applyStatic(){root.lang=lang;setFs();root.dir=lang==='ur'?'rtl':'ltr';
$$('[data-i]').forEach(e=>e.textContent=t(e.dataset.i));$$('[data-ih]').forEach(e=>e.innerHTML=t(e.dataset.ih));$$('[data-iph]').forEach(e=>e.placeholder=t(e.dataset.iph));$$('[data-ia]').forEach(e=>e.setAttribute('aria-label',t(e.dataset.ia)));
document.title=t('title');$('meta[name=description]').content=t('desc');$('#lgBtn').textContent=lang==='ur'?'English':'اردو'}
function drawH1(){const h=$('#h1'),a=t('h1a'),b=t('h1b');if(reduce){h.innerHTML=`${esc(a)} <span class="g">${esc(b)}</span>`;return}let i=0;const w=s=>s.split(' ').map(x=>`<span class="w" style="--i:${i++}">${esc(x)}</span>`).join(' ');h.classList.remove('split');h.innerHTML=w(a)+' <span class="g">'+w(b)+'</span>';void h.offsetWidth;h.classList.add('split')}
/* ---------- status + lines ---------- */
function updStatus(now){let run=0,nx=null;ALL.forEach(({d})=>{run+=active(d,now).length;const k=d.S.findIndex(s=>s[0]>now);if(k>-1&&(!nx||d.S[k][0]<nx.s))nx={s:d.S[k][0],d,t:d.trips[k][0]}});
setH($('#status'),run?`<i class="gd on"></i>${esc(t('stRun',run))}`:nx?`<i class="gd"></i>${esc(t('stNext',trn(nx.d.stops[0]),tf(nx.t),inH(nx.s-now)))}`:`<i class="gd"></i>${esc(t('stEnd'))}`)}
const cards=$('#cards');
function renderCards(rv){cards.innerHTML=D.routes.map((r,i)=>{const a=r.directions[0],b=r.directions[1];return `<button class="lc${rv?' rv':''}" style="--c:${r.color};--d:${i*.12}s" data-l="${i}" aria-label="${esc(t('cardAria',routeName(r)))}">
<span class="badge">${r.no}</span><h3>${esc(routeName(r))}</h3><div class="facts">${lang==='ur'?`<span>${t('cFirst',tf(fmtT(Math.min(...r.directions.map(d=>d.S[0][0])))))}</span><span>${t('cLast',tf(fmtT(Math.max(...r.directions.map(d=>d.S[d.S.length-1][0])))))}</span>`:`<span>${t('facts1',a.stops.length,b.stops.length)}</span><span>${t('facts2',a.trips.length,b.trips.length)}</span><span>${tf(first(a))} – ${tf(last(b))}</span>`}</div><div class="cl" data-r="${i}"></div></button>`}).join('')}
function updCards(now){$$('.cl').forEach(el=>setH(el,D.routes[+el.dataset.r].directions.map(d=>{const a=active(d,now).length,k=d.S.findIndex(s=>s[0]>now);
return `<span><i class="gd ${a?'on':''}"></i> <b>${esc(trn(d.from))}</b> · ${a?t('clRun',a):k>-1?t('clNext',inH(d.S[k][0]-now)):t('clEnd')}</span>`}).join('')))}
const ld=$('#ldots');ld.innerHTML=D.routes.map((_,i)=>`<i class="${i?'':'on'}"></i>`).join('');
cards.addEventListener('scroll',()=>{const c=cards.firstElementChild;if(!c)return;const i=Math.round(Math.abs(cards.scrollLeft)/(c.offsetWidth+14));[...ld.children].forEach((d,k)=>d.classList.toggle('on',k===i))},{passive:true});
/* ---------- explorer state ---------- */
let ln=0,dr=0,tab='map',ct=0,full=false,sel=-1,hl=null,view='diag',M=null;
let rselKey='',dirKey='',lastLn=-1;
const cur=()=>D.routes[ln].directions[dr];
function stopLive(d,i,now){let nx=null,pv=null;for(let k=0;k<d.S.length;k++){const a=d.S[k][i];if(a>=now-20){if(!nx||a<nx.a)nx={a,k}}else if(pv===null||a>pv)pv=a}
if(!nx)return{c:'done',t:t('sDone',tf(d.trips[0][i]))};const diff=nx.a-now,st=now>=d.S[nx.k][0],pr=pv!==null&&now-pv<600?t('sPrev',agoH(now-pv)):'';
if(diff<=60)return{c:'now',t:i===0?t('sDep'):t('sArr')};if(st)return{c:'near',t:t('sNear',inH(diff),pr)};return{c:'next',t:t(i===0?'sNextD':'sNextA',inH(diff),tf(d.trips[nx.k][i]),pr)}}
/* ---------- route picker: step 1 (route tiles) + step 2 (direction cards) ---------- */
const shortName=r=>{const x=r.directions[0];return `<span>${esc(trn(x.from))}</span><em>⇄</em><span>${esc(trn(x.to))}</span>`};
function moveInd2(){const el=$('#lpills');if(!el)return;const ind=el.querySelector('.rsel-ind'),b=el.querySelectorAll('.rt2')[ln];if(!ind||!b)return;
ind.style.width=b.offsetWidth+'px';ind.style.height=b.offsetHeight+'px';ind.style.transform=`translate(${b.offsetLeft}px,${b.offsetTop}px)`;ind.style.setProperty('--c',D.routes[ln].color);
$('#rlink').style.setProperty('--lx',(b.offsetLeft+b.offsetWidth/2)+'px')}
function drawRSel(){const el=$('#lpills');
if(rselKey!==lang){rselKey=lang;el.innerHTML='<i class="rsel-ind" aria-hidden="true"></i>'+D.routes.map((x,i)=>`<button class="rt2" style="--c:${x.color}" role="tab" data-l="${i}" aria-label="${esc(routeName(x))}"><b class="rn2">${x.no}</b><span class="rname">${shortName(x)}</span></button>`).join('')}
el.querySelectorAll('.rt2').forEach((b,i)=>{b.setAttribute('aria-selected',i===ln);b.classList.toggle('on',i===ln)});
$('#rsel').style.setProperty('--c',D.routes[ln].color);moveInd2();
if(lastLn!==ln){lastLn=ln;const lk=$('#rlink');lk.classList.remove('go');void lk.offsetWidth;lk.classList.add('go')}}
function drawDirs(){const r=D.routes[ln],el=$('#dseg'),key=lang+ln;
if(dirKey!==key||!el.children.length){dirKey=key;el.innerHTML=r.directions.map((x,i)=>`<button class="dw in" style="--i:${i}" data-d="${i}" aria-label="${esc(dirLabel(x))}"><span class="dnum">${i+1}</span><span class="dend"><small>${t('dFrom')}</small><b>${esc(trn(x.from))}</b></span><span class="dtrack" aria-hidden="true"><svg class="bus dbus" viewBox="0 0 320 130"><use href="#busSym"/></svg></span><span class="dend e"><small>${t('dTo')}</small><b>${esc(trn(x.to))}</b></span><span class="dlive" data-d="${i}"></span></button>`).join('');
const s2=$('#step2');s2.classList.remove('go');void s2.offsetWidth;s2.classList.add('go')}
[...el.children].forEach((b,i)=>{b.classList.toggle('on',i===dr);b.setAttribute('aria-pressed',i===dr)})}
function updRSel(now){$$('#lpills .rt2').forEach((b,i)=>b.classList.toggle('live',D.routes[i].directions.some(d=>active(d,now).length>0)));
const r=D.routes[ln];$$('#dseg .dlive').forEach(el=>{const d=r.directions[+el.dataset.d];if(!d)return;const n=active(d,now).length,k=d.S.findIndex(s=>s[0]>now);
setH(el,`<i class="gd ${n?'on':''}"></i>${n?t('clRun',n):k>-1?t('clNext',inH(d.S[k][0]-now)):t('clEnd')}`)})}
function drawX(){const r=D.routes[ln];
drawRSel();drawDirs();
$$('#xtabs button').forEach(b=>b.setAttribute('aria-selected',b.dataset.t===tab));$('#pmap').hidden=tab!=='map';$('#ptt').hidden=tab!=='tt';
tab==='map'?drawMap():drawTT();tick()}
/* ---------- animated route map ---------- */
const bz=(s,u)=>{const v=1-u;return[v*v*v*s.a[0]+3*v*v*u*s.c1[0]+3*v*u*u*s.c2[0]+u*u*u*s.b[0],v*v*v*s.a[1]+3*v*v*u*s.c1[1]+3*v*u*u*s.c2[1]+u*u*u*s.b[1]]};
const at=(s,f)=>s.t==='L'?[s.a[0]+(s.b[0]-s.a[0])*f,s.a[1]+(s.b[1]-s.a[1])*f]:bz(s,f);
const wrap=(s,m)=>{const Ls=[''];s.split(/\s+/).forEach(x=>{const c=Ls[Ls.length-1];if(c&&(c+' '+x).length>m)Ls.push(x);else Ls[Ls.length-1]=(c+' '+x).trim()});return Ls.slice(0,3)};
const modeOf=w=>w>=900?'h7':w>=560?'h4':'v';
function layout(d){const n=d.U.length,mode=modeOf($('#mapbox').clientWidth),wide=mode!=='v',rtl=lang==='ur',sg=rtl?-1:1;let pts=[],W,H,step=0,hw=124;
if(wide){const per=mode==='h7'?7:4,rowH=160,rows=Math.ceil(n/per);W=mode==='h7'?1000:700;step=(W-180)/(per-1);hw=Math.min(124,step-8);H=rows*rowH+30;d.U.forEach((u,k)=>{const r=Math.floor(k/per),c=k%per;let x=r%2?W-90-c*step:90+c*step;if(rtl)x=W-x;pts.push([x,100+r*rowH,r])})}
else{W=380;H=n*60+50;d.U.forEach((u,k)=>pts.push([rtl?W-64:64,54+k*60,0]))}
const seg=[];for(let k=0;k<n-1;k++){const a=pts[k],b=pts[k+1];let s;if(a[1]===b[1]||!wide)s={t:'L',a,b,len:Math.hypot(b[0]-a[0],b[1]-a[1])};
else{const dx=(a[2]%2?-85:85)*sg;s={t:'C',a,b,c1:[a[0]+dx,a[1]],c2:[b[0]+dx,b[1]],len:0};let p=a,Lg=0;for(let q=1;q<=24;q++){const z=bz(s,q/24);Lg+=Math.hypot(z[0]-p[0],z[1]-p[1]);p=z}s.len=Lg}seg.push(s)}
const cum=[0];seg.forEach(s=>cum.push(cum[cum.length-1]+s.len));return{mode,wide,rtl,pts,seg,cum,tot:cum[cum.length-1],W,H,step,hw}}
function drawMap(){const d=cur(),r=D.routes[ln];M=layout(d);const{wide,rtl,pts,seg,W,H}=M;
let pd='M'+pts[0][0]+' '+pts[0][1]+seg.map(s=>s.t==='L'?` L${s.b[0]} ${s.b[1]}`:` C${s.c1[0]} ${s.c1[1]} ${s.c2[0]} ${s.c2[1]} ${s.b[0]} ${s.b[1]}`).join('');
const grid=Array.from({length:Math.ceil(W/60)},(_,i)=>`<line class="mg" x1="${i*60}" y1="0" x2="${i*60}" y2="${H}"/>`).join('')+Array.from({length:Math.ceil(H/60)},(_,i)=>`<line class="mg" x1="0" y1="${i*60}" x2="${W}" y2="${i*60}"/>`).join('');
const hlOn=hl&&hl.l===ln&&hl.d===dr;
const stops=d.U.map((u,k)=>{const[x,y]=pts[k];const nm=trn(u.n),Lw=wrap(nm,wide?(M.step>150?22:19):32);let cls='st'+(k===sel?' sel':'')+(hlOn?(u.n===hl.a?' hb':u.n===hl.b?' ha':''):'');
const anc=wide?'middle':(rtl?'end':'start'),lx=wide?x:(rtl?x-26:x+26);
const ts=(a,y0)=>`<text text-anchor="${anc}">${Lw.map((l,j)=>`<tspan x="${a}" ${j?'dy="15"':`y="${y0}"`}>${esc(l)}</tspan>`).join('')}</text>`;
const lab=wide?ts(x,k%2?y+36:y-26-(Lw.length-1)*15):ts(lx,y+5-(Lw.length-1)*7.5);
const tag=hlOn&&(u.n===hl.a||u.n===hl.b)?`<text class="tg" x="${x}" y="${y-16}" text-anchor="middle">${u.n===hl.a?t('board'):t('alight')}</text>`:'';
return `<g class="${cls}" data-k="${k}" style="--i:${k}" tabindex="0" role="button" aria-label="${esc(t('stopAria',nm,k+1,d.U.length))}">${wide?`<rect class="hit" x="${x-M.hw/2}" y="${k%2?y-22:y-78}" width="${M.hw}" height="100"/>`:`<rect class="hit" x="${rtl?12:x-30}" y="${y-30}" width="${rtl?x+30-12:W-x-12}" height="60"/>`}<circle class="dot" cx="${x}" cy="${y}" r="9"/>${lab}${tag}</g>`}).join('');
$('#mapbox').innerHTML=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t('svgAria',dirLabel(d)))}" style="--c:${r.color};--fz:${wide?13:15}px;direction:ltr"><rect width="${W}" height="${H}" fill="none"/>${grid}<ellipse class="mb" cx="${W*.25}" cy="${H*.3}" rx="140" ry="60"/><ellipse class="mb" cx="${W*.75}" cy="${H*.7}" rx="170" ry="70"/>
<path class="t0" d="${pd}"/><path class="rl" pathLength="1000" d="${pd}"/><path class="prog" id="prog" pathLength="1000" d="${pd}"/>${stops}<g id="mk"></g></svg>`}
function statusOf(d,now){const act=active(d,now),nk=d.S.findIndex(s=>s[0]>now),n=d.stops.length,m=[];let eta,etaL;const nm=i=>esc(trn(d.stops[i]));
act.slice(0,2).forEach(k=>{const s=d.S[k];let i=0;while(i+1<n&&s[i+1]<=now)i++;if(i>=n-1){m.push(t('mArr',k+1,nm(n-1)));return}const j=i+1;
m.push(i===0&&now-s[0]<180?t('mDep',k+1,nm(0),nm(j)):t('mLeft',k+1,nm(i),agoH(now-s[i]),nm(j),inH(s[j]-now)))});
const ar=d.S.map((s,k)=>k).filter(k=>d.S[k][n-1]<now&&now-d.S[k][n-1]<300).pop();if(ar!==undefined)m.push(t('mArrived',ar+1,nm(n-1),tf(d.trips[ar][n-1])));
if(nk>-1)m.push(t('mNext',nk+1,nm(0),tf(d.trips[nk][0]),inH(d.S[nk][0]-now)));else if(!act.length)m.push(t('mEnd',tf(first(d))));
if(act.length){etaL=t('etaA',esc(trn(d.stops[n-1])));eta=hms(Math.min(...act.map(k=>d.S[k][n-1]))-now)}else if(nk>-1){etaL=t('etaD',esc(trn(d.stops[0])));eta=hms(d.S[nk][0]-now)}else{etaL=t('etaE');eta='--:--:--'}
return{act,m,eta,etaL}}
function busPos(d,k,now){const s=d.S[k],U=d.U;let u=0;while(u<U.length-2&&s[U[u+1].i]<=now)u++;const t0=s[U[u].i],t1=s[U[u+1].i],f=t1>t0?Math.min(1,Math.max(0,(now-t0)/(t1-t0))):1,sg=M.seg[u];return{p:at(sg,f),d:M.cum[u]+sg.len*f}}
function updMap(now){const d=cur();$('#clock').textContent=t('clock')+hms(now);const st=statusOf(d,now);$('#etaL').innerHTML=st.etaL;$('#eta').textContent=st.eta;setH($('#msgs'),st.m.map(x=>`<p>${x}</p>`).join(''));
const mk=$('#mk');if(!mk||!M)return;const want=st.act.length?st.act:[-1],have=new Map([...mk.children].map(e=>[e.dataset.k,e]));let lead=0;
want.forEach(k=>{let e=have.get(String(k));if(!e){e=document.createElementNS('http://www.w3.org/2000/svg','g');e.setAttribute('class','mk'+(k<0?' pk':''));e.dataset.k=k;e.innerHTML='<circle class="ring" r="20"/><circle class="bgc" r="19"/><use href="#busSym" x="-17" y="-7" width="34" height="14"/>';mk.appendChild(e)}have.delete(String(k));
const b=k<0?{p:M.pts[0],d:0}:busPos(d,k,now);e.style.transform=`translate(${b.p[0]}px,${b.p[1]}px)`;lead=Math.max(lead,b.d)});have.forEach(e=>e.remove());
const pr=$('#prog');if(pr)pr.style.strokeDasharray=`${lead/M.tot*1000} 1000`}
let inX=false;
function syncSheet(){$('#stopInfo').classList.toggle('open',sel>=0&&tab==='map'&&view==='diag'&&inX)}
function updStopInfo(now){const d=cur(),el=$('#stopInfo');if(sel<0||sel>=d.U.length){setH(el,`<p class="hint">${t('hint')}</p>`);syncSheet();return}
const u=d.U[sel],up=upcoming(d,u.i,now);setH(el,`<button class="x" data-close aria-label="${t('close')}">✕</button><div class="dep-h"><b>${esc(trn(u.n))}</b><span>${t('nextBuses')}</span></div>`+(up.length?`<div class="deps">${up.map(x=>`<div class="dep"><span class="tm">${flapT(x.t)}</span><span class="cdn" data-s="${x.a}"></span></div>`).join('')}</div>`:`<p class="hint">${t('noMore',tf(d.trips[0][u.i]))}</p>`));syncSheet()}
$('#stopInfo').addEventListener('click',e=>{if(e.target.closest('[data-close]')){sel=-1;$$('#mapbox .st').forEach(g=>g.classList.remove('sel'));updStopInfo(nowS())}});
new IntersectionObserver(es=>{inX=es[0].isIntersecting;syncSheet()}).observe($('#explore'));
$('#jump').onclick=()=>{const m=$('#mk .mk');if(!m)return;smoothTo(scrollY+m.getBoundingClientRect().top-innerHeight/2,700)};
$('#mapbox').addEventListener('click',e=>{const g=e.target.closest('.st');if(g)pick(+g.dataset.k)});$('#mapbox').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){const g=e.target.closest('.st');if(g){e.preventDefault();pick(+g.dataset.k)}}});
function pick(k){sel=k;$$('#mapbox .st').forEach(g=>g.classList.toggle('sel',+g.dataset.k===k));updStopInfo(nowS())}
$('#vseg').onclick=e=>{const b=e.target.closest('[data-v]');if(!b)return;view=b.dataset.v;$$('#vseg button').forEach(x=>x.setAttribute('aria-pressed',x===b));$('#mapbox').hidden=view!=='diag';$('#gbox').hidden=view!=='g';$('#stopInfo').hidden=view!=='diag';
if(view==='g'&&!$('#gframe').firstChild)$('#gframe').innerHTML='<iframe title="Google Map – Talagang" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://www.google.com/maps?q=Talagang,+Punjab,+Pakistan&hl='+lang+'&output=embed" allowfullscreen></iframe>';syncSheet()};
/* ---------- timetable tab ---------- */
function drawTT(){const d=cur(),r=D.routes[ln];ct=Math.min(ct,d.trips.length-1);
let h=`<div class="meta">${t('ttMeta',d.stops.length,d.trips.length,tf(first(d)),tf(last(d)))}</div><h4 class="sh">${t('ttChoose',esc(trn(d.stops[0])))}</h4>
<div class="chips">${d.trips.map((x,i)=>`<button class="chip" aria-pressed="${i===ct}" data-t="${i}"><small>${t('trip',i+1)}</small><span class="num">${tf(x[0])}</span></button>`).join('')}</div>`;
if(d.note)h+=`<p class="note">ℹ ${esc(t('note5'))}</p>`;
h+=`<h4 class="sh">${t('ttStops',ct+1)}</h4><ol class="tl" style="--c:${r.color}">${d.stops.map((s,i)=>`<li><div class="si"><span>${esc(rawS(s))}</span><span class="live next" data-i="${i}"></span></div><span class="t">${tf(d.trips[ct][i])}</span></li>`).join('')}</ol>
${lang==='ur'?'':`<button class="btn btn-ghost sm" id="fullBtn">${full?t('fullH'):t('full')}</button>`}`;
if(full&&lang!=='ur')h+=`<p class="meta swipe" style="margin-top:10px">${t('swipe')}</p><div class="scroller"><table class="mx"><thead><tr><th>${t('stopH')}</th>${d.trips.map((_,i)=>`<th>${t('trip',i+1)}</th>`).join('')}</tr></thead><tbody>${d.stops.map((s,i)=>`<tr><th scope="row">${esc(rawS(s))}</th>${d.trips.map(x=>`<td>${tf(x[i])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
$('#ptt').innerHTML=h}
function centerChip(){const ch=$('#ptt .chips'),c=ch&&ch.querySelector('[aria-pressed=true]');if(c)ch.scrollLeft=c.offsetLeft-ch.clientWidth/2+c.clientWidth/2}
$('#ptt').onclick=e=>{const c=e.target.closest('[data-t]');if(c){ct=+c.dataset.t;drawTT();centerChip();tick()}if(e.target.closest('#fullBtn')){full=!full;drawTT();tick()}};
function updStops(now){const d=cur();$$('#ptt .live').forEach(el=>{const r=stopLive(d,+el.dataset.i,now),k=r.c+r.t;if(el._k!==k){el._k=k;el.className='live '+r.c;el.textContent=r.t}})}
$('#lpills').onclick=e=>{const b=e.target.closest('[data-l]');if(b){ln=+b.dataset.l;dr=0;ct=0;sel=-1;drawX()}};
$('#dseg').onclick=e=>{const b=e.target.closest('[data-d]');if(b){dr=+b.dataset.d;ct=0;sel=-1;drawX()}};
$('#xtabs').onclick=e=>{const b=e.target.closest('[data-t]');if(b){tab=b.dataset.t;drawX()}};
cards.addEventListener('click',e=>{const c=e.target.closest('.lc');if(c){ln=+c.dataset.l;dr=0;ct=0;sel=-1;hl=null;tab='map';drawX();smoothTo($('#explore'))}});
/* ---------- trip planner ---------- */
const names=[...new Set(ALL.flatMap(({d})=>d.stops.map(cn)))];
function fillSel(){const f=$('#fFrom'),to=$('#fTo'),a=f.value,b=to.value,sorted=[...names].sort((x,y)=>trn(x).localeCompare(trn(y),lang));const opt=sorted.map(s=>`<option value="${esc(s)}">${esc(trn(s))}</option>`).join('');
f.innerHTML=`<option value="">${esc(t('phFrom'))}</option>`+opt;to.innerHTML=`<option value="">${esc(t('phTo'))}</option>`+opt;f.value=a;to.value=b}
$('#swap').onclick=function(){const a=$('#fFrom'),b=$('#fTo'),v=a.value;a.value=b.value;b.value=v;this.classList.toggle('r')};
const depRow=up=>`<div class="deps">${up.map(x=>`<div class="dep"><span class="tm">${flapT(x.t)}</span><span class="cdn" data-s="${x.a}"></span></div>`).join('')}</div>`;
let lastPlan=null;
function plan(a,b,quiet){const res=$('#result'),now=nowS(),out=[];lastPlan=[a,b];
if(!a||!b||a===b){setH(res,`<div class="rc"><p class="hint">${t('pTwo')}</p></div>`);return}
ALL.forEach(({r,d})=>{const s=d.stops.map(cn),i=s.indexOf(a),j=s.indexOf(b);if(i>-1&&j>i){const up=upcoming(d,i,now),ride=Math.round((d.S[0][j]-d.S[0][i])/60);
out.push(`<div class="rc" style="--c:${r.color}"><div class="rh"><span class="badge">${r.no}</span><div><b>${esc(t('direct',dirLabel(d)))}</b><small>${t('pride',j-i,ride)}</small></div></div>${up.length?depRow(up):`<p class="hint">${esc(t('pnone',trn(a),tf(d.trips[0][i])))}</p>`}${lang==='ur'?'':`<div class="ra"><button class="btn btn-ghost sm" data-map="${D.routes.indexOf(r)},${r.directions.indexOf(d)}">${t('vmap')}</button><button class="btn btn-ghost sm" data-share>${t('share')}</button></div>`}</div>`)}});
if(!out.length){const opts=[];ALL.forEach(A=>ALL.forEach(B=>{if(A.d===B.d)return;const sA=A.d.stops.map(cn),sB=B.d.stops.map(cn),i=sA.indexOf(a),j=sB.indexOf(b);if(i<0||j<0)return;
sA.forEach((c,ic)=>{const m=sB.indexOf(c);if(ic<=i||m<0||m>=j)return;const ka=A.d.S.findIndex(s=>s[i]>=now);if(ka<0)return;const arr=A.d.S[ka][ic],kb=B.d.S.findIndex(s=>s[m]>=arr+60);if(kb<0)return;opts.push({A,B,c,i,ic,m,j,ka,kb,end:B.d.S[kb][j],dep:A.d.S[ka][i]})})}));
const seen=new Set();opts.sort((x,y)=>x.end-y.end).filter(o=>{const k=o.A.d.label+o.B.d.label+o.c;if(seen.has(k))return false;seen.add(k);return true}).slice(0,2).forEach(o=>{const tA=o.A.d.trips[o.ka],tB=o.B.d.trips[o.kb];
out.push(`<div class="rc" style="--c:#B7791F"><div class="rh"><span class="badge">⇄</span><div><b>${esc(t('chg',trn(o.c)))}</b><small>${t('chgT',human(o.end-o.dep),fmtS(o.end))}</small></div></div><div class="tn"><span>1️⃣ ${t('chgS',o.A.r.no,esc(dirLabel(o.A.d)),tf(tA[o.i]),tf(tA[o.ic]))}</span><span>2️⃣ ${t('chgS',o.B.r.no,esc(dirLabel(o.B.d)),tf(tB[o.m]),tf(tB[o.j]))}</span></div><p class="hint" style="margin-top:8px">${t('chgH')}</p>${lang==='ur'?'':`<div class="ra"><button class="btn btn-ghost sm" data-share>${t('share')}</button></div>`}</div>`)})}
setH(res,out.length?out.join(''):`<div class="rc"><p class="hint">${esc(t('pNo',trn(a),trn(b)))}</p></div>`);
if(!quiet)res.scrollIntoView({behavior:reduce?'auto':'smooth',block:'nearest'});hl={a,b};if(!quiet&&out.length)saveRecent(a,b)}
$('#fGo').onclick=()=>plan($('#fFrom').value,$('#fTo').value);
$('#result').addEventListener('click',e=>{const m=e.target.closest('[data-map]');if(m){const[l,d]=m.dataset.map.split(',').map(Number);ln=l;dr=d;tab='map';sel=-1;hl={l,d,a:$('#fFrom').value,b:$('#fTo').value};drawX();smoothTo($('#explore'))}
const sh=e.target.closest('[data-share]');if(sh){const u=location.origin+location.pathname+'?from='+encodeURIComponent($('#fFrom').value)+'&to='+encodeURIComponent($('#fTo').value)+'&lang='+lang;
if(navigator.share)navigator.share({title:t('fCopy'),url:u}).catch(()=>{});else if(navigator.clipboard){navigator.clipboard.writeText(u).then(()=>{const o=sh.textContent;sh.textContent=t('copied');setTimeout(()=>sh.textContent=t('share'),1800)}).catch(()=>{})}}});
const rec=()=>{try{return JSON.parse(store.get('tgb-recent')||'[]').filter(x=>names.includes(x[0])&&names.includes(x[1]))}catch(e){return[]}};
function drawRecent(){if(lang==='ur'){setH($('#recent'),'');return}const r=rec();setH($('#recent'),r.length?`<span class="rl2">${t('recent')}</span>`+r.map((x,i)=>`<button data-r="${i}">${esc(trn(x[0]))} ${lang==='ur'?'←':'→'} ${esc(trn(x[1]))}</button>`).join(''):'')}
function saveRecent(a,b){const r=rec().filter(x=>!(x[0]===a&&x[1]===b));r.unshift([a,b]);store.set('tgb-recent',JSON.stringify(r.slice(0,3)));drawRecent()}
$('#recent').addEventListener('click',e=>{const b=e.target.closest('[data-r]');if(!b)return;const x=rec()[+b.dataset.r];$('#fFrom').value=x[0];$('#fTo').value=x[1];plan(x[0],x[1])});
/* ---------- feedback ---------- */
const FB_TO='rehman.rehman373@gmail.com';let rating=0,tagSel=new Set(),sendBusy=false;
const TAGS=['tg1','tg2','tg3','tg4','tg5','tg6'];
const FACES=['😞','😐','🙂','😊','🤩'];
function drawFbCtl(){$('#rate').innerHTML=[1,2,3,4,5].map(i=>`<button type="button" role="radio" aria-checked="${rating===i}" data-v="${i}" aria-label="${i} — ${esc(t('rl'+i))}" class="${i<=rating?'on':''}" style="--i:${i-1}"><svg viewBox="0 0 320 130"><use href="#busSym"/></svg></button>`).join('');
$('#rate').classList.toggle('rated',!!rating);$('#rateBox').classList.toggle('done',!!rating);
$('#rateL').textContent=rating?FACES[rating-1]+'  '+t('rl'+rating):''}
$('#rate').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;rating=+b.dataset.v;drawFbCtl();fbProg();const bs=$$('#rate button');bs.forEach((x,i)=>{x.style.animationDelay=(i*60)+'ms'});$('#rate').classList.remove('pop');void $('#rate').offsetWidth;$('#rate').classList.add('pop')});
$('#rate').addEventListener('pointerover',e=>{const b=e.target.closest('[data-v]');if(!b||e.pointerType==='touch')return;$$('#rate button').forEach((x,i)=>x.classList.toggle('pre',i<+b.dataset.v))});
$('#rate').addEventListener('pointerleave',()=>$$('#rate button').forEach(x=>x.classList.remove('pre')));
function fbProg(){const len=$('#fbMsg').value.trim().length;let p=(rating?40:0)+Math.min(40,len*4)+($('#fbName').value.trim()?10:0)+($('#fbEmail').value.trim()?10:0);if(rating&&len>=10)p=100;p=Math.min(100,p);
$('#fbFill').style.width=p+'%';$('#fbBus').style.setProperty('--p',p/100);$('#fbStat').textContent=t(p<10?'fp0':p<40?'fp1':p<75?'fp2':p<100?'fp3':'fp4');$('#fbCnt').textContent=$('#fbMsg').value.length+' / 800';fbMail()}
const fbBody=()=>{const m=$('#fbMsg').value.trim(),n=$('#fbName').value.trim(),em=$('#fbEmail').value.trim();return `${m}\n\n— Rating: ${rating||'-'}/5\n— Name: ${n||'-'}\n— Email: ${em||'-'}\n— Language: ${lang}`};
function fbMail(){$('#fbMail').href=`mailto:${FB_TO}?subject=${encodeURIComponent('Talagang Green Bus website feedback')}&body=${encodeURIComponent(fbBody())}`}
['fbMsg','fbName','fbEmail'].forEach(id=>$('#'+id).addEventListener('input',fbProg));
const fbErr=(k,why)=>{const el=$('#fbErr');el.textContent=k?t(k):'';if(why){const s=document.createElement('small');s.className='why';s.textContent=why;el.appendChild(s);console.warn('[feedback] send failed:',why)}};
/* Optional: paste a free Web3Forms access key between the quotes (get one at web3forms.com). Leave empty to use FormSubmit only. */
const FB_RATING_REQUIRED=true; /* set to false to make the rating optional */
const FB_W3F_KEY='102b25ab-6e67-4e47-97cc-c66580c09546';
async function postJSON(url,body){const ac=new AbortController(),to=setTimeout(()=>ac.abort(),12000);try{const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(body),signal:ac.signal});let j={};try{j=await r.json()}catch(_){}return{ok:r.ok,j}}finally{clearTimeout(to)}}
async function sendFeedback(p){const tries=[];
if(FB_W3F_KEY)tries.push(async()=>{const b=Object.assign({access_key:FB_W3F_KEY,subject:'Talagang Green Bus website feedback',from_name:'Talagang Green Bus website',botcheck:''},p);const{ok,j}=await postJSON('https://api.web3forms.com/submit',b);return ok&&j.success===true?{ok:true}:{ok:false,why:'Web3Forms: '+(j.message||'not accepted')}});
tries.push(async()=>{const b=Object.assign({_subject:'Talagang Green Bus website feedback',_template:'table',_captcha:'false'},p);const{ok,j}=await postJSON('https://formsubmit.co/ajax/'+FB_TO,b);return ok&&String(j.success)!=='false'&&j.success!==false?{ok:true}:{ok:false,why:'FormSubmit: '+(j.message||'not accepted')}});
let why='';for(const f of tries){try{const r=await f();if(r.ok)return{ok:true};why=why?why+' | '+r.why:r.why}catch(e){why=(why?why+' | ':'')+(e&&e.name==='AbortError'?'timed out':'could not reach the service (offline or blocked)')}}
if(location.protocol==='file:')why='Open the live website (https://…), not the file on your computer. '+why;return{ok:false,why}}
$('#fbForm').addEventListener('submit',async e=>{e.preventDefault();if(sendBusy)return;const msg=$('#fbMsg').value.trim(),em=$('#fbEmail').value.trim();fbErr('');
if(FB_RATING_REQUIRED&&!rating){fbErr('e5');const rb=$('#rateBox');rb.classList.remove('shake');void rb.offsetWidth;rb.classList.add('shake');rb.scrollIntoView({behavior:reduce?'auto':'smooth',block:'center'});return}
if(msg.length<3){fbErr('e1');$('#fbMsg').focus();return}if(em&&!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)){fbErr('e2');$('#fbEmail').focus();return}
if($('#fbHoney').value){fbDone();return}
const last=+store.get('tgb-fbt')||0;if(Date.now()-last<60000){fbErr('e4');return}
sendBusy=true;const btn=$('#fbSend');btn.disabled=true;btn.textContent=t('sending');$('#fbForm').classList.add('sending');
const p={name:$('#fbName').value.trim()||'(not given)',message:msg,rating:rating?rating+'/5':'(not rated)',language:lang==='ur'?'Urdu':'English'};if(em)p.email=em;
const res=await sendFeedback(p);
if(res.ok){store.set('tgb-fbt',Date.now());fbDone()}else{fbErr('e3',res.why);$('#fbMail').classList.add('hot')}
sendBusy=false;btn.disabled=false;btn.textContent=t('fbSendT');$('#fbForm').classList.remove('sending')});
function fbDone(){const dn=$('#fbDone');dn.hidden=false;dn.classList.remove('go');void dn.offsetWidth;dn.classList.add('go');
if(!reduce){$('#cfs').innerHTML=Array.from({length:18},(_,i)=>`<i style="--dx:${(Math.random()*2-1)*180}px;--dy:${-60-Math.random()*160}px;--r:${Math.random()*540}deg;--dl:${.9+Math.random()*.4}s"></i>`).join('')}}
$('#fbAgain').onclick=()=>{$('#fbDone').hidden=true;$('#fbMsg').value='';$('#fbName').value='';$('#fbEmail').value='';rating=0;tagSel.clear();drawFbCtl();fbProg();fbErr('')};
/* ---------- tick ---------- */
function tick(){const now=nowS();updStatus(now);updCards(now);updRSel(now);if(tab==='map'){updMap(now);updStopInfo(now)}else{updStops(now);syncSheet()}
$$('.cdn').forEach(el=>{const df=+el.dataset.s-now;el.textContent=df<=-20?t('cdPast'):df<=60?t('cdNow'):inH(df)})}
/* ---------- premium scrolling & effects ---------- */
let sid=0;function smoothTo(el,dur=950){const y=typeof el==='number'?el:Math.max(0,el.getBoundingClientRect().top+scrollY-70),y0=scrollY,id=++sid;if(reduce){scrollTo(0,y);return}
const t0=performance.now(),ease=u=>u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2;(function f(n){if(id!==sid)return;const p=Math.min(1,(n-t0)/dur);scrollTo(0,y0+(y-y0)*ease(p));if(p<1)requestAnimationFrame(f)})(t0)}
['wheel','touchstart'].forEach(ev=>addEventListener(ev,()=>{sid++},{passive:true}));
document.addEventListener('click',e=>{const a=e.target.closest('a[href^="#"]');if(!a)return;const id=a.getAttribute('href').slice(1),el=id==='home'?0:document.getElementById(id);if(el===null)return;e.preventDefault();smoothTo(el||0);history.replaceState(null,'','#'+id)});
$('#top').onclick=()=>smoothTo(0,800);
document.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&navigator.vibrate&&e.target.closest('.btn,.chip,.lp,.seg button,.seg2 button,.xtabs button,.bnav a,.st,.lc,.swap,.rate button,.tag,.rt2,.dw'))navigator.vibrate(8);const b=e.target.closest('.btn');if(!b)return;const r=b.getBoundingClientRect(),s=document.createElement('span'),z=Math.max(r.width,r.height)*2;s.className='rip';s.style.cssText=`width:${z}px;height:${z}px;left:${e.clientX-r.left-z/2}px;top:${e.clientY-r.top-z/2}px`;b.appendChild(s);setTimeout(()=>s.remove(),650)});
const hero=$('#home');
if(fine&&!reduce){hero.addEventListener('pointermove',e=>{const r=hero.getBoundingClientRect();hero.style.setProperty('--mx',(e.clientX-r.left)+'px');hero.style.setProperty('--my',(e.clientY-r.top)+'px')});
cards.addEventListener('pointermove',e=>{const c=e.target.closest('.lc');if(!c||e.pointerType!=='mouse')return;const r=c.getBoundingClientRect();c.style.setProperty('--rx',(-((e.clientY-r.top)/r.height-.5)*7)+'deg');c.style.setProperty('--ry',(((e.clientX-r.left)/r.width-.5)*9)+'deg')});
cards.addEventListener('pointerout',e=>{const c=e.target.closest('.lc');if(c){c.style.setProperty('--rx','0deg');c.style.setProperty('--ry','0deg')}});
$$('.btn-primary,.ib').forEach(b=>{b.addEventListener('pointermove',e=>{const r=b.getBoundingClientRect();b.style.translate=((e.clientX-r.left-r.width/2)*.15)+'px '+((e.clientY-r.top-r.height/2)*.25)+'px'});b.addEventListener('pointerleave',()=>b.style.translate='')})}
const hd=$('#header'),ind=$('.ind'),links=$$('.nav a'),bl=$$('.bnav a');
function moveInd(id){const a=links.find(l=>l.hash==='#'+id);bl.forEach(l=>l.classList.toggle('on',l.hash==='#'+id));links.forEach(l=>l.classList.toggle('on',l===a));if(!a){ind.style.width=0;return}ind.style.width=a.offsetWidth+'px';ind.style.transform=`translateX(${a.offsetLeft}px)`}
const spy=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)moveInd(e.target.id==='home'?'plan':e.target.id)}),{rootMargin:'-40% 0px -55% 0px'});['home','lines','explore','info','feedback'].forEach(id=>spy.observe(document.getElementById(id)));
const rb=$('#rbus'),rs=$('#roadSec'),bub=$('#bubble'),bm=$('#bmsg'),prog=$('#progress');
const BM=[[0,.06,0],[.06,.22,1],[.22,.52,2],[.52,.84,3],[.84,2,4]];let goT,msgNow='',ly=0;const bn=$('.bnav');
function bus(){if(reduce)return;const r=rs.getBoundingClientRect(),h=innerHeight,p=Math.min(1,Math.max(0,(h-r.top)/(h+r.height))),W=rs.clientWidth,bw=rb.clientWidth,x=p*(W-bw);rb.style.transform=`translateX(${x}px)`;
const k=BM.find(b=>p>=b[0]&&p<b[1])[2],key=lang+k;if(key!==msgNow){msgNow=key;bm.textContent=t('rb'+k);bub.classList.remove('swap');void bub.offsetWidth;bub.classList.add('swap')}
const w=bub.offsetWidth,bx=Math.min(W-w-8,Math.max(8,x+bw/2-w/2));bub.style.transform=`translateX(${bx}px)`;bub.style.setProperty('--ax',(x+bw/2-bx)+'px')}
const onScroll=()=>{const y=scrollY,mx=document.documentElement.scrollHeight-innerHeight;if(Math.abs(y-ly)>8){bn.classList.toggle('hide',y>ly&&y>300&&y<mx-60);ly=y}
hd.classList.toggle('scrolled',y>20);$('#top').classList.toggle('show',y>700);prog.style.transform=`scaleX(${mx>0?y/mx:0})`;if(y<1000)hero.style.setProperty('--py',y);bus();
rb.classList.add('go');rs.classList.add('go');clearTimeout(goT);goT=setTimeout(()=>{rb.classList.remove('go');rs.classList.remove('go')},180)};
$$('.feat article,#faq details').forEach((el,i)=>el.style.setProperty('--d',(i%4)*.08+'s'));
const io=new IntersectionObserver(es=>es.forEach(e=>{if(!e.isIntersecting)return;const el=e.target;el.classList.add('in');io.unobserve(el);if(el.matches('.lc'))setTimeout(()=>el.classList.remove('rv','in'),1500)}),{threshold:.1});
let wasMode=null;addEventListener('resize',()=>{onScroll();moveInd2();const cw=$('#mapbox').clientWidth;if(tab==='map'&&cw>0){const m=modeOf(cw);if(wasMode!==null&&m!==wasMode){drawMap();tick()}wasMode=m}moveInd(((links.find(l=>l.classList.contains('on'))||{}).hash||'').slice(1))});
addEventListener('scroll',onScroll,{passive:true});
/* ---------- language switch with transition ---------- */
let fontLink=null;function loadUrFont(){if(!fontLink){fontLink=document.createElement('link');fontLink.rel='stylesheet';fontLink.href='https://fonts.googleapis.com/css2?family=Noto+Naskh+Arabic:wght@400;500;600;700&family=Noto+Nastaliq+Urdu:wght@400;600;700&display=swap';document.head.appendChild(fontLink)}
const ld=f=>document.fonts?document.fonts.load(`16px "${f}"`,'تلہ گنگ').catch(()=>0):Promise.resolve();
return Promise.race([Promise.all([ld('Noto Naskh Arabic'),ld('Noto Nastaliq Urdu')]),new Promise(r=>setTimeout(r,1800))])}
function renderAll(){if(lang==='ur')tab='tt';applyStatic();drawUpd();drawH1();fillSel();drawRecent();renderCards(false);drawFbCtl();fbProg();msgNow='';$('#gframe').innerHTML='';const sg=$('#gbox');if(view==='g')$('#vseg [data-v=diag]').click();
sel=sel;drawX();if(lastPlan&&$('#result').innerHTML)plan(lastPlan[0],lastPlan[1],true);bus();moveInd(((links.find(l=>l.classList.contains('on'))||{}).hash||'#plan').slice(1))}
async function setLang(l,anim){if(l===lang&&!anim)return;const urdu=l==='ur';if(urdu)await Promise.resolve();
if(!anim||reduce){lang=l;store.set('tgb-lang',l);if(urdu)loadUrFont();renderAll();return}
const fx=$('#langfx'),fb=$('#lfT');fb.textContent=urdu?'اردو':'English';fx.style.visibility='visible';fx.classList.toggle('ur',urdu);const from=urdu?'100%':'-100%',to=urdu?'-100%':'100%';
await fx.animate([{transform:`translateX(${from})`},{transform:'translateX(0)'}],{duration:480,easing:'cubic-bezier(.7,0,.2,1)',fill:'forwards'}).finished;
lang=l;store.set('tgb-lang',l);if(urdu)await loadUrFont();renderAll();window.scrollTo(0,scrollY);await new Promise(r=>setTimeout(r,260));
await fx.animate([{transform:'translateX(0)'},{transform:`translateX(${to})`}],{duration:520,easing:'cubic-bezier(.7,0,.2,1)',fill:'forwards'}).finished;fx.style.visibility='hidden'}
$('#lgBtn').onclick=()=>setLang(lang==='ur'?'en':'ur',true);
/* ---------- init ---------- */
if(lang==='ur')loadUrFont();
applyStatic();drawUpd();drawH1();fillSel();drawRecent();renderCards(true);drawFbCtl();fbProg();
(()=>{const a=qp.get('from'),b=qp.get('to');if(a&&b&&names.includes(a)&&names.includes(b)){$('#fFrom').value=a;$('#fTo').value=b;plan(a,b,true)}})();
$$('.rv').forEach(el=>io.observe(el));
if(lang==='ur')tab='tt';
drawX();wasMode=modeOf($('#mapbox').clientWidth);try{new ResizeObserver(moveInd2).observe($('#lpills'))}catch(e){}if(document.fonts)document.fonts.ready.then(moveInd2);setInterval(()=>{if(!document.hidden)tick()},1000);onScroll();
const hideLoader=()=>setTimeout(()=>{const l=$('#loader');if(!l)return;l.classList.add('hide');setTimeout(()=>l.remove(),700)},reduce?0:(narrow()?250:600));
document.readyState==='complete'?hideLoader():addEventListener('load',hideLoader);
})();
