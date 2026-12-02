const nansenNetflowUrl='https://api.nansen.ai/api/v1/smart-money/netflow';
const smartMoneyChains=['ethereum','solana','base'];
const smartMoneyChainNames={ethereum:'Ethereum',solana:'Solana',base:'Base'};
const smartMoneyTtl=20*60;
const smartMoneyFailTtl=3*60;
const smartMoneyCache=new Map();
const smartMoneyLastGood=new Map();

function smartMoneyChain(value){
  const chain=String(value||'').toLowerCase();
  return smartMoneyChains.includes(chain)?chain:'ethereum';
}

const dexFlowSnapshot={"ethereum":{"asOf":"2026-12-02T17:22:05.729Z","inflows":[{"symbol":"INFINITE","name":"FORTNITE INFINITE","address":"0x2b6b8877e5a8de0dd75b7d129f0caca8aacc18ea","icon":"https://assets.geckoterminal.com/627rpvxx7zjddu52pcmymkkdxaq7","chain":"ethereum","net":1333,"buyers":1387,"sellers":54,"volume":2344031,"change24":-54.8,"sharia":""},{"symbol":"KURO","name":"KURO","address":"0x000457b4843028144c18d36a859a99c784487436","icon":"https://assets.geckoterminal.com/wdwouzn6fyj8w4pjpnlvrn0gro41","chain":"ethereum","net":273,"buyers":289,"sellers":16,"volume":1674123,"change24":68.5,"sharia":""},{"symbol":"ASENSE","name":"AsenseAI","address":"0xc552b5706baa14c1f0104e95380ea3dc102a481f","icon":"https://coin-images.coingecko.com/coins/images/102179328/large/asense.png?1791465945","chain":"ethereum","net":169,"buyers":247,"sellers":78,"volume":583737,"change24":-62.8,"sharia":""},{"symbol":"Fortnite2","name":"Fortnite 2","address":"0x500d648ff468178111a40ed71e3263b50eac2d14","icon":"https://assets.geckoterminal.com/ypcay1vnfkginywwm2mtrogm8mi6","chain":"ethereum","net":164,"buyers":210,"sellers":46,"volume":2739615,"change24":-50.3,"sharia":""},{"symbol":"GROKTIMUS","name":"Groktimus","address":"0x163dc10445f9c5187c7ddf1c16c7a27c99d08001","icon":"https://assets.geckoterminal.com/t63nwoae7luqg0sshj8a8oz67qvm","chain":"ethereum","net":145,"buyers":391,"sellers":246,"volume":1334541,"change24":6.8,"sharia":""},{"symbol":"ADI","name":"ADI","address":"0x8b1484d57abbe239bb280661377363b03c89caea","icon":"https://coin-images.coingecko.com/coins/images/68846/large/ADI_Token-min.png?1765296433","chain":"ethereum","net":139,"buyers":234,"sellers":95,"volume":856823,"change24":-0.4,"sharia":""},{"symbol":"SNOWMOON","name":"SNOWMOON","address":"0xa314a620827b87a08ec21941ada465066585b5b8","icon":"https://coin-images.coingecko.com/coins/images/102180110/large/1000070888.jpg?1793928340","chain":"ethereum","net":84,"buyers":277,"sellers":193,"volume":509555,"change24":-1.1,"sharia":""},{"symbol":"ENA","name":"ENA","address":"0x57e114b691db790c35207b2e685d4a43181e6061","icon":"https://coin-images.coingecko.com/coins/images/36530/large/ethena.png?1711701436","chain":"ethereum","net":62,"buyers":141,"sellers":79,"volume":1557509,"change24":-1.6,"sharia":"Haram"},{"symbol":"WOJACK","name":"Wojack","address":"0x1d71ffe68520ea660bf7ef453d02345dffd9775a","icon":"https://coin-images.coingecko.com/coins/images/102180396/large/f14_6-yP_400x400.png?1795407773","chain":"ethereum","net":55,"buyers":205,"sellers":150,"volume":1653781,"change24":5,"sharia":""},{"symbol":"LQDM","name":"LIQUIDMANZANA","address":"0x62da71e8e2bd84dc718bdf570f56e077fbb9c502","icon":"https://coin-images.coingecko.com/coins/images/102180524/large/lqdm-logo.png?1796230348","chain":"ethereum","net":42,"buyers":458,"sellers":416,"volume":2075087,"change24":7.9,"sharia":""}],"outflows":[{"symbol":"UNI","name":"Uniswap","address":"0x1f9840a85d5af5bf1d1762f925bdaddc4201f984","icon":"https://coin-images.coingecko.com/coins/images/12504/large/uniswap-logo.png?1720676669","chain":"ethereum","net":-109,"buyers":435,"sellers":544,"volume":3402261,"change24":-1.9,"sharia":"Haram"},{"symbol":"MEME","name":"Memecoin","address":"0xb131f4a55907b10d1f0a50d8ab8fa09ec342cd74","icon":"https://coin-images.coingecko.com/coins/images/32528/large/memecoin_%282%29.png?1698912168","chain":"ethereum","net":-104,"buyers":384,"sellers":488,"volume":1559547,"change24":102.8,"sharia":"Mashbooh"},{"symbol":"AAVE","name":"Aave Token","address":"0x7fc66500c84a76ad7e9c93437bfc5ac33e2ddae9","icon":"https://coin-images.coingecko.com/coins/images/12645/large/aave-token-round.png?1720472354","chain":"ethereum","net":-43,"buyers":406,"sellers":449,"volume":2293729,"change24":-1.7,"sharia":"Haram"},{"symbol":"SHFL","name":"Shuffle","address":"0x8881562783028f5c1bcb985d2283d5e170d88888","icon":"https://coin-images.coingecko.com/coins/images/35148/large/shuffle_token_200x200.png?1707552712","chain":"ethereum","net":-40,"buyers":15,"sellers":55,"volume":337313,"change24":5.2,"sharia":""},{"symbol":"PEPE","name":"Pepe","address":"0x6982508145454ce325ddbe47a25d4ec3d2311933","icon":"https://coin-images.coingecko.com/coins/images/29850/large/pepe-token.jpeg?1696528776","chain":"ethereum","net":-32,"buyers":122,"sellers":154,"volume":604734,"change24":-2.3,"sharia":"Mashbooh"},{"symbol":"cirBTC","name":"Circle Wrapped Bitcoin","address":"0x72dfb2e44f59c5ad2bafe84314e5b99a7cd5075e","icon":"https://coin-images.coingecko.com/coins/images/102172745/large/cirbtc.jpg?1775204071","chain":"ethereum","net":-22,"buyers":774,"sellers":796,"volume":4708840,"change24":-2.2,"sharia":""},{"symbol":"OHM","name":"Olympus","address":"0x64aa3364f17a4d01c6f1751fd97c2bd3d7e7f1d5","icon":"https://coin-images.coingecko.com/coins/images/14483/large/token_OHM_%281%29.png?1696514169","chain":"ethereum","net":-18,"buyers":39,"sellers":57,"volume":352577,"change24":-0.1,"sharia":""},{"symbol":"NEAR","name":"NEAR","address":"0x85f17cf997934a597031b2e18a9ab6ebd4b9f6a4","icon":"https://coin-images.coingecko.com/coins/images/71681/large/near.png?1768905174","chain":"ethereum","net":-12,"buyers":52,"sellers":64,"volume":466153,"change24":-5.6,"sharia":""},{"symbol":"ZRO","name":"LayerZero","address":"0x6985884c4392d348587b19cb9eaaf157f13271cd","icon":"https://coin-images.coingecko.com/coins/images/28206/large/ftxG9_TJ_400x400.jpeg?1696527208","chain":"ethereum","net":-9,"buyers":68,"sellers":77,"volume":1018227,"change24":-6,"sharia":""},{"symbol":"DRV","name":"Derive","address":"0xb1d1eae60eea9525032a6dcb4c1ce336a1de71be","icon":"https://coin-images.coingecko.com/coins/images/52889/large/Token_Logo.png?1734601695","chain":"ethereum","net":-4,"buyers":41,"sellers":45,"volume":353764,"change24":-1.1,"sharia":""}]},"base":{"asOf":"2026-12-02T17:22:06.736Z","inflows":[{"symbol":"JAN","name":"JAN github.com/janhq/JAN","address":"0xadf22f30a03f83ebec9db63a534490028e3838f6","icon":"","chain":"base","net":140,"buyers":217,"sellers":77,"volume":436830,"change24":12.8,"sharia":""},{"symbol":"GROW","name":"Grow","address":"0x1223334444a7466fbf985b14e1f4edaf3883bca6","icon":"","chain":"base","net":122,"buyers":212,"sellers":90,"volume":591846,"change24":-1.3,"sharia":""},{"symbol":"GIVE","name":"Give","address":"0x95669a6589a81a6704bab1020722d0c405841885","icon":"","chain":"base","net":94,"buyers":213,"sellers":119,"volume":681134,"change24":-0.4,"sharia":""},{"symbol":"GREEN","name":"Green","address":"0xb2089a7069861c8d90c8da3aacab8e9188c0c531","icon":"","chain":"base","net":87,"buyers":201,"sellers":114,"volume":631563,"change24":-1.7,"sharia":""},{"symbol":"SWITCH","name":"Switch","address":"0xb10cc888cb2cce7036f4c7ecad8a57da16161338","icon":"","chain":"base","net":85,"buyers":176,"sellers":91,"volume":566787,"change24":-1.7,"sharia":""},{"symbol":"GULD","name":"GULD","address":"0x14d6c649292c5c9790c5196d1a9ea039307947a1","icon":"https://coin-images.coingecko.com/coins/images/102173593/large/250x250_GULD_icon.png?1780327048","chain":"base","net":81,"buyers":189,"sellers":108,"volume":671566,"change24":-0.6,"sharia":""},{"symbol":"RALLY","name":"Rally","address":"0x19640000000ba88d36206beb10d0e86011c8d08c","icon":"https://coin-images.coingecko.com/coins/images/66842/large/rallytoken.png?1750764317","chain":"base","net":81,"buyers":184,"sellers":103,"volume":584319,"change24":-0.5,"sharia":""},{"symbol":"CDXR","name":"Codex","address":"0x40aaf75454036bed56f3266ccf18f6b7befd6aca","icon":"","chain":"base","net":65,"buyers":166,"sellers":101,"volume":605114,"change24":0.6,"sharia":""},{"symbol":"IZE","name":"Galvan","address":"0xf7e945fce8f19302aacc7e1418b0a0bdef89327b","icon":"","chain":"base","net":52,"buyers":210,"sellers":158,"volume":551600,"change24":-0.4,"sharia":""},{"symbol":"VELVET","name":"Velvet","address":"0xbf927b841994731c573bdf09ceb0c6b0aa887cdd","icon":"https://coin-images.coingecko.com/coins/images/67194/large/velvet.jpg?1752054592","chain":"base","net":49,"buyers":452,"sellers":403,"volume":472015,"change24":-9,"sharia":""}],"outflows":[{"symbol":"AERO","name":"Aero","address":"0x3f5bf3edac59d650d8fdf9657a71f2f904a3a4ee","icon":"https://coin-images.coingecko.com/coins/images/102179737/large/aero-token.png?1792751076","chain":"base","net":-680,"buyers":1549,"sellers":2229,"volume":12320132,"change24":-1,"sharia":"Haram"},{"symbol":"VVV","name":"Venice Token","address":"0xacfe6019ed1a7dc6f7b508c02d1b04ec88cc21bf","icon":"https://coin-images.coingecko.com/coins/images/54023/large/VVV_Token_Transparent.png?1741856877","chain":"base","net":-194,"buyers":1765,"sellers":1959,"volume":5257726,"change24":-0.6,"sharia":""},{"symbol":"SOL","name":"Solana","address":"0x311935cd80b76769bf2ecc9d8ab7635b2139cf82","icon":"https://coin-images.coingecko.com/coins/images/71099/large/solana.jpg?1765793164","chain":"base","net":-161,"buyers":1790,"sellers":1951,"volume":13261376,"change24":-1.4,"sharia":""},{"symbol":"HYPE","name":"HYPE","address":"0x15d0e0c55a3e7ee67152ad7e89acf164253ff68d","icon":"https://coin-images.coingecko.com/coins/images/68481/large/hype.png?1755878697","chain":"base","net":-121,"buyers":317,"sellers":438,"volume":1808350,"change24":-3.6,"sharia":"Haram"},{"symbol":"xdp","name":"Doppler Finance","address":"0x07b3d902783c3c12b077508c3b5c00113d1291d0","icon":"https://coin-images.coingecko.com/coins/images/102175227/large/03_Doppler_Symbol_Gradient_onDark_withBG.png?1785842913","chain":"base","net":-61,"buyers":1284,"sellers":1345,"volume":3431701,"change24":-1.6,"sharia":""},{"symbol":"cbZEC","name":"Coinbase Wrapped ZEC","address":"0xb2000000000000000000008501b13360000cb2ec","icon":"https://coin-images.coingecko.com/coins/images/102176591/large/Coinbase_Wrapped_ZEC_%28cbZEC%29.png?1788278133","chain":"base","net":-57,"buyers":303,"sellers":360,"volume":2355458,"change24":-7.5,"sharia":""},{"symbol":"POD","name":"Dolphin","address":"0xed664536023d8e4b1640c394777d34abaff1df8f","icon":"https://coin-images.coingecko.com/coins/images/70187/large/1_to_1_Dolphin_imresizer.jpg?1760947185","chain":"base","net":-54,"buyers":91,"sellers":145,"volume":2437398,"change24":19.3,"sharia":""},{"symbol":"CTR","name":"CTR","address":"0x11030f79109269d796fd0fb956d6244e502757f7","icon":"https://coin-images.coingecko.com/coins/images/102173169/large/CTR.png?1778226916","chain":"base","net":-43,"buyers":473,"sellers":516,"volume":2021385,"change24":8.1,"sharia":""},{"symbol":"DRV","name":"Derive","address":"0x9d0e8f5b25384c7310cb8c6ae32c8fbeb645d083","icon":"https://coin-images.coingecko.com/coins/images/52889/large/Token_Logo.png?1734601695","chain":"base","net":-40,"buyers":188,"sellers":228,"volume":1102637,"change24":-1,"sharia":""},{"symbol":"cbXRP","name":"Coinbase Wrapped XRP","address":"0xcb585250f852c6c6bf90434ab21a00f02833a4af","icon":"https://coin-images.coingecko.com/coins/images/66267/large/Coinbase_Wrapped_XPR_%28cbXRP%29.png?1749023398","chain":"base","net":-39,"buyers":797,"sellers":836,"volume":2410842,"change24":-1.9,"sharia":""}]}};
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
    if(solSkipSymbols.has(symbol.toUpperCase())||/usd|^eur/i.test(symbol)||(tok.tags||[]).some(x=>solSkipTags.has(x))) continue;
    seen.add(tok.id);
    const change=Number(stats.priceChange);
    if(Number.isFinite(change)&&Math.abs(change)>500) continue;
    const row={symbol,name:String(tok.name||'').replace(/\s+/g,' ').trim(),address:String(tok.id||''),icon:String(tok.icon||''),
      net24:Math.round(net),net7d:null,traders:buyers,change24:Number.isFinite(change)?change:null,tags:tok.tags||[]};
    row.sharia=solFlowTag(row);row.chain='solana';
    rows.push(row);
  }
  return rows;
}

