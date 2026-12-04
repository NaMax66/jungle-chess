import {language,languageKey,translate,translateDOM} from './i18n.js';

document.documentElement.lang=language;
function setupLanguage(){
  document.title=translate(document.title);
  translateDOM(document.body);
  const control=document.createElement('nav');
  control.className='language-switch';control.setAttribute('aria-label',language==='en'?'Interface language':'Язык интерфейса');
  for(const [id,label,name] of [['ru','RU','Русский'],['en','EN','English']]){
    const button=document.createElement('button');button.type='button';button.textContent=label;
    button.lang=id;button.setAttribute('aria-label',name);button.setAttribute('aria-pressed',String(language===id));
    button.onclick=()=>{
      if(id===language)return;
      const url=new URL(location.href);
      try{localStorage.setItem(languageKey,id);url.searchParams.delete('lang');}
      catch{url.searchParams.set('lang',id);}
      // Reload presentation only. Game saves, bot replies and online seat tokens
      // continue through the existing page-start/reconnect paths.
      location.replace(url);
    };
    control.append(button);
  }
  const header=document.querySelector('header');
  (header.querySelector('.header-actions')||header).append(control);
}
if(document.readyState==='complete')setupLanguage();else document.addEventListener('DOMContentLoaded',setupLanguage,{once:true});
