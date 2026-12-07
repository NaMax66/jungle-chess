import {translate,translateMarkup} from './i18n.js';
import {prepareSupportCodes,buildSupportRequest,supportMailto,SUPPORT_MAILTO_LIMIT} from './support-code.js';

// Only geometry and allowlisted error metadata enter this in-memory journal.
// Never serialize state,
// browser storage, URLs, room IDs or seat credentials into a diagnostic report.
export function createDragLog(limit=160){
  const entries=[],errors=[];
  const numbers=['x','y','left','top','width','height','offsetX','offsetY'];
  return {
    record(event){
      if(!['down','start','move','drop','cancel','view-enter','view-exit','fullscreen-change','motion-timeout'].includes(event.type))return;
      const entry={ms:Date.now(),type:event.type,pointer:['mouse','touch','pen'].includes(event.pointer)?event.pointer:'unknown',flipped:!!event.flipped};
      for(const key of numbers)if(Number.isFinite(event[key]))entry[key]=Math.round(event[key]*100)/100;
      if(event.type==='drop')entry.legal=!!event.legal;
      for(const key of ['expanded','nativeFullscreen','pageFullscreen','animating'])if(typeof event[key]==='boolean')entry[key]=event[key];
      entries.push(entry);if(entries.length>limit)entries.shift();
    },
    snapshot(){return entries.map(entry=>({...entry}));},
    recordError({kind,name,file,line,column,count=1,code}){
      count=Number.isSafeInteger(count)&&count>0?count:1;
      const entry={kind:kind==='unhandledrejection'?kind:'error',name:['Error','TypeError','ReferenceError','SyntaxError','RangeError','URIError','EvalError','AbortError','TimeoutError'].includes(name)?name:'Error'};
      if(['module-load','module-export','module-syntax','module-runtime','startup-timeout'].includes(code))entry.code=code;
      const source=typeof file==='string'?file.split(/[?#]/)[0].split('/').pop():'';
      if(/^[\w.-]{1,64}\.js$/.test(source))entry.file=source;
      for(const [key,value] of Object.entries({line,column}))if(Number.isSafeInteger(value)&&value>0)entry[key]=value;
      const signature=JSON.stringify(entry),existing=errors.find(error=>error.signature===signature);
      if(existing){existing.count=Math.min(existing.count+count,Number.MAX_SAFE_INTEGER);existing.lastMs=Date.now();return;}
      errors.push({...entry,signature,ms:Date.now(),count});if(errors.length>8)errors.shift();
    },
    errors(){return errors.map(({signature,...entry})=>({...entry}));},
    clear(){entries.length=0;errors.length=0;}
  };
}

export function setupErrorDiagnostics(log,view){
  const capture=(event,kind)=>{
    try{
      const error=kind==='error'?event.error:event.reason;
      // Retain only the first source location, never the message, stack, or
      // rejected value: those may contain URLs, room IDs or credentials.
      const frame=typeof error?.stack==='string'?error.stack.match(/\/([\w.-]+\.js):(\d+):(\d+)/):null;
      log.recordError({kind,name:error?.name,file:event.filename||frame?.[1],line:event.lineno||Number(frame?.[2]),column:event.colno||Number(frame?.[3])});
    }catch{} // Diagnostics must not introduce another unhandled error.
  };
  view.addEventListener('error',event=>capture(event,'error'));
  view.addEventListener('unhandledrejection',event=>capture(event,'unhandledrejection'));
}

export function setupDragDiagnostics({openDialog}={}){
  const log=createDragLog();
  if(window.jungleChessStartup)window.jungleChessStartup.onError(log.recordError);
  else setupErrorDiagnostics(log,window);
  if(!openDialog){
    const dialog=document.createElement('dialog');dialog.id='dialog';
    dialog.innerHTML=translateMarkup('<button type="button" class="close" aria-label="Закрыть">×</button><div id="dialog-content"></div>');
    document.body.append(dialog);dialog.querySelector('.close').onclick=()=>dialog.close();
    openDialog=html=>{dialog.querySelector('#dialog-content').innerHTML=translateMarkup(html);if(!dialog.open)dialog.showModal();};
  }
  const viewState=()=>({expanded:document.documentElement.classList.contains('board-expanded'),nativeFullscreen:!!document.fullscreenElement,animating:document.getElementById('board')?.dataset.animating==='true'});
  document.addEventListener('board-view-change',event=>log.record({type:event.detail.expanded?'view-enter':'view-exit',...viewState(),expanded:event.detail.expanded,pageFullscreen:event.detail.pageFullscreen}));
  document.addEventListener('fullscreenchange',()=>log.record({type:'fullscreen-change',...viewState()}));
  document.addEventListener('piece-motion-timeout',()=>log.record({type:'motion-timeout',...viewState()}));
  const button=document.createElement('button');button.type='button';button.className='support-toggle';
  button.innerHTML=translateMarkup('<span aria-hidden="true">✉</span><small>Поддержка</small>');
  button.setAttribute('aria-label',translate('Связаться с поддержкой'));
  document.querySelector('.game-controls')?.append(button);
  const showSupport=()=>{
    const root=document.documentElement;
    const startupEnvironment=window.jungleChessStartup?.report().environment;
    const report={schemaVersion:1,environment:{mode:root.dataset.mode,theme:root.dataset.boardTheme,language:root.lang,startup:startupEnvironment?.startup,startupStage:startupEnvironment?.startupStage,startupElapsedMs:startupEnvironment?.startupElapsedMs,secureContext:window.isSecureContext===true,version:document.querySelector('meta[name="jungle-chess-version"]')?.content,commit:document.querySelector('meta[name="jungle-chess-commit"]')?.content,
      viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio},browser:navigator.userAgent,...viewState()},events:log.snapshot(),errors:log.errors()};
    const text=JSON.stringify(report,null,2);
    openDialog(`<h2>Связаться с поддержкой</h2><p>Расскажите, что произошло. Мы подготовим письмо на <a href="mailto:support@selfkit.org">support@selfkit.org</a> в вашем почтовом приложении.</p><form id="drag-diagnostics-form"><label for="support-message">Сообщение</label><textarea id="support-message" maxlength="1000" rows="4" placeholder="Что случилось и как это повторить?"></textarea><details class="support-details"><summary>Технические сведения</summary><p>Краткая диагностика поможет разобраться с ошибкой. Она сжимается в код JC1 и автоматически добавляется в текст обращения. Кодирование не скрывает данные.</p><textarea id="diagnostics-preview" readonly rows="7" aria-label="Журнал диагностики"></textarea><div class="dialog-actions"><button type="button" id="diagnostics-clear">Очистить</button></div></details><p class="support-disclosure">В письмо войдут сообщение и код диагностики браузера. Файлы прикладывать не нужно. Письмо отправляете вы.</p><div class="dialog-actions"><a id="support-email" class="primary support-email" role="button" aria-disabled="true">Открыть письмо</a><button type="button" id="support-copy" disabled>Скопировать обращение</button></div><p id="diagnostics-status" role="status"></p><textarea id="support-copy-text" readonly rows="7" aria-label="Текст обращения" hidden></textarea></form>`);
    document.getElementById('diagnostics-preview').value=text;
    const form=document.getElementById('drag-diagnostics-form'),message=document.getElementById('support-message');
    const emailLink=document.getElementById('support-email'),copy=document.getElementById('support-copy'),status=document.getElementById('diagnostics-status');
    let codes=null,request=null,unavailable=false;
    const update=()=>{
      if(!codes&&!unavailable)return;
      const intro=translate('Опишите проблему и шаги для её повторения.');
      if(codes)request=buildSupportRequest(codes,message.value,{intro,label:translate('Код диагностики:')});
      else {
        const body=(message.value.trim().slice(0,1000)||intro)+'\n\n'+translate('Диагностика недоступна в этом браузере.');
        const mailto=supportMailto('support@selfkit.org',body),needsPaste=mailto.length>SUPPORT_MAILTO_LIMIT;
        request={body,copyBody:body,needsPaste,mailto:needsPaste?'mailto:support@selfkit.org?subject=Jungle%20Chess%3A%20support':mailto};
      }
      emailLink.href=request.mailto;emailLink.setAttribute('aria-disabled','false');copy.disabled=false;
      status.textContent=translate(request.needsPaste?'Обращение длиннее почтовой ссылки. Скопируйте его и вставьте в письмо.':unavailable?'Диагностика недоступна в этом браузере.':'');
    };
    status.textContent=translate('Готовим код диагностики…');
    prepareSupportCodes(report).then(value=>{if(!form.isConnected)return;codes=value;update();}).catch(()=>{if(!form.isConnected)return;unavailable=true;update();});
    form.oninput=update;form.onsubmit=event=>event.preventDefault();
    emailLink.onclick=event=>{if(!request)event.preventDefault();};
    copy.onclick=async()=>{
      if(!request)return;
      try{await navigator.clipboard.writeText(request.copyBody);status.textContent=translate('Обращение скопировано. Вставьте его в письмо на support@selfkit.org.');}
      catch{
        const text=document.getElementById('support-copy-text');text.value=request.copyBody;text.hidden=false;text.focus();text.select();
        status.textContent=translate('Скопируйте выделенный текст и отправьте на support@selfkit.org.');
      }
    };
    document.getElementById('diagnostics-clear').onclick=()=>{
      log.clear();report.events=[];
      // Reopen with a fresh snapshot so the code and email reflect clearing.
      const message=document.getElementById('support-message').value;
      showSupport();document.getElementById('support-message').value=message;
    };
  };
  button.onclick=showSupport;
  for(const link of document.querySelectorAll('[data-contact-support]'))link.onclick=event=>{event.preventDefault();showSupport();};
  return log;
}
