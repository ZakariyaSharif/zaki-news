// Fed Rate Watch (next FOMC countdown + rate odds) and Altcoin Season Index.
// Sources: Polymarket public Gamma API (odds), NY Fed public EFFR API (target range), official FOMC calendar,
// CoinGecko public markets + Binance public market data (altcoin index). No API keys.
const fomcMeetings=[
  ['2026-01-27','2026-01-28'],['2026-03-17','2026-03-18'],['2026-04-28','2026-04-29'],['2026-06-16','2026-06-17'],
  ['2026-07-28','2026-07-29'],['2026-09-15','2026-09-16'],['2026-10-27','2026-10-28'],['2026-12-08','2026-12-09'],
  ['2027-01-26','2027-01-27'],['2027-03-16','2027-03-17'],['2027-04-27','2027-04-28'],['2027-06-08','2027-06-09'],
  ['2027-07-27','2027-07-28'],['2027-09-14','2027-09-15'],['2027-10-26','2027-10-27']
];
const fedCalendarUrl='https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm';
const gammaApi='https://gamma-api.polymarket.com';
const fedPmSlugs={'2026-12-09':'fed-decision-in-december-20260729232808632'};
const fedBandDefs=[
  ['cut50','50+ bps decrease',-2,['Hoos u dhac 50+ bps','Cut of 50+ bps']],
  ['cut25','25 bps decrease',-1,['Hoos u dhac 25 bps','Cut of 25 bps']],
  ['hold','No change',0,['Isbeddel la\u2019aan','No change']],
  ['hike25','25 bps increase',1,['Kor u kac 25 bps','Hike of 25 bps']],
  ['hike50','50+ bps increase',2,['Kor u kac 50+ bps','Hike of 50+ bps']]
];
const fedTtl=5*60, fedFailTtl=2*60, fedStaleMs=6*3600*1000;
const altTtl=6*3600, altFailTtl=10*60, altStaleMs=48*3600*1000;
const macroCache=new Map();

function etInstant(day,hour){
  const [y,m,d]=day.split('-').map(Number);
  for(const off of [4,5]){
    const ms=Date.UTC(y,m-1,d,hour+off);
    const h=Number(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hour:'numeric',hourCycle:'h23'}).format(ms));
    if(h===hour) return ms;
  }
  return Date.UTC(y,m-1,d,hour+5);
}

function nextFomc(now=Date.now()){
  for(const [startDay,decisionDay] of fomcMeetings){
    const decision=etInstant(decisionDay,14);
    if(decision>now) return {startDay,decisionDay,decision};
  }
  return null;
}

async function macroJson(url,ms=6000){
  const response=await fetch(url,{headers:{accept:'application/json'},signal:AbortSignal.timeout(ms)});
  if(!response.ok) throw Error('Feed unavailable');
  return response.json();
}

async function fedPolymarketEvent(meeting){
  const slug=fedPmSlugs[meeting.decisionDay];
  if(slug){
    const hit=(await macroJson(gammaApi+'/events?slug='+slug+'&limit=1'))?.[0];
    if(hit) return hit;
  }
  const month=new Date(meeting.decisionDay+'T12:00:00Z').toLocaleString('en-US',{month:'long',timeZone:'UTC'});
  const found=await macroJson(gammaApi+'/public-search?q='+encodeURIComponent('Fed decision in '+month)+'&limit_per_type=10');
  const lo=meeting.decision-2*86400000, hi=meeting.decision+3*86400000;
  const event=(found?.events||[]).find(e=>/^fed decision in/i.test(e.title||'')&&!e.closed&&Date.parse(e.endDate)>=lo&&Date.parse(e.endDate)<=hi);
  if(!event) throw Error('No market for this meeting');
  return event;
}

function fedRows(event){
  const markets=event?.markets||[];
  const rows=fedBandDefs.map(([key,title,step])=>{
    const m=markets.find(x=>x.groupItemTitle===title&&!x.closed);
    let prob=null;
    try{prob=Number(JSON.parse(m?.outcomePrices||'[]')[0]);}catch{}
    if(!Number.isFinite(prob)) return null;
    const back=v=>{const c=Number(v);return v==null||!Number.isFinite(c)?null:Math.min(1,Math.max(0,prob-c));};
    return {key,step,prob,d1:back(m.oneDayPriceChange),w1:back(m.oneWeekPriceChange),m1:back(m.oneMonthPriceChange)};
  });
  if(rows.some(r=>!r)) throw Error('Incomplete market');
  return rows;
}

