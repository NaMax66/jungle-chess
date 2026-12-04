import {resolveRules} from './rulesets.js';
const key='jungle-chess-bot-reports-v1';
export const BOT_SEARCH_VERSION='negamax-1';
function entries(storage){try{const value=JSON.parse(storage.getItem(key)||'[]');return Array.isArray(value)?value.filter(item=>item&&typeof item.id==='string'&&typeof item.comment==='string').slice(0,50):[];}catch{return [];}}
export function reportDraft(id,storage=localStorage){return entries(storage).find(item=>item.id===id)||{id,comment:'',sent:false};}
export function saveReportDraft(value,storage=localStorage){
  try{storage.setItem(key,JSON.stringify([value,...entries(storage).filter(item=>item.id!==value.id)].slice(0,50)));return true;}catch{return false;}
}
export async function sendBotReport(record,comment,{storage=localStorage,request=fetch}={}){
  const draft={id:record.id,comment,sent:false};saveReportDraft(draft,storage);
  const portable={schemaVersion:record.schemaVersion,engineVersion:record.engineVersion,id:record.id,mode:record.mode,createdAt:record.createdAt,finishedAt:record.finishedAt,rules:resolveRules(record.rules),bot:{difficulty:record.bot.difficulty,weightsVersion:record.bot.weightsVersion,searchVersion:record.bot.searchVersion},moves:record.moves.map(m=>({id:m.id,from:m.from,to:m.to,capture:m.capture??null})),result:{status:record.result.status,winner:record.result.winner,reason:record.result.reason}};
  const response=await request('/api/bot-reports',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({schemaVersion:1,record:portable,comment}),signal:AbortSignal.timeout(15000)});
  const value=await response.json().catch(()=>null);
  if(!response.ok||value?.ok!==true)throw new Error(value?.error||'Не удалось отправить партию. Попробуйте ещё раз.');
  saveReportDraft({...draft,sent:true},storage);return value;
}
