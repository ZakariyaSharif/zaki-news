// Shared name-cell: 24px round logo (or metal mark / initials fallback) before a table name.
function logoTickerKey(sym){
  return String(sym||'').trim().toUpperCase().replace(/\.US$/,'').replace(/[./]/g,'-').toLowerCase();
}
function nameInitials(name){
  const skip=new Set(['inc','inc.','ltd','ltd.','llc','corp','corp.','co','co.','the','group','holdings','holding','plc','sa','ag','asa','se','nv','limited','company','technologies','technology','digital','international','class','pbc','ads','adr']);
  const words=String(name||'').replace(/[().,]/g,' ').split(/\s+/).filter(Boolean);
  const parts=words.filter(w=>!skip.has(w.toLowerCase())&&!/^\d+$/.test(w));
  const pick=(parts.length?parts:words).slice(0,2);
  return pick.map(w=>Array.from(w)[0]).join('').toUpperCase()||'?';
}
const metalMarks={
  gold:['#805406','#fff0c6'],
  silver:['#526479','#edf1f7']
};
const bullionMarkSvg='<path d="M5 11.5 8.5 6h10l3 5.5-4 2H8z" fill="currentColor"/><path d="m3 13 3 1.4h11l4.8-2.2 1.4 4.2-5 2.6H5l-3.2-1.7z" fill="currentColor" opacity=".72"/>';
const etfIssuerByTicker={
  SPY:'spdr',GLD:'spdr',XLK:'spdr',XLF:'spdr',XLE:'spdr',SPLG:'spdr',
  IVV:'ishares',IBIT:'ishares',IEFA:'ishares',IEMG:'ishares',IWF:'ishares',IJH:'ishares',IJR:'ishares',ITOT:'ishares',AGG:'ishares',QUAL:'ishares',
  VOO:'vanguard',VTI:'vanguard',VEA:'vanguard',VWO:'vanguard',VUG:'vanguard',VTV:'vanguard',BND:'vanguard',VIG:'vanguard',VXUS:'vanguard',BNDX:'vanguard',VO:'vanguard',VB:'vanguard',
  QQQ:'invesco'
};
const coinFileById={BTC:'btc.svg',BITCOIN:'btc.svg',ETH:'eth.svg',ETHEREUM:'eth.svg'};
function assetLogoFile(stem){
  if(typeof assetLogoFiles!=='object'||!stem) return null;
  const key=String(stem).toLowerCase();
  for(const ext of ['.webp','.png','.svg']){
    const name=key+ext;
    if(Object.hasOwn(assetLogoFiles,name)) return name;
  }
  return null;
}
function coinLogoFile(name){
  if(typeof coinAssets!=='object'||!name) return null;
  return Object.hasOwn(coinAssets,name)?name:null;
}
function nameCell(opts){
  const name=opts.name||'';
  const ticker=opts.ticker||opts.id||'';
  const kind=opts.kind||'';
  const id=opts.id||ticker;
  const sub=opts.sub||'';
  const alt=escape(name||ticker||'');
  const letters=escape(nameInitials(name||ticker));
  const fallback='<span class="ta-fallback" aria-hidden="true">'+letters+'</span>';
  const key=logoTickerKey(id||ticker);
  const up=String(id||ticker||'').toUpperCase().replace(/\.US$/,'');
  let media=fallback;
  if(kind==='metal'||key==='gold'||key==='silver'){
    const mk=metalMarks[key]||metalMarks[String(id||'').toLowerCase()];
    if(mk) media='<span class="ta-mark" style="background:'+mk[1]+';color:'+mk[0]+'" aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16">'+bullionMarkSvg+'</svg></span>';
  }else if(kind==='crypto'||coinFileById[up]){
    const prefer=coinFileById[up]||coinLogoFile(key+'.svg')||coinLogoFile(key+'.png');
    if(prefer) media='<img class="ta-logo" src="/coin-logo/'+prefer+'" alt="'+alt+'" width="24" height="24" loading="lazy" onerror="this.hidden=true;if(this.nextElementSibling)this.nextElementSibling.hidden=false">'+'<span class="ta-fallback" hidden aria-hidden="true">'+letters+'</span>';
  }else{
    const issuer=etfIssuerByTicker[up];
    const file=assetLogoFile(issuer)||assetLogoFile(key);
    if(file) media='<img class="ta-logo" src="/asset-logo/'+file+'" alt="'+alt+'" width="24" height="24" loading="lazy" onerror="this.hidden=true;if(this.nextElementSibling)this.nextElementSibling.hidden=false">'+'<span class="ta-fallback" hidden aria-hidden="true">'+letters+'</span>';
  }
  return '<span class="ta-asset">'+media+'<span class="ta-asset-text"><span class="ta-name">'+escape(name)+'</span>'+sub+'</span></span>';
}
function searchHaystack(ctx,name,ticker,country){
  const label=countryNames&&countryNames[country]?countryNames[country].join(' '):'';
  return [name,ticker,country,label].filter(Boolean).join(' ').toLowerCase();
}