async function fetchFedWatch(){
  const meeting=nextFomc();
  if(!meeting) throw Error('No upcoming meeting');
  const [event,effr]=await Promise.all([
    fedPolymarketEvent(meeting),
    macroJson('https://markets.newyorkfed.org/api/rates/unsecured/effr/last/1.json')
  ]);
  const ref=effr?.refRates?.[0];
  const from=Number(ref?.targetRateFrom), to=Number(ref?.targetRateTo);
  if(!Number.isFinite(from)||!Number.isFinite(to)) throw Error('No target range');
  return {
    source:'live',fetchedAt:Date.now(),meeting:{startDay:meeting.startDay,decisionDay:meeting.decisionDay},
    range:{from,to,effr:Number(ref.percentRate),effrDate:ref.effectiveDate},rows:fedRows(event)
  };
}

function fedWithMeeting(data){
  const meeting=nextFomc();
  const same=meeting&&data.meeting?.decisionDay===meeting.decisionDay;
  return {...data,next:meeting,rows:same?data.rows:[],mismatch:!same};
}

function fedSnapshot(failed=false){
  return fedWithMeeting({source:'snapshot',failed:!!failed,asOf:fedWatchSnapshot.asOf,meeting:fedWatchSnapshot.meeting,range:fedWatchSnapshot.range,rows:fedWatchSnapshot.rows});
}

async function loadFedWatch(timeoutMs=0){
  const key='fed-watch', now=Date.now();
  const hit=macroCache.get(key);
  if(hit&&hit.expires>now) return hit.value;
  const run=fetchFedWatch().then(d=>fedWithMeeting(d));
  const guarded=timeoutMs?Promise.race([run,new Promise((_,rej)=>setTimeout(()=>rej(Error('slow')),timeoutMs))]):run;
  try{
    const data=await guarded;
    macroCache.set(key,{expires:now+fedTtl*1000,value:data});
    return data;
  }catch{
    run.then(d=>macroCache.set(key,{expires:Date.now()+fedTtl*1000,value:d})).catch(()=>{});
    const fallback=fedSnapshot(true);
    if(!timeoutMs) macroCache.set(key,{expires:now+fedFailTtl*1000,value:fallback});
    return fallback;
  }
}

// ---------- Altcoin Season Index ----------
const altStableSyms=new Set(['usdt','usdc','usds','dai','usde','usd1','fdusd','pyusd','tusd','usdd','usdg','rlusd','busd','usdy','susds','susde','usdtb','buidl','ustb','eutbl','usdf','gusd','usdx','usdp','frax','lusd','crvusd','usyc','bfusd','usdo','usd0','xaut','paxg','u','ousd','usdgo','eursafo','eurc','usdt0']);
const altWrapRe=/(wrapped|staked|bridged|restaked|liquid staking|stablecoin|tokenized|stables|binance-peg|coinbase wrapped|lido|rocket pool)/i;

async function computeAltSeason(){
  const cg=await macroJson('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=100&page=1',8000);
  const coins=(Array.isArray(cg)?cg:[]).filter(c=>c.id!=='bitcoin'&&!altStableSyms.has(String(c.symbol).toLowerCase())&&!altWrapRe.test(c.name+' '+c.id)&&!/^(w|st|cb|wst)(btc|eth|eeth|beth|sol)$/i.test(c.symbol));
  const ret=async sym=>{
    const r=await fetch('https://data-api.binance.vision/api/v3/klines?symbol='+String(sym).toUpperCase()+'USDT&interval=1d&limit=91',{signal:AbortSignal.timeout(8000)});
    if(!r.ok) return null;
    const k=await r.json();
    if(!Array.isArray(k)||k.length<91) return null;
    const v=Number(k[90][4])/Number(k[0][4])-1;
    return Number.isFinite(v)?v:null;
  };
  const btc=await ret('btc');
  if(btc==null) throw Error('No BTC data');
  const found=[];
  await Promise.all(coins.map(async(c,i)=>{try{const r=await ret(c.symbol);if(r!=null) found.push({rank:i,sym:String(c.symbol).toUpperCase(),name:c.name,r});}catch{}}));
  found.sort((a,b)=>a.rank-b.rank);
  const top=found.slice(0,50);
  if(top.length<40) throw Error('Too few coins');
  const beat=top.filter(x=>x.r>btc).length;
  return {index:Math.round(beat/top.length*100),beat,total:top.length,btc90:btc,coins:top.map(({sym,name,r})=>({sym,name,r}))};
}