function solFlowData(tokens,meta){
  const rows=solFlowRows(tokens);
  const inflows=rows.filter(r=>r.net24>0).sort((a,b)=>b.net24-a.net24).slice(0,10);
  const outflows=rows.filter(r=>r.net24<0).sort((a,b)=>a.net24-b.net24).slice(0,10);
  return {kind:'jupiter',chain:'solana',inflows,outflows,...meta};
}

function solFlowSnapshot(failed=false){
  return solFlowData(solanaFlowSnapshot.tokens,{source:'snapshot',stale:true,asOf:solanaFlowSnapshot.asOf,failed:!!failed});
}

async function fetchSolFlow(){
  const response=await fetch(solFlowUrl,{headers:{accept:'application/json'},signal:AbortSignal.timeout(7000)});
  if(!response.ok) throw Error('Jupiter flow unavailable');
  const json=await response.json();
  const data=solFlowData(json,{source:'live',fetchedAt:Date.now()});
  if(data.inflows.length<3) throw Error('Jupiter flow too thin');
  return data;
}


const dexNetworks={ethereum:'eth',base:'base'};
const dexPages=10;
const dexMinLiquidity=150000;
const dexMinVolume=100000;
const dexMinWallets=60;
const dexMaxChange=500;
const dexSkipSymbols=new Set(['ETH','WETH','WBTC','CBBTC','CBETH','WSTETH','STETH','WEETH','EZETH','RETH','TBTC','LBTC','SOLVBTC','XAUT','PAXG','WSOL','DAI','GHO','FRAX','LUSD','BUIDL','USDY','USDS','SDAI']);
const dexSkipIdRe=/(tokenized|stablecoin|treasury|money-market|wrapped-bitcoin|staked-ether|wrapped-steth|wrapped-eeth|restaked|bridged-usd|-usd-|^usd)/i;
const dexHaramSymbols=new Set(['UNI','AAVE','MKR','CRV','SUSHI','COMP','LDO','ENA','PENDLE','GMX','DYDX','AERO','VELO','MORPHO','SNX','1INCH','CVX','BAL','FXS','LQTY','ETHFI','EIGEN','SYRUP','HYPE','PUMP','JUP','RAY','ORCA','KMNO','DRIFT']);

