import {translate,translateMarkup} from './i18n.js';

// Only geometry enters this bounded in-memory journal. Never serialize state,
// browser storage, URLs, room IDs or seat credentials into a diagnostic report.
export function createDragLog(limit=160){
  const entries=[];
  const numbers=['x','y','left','top','width','height','offsetX','offsetY'];
  return {
    record(event){
      if(!['down','start','move','drop','cancel'].includes(event.type))return;
      const entry={ms:Date.now(),type:event.type,pointer:['mouse','touch','pen'].includes(event.pointer)?event.pointer:'unknown',flipped:!!event.flipped};
      for(const key of numbers)if(Number.isFinite(event[key]))entry[key]=Math.round(event[key]*100)/100;
      if(event.type==='drop')entry.legal=!!event.legal;
      entries.push(entry);if(entries.length>limit)entries.shift();
    },
    snapshot(){return entries.map(entry=>({...entry}));},
    clear(){entries.length=0;}
  };
}

export function diagnosticMailto(email,report){
  // Keep the mailto short enough for mail clients. The full journal is a file
  // the player can review and attach; mailto cannot attach files itself.
  const body=translate('Опишите проблему и приложите скачанный файл журнала.')+'\n\n'+JSON.stringify({schemaVersion:report.schemaVersion,environment:report.environment,events:report.events.slice(-5)});
  return `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent('Jungle Chess: drag diagnostics')}&body=${encodeURIComponent(body)}`;
}

export function setupDragDiagnostics({openDialog}){
  const log=createDragLog();
  const button=document.createElement('button');button.type='button';button.className='drag-diagnostics-toggle';
  button.innerHTML=translateMarkup('<span aria-hidden="true">≡</span><small>Логи</small>');
  button.setAttribute('aria-label',translate('Диагностика перетаскивания'));
  document.querySelector('.game-controls').append(button);
  button.onclick=()=>{
    const root=document.documentElement;
    const report={schemaVersion:1,environment:{mode:root.dataset.mode,theme:root.dataset.boardTheme,language:root.lang,
      viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio},browser:navigator.userAgent},events:log.snapshot()};
    const text=JSON.stringify(report,null,2);
    openDialog(`<h2>Диагностика перетаскивания</h2><p>Журнал содержит только последние жесты, координаты фишки и указателя, размер экрана и версию браузера. Хранится в памяти до перезагрузки. Отправка откроет черновик письма; приложите скачанный файл вручную.</p><form id="drag-diagnostics-form"><label for="diagnostics-email">Email получателя</label><input id="diagnostics-email" type="email" required autocomplete="off" value="support@selfkit.org"><textarea id="diagnostics-preview" readonly rows="7" aria-label="Журнал диагностики"></textarea><div class="dialog-actions"><button type="button" id="diagnostics-download">Скачать логи</button><button type="submit" class="primary">Открыть письмо</button><button type="button" id="diagnostics-clear">Очистить</button></div><p id="diagnostics-status" role="status"></p></form>`);
    document.getElementById('diagnostics-preview').value=text;
    const download=()=>{
      const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));
      const link=document.createElement('a');link.href=url;link.download='jungle-chess-drag-diagnostics.json';
      document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    };
    document.getElementById('diagnostics-download').onclick=download;
    document.getElementById('drag-diagnostics-form').onsubmit=event=>{
      event.preventDefault();
      location.href=diagnosticMailto(document.getElementById('diagnostics-email').value.trim(),report);
      document.getElementById('diagnostics-status').textContent=translate('Письмо не отправлено автоматически. Проверьте получателя и приложите файл журнала в почтовом приложении.');
    };
    document.getElementById('diagnostics-clear').onclick=()=>{
      log.clear();report.events=[];
      // Reopen with a fresh snapshot so download/email also reflect clearing.
      document.getElementById('dialog').close();button.click();
    };
  };
  return log;
}