function altSnapshot(failed=false){
  return {...altSeasonSnapshot,source:'snapshot',failed:!!failed};
}

function altCached(){
  const hit=macroCache.get('alt-season');
  return hit&&hit.value?hit.value:altSnapshot();
}

async function loadAltSeason(){
  const key='alt-season', now=Date.now();
  const hit=macroCache.get(key);
  if(hit&&hit.expires>now) return hit.value;
  try{
    const data={...await computeAltSeason(),source:'live',fetchedAt:Date.now()};
    macroCache.set(key,{expires:now+altTtl*1000,value:data});
    return data;
  }catch{
    const fallback=hit?.value&&hit.value.source==='live'?{...hit.value,failed:true}:altSnapshot(true);
    macroCache.set(key,{expires:now+altFailTtl*1000,value:fallback});
    return fallback;
  }
}

function altZone(index){
  if(index<=25) return 'bitcoin';
  if(index>=75) return 'altcoin';
  return 'neutral';
}
function altZoneLabel(ctx,index){
  const z=altZone(index);
  return z==='bitcoin'?t(ctx,'Xilliga Bitcoin','Bitcoin Season'):z==='altcoin'?t(ctx,'Xilliga Altcoins','Altcoin Season'):t(ctx,'Aaagga dhexe','Neutral zone');
}

function macroHomeData(){
  return loadFedWatch(2500).then(fed=>({fed,alt:altCached()})).catch(()=>({fed:fedSnapshot(true),alt:altCached()}));
}

// ---------- rendering ----------
function macroAsOf(data){return data.source==='live'?data.fetchedAt:Date.parse(data.asOf);}
function macroStaleNote(ctx,data,staleMs){
  const at=macroAsOf(data);
  const stamp=utcStamp(ctx,new Date(at).toISOString());
  if(data.source==='live') return updatedLabel(ctx,data.fetchedAt)+' · '+stamp;
  const stale=data.failed||Date.now()-at>staleMs;
  return stale
    ?t(ctx,'Xogta tooska ah hadda lama heli karo. Waxaa la muujinayaa sawirkii ugu dambeeyay (hore): '+stamp+'.','Live data is temporarily unavailable. Showing the last saved snapshot (stale): '+stamp+'.')
    :t(ctx,'Sawirka la keydiyay: '+stamp+'.','Saved snapshot: '+stamp+'.');
}

function fmtProb(p){return p==null?'n/a':(p*100).toFixed(1)+'%';}
function fmtRate(n){return Number(n).toFixed(2)+'%';}
function fedBandLabel(ctx,range,row){
  const def=fedBandDefs.find(d=>d[0]===row.key);
  const shift=def[2]*0.25;
  const base=fmtRate(range.from+shift)+t(ctx,' ilaa ',' to ')+fmtRate(range.to+shift);
  if(Math.abs(def[2])<2) return base;
  return base+(def[2]<0?t(ctx,' ama ka hooseeya',' or lower'):t(ctx,' ama ka sarreeya',' or higher'));
}
function fedSum(rows,keys){return rows.filter(r=>keys.includes(r.key)).reduce((a,r)=>a+r.prob,0);}
function fedTopRow(rows){return rows.slice().sort((a,b)=>b.prob-a.prob)[0];}
function countdownParts(ms){
  const s=Math.max(0,Math.floor(ms/1000));
  return {d:Math.floor(s/86400),h:Math.floor(s%86400/3600),m:Math.floor(s%3600/60),s:s%60};
}
function etLabel(ctx,ms){
  const f=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',weekday:'short',day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'}).format(ms);
  return f+' ET';
}
function fomcRangeLabel(ctx,m){
  const en=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const so=['Janaayo','Febraayo','Maarso','Abriil','Maajo','Juun','Luuliyo','Agoosto','Sebteembar','Oktoobar','Nofeembar','Diseembar'];
  const [,sm,sd]=m.startDay.split('-').map(Number), [y,em,ed]=m.decisionDay.split('-').map(Number);
  const names=ctx.lang==='en'?en:so;
  return sm===em?(ctx.lang==='en'?names[sm-1]+' '+sd+' to '+ed+', '+y:sd+' ilaa '+ed+' '+names[sm-1]+' '+y):(ctx.lang==='en'?names[sm-1]+' '+sd+' to '+names[em-1]+' '+ed+', '+y:sd+' '+names[sm-1]+' ilaa '+ed+' '+names[em-1]+' '+y);
}