function dexTag(row){
  const label=(row.name||'')+' '+(row.symbol||'');
  if(dexHaramSymbols.has(String(row.symbol||'').toUpperCase())||solHaramRe.test(label)) return 'Haram';
  if(solMemeRe.test(label)) return 'Mashbooh';
  return '';
}

function dexFlowRows(chain,pages){
  const map=new Map();
  for(const page of pages){
    const included=new Map((Array.isArray(page?.included)?page.included:[]).map(x=>[x.id,x.attributes||{}]));
    for(const pool of Array.isArray(page?.data)?page.data:[]){
      const a=pool?.attributes||{};
      const tok=included.get(pool?.relationships?.base_token?.data?.id);
      const tx=a.transactions?.h24;
      if(!tok||!tok.address||!tx||tx.buyers==null||tx.sellers==null) continue;
      const symbol=String(tok.symbol||'').replace(/\s+/g,' ').trim().slice(0,14);
      if(!symbol||dexSkipSymbols.has(symbol.toUpperCase())||/usd|^eur|^gbp|^chf/i.test(symbol)||/\busd\b|stablecoin/i.test(String(tok.name||''))||dexSkipIdRe.test(String(tok.coingecko_coin_id||''))) continue;
      const buyers=Number(tx.buyers),sellers=Number(tx.sellers);
      const volume=Number(a.volume_usd?.h24),liquidity=Number(a.reserve_in_usd);
      if(![buyers,sellers,volume,liquidity].every(Number.isFinite)) continue;
      const key=String(tok.address).toLowerCase();
      const row=map.get(key)||{symbol,name:String(tok.name||'').replace(/\s+/g,' ').trim().slice(0,40),address:String(tok.address),
        icon:/^https:\/\/.+/.test(String(tok.image_url||''))&&!/missing/i.test(String(tok.image_url))?String(tok.image_url):'',
        buyers:0,sellers:0,volume:0,liquidity:0,change24:null,top:-1};
      row.buyers+=buyers;row.sellers+=sellers;row.volume+=volume;row.liquidity+=liquidity;
      if(volume>row.top){
        row.top=volume;
        const change=Number(a.price_change_percentage?.h24);
        row.change24=Number.isFinite(change)?change:null;
      }
      map.set(key,row);
    }
  }
  const rows=[];
  for(const r of map.values()){
    if(r.liquidity<dexMinLiquidity||r.volume<dexMinVolume||r.buyers+r.sellers<dexMinWallets||r.volume>r.liquidity*40) continue;
    const net=r.buyers-r.sellers;
    if(net===0||(r.change24!=null&&Math.abs(r.change24)>dexMaxChange)) continue;
    const row={symbol:r.symbol,name:r.name,address:r.address,icon:r.icon,chain,net,buyers:r.buyers,sellers:r.sellers,
      volume:Math.round(r.volume),change24:r.change24==null?null:Math.round(r.change24*10)/10};
    row.sharia=dexTag(row);
    rows.push(row);
  }
  return rows;
}

