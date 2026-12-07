import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {startupStrings} from '../public/locales/en.js';

export function readBuildVersion(){
  const cwd=fileURLToPath(new URL('../',import.meta.url));
  // BUILD_COMMIT also supports source archives without .git metadata.
  const commit=(process.env.BUILD_COMMIT||execFileSync('git',['rev-parse','HEAD'],{cwd,encoding:'utf8',windowsHide:true})).trim();
  if(!/^[a-f0-9]{40,64}$/i.test(commit))throw new Error('Cannot determine build commit');
  const dirty=!process.env.BUILD_COMMIT&&!!execFileSync('git',['status','--porcelain'],{cwd,encoding:'utf8',windowsHide:true}).trim();
  return {commit,version:commit.slice(0,7)+(dirty?'-local':'')};
}

export function stampVersion(text,{commit,version},{assets=false}={}){
  text=text.replaceAll('__BUILD_COMMIT__',commit).replaceAll('__BUILD_VERSION__',version).replaceAll('__STARTUP_COPY__',JSON.stringify(startupStrings));
  if(assets){
    // HTML script/link URLs, static module imports and the bot Worker URL all
    // receive the same build ID. External URLs and artwork are left untouched.
    text=text.replace(/(["'])((?:\/|\.\.?\/)[^"'\s<>?]+\.(?:js|css))\1/g,
      (_,quote,path)=>`${quote}${path}?v=${version}${quote}`);
  }
  return text;
}
