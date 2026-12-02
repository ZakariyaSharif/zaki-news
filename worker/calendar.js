const unlockSource='https://pattern.plus';
const unlockFeedUrl='https://pattern.plus/api/v1/unlocks.json';
const unlockLiveTtl=60*60*1000;
let unlockLiveCache=null;
async function fetchPatternUnlocks(){
  const response=await fetch(unlockFeedUrl,{headers:{accept:'application/json'},signal:AbortSignal.timeout(15000)});
  if(!response.ok) throw Error('Unlocks feed unavailable');
  const json=await response.json();
  const data=Array.isArray(json?.data)?json.data:[];
  if(!data.length) throw Error('Unlocks feed empty');
  return {asOf:json.as_of||json.rebuilt||new Date().toISOString(),rebuilt:json.rebuilt||null,rows:data};
}
async function fetchUnlockMarketData(items){
  const ids=[...new Set(items.map(r=>r.token).filter(Boolean))];
  const quotes={};
  for(let i=0;i<ids.length;i+=80){
    const chunk=ids.slice(i,i+80);
    try{
      const cg=await macroJson('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids='+chunk.map(encodeURIComponent).join(',')+'&per_page=250',8000);
      for(const m of Array.isArray(cg)?cg:[]){
        quotes[m.id]={price:Number(m.current_price),circulating:Number(m.circulating_supply),total:Number(m.total_supply)||Number(m.max_supply)||0,symbol:String(m.symbol||'').toUpperCase(),ts:Math.floor(Date.now()/1000)};
      }
    }catch{}
  }
  return quotes;
}
function normalizeUnlock(item,quotes){
  const q=quotes[item.token]||{};
  const amount=Number(item.amount);
  const implied=Number(item.value_usd)>0&&Number.isFinite(amount)&&amount>0?Number(item.value_usd)/amount:NaN;
  const price=Number(q.price)>0?Number(q.price):(Number.isFinite(implied)&&implied>0?implied:NaN);
  const usd=Number.isFinite(amount)&&Number.isFinite(price)&&price>0?amount*price:(Number(item.value_usd)>0?Number(item.value_usd):null);
  const symbol=String(item.symbol||'').toUpperCase();
  const name=item.name||symbol;
  return {
    title:symbol+(name&&name.toUpperCase()!==symbol?' · '+name:''),
    event_date:item.date,
    amount:Number.isFinite(amount)?amount:null,
    usd,
    supply:Number.isFinite(Number(item.pct_total))?Number(item.pct_total):null,
    source:unlockSource,
    symbol,
    token:item.token,
    price:Number.isFinite(price)&&price>0?price:null,
    priceAt:q.ts||null,
    priceSource:Number(q.price)>0?'CoinGecko':'PatternPlus',
    circulating:Number.isFinite(q.circulating)?q.circulating:null,
    total:Number.isFinite(q.total)?q.total:null
  };
}
async function loadLiveUnlocks(){
  const now=Date.now();
  if(unlockLiveCache&&unlockLiveCache.expires>now&&now>=(unlockLiveCache.fetchedAt||0)-1000) return unlockLiveCache;
  try{
    const pack=await fetchPatternUnlocks();
    const quotes=await fetchUnlockMarketData(pack.rows);
    unlockLiveCache={failed:false,asOf:pack.asOf,rebuilt:pack.rebuilt,fetchedAt:now,expires:now+unlockLiveTtl,rows:pack.rows,quotes};
    return unlockLiveCache;
  }catch{
    if(unlockLiveCache?.rows?.length) return {...unlockLiveCache,failed:true};
    unlockLiveCache={failed:true,asOf:null,rebuilt:null,fetchedAt:now,expires:now+5*60*1000,rows:[],quotes:{}};
    return unlockLiveCache;
  }
}
const blsSchedule='https://www.bls.gov/schedule/';
const fedSchedule='https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm';
const beaSchedule='https://www.bea.gov/news/schedule/full';
const macroDates=[
  ['2026-11-18','14:00','FOMC meeting minutes','Qoraalka kulanka FOMC','Fed','https://www.federalreserve.gov/newsevents/2026-November.htm'],
  ['2026-11-25','08:30','GDP, second estimate','Qiyaasta labaad ee GDP-ga','BEA',beaSchedule],
  ['2026-11-25','08:30','Personal income and outlays (PCE)','Dakhliga iyo kharashka shaqsiga (PCE)','BEA',beaSchedule],
  ['2026-11-25','14:00','Beige Book','Warbixinta Beige Book','Fed','https://www.federalreserve.gov/newsevents/2026-November.htm'],
  ['2026-12-08','08:30','U.S. international trade','Ganacsiga caalamiga ah ee Maraykanka','BEA',beaSchedule],
  ['2026-12-09','14:00','FOMC rate decision','Go’aanka dulsaarka FOMC','Fed','https://www.federalreserve.gov/newsevents/2026-december.htm'],
  ['2026-12-23','08:30','GDP, third estimate','Qiyaasta saddexaad ee GDP-ga','BEA',beaSchedule],
  ['2026-12-23','08:30','Personal income and outlays (PCE)','Dakhliga iyo kharashka shaqsiga (PCE)','BEA',beaSchedule],
  ['2026-12-30','14:00','FOMC meeting minutes','Qoraalka kulanka FOMC','Fed','https://www.federalreserve.gov/newsevents/2026-december.htm'],
  ...['01-27','03-17','04-28','06-09','07-28','09-15','10-27','11-17'].map(day=>['2027-'+day,'','FOMC meeting concludes (scheduled)','Dhammaadka kulanka FOMC (jadwalaysan)','Fed',fedSchedule])
].map(([date,time,title,so,agency,source])=>({date,time,title,so,agency,source}));
const calendarToday = zone => new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const daysAfter=(day,count)=>new Date(Date.parse(day+'T00:00:00Z')+count*86400000).toISOString().slice(0,10);
async function unlockRows(db,start,end='',limit=200){
  const live=await loadLiveUnlocks();
  const saved=await dbAll(db,"SELECT * FROM schedules WHERE kind='unlocks' AND event_date>=? AND (?='' OR event_date<?) ORDER BY event_date,id LIMIT 200",start,end,end);
  const liveRows=live.rows.map(x=>normalizeUnlock(x,live.quotes)).filter(x=>x.event_date>=start&&(!end||x.event_date<end));
  const merged=[...liveRows];
  for(const r of saved){
    const key=(r.title||'').toUpperCase().split(/\W+/)[0];
    if(!merged.some(x=>x.event_date===r.event_date&&(x.symbol===key||(x.title||'').toLowerCase()===(r.title||'').toLowerCase()))) merged.push(r);
  }
  return merged.sort((a,b)=>a.event_date.localeCompare(b.event_date)||String(a.symbol||'').localeCompare(String(b.symbol||''))).slice(0,limit);
}
const novemberRelease='https://www.bls.gov/news.release/archives/ximpim_11172026.htm';
const pncForecast='https://www.pnc.com/content/dam/pnc-com/pdf/aboutpnc/EconomicReports/neoandrounduparchives/PNC_Economics_Research_Weekly_Economic_Roundup_16_November_2026.pdf';
const publishedMacro=[
  ['08:30','Import prices (MoM)','Qiimaha wax soo dejinta (bil kasta)','BLS','+1.1%','+0.7%','+1.1%',novemberRelease],
  ['08:30','Export prices (MoM)','Qiimaha wax dhoofinta (bil kasta)','BLS','+1.1%','+0.4%','+2.4%',novemberRelease],
  ['09:15','Industrial production (MoM)','Wax-soo-saarka warshadaha (bil kasta)','Fed','−0.4%','+0.1%','+0.7%','https://www.federalreserve.gov/releases/g17/20261117/default.htm']
].map(([time,title,so,agency,actual,forecast,previous,source])=>({date:'2026-11-17',time,title,so,agency,actual,forecast,previous,source,forecastSource:pncForecast,importance:'medium'}));