function countdownBoxes(ctx,ms,attr){
  const p=countdownParts(ms);
  const cell=(k,v,so,en)=>'<div class="fw-cell"><strong data-fw="'+k+'">'+String(v).padStart(2,'0')+'</strong><span>'+t(ctx,so,en)+'</span></div>';
  return '<div class="fw-count" '+attr+'>'+cell('d',p.d,'Maalmood','Days')+cell('h',p.h,'Saacadood','Hours')+cell('m',p.m,'Daqiiqo','Min')+cell('s',p.s,'Ilbiriqsi','Sec')+'</div>';
}

function fedCountdownScript(){
  return '<script>(function(){document.querySelectorAll("[data-fw-target]").forEach(function(el){var t=Date.parse(el.getAttribute("data-fw-target"));if(!t)return;function pad(n){return n<10?"0"+n:""+n}function tick(){var s=Math.max(0,Math.floor((t-Date.now())/1000));var v={d:Math.floor(s/86400),h:Math.floor(s%86400/3600),m:Math.floor(s%3600/60),s:s%60};for(var k in v){var n=el.querySelector("[data-fw="+k+"]");if(n)n.textContent=pad(v[k])}}tick();setInterval(tick,1000)})})();</script>';
}

function fedProbChart(ctx,data){
  const low=Math.round(Number(data.range.from)*100);
  const high=Math.round(Number(data.range.to)*100);
  const stepBps=25;
  const all=data.rows.map(r=>{
    const from=low+r.step*stepBps,to=high+r.step*stepBps;
    return {from,to,prob:r.prob,step:r.step,label:from+'\u2013'+to};
  });
  const bars=all.slice().sort((a,b)=>b.prob-a.prob).slice(0,2).sort((a,b)=>a.from-b.from);
  if(!bars.length) return '';
  const W=640,H=380,padL=52,padR=16,padT=40,padB=58;
  const plotW=W-padL-padR,plotH=H-padT-padB;
  const n=bars.length,gap=Math.min(28,plotW/(n*3)),barW=Math.min(78,(plotW-gap*(n+1))/n);
  const y=p=>padT+plotH*(1-p);
  const grid=[0,20,40,60,80,100].map(v=>{
    const yy=y(v/100).toFixed(1);
    return '<line x1="'+padL+'" x2="'+(W-padR)+'" y1="'+yy+'" y2="'+yy+'" class="fw-prob-grid"/>'+
      '<text x="'+(padL-8)+'" y="'+(Number(yy)+4)+'" text-anchor="end" class="fw-prob-ytick">'+v+'%</text>';
  }).join('');
  const startX=padL+(plotW-n*barW-(n-1)*gap)/2;
  const cols=bars.map((b,i)=>{
    const x=startX+i*(barW+gap);
    const h=plotH*Math.max(0,Math.min(1,b.prob));
    const top=y(Math.max(0,Math.min(1,b.prob)));
    const pct=(b.prob*100).toLocaleString('en-US',{maximumFractionDigits:b.prob>=0.1?1:2});
    const labelY=top-8;
    return '<g>'+
      '<rect class="fw-prob-bar" x="'+x.toFixed(1)+'" y="'+top.toFixed(1)+'" width="'+barW.toFixed(1)+'" height="'+Math.max(h,1).toFixed(1)+'" rx="4"/>'+
      '<text class="fw-prob-pct" x="'+(x+barW/2).toFixed(1)+'" y="'+labelY.toFixed(1)+'" text-anchor="middle">'+pct+'%</text>'+
      '<text class="fw-prob-xtick" x="'+(x+barW/2).toFixed(1)+'" y="'+(H-padB+22)+'" text-anchor="middle">'+escape(b.label)+'</text>'+
      '</g>';
  }).join('');
  const caption=t(ctx,'Fursadaha heerka bartilmaameedka ee kulanka '+fomcRangeLabel(ctx,data.next),'Target Rate Probabilities for the '+fomcRangeLabel(ctx,data.next)+' meeting');
  const sub=t(ctx,'Heerka bartilmaameedka hadda waa '+low+' ilaa '+high,'Current target rate is '+low+' to '+high);
  const axis=t(ctx,'Heerka bartilmaameedka (bps)','Target Rate (in bps)');
  return '<figure class="fw-prob">'+
    '<figcaption><strong>'+caption+'</strong><span>'+escape(sub)+'</span></figcaption>'+
    '<svg class="fw-prob-svg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+escape(caption)+'">'+
    grid+cols+
    '<text class="fw-prob-xlabel" x="'+(padL+plotW/2)+'" y="'+(H-10)+'" text-anchor="middle">'+escape(axis)+'</text>'+
    '</svg></figure>';
}
function fedBars(ctx,data){
  const rows=data.rows;
  const max=Math.max(0.05,...rows.map(r=>r.prob));
  return '<div class="fw-bars" role="list">'+rows.map(r=>{
    const def=fedBandDefs.find(d=>d[0]===r.key);
    const kind=def[2]<0?'cut':def[2]>0?'hike':'hold';
    return '<div class="fw-bar-row" role="listitem"><span class="fw-bar-label">'+escape(fedBandLabel(ctx,data.range,r))+(def[2]===0?'<em>'+t(ctx,'Hadda','Current')+'</em>':'')+'</span><span class="fw-bar-track"><span class="fw-bar fw-'+kind+'" style="width:'+Math.max(0.6,r.prob/max*100).toFixed(1)+'%"></span></span><strong>'+fmtProb(r.prob)+'</strong></div>';
  }).join('')+'</div>';
}

