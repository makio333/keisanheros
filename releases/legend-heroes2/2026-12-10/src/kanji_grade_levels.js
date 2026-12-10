const KANJI_BY_FIRST_LEARNED_GRADE = [
  '',
  '一二三四五六七八九十百千大小上下目耳口手足力人名女男子王先生立休山川田天気空雨日月火水木金土石花学校文字本音見出入正早中町村車左右円貝玉犬糸森青夕赤草竹虫白年林',
  '今才午前後時週春夏秋冬朝昼夜曜毎半分明晴雪雲星光元古新長直通来番顔首毛心体兄弟姉妹父母親友自何家教室戸門台店広場会社東京里野原園谷岩高海池地風米麦肉牛魚鳥馬弓刀船線丸角羽黄色黒西南北方遠近内外走歩引科書歌絵画回楽活間記帰強形計言国語工作公交考行合細算止市矢汽思紙寺弱少食図数声切組多太知茶点電当答頭同道読売買聞万鳴用理話',
  '悪安暗医者委員意育病院飲運泳駅央横屋根温化荷世界開階寒感漢館岸起期客研究急級宮球去橋業曲局銀区苦具君係軽血決所県庫湖向幸港号祭皿仕事死使始指歯詩次持式実写主守取酒受州拾終習集住重宿題暑助昭和消商章勝乗植申身神真深進整昔全相送想息速族他打対待代第問炭短談着注柱丁帳調追定庭笛鉄転都度投豆島湯登等動童農波配倍箱畑発表反坂板皮悲美鼻筆氷秒品負部服福物平返勉放味命面役薬由油有遊予羊洋葉陽様落流旅両緑礼列練路',
  '愛案以衣位囲胃印英栄塩億加果貨課芽改機械害街各覚潟完成官管関観願岐阜希望季節紀旗器飛議求泣救給挙漁共協鏡競極熊訓軍隊郡群径景芸欠結建健康験固功好香候佐賀差菜最埼材崎昨札刷察参産散残氏司試児治滋辞鹿失借種周祝順初松笑唱焼照城沖縄臣信井省清静席積折説浅戦選然争倉巣束側続卒孫帯達単置仲兆低底的典伝徒努灯働特徳栃奈良梨熱念敗梅博阪飯必票標不夫付府富士副兵別辺変便包法牧末満未民無約勇要養浴利陸料量輪類令冷例連老労録茨媛岡',
  '圧移因永営衛易益液演応往復桜恩許可仮価河過快解格確額刊幹慣眼基寄規則技義逆久旧居境均禁句経潔件券保険検査限現減故個護効厚耕航鉱構興講告混再災妻採際在財罪殺雑酸素賛歴史支志枝師資飼示似識質舎謝授修述術準備序招承証条賞状常情織職制性政勢精製税責績接設絶祖総造銅像増測属率損退貸態団断築貯張停提程適敵統導独任燃能破犯判版比肥非費評貧布婦武複仏粉編弁墓報豊防貿暴脈務夢迷綿輸余預容略留領象銭型',
  '異遺域宇宙映延沿我灰拡革閣割株干巻看簡危机揮貴疑吸供胸郷勤筋系敬警劇激穴絹権憲源厳己呼誤皇后孝紅降鋼刻穀骨困砂座済裁策冊蚕至私姿視詞誌磁射捨尺若樹収宗就衆従縦縮熟純処署諸除将傷障蒸針仁垂推寸盛聖誠舌宣専泉洗染善奏窓創装層操蔵臓腸存尊宅担探誕段暖値忠著庁頂潮賃痛展討論党糖届難乳認納脳派拝背肺俳班晩否批秘密俵腹奮並陛閉片補暮宝訪亡忘棒枚幕盟模訳郵優幼欲翌乱卵覧裏律臨朗',
];

const firstLearnedGrade = new Map();
for (let grade = 1; grade < KANJI_BY_FIRST_LEARNED_GRADE.length; grade++) {
  for (const character of KANJI_BY_FIRST_LEARNED_GRADE[grade]) {
    if (!firstLearnedGrade.has(character)) firstLearnedGrade.set(character, grade);
  }
}

const HAN = /[\p{Script=Han}々]/u;

export function hasKanjiAboveGrade(text, grade) {
  const currentGrade = Math.max(0, Number(grade) || 0);
  return [...String(text ?? '')].some(character =>
    HAN.test(character) && (firstLearnedGrade.get(character) ?? Infinity) > currentGrade
  );
}

export function retainReadingsForUnlearnedKanji(readings, grade) {
  return (readings ?? []).filter(reading => hasKanjiAboveGrade(reading.base, grade));
}
