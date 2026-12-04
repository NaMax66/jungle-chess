// Keep the private token in the environment, never in a URL or command argument.
import {writeFile,mkdir} from 'node:fs/promises';
const origin=process.env.BOT_REPORTS_ORIGIN||'https://jungle-chess.selfkit.org';
const token=process.env.BOT_REPORTS_ADMIN_TOKEN;
if(!token||token.length<32)throw new Error('Set BOT_REPORTS_ADMIN_TOKEN in the environment.');
const items=[];let cursor=0;
while(true){
  const response=await fetch(`${origin}/api/bot-reports?after=${cursor}`,{headers:{Authorization:`Bearer ${token}`},signal:AbortSignal.timeout(30000),redirect:'error'});
  if(!response.ok)throw new Error(`Export failed (${response.status}).`);
  const batch=await response.json();items.push(...batch.items);
  if(batch.items.length<50)break;
  if(batch.next<=cursor)throw new Error('Invalid export cursor.');cursor=batch.next;
}
await mkdir('outputs',{recursive:true});
const path=`outputs/bot-reports-${new Date().toISOString().replace(/[:.]/g,'-')}.json`;
await writeFile(path,JSON.stringify({schemaVersion:1,exportedAt:new Date().toISOString(),items},null,2));
console.log(`Exported ${items.length} reports to ${path}`);
