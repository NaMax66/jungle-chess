import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {stampVersion} from '../scripts/build-version.mjs';

const script=stampVersion(await readFile(new URL('../public/startup.js',import.meta.url),'utf8'),{commit:'a'.repeat(40),version:'aaaaaaa'});
function fixture(){
  const handlers={},docHandlers={},scheduled=[];
  const doc={body:null,documentElement:{getAttribute:()=> 'local'},querySelector:()=>null,addEventListener:(type,fn)=>{docHandlers[type]=fn;}};
  const window={isSecureContext:true,innerWidth:820,innerHeight:1044,devicePixelRatio:2,addEventListener:(type,fn)=>{handlers[type]=fn;}};
  const context={window,document:doc,location:{search:'?lang=ru'},navigator:{language:'ru'},localStorage:{getItem:()=>null},setTimeout:fn=>{scheduled.push(fn);return scheduled.length;},clearTimeout:()=>{}};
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
  const f=fixture();f.startup.ready();f.docHandlers.DOMContentLoaded();
  assert.equal(f.startup.report().environment.startup,'ready');assert.equal(f.scheduled.length,0);
});
