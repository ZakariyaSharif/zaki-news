const nansenNetflowUrl='https://api.nansen.ai/api/v1/smart-money/netflow';
const smartMoneyChains=['ethereum','solana','base'];
const smartMoneyChainNames={ethereum:'Ethereum',solana:'Solana',base:'Base'};
const smartMoneyTtl=12*60;
const smartMoneyFailTtl=120;
const smartMoneyCache=new Map();
const smartMoneyNames={CFG:'Centrifuge',HASHAI:'HashAI',REKT:'REKT',NKP:'NKP',TAC:'TAC'};
const smartMoneySnapshotAsOf='2026-11-24T09:23:00Z';
const smartMoneySnapshot={
  source:'snapshot',
  asOf:smartMoneySnapshotAsOf,
  chain:'ethereum',
  inflows:[
    {symbol:'NKP',name:'NKP',net24:6893,net7d:null,traders:null,change24:null},
    {symbol:'TAC',name:'TAC',net24:1723,net7d:null,traders:null,change24:null},
    {symbol:'REKT',name:'REKT',net24:501,net7d:null,traders:null,change24:null},
    {symbol:'CFG',name:'Centrifuge',net24:0,net7d:null,traders:null,change24:null},
    {symbol:'HASHAI',name:'HashAI',net24:0,net7d:null,traders:null,change24:null}
  ],
  outflows:[]
};

function smartMoneyChain(value){
  const chain=String(value||'').toLowerCase();
  return smartMoneyChains.includes(chain)?chain:'ethereum';
}


const solFlowUrl='https://lite-api.jup.ag/tokens/v2/toptraded/24h?limit=100';
const solFlowTtl=10*60;
const solFlowFailTtl=3*60;
const solFlowStaleMs=6*3600*1000;
const solSkipTags=new Set(['stocks','xstocks','equities','rwa','commodities','pre-ipo','prestocks','backpack']);
const solSkipSymbols=new Set(['SOL','WSOL','USDC','USDT','USDS','PYUSD','USDE','USD1','FDUSD','USDG','EURC','JUPSOL','JITOSOL','MSOL','BSOL','BNSOL','INF']);
const solHaramRe=/(perp|\bdex\b|lend|borrow|jito|marinade|liquid stak|staked|casino|gambl|lotter|poker|betting|gacha|collector crypt|\bswap\b)/i;
const solHaramSymbols=new Set(['JLP','HYPE','CARDS','DRIFT','KMNO','RAY','JTO','MNDE','PUMP','JUP','ORCA']);
const solMemeRe=/(\binu\b|doge|pepe|bonk|\bwif\b|frog|shib|moo deng|\bcat\b|\bdog\b|elon|trump|fartcoin|pnut|\bmeme\b|useless|stonk)/i;

function solFlowTag(row){
  const tags=row.tags||[];
  const label=(row.name||'')+' '+(row.symbol||'');
  if(tags.includes('defi')||solHaramSymbols.has(row.symbol)||solHaramRe.test(label)) return 'Haram';
  if(tags.includes('meme')||tags.includes('launchpad')||solMemeRe.test(label)) return 'Mashbooh';
  return '';
}

function solFlowRows(tokens){
  const rows=[];
  const seen=new Set();
  for(const tok of Array.isArray(tokens)?tokens:[]){
    const symbol=String(tok?.symbol||'').trim();
    const stats=tok?.stats24h||{};
    const net=Number(stats.buyOrganicVolume)-Number(stats.sellOrganicVolume);
    const buyers=Number(stats.numOrganicBuyers);
    if(!symbol||seen.has(tok.id)||!Number.isFinite(net)||!(buyers>0)||!(Number(tok.organicScore)>=50)||!(Number(tok.liquidity)>=100000)) continue;
    if(solSkipSymbols.has(symbol.toUpperCase())||(tok.tags||[]).some(x=>solSkipTags.has(x))) continue;
    seen.add(tok.id);
    const change=Number(stats.priceChange);
    const row={symbol,name:String(tok.name||'').replace(/\s+/g,' ').trim(),address:String(tok.id||''),icon:String(tok.icon||''),
      net24:Math.round(net),net7d:null,traders:buyers,change24:Number.isFinite(change)?change:null,tags:tok.tags||[]};
    row.sharia=solFlowTag(row);
    rows.push(row);
  }
  return rows;
}

