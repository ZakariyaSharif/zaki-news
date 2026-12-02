const debtSnapshot = {"date": "2026-11-13", "total": 40616678827092.07, "public": 32825322014326.67, "internal": 7791356812765.4, "snapshot": true};
const blsSnapshot = [{"date": "2026-10-02", "time": "08:30", "title": "Employment Situation"}, {"date": "2026-10-14", "time": "08:30", "title": "Real Earnings"}, {"date": "2026-10-14", "time": "08:30", "title": "Consumer Price Index"}, {"date": "2026-10-15", "time": "08:30", "title": "Producer Price Index"}, {"date": "2026-10-16", "time": "08:30", "title": "U.S. Import and Export Price Indexes"}, {"date": "2026-10-20", "time": "10:00", "title": "State Employment and Unemployment (Monthly)"}, {"date": "2026-10-21", "time": "10:00", "title": "Usual Weekly Earnings of Wage and Salary Workers"}, {"date": "2026-10-28", "time": "10:00", "title": "Quarterly Data Series on Business Employment Dynamics"}, {"date": "2026-10-28", "time": "10:00", "title": "Metropolitan Area Employment and Unemployment (Monthly)"}, {"date": "2026-10-29", "time": "10:00", "title": "Consumer Expenditures"}, {"date": "2026-10-30", "time": "08:30", "title": "Employment Cost Index"}, {"date": "2026-11-03", "time": "10:00", "title": "Job Openings and Labor Turnover Survey"}, {"date": "2026-11-05", "time": "08:30", "title": "Productivity and Costs"}, {"date": "2026-11-06", "time": "08:30", "title": "Employment Situation"}, {"date": "2026-11-10", "time": "08:30", "title": "Real Earnings"}, {"date": "2026-11-10", "time": "08:30", "title": "Consumer Price Index"}, {"date": "2026-11-13", "time": "08:30", "title": "Producer Price Index"}, {"date": "2026-11-17", "time": "08:30", "title": "U.S. Import and Export Price Indexes"}, {"date": "2026-11-18", "time": "10:00", "title": "Employer-Reported Workplace Injuries and Illnesses (Annual)"}, {"date": "2026-11-20", "time": "10:00", "title": "State Employment and Unemployment (Monthly)"}, {"date": "2026-12-01", "time": "10:00", "title": "Job Openings and Labor Turnover Survey"}, {"date": "2026-12-02", "time": "10:00", "title": "Metropolitan Area Employment and Unemployment (Monthly)"}, {"date": "2026-12-02", "time": "10:00", "title": "County Employment and Wages"}, {"date": "2026-12-04", "time": "08:30", "title": "Employment Situation"}, {"date": "2026-12-08", "time": "08:30", "title": "Productivity and Costs"}, {"date": "2026-12-10", "time": "08:30", "title": "Consumer Price Index"}, {"date": "2026-12-10", "time": "08:30", "title": "Real Earnings"}, {"date": "2026-12-15", "time": "08:30", "title": "Producer Price Index"}, {"date": "2026-12-16", "time": "10:00", "title": "Census of Fatal Occupational Injuries"}, {"date": "2026-12-16", "time": "10:00", "title": "Employer Costs for Employee Compensation"}, {"date": "2026-12-17", "time": "08:30", "title": "U.S. Import and Export Price Indexes"}, {"date": "2026-12-18", "time": "10:00", "title": "Work Experience of the Population (Annual)"}, {"date": "2026-12-18", "time": "10:00", "title": "State Employment and Unemployment (Monthly)"}, {"date": "2026-12-30", "time": "10:00", "title": "Metropolitan Area Employment and Unemployment (Monthly)"}];
const spendingApi='https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v1/accounting/mts/mts_table_1?filter=classification_desc:eq:Year-to-Date&sort=-record_date&page%5Bsize%5D=1';
const spendingSnapshot={value:773003666480.36,date:'2026-10-31',year:2027,snapshot:true};
const priceApi='https://api.exchange.coinbase.com';
const debtApi='https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v2/accounting/od/debt_to_penny?sort=-record_date&page%5Bsize%5D=1';
const marketCache = new Map();
async function marketData(key,ttl,load){
  const now=Date.now();
  let entry=marketCache.get(key);
  if(!entry||entry.expires<=now){
    entry={expires:now+ttl*1000,value:load()};
    marketCache.set(key,entry);
  }
  try{
    const data=await entry.value;
    return Response.json(data,{headers:{'cache-control':'public, max-age='+Math.max(0,Math.ceil((entry.expires-Date.now())/1000))}});
  }catch{
    if(marketCache.get(key)===entry) marketCache.delete(key);
    return Response.json({error:'unavailable'},{status:503,headers:{'cache-control':'no-store'}});
  }
}
async function remote(url,type='json'){
  const response=await fetch(url,{signal:AbortSignal.timeout(5500),headers:{accept:type==='json'?'application/json':'text/plain'}});
  if(!response.ok) throw Error('Feed unavailable');
  return type==='json'?response.json():response.text();
}
const usd = n => new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:2}).format(n);
function bucketCandles(rows,sourceInterval,interval){
  if(interval===sourceInterval)return rows;
  const offset=interval===604800?345600:0;
  const buckets=new Map();
  for(const [time,low,high,open,close,volume] of rows){
    const start=Math.floor((time-offset)/interval)*interval+offset;
    const current=buckets.get(start);
    if(current){
      current[1]=Math.min(current[1],low);
      current[2]=Math.max(current[2],high);
      current[4]=close;current[5]+=volume;
    }else buckets.set(start,[start,low,high,open,close,volume]);
  }
  const grouped=[...buckets.values()];
  if(rows[0]?.[0]!==grouped[0]?.[0])grouped.shift();
  return grouped;
}
function pricesFeed(){
  return marketData('prices',45,async()=>{
    const exchangeQuote=async symbol=>{
      const x=await remote(priceApi+'/products/'+symbol.toUpperCase()+'-USD/stats');
      const last=Number(x.last),open=Number(x.open);
      if(last<=0||open<=0||!Number.isFinite(last+open)) throw Error('Price unavailable');
      return {symbol,last,change:(last/open-1)*100,source:"Coinbase"};
    };
    const quoted=typeof tickerCoins!=='undefined'?tickerCoins:marketCoins;
    const prices=await Promise.allSettled(quoted.map(([symbol])=>exchangeQuote(symbol)));
    const items=prices.filter(x=>x.status==='fulfilled').map(x=>x.value);
    const ids={btc:'bitcoin',eth:'ethereum',sol:'solana',xrp:'ripple',bnb:'binancecoin',ada:'cardano',doge:'dogecoin',usdt:'tether',link:'chainlink',avax:'avalanche-2',sui:'sui',trx:'tron',near:'near',ltc:'litecoin',atom:'cosmos',dot:'polkadot'};
    const missing=quoted.filter(([symbol])=>!items.some(q=>q.symbol===symbol));
    if(missing.length){
      try {
        const url='https://api.coingecko.com/api/v3/simple/price?vs_currencies=usd&include_24hr_change=true&include_last_updated_at=true&ids='+missing.map(([symbol])=>ids[symbol]).join(',');
        const quotes=await remote(url);
        for(const [symbol] of missing){
          const q=quotes[ids[symbol]];
          if(q?.usd>0 && Number.isFinite(q.usd_24h_change) && Math.abs(Date.now()-q.last_updated_at*1000)<300000)
            items.push({symbol,last:q.usd,change:q.usd_24h_change,source:'CoinGecko'});
        }
      } catch {}
    }
    const unresolved=missing.filter(([symbol])=>!items.some(q=>q.symbol===symbol));
    const backups=await Promise.allSettled(unresolved.map(async ([symbol])=>{
      const q=await remote('https://www.bitstamp.net/api/v2/ticker/'+symbol+'usd/');
      const last=Number(q.last),change=Number(q.percent_change_24),time=Number(q.timestamp)*1000;
      if(!(last>0)||!Number.isFinite(last)||q.percent_change_24==null||q.percent_change_24===''||!Number.isFinite(change)||!(Math.abs(Date.now()-time)<300000)) throw Error('Invalid backup quote');
      return {symbol,last,change,source:'Bitstamp'};
    }));
    items.push(...backups.filter(r=>r.status==='fulfilled').map(r=>r.value));
    const still=unresolved.filter(([symbol])=>!items.some(q=>q.symbol===symbol));
    const binance=await Promise.allSettled(still.map(async ([symbol])=>{
      const q=await remote('https://api.binance.com/api/v3/ticker/24hr?symbol='+symbol.toUpperCase()+'USDT');
      const last=Number(q.lastPrice),change=Number(q.priceChangePercent);
      if(!(last>0)||!Number.isFinite(change)) throw Error('Invalid binance quote');
      return {symbol,last,change,source:'Binance'};
    }));
    items.push(...binance.filter(r=>r.status==='fulfilled').map(r=>r.value));
    if(!items.length) throw Error('No prices');
    return {items,fetchedAt:new Date().toISOString()};
  });
}
function gateBubbleTickers(){return marketData('gate-bubble-tickers',10,async()=>{
    const response=await fetch('https://api.gateio.ws/api/v4/spot/tickers',{signal:AbortSignal.timeout(12000)});
    if(!response.ok)throw Error('Tickers unavailable');
    const time=Date.parse(response.headers.get('date'));
    if(!Number.isFinite(time))throw Error('Undated response');
    const quotes={};
    for(const q of await response.json()){
      if(Object.hasOwn(bubbleGatePairs,q.currency_pair)&&Number(q.last)>0&&Number.isFinite(Number(q.change_percentage))){
        quotes[bubbleGatePairs[q.currency_pair]]={price:Number(q.last),day:Number(q.change_percentage),time};
      }
    }
    if(!Object.keys(quotes).length)throw Error('No tickers');
    return quotes;
  });;}
