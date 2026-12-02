// Bitcoin Treasuries (CoinGecko public treasury data) and Top Assets by Market Cap
// (Nasdaq quote summary for market caps, Yahoo Finance chart for price and 30-day history,
// CoinGecko for BTC and ETH caps, World Gold Council / Silver Institute stock for metals). No API keys.
const btcTreasuryUrl='https://api.coingecko.com/api/v3/companies/public_treasury/bitcoin';
const btcTreasTtl=15*60, btcTreasStaleMs=24*3600*1000;
const assetsTtl=15*60, assetsStaleMs=24*3600*1000;
const goldTonnes=224200;       // World Gold Council total above-ground stock, end-Q3 2026
const silverOunces=58.7e9;     // Silver Institute cumulative mine production: 57B oz to 2023 + 0.82B (2024) + 0.85B (2025)
const ozPerTonne=32150.7466;
const assetUniverse=[
  ['AAPL','Apple','US','AAPL','AAPL','stocks','stock'],['MSFT','Microsoft','US','MSFT','MSFT','stocks','stock'],
  ['NVDA','NVIDIA','US','NVDA','NVDA','stocks','stock'],['GOOGL','Alphabet (Google)','US','GOOGL','GOOGL','stocks','stock'],
  ['AMZN','Amazon','US','AMZN','AMZN','stocks','stock'],['TSM','TSMC','TW','TSM','TSM','stocks','stock'],
  ['SPCX','SpaceX','US','SPCX','SPCX','stocks','stock'],['META','Meta Platforms','US','META','META','stocks','stock'],
  ['AVGO','Broadcom','US','AVGO','AVGO','stocks','stock'],['TSLA','Tesla','US','TSLA','TSLA','stocks','stock'],
  ['BRK-B','Berkshire Hathaway','US','BRK-B','BRK.B','stocks','stock'],['LLY','Eli Lilly','US','LLY','LLY','stocks','stock'],
  ['WMT','Walmart','US','WMT','WMT','stocks','stock'],['JPM','JPMorgan Chase','US','JPM','JPM','stocks','stock'],
  ['V','Visa','US','V','V','stocks','stock'],['ORCL','Oracle','US','ORCL','ORCL','stocks','stock'],
  ['MA','Mastercard','US','MA','MA','stocks','stock'],['XOM','Exxon Mobil','US','XOM','XOM','stocks','stock'],
  ['NFLX','Netflix','US','NFLX','NFLX','stocks','stock'],['COST','Costco','US','COST','COST','stocks','stock'],
  ['JNJ','Johnson & Johnson','US','JNJ','JNJ','stocks','stock'],['PLTR','Palantir','US','PLTR','PLTR','stocks','stock'],
  ['SPY','SPDR S&P 500 ETF','US','SPY','SPY','etf','etf'],['VOO','Vanguard S&P 500 ETF','US','VOO','VOO','etf','etf'],
  ['IVV','iShares Core S&P 500 ETF','US','IVV','IVV','etf','etf'],['QQQ','Invesco QQQ','US','QQQ','QQQ','etf','etf'],
  ['VTI','Vanguard Total Stock Market ETF','US','VTI','VTI','etf','etf'],['GLD','SPDR Gold Shares','US','GLD','GLD','etf','etf'],
  ['IBIT','iShares Bitcoin Trust ETF','US','IBIT','IBIT','etf','etf']
];

