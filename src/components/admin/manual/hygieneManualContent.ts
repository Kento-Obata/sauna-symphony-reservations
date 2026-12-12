/**
 * 入浴施設自主管理手引書（福岡県公衆浴場法施行条例 第4条第2項第22号）
 *
 * 粕屋保健福祉事務所の指導（7粕保福第2729号-2）を受けて作成した、U の衛生管理の手順書。
 * 中身を変えるときはこのファイルだけを直す。改訂したら meta.revisions に1行足す。
 *
 * 文中の【要確認…】【要記入…】は、施設の実際に合わせて埋める箇所。画面では黄色く表示され、
 * 冒頭の「未確定の項目」に自動で一覧される。
 */

export type ManualRow = {
  item: string;
  frequency: string;
  record?: string;
  refs?: string;
};

export type ManualBlock =
  | { kind: "p"; text: string }
  | { kind: "list"; items: string[] }
  | { kind: "table"; rows: ManualRow[] }
  | { kind: "kv"; rows: { label: string; value: string }[] };

export type ManualSection = {
  id: string;
  title: string;
  refs?: string;
  blocks: ManualBlock[];
};

export const manualMeta = {
  title: "入浴施設自主管理手引書",
  facility: "Sauna U（体験型サウナ U）",
  address: "福岡県糟屋郡宇美町障子岳6-8-4",
  operator: "株式会社sync　代表取締役　小畑堅人",
  hygieneManager: "【要記入：衛生管理責任者の氏名】",
  basis:
    "福岡県公衆浴場法施行条例 第4条第2項第1号〜第21号（同第22号に基づく手引書）／粕屋保健福祉事務所 7粕保福第2729号-2（令和8年1月28日）",
  revisions: [{ date: "2026-12-08", note: "初版（案）作成" }],
};