function feeds(ctx,path,db){
  if(path==='/data/liquidation-spot-prices'&&enabled(ctx,'liquidations'))return marketData('liq-okx-spot',10,async()=>{
    const response=await remote('https://www.okx.com/api/v5/market/tickers?instType=SPOT');
    const quotes={};
    for(const row of response.data||[]){
      const match=/^([A-Z0-9]+)-USDT$/.exec(row.instId);
      const price=Number(row.last),time=Number(row.ts);
      if(match&&Number.isFinite(price)&&price>0&&time>0)quotes[match[1]]={price,time};
    }
    if(!Object.keys(quotes).length)throw Error('No spot quotes');
    return quotes;
  });
  if(path==='/data/liquidation-btc-price'&&enabled(ctx,'liquidations'))return marketData('liquidation-btc-price',5,async()=>{
    const ticker=await remote(priceApi+'/products/BTC-USD/ticker');
    const price=Number(ticker.price),time=Date.parse(ticker.time);
    if(!Number.isFinite(price)||price<=0||!Number.isFinite(time))throw Error('Invalid trade');
    return {price,time};
  });
  if(path==='/data/unlock-exchange-prices')return marketData('unlock-exchange',10,async()=>{
    const response=await fetch('https://api.gateio.ws/api/v4/spot/tickers',{signal:AbortSignal.timeout(10000)});
    if(!response.ok)throw Error('Exchange unavailable');
    const timestamp=Date.parse(response.headers.get('date'))/1000;
    if(!Number.isFinite(timestamp))throw Error('Missing timestamp');
    const quotes={};
    for(const row of await response.json()){
      const symbol=String(row.currency_pair).split('_')[0];
      if(unlockGateSymbols.includes(symbol)&&row.currency_pair===symbol+'_USDT'&&Number(row.last)>0)quotes[symbol]={price:Number(row.last),timestamp};
    }
    return quotes;
  });
  if(path==='/data/unlock-prices')return marketData('unlock-prices',60,loadUnlockQuotes);
  if(path==='/data/liquidation-model'&&enabled(ctx,'liquidations')){
    const asset=ctx.url.searchParams.get('asset')||'BTC';
    if(!Object.hasOwn(scenarioSeed,asset))return text('Not found',404);
    return marketData('liq-model-'+asset,60,async()=>{
      const saved=scenarioSeed[asset];
      try{
        const raw=await remote('https://api.gateio.ws/api/v4/futures/usdt/candlesticks?contract='+asset+'_USDT&interval=1h');
        const rows=raw.map(r=>[Number(r.t)*1000,...['o','h','l','c','sum'].map(k=>Number(r[k]))]).filter(r=>r.every(Number.isFinite)&&r[3]>0&&r[2]>=r[3]&&r[5]>=0).sort((a,b)=>a[0]-b[0]);
        if(rows.length>=72&&rows.at(-1)[0]>=saved.at(-1)[0])return {rows};
      }catch{}
      return {rows:saved};
    });
  }
  if(path==='/data/bubble-tickers'&&enabled(ctx,'crypto-bubbles'))return gateBubbleTickers()
  if(path==='/data/bubble-spot'&&enabled(ctx,'crypto-bubbles'))return bubbleSpotFeed();
  if(path==='/data/crypto-bubbles'&&enabled(ctx,'crypto-bubbles'))return bubblesFeed();
  if(path==='/data/highlights'&&enabled(ctx,'highlights')) return highlightsFeed(ctx,db);
  if(path==='/data/fear-greed') return sentimentFeed();
  if(path==='/data/forex') return forexFeed();
  if(path==='/data/liquidations'&&enabled(ctx,'liquidations')) return liquidationHistory();
  if(path==='/data/prices'&&(enabled(ctx,'ticker')||enabled(ctx,'markets'))) return pricesFeed();
  if(path==='/data/chart'&&enabled(ctx,'charts')){
    const symbol=ctx.url.searchParams.get('coin')||'btc';
    if(!marketCoins.some(x=>x[0]===symbol))return text('Not found',404);
    const range=ctx.url.searchParams.get('interval')||ctx.url.searchParams.get('range')||'72h';
    const ranges={'15m':[900,900,876],'1h':[3600,3600,876],'4h':[3600,14400,219],'1d':[86400,86400,876],'1w':[86400,604800,75],'24h':[900,900,96],'72h':[3600,3600,72],'7d':[3600,3600,168],'30d':[21600,21600,120],'90d':[86400,86400,90]};
    if(!Object.hasOwn(ranges,range))return text('Not found',404);
    const [sourceInterval,interval,limit]=ranges[range];
    return marketData('chart-'+symbol+'-'+range,120,async()=>{
      const endpoint=priceApi+'/products/'+symbol.toUpperCase()+'-USD/candles?granularity='+sourceInterval;
      if(range==='1w'){
        const pair=({btc:'XBT',doge:'XDG'}[symbol]||symbol.toUpperCase())+'USD';
        const saved=weeklyHistory.assets[symbol];
        const merged=new Map(saved.map(row=>[row[0],row]));
        let checked=weeklyHistory.checked;
        try{
          const response=await remote('https://api.kraken.com/0/public/OHLC?pair='+pair+'&interval=10080');
          const series=Object.values(response.result||{}).find(Array.isArray)||[];
          let latest=0;
          for(const r of series){
            const bar=[r[0],r[3],r[2],r[1],r[4],r[6]].map(Number);
            if(bar.every(Number.isFinite)&&bar[1]>0&&bar[2]>=bar[1]&&bar[5]>=0){
              merged.set(bar[0],bar);latest=Math.max(latest,bar[0]);
            }
          }
          if(latest>=saved.at(-1)[0])checked=Math.floor(Date.now()/1000);
        }catch{}
        const candles=[...merged.values()].sort((a,b)=>a[0]-b[0]);
        return {interval,candles,points:candles.map(row=>[row[0],row[4]]),source:'Kraken',checked};
      }
      let rows;
      if(['15m','1h','4h','1d'].includes(range)){
        const end=Math.floor(Date.now()/1000/sourceInterval)*sourceInterval;
        const span=292*sourceInterval;
        const requests=[remote(endpoint)];
        for(let i=1;i<=2;i++){
          const until=end-(i*span);
          requests.push(remote(endpoint+'&start='+new Date((until-span)*1000).toISOString()+'&end='+new Date(until*1000).toISOString()));
        }
        const pages=await Promise.allSettled(requests);
        if(pages[0].status==='rejected')throw pages[0].reason;
        rows=[...pages[0].value];
        for(const page of pages.slice(1)){
          if(page.status==='rejected'||!Array.isArray(page.value)||!page.value.length)break;
          rows.push(...page.value);
        }
      }else rows=await remote(endpoint);
      const clean=[...new Map(rows.filter(r=>Array.isArray(r)&&r.length>=6&&r.every(Number.isFinite)&&r[1]>0&&r[2]>=r[1]&&r[3]>0&&r[4]>0).map(r=>[r[0],r])).values()].sort((a,b)=>a[0]-b[0]);
      const candles=bucketCandles(clean,sourceInterval,interval).slice(-limit);
      if(candles.length<2)throw Error('No candles');
      return {candles,points:candles.map(r=>[r[0],r[4]]),interval};
    });
  }
  if(path==='/data/debt'&&enabled(ctx,'debt')) return marketData('debt',3600,async()=>{
    const [upstream,mts]=await Promise.all([remote(debtApi).catch(()=>null),remote(spendingApi).catch(()=>null)]);
    const row=upstream?.data?.[0], spendingRow=mts?.data?.[0];
    const debt=row?{date:row.record_date,total:Number(row.tot_pub_debt_out_amt),public:Number(row.debt_held_public_amt),internal:Number(row.intragov_hold_amt)}:debtSnapshot;
    const spending=spendingRow&&Number(spendingRow.current_month_gross_outly_amt)>0?{value:Number(spendingRow.current_month_gross_outly_amt),date:spendingRow.record_date,year:Number(spendingRow.record_fiscal_year)}:spendingSnapshot;
    return {...debt,spending,history:[...historicDebt.filter(([day])=>day<debt.date),[debt.date,debt.total]]};
  });
  if(path==='/data/halving'&&enabled(ctx,'halving')) return marketData('halving',45,async()=>{
    const [latest,quote]=await Promise.all([remote('https://mempool.space/api/blocks').catch(()=>[]),remote(priceApi+'/products/BTC-USD/stats').catch(()=>null)]);
    const recent=Array.isArray(latest)?latest.filter(b=>Number.isInteger(b.height)&&Number.isFinite(b.timestamp)&&/^[a-f0-9]{64}$/.test(b.id)).slice(0,12):[];
    const height=recent[0]?.height||Number(await remote('https://mempool.space/api/blocks/tip/height','text'));
    if(!Number.isInteger(height)||height<840000) throw Error('Invalid height');
    const next=(Math.floor(height/210000)+1)*210000;
    const observed=Date.now();
    const targetTime=Math.max(observed,((recent[0]?.timestamp||Math.floor(observed/1000))+(next-height)*600)*1000);
    return {height,next,seconds:Math.max(0,Math.round((targetTime-observed)/1000)),observed,targetTime,price:Number(quote?.last)||null,blocks:recent.map(b=>({height:b.height,time:b.timestamp,id:b.id}))};
  });
  if(path==='/data/calendar'&&enabled(ctx,'calendar')) return marketData('bls',3600,async()=>{
    const raw=await remote('https://www.bls.gov/schedule/news_release/bls.ics','text').catch(()=>null);
    const pack=await loadCalendarValues().catch(()=>null);
    const attach=events=>(events||[]).map(e=>pack?applyCalendarValues({...e,agency:'BLS',country:'US'},pack,calendarToday('America/New_York')):e);
    if(!raw) return {events:attach(blsSnapshot),snapshot:true};
    const ics=raw.replace(/\r?\n[ \t]/g,'');
    const events=ics.split('BEGIN:VEVENT').slice(1).flatMap(block=>{
      const match=block.match(/^DTSTART[^:]*:(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2}))?/m);
      const summary=block.match(/^SUMMARY:(.+)/m)?.[1]?.trim().replace(/\\([,;])/g,'$1');
      return match&&summary?[{date:match.slice(1,4).join('-'),time:match[4]?match[4]+':'+match[5]:'',title:summary}]:[];
    }).sort((a,b)=>a.date.localeCompare(b.date));
    return {events:attach(events)};
  });
  return text('Not found',404);
}
function ticker(ctx,table=false){
  const entries=(table?marketCoins:coins).map(([symbol,name])=>{
    const label=coinIcon(symbol)+'<strong>'+name+'</strong>';
    const href=tradingViewChartHref('crypto',symbol);
    const attrs='href="'+escape(href)+'" target="_blank" rel="noopener noreferrer"';
    const coin=coinChartAnchor(symbol,label);
    const quote=marketCoins.some(([marketSymbol])=>marketSymbol===symbol);
    return quote
      ? '<div class="ed-chart-row" data-symbol="'+symbol+'" data-chart-href="'+escape(href)+'">'+coin+'<a class="ed-row-fill" '+attrs+'><span data-price>—</span></a><a class="ed-row-fill" '+attrs+'><small data-change></small></a></div>'
      : '<div class="ed-chart-row" data-chart-href="'+escape(href)+'">'+coin+'</div>';
  }).join('');
  return '<section class="'+(table?'market-prices':'wrap live-ticker')+'" data-feed="prices" aria-label="'+t(ctx,'Qiimaha crypto','Crypto prices')+'">'+entries+'<small class="feed-status">'+t(ctx,'Qiimaha waa la soo raraya…','Loading prices…')+'</small></section>';
}
async function loadUnlockQuotes(){
  const ids=Object.values(unlockPrices).map(asset=>asset[0]);
  const data=await remote('https://coins.llama.fi/prices/current/'+ids.join(','));
  const quotes={};
  for(const [symbol,[id]] of Object.entries(unlockPrices)){
    const q=data.coins?.[id];
    if(q?.symbol?.toUpperCase()===symbol&&Number.isFinite(q.price)&&q.price>0&&Number.isFinite(q.timestamp)&&q.timestamp>0)quotes[symbol]={price:q.price,timestamp:q.timestamp};
  }
  if(!Object.keys(quotes).length)throw Error('Missing quotes');
  return quotes;
}
let unlockQuoteCache=null;
async function refreshUnlockQuotes(){
  const response=await marketData('unlock-prices',60,loadUnlockQuotes);
  if(response.ok){
    const quotes=await response.json();
    if(quotes&&!quotes.error) unlockQuoteCache=quotes;
  }
  return unlockQuoteCache||{};
}
function unlockAsset(symbol){
  const bundled=unlockPrices[symbol];
  const live=unlockQuoteCache?.[symbol];
  if(live) return [bundled?.[0]||'',live.price,live.timestamp];
  return bundled;
}
const unlockGateSymbols=['KAITO','ZRO','H','XPL','WAL','GRVT','EIGEN','OP'];
const unlockPrices = {
  "KAITO": [
    "coingecko:kaito",
    0.1709273280652035,
    1795125182
  ],
  "ZRO": [
    "coingecko:layerzero",
    1.333218483,
    1795125485
  ],
  "XPL": [
    "coingecko:plasma",
    0.046544137,
    1795125485
  ],
  "WAL": [
    "coingecko:walrus-2",
    0.023863482100000003,
    1795125485
  ],
  "KNTQ": [
    "coingecko:kinetiq",
    0.22622773446902916,
    1795124516
  ],
  "GRVT": [
    "coingecko:grvt",
    0.1646869943,
    1795125485
  ],
  "EIGEN": [
    "coingecko:eigenlayer",
    0.12366258200000001,
    1795125485
  ],
  "OP": [
    "coingecko:optimism",
    0.073718082,
    1795125485
  ],
  "SOLV": [
    "coingecko:solv-protocol",
    0.00407846787,
    1795125485
  ],
  "H": [
    "coingecko:humanity",
    0.01533288475,
    1795125502
  ]
};
const unlockHours = {
  'KAITO/2026-11-20':'12:00','ZRO/2026-11-20':'11:00','H/2026-11-23':'10:13',
  'KNTQ/2026-11-27':'05:48','GRVT/2026-11-29':'16:00','EIGEN/2026-11-30':'23:44'
};