const ffCalendarUrl='https://nfs.faireconomy.media/ff_calendar_thisweek.json';
const nyFedEffrUrl='https://markets.newyorkfed.org/api/rates/unsecured/effr/last/1.json';
const blsSeriesUrl=id=>'https://api.bls.gov/publicAPI/v1/timeseries/data/'+id;
const calendarValueTtl=60*60*1000;
let calendarValueCache=null;

async function calendarFetch(url,type='json',ms=10000){
  const res=await fetch(url,{headers:{accept:type==='json'?'application/json,text/plain':'text/plain'},signal:AbortSignal.timeout(ms)});
  if(!res.ok) throw Error('unavailable');
  return type==='json'?res.json():res.text();
}

function parseBlsSeries(json){
  const rows=(json?.Results?.series||[])[0]?.data||[];
  return rows
    .filter(r=>r&&r.value&&r.value!=='-'&&/^M(0?[1-9]|1[0-2])$/.test(r.period||''))
    .map(r=>({year:+r.year,month:+r.period.slice(1),value:+r.value,period:r.year+'-'+String(+r.period.slice(1)).padStart(2,'0')}))
    .filter(r=>Number.isFinite(r.value))
    .sort((a,b)=>a.period.localeCompare(b.period));
}
function monthAdd(period,delta){
  let y=+period.slice(0,4), m=+period.slice(5)+delta;
  while(m<=0){m+=12;y--;}
  while(m>12){m-=12;y++;}
  return y+'-'+String(m).padStart(2,'0');
}
function releaseReferenceMonth(date){ return monthAdd(String(date).slice(0,7),-1); }
function blsPeriod(series,period){ return (series||[]).find(r=>r.period===period)||null; }
function blsChange(series,period){
  const cur=blsPeriod(series,period), prev=blsPeriod(series,monthAdd(period,-1));
  if(!cur||!prev) return null;
  return cur.value-prev.value;
}
function blsPct(series,period,months){
  const cur=blsPeriod(series,period), prev=blsPeriod(series,monthAdd(period,-months));
  if(!cur||!prev||!prev.value) return null;
  return (cur.value/prev.value-1)*100;
}
function formatK(n){
  if(!Number.isFinite(n)) return '';
  const r=Math.round(n*10)/10;
  const body=Number.isInteger(r)?String(Math.abs(r)):Math.abs(r).toFixed(1);
  return (r>0?'+':r<0?'−':'')+body+'K';
}
function formatPct(n,digits=1){
  if(!Number.isFinite(n)) return '';
  const s=n.toFixed(digits);
  const v=Number(s);
  return (v>0?'+':v<0?'−':'')+s.replace('-','')+'%';
}
function formatRateRange(from,to){
  if(!Number.isFinite(from)||!Number.isFinite(to)) return '';
  return from.toFixed(2)+'–'+to.toFixed(2)+'%';
}
function eventValueKind(title){
  const s=String(title||'');
  if(/^Employment Situation$/i.test(s)||(/Non-Farm Employment Change/i.test(s)&&!/ADP/i.test(s))) return 'nfp';
  if(/^Consumer Price Index$/i.test(s)||/^CPI m\/m$/i.test(s)||/^CPI y\/y$/i.test(s)||/^Core CPI/i.test(s)) return 'cpi';
  if(/FOMC/i.test(s)||/Federal Funds Rate|Fed Interest Rate Decision/i.test(s)) return 'fomc';
  if(/\bGDP\b/i.test(s)) return 'gdp';
  if(/\bPCE\b|Personal income and outlays/i.test(s)) return 'pce';
  if(/rate decision|rate announcement|monetary policy/i.test(s)) return 'rate';
  return '';
}
function ffEventKind(row){
  const s=String(row.title||'');
  const c=String(row.country||'');
  if(c==='USD'&&/Non-Farm Employment Change/i.test(s)&&!/ADP/i.test(s)) return 'nfp';
  if(c==='USD'&&/^Unemployment Rate$/i.test(s)) return 'nfp-u';
  if(c==='USD'&&/^CPI m\/m$/i.test(s)) return 'cpi-mom';
  if(c==='USD'&&/^CPI y\/y$/i.test(s)) return 'cpi-yoy';
  if(c==='USD'&&/Core PCE|PCE Price Index/i.test(s)) return 'pce';
  if(c==='USD'&&/^GDP q\/q$/i.test(s)) return 'gdp';
  if(c==='USD'&&/Federal Funds Rate|Fed Interest Rate|FOMC Rate/i.test(s)) return 'fomc';
  if(/Interest Rate Decision|Cash Rate|Official Bank Rate|Main Refinancing Rate/i.test(s)) return 'rate:'+c;
  return '';
}
const countryCurrency={US:'USD',CA:'CAD',AU:'AUD',GB:'GBP',EU:'EUR',JP:'JPY',GB:'GBP'};