function solFlowData(tokens,meta){
  const rows=solFlowRows(tokens);
  const inflows=rows.filter(r=>r.net24>0).sort((a,b)=>b.net24-a.net24).slice(0,10);
  const outflows=rows.filter(r=>r.net24<0).sort((a,b)=>a.net24-b.net24).slice(0,5);
  return {kind:'jupiter',chain:'solana',inflows,outflows,...meta};
}

function solFlowSnapshot(failed=false){
  return solFlowData(solanaFlowSnapshot.tokens,{source:'snapshot',asOf:solanaFlowSnapshot.asOf,failed:!!failed});
}

async function fetchSolFlow(){
  const response=await fetch(solFlowUrl,{headers:{accept:'application/json'},signal:AbortSignal.timeout(7000)});
  if(!response.ok) throw Error('Jupiter flow unavailable');
  const json=await response.json();
  const data=solFlowData(json,{source:'live',fetchedAt:Date.now()});
  if(data.inflows.length<3) throw Error('Jupiter flow too thin');
  return data;
}

async function loadSolFlow(){
  const key='jupiter-solana-flow';
  const now=Date.now();
  const hit=smartMoneyCache.get(key);
  if(hit&&hit.expires>now){
    try{return await hit.value;}catch{smartMoneyCache.delete(key);}
  }
  const pending=fetchSolFlow().catch(()=>null);
  smartMoneyCache.set(key,{expires:now+solFlowTtl*1000,value:pending.then(d=>d||solFlowSnapshot(true))});
  const data=await pending;
  if(data){
    smartMoneyCache.set(key,{expires:now+solFlowTtl*1000,value:Promise.resolve(data)});
    return data;
  }
  const fallback=solFlowSnapshot(true);
  smartMoneyCache.set(key,{expires:now+solFlowFailTtl*1000,value:Promise.resolve(fallback)});
  return fallback;
}

function snapshotFor(chain,failed=false){
  if(chain==='ethereum') return {...smartMoneySnapshot,failed:!!failed};
  return {source:'snapshot',asOf:smartMoneySnapshotAsOf,chain,inflows:[],outflows:[],failed:!!failed,ethereumOnly:true};
}

function smNormalize(item){
  const symbol=String(item.token_symbol||'').replace(/^\$/,'').toUpperCase();
  const traders=Number(item.trader_count);
  const net24=Number(item.net_flow_24h_usd);
  const net7d=Number(item.net_flow_7d_usd);
  return {
    symbol,
    name:smartMoneyNames[symbol]||'',
    address:item.token_address||'',
    net24:Number.isFinite(net24)?net24:0,
    net7d:Number.isFinite(net7d)?net7d:null,
    traders:Number.isFinite(traders)?traders:null,
    change24:null
  };
}

async function nansenNetflow(apiKey,chain,direction,perPage){
  const response=await fetch(nansenNetflowUrl,{
    method:'POST',
    headers:{
      'content-type':'application/json',
      accept:'application/json',
      apikey:apiKey
    },
    body:JSON.stringify({
      chains:[chain],
      filters:{
        include_smart_money_labels:['Smart Trader'],
        include_stablecoins:false,
        include_native_tokens:false
      },
      pagination:{page:1,per_page:perPage},
      order_by:[{field:'net_flow_24h_usd',direction}]
    }),
    signal:AbortSignal.timeout(8000)
  });
  if(!response.ok) throw Error('Nansen netflow unavailable');
  const json=await response.json();
  return Array.isArray(json?.data)?json.data:[];
}

