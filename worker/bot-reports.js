import {DurableObject} from 'cloudflare:workers';
import {readReportBody,validReportAdmin} from './bot-report-core.js';

const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
export class BotReports extends DurableObject{
  constructor(ctx,env){
    super(ctx,env);this.sql=ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS reports (seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT UNIQUE NOT NULL, received_at TEXT NOT NULL, body TEXT NOT NULL)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS submit_limits (bucket TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER NOT NULL)');
  }
  async fetch(request){
    try{
      const url=new URL(request.url);
      if(request.method==='GET'){
        if(!await validReportAdmin(request,this.env.BOT_REPORTS_ADMIN_TOKEN))return json({error:'Доступ закрыт.'},403);
        const after=Number(url.searchParams.get('after')||0);
        if(!Number.isSafeInteger(after)||after<0)return json({error:'Некорректный курсор.'},400);
        const rows=this.sql.exec('SELECT seq, received_at, body FROM reports WHERE seq > ? ORDER BY seq LIMIT 50',after).toArray();
        return json({schemaVersion:1,items:rows.map(row=>({sequence:row.seq,receivedAt:row.received_at,...JSON.parse(row.body)})),next:rows.at(-1)?.seq??after});
      }
      if(request.method!=='POST')return json({error:'Метод недоступен.'},405);
      const report=await readReportBody(request),now=Date.now(),hour=Math.floor(now/3600000),day=new Date(now).toISOString().slice(0,10);
      const ip=request.headers.get('CF-Connecting-IP')||'local';
      const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(`${hour}:${ip}`))),b=>b.toString(16).padStart(2,'0')).join('');
      const result=this.ctx.storage.transactionSync(()=>{
        if(this.sql.exec('SELECT seq FROM reports WHERE id = ?',report.record.id).toArray().length)return {ok:true,duplicate:true};
        this.sql.exec('DELETE FROM submit_limits WHERE expires < ?',now);
        const buckets=[{key:`ip:${hash}`,max:10},{key:`day:${day}`,max:200}];
        for(const bucket of buckets){const count=this.sql.exec('SELECT count FROM submit_limits WHERE bucket = ?',bucket.key).toArray()[0]?.count||0;if(count>=bucket.max)return {error:'Слишком много отправок. Попробуйте позже.',status:429};}
        if(this.sql.exec('SELECT COUNT(*) AS total FROM reports').one().total>=2000)return {error:'Приём партий временно приостановлен. Запись осталась в браузере.',status:503};
        this.sql.exec('INSERT INTO reports (id, received_at, body) VALUES (?, ?, ?)',report.record.id,new Date(now).toISOString(),JSON.stringify(report));
        for(const bucket of buckets)this.sql.exec('INSERT INTO submit_limits (bucket, count, expires) VALUES (?, 1, ?) ON CONFLICT(bucket) DO UPDATE SET count = count + 1',bucket.key,now+86400000);
        return {ok:true};
      });
      return json(result,result.status||200);
    }catch(error){return json({error:error.status?error.message:'Не удалось сохранить партию. Попробуйте ещё раз.'},error.status||503);}
  }
}
