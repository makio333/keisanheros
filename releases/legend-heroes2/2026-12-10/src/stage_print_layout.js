import {EQUIPMENT_TEN_PULL_TICKET_ICON} from './equipment_ticket_art.js';
import {japanesePrintHeader,japanesePrintHeaderCss,japanesePrintMetadata} from './japanese_print_header.js';
import {renderPrintRewardIcons,standardPrintRewards} from './print_reward_icons.js';
import {kanjiPrintContext} from './kanji_print_context.js';
import {SINGLE_KANJI_READINGS} from './kanji_readings_data.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KANJI_READING_PART_OVERRIDES={
 '学校':['がっ','こう'],'学期':['がっ','き'],'学級':['がっ','きゅう'],'研究所':['けん','きゅう','じょ'],'仕事':['し','ごと'],'出来事':['で','き','ごと'],'発表':['はっ','ぴょう'],'部屋':['へ','や'],'果物':['くだ','もの'],'食器':['しょっ','き'],'直径':['ちょっ','けい'],'景色':['け','しき'],'実験':['じっ','けん'],'昨日':['きの','う'],'井戸':['い','ど'],'友達':['とも','だち'],'栃木':['とち','ぎ'],'富士山':['ふ','じ','さん'],'眼鏡':['め','がね'],'鉱山':['こう','ざん'],'雑草':['ざっ','そう'],'博士':['はか','せ'],'出版':['しゅっ','ぱん'],'憲法':['けん','ぽう'],'皇后':['こう','ごう'],'天皇':['てん','のう'],'雑誌':['ざっ','し'],'発展':['はっ','てん'],'立派':['りっ','ぱ']
};
const KANJI_READING_INFLECTIONS=[['る','り'],['る','って'],['る','った'],['く','いて'],['く','いた'],['ぐ','いで'],['ぐ','いだ'],['む','んで'],['む','んだ'],['ぶ','んで'],['ぶ','んだ'],['ぬ','んで'],['ぬ','んだ'],['す','して'],['す','した'],['う','って'],['う','った'],['ぐ','ぎ'],['く','き'],['す','し'],['つ','ち'],['ぶ','び'],['む','み'],['る','れ'],['る','ら']];
const isKanjiChar=char=>/[\p{Script=Han}々]/u.test(char);
function kanjiReadingChoices(char,followingKana){
 const choices=[];
 for(const reading of SINGLE_KANJI_READINGS[char]||[]){
  choices.push({match:reading,hint:reading,skip:0,priority:0});
  for(let length=1;length<=followingKana.length;length++){
   const suffix=followingKana.slice(0,length);
   if(reading.endsWith(suffix)&&reading.length>suffix.length)choices.push({match:reading,hint:reading.slice(0,-suffix.length),skip:length,priority:3});
  }
  for(const [ending,form] of KANJI_READING_INFLECTIONS){
   if(reading.endsWith(ending)&&followingKana.startsWith(form))choices.push({match:reading.slice(0,-ending.length)+form,hint:reading.slice(0,-ending.length),skip:form.length,priority:2});
  }
 }
 return [...new Map(choices.map(choice=>[`${choice.match}|${choice.hint}|${choice.skip}`,choice])).values()].sort((a,b)=>b.priority-a.priority);
}
function kanjiReadingSegments(text,answer){
 const chars=[...String(text??'')],reading=String(answer??''),kanjiCount=chars.filter(isKanjiChar).length,override=KANJI_READING_PART_OVERRIDES[text];
 if(override&&override.length===kanjiCount)return [...override];
 function match(textIndex,readingIndex){
  if(textIndex>=chars.length)return readingIndex===reading.length?[]:null;
  const char=chars[textIndex];
  if(/[ぁ-ゖァ-ヺー]/u.test(char))return reading.startsWith(char,readingIndex)?match(textIndex+1,readingIndex+1):null;
  if(!isKanjiChar(char))return null;
  let followingKana='';for(let i=textIndex+1;i<chars.length&&/[ぁ-ゖァ-ヺー]/u.test(chars[i]);i++)followingKana+=chars[i];
  for(const choice of kanjiReadingChoices(char,followingKana)){
   if(!reading.startsWith(choice.match,readingIndex))continue;
   const rest=match(textIndex+1+choice.skip,readingIndex+choice.match.length);
   if(rest)return [choice.hint,...rest];
  }
  return null;
 }
 const result=match(0,0);
 if(result&&result.length===kanjiCount)return result;
 if(kanjiCount===1){const okurigana=chars.slice(chars.findIndex(isKanjiChar)+1).join('');return [okurigana&&reading.endsWith(okurigana)?reading.slice(0,-okurigana.length):reading];}
 return Array.from({length:kanjiCount},()=>reading);
}
const css=japanesePrintHeaderCss+`
@page sp-portrait{size:A4 portrait;margin:8mm}@page sp-landscape{size:A4 landscape;margin:8mm}
.sp-page,.sp-page *{box-sizing:border-box}.sp-page{font:12pt/1.8 'Yu Mincho','Hiragino Mincho ProN',serif;color:#111;background:white;position:relative;margin:8mm auto;break-after:auto;break-inside:avoid;box-shadow:0 1px 8px #aaa}.sp-page~.sp-page{break-before:page;page-break-before:always}
.sp-portrait{page:sp-portrait;width:210mm;height:296mm;padding:12mm 15mm;display:flex;flex-direction:column;gap:5mm}
.sp-page h1{font:bold 16pt/1.4 sans-serif;margin:0 0 2mm}.sp-page header p{font:10pt/1.6 sans-serif;margin:0}.sp-rewards{font:8pt/1.5 sans-serif;margin-top:2mm;padding:2mm 0;border-bottom:.25mm solid #777}.sp-page footer{position:absolute;bottom:4mm;left:15mm;font:8pt sans-serif}
.sp-calculations{flex:1;min-height:0;display:grid;grid-template-columns:1fr 1fr;grid-auto-flow:column;grid-template-rows:repeat(var(--rows),1fr);gap:0 8mm}.sp-calculation{display:flex;gap:2mm;align-items:baseline;padding:2mm 0;border-bottom:.2mm dotted #aaa;font-size:15pt}.sp-calculation>span{flex:1}.sp-calculation i{display:inline-block;min-width:18mm;border-bottom:.25mm solid #555;font-style:normal}
.sp-stories{flex:1;display:flex;flex-direction:column;gap:5mm;min-height:0}.sp-story{flex:1;display:flex;flex-direction:column;min-height:0}.sp-story p{margin:0;font-size:13pt;line-height:2.1;white-space:pre-wrap}.sp-work{flex:1;min-height:20mm}.sp-story-answer{display:flex;gap:3mm;align-items:end;padding-bottom:2mm}.sp-story-answer i{flex:1;border-bottom:.25mm solid #555;min-height:7mm;font-style:normal}.sp-solution{white-space:pre-wrap;font-size:12pt}
.sp-landscape{page:sp-landscape;width:297mm;height:209mm;padding:10mm 12mm;display:flex;flex-direction:row-reverse;gap:5mm}
.sp-landscape header{writing-mode:vertical-rl;text-orientation:upright;flex:0 0 47mm;height:179mm;border-left:.25mm solid #777;padding-left:3mm}.sp-landscape h1{font-size:15pt;margin:0 0 0 3mm}.sp-landscape header p{margin:0 0 0 2mm;font-size:9pt;white-space:nowrap}.sp-name-line{display:inline-block;width:4mm;height:65mm;border-left:.25mm solid #555;vertical-align:middle;margin-top:3mm}.sp-date-line{height:40mm}
.sp-landscape .sp-rewards{border:0;padding:0;margin:0;font-size:7pt}.sp-landscape .sp-reward-caption{display:block;margin-left:2mm}.sp-landscape .print-reward-icons{display:flex!important;flex-direction:row;flex-wrap:wrap!important;gap:2mm!important;height:172mm;align-content:flex-start}.sp-landscape .print-reward-icon-entry{flex-direction:row;white-space:nowrap}.sp-reward-summary-group{display:block;margin:0 0 2mm}.sp-reward-summary-title{display:block;font:bold 7pt/1.3 sans-serif;margin:0 0 1mm}.sp-landscape .sp-reward-summary .print-reward-icons{height:auto!important;gap:1mm 2mm!important}
.sp-kanji-grid{flex:1;min-width:0;padding-bottom:4mm;display:grid;grid-template-rows:repeat(2,max-content);align-content:space-between;gap:0}.sp-kanji-band{display:grid;grid-template-columns:repeat(var(--columns),minmax(0,1fr));direction:rtl;min-height:min-content;gap:.5mm}.sp-kanji-band+.sp-kanji-band{border-top:.25mm solid #888;padding-top:.5mm}.sp-kanji-question{direction:ltr;display:flex;flex-direction:row-reverse;gap:1mm;min-width:0;min-height:min-content;padding:0 .5mm;border:0}
.sp-kanji-prompt{writing-mode:vertical-rl;text-orientation:upright;font-size:11pt;line-height:1.5;white-space:nowrap;margin:0}.sp-kanji-prompt>b{display:inline-block;writing-mode:horizontal-tb;white-space:nowrap;font-size:11pt;line-height:1}.sp-kanji-prompt u{text-underline-offset:1mm;font-weight:bold}.sp-kanji-answer{writing-mode:vertical-rl;text-orientation:upright;min-width:var(--reading-width,8mm);font-size:11pt;display:flex;flex-direction:row;align-items:center;gap:0}.sp-reading-target{position:relative;display:inline-flex;min-height:calc(var(--reading-space,24mm) + 11mm);align-items:center;justify-content:center;vertical-align:baseline;margin:0}.sp-reading-target>u{white-space:nowrap}.sp-reading-target>.sp-kanji-answer{position:absolute;top:50%;transform:translateY(-50%);right:calc(-2mm - var(--reading-width,7mm));padding:0;min-width:var(--reading-width,7mm);width:var(--reading-width,7mm)}
.sp-reading-parentheses{display:flex;flex-direction:row;align-items:center;writing-mode:vertical-rl;text-orientation:upright;font-size:18pt;line-height:1}.sp-reading-space{display:block;width:var(--reading-width,7mm);height:var(--reading-space,32mm)}.sp-kanji-cell{display:block;width:var(--cell,7mm);height:var(--cell,7mm);border:.25mm solid #555;flex:none}.sp-kanji-cell+.sp-kanji-cell{border-top:0}.sp-landscape footer{left:12mm}
.sp-writing-target{display:inline-block;position:relative;vertical-align:middle;width:var(--writing-field-width,12mm);margin:1mm 2mm 1mm 0;line-height:1;break-inside:avoid}
.sp-writing-hint{display:inline-grid;place-items:center;height:var(--cell,7mm);max-height:var(--cell,7mm);font:8pt/1 'Yu Mincho','Hiragino Mincho ProN',serif;writing-mode:vertical-rl;text-orientation:upright;white-space:nowrap}
.sp-writing-okurigana{position:relative;left:-0.09mm;display:block;grid-column:1;grid-row:2;justify-self:center;align-self:start;white-space:nowrap;writing-mode:vertical-rl;text-orientation:upright}
.sp-writing-inline,.sp-writing-cells,.sp-writing-parentheses{display:inline-flex;flex-direction:row;align-items:center;vertical-align:middle}.sp-writing-unit{display:inline-grid;grid-template-columns:var(--cell,7mm) max-content;grid-template-rows:var(--cell,7mm) max-content;align-items:center;column-gap:1mm;white-space:nowrap;writing-mode:horizontal-tb}.sp-writing-unit>.sp-kanji-cell{grid-column:1;grid-row:1}.sp-writing-unit>.sp-writing-hint{grid-column:2;grid-row:1}.sp-writing-inline{margin:0}.sp-writing-parentheses{font-size:18pt;line-height:1}.sp-writing-parentheses i{display:inline-block;width:var(--writing-cell-width,7mm)}.sp-kanji-question[data-kind=kaki] .sp-kanji-prompt{line-height:1.8}.sp-kanji-question[data-kind=kaki] .sp-kanji-context{position:relative;left:-1.78mm}.sp-kanji-question[data-kind=kaki] .sp-kanji-prompt>b{position:relative;left:-1.775mm}.sp-kanji-question[data-kind=yomi] .sp-kanji-prompt{padding-right:calc(3mm + var(--reading-width,7mm))}
@media print{html,body{margin:0!important;padding:0!important;background:white!important;height:auto!important;min-height:0!important}.sp-page{margin:0;box-shadow:none}.sp-portrait{width:194mm;height:280mm;padding:4mm 7mm}.sp-landscape{width:281mm;height:193mm;padding:2mm 4mm}.sp-page footer{left:7mm;bottom:1mm}}
`;
function header({title,name='',printId='',grade,mode,rewardsHtml,landscape=false,caption='',adventureStage=false}){
 const date=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',year:'numeric',month:'long',day:'numeric'}).format(new Date());
 const defaultCaption=adventureStage?'冒険ステージ報酬':'1問正解につきメダル1枚';
 const meta=landscape?japanesePrintMetadata({grade,name}):`<p>${grade}年 算数　なまえ：${esc(name)}＿＿＿＿＿＿　日付：${esc(date)}</p>`;
 const reward=rewardsHtml?`<div class="sp-rewards"><span class="sp-reward-caption">${esc(caption||defaultCaption)}</span>${rewardsHtml}</div>`:'';
 if(landscape)return japanesePrintHeader(esc(title)+(mode==='teacher'?'【解答】':''),meta,reward);
 return `<header><h1>${esc(title)}${mode==='teacher'?'【解答】':''}</h1>${meta}${rewardsHtml?`<div class="sp-rewards"><span class="sp-reward-caption">${esc(caption||defaultCaption)}</span>${rewardsHtml}</div>`:''}</header>`;
}
function renderKanjiRewardSummary(entries,adventureStage=false){
 const perQuestion=entries.slice(0,3).filter(entry=>!(adventureStage&&String(entry.label||'').includes('メダル')));
 const bonuses=entries.slice(3).map(entry=>{
  const match=String(entry.label||'').match(/^(.+?)（(.+?)）$/);
  return match?{...entry,label:`${match[2]}：${match[1]}`}:{...entry};
 });
 const group=(title,items)=>items.length?`<section class="sp-reward-summary-group"><b class="sp-reward-summary-title">${title}</b>${renderPrintRewardIcons(items)}</section>`:'';
 return `<div class="sp-reward-summary">${group('正解ごと',perQuestion)}${group('正解数ボーナス',bonuses)}</div>`;
}
export function renderKanjiStagePrint(problems,variant,title,name,printId,options={}){
 options={...options,adventureStage:options.adventureStage??(!options.challengePrint&&!options.blueprint&&!options.rewardsHtml)};
 const mode=options.mode??'student',offset=options.numberOffset??0,grade=options.grade??3;
 const entries=standardPrintRewards({count:problems.length,ancientReward:!!options.blueprint});
 if(options.challengePrint){for(const [i,label] of [[1,'1問60EXP'],[2,'1問30G'],[3,`傷薬×3（${Math.ceil(problems.length*.5)}問以上）`],[4,`秘薬×9 または エーテル×3（${Math.ceil(problems.length*.8)}問以上）`],[5,'たね×3（全問正解）'],[6,'1500G（全問正解）']])entries[i].label=label;entries.push({icon:EQUIPMENT_TEN_PULL_TICKET_ICON,label:`装備10連券×1（${Math.ceil(problems.length*.8)}問以上）`});}
 const rewardsHtml=options.rewardsHtml??renderKanjiRewardSummary(entries,!!options.adventureStage);
 const pages=[];
 for(let start=0;start<problems.length;start+=16){
  const list=problems.slice(start,start+16),columns=Math.ceil(list.length/2),rows=[list.slice(0,columns),list.slice(columns)];
  const question=(p,i)=>{
   const type=variant==='mix'?(start+i<problems.length/2?'yomi':'kaki'):variant,c=kanjiPrintContext(p),number=start+i+1+offset;
   const wordChars=[...p.text],isKanjiChar=char=>/[\p{Script=Han}々]/u.test(char),kanjiCount=wordChars.filter(isKanjiChar).length,lastKanjiIndex=wordChars.reduce((last,char,index)=>isKanjiChar(char)?index:last,-1);
   let suffixEnd=lastKanjiIndex+1;while(suffixEnd<wordChars.length&&/[ぁ-ゖァ-ヺー]/u.test(wordChars[suffixEnd]))suffixEnd++;
   const okurigana=/[\p{Script=Han}々][ぁ-ゖァ-ヺー]/u.test(p.text);
   const roomy=list.length<=16,writingCellMm=Math.min(16,(roomy?24:24)/Math.max(1,kanjiCount));
   const writingSpanMm=wordChars.reduce((sum,char)=>sum+(isKanjiChar(char)?writingCellMm:4.5),0);
   const readingSpaceMm=roomy?Math.max(18,Math.min(24,[...p.answer].length*4.5)):Math.max(18,Math.min(28,[...p.answer].length*4.5));
   const solution=text=>`<span class="sp-source-answer wpp2-source-answer">${esc(text)}</span>`;
   let target,answer='';
   if(type==='kaki'){
    const hintQueue=kanjiReadingSegments(p.text,p.answer);
    const suffix=wordChars.slice(lastKanjiIndex+1,suffixEnd).join('');
    const field=mode==='teacher'?solution(p.text):`<span class="sp-writing-cells">${wordChars.map((char,index)=>isKanjiChar(char)?`<span class="sp-writing-unit"><i class="sp-kanji-cell"></i><span class="sp-writing-hint" aria-label="${esc(char)}の読み">${esc(hintQueue.shift()||'')}</span>${index===lastKanjiIndex&&suffix?`<span class="sp-writing-okurigana">${esc(suffix)}</span>`:''}</span>`:index>lastKanjiIndex&&index<suffixEnd?'':esc(char)).join('')}</span>`;
    const targetMm=mode==='teacher'?Math.max([...p.text].length,[...p.answer].length)*4.2+3:Math.max(writingSpanMm,[...p.answer].length*3.5);
    target=`<span class="sp-writing-target" style="height:${targetMm}mm"><span class="sp-writing-inline" aria-label="書き取りの解答欄">${field}</span></span>`;
   }else{
    target=`<span class="sp-reading-target"><u>${esc(p.text)}</u><span class="sp-kanji-answer" style="height:${mode==='teacher'?[...p.answer].length*4.5+2:readingSpaceMm+11}mm" aria-label="読みの解答欄">${mode==='teacher'?solution(p.answer):'<span class="sp-reading-parentheses">（<i class="sp-reading-space"></i>）</span>'}</span></span>`;

   }
   const context=value=>String(value??'').replace(/\s+/g,'');
   return `<section class="sp-kanji-question" data-number="${number}" data-kind="${type}" data-okurigana="${okurigana}" style="--cell:${writingCellMm}mm;--reading-space:${readingSpaceMm}mm;--reading-width:16mm;--writing-field-width:20mm;--writing-cell-width:16mm"><p class="sp-kanji-prompt"><b>（<span class="jp-print-number">${number}</span>）</b> <span class="sp-source-question wpp2-source-question"><span class="sp-kanji-context">${esc(context(c.before))}</span>${target}<span class="sp-kanji-context">${esc(context(c.after))}</span></span></p>${answer}</section>`;
  };
  pages.push(`<article class="sp-page sp-landscape" data-mode="${mode}">${header({title,grade,name,printId,mode,rewardsHtml,landscape:true,caption:options.rewardCaption,adventureStage:options.adventureStage})}<main class="sp-kanji-grid">${rows.map((row,band)=>`<div class="sp-kanji-band" style="--columns:${columns}">${row.map((p,i)=>question(p,band*columns+i)).join('')}</div>`).join('')}</main><footer>プリント番号：${esc(printId)} ／ ${offset+start+1}〜${offset+start+list.length}問</footer></article>`);
 }
 return `<style>${css}</style>${pages.join('')}`;
}
export function renderAncientStyledPrint(input,mode='student'){
 const {calculations,stories,readings,writings}=input,count=input.questionCount??33,rewardsHtml=renderPrintRewardIcons(standardPrintRewards({count,ancientReward:true})),common={title:'古代からの挑戦状',grade:input.grade??2,name:input.name??'',printId:input.printId??'',mode,rewardsHtml,caption:`全${count}問・${Math.ceil(count*.8)}問以上正解で古代装備`};
 const calc=`<article class="sp-page sp-portrait" data-mode="${mode}">${header({...common,title:common.title+'・計算'})}<main class="sp-calculations" style="--rows:5">${calculations.map((p,i)=>`<section class="sp-calculation" data-number="${i+1}"><b>${i+1}.</b><span class="sp-source-question wpp2-source-question">${esc(p.text)} ＝ <i>${mode==='teacher'?`<span class="sp-source-answer wpp2-source-answer">${esc(p.answer)}</span>`:''}</i></span></section>`).join('')}</main><footer>番号：${esc(input.printId)} ／ 算数1〜10問</footer></article>`;
 const story=`<article class="sp-page sp-portrait" data-mode="${mode}">${header({...common,title:common.title+'・文章問題'})}<main class="sp-stories">${stories.map((p,i)=>`<section class="sp-story" data-number="${i+11}"><p><b>${i+11}.</b> <span class="sp-source-question wpp2-source-question">${esc(p.text)}</span></p><div class="sp-work"></div><div class="sp-story-answer">答え：<i>${mode==='teacher'?`<span class="sp-source-answer wpp2-source-answer">${esc(p.answer)}</span>`:''}</i></div></section>`).join('')}</main><footer>番号：${esc(input.printId)} ／ 算数11〜13問</footer></article>`;
 if(input.mathOnly)return `<style>${css}</style>${calc}${story}`;
 const kanji=renderKanjiStagePrint([...readings,...writings],'mix',common.title+'・国語',common.name,common.printId,{grade:common.grade,mode,numberOffset:13,rewardsHtml:rewardsHtml,rewardCaption:common.caption});
 return `<style>${css}</style>${calc}${story}${kanji}`;
}