async function attachPriceChanges(chain,rows){
  const platform={ethereum:'ethereum',solana:'solana',base:'base'}[chain];
  const addresses=[...new Set(rows.map(r=>r.address).filter(Boolean))];
  if(!platform||!addresses.length) return;
  try{
    const json=await remote('https://api.coingecko.com/api/v3/simple/token_price/'+platform+'?contract_addresses='+encodeURIComponent(addresses.join(','))+'&vs_currencies=usd&include_24hr_change=true');
    const map=new Map(Object.entries(json||{}).map(([k,v])=>[k.toLowerCase(),v]));
    for(const row of rows){
      const change=Number(map.get(String(row.address).toLowerCase())?.usd_24h_change);
      if(Number.isFinite(change)) row.change24=change;
    }
  }catch{}
}

async function fetchLiveSmartMoney(apiKey,chain){
  const [inRaw,outRaw]=await Promise.all([
    nansenNetflow(apiKey,chain,'DESC',25),
    nansenNetflow(apiKey,chain,'ASC',15)
  ]);
  const seenIn=new Set();
  const inflows=inRaw.map(smNormalize).filter(row=>{
    if(!row.symbol||row.net24<0||seenIn.has(row.symbol)) return false;
    seenIn.add(row.symbol);
    return true;
  }).slice(0,10);
  const seenOut=new Set();
  const outflows=outRaw.map(smNormalize).filter(row=>{
    if(!row.symbol||!(row.net24<0)||seenOut.has(row.symbol)) return false;
    seenOut.add(row.symbol);
    return true;
  }).slice(0,5);
  await attachPriceChanges(chain,[...inflows,...outflows]);
  return {source:'live',fetchedAt:Date.now(),chain,inflows,outflows};
}

async function loadSmartMoney(env,chain){
  const apiKey=String(env?.NANSEN_API_KEY||'').trim();
  if(!apiKey) return chain==='solana'?loadSolFlow():snapshotFor(chain);
  const cacheKey='nansen-netflow-'+chain;
  const now=Date.now();
  const hit=smartMoneyCache.get(cacheKey);
  if(hit&&hit.expires>now){
    try{return await hit.value;}catch{smartMoneyCache.delete(cacheKey);}
  }
  const pending=fetchLiveSmartMoney(apiKey,chain).catch(()=>chain==='solana'?loadSolFlow():snapshotFor(chain,true));
  smartMoneyCache.set(cacheKey,{expires:now+smartMoneyTtl*1000,value:pending});
  const data=await pending;
  if(data.source!=='live'){
    smartMoneyCache.set(cacheKey,{expires:now+smartMoneyFailTtl*1000,value:Promise.resolve(data)});
  }
  return data;
}

function smartMoneyHref(ctx,chain){
  const params=new URLSearchParams();
  if(ctx.lang==='en') params.set('lang','en');
  if(chain&&chain!=='ethereum') params.set('chain',chain);
  const query=params.toString();
  return '/smart-money'+(query?'?'+query:'');
}

function compactFlow(n){
  if(!Number.isFinite(n)) return '—';
  if(n===0) return '$0';
  const sign=n>0?'+':'-';
  const abs=Math.abs(n);
  if(abs<1000) return sign+'$'+abs.toLocaleString('en-US',{maximumFractionDigits:abs>=100?0:2});
  return sign+compactUsd(abs);
}

function flowClass(n){
  if(!Number.isFinite(n)||n===0) return 'is-flat';
  return n>0?'is-in':'is-out';
}

function formatChange(n){
  if(!Number.isFinite(n)) return '—';
  const sign=n>0?'+':n<0?'-':'';
  return sign+Math.abs(n).toLocaleString('en-US',{maximumFractionDigits:1,minimumFractionDigits:1})+'%';
}

