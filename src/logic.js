'use strict';
/* ===== LOGIC: خالص و بدون DOM. عیناً از مرجع منتقل شده است. ===== */
const LOGIC=(()=>{
const fa=n=>String(n).replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]);
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,k)=>a+(b-a)*k;
const mix=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k);
/* ---------- خورشید و اذان (NOAA ساده؛ ±۱ دقیقه نسبت به astral) ---------- */
function solar(date){const doy=Math.round((Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())-Date.UTC(date.getFullYear(),0,0))/86400000),g=2*Math.PI/365*(doy-1);
 return{eq:229.18*(.000075+.001868*Math.cos(g)-.032077*Math.sin(g)-.014615*Math.cos(2*g)-.040849*Math.sin(2*g)),decl:.006918-.399912*Math.cos(g)+.070257*Math.sin(g)-.006758*Math.cos(2*g)+.000907*Math.sin(2*g)-.002697*Math.cos(3*g)+.00148*Math.sin(3*g)}}
function sunTimes(date,lat,lon,tz){const {eq,decl}=solar(date),R=Math.PI/180,noon=720-4*lon-eq+tz*60;
 const ang=dep=>{const c=(Math.sin(-dep*R)-Math.sin(lat*R)*Math.sin(decl))/(Math.cos(lat*R)*Math.cos(decl));return c<-1||c>1?null:Math.acos(c)/R*4};
 const a=ang(.833),f=ang(17.7),mg=ang(4.4);return{noon,sr:noon-a,ss:noon+a,fajr:noon-f,maghrib:noon+mg}}
// دانشگاه تهران: صبح ۱۷٫۷°، مغرب ۴٫۴°. offs = اختلاف دقیقه‌ی دلخواه هر اذان (مثلاً هماهنگی با اذان رسمی)
const azanTimes=(date,lat,lon,tz,offs={})=>{const s=sunTimes(date,lat,lon,tz);return[['sobh','صبح',Math.floor(s.fajr)+(offs.sobh||0)],['zuhr','ظهر',Math.floor(s.noon)+(offs.zuhr||0)],['maghrib','مغرب',Math.floor(s.maghrib)+(offs.maghrib||0)]]};
const AZAN_SEQ={widgetMs:5000,pulseMs:4500,haloMs:300000,preMin:10};   // ۵ث ویجت روی همه‌ی پنجره‌ها (تا پایان پالس هم می‌ماند) + ۴٫۵ث پالس؛ انیمیشن اذان ویجت ۵ دقیقه
/* ---------- ماه ---------- */
function moonIllum(d){const jd=(d||new Date(2026,10,28,12)).getTime()/86400000+2440587.5,age=(((jd-2451550.1)/29.530588853)%1+1)%1;return{illum:(1-Math.cos(2*Math.PI*age))/2,waxing:age<.5,age}}
const MOON_NAMES=['محاق','هلال نو','تربیع اول','ماه رو به بدر','بدر','ماه پس از بدر','تربیع دوم','هلال آخر'];
const moonName=age=>MOON_NAMES[Math.floor(age*8+.5)%8];
function moonModel(date,m,sr,ss){const mi=moonIllum(date),noon=(sr+ss)/2,hs=(ss-sr)/2,transit=(noon+mi.age*1440)%1440,half=360+(hs-360)*Math.cos(2*Math.PI*mi.age),rise=(transit-half+1440)%1440,u=((m-rise+1440)%1440)/(2*half),up=u<=1,alt=up?Math.sin(Math.PI*u):0;
 return{...mi,name:moonName(mi.age),rise:Math.round(rise),set:Math.round((rise+2*half)%1440),up,alt}}
