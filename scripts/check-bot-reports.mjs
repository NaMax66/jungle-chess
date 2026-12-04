import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {initial,move} from '../public/engine.js';
import {gameRecord} from '../public/game-records.js';
import {BOT_SEARCH_VERSION} from '../public/bot-reports.js';
const base=process.env.REPORTS_TEST_URL||'http://localhost:8080';
if(!['localhost','127.0.0.1','[::1]'].includes(new URL(base).hostname))throw new Error('Use a local runtime for test submissions.');
const state={...move(initial(),'blue-rat',6,5),status:'finished',winner:'red',reason:'Жёлтые сдались'};
const record=gameRecord(state,{id:crypto.randomUUID(),mode:'bot',difficulty:'medium',weightsVersion:'baseline-2',searchVersion:BOT_SEARCH_VERSION,createdAt:new Date().toISOString()});
const payload={schemaVersion:1,record,comment:'Локальная проверка отправки'};
async function post(body,origin=new URL(base).origin){return fetch(base+'/api/bot-reports',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(body)});}
const responses=await Promise.all([post(payload),post(payload)]);
assert.deepEqual(responses.map(r=>r.status),[200,200]);
const results=await Promise.all(responses.map(r=>r.json()));assert.equal(results.filter(r=>r.duplicate).length,1);
assert.equal((await post({...payload,comment:'x'.repeat(1001)})).status,400);
assert.equal((await post(payload,'https://other.test')).status,403);
assert.equal((await fetch(base+'/api/bot-reports')).status,403);
assert.equal((await post({...payload,record:{...record,mode:'online'}})).status,400);
const vars=await readFile(new URL('../.dev.vars',import.meta.url),'utf8').catch(()=>'');
const secret=process.env.BOT_REPORTS_ADMIN_TOKEN||vars.match(/^BOT_REPORTS_ADMIN_TOKEN=["']?([^\s"']+)/m)?.[1];
if(secret){
  const response=await fetch(base+'/api/bot-reports',{headers:{Authorization:`Bearer ${secret}`}});assert.equal(response.status,200);
  const batch=await response.json(),report=batch.items.find(item=>item.record.id===record.id);
  assert.ok(report);assert.equal(report.comment,payload.comment);assert.equal('finalPosition' in report.record,false);
  const next=await fetch(`${base}/api/bot-reports?after=${batch.next}`,{headers:{Authorization:`Bearer ${secret}`}});assert.equal(next.status,200);
  assert.equal((await next.json()).items.some(item=>item.record.id===record.id),false);
  console.log('PASS: authenticated private export and cursor');
}
console.log('PASS: bot report submission, concurrent deduplication, validation, origin and private access');