async function fetchCalendarValuePack(){
  const sources=[];
  const official={payrolls:[],unemp:[],cpiSa:[],cpiNsa:[]};
  let ffRows=[], fed=null;
  const tasks=[
    calendarFetch(ffCalendarUrl).then(data=>{ ffRows=Array.isArray(data)?data:[]; sources.push('Forex Factory'); }).catch(()=>{}),
    calendarFetch(blsSeriesUrl('CES0000000001')).then(json=>{ official.payrolls=parseBlsSeries(json); if(official.payrolls.length) sources.push('BLS'); }).catch(()=>{}),
    calendarFetch(blsSeriesUrl('LNS14000000')).then(json=>{ official.unemp=parseBlsSeries(json); if(official.unemp.length&&!sources.includes('BLS')) sources.push('BLS'); }).catch(()=>{}),
    calendarFetch(blsSeriesUrl('CUSR0000SA0')).then(json=>{ official.cpiSa=parseBlsSeries(json); if(official.cpiSa.length&&!sources.includes('BLS')) sources.push('BLS'); }).catch(()=>{}),
    calendarFetch(blsSeriesUrl('CUUR0000SA0')).then(json=>{ official.cpiNsa=parseBlsSeries(json); }).catch(()=>{}),
    calendarFetch(nyFedEffrUrl).then(json=>{
      const row=json?.refRates?.[0];
      if(row&&Number.isFinite(Number(row.targetRateFrom))&&Number.isFinite(Number(row.targetRateTo))){
        fed={from:Number(row.targetRateFrom),to:Number(row.targetRateTo),asOf:row.effectiveDate||'',effr:Number(row.percentRate)};
        sources.push('New York Fed');
      }
    }).catch(()=>{})
  ];
  await Promise.all(tasks);
  const ff={};
  for(const row of ffRows){
    const kind=ffEventKind(row);
    if(!kind) continue;
    const day=String(row.date||'').slice(0,10);
    if(!/^\d{4}-\d{2}-\d{2}$/.test(day)) continue;
    ff[day+'|'+kind]={forecast:String(row.forecast||'').trim(),previous:String(row.previous||'').trim(),actual:String(row.actual||'').trim(),title:row.title,country:row.country};
  }
  return {official,ff,fed,sources:[...new Set(sources)],fetchedAt:new Date().toISOString()};
}