function updatedLabel(ctx,fetchedAt,now=Date.now()){
  const minutes=Math.max(0,Math.floor((now-fetchedAt)/60000));
  if(minutes<=0) return t(ctx,'Hadda la cusboonaysiiyay','Updated just now');
  if(minutes===1) return t(ctx,'Waa la cusboonaysiiyay 1 daqiiqo kahor','Updated 1 min ago');
  return t(ctx,'Waa la cusboonaysiiyay '+minutes+' daqiiqo kahor','Updated '+minutes+' min ago');
}

function snapshotStamp(ctx){
  return t(ctx,'Xogta Nansen ee 24 saac · 24 Nofeembar 2026, 09:23 UTC','Nansen 24-hour snapshot · November 24, 2026, 09:23 UTC');
}

function utcStamp(ctx,iso){
  const d=new Date(iso);
  if(Number.isNaN(d.getTime())) return '';
  const so=['Janaayo','Febraayo','Maarso','Abriil','Maajo','Juun','Luuliyo','Agoosto','Sebteembar','Oktoobar','Nofeembar','Diseembar'];
  const en=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const hm=String(d.getUTCHours()).padStart(2,'0')+':'+String(d.getUTCMinutes()).padStart(2,'0');
  return ctx.lang==='en'?d.getUTCDate()+' '+en[d.getUTCMonth()]+' '+d.getUTCFullYear()+', '+hm+' UTC':d.getUTCDate()+' '+so[d.getUTCMonth()]+' '+d.getUTCFullYear()+', '+hm+' UTC';
}

function solFlowStatus(ctx,data){
  const method=t(ctx,
    'Isha: Jupiter · qulqulka saafiga ah ee 24 saac ee maxfafyada dhabta ah (bots waa laga sifeeyay) ee Solana DEX-yada. Kuma salaysna calaamadaha Nansen Smart Money.',
    'Source: Jupiter · 24-hour net buying by organic wallets on Solana DEXs (bots filtered out). Not Nansen smart-money labels.');
  const shariaNote=' <a class="text-link" href="'+editionHref(ctx,'/sharia')+'">'+t(ctx,'Habka Xalaal/Xaaraan','Halal and Haram method')+'</a>';
  if(data.source==='live') return '<p class="sm-updated">'+escape(updatedLabel(ctx,data.fetchedAt))+' · '+utcStamp(ctx,new Date(data.fetchedAt).toISOString())+'</p><p class="sm-note">'+method+shariaNote+'</p>';
  const old=Date.now()-Date.parse(data.asOf)>solFlowStaleMs;
  const stamp=utcStamp(ctx,data.asOf);
  const stale=data.failed||old
    ?t(ctx,'Xogta tooska ah hadda lama heli karo. Waxaa la muujinayaa sawirkii ugu dambeeyay ee sax ahaa (hore): '+stamp+'.','Live data is temporarily unavailable. Showing the last good snapshot (stale): '+stamp+'.')
    :t(ctx,'Sawirka la keydiyay: '+stamp+'.','Saved snapshot: '+stamp+'.');
  return '<p class="sm-updated sm-note">'+stale+'</p><p class="sm-note">'+method+shariaNote+'</p>';
}

function statusLine(ctx,data){
  if(data.kind==='jupiter') return solFlowStatus(ctx,data);
  if(data.source==='live') return '<p class="sm-updated">'+escape(updatedLabel(ctx,data.fetchedAt))+'</p>';
  if(data.ethereumOnly){
    return '<p class="sm-updated sm-note">'+t(ctx,'Xogta tooska ah lama heli karo silsiladan. Sawirka la keydiyay wuxuu ku saabsan yahay Ethereum oo keliya.','Live data is unavailable for this chain. The bundled snapshot covers Ethereum only.')+'</p>';
  }
  if(data.failed){
    return '<p class="sm-updated sm-note">'+t(ctx,'Xogta tooska ah ee Nansen lama heli karin. Waxaa la muujinayaa sawirka 24-saac · 24 Nofeembar 2026, 09:23 UTC','Live Nansen data is unavailable. Showing the 24-hour snapshot · November 24, 2026, 09:23 UTC')+'</p>';
  }
  return '<p class="sm-updated sm-note">'+snapshotStamp(ctx)+'</p>';
}

