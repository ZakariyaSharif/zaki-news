// Refresh worker/solana-flow-snapshot.json from Jupiter's public token API (no key).
// Usage: node scripts/refresh-solana-flow.mjs   (run before `npm run build`; keeps the last good file on failure)
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
const out=new URL('../worker/solana-flow-snapshot.json',import.meta.url);
const url='https://lite-api.jup.ag/tokens/v2/toptraded/24h?limit=100';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let raw=null;
for(let i=0;i<5&&!raw;i++){
  try{
    const res=await fetch(url,{headers:{accept:'application/json'},signal:AbortSignal.timeout(15000)});
    if(res.ok){const j=await res.json();if(Array.isArray(j)&&j.length>=20) raw=j;}
    else console.error('attempt',i+1,'HTTP',res.status);
  }catch(e){console.error('attempt',i+1,e.message);}
  if(!raw) await sleep(8000);
}
if(!raw){
  console.error(existsSync(out)?'Jupiter unavailable; kept the last good snapshot.':'Jupiter unavailable and no snapshot exists.');
  process.exit(existsSync(out)?0:1);
}
const s=x=>x||{};
const tokens=raw.map(t=>({id:t.id,symbol:t.symbol,name:t.name,icon:t.icon,tags:t.tags||[],liquidity:t.liquidity,mcap:t.mcap,organicScore:t.organicScore,
  stats24h:{buyOrganicVolume:s(t.stats24h).buyOrganicVolume,sellOrganicVolume:s(t.stats24h).sellOrganicVolume,numOrganicBuyers:s(t.stats24h).numOrganicBuyers,priceChange:s(t.stats24h).priceChange}}));
writeFileSync(out,JSON.stringify({source:'jupiter',asOf:new Date().toISOString(),window:'24h',tokens})+'\n');
console.log('wrote',tokens.length,'tokens');
