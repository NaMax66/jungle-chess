// Classic script, loaded before the module graph. Keep this free of imports,
// lookbehind and optional chaining so startup failures can still be reported.
(function () {
  var english=__STARTUP_COPY__;
  var russian={failed:'Игра не загрузилась. Обновите страницу или сообщите в поддержку.',reload:'Обновить страницу',support:'Связаться с поддержкой',close:'Закрыть',message:'Сообщение',open:'Открыть письмо',copy:'Скопировать обращение',preparing:'Готовим диагностику…',copied:'Обращение скопировано. Отправьте его на support@selfkit.org.',manual:'Скопируйте выделенный текст и отправьте на support@selfkit.org.',long:'Скопируйте обращение и вставьте в письмо.',details:'Код диагностики:',intro:'Не загрузилась игра.',disclosure:'Письмо откроется в почтовом приложении. Отправку подтверждаете вы.'};
  var errors=[],listeners=[],stateListeners=[],phase='loading',stage='document',banner=null,timer,started=Date.now();
  function settled(){stateListeners.slice().forEach(function(listener){try{listener();}catch(ignore){}});}
  function locale(){
    var requested=location.search.match(/[?&]lang=(en|ru)(?:&|$)/);
    if(requested)return requested[1];
    try{var saved=localStorage.getItem('jungle-chess-language');if(saved==='en'||saved==='ru')return saved;}catch(ignore){}
    return /^ru(?:[-_]|$)/i.test((navigator.languages&&navigator.languages[0])||navigator.language||'en')?'ru':'en';
  }
  function copy(){return locale()==='en'?english:russian;}
  function metadata(name){var node=document.querySelector('meta[name="jungle-chess-'+name+'"]');return node?node.content:undefined;}
  function scriptLoads(){
    try{
      return performance.getEntriesByType('resource').filter(function(entry){return entry.initiatorType==='script';}).map(function(entry){
        var url=new URL(entry.name,location.href),file=url.pathname.split('/').pop();
        if(url.origin!==location.origin||!/^[\w.-]{1,64}\.js$/.test(file))return null;
        return [file,typeof entry.responseStatus==='number'?entry.responseStatus:0,Math.round(entry.duration)];
      }).filter(Boolean).slice(-6);
    }catch(ignore){return [];}
  }
  function report(){return {schemaVersion:1,environment:{mode:document.documentElement.getAttribute('data-mode')||'lobby',language:locale(),version:metadata('version'),commit:metadata('commit'),startup:phase,startupStage:stage,startupElapsedMs:Date.now()-started,scriptLoads:phase==='ready'?[]:scriptLoads(),secureContext:window.isSecureContext===true,browser:navigator.userAgent,viewport:{width:window.innerWidth,height:window.innerHeight,dpr:window.devicePixelRatio}},events:[],errors:errors.slice()};}
  function notice(){
    if(phase==='ready'||!document.body)return;
    phase='failed';
    if(banner)return;
    var text=copy();banner=document.createElement('section');banner.className='startup-failure';banner.setAttribute('role','alert');
    var description=document.createElement('p');description.textContent=text.failed;banner.appendChild(description);
    var reload=document.createElement('button');reload.type='button';reload.textContent=text.reload;reload.onclick=function(){location.reload();};banner.appendChild(reload);
    var support=document.createElement('a');support.href='mailto:support@selfkit.org';support.setAttribute('data-contact-support','');support.textContent=text.support;banner.appendChild(support);
    document.body.insertBefore(banner,document.querySelector('main'));
  }
  function record(event,rejection){
    try{
      var error=rejection?event.reason:event.error;
      var file=event.filename||(event.target&&event.target.tagName==='SCRIPT'?event.target.src:'');
      var name=error&&error.name;
      if(!/^(Error|TypeError|SyntaxError|ReferenceError|RangeError|URIError|EvalError|AbortError|TimeoutError)$/.test(name))name='Error';
      var entry={kind:rejection?'unhandledrejection':'error',name:name,ms:Date.now(),count:1};
      if(/^(module-load|module-export|module-syntax|module-runtime|startup-timeout)$/.test(event.code))entry.code=event.code;
      var source=String(file||'').split(/[?#]/)[0].split('/').pop();
      if(/^[\w.-]{1,64}\.js$/.test(source))entry.file=source;
      if(event.lineno>0)entry.line=event.lineno;if(event.colno>0)entry.column=event.colno;
      var existing=errors.filter(function(e){return e.kind===entry.kind&&e.name===entry.name&&e.file===entry.file&&e.line===entry.line&&e.column===entry.column&&e.code===entry.code;})[0];
      if(existing){existing.count=Math.min(existing.count+1,9007199254740991);existing.lastMs=entry.ms;}
      else {errors.push(entry);if(errors.length>8)errors.shift();}
      listeners.forEach(function(listener){try{listener(entry);}catch(ignore){}});
      if(phase!=='ready')notice();
      if(phase!=='loading')settled();
    }catch(ignore){}
  }
  window.addEventListener('error',function(event){
    if(event.target!==window&&(!event.target||event.target.tagName!=='SCRIPT'))return;
    record(event,false);
  },true);
  window.addEventListener('unhandledrejection',function(event){record(event,true);});
  window.jungleChessStartup={
    ready:function(){phase='ready';stage='ready';clearTimeout(timer);if(banner){banner.remove();banner=null;}settled();},
    stage:function(value){if(/^(module-import|app-init|board-render|controls|lobby-init)$/.test(value))stage=value;},
    load:function(importer,file){
      function failed(error){
        var message=error&&typeof error.message==='string'?error.message:'';
        var code=/does not provide an export|Importing binding name|ambiguous indirect export/i.test(message)?'module-export':/fetch|load.*module|importing a module|load failed/i.test(message)?'module-load':error&&error.name==='SyntaxError'?'module-syntax':'module-runtime';
        var frame=code!=='module-load'&&code!=='module-export'&&error&&typeof error.stack==='string'?error.stack.match(/\/([\w.-]+\.js):(\d+):(\d+)/):null;
        record({error:error,filename:frame?frame[1]:file,lineno:frame?Number(frame[2]):0,colno:frame?Number(frame[3]):0,code:code},false);
      }
      try{return Promise.resolve(importer()).catch(failed);}catch(error){failed(error);return Promise.resolve();}
    },
    onError:function(listener){errors.forEach(listener);listeners.push(listener);},
    report:report
  };
  function fallbackSupport(){
    var text=copy(),snapshot=report(),dialog=document.createElement('dialog');dialog.className='startup-support';dialog.setAttribute('aria-label',text.support);
    function closed(){stateListeners=stateListeners.filter(function(listener){return listener!==prepare;});dialog.remove();}
    var close=document.createElement('button');close.type='button';close.className='close';close.textContent='×';close.setAttribute('aria-label',text.close);close.onclick=closed;dialog.addEventListener('close',closed);dialog.appendChild(close);
    var title=document.createElement('h2');title.textContent=text.support;dialog.appendChild(title);
    var disclosure=document.createElement('p');disclosure.textContent=text.disclosure;dialog.appendChild(disclosure);
    var label=document.createElement('label');label.textContent=text.message;var message=document.createElement('textarea');message.rows=4;message.maxLength=1000;label.appendChild(message);dialog.appendChild(label);
    var actions=document.createElement('div');actions.className='dialog-actions';var email=document.createElement('a');email.className='primary support-email';email.textContent=text.open;email.href='mailto:support@selfkit.org';actions.appendChild(email);
    var copyButton=document.createElement('button');copyButton.type='button';copyButton.textContent=text.copy;actions.appendChild(copyButton);dialog.appendChild(actions);
    var status=document.createElement('p');status.setAttribute('role','status');status.textContent=text.preparing;dialog.appendChild(status);
    var manual=document.createElement('textarea');manual.rows=7;manual.readOnly=true;manual.hidden=true;manual.setAttribute('aria-label',text.message);dialog.appendChild(manual);
    document.body.appendChild(dialog);if(dialog.showModal)dialog.showModal();else dialog.setAttribute('open','');
    var encoder=null,codes=null,request;
    function update(){
      if(phase==='loading'){email.removeAttribute('href');copyButton.disabled=true;status.textContent=text.preparing;return;}
      if(encoder)request=encoder.buildSupportRequest(codes,message.value,{intro:text.intro,label:text.details});
      else {
        var body=(message.value.trim()||text.intro)+'\n\n'+JSON.stringify(snapshot);
        var url='mailto:support@selfkit.org?subject=Jungle%20Chess%3A%20support&body='+encodeURIComponent(body);
        request={copyBody:body,mailto:url.length<=2000?url:'mailto:support@selfkit.org?subject=Jungle%20Chess%3A%20support',needsPaste:url.length>2000};
      }
      email.href=request.mailto;copyButton.disabled=false;status.textContent=request.needsPaste?text.long:'';
    }
    message.addEventListener('input',update);update();
    email.onclick=function(event){if(!request)event.preventDefault();};
    function prepare(){
      if(phase==='loading'||!dialog.parentNode)return;
      stateListeners=stateListeners.filter(function(listener){return listener!==prepare;});
      snapshot=report();update();
      // The encoder is independent of the game's translations and engine.
      import('./support-code.js').then(function(module){return module.prepareSupportCodes(snapshot).then(function(value){encoder=module;codes=value;if(dialog.parentNode)update();});}).catch(function(){if(dialog.parentNode)update();});
    }
    if(phase==='loading')stateListeners.push(prepare);else prepare();
    copyButton.onclick=function(){
      function select(){manual.value=request.copyBody;manual.hidden=false;manual.focus();manual.select();status.textContent=text.manual;}
      if(!navigator.clipboard||!navigator.clipboard.writeText){select();return;}
      navigator.clipboard.writeText(request.copyBody).then(function(){status.textContent=text.copied;},select);
    };
  }
  document.addEventListener('click',function(event){
    var target=event.target.closest&&event.target.closest('[data-contact-support]');
    if(!target||event.defaultPrevented)return;
    event.preventDefault();fallbackSupport();
  });
  // A pending module can hold DOMContentLoaded indefinitely. Arm the watchdog
  // immediately, before the module graph or third-party deferred scripts run.
  timer=setTimeout(function(){
    if(phase==='ready')return;
    record({error:{name:'TimeoutError'},code:'startup-timeout'},false);
  },8000);
  document.addEventListener('DOMContentLoaded',function(){if(phase!=='ready'&&errors.length)notice();});
})();