function solTagBadge(ctx,row){
  if(!row.sharia) return '';
  const label=row.sharia==='Haram'?t(ctx,'Xaaraan','Haram'):'Mashbooh';
  return '<a class="sm-tag sm-tag-'+row.sharia.toLowerCase()+'" href="'+editionHref(ctx,'/sharia')+'">'+label+'</a>';
}

function solTokenCell(ctx,row){
  const letters=escape(row.symbol.replace(/[^a-z0-9]/gi,'').slice(0,3).toUpperCase()||'?');
  const icon=/^https:\/\//.test(row.icon)
    ?'<img class="coin-logo" src="'+escape(row.icon)+'" alt="" width="24" height="24" loading="lazy" referrerpolicy="no-referrer" onerror="this.outerHTML=\'<span class=coin-fallback aria-hidden=true>'+letters+'</span>\'">'
    :'<span class="coin-fallback" aria-hidden="true">'+letters+'</span>';
  const name=row.name&&row.name!==row.symbol?'<span class="sm-name">'+escape(row.name)+'</span>':'';
  const inner='<span class="sm-token"><span class="sm-token-mark">'+icon+'</span><span class="sm-token-text"><span class="sm-sym">'+escape(row.symbol)+'</span>'+name+'</span></span>';
  const link=/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(row.address)
    ?'<a class="ed-coin-link sm-token-link" href="https://dexscreener.com/solana/'+row.address+'" target="_blank" rel="noopener noreferrer">'+inner+'</a>'
    :'<span class="sm-token-link">'+inner+'</span>';
  return link+solTagBadge(ctx,row);
}

function smTokenCell(row,ctx){
  if(ctx&&row.address&&row.icon!==undefined&&row.sharia!==undefined) return solTokenCell(ctx,row);
  const name=row.name&&row.name!==row.symbol?escape(row.name):'';
  const inner='<span class="sm-token"><span class="sm-token-mark">'+coinIcon(row.symbol.toLowerCase())+'</span><span class="sm-token-text"><span class="sm-sym">'+escape(row.symbol)+'</span>'+(name?'<span class="sm-name">'+name+'</span>':'')+'</span></span>';
  return coinChartAnchor(row.symbol,inner,'sm-token-link');
}

function smFlowCell(ctx,row){
  const seven=row.net7d!=null&&Number.isFinite(row.net7d)
    ?'<span class="sm-sub">7d '+compactFlow(row.net7d)+'</span>'
    :'';
  const traders=row.traders!=null?String(row.traders):'—';
  const change=row.change24!=null
    ?'<span class="sm-chg '+flowClass(row.change24)+'">'+formatChange(row.change24)+'</span>'
    :'—';
  const meta=(row.traders!=null||row.change24!=null)?'<span class="sm-mobile-meta">'+t(ctx,'Ganacsato','Traders')+' '+traders+' · '+t(ctx,'24 saac','24h')+' '+change+'</span>':'';
  return '<span class="sm-flow '+flowClass(row.net24)+'">'+compactFlow(row.net24)+'</span>'+seven+meta;
}

function smTable(ctx,headers,rows){
  if(!rows.length) return '<p class="sm-empty">'+t(ctx,'Xog lama helin muddadan.','No tokens in this window.')+'</p>';
  const head=headers.map(([label,cls])=>'<th'+(cls?' class="'+cls+'"':'')+'>'+label+'</th>').join('');
  const body=rows.map((row,i)=>{
    const change=row.change24!=null
      ?'<span class="sm-chg '+flowClass(row.change24)+'">'+formatChange(row.change24)+'</span>'
      :'—';
    const traders=row.traders!=null?String(row.traders):'—';
    return '<tr><td class="sm-num">'+(i+1)+'</td><td>'+smTokenCell(row,ctx)+'</td><td class="sm-num">'+smFlowCell(ctx,row)+'</td><td class="sm-num">'+traders+'</td><td class="sm-num">'+change+'</td></tr>';
  }).join('');
  return '<div class="sm-scroll"><table class="sm-table"><thead><tr>'+head+'</tr></thead><tbody>'+body+'</tbody></table></div>';
}

