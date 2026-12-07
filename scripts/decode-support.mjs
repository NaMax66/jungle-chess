import {readFile} from 'node:fs/promises';
import {decodeSupportCode} from '../public/support-code.js';

// Read a saved support email/code or stdin, without putting report contents in
// shell arguments. Decoding is local and does not contact any service.
try{
  let text;
  if(process.argv[2])text=await readFile(process.argv[2],'utf8');
  else {const chunks=[];for await(const chunk of process.stdin)chunks.push(chunk);text=Buffer.concat(chunks).toString('utf8');}
  console.log(JSON.stringify(await decodeSupportCode(text),null,2));
}catch(error){console.error('Could not decode JC1 report:',error.message);process.exitCode=1;}