function flagEmoji(code){
  const c=String(code||'').toUpperCase();
  return /^[A-Z]{2}$/.test(c)?String.fromCodePoint(...[...c].map(ch=>127397+ch.charCodeAt(0))):'';
}
const countryNames={US:['Maraykan','United States'],JP:['Jabaan','Japan'],TW:['Taiwan','Taiwan'],CA:['Kanada','Canada'],GB:['Boqortooyada Midowday','United Kingdom'],DE:['Jarmalka','Germany'],FR:['Faransiis','France'],CN:['Shiinaha','China'],HK:['Hong Kong','Hong Kong'],KR:['Kuuriyada Koonfureed','South Korea'],AU:['Awstraaliya','Australia'],BR:['Brasiil','Brazil'],SE:['Iswiidhan','Sweden'],NO:['Norway','Norway'],NL:['Nederland','Netherlands'],ES:['Isbayn','Spain'],SG:['Singapore','Singapore'],TH:['Thailand','Thailand'],TR:['Turkiga','Turkey'],AE:['Imaaraadka','UAE'],BH:['Baxrayn','Bahrain'],MX:['Mexico','Mexico'],AR:['Arjentiina','Argentina'],PL:['Poland','Poland'],IL:['Israa\u2019iil','Israel'],CY:['Cyprus','Cyprus'],MT:['Malta','Malta'],KY:['Cayman Islands','Cayman Islands'],VG:['British Virgin Islands','British Virgin Islands'],JE:['Jersey','Jersey'],GI:['Gibraltar','Gibraltar'],PA:['Panama','Panama']};
function taCountryLabel(ctx,code){const n=countryNames[code];return n?t(ctx,...n):String(code||'');}
function countryCell(ctx,code){
  const f=flagEmoji(code);
  return '<span class="ta-country" title="'+escape(taCountryLabel(ctx,code))+'"><span class="ta-flag" aria-hidden="true">'+f+'</span><span class="ta-cc">'+escape(String(code||'').toUpperCase())+'</span></span>';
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
function tickerLabel(sym){return String(sym||'').replace(/\.US$/,'');}
function btcTreasuriesBody(ctx,data){
  const top=data.companies.slice(0,100);
  const sumTop=top.reduce((a,c)=>a+c.btc,0);
  const sumAll=data.companies.reduce((a,c)=>a+c.btc,0);
  const price=data.price;
  const rows=top.map((c,i)=>'<tr><td class="sm-num">'+(i+1)+'</td><td><span class="ta-name">'+escape(c.name)+'</span><span class="ta-sub-m">'+escape(tickerLabel(c.symbol))+' <span class="ta-flag">'+flagEmoji(c.country)+'</span></span></td><td class="ta-ticker ta-hide-m">'+escape(tickerLabel(c.symbol))+'</td><td class="ta-hide-m">'+countryCell(ctx,c.country)+'</td><td class="sm-num"><strong>'+fmtInt(c.btc)+'</strong></td><td class="sm-num">'+fmtCap(c.btc*price)+'</td><td class="sm-num ta-hide-m">'+(c.btc/21e6*100).toFixed(3)+'%</td></tr>').join('');
  const head='<tr><th class="sm-num">#</th><th>'+t(ctx,'Shirkadda','Company')+'</th><th class="ta-hide-m">Ticker</th><th class="ta-hide-m">'+t(ctx,'Dalka','Country')+'</th><th class="sm-num">BTC</th><th class="sm-num">'+t(ctx,'Qiimaha USD','USD value')+'</th><th class="sm-num ta-hide-m">'+t(ctx,'% sahayda','% of supply')+'</th></tr>';
  const status=macroStaleNote(ctx,data,btcTreasStaleMs);
  return '<div class="sm-page ta-page"><h1>Bitcoin Treasuries</h1>'+
    '<p class="sm-note">'+t(ctx,'Shirkadaha dadweynaha ee haysta Bitcoin, laga bilaabo kuwa ugu waaweyn.','Public companies that hold Bitcoin, largest first.')+'</p>'+
    '<section class="ta-stats"><div class="fw-card"><span>'+t(ctx,'100-ka ugu sarreeya','Top 100 total')+'</span><strong>'+fmtInt(sumTop)+' BTC</strong><small>'+fmtCap(sumTop*price)+'</small></div>'+
    '<div class="fw-card"><span>'+t(ctx,'Dhammaan shirkadaha dadweynaha','All public companies')+'</span><strong>'+fmtInt(sumAll)+' BTC</strong><small>'+fmtCap(sumAll*price)+' · '+data.companies.length+' '+t(ctx,'shirkadood','companies')+'</small></div>'+
    '<div class="fw-card"><span>'+t(ctx,'Qiimaha BTC','BTC price')+'</span><strong>'+fmtUsdPrice(price)+'</strong><small>'+t(ctx,'Qiimaha la isticmaalay','Used for USD values')+'</small></div></section>'+
    '<div class="sm-scroll"><table class="sm-table ta-table"><thead>'+head+'</thead><tbody>'+rows+'</tbody></table></div>'+
    '<p class="sm-updated sm-note">'+status+'</p>'+
    '<p class="sm-note">'+t(ctx,
      'Isha: CoinGecko, xogta khasnadaha shirkadaha dadweynaha. Tirooyinka way ka duwanaan karaan liisaska kale. mNAV ma jiro xog bilaash ah. Talo maaliyadeed maaha, DYOR.',
      'Source: CoinGecko public company treasury data. Totals can differ from other trackers. mNAV is not shown because no free source provides it. Not financial advice — DYOR.')+'</p></div>';
}
async function btcTreasuriesPage(ctx){
  const data=await loadBtcTreasuries();
  return layout(ctx,'Bitcoin Treasuries',terminalShell(ctx,btcTreasuriesBody(ctx,data)),{terminal:'bitcoin-treasuries',description:t(ctx,'Shirkadaha dadweynaha ee ugu badan haysta Bitcoin: BTC la haysto, qiimaha USD iyo wadarta.','Top public companies holding Bitcoin: BTC held, USD value and totals.')});
}

// ---------- Top assets ----------
async function assetChart(ySym){
  const j=await macroJson('https://query1.finance.yahoo.com/v8/finance/chart/'+encodeURIComponent(ySym)+'?range=1mo&interval=1d',7000);
  const r=j?.chart?.result?.[0];
  const closes=(r?.indicators?.quote?.[0]?.close||[]).filter(v=>Number.isFinite(v));
  const price=Number(r?.meta?.regularMarketPrice);
  if(closes.length<5||!Number.isFinite(price)) throw Error('No chart');
  const prev=closes[closes.length-2];
  return {price,change:(price/prev-1)*100,spark:closes.slice(-30).map(v=>+v.toFixed(4))};
}
async function nasdaqCap(sym,cls){
  const j=await macroJson('https://api.nasdaq.com/api/quote/'+encodeURIComponent(sym)+'/summary?assetclass='+cls,7000);
  const cap=Number(String(j?.data?.summaryData?.MarketCap?.value||'').replace(/[^0-9.]/g,''));
  if(!(cap>0)) throw Error('No cap');
  return cap;
}
async function fetchAssets(){
  const rows=[];
  const jobs=assetUniverse.map(async([id,name,country,ySym,nSym,cls,kind])=>{
    try{
      const [chart,cap]=await Promise.all([assetChart(ySym),nasdaqCap(nSym,cls)]);
      rows.push({id,name,country,kind,cap,price:chart.price,change:chart.change,spark:chart.spark});
    }catch{}
  });
  const metals=[['GC=F','gold',['Dahab','Gold'],goldTonnes*ozPerTonne],['SI=F','silver',['Lacag (Silver)','Silver'],silverOunces]].map(async([ySym,id,nm,oz])=>{
    try{const c=await assetChart(ySym);rows.push({id,name:nm,country:'',kind:'metal',cap:c.price*oz,price:c.price,change:c.change,spark:c.spark});}catch{}
  });
  const crypto=(async()=>{
    try{
      const cg=await macroJson('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=bitcoin,ethereum',7000);
      for(const [cid,ySym,id,name] of [['bitcoin','BTC-USD','BTC','Bitcoin'],['ethereum','ETH-USD','ETH','Ethereum']]){
        const m=cg.find(x=>x.id===cid); if(!m) continue;
        const c=await assetChart(ySym);
        rows.push({id,name,country:'',kind:'crypto',cap:m.market_cap,price:c.price,change:c.change,spark:c.spark});
      }
    }catch{}
  })();
  await Promise.all([...jobs,...metals,crypto]);
  rows.sort((a,b)=>b.cap-a.cap);
  if(rows.filter(r=>r.kind==='stock').length<12) throw Error('Too few assets');
  return {rows};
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
function topAssetsBody(ctx,data){
  const rows=data.rows.slice(0,50).map((r,i)=>{
    const nm=Array.isArray(r.name)?t(ctx,...r.name):r.name;
    const up=r.spark[r.spark.length-1]>=r.spark[0];
    const sub=r.kind==='stock'||r.kind==='etf'?'<span class="sm-name">'+escape(r.id)+'</span>':'<span class="sm-name">'+assetKindLabel(ctx,r.kind)+'</span>';
    return '<tr><td class="sm-num">'+(i+1)+'</td><td><span class="ta-name">'+escape(nm)+'</span>'+sub+'</td><td class="sm-num"><strong>'+fmtCap(r.cap)+'</strong></td><td class="sm-num ta-hide-m">'+fmtUsdPrice(r.price)+'</td><td class="sm-num"><span class="sm-chg '+chgClass(r.change)+'">'+fmtChg(r.change)+'</span></td><td class="ta-hide-m">'+sparkline(r.spark,up)+'</td><td class="ta-hide-m">'+(r.country?countryCell(ctx,r.country):'<span class="ta-cc">'+t(ctx,'Caalami','Global')+'</span>')+'</td></tr>';
  }).join('');
  const head='<tr><th class="sm-num">#</th><th>'+t(ctx,'Magaca','Name')+'</th><th class="sm-num">'+t(ctx,'Qiimaha suuqa','Market cap')+'</th><th class="sm-num ta-hide-m">'+t(ctx,'Qiimaha','Price')+'</th><th class="sm-num">'+t(ctx,'Maanta','Today')+'</th><th class="ta-hide-m">'+t(ctx,'30 maalmood','30 days')+'</th><th class="ta-hide-m">'+t(ctx,'Dalka','Country')+'</th></tr>';
  const status=macroStaleNote(ctx,data,assetsStaleMs);
  return '<div class="sm-page ta-page"><h1>'+t(ctx,'Hantida ugu qiimaha badan','Top Assets by Market Cap')+'</h1>'+
    '<p class="sm-note">'+t(ctx,'Dahab, lacag, saamiyada ugu waaweyn, Bitcoin, Ethereum iyo ETF-yada, loo kala sarreeyay qiimaha suuqa.','Gold, silver, the biggest stocks, Bitcoin, Ethereum and ETFs, ranked by market cap.')+'</p>'+
    '<div class="sm-scroll"><table class="sm-table ta-table"><thead>'+head+'</thead><tbody>'+rows+'</tbody></table></div>'+
    '<p class="sm-updated sm-note">'+status+'</p>'+
    '<p class="sm-note">'+t(ctx,
      'Isha: Nasdaq (qiimaha suuqa ee saamiyada iyo ETF-yada), Yahoo Finance (qiimaha iyo 30 maalmood), CoinGecko (BTC iyo ETH). Qiimaha dahabka iyo lacagta waa qiyaas: qiimaha mustaqbalka x wadarta la qodey (World Gold Council: '+fmtInt(goldTonnes)+' tonnes; Silver Institute: 58.7 bilyan oz oo la qodey). Shirkadaha aan lagu qorin Maraykanka (tusaale Aramco) wali lagama dhex helin. Talo maaliyadeed maaha, DYOR.',
      'Sources: Nasdaq (stock and ETF market caps), Yahoo Finance (price and 30-day history), CoinGecko (BTC and ETH). Gold and silver are estimates: futures price × total stock mined (World Gold Council: '+fmtInt(goldTonnes)+' tonnes of gold; Silver Institute: 58.7 billion oz of silver mined to date, much of it lost or dispersed). Companies not listed in the US (for example Aramco) are not covered yet. ETF value is the market cap shown by Nasdaq. Not financial advice — DYOR.')+'</p></div>';
}
async function topAssetsPage(ctx){
  const data=await loadAssets();
  const title=t(ctx,'Hantida ugu qiimaha badan','Top Assets by Market Cap');
  return layout(ctx,title,terminalShell(ctx,topAssetsBody(ctx,data)),{terminal:'top-assets',description:t(ctx,'Dahab, lacag, saamiyo, Bitcoin, Ethereum iyo ETF-yo loo kala sarreeyay qiimaha suuqa.','Gold, silver, stocks, Bitcoin, Ethereum and ETFs ranked by market cap.')});
}
