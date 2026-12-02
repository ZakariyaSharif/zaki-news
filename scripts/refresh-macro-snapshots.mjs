// Refresh worker/fed-watch-snapshot.json and worker/alt-season-snapshot.json from the same public feeds the site uses.
// Usage: node scripts/refresh-macro-snapshots.mjs   (run before `npm run build`; keeps the last good file on failure)
import {readFileSync,writeFileSync} from 'node:fs';
const src=readFileSync(new URL('../worker/fed-altseason.js',import.meta.url),'utf8');
const api=new Function(src+'\nreturn {fetchFedWatch,computeAltSeason};')();
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function retry(fn,label){
  for(let i=0;i<4;i++){
    try{return await fn();}catch(e){console.error(label,'attempt',i+1,e.message);await sleep(5000);}
  }
  return null;
}
const fed=await retry(()=>api.fetchFedWatch(),'fed');
if(fed){
  writeFileSync(new URL('../worker/fed-watch-snapshot.json',import.meta.url),JSON.stringify({asOf:new Date(fed.fetchedAt).toISOString(),meeting:fed.meeting,range:fed.range,rows:fed.rows})+'\n');
  console.log('fed snapshot written for',fed.meeting.decisionDay);
}else console.error('fed: kept previous snapshot');
const alt=await retry(()=>api.computeAltSeason(),'alt');
if(alt){
  writeFileSync(new URL('../worker/alt-season-snapshot.json',import.meta.url),JSON.stringify({asOf:new Date().toISOString(),...alt})+'\n');
  console.log('alt snapshot written, index',alt.index);
}else console.error('alt: kept previous snapshot');

// Bitcoin treasuries and top assets
const src2=readFileSync(new URL('../worker/treasuries-assets.js',import.meta.url),'utf8');
const api2=new Function(src+'\n'+src2+'\nreturn {fetchBtcTreasuries,fetchAssets};')();
const treas=await retry(()=>api2.fetchBtcTreasuries(),'treasuries');
if(treas){
  writeFileSync(new URL('../worker/btc-treasuries-snapshot.json',import.meta.url),JSON.stringify({asOf:new Date().toISOString(),...treas})+'\n');
  console.log('treasuries snapshot written,',treas.companies.length,'companies');
}else console.error('treasuries: kept previous snapshot');
const assets=await retry(()=>api2.fetchAssets(),'assets');
if(assets){
  writeFileSync(new URL('../worker/top-assets-snapshot.json',import.meta.url),JSON.stringify({asOf:new Date().toISOString(),...assets})+'\n');
  console.log('assets snapshot written,',assets.rows.length,'rows');
}else console.error('assets: kept previous snapshot');
