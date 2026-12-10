import {WORD_KANJI_READINGS} from './kanji_readings_data.js';
import {UI_READING_WORDS} from './ui_reading_words.js';
import {hasKanjiAboveGrade} from './kanji_grade_levels.js';
import {MATH_WORD_PRINT_RUBY_TERMS_V2} from './math_word_print_readings_v2.js';

const HAN=/[\p{Script=Han}々]/u;
const words=new Map(Object.entries(WORD_KANJI_READINGS));
for(const [word,reading] of Object.entries(UI_READING_WORDS)){
 if(HAN.test(word))words.set(word,Array.isArray(reading)?reading:[reading]);
}
const printOverrides={
 今日:'きょう',明日:'あした',昨日:'きのう',一人:'ひとり',二人:'ふたり',大人:'おとな',
 積み木:'つみき',名前:'なまえ',日付:'ひづけ',友達:'ともだち',子ども:'こども',
 小学校:'しょうがっこう',数字:'すうじ',絵本:'えほん',音楽:'おんがく',買い物:'かいもの',
 大きな:'おおきな',小さな:'ちいさな',長い:'ながい',短い:'みじかい',重ねる:'かさねる',
 合わせる:'あわせる',片付ける:'かたづける',言葉:'ことば',気持ち:'きもち',食べ物:'たべもの',飲み物:'のみもの',
 今年:'ことし',去年:'きょねん',来年:'らいねん',
 日:'ひ',月:'つき',年:'ねん',時:'とき',人:'ひと',上:'うえ',下:'した',中:'なか',
 山:'やま',川:'かわ',水:'みず',木:'き',雨:'あめ',花:'はな',手:'て',目:'め',耳:'みみ',
 口:'くち',足:'あし',空:'そら',石:'いし',金:'かね',土:'つち',火:'ひ',風:'かぜ',雪:'ゆき',星:'ほし'
};
const curatedWords=new Set(Object.keys(printOverrides));
for(const [word,reading] of Object.entries(printOverrides))words.set(word,[reading]);
const wordLengths=[...new Set([...words.keys()].map(word=>[...word].length))].sort((a,b)=>b-a);
const excluded='ruby,rt,script,style,noscript,textarea,input,select,option,button,svg,canvas,[aria-hidden="true"],[data-no-print-furigana],[data-no-reading-hint],.sp-kanji-question,.ac-kanji-question,.sp-reading-target,.wpp2-prompt-target,.ac-reading-target,.wpp2-name-value,.wpp2-date-value,.sp-name-value,.sp-date-value,.kc-name,.kc-date';

const mathRubyTerms=new Map(Object.entries(MATH_WORD_PRINT_RUBY_TERMS_V2));
const mathRubyTermLengths=[...mathRubyTerms.keys()].map(word=>[...word].length).sort((a,b)=>b-a);
function appendRuby(fragment,doc,word,reading){
 const ruby=doc.createElement('ruby');ruby.className='print-furigana';ruby.append(doc.createTextNode(word));
 const rt=doc.createElement('rt');rt.textContent=reading;ruby.append(rt);fragment.append(ruby);
}
function annotateTextNode(node,doc,wordMap=words,forcedWords=curatedWords,wordLengthsDefault=wordLengths,shouldAnnotate=()=>true,{grade=1,annotateUnlearnedMathWords=false}={}){
 const chars=[...node.nodeValue],fragment=doc.createDocumentFragment();let plain='';
 const flush=()=>{if(plain){fragment.append(doc.createTextNode(plain));plain='';}};
 for(let i=0;i<chars.length;){
  let match=null,keepAsRuby=false;
  if(annotateUnlearnedMathWords&&HAN.test(chars[i]))for(const length of mathRubyTermLengths){
   if(i+length>chars.length)continue;
   const word=chars.slice(i,i+length).join(''),reading=mathRubyTerms.get(word);
   if(reading&&hasKanjiAboveGrade(word,grade)){match={word,reading,length};keepAsRuby=true;break;}
  }
  if(!match&&HAN.test(chars[i]))for(const length of wordLengthsDefault){
   if(i+length>chars.length)continue;
   const word=chars.slice(i,i+length).join(''),readings=wordMap.get(word);
   if(length===1&&((i>0&&HAN.test(chars[i-1]))||(i+1<chars.length&&HAN.test(chars[i+1]))))continue;
   if(length===1&&!forcedWords.has(word)&&readings?.length!==1)continue;
   const reading=readings?.[0];
   if(reading&&HAN.test(word)){match={word,reading,length};break;}
  }
  if(!match){plain+=chars[i++];continue;}
  if(keepAsRuby){flush();appendRuby(fragment,doc,match.word,match.reading);i+=match.length;continue;}
  if(annotateUnlearnedMathWords&&hasKanjiAboveGrade(match.word,grade)){
   flush();appendRuby(fragment,doc,match.word,match.reading);i+=match.length;continue;
  }
  if(!shouldAnnotate(match.word)){plain+=chars.slice(i,i+match.length).join('');i+=match.length;continue;}
  flush();appendRuby(fragment,doc,match.word,match.reading);i+=match.length;
 }
 flush();node.replaceWith(fragment);
}

/** Add readings to kanji above the student's grade in math word problems. */
export function annotatePrintFurigana(root,{additionalReadings=null,subject='none',grade=1}={}){
 if(!root)return;
 const doc=root.ownerDocument??root,view=doc.defaultView,filter=view?.NodeFilter??globalThis.NodeFilter;
 if(!filter)return;
 const wordMap=additionalReadings?new Map(words):words;
 const forcedWords=additionalReadings?new Set(curatedWords):curatedWords;
 if(additionalReadings)for(const [word,reading] of Object.entries(additionalReadings)){
  wordMap.set(word,Array.isArray(reading)?reading:[reading]);forcedWords.add(word);
 }
 const activeWordLengths=additionalReadings?[...new Set([...wordMap.keys()].map(word=>[...word].length))].sort((a,b)=>b-a):wordLengths;
 const shouldAnnotate=subject==='japanese'?word=>hasKanjiAboveGrade(word,grade):()=>false;
 const isMathWordProblem=subject==='math'&&(root.matches?.('.wpp2-root')||root.querySelector?.('.wpp2-root'));
 const transformOptions={grade:Number(grade)||1,annotateUnlearnedMathWords:Boolean(isMathWordProblem)};
 if(doc.head&&!doc.getElementById('print-furigana-style')){
  const style=doc.createElement('style');style.id='print-furigana-style';
  style.textContent='.print-furigana{ruby-position:over}.print-furigana rt{font-size:.58em;line-height:1;text-align:center}';doc.head.append(style);
 }
 const scan=scope=>{
  const walker=doc.createTreeWalker(scope,filter.SHOW_TEXT,{
   acceptNode(node){return node.parentElement?.closest(excluded)?filter.FILTER_REJECT:filter.FILTER_ACCEPT;}
  });
  const textNodes=[];while(walker.nextNode())if(HAN.test(walker.currentNode.nodeValue))textNodes.push(walker.currentNode);
  textNodes.forEach(node=>annotateTextNode(node,doc,wordMap,forcedWords,activeWordLengths,shouldAnnotate,transformOptions));
 };
 scan(root);
 root.querySelectorAll?.('template').forEach(template=>scan(template.content));
}