/* ---------- مدل شبانه‌روز: رنگ آسمان، خورشید، سوسوی غروب، ستاره‌ها ---------- */
const TINT=[['sr',-75,12,18,52,.62],['sr',-40,52,58,120,.56],['sr',-10,255,135,115,.46],['sr',30,255,196,120,.42],['sr',120,130,182,245,.40],['n',0,112,172,255,.40],['ss',-150,135,185,245,.41],['ss',-80,255,206,125,.42],['ss',-35,255,152,82,.47],['ss',0,255,98,66,.50],['ss',15,170,66,104,.52],['ss',35,66,50,112,.56],['ss',75,12,18,52,.62]];
// خورشید: [مبنا، آفست، r,g,b، اندازه، ارتفاع۰..۱، شفافیت]  صبح تا ظهر زرد، عصر زرد→نارنجی، غروب نارنجی/قرمز
const SUNK=[['sr',-5,255,110,70,48,0,0],['sr',15,255,150,70,45,.1,1],['sr',60,255,195,70,40,.4,1],['sr',150,255,220,90,35,.8,1],['n',0,255,236,120,32,1,1],['ss',-150,255,222,95,35,.8,1],['ss',-90,255,200,70,38,.5,1],['ss',-45,255,168,52,42,.25,1],['ss',-12,255,112,40,48,.08,1],['ss',-2,255,80,40,50,.02,.7],['ss',4,255,70,40,50,0,0]];
function interp(rows,m,sr,ss){const n=(sr+ss)/2,abs=rows.map(r=>[(r[0]==='sr'?sr:r[0]==='ss'?ss:n)+r[1],...r.slice(2)]);
 if(m<=abs[0][0])return abs[0].slice(1);for(let i=1;i<abs.length;i++)if(m<=abs[i][0]){const a=abs[i-1],b=abs[i],k=(m-a[0])/((b[0]-a[0])||1);return a.slice(1).map((v,j)=>v+(b[j+1]-v)*k)}return abs[abs.length-1].slice(1)}
const STAGES=[['night','شب'],['predawn','پیش از سحر'],['dawn','سپیده‌دم'],['morning','صبح'],['noon','ظهر'],['afternoon','عصر'],['goldenhour','ساعت طلایی'],['sunset','غروب'],['afterglow','سوسوی غروب'],['bluehour','ساعت آبی']];
function dayModel(m,sr,ss){const n=(sr+ss)/2;
 const stage=m<sr-75||m>=ss+75?'night':m<sr-35?'predawn':m<sr+25?'dawn':m<n-90?'morning':m<n+90?'noon':m<ss-110?'afternoon':m<ss-35?'goldenhour':m<ss?'sunset':m<ss+25?'afterglow':'bluehour';
 const tint=interp(TINT,m,sr,ss);
 let sun=null;if(m>=sr-5&&m<ss+4){const r=interp(SUNK,m,sr,ss),alt=r[4];sun={rgb:[Math.round(r[0]),Math.round(r[1]),Math.round(r[2])],size:+r[3].toFixed(1),alt:+alt.toFixed(2),alpha:+r[5].toFixed(2),x:Math.round(6+(1-alt)*(m<n?26:48)),y:Math.round(lerp(60,-6,alt))}}
 const dark=m>=ss+10?clamp((m-ss-10)/55):m<=sr-5?clamp((sr-5-m)/55):0;
 const ag=(m>=ss-10&&m<=ss+35)?(m<ss+3?clamp((m-(ss-10))/13):clamp(1-(m-(ss+3))/32)):0;      // سوسو و خاموشی غروب (با flicker در CSS)
 const dg=(m>=sr-45&&m<=sr+10)?clamp(1-Math.abs(m-(sr-12))/33):0;                                // درخشش سحر (بدون سوسو)
 const warm=['dawn','goldenhour','sunset','afterglow'].includes(stage);
 const cloud=dark>0?mix([255,255,255],[46,54,90],dark*.8):warm?mix([255,255,255],[tint[0],tint[1],tint[2]],.6):[255,255,255];
 return{stage,name:STAGES.find(x=>x[0]===stage)[1],tint,sun,dark:+dark.toFixed(3),ag:+ag.toFixed(3),dg:+dg.toFixed(3),cloud:cloud.map(Math.round)}}
