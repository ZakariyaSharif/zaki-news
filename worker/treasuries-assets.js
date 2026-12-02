// Bitcoin Treasuries (CoinGecko public treasury data) and Top 100 Assets by Market Cap
// (Nasdaq stock screener + ETF quote summary for market caps, Yahoo Finance chart for
// price and 30-day history, CoinGecko for crypto caps, World Gold Council / Silver Institute
// stock for metals). No API keys. Numbers are fetched, never invented.
const btcTreasuryUrl='https://api.coingecko.com/api/v3/companies/public_treasury/bitcoin';
const btcTreasTtl=15*60, btcTreasStaleMs=24*3600*1000;
const assetsTtl=15*60, assetsStaleMs=24*3600*1000;
const goldTonnes=224200;       // World Gold Council total above-ground stock, end-Q3 2026
const silverOunces=58.7e9;     // Silver Institute cumulative mine production: 57B oz to 2023 + 0.82B (2024) + 0.85B (2025)
const ozPerTonne=32150.7466;
const nasdaqScreenUrl='https://api.nasdaq.com/api/screener/stocks?tableonly=true&limit=20000&download=true';
const majorEtfs=[
  ['SPY','SPDR S&P 500 ETF','US'],['IVV','iShares Core S&P 500 ETF','US'],['VOO','Vanguard S&P 500 ETF','US'],
  ['QQQ','Invesco QQQ','US'],['VTI','Vanguard Total Stock Market ETF','US'],['GLD','SPDR Gold Shares','US'],
  ['IBIT','iShares Bitcoin Trust ETF','US'],['VEA','Vanguard FTSE Developed Markets ETF','US'],
  ['VWO','Vanguard FTSE Emerging Markets ETF','US'],['IEFA','iShares Core MSCI EAFE ETF','US'],
  ['IWF','iShares Russell 1000 Growth ETF','US'],['IEMG','iShares Core MSCI Emerging Markets ETF','US'],
  ['VUG','Vanguard Growth ETF','US'],['IJH','iShares Core S&P Mid-Cap ETF','US'],['VTV','Vanguard Value ETF','US'],
  ['AGG','iShares Core U.S. Aggregate Bond ETF','US'],['XLK','State Street Technology Select Sector SPDR ETF','US']
];
const nameAliases={
  'Alphabet':'Alphabet (Google)',
  'Taiwan Semiconductor Manufacturing Company':'TSMC',
  'Space Exploration Technologies':'SpaceX',
  'JP Morgan Chase &':'JPMorgan Chase',
  'JP Morgan Chase':'JPMorgan Chase',
  'ExxonMobil Holdings':'Exxon Mobil',
  'SK hynix':'SK hynix',
  'Eli Lilly and':'Eli Lilly',
  'Anthropic':'Anthropic'
};