function dexFlowData(chain,pages,meta){
  const rows=dexFlowRows(chain,pages);
  const inflows=rows.filter(r=>r.net>0).sort((a,b)=>b.net-a.net).slice(0,10);
  const outflows=rows.filter(r=>r.net<0).sort((a,b)=>a.net-b.net).slice(0,10);
  return {kind:'dex',chain,inflows,outflows,...meta};
}

async function dexPage(network,page){
  const response=await fetch('https://api.geckoterminal.com/api/v2/networks/'+network+'/pools?page='+page+'&sort=h24_volume_usd_desc&include=base_token',{headers:{accept:'application/json'},signal:AbortSignal.timeout(7000)});
  if(!response.ok) throw Error('GeckoTerminal unavailable');
  return response.json();
}

async function fetchDexFlow(chain){
  const network=dexNetworks[chain];
  if(!network) throw Error('Unsupported chain');
  const results=await Promise.allSettled(Array.from({length:dexPages},(_,i)=>dexPage(network,i+1)));
  const pages=results.filter(r=>r.status==='fulfilled').map(r=>r.value);
  if(pages.length<3) throw Error('GeckoTerminal incomplete');
  const data=dexFlowData(chain,pages,{source:'live',fetchedAt:Date.now()});
  if(data.inflows.length<3||!data.outflows.length) throw Error('GeckoTerminal too thin');
  return data;
}