async function loadCalendarValues(){
  const now=Date.now();
  if(calendarValueCache&&!calendarValueCache.stale&&now-calendarValueCache.at<calendarValueTtl) return calendarValueCache;
  try{
    const pack=await fetchCalendarValuePack();
    calendarValueCache={...pack,at:now,stale:false};
    return calendarValueCache;
  }catch{
    if(calendarValueCache&&(calendarValueCache.official||calendarValueCache.ff)){
      calendarValueCache={...calendarValueCache,stale:true};
      return calendarValueCache;
    }
    return {official:{payrolls:[],unemp:[],cpiSa:[],cpiNsa:[]},ff:{},fed:null,sources:[],fetchedAt:null,at:0,stale:true,failed:true};
  }
}

function applyCalendarValues(event,pack){
  const e={...event};
  const kind=eventValueKind(e.title);
  const date=e.date;
  const official=pack?.official||{};
  const ff=pack?.ff||{};
  const fill=(field,value)=>{ if(value&&(e[field]==null||e[field]==='')) e[field]=value; };
  const markForecast=()=>{ if(!e.forecast) e.forecastPending=true; };
  const markPrevious=()=>{ if(!e.previous) e.previousUnavailable=true; };

  if(kind==='nfp'){
    const ref=releaseReferenceMonth(date);
    const prevPeriod=monthAdd(ref,-1);
    const actualCh=blsChange(official.payrolls,ref);
    const prevCh=blsChange(official.payrolls,prevPeriod);
    const uAct=blsPeriod(official.unemp,ref);
    const uPrev=blsPeriod(official.unemp,prevPeriod);
    const ffN=ff[date+'|nfp']||{};
    const ffU=ff[date+'|nfp-u']||{};
    fill('actual', actualCh!=null?formatK(actualCh):'');
    fill('previous', prevCh!=null?formatK(prevCh):(ffN.previous||''));
    if(!e.forecast&&ffN.forecast){ e.forecast=ffN.forecast; e.forecastSource=ffCalendarUrl; }
    if(uAct) e.actualSub=uAct.value+'%';
    else if(ffU.actual) e.actualSub=ffU.actual;
    if(ffU.forecast) e.forecastSub=ffU.forecast;
    if(uPrev) e.previousSub=uPrev.value+'%';
    else if(ffU.previous) e.previousSub=ffU.previous;
    markForecast();
    markPrevious();
    return e;
  }

  if(kind==='cpi'){
    const ref=releaseReferenceMonth(date);
    const prevPeriod=monthAdd(ref,-1);
    const momAct=blsPct(official.cpiSa,ref,1);
    const momPrev=blsPct(official.cpiSa,prevPeriod,1);
    const yoyAct=blsPct(official.cpiNsa,ref,12);
    const yoyPrev=blsPct(official.cpiNsa,prevPeriod,12);
    const ffM=ff[date+'|cpi-mom']||{};
    const ffY=ff[date+'|cpi-yoy']||{};
    const combo=(mom,yoy,fallbackMom,fallbackYoy)=>{
      const a=mom!=null?formatPct(mom)+' MoM':(fallbackMom||'');
      const b=yoy!=null?formatPct(yoy)+' YoY':(fallbackYoy||'');
      return [a,b].filter(Boolean).join(' / ');
    };
    fill('actual', combo(momAct,yoyAct,'',''));
    fill('previous', combo(momPrev,yoyPrev,ffM.previous,ffY.previous));
    if(!e.forecast){
      const f=combo(null,null,ffM.forecast,ffY.forecast);
      if(f){ e.forecast=f; e.forecastSource=ffCalendarUrl; }
    }
    markForecast();
    markPrevious();
    return e;
  }

  if(kind==='fomc'){
    const range=pack?.fed?formatRateRange(pack.fed.from,pack.fed.to):'';
    const ffF=ff[date+'|fomc']||{};
    fill('previous', range||ffF.previous||'');
    if(!e.forecast&&ffF.forecast){ e.forecast=ffF.forecast; e.forecastSource=ffCalendarUrl; }
    markForecast();
    markPrevious();
    return e;
  }

  if(kind==='gdp'||kind==='pce'||kind==='rate'){
    const ccy=countryCurrency[e.country||(e.agency&&e.agency!=='Zaki News'?'US':'')]||'';
    const ffE=ff[date+'|'+kind]||(kind==='rate'&&ccy?ff[date+'|rate:'+ccy]:null)||{};
    if(!e.forecast&&ffE.forecast){ e.forecast=ffE.forecast; e.forecastSource=ffCalendarUrl; }
    fill('previous', ffE.previous||'');
    fill('actual', ffE.actual||'');
    markForecast();
    markPrevious();
    return e;
  }

  // Any other card with empty forecast should say TBA rather than a silent dash.
  markForecast();
  return e;
}