const unlockSupplySnapshot={
  ZRO:{circulating:399976127.73,total:1000000000,max:1000000000},
  XPL:{circulating:4988888888.89,total:10000000000,max:null},
  OP:{circulating:2290771093,total:4294967296,max:4294967296},
  EIGEN:{circulating:1023348758.46,total:1866045888.07,max:null},
  WAL:{circulating:2670833333,total:5000000000,max:5000000000},
  KNTQ:{circulating:324523645.77,total:1000000000,max:1000000000},
  KAITO:{circulating:241388889,total:1000000000,max:1000000000},
  H:{circulating:2160466197.43,total:10000000000,max:10000000000},
  SOLV:{circulating:5904733333,total:9660000000,max:9660000000},
  GRVT:{circulating:114312328,total:1000000000,max:1000000000}
};
let unlockSupplyCache=null;
async function loadUnlockSupply(){
  const ids=Object.values(unlockPrices).map(([id])=>id.replace(/^coingecko:/,''));
  const data=await remote('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids='+ids.join(',')+'&per_page=250');
  const out={};
  for(const [symbol,[id]] of Object.entries(unlockPrices)){
    const coin=Array.isArray(data)?data.find(c=>c.id===id.replace(/^coingecko:/,'')):null;
    const circulating=Number(coin?.circulating_supply);
    const max=Number(coin?.max_supply);
    const total=Number(coin?.total_supply);
    const cap=max>0?max:total;
    if(circulating>0&&cap>0) out[symbol]={circulating,total:cap,max:max>0?max:null};
  }
  if(!Object.keys(out).length) throw Error('Missing supply');
  return out;
}
async function refreshUnlockSupply(){
  const response=await marketData('unlock-supply',600,loadUnlockSupply);
  if(response.ok){
    const data=await response.json();
    if(data&&!data.error) unlockSupplyCache=data;
  }
  return unlockSupplyCache||unlockSupplySnapshot;
}
function unlockSupply(symbol){
  return unlockSupplyCache?.[symbol]||unlockSupplySnapshot[symbol]||null;
}
function usdPrice(n){
  if(!Number.isFinite(n)||n<=0) return '—';
  let s=Number(n.toPrecision(4)).toString();
  if(/e/i.test(s)){
    const [mant,exp]=s.split(/e/i);
    const e=Number(exp);
    const digits=mant.replace('.','');
    if(e<0) s='0.'+'0'.repeat(Math.max(0,-e-1))+digits;
  }
  return '$'+s;
}
function compactAmount(n){
  if(!Number.isFinite(n)) return '—';
  const abs=Math.abs(n);
  if(abs<1000) return n.toLocaleString('en-US',{maximumFractionDigits:2});
  const [div,suf]=abs>=1e9?[1e9,'B']:abs>=1e6?[1e6,'M']:[1e3,'K'];
  return (n/div).toLocaleString('en-US',{maximumFractionDigits:2,minimumFractionDigits:0})+suf;
}
function compactUsd(n){
  if(!Number.isFinite(n)) return '—';
  const abs=Math.abs(n);
  if(abs<1000) return '$'+n.toLocaleString('en-US',{maximumFractionDigits:2});
  const [div,suf]=abs>=1e9?[1e9,'B']:abs>=1e6?[1e6,'M']:[1e3,'K'];
  return '$'+(n/div).toLocaleString('en-US',{maximumFractionDigits:1,minimumFractionDigits:1})+suf;
}
function unlockSymbol(row){
  return (row.symbol||row.title.split(/[ ·]/)[0]||'').toUpperCase();
}
function rowUnlockQuote(row){
  if(Number.isFinite(row.price)&&row.price>0) return {price:row.price,ts:row.priceAt||0};
  const asset=unlockAsset(unlockSymbol(row));
  return asset?{price:asset[1],ts:asset[2]}:null;
}
function rowUnlockValue(row){
  if(Number.isFinite(Number(row.usd))&&Number(row.usd)>0) return Number(row.usd);
  const q=rowUnlockQuote(row);
  const amount=Number(row.amount);
  return q&&Number.isFinite(amount)?amount*q.price:null;
}
function rowUnlockSupply(row){
  if(Number(row.circulating)>0&&Number(row.total)>0) return {circulating:Number(row.circulating),total:Number(row.total)};
  return unlockSupply(unlockSymbol(row));
}
function unlockUpdatedLabel(ctx,live){
  const iso=live.rebuilt||(typeof live.asOf==='string'&&live.asOf.includes('T')?live.asOf:null)||(live.fetchedAt?new Date(live.fetchedAt).toISOString():'');
  const label=iso?new Date(iso).toISOString().replace('T',' ').replace(/\.\d+Z$/,' UTC'):(live.asOf||'');
  if(!label) return '';
  const stale=live.failed?t(ctx,' (kaydka ugu dambeeyay)',' (last cached snapshot)'):'';
  return t(ctx,'Waxaa la cusboonaysiiyay ','Updated ')+label+stale;
}
function unlockStamp(ts){
  if(!ts) return '';
  return new Date(ts*1000).toISOString().slice(0,16).replace('T',' ')+' UTC';
}
const unlockMonths=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function unlockState(row,now=Date.now()){
  const today=calendarToday('UTC');
  const hour=unlockHours[unlockSymbol(row)+'/'+row.event_date];
  const start=hour?Date.parse(row.event_date+'T'+hour+':00Z'):null;
  const isToday=row.event_date===today;
  const isPast=row.event_date<today||(isToday&&start!=null&&start<=now);
  return {isToday,isPast};
}
function unlockWhenLabel(ctx,row,short=false){
  const [year,month,day]=row.event_date.split('-').map(Number);
  if(ctx.lang==='en') return short?unlockMonths[month-1]+' '+day:unlockMonths[month-1]+' '+day+', '+year;
  const so=['Jannaayo','Febraayo','Maarso','Abriil','Maajo','Juun','Luuliyo','Agoosto','Sebtembar','Oktoobar','Nofeembar','Diseembar'];
  const soShort=['Jan','Feb','Mar','Abr','Majo','Juun','Luul','Ago','Seb','Okt','Nof','Dis'];
  return short?day+' '+soShort[month-1]:day+' '+so[month-1]+' '+year;
}
function unlockTimeHint(ctx,row){
  const hour=unlockHours[unlockSymbol(row)+'/'+row.event_date];
  if(hour) return hour+' UTC';
  return t(ctx,'Waqtiga lama sheegin','Time not announced');
}
function unlockCountdown(ctx,row,now=Date.now()){
  const state=unlockState(row,now);
  if(state.isToday) return {kind:'today',text:t(ctx,'Maanta','Today')};
  if(state.isPast) return {kind:'past',text:t(ctx,'Dhaafay','Passed')};
  const hour=unlockHours[unlockSymbol(row)+'/'+row.event_date];
  if(hour){
    const start=Date.parse(row.event_date+'T'+hour+':00Z');
    const ms=Math.max(0,start-now);
    const d=Math.floor(ms/86400000);
    const h=Math.floor((ms%86400000)/3600000);
    const parts=[];
    if(d) parts.push(ctx.lang==='en'?d+'d':d+'m');
    if(h||!d) parts.push(ctx.lang==='en'?h+'h':h+'s');
    return {kind:d<=1?'soon':'later',text:ctx.lang==='en'?'in '+parts.join(' '):parts.join(' ')+' gudahood'};
  }
  const today=calendarToday('UTC');
  const days=Math.round((Date.parse(row.event_date+'T00:00:00Z')-Date.parse(today+'T00:00:00Z'))/86400000);
  if(days<=0) return {kind:'today',text:t(ctx,'Maanta','Today')};
  if(days===1) return {kind:'soon',text:t(ctx,'Berri','Tomorrow')};
  return {kind:'later',text:ctx.lang==='en'?'in '+days+'d':days+'m gudahood'};
}
function unlockTokenParts(row){
  const raw=String(row.title||'').trim();
  const official=String(row.symbol||'').toUpperCase();
  if(raw.includes('·')){
    const left=raw.split('·')[0].trim();
    const name=raw.split('·').slice(1).join('·').trim();
    const sym=(official||left).toUpperCase();
    return {sym,name:name&&name.toUpperCase()!==sym?name:'',title:raw};
  }
  if(official){
    const name=raw.toUpperCase()===official?'':(raw.toUpperCase().startsWith(official)?raw.slice(official.length).replace(/^[ ·\-:]+/,'').trim():raw);
    return {sym:official,name:name&&name.toUpperCase()!==official?name:'',title:raw};
  }
  return {sym:'',name:raw,title:raw};
}
function unlockTokenCell(row){
  const {sym,name}=unlockTokenParts(row);
  const icon=coinIcon((sym||name||'?').toLowerCase());
  if(!sym) return '<div class="uk-token">'+icon+'<span class="uk-token-text"><strong class="uk-sym uk-title">'+escape(name)+'</strong></span></div>';
  return '<div class="uk-token">'+icon+'<span class="uk-token-text"><strong class="uk-sym">'+escape(sym)+'</strong>'+(name?'<span class="uk-name" title="'+escape(name)+'">'+escape(name)+'</span>':'')+'</span></div>';
}
function unlockSupplyPct(row){
  const amount=Number(row.amount);
  const supply=rowUnlockSupply(row);
  if(supply&&supply.circulating>0&&Number.isFinite(amount)&&amount>=0) return {pct:100*amount/supply.circulating,basis:'circ'};
  if(row.supply!=null&&Number.isFinite(Number(row.supply))) return {pct:Number(row.supply),basis:'total'};
  return {pct:null,basis:null};
}
function formatUnlockPct(pct){
  if(!Number.isFinite(pct)) return '—';
  const digits=pct>=10?1:pct>=1?2:pct>=0.01?2:4;
  return pct.toLocaleString('en-US',{maximumFractionDigits:digits,minimumFractionDigits:0})+'%';
}
function unlockTier(pct){
  if(!Number.isFinite(pct)) return 'none';
  if(pct>=1) return 'large';
  if(pct>=0.1) return 'mid';
  return 'small';
}
function unlockPctCell(ctx,row){
  const info=unlockSupplyPct(row);
  const pct=info.pct;
  if(!Number.isFinite(pct)) return '<span class="uk-muted">—</span>';
  const tier=unlockTier(pct);
  const bar=Math.max(pct>=0.05?4:0,Math.min(100,pct));
  const basis=info.basis==='circ'?t(ctx,'ee sahayda wareegaysa','of circulating supply'):t(ctx,'ee wadarta sahayda','of total supply');
  const title=formatUnlockPct(pct)+' '+basis;
  return '<div class="uk-pct" title="'+escape(title)+'"><span class="uk-pill uk-tier-'+tier+'">'+formatUnlockPct(pct)+'</span><span class="uk-pct-bar" aria-hidden="true"><i style="width:'+bar.toFixed(2)+'%"></i></span></div>';
}
function unlockDateCell(ctx,row){
  const hour=unlockHours[unlockSymbol(row)+'/'+row.event_date];
  const count=unlockCountdown(ctx,row);
  const hint=unlockTimeHint(ctx,row);
  const when='<time datetime="'+escape(row.event_date+(hour?'T'+hour+':00Z':''))+'" title="'+escape(hint)+'"><span class="uk-date-full">'+escape(unlockWhenLabel(ctx,row))+'</span><span class="uk-date-short">'+escape(unlockWhenLabel(ctx,row,true))+'</span></time>';
  return '<div class="uk-date">'+when+'<span class="uk-count uk-count-'+count.kind+'">'+escape(count.text)+'</span></div>';
}
function unlockSupplyCell(ctx,row){
  return unlockPctCell(ctx,row);
}
function unlockDetails(ctx,row){
  const symbol=unlockSymbol(row);
  const quote=rowUnlockQuote(row);
  const stamp=quote?(row.priceSource||'CoinGecko')+(quote.ts?' · '+unlockStamp(quote.ts):''):'';
  const price=quote?'<span data-stream="'+(unlockGateSymbols.includes(symbol)?'gate':'')+'" data-time="'+(quote.ts||'')+'" data-unlock-price="'+escape(symbol)+'" title="'+escape(stamp)+'">'+usdPrice(quote.price)+'</span>':'—';
  return '<td class="uk-col-date">'+unlockDateCell(ctx,row)+'</td><td class="uk-num uk-col-price">'+price+'</td>';
}
function unlockOutlookChart(ctx,rows){
  const today=calendarToday('UTC');
  const until=daysAfter(today,30);
  const bag=new Map();
  for(const r of rows){
    if(r.event_date<today||r.event_date>=until) continue;
    const sym=unlockSymbol(r);
    const value=rowUnlockValue(r);
    if(!(value>0)) continue;
    const cur=bag.get(sym)||{value:0};
    cur.value+=value;
    bag.set(sym,cur);
  }
  const items=[...bag.entries()].sort((a,b)=>b[1].value-a[1].value).slice(0,10);
  if(!items.length) return '';
  const max=items[0][1].value;
  const bars=items.map(([sym,info])=>{
    const w=Math.max(3,Math.round(100*info.value/max));
    return '<div class="unlock-bar-row"><span class="unlock-bar-name">'+coinIcon(sym.toLowerCase())+' '+escape(sym)+'</span><span class="unlock-bar-track"><i style="width:'+w+'%"></i></span><span class="unlock-bar-val">'+compactUsd(info.value)+'</span></div>';
  }).join('');
  return '<section class="unlock-outlook"><h2>'+t(ctx,'Qiimaha furitaanka 30-ka maalmood ee soo socda','Unlock value over the next 30 days')+'</h2>'+bars+'</section>';
}
function unlockSummaryCards(ctx,rows){
  if(!rows.length) return '';
  const today=calendarToday('UTC');
  const weekEnd=daysAfter(today,7);
  const upcoming=rows.filter(r=>r.event_date>=today);
  const week=upcoming.filter(r=>r.event_date<weekEnd);
  const weekVal=week.reduce((s,r)=>s+(rowUnlockValue(r)||0),0);
  let biggest=null,best=-1;
  for(const r of upcoming){
    const v=rowUnlockValue(r);
    if(Number.isFinite(v)&&v>best){best=v;biggest=r;}
  }
  const biggestBits=biggest?unlockTokenParts(biggest):null;
  const weekN=week.length;
  const weekCount=ctx.lang==='en'?(weekN+' unlock'+(weekN===1?'':'s')):weekN+' furitaan';
  return '<section class="uk-cards" aria-label="'+t(ctx,'Soo koobidda furitaanka','Unlock summary')+'">'+
    '<article class="uk-card"><p class="uk-card-kicker">'+t(ctx,'7-da maalmood ee soo socota','Next 7 days')+'</p><p class="uk-card-value">'+compactUsd(weekVal)+'</p><p class="uk-card-sub">'+escape(weekCount)+'</p></article>'+
    '<article class="uk-card">'+(biggest?'<p class="uk-card-kicker">'+t(ctx,'Kan ugu weyn ee soo socda','Biggest upcoming')+'</p><p class="uk-card-value">'+compactUsd(best)+'</p><p class="uk-card-sub"><span class="uk-card-sym">'+escape(biggestBits.sym)+'</span> · '+escape(unlockWhenLabel(ctx,biggest))+'</p>':'<p class="uk-card-kicker">'+t(ctx,'Kan ugu weyn ee soo socda','Biggest upcoming')+'</p><p class="uk-card-value">—</p>')+'</article>'+
    '<article class="uk-card"><p class="uk-card-kicker">'+t(ctx,'Furitaannada soo socda','Upcoming unlocks')+'</p><p class="uk-card-value">'+upcoming.length.toLocaleString('en-US')+'</p><p class="uk-card-sub">'+t(ctx,'Dhacdooyin la xaqiijiyay','Verified events')+'</p></article>'+
  '</section>';
}
function unlockSortScript(){
  return '<script>(function(){document.querySelectorAll("[data-uk-table]").forEach(function(root){var table=root.querySelector("table");if(!table||!table.tBodies[0])return;var body=table.tBodies[0];var buttons=root.querySelectorAll("[data-uk-sort]");function dataRows(){return Array.prototype.filter.call(body.rows,function(r){return!r.classList.contains("ta-search-empty")})}function val(row,key){var cell=row.querySelector("[data-uk-key=\\""+key+"\\"]");if(!cell)return null;var raw=cell.getAttribute("data-sort-value");if(raw===null||raw==="")return null;var n=Number(raw);return Number.isFinite(n)?n:raw}function sortBy(key,dir){var rows=dataRows();var empty=body.querySelector("tr.ta-search-empty");rows.sort(function(a,b){var av=val(a,key),bv=val(b,key);if(av==null&&bv==null)return 0;if(av==null)return 1;if(bv==null)return -1;if(typeof av==="number"&&typeof bv==="number")return (av-bv)*dir;return String(av).localeCompare(String(bv))*dir});rows.forEach(function(r){body.appendChild(r)});if(empty)body.appendChild(empty);buttons.forEach(function(btn){var on=btn.getAttribute("data-uk-sort")===key;btn.setAttribute("aria-sort",on?(dir>0?"ascending":"descending"):"none")})}buttons.forEach(function(btn){btn.addEventListener("click",function(){var key=btn.getAttribute("data-uk-sort");var cur=btn.getAttribute("aria-sort");var dir=cur==="descending"||cur==="none"?1:-1;if(key==="value"||key==="pct") dir=cur==="ascending"?-1:1;sortBy(key,dir)})})})})();</script>';
}
function scheduleTable(ctx,rows,unlock){
  if(!rows.length) return '<p class="meta">'+t(ctx,'Weli dhacdo la xaqiijiyay ma jirto.','No verified events are listed yet.')+'</p>';
  if(!unlock){
    const head=[t(ctx,'Dhacdo','Event'),t(ctx,'Taariikh','Date')];
    return '<div class="studio-table"><table><thead><tr>'+head.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr><td>'+publicLink(r.source,r.title)+'</td><td>'+escape(r.event_date)+'</td></tr>').join('')+'</tbody></table></div>';
  }
  return unlockProTable(ctx,rows,{compact:true});
}
function unlockSortHead(ctx,key,label,shortLabel,current){
  const sort=current===key?'ascending':'none';
  const text='<span class="uk-head-full">'+label+'</span><span class="uk-head-short">'+(shortLabel||label)+'</span>';
  return '<th class="uk-col-'+key+(key==='value'||key==='pct'||key==='price'||key==='amount'?' uk-num':'')+'"><button type="button" class="uk-sort" data-uk-sort="'+key+'" aria-sort="'+sort+'">'+text+'<span class="uk-sort-icon" aria-hidden="true"></span></button></th>';
}
function unlockProTable(ctx,rows,opts={}){
  if(!rows.length) return '<p class="meta">'+t(ctx,'Weli dhacdo la xaqiijiyay ma jirto.','No verified events are listed yet.')+'</p>';
  const compact=!!opts.compact;
  const head=compact
    ? '<th>'+t(ctx,'Token','Token')+'</th>'+unlockSortHead(ctx,'date',t(ctx,'Taariikhda','Date'),t(ctx,'Taariikhda','Date'),'date')+unlockSortHead(ctx,'value',t(ctx,'Qiimaha furitaanka','Unlock value'),t(ctx,'Qiimaha','Value'))
    : '<th class="uk-col-token">'+t(ctx,'Token','Token')+'</th>'+
      unlockSortHead(ctx,'date',t(ctx,'Taariikhda','Date'),t(ctx,'Taariikhda','Date'),'date')+
      '<th class="uk-col-price uk-num uk-hide-sm">'+t(ctx,'Qiimaha','Price')+'</th>'+
      '<th class="uk-col-amount uk-num uk-hide-sm">'+t(ctx,'Tirada','Amount')+'</th>'+
      unlockSortHead(ctx,'value',t(ctx,'Qiimaha furitaanka','Unlock value'),t(ctx,'Qiimaha','Value'))+
      unlockSortHead(ctx,'pct',t(ctx,'% sahayda','% of supply'),t(ctx,'% sahayda','% of supply'));
  const body=rows.map(r=>{
    const {sym,name}=unlockTokenParts(r);
    const state=unlockState(r);
    const value=rowUnlockValue(r);
    const pct=unlockSupplyPct(r).pct;
    const tier=unlockTier(pct);
    const q=compact?'':(' '+(name||'')+' '+sym).toLowerCase();
    const dateVal=String(r.event_date).replace(/-/g,'');
    const info=unlockSupplyPct(r);
    const pill=Number.isFinite(info.pct)?'<span class="uk-pill uk-pill-inline uk-tier-'+tier+'">'+formatUnlockPct(info.pct)+'</span>':'';
    const valueCell='<td class="uk-num uk-val uk-col-value" data-uk-key="value" data-sort-value="'+(Number.isFinite(value)?value:'')+'">'+compactUsd(value)+pill+'</td>';
    const dateCell='<td class="uk-col-date" data-uk-key="date" data-sort-value="'+escape(dateVal)+'">'+unlockDateCell(ctx,r)+'</td>';
    if(compact){
      return '<tr class="unlock-row uk-tier-'+tier+(state.isPast?' is-past':'')+'" data-ta-q="'+escape((sym+' '+(name||'')).toLowerCase())+'"><td class="uk-col-token">'+unlockTokenCell(r)+'</td>'+dateCell+valueCell+'</tr>';
    }
    const symbol=unlockSymbol(r);
    const quote=rowUnlockQuote(r);
    const stamp=quote?(r.priceSource||'CoinGecko')+(quote.ts?' · '+unlockStamp(quote.ts):''):'';
    const price=quote?'<span data-stream="'+(unlockGateSymbols.includes(symbol)?'gate':'')+'" data-time="'+(quote.ts||'')+'" data-unlock-price="'+escape(symbol)+'" title="'+escape(stamp)+'">'+usdPrice(quote.price)+'</span>':'—';
    return '<tr class="unlock-row uk-tier-'+tier+(state.isPast?' is-past':'')+'" data-ta-q="'+escape((sym+' '+(name||'')+' '+q).toLowerCase())+'">'+
      '<td class="uk-col-token">'+unlockTokenCell(r)+'</td>'+
      dateCell+
      '<td class="uk-num uk-col-price uk-hide-sm">'+price+'</td>'+
      '<td class="uk-num uk-col-amount uk-hide-sm">'+(r.amount===null?'—':compactAmount(r.amount))+'</td>'+
      valueCell+
      '<td class="uk-col-pct" data-uk-key="pct" data-sort-value="'+(Number.isFinite(pct)?pct:'')+'">'+unlockPctCell(ctx,r)+'</td>'+
    '</tr>';
  }).join('');
  const cols=compact?3:6;
  const search=compact?'':'<div class="uk-toolbar">'+tableSearchBox(ctx,{placeholder:t(ctx,'Raadi token ama calaamad','Search token or ticker')})+'</div>';
  return '<div class="uk-board" data-uk-table data-table-search>'+search+'<div class="uk-scroll"><table class="uk-table ta-table"><thead><tr>'+head+'</tr></thead><tbody>'+body+(compact?'':tableSearchEmptyRow(ctx,cols))+'</tbody></table></div>'+(compact?'':unlockSortScript()+tableSearchScript())+'</div>';
}
async function nextUnlocks(ctx,db){
  if(!enabled(ctx,'unlocks')) return '';
  await refreshUnlockQuotes();
  await refreshUnlockSupply();
  const rows=await unlockRows(db,calendarToday('UTC'),'',4);
  return '<section class="market-block"><h2>'+t(ctx,'Furitaanka tokennada ee soo socda','Upcoming token unlocks')+'</h2>'+scheduleTable(ctx,rows,true)+'<a class="text-link" href="'+editionHref(ctx,'/unlocks')+'">'+t(ctx,'Eeg jadwalka','See schedule')+' →</a></section>';
}
async function marketPage(ctx,key,db){
  if(!enabled(ctx,key)) return publisherPage(ctx,t(ctx,'Bogga lama helin','Page not found'),'',{status:404,noindex:true});
  if(['crypto-bubbles','profit-calculator'].includes(key)) return visualMarketPage(ctx,key);
  if(['debt','halving','liquidations'].includes(key)) return terminalPage(ctx,key);
  const title=t(ctx,...toolsNav[key]);
  if(key==='highlights') return highlightsPage(ctx,title,db);
  if(key==='charts') return chartPage(ctx,title);
  let content='';
  if(key==='markets') return marketDirectory(ctx);
  if(key==='unlocks'){
    await refreshUnlockQuotes();
    await refreshUnlockSupply();
    const view=ctx.url.searchParams.get('view');
    const today=calendarToday('UTC');
    const end=view==='today'?daysAfter(today,1):view==='week'?daysAfter(today,7):'';
    const live=await loadLiveUnlocks();
    const allRows=await unlockRows(db,today,'');
    let rows=view==='large'?allRows.filter(r=>unlockSupplyPct(r).pct>=1):await unlockRows(db,today,end);
    const monthRows=await unlockRows(db,today,daysAfter(today,30));
    const href=(mode)=>editionHref(ctx,'/unlocks'+(mode?'?view='+mode:''));
    const toggle=(mode,label)=>'<a href="'+href(mode)+'"'+((mode===view||(!mode&&!['today','week','large'].includes(view)))?' aria-current="page"':'')+'>'+label+'</a>';
    const updated=unlockUpdatedLabel(ctx,live);
    const sourceNote='<p class="uk-source">'+t(ctx,'Isha: ','Source: ')+publicLink('https://pattern.plus','PatternPlus')+' (CC BY 4.0)'+(updated?' <span class="uk-updated">· '+escape(updated)+'</span>':'')+'</p>';
    const emptyLive=live.failed&&!rows.length?'<p class="meta unlock-empty">'+t(ctx,'Xogta furitaanka lama soo dejin karin hadda. Isku day mar kale.','Live unlock data could not be loaded. Try again later.')+'</p>':'';
    content='<div class="unlock-page">'+sourceNote+unlockSummaryCards(ctx,allRows)+unlockOutlookChart(ctx,monthRows)+'<nav class="calendar-tabs uk-tabs" aria-label="'+t(ctx,'Shaandheynta furitaanka','Unlock filters')+'">'+toggle('',t(ctx,'Dhammaan','All upcoming'))+toggle('today',t(ctx,'Maanta','Today'))+toggle('week',t(ctx,'7 maalmood','Next 7 days'))+toggle('large',t(ctx,'Furitaan weyn (>1%)','Large unlocks (>1%)'))+'</nav>'+emptyLive+unlockProTable(ctx,rows)+'<p class="meta unlock-notes">'+t(ctx,'Boqolkiiba waa saamiga furitaanka ee sahayda wareegaysa marka la heli karo. Qiimaha furitaanku waa tirada tokeneed ee lagu dhufto qiimaha ugu dambeeyay. Taariikhaha iyo qiimayaashu waa qiyaas, waxaana si joogto ah loo cusboonaysiiyaa. Talo maaliyadeed ma aha — DYOR.','Percentages are the unlock as a share of circulating supply when available. Unlock value equals the token amount multiplied by its latest quote. Dates and USD values are estimates and update automatically. Not financial advice — DYOR.')+' '+publicLink('https://www.coingecko.com/','CoinGecko')+'.</p></div>';
  }
  if(key==='calendar'){
    const range=calendarRange(ctx,calendarToday('America/New_York'));
    const rows=await dbAll(db,"SELECT * FROM schedules WHERE kind='calendar' AND event_date>=? AND (?='' OR event_date<?) ORDER BY event_date,id LIMIT 200",range.start,range.end,range.end);
    content=calendarFilters(ctx,range)+await macroTable(ctx,rows,range.start,range.end,range.size,range.mode);
  }
  if(key==='calendar') return layout(ctx,title,terminalShell(ctx,'<div class="calendar-intro"><h1>'+title+'</h1><p>'+t(ctx,'Warbixinnada dhaqaalaha iyo go’aannada bangiyada dhexe ee suuqyada waaweyn.','Economic releases and central bank decisions across major markets.')+'</p></div>'+content),{terminal:'calendar'});
  return publisherPage(ctx,title,content,{wide:key==='unlocks'});
}