function fedTable(ctx,data){
  const head='<tr><th>'+t(ctx,'Heerka bartilmaameedka','Target range')+'</th><th>'+t(ctx,'Hadda','Now')+'</th><th>'+t(ctx,'1 maalin kahor','1 day ago')+'</th><th>'+t(ctx,'1 usbuuc kahor','1 week ago')+'</th><th>'+t(ctx,'1 bil kahor','1 month ago')+'</th></tr>';
  const body=data.rows.slice().reverse().map(r=>'<tr><td>'+escape(fedBandLabel(ctx,data.range,r))+'</td><td><strong>'+fmtProb(r.prob)+'</strong></td><td>'+fmtProb(r.d1)+'</td><td>'+fmtProb(r.w1)+'</td><td>'+fmtProb(r.m1)+'</td></tr>').join('');
  return '<div class="sm-scroll"><table class="fw-table"><thead>'+head+'</thead><tbody>'+body+'</tbody></table></div>';
}

function fedWatchBody(ctx,data){
  const next=data.next;
  const title='Fed Rate Watch';
  if(!next) return '<div class="sm-page fw-page"><h1>'+title+'</h1><p class="sm-empty">'+t(ctx,'Taariikhaha kulamada FOMC ee xiga wali lama daabicin.','Dates for later FOMC meetings have not been published yet.')+'</p></div>';
  const rangeTxt=fmtRate(data.range.from)+t(ctx,' ilaa ',' to ')+fmtRate(data.range.to);
  const cut=fedSum(data.rows,['cut25','cut50']), hold=fedSum(data.rows,['hold']), hike=fedSum(data.rows,['hike25','hike50']);
  const top=data.rows.length?fedTopRow(data.rows):null;
  const topLabel=top?t(ctx,...fedBandDefs.find(d=>d[0]===top.key)[3]):'';
  const summary=data.rows.length
    ?'<div class="fw-summary"><div class="fw-pill fw-cut"><span>'+t(ctx,'Dhimis','Cut')+'</span><strong>'+fmtProb(cut)+'</strong></div><div class="fw-pill fw-hold"><span>'+t(ctx,'Hayn','Hold')+'</span><strong>'+fmtProb(hold)+'</strong></div><div class="fw-pill fw-hike"><span>'+t(ctx,'Kor u qaadis','Hike')+'</span><strong>'+fmtProb(hike)+'</strong></div></div><p class="fw-lead">'+t(ctx,'Suuqa wuxuu ugu badan u qiimeeyay: ','Most likely: ')+'<strong>'+escape(topLabel)+' ('+fmtProb(top.prob)+')</strong></p>'
    :'';
  const chart=data.rows.length
    ?fedProbChart(ctx,data)+'<h2>'+t(ctx,'Fursadaha hadda iyo kuwii hore','Probabilities now and before')+'</h2>'+fedTable(ctx,data)
    :'<p class="sm-empty">'+t(ctx,'Fursadaha kulankan xog saxan lama heli karo hadda. Marka ay timaado ayaa la soo bandhigi doonaa.','Probabilities for this meeting are not available right now. They will appear when the market data returns.')+'</p>';
  const status=macroStaleNote(ctx,data,fedStaleMs);
  const methodNote=t(ctx,
    'Isha: Polymarket · fursadaha suuqa saadaasha (kuma salaysna CME FedWatch). Heerka hadda: NY Fed EFFR. Kuma jiraan talo maaliyadeed.',
    'Source: Polymarket · prediction-market odds, not CME FedWatch (which is derived from fed funds futures). Current range: NY Fed EFFR data. Not financial advice — DYOR.');
  const links='<a class="text-link" href="https://www.cmegroup.com/markets/interest-rates/cme-fedwatch-tool.html" target="_blank" rel="noopener noreferrer">CME FedWatch</a> · <a class="text-link" href="'+fedCalendarUrl+'" target="_blank" rel="noopener noreferrer">'+t(ctx,'Jadwalka rasmiga ah ee FOMC','Official FOMC calendar')+'</a>';
  return '<div class="sm-page fw-page"><h1>'+title+'</h1>'+
    '<p class="sm-note">'+t(ctx,'Waqtiga ilaa go\u2019aanka dulsaarka Fed iyo fursadaha suuqa ee isbeddelka.','Time to the next Fed rate decision, plus market odds for what comes out of it.')+'</p>'+
    '<section class="fw-hero"><div class="fw-card fw-card-count"><h2>'+t(ctx,'Kulanka FOMC ee xiga waa ku soo dhow yahay','The next FOMC meeting is in')+'</h2>'+countdownBoxes(ctx,next.decision-Date.now(),'data-fw-target="'+new Date(next.decision).toISOString()+'"')+
    '<p class="fw-when"><strong>'+escape(fomcRangeLabel(ctx,next))+'</strong> · '+t(ctx,'Go\u2019aanka: ','Decision: ')+escape(etLabel(ctx,next.decision))+'</p></div>'+
    '<div class="fw-card fw-card-range"><h2>'+t(ctx,'Heerka bartilmaameedka hadda','Current target range')+'</h2><div class="fw-range">'+rangeTxt+'</div><p class="fw-when">'+t(ctx,'Dulsaarka EFFR: ','EFFR: ')+fmtRate(data.range.effr)+' · '+escape(data.range.effrDate||'')+'</p></div></section>'+
    summary+chart+
    '<p class="sm-updated sm-note">'+status+'</p><p class="sm-note">'+methodNote+'</p><p class="sm-note">'+links+'</p>'+fedCountdownScript()+'</div>';
}