export const manualSections: ManualSection[] = [
  {
    id: "purpose",
    title: "1. 目的",
    blocks: [
      {
        kind: "p",
        text: "この手引書は、福岡県公衆浴場法施行条例 第4条第2項第1号〜第21号に定める措置を適正に行い、入浴者の衛生（レジオネラ症などの感染防止）を守るため、U の清掃・換水・消毒・点検の手順と頻度、記録の方法を定めるものです。",
      },
      {
        kind: "p",
        text: "従業員は勤務に入る前にこの手引書を読み、手順どおりに作業して記録を残します。",
      },
    ],
  },
  {
    id: "organization",
    title: "2. 衛生管理の体制",
    blocks: [
      {
        kind: "kv",
        rows: [
          {
            label: "営業者",
            value: "株式会社sync 代表取締役 小畑堅人 — 手引書の作成・見直し、従業員への周知",
          },
          {
            label: "衛生管理責任者",
            value: "【要記入：氏名】 — 日々の衛生管理の確認、記録の確認、不具合時の対応の指示",
          },
          {
            label: "従業員",
            value: "手引書の手順で作業し、管理画面「作業管理」の作業ログに記録する",
          },
          {
            label: "見直し",
            value: "年1回。設備を変えたとき、水質検査で基準を超えたときはその都度",
          },
        ],
      },
    ],
  },
  {
    id: "facility",
    title: "3. 施設・設備の概要",
    blocks: [
      {
        kind: "kv",
        rows: [
          { label: "営業形態", value: "完全予約制の貸切（1日3組まで）" },
          { label: "原水", value: "地下深層水（敷地内の井戸・深さ約100m）" },
          {
            label: "水風呂",
            value: "自家製の角型浴槽（内寸 約1,400×1,600mm）。井戸水を注水し、チラーで冷却しながら循環",
          },
          {
            label: "ホットタブ",
            value: "HARVIA製（内径 約1,600mm）。加温方式・循環配管【要確認：薪ヒーター／循環ポンプの有無】",
          },
          { label: "クナイプシャワー", value: "井戸水を直接供給（循環なし）" },
          { label: "サウナ室", value: "テントサウナ（Sotoburo DOME12）・薪ストーブ。室内に温度計を設置" },
          { label: "脱衣棟", value: "脱衣室・シャワーブース2・洗面台2・便所" },
          { label: "シャワーの給湯", value: "【要確認：貯湯式（タンクあり）／瞬間式（タンクなし）】" },
          { label: "気泡発生装置・ジェット・打たせ湯", value: "なし" },
          { label: "配管図", value: "給排水の図面（2024-09-08 作成）を受付に保管" },
        ],
      },
    ],
  },
  {
    id: "cleaning",
    title: "4. 日々の清掃・消毒",
    refs: "第1号〜第3号",
    blocks: [
      {
        kind: "table",
        rows: [
          {
            item: "脱衣室・浴室（シャワー室・デッキ）の照明を点検し、床面で150ルクス以上を保つ",
            frequency: "毎営業日の開始前",
            refs: "1号",
          },
          {
            item: "脱衣室・シャワー室・洗面台・便所・デッキ・サウナ室の清掃",
            frequency: "毎営業日（各組の入れ替え時と営業終了後）",
            record: "作業ログ",
            refs: "2号",
          },
          {
            item: "脱衣室・浴室・便所・排水設備（U字側溝を含む）の消毒",
            frequency: "月1回以上",
            record: "作業ログ",
            refs: "3号",
          },
          {
            item: "害虫・ねずみの点検と駆除",
            frequency: "月1回以上（見つけたらその都度）",
            record: "作業ログ",
            refs: "3号",
          },
        ],
      },
    ],
  },
  {
    id: "bathwater",
    title: "5. 浴槽水の管理（水風呂・ホットタブ）",
    refs: "第8号〜第12号",
    blocks: [
      {
        kind: "table",
        rows: [
          {
            item: "換水：全量を排水し、浴槽の内面をブラシで清掃してから新しい井戸水を張る",
            frequency: "毎営業日の営業終了後（1日1回以上）【要確認：現在の換水頻度】",
            record: "作業ログ（水風呂清掃・風呂清掃）",
            refs: "9号",
          },
          {
            item: "営業中は常に満水にし、井戸水を足して溢れさせ、浮いたごみを取り除く",
            frequency: "営業中は常時・各組の入れ替え時に確認",
            refs: "10号",
          },
          {
            item: "浴槽水・原水（井戸水）・シャワーの湯水を、県の水質基準に適合させる",
            frequency: "常時",
            refs: "8号",
          },
          {
            item: "浴槽水の水質検査（登録検査機関に依頼）",
            frequency: "年1回以上（24時間以上換水しない場合は年2回以上）",
            record: "成績書を3年間保存",
            refs: "11号",
          },
          {
            item: "原水（井戸水）の水質検査",
            frequency: "年1回以上",
            record: "成績書を3年間保存",
            refs: "8号",
          },
        ],
      },
      {
        kind: "p",
        text: "24時間以上換水せずに循環させる運用に変える場合は、塩素系薬剤で遊離残留塩素濃度を0.4mg/L以上（モノクロラミンの場合は3mg/L以上）に保ち、1日2回以上測定して3年間記録する（第12号・第23号）。その場合はこの手引書を改訂する。",
      },
    ],
  },
  {
    id: "circulation",
    title: "6. 循環設備・配管の管理",
    refs: "第13号（指導事項(2)）",
    blocks: [
      {
        kind: "p",
        text: "対象：水風呂のチラー循環系統（ポンプ・フィルター・チラー・配管）、ホットタブの加温・循環配管【要確認：ホットタブに循環配管があるか】",
      },
      {
        kind: "table",
        rows: [
          {
            item: "チラー・ポンプのストレーナー（吸い込み口）のごみを取る",
            frequency: "換水のたび（毎営業日）",
            refs: "13号",
          },
          {
            item: "チラーのフィルターを洗浄し、汚れがひどければ交換",
            frequency: "週1回以上",
            record: "作業ログ（チラーフィルター交換）",
            refs: "13号",
          },
          {
            item: "配管の消毒：浴槽を満水にして次亜塩素酸ナトリウムを入れ、遊離残留塩素5〜10mg/Lで循環ポンプ・チラーを数時間運転 → 排水 → 井戸水で循環させてすすぐ",
            frequency: "月1回以上（ぬめり・臭い・濁りがあれば頻度を上げる）",
            record: "作業ログ（チラー清掃）に濃度と時間を記入",
            refs: "13号",
          },
          {
            item: "チラー・ポンプの異音、水温、漏れの点検",
            frequency: "毎営業日",
            refs: "13号",
          },
        ],
      },
      {
        kind: "p",
        text: "使う薬剤と濃度は、チラーの取扱説明書で熱交換器に使えるものかを確かめてから決める。",
      },
    ],
  },
  {
    id: "storage-tank",
    title: "7. 貯湯槽（シャワーの給湯タンク）",
    refs: "第14号・第15号",
    blocks: [
      {
        kind: "list",
        items: [
          "貯湯式の場合：タンク内の湯温を60℃以上に保ち、1日2回以上測って記録し3年間保存する。年1回以上、タンク内の汚れ（生物膜）を点検し、必要なら清掃・消毒する。",
          "瞬間式（タンクなし）の場合：該当しない。",
          "【要確認：U の給湯器がどちらか】",
        ],
      },
    ],
  },
  {
    id: "not-applicable",
    title: "8. U にない設備（該当なし）",
    refs: "第16号〜第21号",
    blocks: [
      {
        kind: "list",
        items: [
          "溢れた湯水・回収槽の湯水の再利用：しない（溢水はそのまま排水）— 16号",
          "気泡発生装置・ジェット噴射装置：なし — 17号〜19号",
          "打たせ湯：なし — 20号",
          "水位計の配管：なし — 21号",
          "これらを設置する場合は、使い始める前にこの手引書を改訂する。",
        ],
      },
    ],
  },
  {
    id: "guests",
    title: "9. 入浴者への対応",
    refs: "第4号〜第6号",
    blocks: [
      {
        kind: "list",
        items: [
          "混浴：営業許可の条件（条例第7条の特例の有無）に従う【要確認：許可時の条件】— 4号",
          "タオル・ポンチョ等の貸与品は、1回使うごとに洗濯したものを貸す。かみそりは貸さない — 5号",
          "入浴者が守る事項（別紙「掲示文」）を、脱衣室の見やすい場所に掲示する — 6号（指導事項(1)）",
          "サウナ室には温度計を置き、入浴者が温度を確認できるようにする",
        ],
      },
    ],
  },
  {
    id: "staff-health",
    title: "10. 従業員の健康管理",
    refs: "第7号",
    blocks: [
      {
        kind: "p",
        text: "下痢・嘔吐・発熱・手指の化膿など、感染性の病気にかかっている、またはその疑いがある従業員は業務に就かない。シフトの前に衛生管理責任者へ伝え、責任者が代わりを手配する。",
      },
    ],
  },
  {
    id: "records",
    title: "11. 記録と保存",
    blocks: [
      {
        kind: "list",
        items: [
          "清掃・消毒・換水・配管の消毒：管理画面「作業管理 › 作業ログ」に写真付きで記録する。月ごとに印刷し、3年間保存する。",
          "水質検査の成績書、湯温・残留塩素の測定記録（該当する場合）：3年間保存する。",
          "保健所や入浴者から求められたときは、すぐに見せられるよう受付にまとめておく。",
        ],
      },
    ],
  },
];

