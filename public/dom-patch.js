// Preserve decoded images, SVG animations and compositor layers on no-op renders.
import {translate,translateMarkup} from './i18n.js';
const markup=new WeakMap();
export function patchHTML(element,html){
  if(markup.get(element)===html)return;
  element.innerHTML=translateMarkup(html);markup.set(element,html);
}
export function patchText(element,text){const next=translate(text);if(element.textContent!==next)element.textContent=next;}
export function patchAttribute(element,name,value){
  const next=['aria-label','title','alt','placeholder'].includes(name)?translate(value):String(value);
  if(element.getAttribute(name)!==next)element.setAttribute(name,next);
}
export function placeBefore(parent,node,anchor=null){
  if(node===anchor||(node.parentNode===parent&&node.nextSibling===anchor))return;
  parent.insertBefore(node,anchor);
}