async function fedWatchPage(ctx){
  const data=await loadFedWatch();
  const title=t(ctx,'Fed Rate Watch','Fed Rate Watch');
  return layout(ctx,title,terminalShell(ctx,fedWatchBody(ctx,data)),{terminal:'fed-watch',description:t(ctx,'Tirinta kulanka FOMC ee xiga, heerka dulsaarka Fed iyo fursadaha suuqa ee dhimis, hayn ama kor u qaadis.','Countdown to the next FOMC meeting, the Fed target range and market odds for a cut, hold or hike.')});
}

function altGauge(index,idSuffix=''){
  const cx=130,cy=130,r=100;
  const pt=(v,rad=r)=>{const a=Math.PI*(1-v/100);return [cx+rad*Math.cos(a),cy-rad*Math.sin(a)];};
  const arc=(a,b,color)=>{const [x1,y1]=pt(a),[x2,y2]=pt(b);return '<path d="M'+x1.toFixed(1)+' '+y1.toFixed(1)+' A'+r+' '+r+' 0 0 1 '+x2.toFixed(1)+' '+y2.toFixed(1)+'" fill="none" stroke="'+color+'" stroke-width="18" stroke-linecap="butt"/>';};
  const [nx,ny]=pt(index,r-26);
  return '<svg class="as-gauge" viewBox="0 0 260 150" role="img" aria-label="'+index+' / 100">'+
    arc(0,25,'#f7931a')+arc(25,75,'#4b4540')+arc(75,100,'#8b5cf6')+
    '<line x1="'+cx+'" y1="'+cy+'" x2="'+nx.toFixed(1)+'" y2="'+ny.toFixed(1)+'" stroke="#fff" stroke-width="4" stroke-linecap="round"/><circle cx="'+cx+'" cy="'+cy+'" r="8" fill="#fff"/>'+
    '<text x="22" y="148" class="as-tick">0</text><text x="238" y="148" class="as-tick" text-anchor="end">100</text></svg>';
}