function dexFlowSnapshotData(chain){
  const snap=dexFlowSnapshot[chain];
  if(!snap) return null;
  return {kind:'dex',chain,source:'snapshot',stale:true,asOf:snap.asOf,inflows:snap.inflows,outflows:snap.outflows};
}

function smNormalize(item,chain){
  const symbol=String(item.token_symbol||'').replace(/^\$/,'').trim();
  const traders=Number(item.trader_count);
  const net24=Number(item.net_flow_24h_usd);
  const net7d=Number(item.net_flow_7d_usd);
  const row={
    symbol,
    name:'',
    address:String(item.token_address||''),
    icon:'',
    chain,
    net24,
    net7d:Number.isFinite(net7d)?net7d:null,
    traders:Number.isFinite(traders)&&traders>0?traders:null,
    change24:null
  };
  row.sharia=dexTag(row);
  return row;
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
      if(Number.isFinite(change)) row.change24=Math.round(change*10)/10;
    }
  }catch{}
}

async function fetchNansen(apiKey,chain){
  const [inRaw,outRaw]=await Promise.all([
    nansenNetflow(apiKey,chain,'DESC',30),
    nansenNetflow(apiKey,chain,'ASC',30)
  ]);
  const pick=(raw,positive)=>{
    const seen=new Set();
    return raw.map(item=>smNormalize(item,chain)).filter(row=>{
      if(!row.symbol||!Number.isFinite(row.net24)||row.net24===0||(positive?row.net24<0:row.net24>0)||seen.has(row.symbol)) return false;
      seen.add(row.symbol);
      return true;
    }).slice(0,10);
  };
  const inflows=pick(inRaw,true);
  const outflows=pick(outRaw,false);
  if(inflows.length<3) throw Error('Nansen too thin');
  await attachPriceChanges(chain,[...inflows,...outflows]);
  return {kind:'nansen',source:'live',fetchedAt:Date.now(),chain,inflows,outflows};
}