function flagEmoji(code){
  const c=String(code||'').toUpperCase();
  return /^[A-Z]{2}$/.test(c)?String.fromCodePoint(...[...c].map(ch=>127397+ch.charCodeAt(0))):'';
}
const countryNames={US:['Maraykan','United States'],JP:['Jabaan','Japan'],TW:['Taiwan','Taiwan'],CA:['Kanada','Canada'],GB:['Boqortooyada Midowday','United Kingdom'],DE:['Jarmalka','Germany'],FR:['Faransiis','France'],CN:['Shiinaha','China'],HK:['Hong Kong','Hong Kong'],KR:['Kuuriyada Koonfureed','South Korea'],AU:['Awstraaliya','Australia'],BR:['Brasiil','Brazil'],SE:['Iswiidhan','Sweden'],NO:['Norway','Norway'],NL:['Nederland','Netherlands'],ES:['Isbayn','Spain'],SG:['Singapore','Singapore'],TH:['Thailand','Thailand'],TR:['Turkiga','Turkey'],AE:['Imaaraadka','UAE'],BH:['Baxrayn','Bahrain'],MX:['Mexico','Mexico'],AR:['Arjentiina','Argentina'],PL:['Poland','Poland'],IL:['Israa\u2019iil','Israel'],CY:['Cyprus','Cyprus'],MT:['Malta','Malta'],KY:['Cayman Islands','Cayman Islands'],VG:['British Virgin Islands','British Virgin Islands'],JE:['Jersey','Jersey'],GI:['Gibraltar','Gibraltar'],PA:['Panama','Panama'],CH:['Switzerland','Switzerland'],IE:['Ireland','Ireland'],IN:['Hindiya','India'],DK:['Denmark','Denmark'],BE:['Belgium','Belgium'],IT:['Italy','Italy'],FI:['Finland','Finland'],ZA:['South Africa','South Africa'],LU:['Luxembourg','Luxembourg'],BM:['Bermuda','Bermuda'],KY2:['Cayman Islands','Cayman Islands']};
const nasdaqCountry={
  'United States':'US','USA':'US','Taiwan':'TW','South Korea':'KR','Korea':'KR','Netherlands':'NL',
  'United Kingdom':'GB','Great Britain':'GB','Switzerland':'CH','Japan':'JP','Canada':'CA',
  'Germany':'DE','China':'CN','France':'FR','Australia':'AU','Denmark':'DK','Spain':'ES',
  'India':'IN','Belgium':'BE','Ireland':'IE','Brazil':'BR','Sweden':'SE','Norway':'NO',
  'Hong Kong':'HK','Singapore':'SG','Italy':'IT','Finland':'FI','South Africa':'ZA',
  'Luxembourg':'LU','Bermuda':'BM','Cayman Islands':'KY','Israel':'IL','Mexico':'MX'
};
function taCountryLabel(ctx,code){const n=countryNames[code];return n?t(ctx,...n):String(code||'');}
function countryCell(ctx,code){
  const f=flagEmoji(code);
  return '<span class="ta-country" title="'+escape(taCountryLabel(ctx,code))+'"><span class="ta-flag" aria-hidden="true">'+f+'</span><span class="ta-cc">'+escape(String(code||'').toUpperCase())+'</span></span>';
}
function countryFromNasdaq(name){
  const raw=String(name||'').trim();
  return nasdaqCountry[raw]||nasdaqCountry[raw.replace(/^The /,'')]||'';
}

function fmtCap(n){
  if(!Number.isFinite(n)) return 'n/a';
  if(n>=1e12) return '$'+(n/1e12).toFixed(3)+' T';
  if(n>=1e9) return '$'+(n/1e9).toFixed(2)+' B';
  return '$'+(n/1e6).toFixed(0)+' M';
}
function fmtUsdPrice(n){
  if(!Number.isFinite(n)) return 'n/a';
  return '$'+n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:n>=1000?2:2});
}
function fmtInt(n){return Number.isFinite(n)?Math.round(n).toLocaleString('en-US'):'n/a';}
function fmtChg(n){return Number.isFinite(n)?(n>0?'+':'')+n.toFixed(2)+'%':'n/a';}
function chgClass(n){return !Number.isFinite(n)||n===0?'is-flat':n>0?'is-in':'is-out';}

function parseCap(v){const n=Number(String(v||'').replace(/[^0-9.]/g,''));return n>0?n:0;}
function parsePx(v){const n=Number(String(v||'').replace(/[^0-9.]/g,''));return Number.isFinite(n)?n:NaN;}
function parseChg(v){const n=Number(String(v||'').replace(/[^0-9.-]/g,''));return Number.isFinite(n)?n:NaN;}
function yahooSymbol(sym){return String(sym||'').replaceAll('/','-').replaceAll('.','-');}
function displayTicker(sym){return yahooSymbol(String(sym||'').replace(/\.US$/,''));}

