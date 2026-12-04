import {resolveRules} from '../public/rulesets.js';

export const MAX_REPORT_BYTES=100000;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const piece=/^(blue|red)-(rat|cat|dog|wolf|leopard|tiger|lion|elephant)$/;
const animal=/^(rat|cat|dog|wolf|leopard|tiger|lion|elephant)$/;
const text=(value,max)=>typeof value==='string'&&value.length<=max;
const date=value=>text(value,40)&&Number.isFinite(Date.parse(value));
const square=value=>Array.isArray(value)&&value.length===2&&Number.isInteger(value[0])&&value[0]>=0&&value[0]<7&&Number.isInteger(value[1])&&value[1]>=0&&value[1]<9;
export function normalizeBotReport(body){
  const r=body?.record;
  if(body?.schemaVersion!==1||!text(body.comment,1000)||!r||r.schemaVersion!==1||r.engineVersion!==1||!uuid.test(r.id)||r.mode!=='bot'||!date(r.createdAt)||!date(r.finishedAt))throw new Error('Некорректная запись партии.');
  if(!['easy','medium','hard'].includes(r.bot?.difficulty)||!text(r.bot?.weightsVersion,80)||!text(r.bot?.searchVersion,80))throw new Error('Не указана версия бота.');
  if(!Array.isArray(r.moves)||r.moves.length>1200)throw new Error('Слишком длинная партия.');
  const moves=r.moves.map(m=>{
    if(!piece.test(m?.id)||!square(m.from)||!square(m.to)||(m.capture!=null&&!animal.test(m.capture)))throw new Error('Некорректные ходы партии.');
    return {id:m.id,from:[...m.from],to:[...m.to],capture:m.capture??null};
  });
  if(r.result?.status!=='finished'||![null,'blue','red'].includes(r.result.winner)||!text(r.result.reason,200))throw new Error('Можно отправить только завершённую партию.');
  // Store only the portable, explicit fields: no browser saves or room credentials.
  // These are player-submitted examples, not trusted training labels. Replay before analysis.
  return {schemaVersion:1,comment:body.comment.trim(),record:{schemaVersion:1,engineVersion:1,id:r.id,mode:'bot',createdAt:r.createdAt,finishedAt:r.finishedAt,rules:resolveRules(r.rules),bot:{difficulty:r.bot.difficulty,weightsVersion:r.bot.weightsVersion,searchVersion:r.bot.searchVersion},moves,result:{status:'finished',winner:r.result.winner,reason:r.result.reason}}};
}
export async function readReportBody(request){
  if(!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))throw Object.assign(new Error('Нужен формат JSON.'),{status:415});
  if(Number(request.headers.get('Content-Length'))>MAX_REPORT_BYTES)throw Object.assign(new Error('Запись слишком большая. Можно экспортировать её в файл.'),{status:413});
  const reader=request.body?.getReader();if(!reader)throw Object.assign(new Error('Пустой запрос.'),{status:400});
  const chunks=[];let length=0;
  while(true){const {value,done}=await reader.read();if(done)break;length+=value.byteLength;if(length>MAX_REPORT_BYTES){await reader.cancel();throw Object.assign(new Error('Запись слишком большая. Можно экспортировать её в файл.'),{status:413});}chunks.push(value);}
  const bytes=new Uint8Array(length);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
  try{return normalizeBotReport(JSON.parse(new TextDecoder().decode(bytes)));}
  catch(error){throw Object.assign(new Error(error instanceof SyntaxError?'Некорректный JSON.':error.message),{status:400});}
}
export async function validReportAdmin(request,secret){
  if(typeof secret!=='string'||secret.length<32)return false;
  const supplied=request.headers.get('Authorization');if(!supplied?.startsWith('Bearer '))return false;
  const digest=async value=>new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)));
  const [a,b]=await Promise.all([digest(supplied.slice(7)),digest(secret)]);let diff=0;for(let i=0;i<a.length;i++)diff|=a[i]^b[i];return diff===0;
}