function snapshotFor(chain){
  if(chain==='solana') return solFlowSnapshot(true);
  return dexFlowSnapshotData(chain);
}

async function fetchSmartMoney(env,chain){
  const apiKey=String(env?.NANSEN_API_KEY||'').trim();
  if(apiKey){
    try{return await fetchNansen(apiKey,chain);}catch{}
  }
  return chain==='solana'?fetchSolFlow():fetchDexFlow(chain);
}

async function loadSmartMoney(env,chain){
  const now=Date.now();
  const hit=smartMoneyCache.get(chain);
  if(hit&&hit.expires>now) return hit.value;
  const pending=(async()=>{
    try{
      const data=await fetchSmartMoney(env,chain);
      smartMoneyLastGood.set(chain,data);
      return {data,ttl:smartMoneyTtl};
    }catch{
      const good=smartMoneyLastGood.get(chain);
      if(good) return {data:{...good,stale:true},ttl:smartMoneyFailTtl};
      return {data:snapshotFor(chain),ttl:smartMoneyFailTtl};
    }
  })();
  const entry={expires:now+30000,value:pending.then(r=>r.data)};
  smartMoneyCache.set(chain,entry);
  const result=await pending;
  entry.expires=Date.now()+result.ttl*1000;
  return result.data;
}

function smartMoneyHref(ctx,chain){
  const params=new URLSearchParams();
  if(ctx.lang==='en') params.set('lang','en');
  if(chain&&chain!=='ethereum') params.set('chain',chain);
  const query=params.toString();
  return '/smart-money'+(query?'?'+query:'');
}


function compactFlow(n){
  if(!Number.isFinite(n)) return '';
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
  if(!Number.isFinite(n)) return '';
  const sign=n>0?'+':n<0?'-':'';
  return sign+Math.abs(n).toLocaleString('en-US',{maximumFractionDigits:1,minimumFractionDigits:1})+'%';
}

function updatedLabel(ctx,fetchedAt,now=Date.now()){
  const minutes=Math.max(0,Math.floor((now-fetchedAt)/60000));
  if(minutes<=0) return t(ctx,'Hadda la cusboonaysiiyay','Updated just now');
  if(minutes===1) return t(ctx,'Waa la cusboonaysiiyay 1 daqiiqo kahor','Updated 1 min ago');
  return t(ctx,'Waa la cusboonaysiiyay '+minutes+' daqiiqo kahor','Updated '+minutes+' min ago');
}

function utcStamp(ctx,iso){
  const d=new Date(iso);
  if(Number.isNaN(d.getTime())) return '';
  const so=['Janaayo','Febraayo','Maarso','Abriil','Maajo','Juun','Luuliyo','Agoosto','Sebteembar','Oktoobar','Nofeembar','Diseembar'];
  const en=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const hm=String(d.getUTCHours()).padStart(2,'0')+':'+String(d.getUTCMinutes()).padStart(2,'0');
  return ctx.lang==='en'?d.getUTCDate()+' '+en[d.getUTCMonth()]+' '+d.getUTCFullYear()+', '+hm+' UTC':d.getUTCDate()+' '+so[d.getUTCMonth()]+' '+d.getUTCFullYear()+', '+hm+' UTC';
}

function smSignedInt(n){
  if(!Number.isFinite(n)||n===0) return '0';
  return (n>0?'+':'-')+Math.abs(n).toLocaleString('en-US');
}

function smMethod(ctx,data){
  const sharia=' <a class="text-link" href="'+editionHref(ctx,'/sharia')+'">'+t(ctx,'Habka Xalaal/Xaaraan','Halal and Haram method')+'</a>';
  if(data.kind==='nansen') return t(ctx,
    'Isha: Nansen · qulqulka saafiga ah ee 24 saac ee boorsooyinka Smart Trader.',
    'Source: Nansen · 24-hour net flow of Smart Trader wallets.')+sharia;
  if(data.kind==='jupiter') return t(ctx,
    'Isha: Jupiter · qulqulka saafiga ah ee 24 saac ee maxfafyada dhabta ah (bots waa laga sifeeyay) ee Solana DEX-yada. Kuma salaysna calaamadaha Nansen Smart Money. Token-ada 24 saac gudahood kor ama hoos u dhaca in ka badan 500% waa laga saaray.',
    'Source: Jupiter · 24-hour net buying by organic wallets on Solana DEXs (bots filtered out). Not Nansen smart-money labels. Tokens that moved more than 500% in 24h are excluded.')+sharia;
  const chainName=smartMoneyChainNames[data.chain]||'';
  return t(ctx,
    'Isha: GeckoTerminal · dhaqdhaqaaqa DEX-ka ee 24 saac ee barkadaha '+chainName+' ee ugu mugga badan. Iibsadayaal saafi ah = boorsooyinka iibsaday oo laga jaray kuwa iibiyay. Waa tirada boorsooyinka, ma aha qulqulka USD, mana ahan calaamadaha Nansen Smart Money. Stablecoins, majors, saamiyada token-ka ah iyo token-ada 24 saac gudahood dhaqaaqay in ka badan 500% waa laga saaray.',
    'Source: GeckoTerminal · 24-hour DEX activity across the highest-volume '+chainName+' pools. Net buyers = buying wallets minus selling wallets. These are wallet counts, not USD flows, and not Nansen smart-money labels. Stablecoins, majors, tokenized stocks and tokens that moved more than 500% in 24h are excluded.')+sharia;
}