function altSeasonBody(ctx,data){
  const zone=altZone(data.index);
  const coins=data.coins||[];
  const top=coins.slice().sort((a,b)=>b.r-a.r).slice(0,10);
  const pct=n=>(n>0?'+':'')+(n*100).toFixed(1)+'%';
  const rows=top.map((c,i)=>'<tr><td class="sm-num">'+(i+1)+'</td><td><span class="sm-sym">'+escape(c.sym)+'</span> <span class="sm-name">'+escape(c.name)+'</span></td><td class="sm-num"><span class="sm-chg '+(c.r>data.btc90?'is-in':'is-out')+'">'+pct(c.r)+'</span></td></tr>').join('');
  const status=macroStaleNote(ctx,data,altStaleMs);
  return '<div class="sm-page as-page"><h1>'+t(ctx,'Tusaha Altcoin Season','Altcoin Season Index')+'</h1>'+
    '<p class="sm-note">'+t(ctx,'Ma Bitcoin baa hogaaminaya, mise altcoins-ku? Tusaha 0 ilaa 100 wuxuu eegaa 90-kii maalmood ee la soo dhaafay.','Is Bitcoin leading, or are altcoins? A 0 to 100 score over the last 90 days.')+'</p>'+
    '<section class="as-hero"><div class="fw-card as-card">'+altGauge(data.index)+'<div class="as-value as-'+zone+'">'+data.index+'<small>/100</small></div><div class="as-zone as-'+zone+'">'+altZoneLabel(ctx,data.index)+'</div>'+
    '<p class="as-count">'+t(ctx,data.beat+' ka mid ah '+data.total+' coin ee ugu sarreeya ayaa ka guulaystay Bitcoin 90 maalmood. BTC: '+pct(data.btc90)+'.',data.beat+' of the top '+data.total+' coins beat Bitcoin over 90 days. BTC: '+pct(data.btc90)+'.')+'</p>'+
    '<div class="as-legend"><span class="as-bitcoin">'+t(ctx,'0 ilaa 25 Bitcoin','0 to 25 Bitcoin season')+'</span><span class="as-neutral">'+t(ctx,'26 ilaa 74 dhexe','26 to 74 neutral')+'</span><span class="as-altcoin">'+t(ctx,'75 ilaa 100 Altcoins','75 to 100 Altcoin season')+'</span></div></div>'+
    '<div class="fw-card as-explain"><h2>'+t(ctx,'Sida loo akhriyo','How to read it')+'</h2><p>'+t(ctx,
      'Haddii 75% ama ka badan 50-ka coin ee ugu sarreeya ay ka guulaystaan Bitcoin 90-kii maalmood ee u dambeeyay, waa Altcoin Season. Haddii 25% ama ka yar ay ka guulaystaan, waa Bitcoin Season. Stablecoins iyo coins la duubay (wrapped) lama tiriyo.',
      'If 75% or more of the top 50 coins beat Bitcoin over the last 90 days, it is Altcoin Season. If 25% or fewer do, it is Bitcoin Season. Stablecoins and wrapped or staked coins are excluded.')+'</p>'+
    '<p>'+t(ctx,'Tusahan waa hab fiican oo lagu fahmo hadba meesha lacagtu u socoto, laakiin ma ahan calaamad iib ama iibsi.','It shows where money is rotating. It is context, not a buy or sell signal.')+'</p></div></section>'+
    '<h2 class="as-h">'+t(ctx,'10-ka coin ee ugu fiican 90 maalmood','Top 10 coins over 90 days')+'</h2><div class="sm-scroll"><table class="sm-table"><thead><tr><th class="sm-num">#</th><th>Coin</th><th class="sm-num">90d</th></tr></thead><tbody>'+rows+'</tbody></table></div>'+
    '<p class="sm-updated sm-note">'+status+'</p>'+
    '<p class="sm-note">'+t(ctx,
      'Isha: Zaki News waxay xisaabisaa iyadoo isticmaalaysa CoinGecko (market cap) iyo Binance (qiimaha spot). Qeexiddu waxay la mid tahay tusaha Blockchaincenter: 50 coin ee ugu sarreeya vs Bitcoin 90 maalmood. Talo maaliyadeed maaha, DYOR.',
      'Source: calculated by Zaki News from CoinGecko market caps and Binance spot prices. Same definition as the Blockchaincenter index: top 50 coins vs Bitcoin over 90 days. Not financial advice — DYOR.')+'</p></div>';
}