function cleanCompanyName(name){
  let n=String(name||'').replace(/\s+/g,' ').trim();
  n=n.replace(/\s*\([^)]*\)\s*$/,'');
  n=n.replace(/\s+(Class [A-Z](\s+(Common Stock|Capital Stock|Ordinary Shares|Subordinate Voting Shares))?|Common Stock( \([^)]*\))?|Ordinary Shares.*|American Depositary Shares.*|Sponsored ADR.*|New York Registry Shares.*|Capital Stock|Unsponsored American Dep.*|ADS)$/i,'');
  n=n.replace(/,?\s+(Incorporated|Corporation|Company|Limited|PBC|N\.V\.|S\.A\.|SE|Inc\.?|Corp\.?|Ltd\.?|plc)\.?$/i,'');
  n=n.replace(/\s+\(The\)$/i,'');
  n=n.replace(/^The\s+/i,'');
  n=n.replace(/\s+/g,' ').trim();
  for(const [k,v] of Object.entries(nameAliases)){
    if(n===k||n.startsWith(k)) return v;
  }
  return n||String(name||'').trim();
}
function nameKey(name){
  return cleanCompanyName(name).toLowerCase().replace(/[^a-z0-9]+/g,'');
}
const junkNameRe=/\b(Warrant|Warrants|Preferred|Preference|Right|Rights|Unit|Units|Debenture|Note|Notes|ZONES|Depositary Share(?!s))\b/i;

async function nasdaqGet(url,ms=15000){
  const response=await fetch(url,{headers:{accept:'application/json','user-agent':'Mozilla/5.0'},signal:AbortSignal.timeout(ms)});
  if(!response.ok) throw Error('Feed unavailable');
  return response.json();
}
async function mapPool(items,limit,fn){
  const out=new Array(items.length);
  let i=0;
  const worker=async()=>{
    while(i<items.length){
      const idx=i++;
      out[idx]=await fn(items[idx],idx);
    }
  };
  await Promise.all(Array.from({length:Math.min(limit,items.length||1)},()=>worker()));
  return out;
}