function smObserved(data){
  return data.source==='live'?data.fetchedAt:Date.parse(data.asOf);
}

function statusLine(ctx,data){
  const at=smObserved(data);
  const stamp=Number.isFinite(at)?utcStamp(ctx,new Date(at).toISOString()):'';
  const stale=!!data.stale||data.source!=='live';
  const pill='<span class="sm-pill '+(stale?'is-stale':'is-live')+'">'+(stale?t(ctx,'Xog hore','Stale'):t(ctx,'Tooska','Live'))+'</span>';
  const line=stale
    ?t(ctx,'Xogta tooska ah hadda lama heli karo. Waxaa la muujinayaa xogtii ugu dambeysay ee sax ahayd: '+stamp+'.','Live data is temporarily unavailable. Showing the last good data from '+stamp+'.')
    :escape(updatedLabel(ctx,at))+' · '+stamp+' · '+t(ctx,'daaqadda 24 saac','24h rolling window');
  return '<div class="sm-status">'+pill+'<span class="sm-updated">'+line+'</span></div><p class="sm-note">'+smMethod(ctx,data)+'</p>';
}

function smIcon(row){
  const letters=escape(String(row.symbol||'?').replace(/[^a-z0-9]/gi,'').slice(0,3).toUpperCase()||'?');
  if(/^https:\/\//.test(row.icon||'')){
    return '<img class="coin-logo" src="'+escape(row.icon)+'" alt="" width="24" height="24" loading="lazy" referrerpolicy="no-referrer" onerror="this.outerHTML=\'<span class=coin-fallback aria-hidden=true>'+letters+'</span>\'">';
  }
  return coinIcon(String(row.symbol||'').toLowerCase());
}

function smTokenCell(ctx,row,chain){
  const name=row.name&&row.name.toLowerCase()!==String(row.symbol).toLowerCase()?'<span class="sm-name">'+escape(row.name)+'</span>':'';
  const inner='<span class="sm-token"><span class="sm-token-mark">'+smIcon(row)+'</span><span class="sm-token-text"><span class="sm-sym">'+escape(row.symbol)+'</span>'+name+'</span></span>';
  const address=String(row.address||'');
  const valid=chain==='solana'?/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address):/^0x[0-9a-fA-F]{40}$/.test(address);
  const link=valid
    ?'<a class="ed-coin-link sm-token-link" href="https://dexscreener.com/'+chain+'/'+address+'" target="_blank" rel="noopener noreferrer">'+inner+'</a>'
    :'<span class="sm-token-link">'+inner+'</span>';
  const tag=row.sharia?'<a class="sm-tag sm-tag-'+row.sharia.toLowerCase()+'" href="'+editionHref(ctx,'/sharia')+'">'+(row.sharia==='Haram'?t(ctx,'Xaaraan','Haram'):'Mashbooh')+'</a>':'';
  return link+tag;
}

function smChange(row){
  return row.change24!=null&&Number.isFinite(row.change24)?'<span class="sm-chg '+flowClass(row.change24)+'">'+formatChange(row.change24)+'</span>':'';
}

