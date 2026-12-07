import test from 'node:test';
import assert from 'node:assert/strict';
import {gunzipSync,gzipSync} from 'node:zlib';
import {spawnSync} from 'node:child_process';
import {encodeSupportReport,decodeSupportCode,prepareSupportCodes,buildSupportRequest,SUPPORT_MAILTO_LIMIT} from '../public/support-code.js';

const report=()=>({schemaVersion:1,environment:{mode:'local',language:'ru',browser:'iPad Safari',viewport:{width:820,height:1044,dpr:2}},
  events:[{ms:1700000000000,type:'view-enter',expanded:true},{ms:1700000000100,type:'move',x:32.5,y:10}],
  errors:[{ms:1700000000001,lastMs:1700000000050,kind:'error',name:'TypeError',file:'app.js',line:42,count:3}]});

test('JC1 uses standard gzip/Base64url and round-trips times, unicode and errors',async()=>{
  const data=report();data.environment.theme='Зимняя';data.environment.version='abcdef0';data.environment.commit='abcdef0'.repeat(5)+'abcde';
  const code=await encodeSupportReport(data);
  assert.match(code,/^JC1:[\w-]+$/);
  const raw=JSON.parse(gunzipSync(Buffer.from(code.slice(4),'base64url')).toString());
  assert.equal(raw.v,1);assert.equal(raw.events[1].dt,100);
  assert.deepEqual(await decodeSupportCode(code),data);
});

test('full reports fit when possible; shorter variants explicitly mark omitted history',async()=>{
  const data=report();data.events=Array.from({length:160},(_,i)=>({ms:1700000000000+i*101,type:i%6?'move':'view-enter',x:Math.sin(i)*1000,y:Math.cos(i)*1000}));
  const codes=await prepareSupportCodes(data);
  assert.equal((await decodeSupportCode(codes[0])).events.length,160);
  const request=buildSupportRequest(codes,'Ошибка на iPad',{limit:900,label:'Код диагностики:'});
  assert.equal(request.needsPaste,false);assert.ok(request.mailto.length<=900);
  const decoded=await decodeSupportCode(request.body);
  assert.ok(decoded.omitted.events>0);assert.deepEqual(decoded.errors,data.errors);
  assert.equal((await decodeSupportCode(request.copyBody)).events.length,160);
  assert.doesNotMatch(request.body,/"environment"/);
});

test('long Cyrillic messages are preserved for copying without exceeding the mailto budget',async()=>{
  const codes=await prepareSupportCodes(report()),message='Ошибка на планшете. '.repeat(50);
  const request=buildSupportRequest(codes,message,{label:'Код диагностики:'});
  assert.equal(request.needsPaste,true);assert.ok(request.mailto.length<=SUPPORT_MAILTO_LIMIT);
  assert.ok(request.copyBody.startsWith(message.trim()));assert.deepEqual(await decodeSupportCode(request.copyBody),report());
});

test('email parameters cannot be injected and full encoded URL length is checked',async()=>{
  const codes=await prepareSupportCodes(report());
  const message='Ошибка &bcc=other@example.com\nПроверка';
  const request=buildSupportRequest(codes,message,{email:'tester+logs@example.com'});
  assert.equal(request.needsPaste,false);assert.ok(request.mailto.startsWith('mailto:tester%2Blogs%40example.com?'));
  const params=new URLSearchParams(request.mailto.split('?')[1]);
  assert.equal(params.has('bcc'),false);assert.ok(params.get('body').startsWith(message));
  assert.deepEqual(await decodeSupportCode(params.get('body')),report());
});

test('encoder excludes state, credentials and unknown report/event fields',async()=>{
  const data=report();data.state={seatToken:'private'};data.environment.room='private';data.events[0].seatToken='private';data.errors[0].message='private';
  const decoded=await decodeSupportCode(await encodeSupportReport(data));
  assert.doesNotMatch(JSON.stringify(decoded),/private|seatToken|state|message/);
});

test('decoder rejects unknown versions, broken gzip and decompression bombs',async()=>{
  await assert.rejects(decodeSupportCode('JC2:abc'));
  await assert.rejects(decodeSupportCode('JC1:abcd'));
  const code='JC1:'+gzipSync(Buffer.from('x'.repeat(70000))).toString('base64url');
  await assert.rejects(decodeSupportCode(code),/too large/);
});

test('local CLI decodes a whole wrapped email from stdin without network access',async()=>{
  const request=buildSupportRequest(await prepareSupportCodes(report()),'Ошибка');
  const result=spawnSync(process.execPath,['scripts/decode-support.mjs'],{input:request.copyBody,encoding:'utf8'});
  assert.equal(result.status,0,result.stderr);assert.deepEqual(JSON.parse(result.stdout),report());
});