/** 条例第4条第2項の各号と、この手引書の対応箇所 */
export const ordinanceMap: { no: number; summary: string; where: string }[] = [
  { no: 1, summary: "脱衣室・浴室の照度（床面150ルクス以上）", where: "4" },
  { no: 2, summary: "入浴者が使う設備を1日1回以上清掃", where: "4" },
  { no: 3, summary: "月1回以上の消毒、害虫・ねずみの防除", where: "4" },
  { no: 4, summary: "7歳以上の男女の混浴禁止", where: "9" },
  { no: 5, summary: "くし・タオル・かみそり等の貸与の制限", where: "9" },
  { no: 6, summary: "入浴者の遵守事項等の掲示", where: "9・掲示文" },
  { no: 7, summary: "感染性疾患の従業員の就業制限", where: "10" },
  { no: 8, summary: "湯水の水質基準", where: "5" },
  { no: 9, summary: "浴槽水の換水（1日1回以上）", where: "5" },
  { no: 10, summary: "満水・溢水による浴槽水の清浄保持", where: "5" },
  { no: 11, summary: "浴槽水の水質検査と成績書の3年保存", where: "5" },
  { no: 12, summary: "24時間以上循環させる場合の塩素濃度", where: "5" },
  { no: 13, summary: "循環設備の清掃・消毒・維持管理", where: "6" },
  { no: 14, summary: "貯湯槽内の生物膜の把握と除去", where: "7" },
  { no: 15, summary: "貯湯槽の湯温60℃以上", where: "7" },
  { no: 16, summary: "溢水・回収槽の湯水を浴用に使わない", where: "8（該当なし）" },
  { no: 17, summary: "気泡発生装置等に循環浴槽水を使わない", where: "8（該当なし）" },
  { no: 18, summary: "気泡発生装置等の生物膜対策", where: "8（該当なし）" },
  { no: 19, summary: "気泡発生装置等の空気取入口の管理", where: "8（該当なし）" },
  { no: 20, summary: "打たせ湯に循環浴槽水を使わない", where: "8（該当なし）" },
  { no: 21, summary: "水位計配管の生物膜除去", where: "8（該当なし）" },
];