function calendarValuesFigures(ctx,pack){
  const names=(pack?.sources||[]).join(', ');
  if(!names) return '';
  const when=pack?.fetchedAt?new Intl.DateTimeFormat(ctx.lang==='en'?'en-GB':'so',{dateStyle:'medium',timeStyle:'short',timeZone:'America/New_York'}).format(new Date(pack.fetchedAt))+' ET':'';
  const stale=pack?.stale?t(ctx,' · xogta kaydsan',' · cached'):'';
  return t(ctx,'Natiijooyinka: '+names,'Figures: '+names)+(when?' · '+when:'')+stale;
}
function calendarValuesStatus(ctx,pack){
  const figures=calendarValuesFigures(ctx,pack);
  const schedule=t(ctx,'Jadwalka BLS / BEA / Federal Reserve','BLS / BEA / Federal Reserve schedule');
  return figures?schedule+' · '+figures:schedule;
}

function importanceFor(event){
  if(event.importance)return event.importance;
  if(/FOMC|\bGDP\b|\bPCE\b|Consumer Price Index|^Employment Situation$/i.test(event.title))return 'high';
  if(/Job Openings|Producer Price|Beige Book|International Trade|Import and Export|Productivity|Wages/i.test(event.title))return 'medium';
  return 'low';
}
function resultFields(ctx,event){
  const columns=[['actual','Dhabta','Actual'],['forecast','Saadaasha','Forecast'],['previous','Hore','Previous']];
  const tba=t(ctx,'Lama shaacin','TBA');
  const missing=t(ctx,'Lama heli karo','Unavailable');
  return '<dl class="calendar-results">'+columns.map(([name,so,en])=>{
    let body='', cls='';
    if(event[name]) body=escape(event[name]);
    else if(name==='forecast'&&event.forecastPending){ body=escape(tba); cls=' class="is-tba"'; }
    else if(name==='previous'&&event.previousUnavailable){ body=escape(missing); cls=' class="is-missing"'; }
    else body='—';
    const sub=event[name+'Sub']?'<small>'+escape(event[name+'Sub'])+'</small>':'';
    const source=name==='forecast'&&event.forecastSource?' '+publicLink(event.forecastSource,t(ctx,'Isha','Source')+' ↗'):'';
    return '<div data-result="'+name+'"><dt>'+t(ctx,so,en)+'</dt><dd'+cls+'>'+body+sub+source+'</dd></div>';
  }).join('')+'</dl>';
}
function importanceBadge(ctx,level){
  const label={high:['Sare','High'],medium:['Dhexe','Medium'],low:['Hoose','Low']}[level];
  const count={high:3,medium:2,low:1}[level];
  return '<span class="calendar-impact" data-impact="'+level+'"><span aria-hidden="true">'+'●'.repeat(count)+'</span> '+t(ctx,...label)+'</span>';
}
function calendarRange(ctx,today){
  const view=ctx.url.searchParams.get('view');
  const date=ctx.url.searchParams.get('date')||'';
  const exact=/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date;
  if(view==='yesterday')return {mode:view,start:daysAfter(today,-1),end:today,size:1};
  if(view==='today')return {mode:view,start:today,end:daysAfter(today,1),size:1};
  if(view==='next-week'){
    const weekday=new Date(today+'T00:00:00Z').getUTCDay();
    const start=daysAfter(today,(8-weekday)%7||7);
    return {mode:view,start,end:daysAfter(start,7),size:7};
  }
  if(view==='week')return {mode:view,start:today,end:daysAfter(today,7),size:7};
  if(view==='date'&&exact)return {mode:view,start:date,end:daysAfter(date,1),size:1};
  return {mode:'',start:today,end:'',size:7};
}
function calendarFilters(ctx,range){
  const links=[['',t(ctx,'Dhammaan','All upcoming')],['yesterday',t(ctx,'Shalay','Yesterday')],['today',t(ctx,'Maanta','Today')],['week',t(ctx,'7 maalmood','Next 7 days')],['next-week',t(ctx,'Toddobaadka dambe','Next week')]];
  const dates='<form action="/calendar" method="get" class="calendar-date-form">'+(ctx.lang==='en'?'<input type="hidden" name="lang" value="en">':'')+'<input type="hidden" name="view" value="date"><label for="calendar-date">'+t(ctx,'Dooro taariikh','Custom date')+'</label><input id="calendar-date" type="date" name="date" required value="'+range.start+'"><button>'+t(ctx,'Eeg','Go')+'</button></form>';
  return '<div class="calendar-range-controls"><nav class="calendar-tabs">'+links.map(([mode,label])=>'<a href="'+editionHref(ctx,'/calendar'+(mode?'?view='+mode:''))+'"'+(range.mode===mode?' aria-current="page"':'')+'>'+label+'</a>').join('')+'</nav>'+dates+'</div>';
}
function calendarFlag(code){
  const c=String(code||'').toUpperCase();
  if(!/^[A-Z]{2}$/.test(c)) return '';
  return String.fromCodePoint(...[...c].map(ch=>127397+ch.charCodeAt(0)));
}
const agencyLogoStem={
  Fed:'agency-fed',BEA:'agency-bea',BLS:'agency-bls',RBA:'agency-rba',BoC:'agency-boc',
  ECB:'agency-ecb',BoE:'agency-boe',BoJ:'agency-boj',ONS:'agency-ons'
};
function agencyInitials(label){
  const s=String(label||'').trim();
  if(!s) return '?';
  if(/^[A-Za-z]{2,4}$/.test(s)) return s.toUpperCase();
  const parts=s.split(/\s+/).filter(Boolean);
  if(parts.length>=2) return parts.slice(0,3).map(w=>w[0]).join('').toUpperCase();
  return s.replace(/[^A-Za-z]/g,'').slice(0,3).toUpperCase()||'?';
}
function agencyLogo(label,size){
  const dim=size||16;
  const letters=escape(agencyInitials(label));
  const alt=escape(label||'');
  const fallback='<span class="cal-logo-fallback ta-fallback" hidden aria-hidden="true">'+letters+'</span>';
  if(label==='Zaki News'&&typeof brandAssets!=='undefined'&&Object.hasOwn(brandAssets,'academy.png')){
    return '<img class="cal-logo" src="/brand-logo/academy.png" alt="'+alt+'" width="'+dim+'" height="'+dim+'" loading="lazy" onerror="this.hidden=true;if(this.nextElementSibling)this.nextElementSibling.hidden=false">'+fallback;
  }
  const stem=agencyLogoStem[label];
  const file=stem&&typeof assetLogoFile==='function'?assetLogoFile(stem):null;
  if(file) return '<img class="cal-logo" src="/asset-logo/'+file+'" alt="'+alt+'" width="'+dim+'" height="'+dim+'" loading="lazy" onerror="this.hidden=true;if(this.nextElementSibling)this.nextElementSibling.hidden=false">'+fallback;
  return '<span class="cal-logo-fallback ta-fallback" aria-hidden="true">'+letters+'</span>';
}
function agencyBadge(label){
  return '<span class="calendar-badge">'+agencyLogo(label,16)+'<span>'+escape(label)+'</span></span>';
}
function calendarCountry(ctx,code){
  const flag=calendarFlag(code);
  return '<span class="calendar-country">'+(flag?'<span class="cal-flag" aria-hidden="true">'+flag+'</span>':'')+escape(countryLabel(ctx,code))+'</span>';
}
function agencyFilterButton(key,label,on){
  const logo=key==='all'?'':agencyLogo(key==='fed'?'Fed':key==='bea'?'BEA':'BLS',16);
  return '<button type="button" data-agency-filter="'+key+'" aria-pressed="'+(on?'true':'false')+'">'+logo+escape(label)+'</button>';
}
function countryLabel(ctx,code){
  if(!code)return t(ctx,'Dal lama cayimin','Country unspecified');
  if(code==='EU')return t(ctx,'Aagga euro','Euro area');
  if(code==='US')return t(ctx,'Maraykanka','United States');
  return new Intl.DisplayNames([ctx.lang],{type:'region'}).of(code);
}
async function macroTable(ctx,rows,start,end,size){
  const fits=x=>x.date>=start&&(!end||x.date<end);
  const primary=rows.map(r=>({date:r.event_date,title:r.title,agency:'Zaki News',source:r.source,time:r.release_time,actual:r.actual,forecast:r.forecast,previous:r.previous,importance:r.importance,country:r.country,edited:true}));
  const bls=blsSnapshot.filter(e=>!(e.date==='2026-11-17'&&/Import and Export Price Indexes/.test(e.title))).map(e=>({...e,agency:'BLS',source:blsSchedule}));
  const timeline=[...macroDates,...publishedMacro,...foreignReleases,...bls];
  for(const entry of primary){
    const index=timeline.findIndex(e=>e.date===entry.date&&[e.title,e.so].some(name=>name?.toLowerCase()===entry.title.toLowerCase()));
    if(index<0)timeline.push(entry);
    else {
      const original=timeline[index];
      timeline[index]={...original,...entry,agency:original.agency,country:entry.country||original.country||'US',title:original.title,time:entry.time||original.time,forecastSource:undefined};
    }
  }
  const pack=await loadCalendarValues();
  const known=timeline.filter(fits).sort((a,b)=>a.date.localeCompare(b.date)||(a.time||'99').localeCompare(b.time||'99')).map(e=>applyCalendarValues(e,pack));
  const localized=(day,options)=>new Intl.DateTimeFormat(ctx.lang,{timeZone:'UTC',...options}).format(new Date(day+'T00:00:00Z'));
  const tag = label => ({Fed:'fed',BEA:'bea',BLS:'bls',RBA:'rba',BoC:'boc',ECB:'ecb',BoE:'boe',BoJ:'boj',ONS:'ons'})[label]||'news';
  const week=Array.from({length:size},(_,i)=>{
    const day=daysAfter(start,i);
    const count=known.filter(e=>e.date===day).length;
    return '<a href="#day-'+day+'" data-week-day="'+day+'"'+(day===calendarToday('America/New_York')?' class="calendar-today"':'')+'><span>'+escape(localized(day,{weekday:'short'}))+'</span><strong>'+day.slice(-2)+'</strong><small data-count>'+count+'</small></a>';
  }).join('');
  const list=known.map(e=>'<article class="calendar-release" data-date="'+e.date+'" data-time="'+(e.time||'')+'" data-country="'+escape(e.country||(e.agency==='Zaki News'?'':'US'))+'" data-agency="'+tag(e.agency)+'" data-title="'+escape(e.title)+'"'+(e.actual||e.edited?' data-reported':'')+'><div class="calendar-date"><strong>'+e.date.slice(-2)+'</strong><span>'+escape(localized(e.date,{month:'short'}))+'</span></div><div class="calendar-event">'+agencyBadge(e.agency)+calendarCountry(ctx,e.country||(e.agency==='Zaki News'?'':'US'))+importanceBadge(ctx,importanceFor(e))+'<h2>'+escape(t(ctx,e.so||e.title,e.title))+'</h2></div><div class="calendar-event-time"><span>'+escape(e.time||'—')+(e.time?' ET':'')+'</span>'+publicLink(e.source,t(ctx,'Isha','Source')+' ↗')+'</div>'+resultFields(ctx,e)+'</article>').join('');
  const statusLine=calendarValuesStatus(ctx,pack);
  return '<section data-feed="calendar" data-last-date="'+end+'" data-first-date="'+start+'" class="visual-calendar"><p class="feed-status calendar-status">'+escape(statusLine)+'</p><div class="calendar-overview"><div><h2>'+(size===1?escape(localized(start,{dateStyle:'long'})):t(ctx,'Toddobaadka muuqda','Seven-day overview'))+'</h2><p>'+t(ctx,'Dooro maalin si aad u eegto dhacdooyinka. Waqtiyada waa ET.','Choose a day to jump to its releases. Times are Eastern.')+'</p></div><nav class="calendar-week" aria-label="'+(size===1?escape(localized(start,{dateStyle:'long'})):t(ctx,'Toddobaadka muuqda','Seven-day overview'))+'">'+week+'</nav></div><p class="meta calendar-impact-note">'+t(ctx,'Muhiimaddu waa qiimaynta tifaftirka Zaki News.','Importance is a Zaki News editorial rating.')+'</p>'+releaseFilter(ctx,rows)+'<div class="calendar-filter">'+agencyFilterButton('all',t(ctx,'Dhammaan ilaha','All agencies'),true)+agencyFilterButton('fed','Federal Reserve',false)+agencyFilterButton('bea','BEA',false)+agencyFilterButton('bls','BLS',false)+'</div><p class="meta calendar-empty" hidden>'+t(ctx,'Dhacdooyin lagama helin xulashadan.','No releases match this selection.')+'</p><div class="feed-output calendar-releases">'+list+'</div></section><p class="calendar-sources">'+publicLink(blsSchedule,'BLS')+' · '+publicLink(beaSchedule,'BEA')+' · '+publicLink(fedSchedule,'Federal Reserve')+(calendarValuesFigures(ctx,pack)?' · '+escape(calendarValuesFigures(ctx,pack)):'')+'</p>';
}

