// JC1 = UTF-8 JSON, gzip, unpadded Base64url. Encoding is not encryption.
export const SUPPORT_MAILTO_LIMIT=2000;
const eventKeys=['type','pointer','flipped','x','y','left','top','width','height','offsetX','offsetY','legal','expanded','nativeFullscreen','pageFullscreen','animating'];
const errorKeys=['kind','name','file','line','column','count','code'];
const pick=(value,keys)=>Object.fromEntries(keys.filter(key=>value[key]!==undefined).map(key=>[key,value[key]]));

async function readLimited(stream,limit){
  const reader=stream.getReader(),chunks=[];let length=0;
  try{
    while(true){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>limit)throw new Error('Diagnostic data too large');chunks.push(value);}
  }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
  const result=new Uint8Array(length);let offset=0;
  for(const chunk of chunks){result.set(chunk,offset);offset+=chunk.length;}return result;
}

export async function encodeSupportReport(report){
  const times=[...(report.events||[]).map(e=>e.ms),...(report.errors||[]).map(e=>e.ms)].filter(Number.isFinite);
  const base=times.length?Math.min(...times):0;
  const environment=pick(report.environment||{},['mode','theme','language','version','commit','startup','startupStage','startupElapsedMs','scriptLoads','secureContext','browser','expanded','nativeFullscreen','animating']);
  if(report.environment?.viewport)environment.viewport=pick(report.environment.viewport,['width','height','dpr']);
  const payload={v:1,t:base,environment,
    events:(report.events||[]).map(e=>({...pick(e,eventKeys),...(Number.isFinite(e.ms)?{dt:e.ms-base}:{})})),
    errors:(report.errors||[]).map(e=>({...pick(e,errorKeys),...(Number.isFinite(e.ms)?{dt:e.ms-base}:{}),...(Number.isFinite(e.lastMs)?{lastDt:e.lastMs-base}:{})})),
    ...(report.omitted?{omitted:report.omitted}:{})};
  const json=new TextEncoder().encode(JSON.stringify(payload));
  if(json.length>65536)throw new Error('Diagnostic data too large');
  const bytes=await readLimited(new Blob([json]).stream().pipeThrough(new CompressionStream('gzip')),32768);
  return 'JC1:'+btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}

export async function decodeSupportCode(text){
  const block=text.match(/JC1:\s*([\s\S]*?):JC1/);
  const code=(block?'JC1:'+block[1]:text.trim()).replace(/\s/g,'');
  if(!/^JC1:[A-Za-z0-9_-]+$/.test(code)||code.length>44000)throw new Error('Invalid JC1 code');
  const raw=code.slice(4),bytes=Uint8Array.from(atob(raw.replace(/-/g,'+').replace(/_/g,'/')),char=>char.charCodeAt(0));
  const decoded=await readLimited(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')),65536);
  const payload=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(decoded));
  if(payload.v!==1||!Number.isFinite(payload.t)||!Array.isArray(payload.events)||!Array.isArray(payload.errors))throw new Error('Invalid JC1 report');
  return {schemaVersion:1,environment:payload.environment,
    events:payload.events.map(({dt,...e})=>({...e,...(Number.isFinite(dt)?{ms:payload.t+dt}:{})})),
    errors:payload.errors.map(({dt,lastDt,...e})=>({...e,...(Number.isFinite(dt)?{ms:payload.t+dt}:{}),...(Number.isFinite(lastDt)?{lastMs:payload.t+lastDt}:{})})),
    ...(payload.omitted?{omitted:payload.omitted}:{})};
}

export function supportMailto(email,body){
  return `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent('Jungle Chess: support')}&body=${encodeURIComponent(body)}`;
}
const codeBlock=code=>'JC1:\n'+code.slice(4).match(/.{1,76}/g).join('\n')+'\n:JC1';

// Compression runs once when the form opens. Updating the message is then
// synchronous, keeping the mail link inside the user's click on iPad browsers.
export async function prepareSupportCodes(report){
  const events=(report.events||[]).slice(-160),errors=(report.errors||[]).slice(-8);
  const important=events.filter(e=>e.type!=='move');
  const variants=[{events,errors},
    {events:events.filter((e,i)=>e.type!=='move'||i%4===0||i===events.length-1),errors},
    {events:important.slice(-12),errors},
    {events:important.slice(-6),errors:errors.slice(-3)},
    {events:[],errors:errors.slice(-3)},
    {events:[],errors:errors.slice(-1)}];
  const codes=[];
  for(const variant of variants){
    const omitted={events:(report.events?.length||0)-variant.events.length,errors:(report.errors?.length||0)-variant.errors.length};
    codes.push(await encodeSupportReport({...report,...variant,...(omitted.events||omitted.errors?{omitted}:{})}));
  }
  return codes;
}

export function buildSupportRequest(codes,message,{email='support@selfkit.org',intro='',label='Diagnostic code',limit=SUPPORT_MAILTO_LIMIT}={}){
  const description=message.trim().slice(0,1000)||intro;
  const bodyFor=code=>description+'\n\n'+label+'\n'+codeBlock(code);
  for(const code of codes){
    const body=bodyFor(code),mailto=supportMailto(email,body);
    if(mailto.length<=limit)return {mailto,body,copyBody:bodyFor(codes[0]),needsPaste:false};
  }
  // Do not silently truncate the player's message or an encoded gzip stream.
  return {mailto:`mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent('Jungle Chess: support')}`,body:bodyFor(codes[0]),copyBody:bodyFor(codes[0]),needsPaste:true};
}