/** 指導事項(1)の掲示文。脱衣室に貼る */
export const postingNotice = {
  title: "ご入浴の皆さまへ",
  rules: [
    "浴槽の中でタオル等を使ったり、そのほか著しく不潔な行為をしないでください。",
    "浴室で洗濯をしないでください。",
    "使ったかみそりを脱衣室や浴室に放置しないでください。",
    "そのほか、公衆衛生に害を及ぼすおそれのある行為をしないでください。",
  ],
  illnessLead: "次の病気・状態の方の入浴は危険です。ご入浴をお控えください。",
  illnesses: [
    "病気の活動期（特に熱のあるとき）",
    "重い心臓病・肺の病気、重い高血圧症",
    "脳卒中・心筋梗塞の発症後間もない方",
    "むくみのある重い腎臓病",
    "進行した悪性腫瘍、重い貧血など体が著しく弱っているとき",
    "活動性の結核、そのほか人にうつる病気",
    "消化管の出血、目に見える出血があるとき",
    "飲酒後",
  ],
  medicatedBath: "当施設では、温泉の成分や医薬品等を使った薬湯は使用していません。",
  footer: "Sauna U　株式会社sync",
};

const PENDING_PATTERN = /【(要確認|要記入)[^】]*】/g;

/** 手引書の中の【要確認】【要記入】を順に集める（重複は除く） */
export const collectPendingItems = (): string[] => {
  const texts: string[] = [manualMeta.hygieneManager];
  for (const section of manualSections) {
    for (const block of section.blocks) {
      if (block.kind === "p") texts.push(block.text);
      if (block.kind === "list") texts.push(...block.items);
      if (block.kind === "table") block.rows.forEach((r) => texts.push(r.item, r.frequency, r.record ?? ""));
      if (block.kind === "kv") block.rows.forEach((r) => texts.push(r.value));
    }
  }
  const found = texts.flatMap((t) => t.match(PENDING_PATTERN) ?? []);
  return Array.from(new Set(found));
};

export const pendingPattern = PENDING_PATTERN;
