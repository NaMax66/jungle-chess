import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {stampVersion} from '../scripts/build-version.mjs';

const script=stampVersion(await readFile(new URL('../public/startup.js',import.meta.url),'utf8'),{commit:'a'.repeat(40),version:'aaaaaaa'});
function fixture(resources=[]){
  const handlers={},docHandlers={},scheduled=[];
  const doc={body:null,documentElement:{getAttribute:()=> 'local'},querySelector:()=>null,addEventListener:(type,fn)=>{docHandlers[type]=fn;}};
  const window={isSecureContext:true,innerWidth:820,innerHeight:1044,devicePixelRatio:2,addEventListener:(type,fn)=>{handlers[type]=fn;}};
  const context={window,document:doc,URL,performance:{getEntriesByType:()=>resources},location:{search:'?lang=ru',origin:'https://example.com',href:'https://example.com/local/'},navigator:{language:'ru'},localStorage:{getItem:()=>null},setTimeout:fn=>{scheduled.push(fn);return scheduled.length;},clearTimeout:()=>{}};
  vm.runInNewContext(script,context);
  return {window,handlers,docHandlers,scheduled,startup:window.jungleChessStartup};
}

test('early error collector runs without game modules, translations, storage or body',()=>{
  const f=fixture();
  f.handlers.error({target:f.window,error:{name:'SyntaxError',message:'private-seat-token'},filename:'https://example.com/i18n.js?secret=private',lineno:17,colno:10});
  const report=f.startup.report();
  assert.equal(report.errors[0].file,'i18n.js');assert.equal(report.errors[0].name,'SyntaxError');
  assert.equal(report.environment.language,'ru');assert.equal(report.environment.secureContext,true);
  assert.doesNotMatch(JSON.stringify(report),/private|secret|message/);
  const delivered=[];f.startup.onError(e=>delivered.push(e));assert.equal(delivered.length,1);
});

test('early errors stay bounded, keep repeat counts and ignore image load failures',()=>{
  const f=fixture();
  for(let line=1;line<=12;line++)f.handlers.error({target:f.window,error:{name:'TypeError'},lineno:line});
  for(let i=0;i<3;i++)f.handlers.unhandledrejection({reason:{name:'TypeError',token:'private'}});
  f.handlers.error({target:{tagName:'IMG',src:'private'}});
  assert.equal(f.startup.report().errors.length,8);
  assert.equal(f.startup.report().errors.at(-1).count,3);
  assert.doesNotMatch(JSON.stringify(f.startup.report()),/private|token/);
});

test('successful startup disarms the load watchdog before DOMContentLoaded',()=>{
  const f=fixture();assert.equal(f.scheduled.length,1);
  f.startup.ready();f.docHandlers.DOMContentLoaded();f.scheduled[0]();
  assert.equal(f.startup.report().environment.startup,'ready');assert.equal(f.startup.report().errors.length,0);
});

test('watchdog records a timeout even if DOMContentLoaded never arrives',()=>{
  const f=fixture();f.startup.stage('module-import');f.scheduled[0]();
  const report=f.startup.report();
  assert.equal(report.environment.startupStage,'module-import');assert.equal(report.errors[0].code,'startup-timeout');
});

test('explicit module loader catches rejected imports without relying on global error events',async()=>{
  const f=fixture();
  await f.startup.load(()=>Promise.reject(new TypeError('Importing a module script failed. https://example.com/?seat=private')),'app.js');
  await f.startup.load(()=>Promise.reject(new SyntaxError("Importing binding name 'private' is not found.")),'language.js');
  const errors=f.startup.report().errors;
  assert.equal(errors[0].code,'module-load');assert.equal(errors[0].file,'app.js');assert.equal(errors[1].code,'module-export');
  assert.doesNotMatch(JSON.stringify(errors),/private|seat=|https/);
});

test('resource summary retains at most six local script basenames, never URLs or queries',()=>{
  const resources=Array.from({length:8},(_,i)=>({initiatorType:'script',name:`https://example.com/module-${i}.js?seat=private`,responseStatus:200,duration:10.7}));
  resources.push({initiatorType:'script',name:'https://external.test/private.js',duration:1});
  const summary=fixture(resources).startup.report().environment.scriptLoads;
  assert.equal(summary.length,6);assert.equal(summary[0][0],'module-2.js');assert.equal(summary[0][2],11);
  assert.doesNotMatch(JSON.stringify(summary),/https|private|seat=/);
});
