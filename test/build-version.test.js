import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFile,readdir} from 'node:fs/promises';
import {stampVersion,readBuildVersion} from '../scripts/build-version.mjs';

test('asset version covers HTML, module imports and bot worker without changing external URLs',()=>{
  const build={commit:'a'.repeat(40),version:'aaaaaaa'};
  const source=`<code>__BUILD_VERSION__</code><script src="/app.js"></script><link href='/style.css'><a href="https://example.com/app.js">external</a>\nimport './engine.js'; new Worker('/bot-worker.js'); import '../rulesets.js';`;
  const output=stampVersion(source,build,{assets:true});
  for(const path of ['/app.js','/style.css','./engine.js','/bot-worker.js','../rulesets.js'])assert.ok(output.includes(path+'?v=aaaaaaa'));
  assert.ok(output.includes('https://example.com/app.js"'));
  assert.equal(stampVersion(output,build,{assets:true}),output);
});

test('built pages, styles and the full module graph share the same commit',async()=>{
  const result=spawnSync(process.execPath,['scripts/build.mjs'],{encoding:'utf8',windowsHide:true});
  assert.equal(result.status,0,result.stderr);
  const build=readBuildVersion();
  for(const name of ['index.html','local/index.html','bot/index.html','online/index.html']){
    const html=await readFile('dist/'+name,'utf8');
    assert.ok(html.includes(`<code>${build.version}</code>`));
    assert.ok(html.includes(`commit/${build.commit}`));
    assert.ok(html.indexOf('/startup.js')<html.indexOf('/bootstrap.js'));
    assert.doesNotMatch(html,/<script type="module"/);
    assert.doesNotMatch(html,/__BUILD_/);
  }
  const scan=async path=>{
    for(const item of await readdir(path,{withFileTypes:true})){
      const name=path+'/'+item.name;
      if(item.isDirectory()){await scan(name);continue;}
      if(!/\.(html|js|css)$/.test(name))continue;
      const text=await readFile(name,'utf8');
      assert.doesNotMatch(text,/__BUILD_|__STARTUP_COPY__/);
      for(const match of text.matchAll(/(["'])((?:\/|\.\.?\/)[^"'\s<>]+\.(?:js|css))(\?v=[^"']+)?\1/g))assert.equal(match[3],`?v=${build.version}`,`${name}: ${match[2]}`);
    }
  };
  await scan('dist');
  const built=await import('../dist/engine.js?v='+build.version),source=await import('../public/engine.js');
  assert.deepEqual(built.initial(),source.initial());
});
