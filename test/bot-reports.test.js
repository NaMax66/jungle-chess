import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,move} from '../public/engine.js';
import {gameRecord} from '../public/game-records.js';
import {normalizeBotReport,readReportBody,validReportAdmin} from '../worker/bot-report-core.js';
import {BOT_SEARCH_VERSION,reportDraft,sendBotReport,saveReportDraft} from '../public/bot-reports.js';

function payload(){
  const state={...move(initial(),'blue-rat',6,5),status:'finished',winner:'red',reason:'Жёлтые сдались'};
  return {schemaVersion:1,comment:'  Не защищал логово  ',record:gameRecord(state,{id:crypto.randomUUID(),mode:'bot',difficulty:'medium',weightsVersion:'baseline-2',searchVersion:BOT_SEARCH_VERSION,createdAt:new Date().toISOString()})};
}
const storage=()=>{const data=new Map();return {getItem:key=>data.get(key)||null,setItem:(key,value)=>data.set(key,value)};};

test('report keeps portable data and strips credentials, unknown fields and final positions',()=>{
  const p=payload();p.token='private-seat';p.record.token='private-seat';p.record.bot.token='private-seat';p.record.rules.token='private-seat';
  const report=normalizeBotReport(p);
  assert.equal(report.comment,'Не защищал логово');assert.equal(report.record.moves.length,1);
  assert.equal(report.record.rules.version,2);assert.equal(report.record.bot.searchVersion,BOT_SEARCH_VERSION);
  assert.equal(JSON.stringify(report).includes('private-seat'),false);assert.equal('finalPosition' in report.record,false);
});
test('rejects unfinished/local games, unsupported rules, malformed moves and oversized comments',()=>{
  for(const change of [p=>p.record.mode='local',p=>p.record.result.status='playing',p=>p.record.moves[0].to=[7,0],p=>p.record.rules.ratAcrossShore=false,p=>p.comment='x'.repeat(1001),p=>p.record.id='not-an-id',p=>p.record.bot.searchVersion=null]){
    const p=payload();change(p);assert.throws(()=>normalizeBotReport(p));
  }
});
test('accepts the animal capture identifiers written by real game history',()=>{
  let state=initial();
  for(const [id,x,y] of [['blue-rat',6,5],['red-rat',0,3],['blue-rat',6,4],['red-rat',0,4],['blue-rat',6,3],['red-rat',0,5],['blue-rat',6,2]]){
    state=move(state,id,x,y);assert.ok(state);
  }
  const p=payload();
  p.record=gameRecord({...state,status:'finished',winner:'blue',reason:'Красные сдались'},{id:p.record.id,mode:'bot',difficulty:'medium',weightsVersion:'baseline-2',searchVersion:BOT_SEARCH_VERSION,createdAt:p.record.createdAt});
  assert.equal(normalizeBotReport(p).record.moves.at(-1).capture,'elephant');
  p.record.moves.at(-1).capture='private-seat';assert.throws(()=>normalizeBotReport(p));
});
test('request body limit applies without trusting Content-Length',async()=>{
  const req=body=>new Request('https://game.test/api/bot-reports',{method:'POST',headers:{'Content-Type':'application/json'},body});
  assert.equal((await readReportBody(req(JSON.stringify(payload())))).record.mode,'bot');
  await assert.rejects(readReportBody(req('x'.repeat(100001))),{status:413});
  await assert.rejects(readReportBody(req('{')),{status:400});
  await assert.rejects(readReportBody(new Request('https://game.test',{method:'POST',body:'text'})),{status:415});
});
test('private export fails closed without a configured token and rejects wrong credentials',async()=>{
  const secret='a'.repeat(40),request=token=>new Request('https://game.test',{headers:{Authorization:`Bearer ${token}`}});
  assert.equal(await validReportAdmin(request(secret),undefined),false);
  assert.equal(await validReportAdmin(request(secret),'short'),false);
  assert.equal(await validReportAdmin(request('wrong'),secret),false);
  assert.equal(await validReportAdmin(request(secret),secret),true);
});
test('failed send preserves comment, retry marks sent only after server acknowledgement',async()=>{
  const p=payload(),store=storage();let calls=0;
  p.record.token='private-seat';
  const request=async(url,options)=>{calls++;assert.equal(url,'/api/bot-reports');const body=JSON.parse(options.body);assert.equal(body.record.id,p.record.id);assert.equal('finalPosition' in body.record,false);assert.equal('token' in body.record,false);return Response.json(calls===1?{error:'Повторите позже'}:{ok:true},{status:calls===1?503:200});};
  await assert.rejects(sendBotReport(p.record,'Не защитился',{storage:store,request}),/Повторите позже/);
  assert.deepEqual(reportDraft(p.record.id,store),{id:p.record.id,comment:'Не защитился',sent:false});
  await sendBotReport(p.record,'Не защитился',{storage:store,request});
  assert.equal(reportDraft(p.record.id,store).sent,true);assert.equal(calls,2);
});
test('drafts are bounded and broken browser storage does not prevent submission',async()=>{
  const store=storage();for(let i=0;i<55;i++)saveReportDraft({id:String(i),comment:'',sent:false},store);
  assert.equal(reportDraft('0',store).sent,false);assert.equal(reportDraft('54',store).id,'54');
  const broken={getItem:()=>'{broken',setItem:()=>{throw new Error('quota');}};
  const p=payload();await sendBotReport(p.record,'',{storage:broken,request:async()=>Response.json({ok:true})});
  assert.equal(reportDraft(p.record.id,broken).comment,'');
});