// ---------- Bitcoin Treasuries ----------
async function fetchBtcTreasuries(){
  const json=await macroJson(btcTreasuryUrl,9000);
  const companies=(json?.companies||[]).filter(c=>Number(c.total_holdings)>0).map(c=>({
    name:String(c.name||''),symbol:String(c.symbol||''),country:String(c.country||''),
    btc:Number(c.total_holdings),entry:Number(c.total_entry_value_usd)||null,value:Number(c.total_current_value_usd)||null
  })).sort((a,b)=>b.btc-a.btc);
  const price=Number(json.total_value_usd)/Number(json.total_holdings);
  if(companies.length<50||!Number.isFinite(price)) throw Error('Treasury data incomplete');
  return {companies,price,totalAll:Number(json.total_holdings),dominance:Number(json.market_cap_dominance)||null};
}
function btcTreasSnapshot(failed=false){return {...btcTreasurySnapshot,source:'snapshot',failed:!!failed};}
async function loadBtcTreasuries(){
  const key='btc-treasuries',now=Date.now(),hit=macroCache.get(key);
  if(hit&&hit.expires>now) return hit.value;
  try{
    const data={...await fetchBtcTreasuries(),source:'live',fetchedAt:Date.now()};
    macroCache.set(key,{expires:now+btcTreasTtl*1000,value:data});
    return data;
  }catch{
    const fb=hit?.value?.source==='live'?{...hit.value,failed:true}:btcTreasSnapshot(true);
    macroCache.set(key,{expires:now+120*1000,value:fb});
    return fb;
  }
}
function tickerLabel(sym){return displayTicker(sym);}
function btcTreasuriesBody(ctx,data){
  const top=data.companies.slice(0,100);
  const sumTop=top.reduce((a,c)=>a+c.btc,0);
  const sumAll=data.companies.reduce((a,c)=>a+c.btc,0);
  const price=data.price;
  const rows=top.map((c,i)=>{
    const ticker=tickerLabel(c.symbol);
    const sub='<span class="ta-sub-m">'+escape(ticker)+' <span class="ta-flag">'+flagEmoji(c.country)+'</span></span>';
    return '<tr data-ta-q="'+escape(searchHaystack(ctx,c.name,ticker,c.country))+'"><td class="sm-num">'+(i+1)+'</td><td>'+nameCell({name:c.name,ticker,id:ticker,kind:'stock',sub})+'</td><td class="ta-ticker ta-hide-m">'+escape(ticker)+'</td><td class="ta-hide-m">'+countryCell(ctx,c.country)+'</td><td class="sm-num"><strong>'+fmtInt(c.btc)+'</strong></td><td class="sm-num">'+fmtCap(c.btc*price)+'</td><td class="sm-num ta-hide-m">'+(c.btc/21e6*100).toFixed(3)+'%</td></tr>';
  }).join('');
  const head='<tr><th class="sm-num">#</th><th>'+t(ctx,'Shirkadda','Company')+'</th><th class="ta-hide-m">Ticker</th><th class="ta-hide-m">'+t(ctx,'Dalka','Country')+'</th><th class="sm-num">BTC</th><th class="sm-num">'+t(ctx,'Qiimaha USD','USD value')+'</th><th class="sm-num ta-hide-m">'+t(ctx,'% sahayda','% of supply')+'</th></tr>';
  const status=macroStaleNote(ctx,data,btcTreasStaleMs);
  return '<div class="sm-page ta-page"><h1>Bitcoin Treasuries</h1>'+
    '<p class="sm-note">'+t(ctx,'Shirkadaha dadweynaha ee haysta Bitcoin, laga bilaabo kuwa ugu waaweyn.','Public companies that hold Bitcoin, largest first.')+'</p>'+
    '<section class="ta-stats"><div class="fw-card"><span>'+t(ctx,'100-ka ugu sarreeya','Top 100 total')+'</span><strong>'+fmtInt(sumTop)+' BTC</strong><small>'+fmtCap(sumTop*price)+'</small></div>'+
    '<div class="fw-card"><span>'+t(ctx,'Dhammaan shirkadaha dadweynaha','All public companies')+'</span><strong>'+fmtInt(sumAll)+' BTC</strong><small>'+fmtCap(sumAll*price)+' · '+data.companies.length+' '+t(ctx,'shirkadood','companies')+'</small></div>'+
    '<div class="fw-card"><span>'+t(ctx,'Qiimaha BTC','BTC price')+'</span><strong>'+fmtUsdPrice(price)+'</strong><small>'+t(ctx,'Qiimaha la isticmaalay','Used for USD values')+'</small></div></section>'+
    '<div data-table-search>'+tableSearchBox(ctx)+
    '<div class="sm-scroll"><table class="sm-table ta-table"><thead>'+head+'</thead><tbody>'+rows+tableSearchEmptyRow(ctx,7)+'</tbody></table></div></div>'+
    '<p class="sm-updated sm-note">'+status+'</p>'+
    '<p class="sm-note">'+t(ctx,
      'Isha: CoinGecko, xogta khasnadaha shirkadaha dadweynaha. Tirooyinka way ka duwanaan karaan liisaska kale. mNAV ma jiro xog bilaash ah. Talo maaliyadeed maaha, DYOR.',
      'Source: CoinGecko public company treasury data. Totals can differ from other trackers. mNAV is not shown because no free source provides it. Not financial advice — DYOR.')+'</p>'+tableSearchScript()+'</div>';
}
async function btcTreasuriesPage(ctx){
  const data=await loadBtcTreasuries();
  return layout(ctx,'Bitcoin Treasuries',terminalShell(ctx,btcTreasuriesBody(ctx,data)),{terminal:'bitcoin-treasuries',description:t(ctx,'Shirkadaha dadweynaha ee ugu badan haysta Bitcoin: BTC la haysto, qiimaha USD iyo wadarta.','Top public companies holding Bitcoin: BTC held, USD value and totals.')});
}

