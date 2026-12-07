import {strings,animalNotes,terrainEntries,themeStories} from './locales/en.js';

export const languageKey='jungle-chess-language';
export function preferredLanguage(storage,search='',browserLanguage='ru'){
  const requested=new URLSearchParams(search).get('lang');
  if(requested==='ru'||requested==='en')return requested;
  try{const saved=storage?.getItem(languageKey);if(saved==='en'||saved==='ru')return saved;}catch{}
  if(typeof browserLanguage!=='string'||!browserLanguage.trim())return 'ru';
  return /^ru(?:[-_]|$)/i.test(browserLanguage)?'ru':'en';
}
let storage;if(typeof window!=='undefined')try{storage=window.localStorage;}catch{}
const browserLanguage=typeof window!=='undefined'?(navigator.languages?.[0]||navigator.language):'ru';
export const language=preferredLanguage(storage,globalThis.location?.search||'',browserLanguage);
export const dateLocale=language==='en'?'en-GB':'ru-RU';
const cyrillic=/[А-Яа-яЁё]/;
const escape=value=>value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
// Check word boundaries in the callback: constructing lookbehind expressions
// can abort the entire module graph on older WebKit, even in Russian mode.
const phrases=new RegExp(Object.keys(strings).sort((a,b)=>b.length-a.length).map(escape).join('|'),'gu');
const singleWord=/^[\p{L}\p{N}]+$/u,wordCharacter=/[\p{L}\p{N}_]/u;
export function translate(value,locale=language){
  const text=String(value);
  if(locale!=='en'||!cyrillic.test(text))return text;
  const trimmed=text.trim();
  if(Object.prototype.hasOwnProperty.call(strings,trimmed))return text.replace(trimmed,strings[trimmed]);
  return text.replace(/Ход (\d+)/g,'Turn $1').replace(phrases,(match,offset,source)=>{
    if(singleWord.test(match)&&(wordCharacter.test(source[offset-1]||'')||wordCharacter.test(source[offset+match.length]||'')))return match;
    return strings[match];
  });
}
const attributes=['aria-label','aria-description','title','alt','placeholder'];
export function translateDOM(root,locale=language){
  if(locale!=='en'||!root)return;
  const doc=root.ownerDocument||root;
  const walker=doc.createTreeWalker(root,4);
  for(let node=walker.nextNode();node;node=walker.nextNode()){
    if(node.parentElement?.closest('script,style,textarea,[data-no-translate],[lang="zh"]'))continue;
    const next=translate(node.nodeValue,locale);if(next!==node.nodeValue)node.nodeValue=next;
  }
  const elements=root.querySelectorAll?.('*')||[];
  for(const element of [...(root.nodeType===1?[root]:[]),...elements]){
    if(element.closest('[data-no-translate]'))continue;
    for(const name of attributes){const value=element.getAttribute(name);if(value){const next=translate(value,locale);if(next!==value)element.setAttribute(name,next);}}
  }
}
// Translate before assigning markup. Existing board/image nodes are never walked
// or replaced during selection renders; patchHTML still caches the source markup.
export function translateMarkup(html){
  if(language!=='en'||!cyrillic.test(html))return html;
  const template=document.createElement('template');template.innerHTML=html;
  translateDOM(template.content);return template.innerHTML;
}
export function animalCopy(id,locale=language){return locale==='en'?animalNotes[id]||{}:{};}
export function terrainCopy(id,locale=language){return locale==='en'?terrainEntries[id]||{}:{};}
export function themeCopy(theme,locale=language){
  const copy=locale==='en'&&themeStories[theme?.id];
  if(!copy)return theme;
  return {...theme,name:copy.name,terrain:Object.fromEntries(Object.entries(theme.terrain).map(([id,story])=>{
    const translated=copy.terrain[id]||{};
    return [id,{...story,...translated,...(story.artwork?{artwork:{...story.artwork,...translated.artwork}}:{})}];
  }))};
}
