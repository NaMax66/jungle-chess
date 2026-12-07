import test from 'node:test';
import assert from 'node:assert/strict';
import {preferredLanguage,translate,animalCopy,terrainCopy,themeCopy} from '../public/i18n.js';
import classic from '../public/themes/classic.js';
import winter from '../public/themes/winter.js';
import {resolveRules} from '../public/rulesets.js';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

test('language preference accepts only supported languages and works without browser storage',()=>{
  const storage={getItem:()=> 'en'},blocked={getItem:()=>{throw new Error('blocked');}};
  assert.equal(preferredLanguage(storage),'en');assert.equal(preferredLanguage(storage,'?lang=ru'),'ru');
  assert.equal(preferredLanguage(blocked),'ru');assert.equal(preferredLanguage(blocked,'?lang=en'),'en');
  assert.equal(preferredLanguage({getItem:()=> 'fr'}),'ru');assert.equal(preferredLanguage(storage,'?lang=fr'),'en');
});
test('first visit follows primary browser language while manual choice takes precedence',()=>{
  const empty={getItem:()=>null},blocked={getItem:()=>{throw new Error('blocked');}};
  for(const value of ['ru','ru-RU','ru-BY','RU-ru','ru_RU'])assert.equal(preferredLanguage(empty,'',value),'ru');
  for(const value of ['en-US','en-GB','de-DE','hu-HU','uk-UA','ruled'])assert.equal(preferredLanguage(empty,'',value),'en');
  assert.equal(preferredLanguage({getItem:()=> 'ru'},'','en-US'),'ru');
  assert.equal(preferredLanguage({getItem:()=> 'en'},'','ru-RU'),'en');
  assert.equal(preferredLanguage(blocked,'','de-DE'),'en');
  assert.equal(preferredLanguage(empty,'?lang=ru','en-US'),'ru');
  assert.equal(preferredLanguage(empty,'',undefined),'ru');
});
test('dynamic game labels, results, error text and Chinese symbols translate without altering game data',()=>{
  const rules=resolveRules('battle'),snapshot=JSON.stringify(rules);
  assert.equal(translate('Битва зверей · версия 2 · Средний бот','en'),'Battle of Beasts · version 2 · Medium bot');
  assert.equal(translate('Ход 12 · Выберите свою фигуру','en'),'Turn 12 · Choose your piece');
  assert.equal(translate('g3: Жёлтые Крыса, доступный ход','en'),'g3: Yellow Rat, legal move');
  assert.equal(translate('Победили красные!','en'),'Red wins!');
  assert.equal(translate('Соединение установлено','en'),'Connected');
  assert.equal(translate('鬥獸棋 · 陷 · 獸穴','en'),'鬥獸棋 · 陷 · 獸穴');
  assert.equal(translate('Крыса: выберите подсвеченную клетку','ru'),'Крыса: выберите подсвеченную клетку');
  assert.equal(JSON.stringify(rules),snapshot);
});

test('support entry points and form labels follow the selected language',()=>{
  assert.equal(translate('Версия','en'),'Version');assert.equal(translate('Версия','ru'),'Версия');
  for(const [ru,en] of [['Поддержка','Support'],['Связаться с поддержкой','Contact support'],['Сообщение','Message'],['Технические сведения','Technical details'],['Скопировать обращение','Copy support request']]){
    assert.equal(translate(ru,'en'),en);assert.equal(translate(ru,'ru'),ru);
  }
});

test('translation initializes when WebKit-style RegExp lookbehind is unavailable',async()=>{
  const source=(await readFile(new URL('../public/i18n.js',import.meta.url),'utf8')).split('export function translate(')[0]
    .replace(/^import .*;\s*/,'').replace(/export /g,'');
  function LegacyRegExp(pattern,flags){if(String(pattern).includes('(?<'))throw new SyntaxError('Unsupported lookbehind');return new RegExp(pattern,flags);}
  const context={RegExp:LegacyRegExp,URLSearchParams,strings:{'Красные':'Red','Новая партия':'New game'}};
  assert.doesNotThrow(()=>vm.runInNewContext(source,context));
  assert.equal(translate('СуперКрасные и Красные_тест','en'),'СуперКрасные и Красные_тест');
  assert.equal(translate('(Красные), Красные!','en'),'(Red), Red!');
});
test('every animal and terrain card has English copy and translated themes preserve assets and sources',()=>{
  for(const id of ['rat','cat','dog','wolf','leopard','tiger','lion','elephant']){
    const note=animalCopy(id,'en');assert.ok(note.intro&&note.ability&&note.history);assert.equal(/[А-Яа-яЁё]/.test(Object.values(note).join(' ')),false);
  }
  for(const id of ['river','trap','den'])assert.ok(terrainCopy(id,'en').rules);
  for(const theme of [classic,winter]){
    const before=JSON.stringify(theme),en=themeCopy(theme,'en');
    assert.equal(/[А-Яа-яЁё]/.test(en.terrain.den.text),false);
    assert.equal(JSON.stringify(theme),before);assert.equal(en.animals,theme.animals);
    for(const id of ['river','trap','den'])assert.equal(en.terrain[id].source,theme.terrain[id].source);
  }
  assert.equal(themeCopy(classic,'en').terrain.river.artwork.image,classic.terrain.river.artwork.image);
  assert.equal(themeCopy(null,'en'),null);assert.deepEqual(themeCopy({id:'unknown',terrain:{}},'en'),{id:'unknown',terrain:{}});
});