/* ---------- هوا ---------- */
const GRP={0:'clear',1:'clear',2:'partly',3:'overcast',45:'fog',48:'fog',51:'drizzle',53:'drizzle',55:'drizzle',56:'drizzle',57:'drizzle',61:'rain',63:'rain',65:'rain',66:'rain',67:'rain',71:'snow',73:'snow',75:'snow',77:'snow',80:'shower',81:'shower',82:'shower',85:'snowshower',86:'snowshower',95:'thunder',96:'thunder',99:'thunder'};
const DEF_P={51:.2,53:.5,55:1,56:.3,57:.8,61:1,63:4,65:10,66:1.5,67:5,71:.5,73:1.5,75:3,77:.5,80:2,81:6,82:20,85:1.5,86:3.5,95:4,96:8,99:12};
const FREEZING=[56,57,66,67];
const rainLvl=p=>p<=0?0:p<=.6?1:p<=2.5?2:p<=7.6?3:p<=20?4:5;
const snowLvl=p=>p<=0?0:p<=1?1:p<=2.5?2:3;
const windBand=w=>w<10?0:w<25?1:w<40?2:w<60?3:4;
// دما: ≤۷ سرد | ≤۴ خیلی سرد | زیر ۰ خیلی‌خیلی سرد (کولاک‌گونه) | ≥۳۰ گرم | ≥۳۸ گرمای شدید | ≥۴۳ حدی
const tempBand=t=>t<0?'xcold':t<=4?'vcold':t<=7?'cold':t>=38?'heat':t>=30?'warm':'mild';
const visLvl=v=>v>10?0:v>5?1:v>2?2:v>1?3:4;
const RN=['','نم‌نم','بارش سبک','باران','باران شدید','رگبار سیل‌آسا'],SN=['','برف سبک','برفی','برف شدید'];
function derive(i){
 const t=i.t,w=i.w||0,g=i.g==null?w:i.g,wmo=i.wmo||0,grp=GRP[wmo]||'clear',dustV=i.dust||0,aqi=i.aqi||0;
 const m=i.m==null?720:i.m,sr=i.sr==null?413:i.sr,ss=i.ss==null?1012:i.ss,date=i.date||new Date(2026,10,28,12);
 const cc=i.cc!=null?i.cc:({clear:wmo===0?5:20,partly:55,overcast:95}[grp]||90);
 let ptype='none',p=0;
 if(['drizzle','rain','shower','thunder'].includes(grp))ptype='rain';else if(grp==='snow'||grp==='snowshower')ptype='snow';
 const thunder=grp==='thunder',hail=wmo===96||wmo===99,shower=grp==='shower'||grp==='snowshower';
 if(ptype!=='none')p=i.p>0?i.p:(DEF_P[wmo]||1);
 let freezing=false;
 if(ptype==='rain'){if(FREEZING.includes(wmo)||t<-1)freezing=true;else if(!thunder&&t<=1.5)ptype='sleet'}
 const pl=(ptype==='rain'||ptype==='sleet')?Math.max(rainLvl(p),thunder?3:1):0;
 let sl=ptype==='snow'?Math.max(snowLvl(p),1):0;
 const band=tempBand(t),frost=t<=0,extreme=t<=-10||t>=43;
 const flurry=band==='xcold'&&ptype==='none';                         // زیر صفر بدون بارش: کولاک‌گونه (فقط جلوه)
 const wb=windBand(w),wbv=flurry?Math.max(wb,2):wb,gusty=g-w>=15&&g>=35;
 const dusty=dustV>=100&&ptype==='none',duststorm=dusty&&(dustV>=300||wb>=3);
 const blizzard=sl>0&&((sl===3&&w>=35)||(i.vis!=null&&i.vis<=.8&&w>=25));
 let vis=i.vis!=null?i.vis:(grp==='fog'?.6:20);
 if(pl>=4)vis=Math.min(vis,3);if(sl===3||(sl===2&&wb>=2))vis=Math.min(vis,1.5);if(blizzard)vis=Math.min(vis,.6);
 if(duststorm)vis=Math.min(vis,.8);else if(dusty)vis=Math.min(vis,6);
 const smog=aqi>=150&&!dusty&&wb===0&&ptype==='none';if(smog)vis=Math.min(vis,6);
 const vl=visLvl(vis),haze=dusty?'dust':smog?'smog':(vl>=2?'fog':vl===1?'mist':'none');
 const sky=cc<15?'clear':cc<40?'few':cc<70?'partly':cc<88?'cloudy':'overcast';
 const kind=dusty?'dust':(ptype==='none'&&haze==='fog')?'fog':thunder?'thunder':ptype==='rain'?'rain':ptype==='sleet'?'sleet':ptype==='snow'?'snow':sky;
 const baseC=[0,1,3,5,6][['clear','few','partly','cloudy','overcast'].indexOf(sky)];
 const clouds=ptype==='none'?(haze==='fog'?0:baseC):Math.max(baseC,3+(pl>=4?2:0)+(sl>=2?1:0));
 const cloudDark=(pl>=4||thunder)?2:(ptype!=='none'||cc>=70)?1:0;
 // فصل و مناسبت (از تاریخ شمسی)
 const j=jalali(date),month=j.m,lat=i.lat==null?35.7:i.lat;
 let season=month<=3?'spring':month<=6?'summer':month<=9?'autumn':'winter';
 if(lat<0)season={spring:'autumn',summer:'winter',autumn:'spring',winter:'summer'}[season];
 // روز/شب پیوسته
 const day=dayModel(m,sr,ss),sunUp=m>=sr&&m<ss,tw=Math.abs(m-sr)<35||Math.abs(m-ss)<35;
 const phase=tw?(m<720?'dawn':'dusk'):(sunUp?'day':'night');
 let particle=null,pMode='none',pCount=0;
 const noPart=ptype==='snow'||hail||thunder||pl>=3||duststorm||band==='heat'||band==='xcold'||(haze==='fog'&&vl>=4);
 if(!noPart&&(season==='autumn'||season==='spring')){particle=season==='autumn'?'leaf':'petal';pMode=['fall','drift','blow','blow','swirl'][wb];pCount=[4,7,12,16,24][wb];if(pl>0)pCount=Math.ceil(pCount/2)}
 const open=cc<85&&pl<3&&sl<2&&vl<3&&!duststorm&&!flurry;
 const dayWeather=sky==='clear'||sky==='few'||sky==='partly';
 const sun=day.sun&&open?{...day.sun,op:+(day.sun.alpha*Math.max(.2,.95*(1-cc/110))).toFixed(2),cls:dusty?'dusty':band==='heat'?'hot':(band==='cold'||band==='vcold'||band==='xcold')?'pale':''}:null;
 const mm=moonModel(date,m,sr,ss);
 let mop=0;if(mm.up&&mm.illum>.04&&open){mop=sunUp?(cc<70&&mm.illum>.1?+(.22*mm.illum).toFixed(2):0):+(.75*(1-cc/110)*(.3+.7*day.dark)).toFixed(2)}
 const moon=mop>0?{...mm,op:mop,x:Math.round(16+(1-mm.alt)*44+(sunUp?58:0)),y:Math.round(lerp(64,2,mm.alt)),warm:mm.alt<.25}:null;
 const stars=(!sunUp&&cc<70&&ptype==='none'&&vl<2&&!duststorm&&!flurry)?Math.round((season==='winter'?28:20)*day.dark*(1-cc/100)):0;
 // ترکیب‌های ویژه
 const sp=[];
 if(blizzard)sp.push('blizzard');if(flurry)sp.push('coldblizzard');if(duststorm)sp.push('duststorm');
 if(ptype==='rain'&&pl>=4&&wb>=3)sp.push('stormrain');
 if((shower||(ptype==='rain'&&pl<=2&&!thunder))&&cc<75&&sunUp&&wb<=2)sp.push('rainbow');
 if(haze==='fog'&&t<=0)sp.push('freezingfog');if(smog)sp.push('smog');if(dusty&&t>=35)sp.push('heatdust');
 if(season==='summer'&&phase==='night'&&ptype==='none'&&wb<=1&&cc<60)sp.push('fireflies');
 if(t<=-5&&ptype==='none'&&cc<40)sp.push('diamonddust');
 if(sunUp&&day.sun&&day.sun.alt<.4&&cc>=25&&cc<=85&&ptype==='none'&&vl<2)sp.push('godrays');
 if(season==='spring'&&ptype==='none'&&dayWeather&&sunUp&&(band==='mild'||band==='warm')&&wb<=2)sp.push('pollen');
 if(thunder&&!sunUp)sp.push('sheetlightning');
 if(lat>=55&&!sunUp&&ptype==='none'&&cc<50&&band!=='mild'&&band!=='warm')sp.push('aurora');   // شفق قطبی فقط عرض ≥۵۵
 if(month===9&&j.d===30&&(phase==='dusk'||phase==='night'))sp.push('yalda');
 if(month===1&&j.d<=4)sp.push('nowruz');
 if(freezing)sp.push('freezingrain');if(ptype==='sleet')sp.push('sleet');if(gusty)sp.push('gusty');
 // برچسب
 let main;
 if(dusty)main=duststorm?'طوفان گردوغبار':'گردوغبار';
 else if(kind==='fog')main=['','','مه رقیق','مه‌آلود','مه غلیظ'][vl];
 else if(thunder)main=hail?'رعدوبرق و تگرگ':'رعدوبرق';
 else if(ptype==='rain'){main=freezing?'باران یخ‌زده':(shower&&pl>=2?'رگبار':RN[pl]);if(sp.includes('stormrain'))main='طوفان بارانی'}
 else if(ptype==='sleet')main='باران و برف';
 else if(ptype==='snow')main=blizzard?'کولاک':(shower?'رگبار برف':SN[sl]);
 else main={clear:sunUp?'آفتابی':'آسمان صاف',few:sunUp?'کمی ابری':'شب کمی ابری',partly:'نیمه‌ابری',cloudy:'ابری',overcast:'کاملاً ابری'}[sky];
 let sub='';
 if(wb>=4&&!/طوفان/.test(main))sub='طوفان';
 else if(wb===3)sub='باد شدید';
 else if(band==='xcold')sub='خیلی‌خیلی سرد';
 else if(band==='vcold')sub='خیلی سرد';
 else if(band==='heat')sub=t>=43?'گرمای طاقت‌فرسا':'گرمای شدید';
 else if(wb===2)sub='باد';
 else if(haze==='smog')sub='هوای آلوده';
 else if(band==='cold')sub='سرد';
 else if(band==='warm')sub='گرم';
 else if(wb===1&&pl<3&&sl<2)sub='نسیم';
 return{kind,sky,ptype,pl,sl,thunder,hail,shower,freezing,flurry,wb,wbv,gusty,band,frost,extreme,vis,vl,haze,clouds,cloudDark,season,particle,pMode,pCount,phase,sunUp,tw,day,sun,moon,stars,special:sp,main,sub,label:main+(sub?' · '+sub:'')};
}
function tintFor(s){
 const night=[12,18,52,.62],dayC=s.day.tint;let c;
 const ro=a=>`rgba(${Math.round(a[0])},${Math.round(a[1])},${Math.round(a[2])},${(+a[3]).toFixed(2)})`;
 if(['clear','few','partly'].includes(s.kind)){c=dayC.slice();const bandC={heat:[255,110,60,.5],warm:[255,190,110,.4],xcold:[150,200,240,.5],vcold:[120,185,235,.5],cold:[150,205,240,.44]}[s.band];if(bandC&&s.day.stage!=='night'&&s.day.dark<.3)c=mix(c,bandC,.5)}
 else{c={dust:[205,150,80,.5],fog:[170,182,196,.5],thunder:[40,48,80,.62],sleet:[120,135,165,.48],snow:[190,210,235,.42],cloudy:[140,150,170,.42],overcast:[140,150,170,.42]}[s.kind]||[100-s.pl*9,116-s.pl*9,150-s.pl*9,.34+s.pl*.06];c=mix(c,night,s.day.dark*.75)}
 if(s.wb>=4&&s.day.dark<.3)c=[55,65,95,.6];
 return ro(c);
}
/* ---------- منطق‌های قبلی ---------- */
const isWeekend=(d,mode='thufri')=>mode==='fri'?d===6:(d===5||d===6);
const WORK_OFF_TEXT='خارج از ساعت کاری';
// مرزهای ثابتِ نمایش: فقط قبل از ۷:۰۰ و از ۱۸:۴۰ به بعد «خارج از ساعت کاری» است؛ بین این دو
// بازه ویجت هرگز off نمی‌شود (حتی پیش از شروع کار یا بعد از پایان ۹ ساعت).
const DAY_OPEN=7*60, DAY_CLOSE=18*60+40;
function workState(d,m,o={}){
 const start=o.start==null?420:o.start,end=o.end==null?1020:o.end,mode=o.mode||'thufri',left=end-m;
 if(isWeekend(d,mode))return{text:'تعطیل',cls:'hol',mood:0};
 if(o.holiday)return{text:o.holidayTitle||'تعطیل رسمی',cls:'hol-official',mood:0};
 if(m<DAY_OPEN||m>=DAY_CLOSE)return{text:WORK_OFF_TEXT,cls:'off',mood:0};
 if(m<start){
  const ts=start-m,hh=Math.floor(ts/60),mm=ts%60;
  return{text:`شروع کار تا ${hh?`${fa(hh)} ساعت و `:''}${fa(mm)} دقیقه`,cls:'soon',mood:1};
 }
 // بازهٔ کاری امروز (شروع + ۹ ساعت) بر قانون ۱۸:۰۰ اولویت دارد: با شروع دیر، در ۱۸ هنوز
 // «مانده» نمایش داده می‌شود تا پایان واقعی، و بعد «پایان ساعت کاری» تا ۱۸:۴۰.
 if(left>0){
  // پله‌های متن پایان کار: حدود یک ساعت، بعد پله‌های ۵ دقیقه‌ای، بعد «حدود نیم ساعت» برای
  // ۲۶ تا ۳۵ دقیقه، بعد «نزدیک به پایان کار». رنگ سبز و انیمیشن قاب/کانفتی از دقیقهٔ ۳۵
  // روشن می‌شود، نه از یک ساعت مانده.
  if(left<20)return{text:'نزدیک به پایان کار',cls:'almost',mood:2};
  if(left<=25)return{text:`${fa(Math.ceil(left/5)*5)} دقیقه مانده`,cls:'almost',mood:2};
  if(left<=35)return{text:'حدود نیم ساعت مانده',cls:'almost',mood:2};
  if(left<=40)return{text:`${fa(40)} دقیقه مانده`,cls:'',mood:0};
  if(left<=45)return{text:`${fa(45)} دقیقه مانده`,cls:'',mood:0};
  if(left<=50)return{text:`${fa(50)} دقیقه مانده`,cls:'',mood:0};
  if(left<=74)return{text:'حدود یک ساعت مانده',cls:'',mood:0};
  // ساعت‌ها به نزدیک‌ترین نیم‌ساعت گرد می‌شوند؛ قبلاً رو به پایین بود و مثلاً ۱ ساعت و ۲۹ دقیقه
  // «حدود ۱ ساعت» گفته می‌شد.
  const hh=Math.round(left/30)/2;return{text:`حدود ${fa(Math.floor(hh))}${hh%1?' و نیم':''} ساعت مانده`,cls:'',mood:0};
 }
 return{text:'پایان ساعت کاری',cls:'done',mood:0};
}
function azanState(m,times){
 const act=times.find(a=>m>=a[2]&&m<a[2]+5);if(act)return{active:true,key:act[0],label:act[1],near:false};
 let nx=times.find(a=>a[2]>m),rem;if(nx)rem=nx[2]-m;else{nx=times[0];rem=nx[2]+1440-m}
 return{active:false,key:nx[0],label:nx[1],remaining:rem,near:rem<=10};
}
// شمارش بر حسب ثانیه و رو به بالا گرد می‌شود: ۱۱:۰۹:۳۰ تا ۱۱:۵۲ ⇒ ۴۳ دقیقه؛ آخرین دقیقه «کمتر از ۱ دقیقه»
const remainMin=(targetMin,nowSec)=>Math.max(0,Math.ceil((targetMin*60-nowSec)/60));
const fmtRemain=r=>r<=0?'کمتر از ۱ دقیقه':r>=60?`${fa(Math.floor(r/60))} ساعت ${fa(r%60)} دقیقه`:`${fa(r)} دقیقه`;
const forecastDayCount=d=>[6,5,5,4,3,2,1][d];
const aqiBand=a=>[[50,'تمیز','#6fe3a0'],[100,'قابل‌قبول','#f2e36b'],[150,'کمی آلوده','#ffb15c'],[200,'آلوده','#ff7a6b'],[999,'بسیار آلوده','#c58bff']].find(z=>a<=z[0]);
const _pf=new Intl.DateTimeFormat('en-u-ca-persian-nu-latn',{year:'numeric',month:'numeric',day:'numeric',timeZone:'UTC'});
function jalali(date){const p=Object.fromEntries(_pf.formatToParts(new Date(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate()))).filter(x=>x.type!=='literal'&&x.type!=='era').map(x=>[x.type,x.value]));return{y:+(p.relatedYear||p.year),m:+p.month,d:+p.day}}
const weekdayIdx=date=>(date.getDay()+1)%7;
function nextHoliday(date,set){for(let k=1;k<=400;k++){const dt=new Date(date.getFullYear(),date.getMonth(),date.getDate()+k),j=jalali(dt);if(set.has(`${j.y}-${j.m}-${j.d}`))return{days:k,key:`${j.y}-${j.m}-${j.d}`}}return null}
/* ---------- لنگر گوشه‌ی بالا-راست (برای main process؛ ورودی workArea) ---------- */
function anchorTopRight(wa,w,h,margin=12){const W=Math.min(w,wa.width-2*margin),H=Math.min(h,wa.height-2*margin);return{x:Math.round(wa.x+wa.width-W-margin),y:Math.round(wa.y+margin),width:Math.round(W),height:Math.round(H),scroll:h>wa.height-2*margin}}
return{derive,tintFor,dayModel,moonModel,moonIllum,moonName,sunTimes,azanTimes,AZAN_SEQ,rainLvl,snowLvl,windBand,tempBand,visLvl,isWeekend,workState,azanState,remainMin,fmtRemain,forecastDayCount,aqiBand,jalali,weekdayIdx,nextHoliday,anchorTopRight,fa,RN,SN,STAGES};
})();

if (typeof module !== 'undefined' && module.exports) module.exports = LOGIC;
if (typeof window !== 'undefined') window.LOGIC = LOGIC;