async function altSeasonPage(ctx){
  const data=await loadAltSeason();
  const title=t(ctx,'Tusaha Altcoin Season','Altcoin Season Index');
  return layout(ctx,title,terminalShell(ctx,altSeasonBody(ctx,data)),{terminal:'altcoin-season',description:t(ctx,'Tusaha Altcoin Season ee 0 ilaa 100: Bitcoin season ama altcoin season, iyadoo lagu salaynayo 90 maalmood.','Altcoin Season Index from 0 to 100: Bitcoin season or altcoin season, based on 90-day performance vs Bitcoin.')});
}

function macroHomeCards(ctx){
  const m=ctx.macro;
  if(!m) return '';
  const alt=m.alt, fed=m.fed;
  const zone=altZone(alt.index);
  const altCard='<a class="ed-macro-card" href="'+editionHref(ctx,'/altcoin-season')+'"><div class="ed-macro-head"><span>'+t(ctx,'Altcoin Season','Altcoin Season')+'</span><strong class="as-'+zone+'">'+alt.index+'<small>/100</small></strong></div><div class="ed-macro-meter"><i class="ed-macro-zone"></i><b style="left:'+alt.index+'%"></b></div><div class="ed-macro-foot"><span>'+altZoneLabel(ctx,alt.index)+'</span><span>Bitcoin 0 · Altcoins 100</span></div></a>';
  let fedCard='';
  if(fed.next){
    const top=fed.rows.length?fedTopRow(fed.rows):null;
    const hike=fedSum(fed.rows,['hike25','hike50']), cut=fedSum(fed.rows,['cut25','cut50']), hold=fedSum(fed.rows,['hold']);
    const lead=top?(top.key==='hold'?t(ctx,'Hayn ','Hold ')+fmtProb(hold):hike>=cut?t(ctx,'Kor u qaadis ','Hike ')+fmtProb(hike):t(ctx,'Dhimis ','Cut ')+fmtProb(cut)):'';
    fedCard='<a class="ed-macro-card" href="'+editionHref(ctx,'/fed-watch')+'"><div class="ed-macro-head"><span>'+t(ctx,'Kulanka FOMC ee xiga','Next FOMC')+'</span><strong>'+countdownParts(fed.next.decision-Date.now()).d+'<small> '+t(ctx,'maalmood','days')+'</small></strong></div>'+
      '<div class="ed-macro-foot"><span>'+t(ctx,'Heerka: ','Range: ')+fmtRate(fed.range.from)+' to '+fmtRate(fed.range.to)+'</span><span>'+escape(lead)+'</span></div></a>';
  }
  return '<div class="ed-macro">'+altCard+fedCard+'</div>';
}