function smColumns(ctx,data){
  const rows=[...data.inflows,...data.outflows];
  const hasChange=rows.some(r=>r.change24!=null&&Number.isFinite(r.change24));
  const cols=[];
  if(data.kind==='dex'){
    cols.push({label:t(ctx,'Iibsadayaal saafi ah','Net buyers'),cell:r=>'<span class="sm-flow '+flowClass(r.net)+'">'+smSignedInt(r.net)+'</span>'});
    cols.push({label:t(ctx,'Iibsadayaasha','Buyers'),cell:r=>r.buyers.toLocaleString('en-US')});
    cols.push({label:t(ctx,'Iibiyeyaasha','Sellers'),cell:r=>r.sellers.toLocaleString('en-US')});
    cols.push({label:t(ctx,'Mugga 24 saac','24h volume'),cell:r=>compactUsd(r.volume)});
    if(hasChange) cols.push({label:t(ctx,'Isbedelka 24 saac','24h change'),cell:smChange});
    cols[0].meta=r=>t(ctx,'Iibsadayaasha','Buyers')+' '+r.buyers.toLocaleString('en-US')+' · '+t(ctx,'Iibiyeyaasha','Sellers')+' '+r.sellers.toLocaleString('en-US');
    return cols;
  }
  const hasTraders=rows.some(r=>r.traders!=null&&Number.isFinite(r.traders));
  const hasSeven=rows.some(r=>r.net7d!=null&&Number.isFinite(r.net7d));
  cols.push({label:t(ctx,'Qulqulka saafiga ah (USD)','Net flow (USD)'),cell:r=>'<span class="sm-flow '+flowClass(r.net24)+'">'+compactFlow(r.net24)+'</span>'+(hasSeven&&r.net7d!=null?'<span class="sm-sub">7d '+compactFlow(r.net7d)+'</span>':'')});
  if(hasTraders) cols.push({label:data.kind==='jupiter'?t(ctx,'Iibsadayaasha dhabta ah','Organic buyers'):t(ctx,'Ganacsatada Smart Money','Smart-money traders'),cell:r=>r.traders!=null?r.traders.toLocaleString('en-US'):''});
  if(hasChange) cols.push({label:t(ctx,'Isbedelka 24 saac','24h change'),cell:smChange});
  cols[0].meta=r=>{
    const bits=[];
    if(hasTraders&&r.traders!=null) bits.push((data.kind==='jupiter'?t(ctx,'Iibsadayaal','Buyers'):t(ctx,'Ganacsato','Traders'))+' '+r.traders.toLocaleString('en-US'));
    if(hasChange&&r.change24!=null) bits.push(t(ctx,'24 saac','24h')+' '+smChange(r));
    return bits.join(' · ');
  };
  return cols;
}

function smTable(ctx,data,rows){
  if(!rows.length) return '<p class="sm-empty">'+t(ctx,'Xog lama helin muddadan.','No tokens in this window.')+'</p>';
  const cols=smColumns(ctx,data);
  const head='<th class="sm-num">#</th><th>Token</th>'+cols.map(c=>'<th class="sm-num">'+c.label+'</th>').join('');
  const body=rows.map((row,i)=>{
    const meta=cols[0].meta?cols[0].meta(row):'';
    const cells=cols.map((c,j)=>'<td class="sm-num">'+c.cell(row)+(j===0&&meta?'<span class="sm-mobile-meta">'+meta+'</span>':'')+'</td>').join('');
    return '<tr><td class="sm-num">'+(i+1)+'</td><td>'+smTokenCell(ctx,row,data.chain)+'</td>'+cells+'</tr>';
  }).join('');
  return '<div class="sm-scroll"><table class="sm-table"><thead><tr>'+head+'</tr></thead><tbody>'+body+'</tbody></table></div>';
}

async function smartMoneyPage(ctx,env){
  const chain=smartMoneyChain(ctx.url.searchParams.get('chain'));
  const data=await loadSmartMoney(env,chain);
  const chainName=smartMoneyChainNames[chain];
  const title=data.kind==='nansen'?chainName+' Smart Money':chainName+' Token Flow';
  const tabs='<nav class="sm-tabs" aria-label="'+t(ctx,'Silsiladaha','Chains')+'">'+smartMoneyChains.map(id=>{
    const active=id===chain;
    return '<a href="'+smartMoneyHref(ctx,id)+'"'+(active?' aria-current="page" class="is-active"':'')+'>'+smartMoneyChainNames[id]+'</a>';
  }).join('')+'</nav>';
  const dex=data.kind==='dex';
  const inflowTitle=dex?t(ctx,'10-ka iibsadayaal saafi ah ee ugu sarreeya','Top 10 net buyers'):t(ctx,'10-ka ugu sarreeya ee qulqulka soo gudaha','Top 10 by net inflow');
  const outflowTitle=dex?t(ctx,'10-ka iibiyayaal saafi ah ee ugu sarreeya','Top 10 net sellers'):t(ctx,'10-ka ugu sarreeya ee qulqulka baxa','Top 10 by net outflow');
  const body='<div class="sm-page"><h1>'+escape(title)+'</h1>'+tabs+statusLine(ctx,data)+'<section class="fc-board sm-board"><h2>'+inflowTitle+'</h2>'+smTable(ctx,data,data.inflows)+'<h2>'+outflowTitle+'</h2>'+smTable(ctx,data,data.outflows)+'</section></div>';
  return layout(ctx,title,terminalShell(ctx,body),{terminal:'smart-money'});
}