// ---------- Top 100 assets ----------
async function assetChart(ySym){
  let last=null;
  for(const host of ['query1','query2']){
    try{
      const j=await macroJson('https://'+host+'.finance.yahoo.com/v8/finance/chart/'+encodeURIComponent(ySym)+'?range=1mo&interval=1d',7000);
      const r=j?.chart?.result?.[0];
      const closes=(r?.indicators?.quote?.[0]?.close||[]).filter(v=>Number.isFinite(v));
      const price=Number(r?.meta?.regularMarketPrice);
      if(closes.length<5||!Number.isFinite(price)) throw Error('No chart');
      const prev=closes[closes.length-2];
      return {price,change:(price/prev-1)*100,spark:closes.slice(-30).map(v=>+v.toFixed(4))};
    }catch(e){last=e;}
  }
  throw last||Error('No chart');
}
async function nasdaqCap(sym,cls){
  const j=await nasdaqGet('https://api.nasdaq.com/api/quote/'+encodeURIComponent(sym)+'/summary?assetclass='+cls,7000);
  const cap=parseCap(j?.data?.summaryData?.MarketCap?.value);
  if(!(cap>0)) throw Error('No cap');
  return cap;
}
function dedupeByName(rows){
  const seen=new Map();
  for(const r of rows){
    const k=nameKey(Array.isArray(r.name)?r.name[1]:r.name);
    if(!k) continue;
    const prev=seen.get(k);
    if(!prev||r.cap>prev.cap) seen.set(k,r);
  }
  return [...seen.values()];
}
async function fetchScreenedStocks(){
  const j=await nasdaqGet(nasdaqScreenUrl,20000);
  const raw=j?.data?.rows||[];
  const rows=[];
  for(const r of raw){
    const cap=parseCap(r.marketCap);
    const sym=String(r.symbol||'').trim();
    const name=String(r.name||'');
    if(!(cap>0)||!sym||junkNameRe.test(name)) continue;
    if(/[\^]/.test(sym)) continue;
    rows.push({
      id:displayTicker(sym),name:cleanCompanyName(name),country:countryFromNasdaq(r.country),kind:'stock',
      cap,price:parsePx(r.lastsale),change:parseChg(r.pctchange),spark:[],ySym:yahooSymbol(sym)
    });
  }
  return dedupeByName(rows).sort((a,b)=>b.cap-a.cap).slice(0,140);
}
async function fetchEtfRows(){
  const out=[];
  await mapPool(majorEtfs,6,async([id,name,country])=>{
    try{
      const cap=await nasdaqCap(id,'etf');
      out.push({id,name,country,kind:'etf',cap,price:NaN,change:NaN,spark:[],ySym:id});
    }catch{}
  });
  return out;
}
async function fetchCryptoRows(){
  const cg=await macroJson('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=15&page=1',8000);
  const want=new Set(['bitcoin','ethereum']);
  const rows=[];
  for(const m of Array.isArray(cg)?cg:[]){
    if(!want.has(m.id)&&!(Number(m.market_cap)>=8e10)) continue;
    const id=String(m.symbol||'').toUpperCase();
    const ySym=id+'-USD';
    rows.push({id,name:m.name==='Bitcoin'?'Bitcoin':m.name==='Ethereum'?'Ethereum':m.name,country:'',kind:'crypto',cap:Number(m.market_cap),price:Number(m.current_price),change:Number(m.price_change_percentage_24h),spark:[],ySym});
  }
  return rows;
}
async function fetchMetalRows(){
  const specs=[['GC=F','gold',['Dahab','Gold'],goldTonnes*ozPerTonne],['SI=F','silver',['Lacag (Silver)','Silver'],silverOunces]];
  const rows=[];
  await mapPool(specs,2,async([ySym,id,nm,oz])=>{
    try{
      const c=await assetChart(ySym);
      rows.push({id,name:nm,country:'',kind:'metal',cap:c.price*oz,price:c.price,change:c.change,spark:c.spark,ySym});
    }catch{}
  });
  return rows;
}
async function attachCharts(rows){
  await mapPool(rows,8,async row=>{
    if(row.kind==='metal'&&row.spark&&row.spark.length) return;
    try{
      const c=await assetChart(row.ySym);
      row.price=c.price;
      row.change=c.change;
      row.spark=c.spark;
    }catch{}
  });
  return rows;
}
async function fetchAssets(){
  const [stocks,etfs,crypto,metals]=await Promise.all([
    fetchScreenedStocks(),
    fetchEtfRows().catch(()=>[]),
    fetchCryptoRows().catch(()=>[]),
    fetchMetalRows().catch(()=>[])
  ]);
  const mixed=dedupeByName([...stocks,...etfs,...crypto,...metals]).sort((a,b)=>b.cap-a.cap).slice(0,120);
  await attachCharts(mixed);
  const rows=mixed.filter(r=>Number.isFinite(r.cap)&&r.cap>0).sort((a,b)=>b.cap-a.cap).slice(0,100);
  if(rows.length<80) throw Error('Too few assets');
  return {rows:rows.map(({ySym,...rest})=>rest)};
}
function assetsSnapshot(failed=false){return {...topAssetsSnapshot,source:'snapshot',failed:!!failed};}
async function loadAssets(){
  const key='top-assets',now=Date.now(),hit=macroCache.get(key);
  if(hit&&hit.expires>now) return hit.value;
  try{
    const data={...await fetchAssets(),source:'live',fetchedAt:Date.now()};
    macroCache.set(key,{expires:now+assetsTtl*1000,value:data});
    return data;
  }catch{
    const fb=hit?.value?.source==='live'?{...hit.value,failed:true}:assetsSnapshot(true);
    macroCache.set(key,{expires:now+180*1000,value:fb});
    return fb;
  }
}
function sparkline(values,up){
  if(!values||values.length<2) return '';
  const w=110,h=34,min=Math.min(...values),max=Math.max(...values),span=max-min||1;
  const pts=values.map((v,i)=>(i/(values.length-1)*w).toFixed(1)+','+(h-2-(v-min)/span*(h-4)).toFixed(1)).join(' ');
  return '<svg class="ta-spark '+(up?'is-in':'is-out')+'" viewBox="0 0 '+w+' '+h+'" width="'+w+'" height="'+h+'" aria-hidden="true"><polyline points="'+pts+'" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg>';
}
function assetKindLabel(ctx,k){return k==='metal'?t(ctx,'Macdan','Metal'):k==='crypto'?'Crypto':k==='etf'?'ETF':t(ctx,'Saamiga','Stock');}
function topAssetsTitle(ctx){return t(ctx,'100-ka hantida ugu qiimaha badan','Top 100 Assets by Market Cap');}
function topAssetsBody(ctx,data){
  const rows=data.rows.slice(0,100).map((r,i)=>{
    const nm=Array.isArray(r.name)?t(ctx,...r.name):r.name;
    const up=r.spark&&r.spark.length>=2?r.spark[r.spark.length-1]>=r.spark[0]:r.change>=0;
    const sub=r.kind==='stock'||r.kind==='etf'?'<span class="sm-name">'+escape(r.id)+'</span>':'<span class="sm-name">'+assetKindLabel(ctx,r.kind)+'</span>';
    return '<tr data-ta-q="'+escape(searchHaystack(ctx,nm,r.id,r.country))+'"><td class="sm-num">'+(i+1)+'</td><td>'+nameCell({name:nm,ticker:r.id,id:r.id,kind:r.kind,sub})+'</td><td class="sm-num"><strong>'+fmtCap(r.cap)+'</strong></td><td class="sm-num ta-hide-m">'+fmtUsdPrice(r.price)+'</td><td class="sm-num"><span class="sm-chg '+chgClass(r.change)+'">'+fmtChg(r.change)+'</span></td><td class="ta-hide-m">'+sparkline(r.spark,up)+'</td><td class="ta-hide-m">'+(r.country?countryCell(ctx,r.country):'<span class="ta-cc">'+t(ctx,'Caalami','Global')+'</span>')+'</td></tr>';
  }).join('');
  const head='<tr><th class="sm-num">#</th><th>'+t(ctx,'Magaca','Name')+'</th><th class="sm-num">'+t(ctx,'Qiimaha suuqa','Market cap')+'</th><th class="sm-num ta-hide-m">'+t(ctx,'Qiimaha','Price')+'</th><th class="sm-num">'+t(ctx,'Maanta','Today')+'</th><th class="ta-hide-m">'+t(ctx,'30 maalmood','30 days')+'</th><th class="ta-hide-m">'+t(ctx,'Dalka','Country')+'</th></tr>';
  const status=macroStaleNote(ctx,data,assetsStaleMs);
  const title=topAssetsTitle(ctx);
  return '<div class="sm-page ta-page"><h1>'+title+'</h1>'+
    '<p class="sm-note">'+t(ctx,'Dahab, lacag, saamiyada, Bitcoin, Ethereum iyo ETF-yada, 100-ka ugu sarreeya qiimaha suuqa.','Gold, silver, stocks, Bitcoin, Ethereum and ETFs, the top 100 by market cap.')+'</p>'+
    '<div data-table-search>'+tableSearchBox(ctx)+
    '<div class="sm-scroll"><table class="sm-table ta-table"><thead>'+head+'</thead><tbody>'+rows+tableSearchEmptyRow(ctx,7)+'</tbody></table></div></div>'+
    '<p class="sm-updated sm-note">'+status+'</p>'+
    '<p class="sm-note">'+t(ctx,
      'Isha: Nasdaq (qiimaha suuqa ee saamiyada ee suuqa Maraykanka iyo ADR-yada, iyo ETF-yada), Yahoo Finance (qiimaha iyo 30 maalmood), CoinGecko (crypto). Qiimaha dahabka iyo lacagta waa qiyaas: qiimaha mustaqbalka x wadarta la qodey (World Gold Council: '+fmtInt(goldTonnes)+' tonnes; Silver Institute: 58.7 bilyan oz oo la qodey). Shirkadaha aan suuqa Maraykanka ka list-garaysnayn (tusaale Aramco) wali lagama dhex helin. Hal shirkad, hal saf: share-class-yada isku midka ah waa la isku daray. Talo maaliyadeed maaha, DYOR.',
      'Sources: Nasdaq (US-listed stocks, ADRs and ETF market caps), Yahoo Finance (price and 30-day history), CoinGecko (crypto). Gold and silver are estimates: futures price × total stock mined (World Gold Council: '+fmtInt(goldTonnes)+' tonnes of gold; Silver Institute: 58.7 billion oz of silver mined to date, much of it lost or dispersed). Companies not listed in the US (for example Aramco) are not covered yet. One company, one row: duplicate share classes are merged. Not financial advice — DYOR.')+'</p>'+tableSearchScript()+'</div>';
}
async function topAssetsPage(ctx){
  const data=await loadAssets();
  const title=topAssetsTitle(ctx);
  return layout(ctx,title,terminalShell(ctx,topAssetsBody(ctx,data)),{terminal:'top-assets',description:t(ctx,'Dahab, lacag, saamiyo, Bitcoin, Ethereum iyo ETF-yo: 100-ka ugu qiimaha badan ee suuqa.','Gold, silver, stocks, Bitcoin, Ethereum and ETFs: the top 100 by market cap.')});
}
