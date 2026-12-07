import { cp, mkdir, readdir, rm, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import {readBuildVersion,stampVersion} from './build-version.mjs';

const source = new URL('../public/', import.meta.url);
const output = new URL('../dist/', import.meta.url);
// Remove only files from this project's generated output directory.
await mkdir(output, { recursive: true });
for (const entry of await readdir(output, { withFileTypes: true })) {
  await rm(new URL(entry.name + (entry.isDirectory() ? '/' : ''), output), { recursive: true, force: true });
}
await cp(fileURLToPath(source), fileURLToPath(output), { recursive: true });
const build=readBuildVersion();
async function stampDirectory(directory){
  for(const entry of await readdir(directory,{withFileTypes:true})){
    const path=new URL(entry.name+(entry.isDirectory()?'/':''),directory);
    if(entry.isDirectory())await stampDirectory(path);
    else if(/\.(html|js|css)$/.test(entry.name))await writeFile(path,stampVersion(await readFile(path,'utf8'),build,{assets:true}));
  }
}
await stampDirectory(output);
console.log(`Built static assets in dist/ (${build.version})`);