const foreignReleases=[
['2026-11-18','GB','ONS','UK consumer prices (annual CPI)','Sicir-bararka UK (CPI sannadle)','https://www.ons.gov.uk/economy/inflationandpriceindices/bulletins/consumerpriceinflation/october2026','02:00','3.6%','3.5%'],
['2026-12-17','GB','BoE','UK monetary policy decision','Go’aanka siyaasadda lacagta UK','https://www.bankofengland.co.uk/monetary-policy/upcoming-mpc-dates'],
['2026-12-17','EU','ECB','Euro area monetary policy meeting','Kulanka siyaasadda lacagta ee aagga euro','https://www.ecb.europa.eu/press/calendars/mgcgc/html/index.en.html'],
['2026-12-09','CA','BoC','Bank of Canada rate announcement','Go’aanka dulsaarka Bangiga Kanada','https://www.bankofcanada.ca/press/upcoming-events/'],
['2026-12-08','AU','RBA','Reserve Bank monetary policy meeting concludes','Dhammaadka kulanka siyaasadda lacagta ee RBA','https://www.rba.gov.au/schedules-events/board-meeting-schedules.html'],
['2026-12-18','JP','BoJ','Bank of Japan monetary policy meeting concludes','Dhammaadka kulanka siyaasadda lacagta ee Bangiga Jabaan','https://www.boj.or.jp/en/mopo/mpmsche_minu/m_ref/mref250731a.pdf']
].map(([date,country,agency,title,so,source,time,actual,previous])=>({date,country,agency,title,so,source,time,actual,previous,importance:'high'}));
function releaseFilter(ctx,rows){
 const levels=[['all',t(ctx,'Dhammaan','All levels')],['high',t(ctx,'Sare oo keliya','High only')],['medium',t(ctx,'Dhexe oo keliya','Medium only')],['low',t(ctx,'Hoose oo keliya','Low only')]];
 const regions=[...new Set(['US',...foreignReleases.map(r=>r.country),...rows.map(r=>r.country).filter(Boolean)])];
 const select=(id,label,pairs)=>'<label>'+label+'<select data-cal-field="'+id+'">'+pairs.map(([v,l])=>'<option value="'+escape(v)+'">'+escape(l)+'</option>').join('')+'</select></label>';
 return '<div class="calendar-query">'+select('impact',t(ctx,'Muhiimadda','Importance'),levels)+select('country',t(ctx,'Dalka ama gobolka','Country or region'),[['all',t(ctx,'Dhammaan','All countries')],...regions.map(v=>[v,countryLabel(ctx,v)])])+'</div>';
}