async function smartMoneyPage(ctx,env){
  const chain=smartMoneyChain(ctx.url.searchParams.get('chain'));
  const data=await loadSmartMoney(env,chain);
  const title=smartMoneyChainNames[chain]+' Smart Money';
  const jup=data.kind==='jupiter';
  const headers=[
    ['#','sm-num'],
    ['Token',''],
    [t(ctx,'Qulqulka saafiga ah (USD)','Net flow (USD)'),'sm-num'],
    [jup?t(ctx,'Iibsadayaasha dhabta ah','Organic buyers'):t(ctx,'Ganacsatada Smart Money','Smart-money traders'),'sm-num'],
    [t(ctx,'Isbedelka 24 saac','24h change'),'sm-num']
  ];
  const tabs='<nav class="sm-tabs" aria-label="'+t(ctx,'Silsiladaha','Chains')+'">'+smartMoneyChains.map(id=>{
    const active=id===chain;
    return '<a href="'+smartMoneyHref(ctx,id)+'"'+(active?' aria-current="page" class="is-active"':'')+'>'+smartMoneyChainNames[id]+'</a>';
  }).join('')+'</nav>';
  const story=t(ctx,'ethereum-smart-money-24-nofeembar','ethereum-smart-money-nov24');
  const inflowTitle=data.source==='snapshot'&&data.chain==='ethereum'&&!data.failed
    ?t(ctx,'Shanta token ee ugu sarreeya','Top five tokens')
    :t(ctx,'10-ka ugu sarreeya ee qulqulka soo gudaha','Top 10 by net inflow');
  const outflowTitle=t(ctx,'5-ta ugu sarreysa ee qulqulka baxa','Top 5 outflows');
  const outflows=data.outflows.length
    ?smTable(ctx,headers,data.outflows)
    :'<p class="sm-empty">'+t(ctx,data.source==='snapshot'?'Xogta qulqulka baxa kama jirto sawirkan.':'Xog lama helin muddadan.',data.source==='snapshot'?'No outflow data in this snapshot.':'No tokens in this window.')+'</p>';
  if(data.ethereumOnly&&!data.inflows.length){
    const links=['ethereum','solana'].map(id=>'<a class="text-link" href="'+smartMoneyHref(ctx,id)+'">'+smartMoneyChainNames[id]+'</a>').join(' · ');
    const msg='<section class="fc-board sm-board"><p class="sm-empty">'+t(ctx,'Xogta Smart Money ee '+smartMoneyChainNames[chain]+' wali lama heli karo. Hadda eeg: ','Smart-money data for '+smartMoneyChainNames[chain]+' is not available yet. See: ')+links+'</p></section>';
    return layout(ctx,title,terminalShell(ctx,'<div class="sm-page"><h1>'+escape(title)+'</h1>'+tabs+msg+'</div>'),{terminal:'smart-money'});
  }
  const body='<div class="sm-page"><h1>'+escape(title)+'</h1>'+tabs+statusLine(ctx,data)+'<section class="fc-board sm-board"><h2>'+inflowTitle+'</h2>'+smTable(ctx,headers,data.inflows)+'<h2>'+outflowTitle+'</h2>'+outflows+''+(chain==='ethereum'||!jup?'<a class="sm-analysis" href="/article/'+story+'">'+t(ctx,'Akhri falanqaynta','Read the analysis')+'</a>':'')+'</section></div>';
  return layout(ctx,title,terminalShell(ctx,body),{terminal:'smart-money'});
}
