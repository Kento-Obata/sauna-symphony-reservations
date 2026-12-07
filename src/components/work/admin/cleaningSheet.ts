/** 印刷用の清掃記録表（月ごと・日付×項目に担当者名）を組み立てる。画面や DB に依らない純粋な計算だけを置く */

export interface SheetLog {
  /** 作業日（JST の yyyy-MM-dd） */
  work_date: string;
  worked_at: string;
  item_id: string | null;
  title: string;
  staff_name: string | null;
}

/** 作業マスタの項目。渡した順（作業場 → 項目の並び順）が列の順になる */
export interface SheetItem {
  id: string;
  name: string;
  area_name: string;
}

export interface SheetColumn {
  /** 項目に結び付かない記録（自由記録・タスク完了・消された項目）をまとめる列は null */
  item_id: string | null;
  name: string;
  area_name: string;
}

export interface SheetRow {
  date: string;
  /** 列と同じ並び。担当者名（その日に最初に記録した人から順・重複なし）。その他の列は「作業名（担当者名）」 */
  cells: string[][];
}

export interface MonthSheet {
  /** yyyy-MM */
  month: string;
  rows: SheetRow[];
}

export interface CleaningSheets {
  columns: SheetColumn[];
  months: MonthSheet[];
}

const OTHER_COLUMN: SheetColumn = { item_id: null, name: "その他", area_name: "" };
const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];
const DAY_MS = 24 * 60 * 60 * 1000;

const toUtc = (date: string) => {
  const [year, month, day] = date.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
};

/** from 〜 to（両端を含む）の日付を yyyy-MM-dd で並べる。from が to より後なら空 */
export const datesBetween = (from: string, to: string): string[] => {
  const dates: string[] = [];
  for (let time = toUtc(from); time <= toUtc(to); time += DAY_MS) {
    dates.push(new Date(time).toISOString().slice(0, 10));
  }
  return dates;
};

/** "2026-12-03" → "12/3(木)" */
export const formatSheetDate = (date: string) => {
  const [, month, day] = date.split("-").map(Number);
  return `${month}/${day}(${WEEKDAYS[new Date(toUtc(date)).getUTCDay()]})`;
};

/** "2026-12-03" → "2026/12/03(木)" */
export const formatFullSheetDate = (date: string) =>
  `${date.split("-").join("/")}(${WEEKDAYS[new Date(toUtc(date)).getUTCDay()]})`;

/** "2026-12" → "2026年12月" */
export const formatSheetMonth = (month: string) => {
  const [year, monthNumber] = month.split("-").map(Number);
  return `${year}年${monthNumber}月`;
};

/** "2026-12-03" → "2026/12/03" */
export const formatSlashDate = (date: string) => date.split("-").join("/");

/**
 * 期間内の記録を、月ごとの表にする。
 * 列は、期間内に1件でも記録がある項目だけ（マスタの並び順）。全部の月で同じ列にそろえる。
 * 行は、期間内のすべての日。記録のない日も空の行として残す
 */
export const buildCleaningSheets = (logs: SheetLog[], items: SheetItem[], from: string, to: string): CleaningSheets => {
  const knownItemIds = new Set(items.map((item) => item.id));
  const columnOf = (log: SheetLog) => (log.item_id && knownItemIds.has(log.item_id) ? log.item_id : null);

  const usedItemIds = new Set(logs.map(columnOf));
  const columns: SheetColumn[] = items
    .filter((item) => usedItemIds.has(item.id))
    .map((item) => ({ item_id: item.id, name: item.name, area_name: item.area_name }));
  if (usedItemIds.has(null)) columns.push(OTHER_COLUMN);
  const columnIndex = new Map(columns.map((column, index) => [column.item_id, index]));

  const rowByDate = new Map<string, SheetRow>();
  const months: MonthSheet[] = [];
  for (const date of datesBetween(from, to)) {
    const row: SheetRow = { date, cells: columns.map(() => []) };
    rowByDate.set(date, row);
    const month = date.slice(0, 7);
    if (months[months.length - 1]?.month !== month) months.push({ month, rows: [] });
    months[months.length - 1].rows.push(row);
  }

  // 1日の中では、その日に最初に記録した人から順に並べる（どの列でも同じ順にそろえる）
  const staffOf = (log: SheetLog) => log.staff_name ?? "不明";
  const firstAt = new Map<string, string>();
  for (const log of logs) {
    const key = `${log.work_date}|${staffOf(log)}`;
    const current = firstAt.get(key);
    if (current === undefined || log.worked_at < current) firstAt.set(key, log.worked_at);
  }
  const firstOf = (log: SheetLog) => firstAt.get(`${log.work_date}|${staffOf(log)}`) ?? "";
  const sorted = [...logs].sort(
    (a, b) =>
      firstOf(a).localeCompare(firstOf(b)) ||
      staffOf(a).localeCompare(staffOf(b)) ||
      a.worked_at.localeCompare(b.worked_at),
  );
  for (const log of sorted) {
    const row = rowByDate.get(log.work_date);
    if (!row) continue;
    const itemId = columnOf(log);
    const cell = row.cells[columnIndex.get(itemId) ?? 0];
    const label = itemId === null ? `${log.title}（${staffOf(log)}）` : staffOf(log);
    if (!cell.includes(label)) cell.push(label);
  }

  return { columns, months };
};

// 月ごとの表(A4横)を1枚に収めるための寸法(mm)。印刷の見た目(cleaningPrintCss)と合わせてある
const PAGE_HEIGHT_MM = 194; // 210 - 余白 8 × 2
const TITLE_BLOCK_MM = 9; // 題名と表までの間
const AREA_HEADER_MM = 4; // 作業場の見出し行
const ITEM_HEADER_CHAR_MM = 2.47; // 縦書きの項目名の1文字(7pt)
const ITEM_HEADER_PADDING_MM = 2;
const ROW_PADDING_MM = 0.75; // 1行ごとの上下の余白と罫線
const LINE_MM_PER_PT = 0.4234; // 文字 1pt あたりの1行の高さ(行間 1.2)
const SAFETY_MM = 1.5;

export const SHEET_FONT_MAX_PT = 7.5;
export const SHEET_FONT_MIN_PT = 6;

/**
 * 月ごとの表の本文の文字の大きさ(pt)。ふだんは 7.5pt。同じ日に複数人の名前が縦に並ぶ行が多くて
 * 1枚に収まらない月だけ、収まる大きさまで 0.25pt きざみで小さくする(読める下限の 6pt まで。
 * それでも収まらなければ2枚目に続く)
 */
export const monthFontSizePt = (month: MonthSheet, columns: SheetColumn[]): number => {
  const longestName = Math.max(0, ...columns.map((column) => column.name.length));
  const bodyHeight =
    PAGE_HEIGHT_MM -
    TITLE_BLOCK_MM -
    AREA_HEADER_MM -
    (longestName * ITEM_HEADER_CHAR_MM + ITEM_HEADER_PADDING_MM) -
    SAFETY_MM;
  // 1行の高さは、その行でいちばん名前の多いマスで決まる(空の行も日付で1行ぶん)
  const lines = month.rows.reduce((sum, row) => sum + Math.max(1, ...row.cells.map((cell) => cell.length)), 0);
  if (lines === 0) return SHEET_FONT_MAX_PT;
  const fit = (bodyHeight - month.rows.length * ROW_PADDING_MM) / (lines * LINE_MM_PER_PT);
  return Math.min(SHEET_FONT_MAX_PT, Math.max(SHEET_FONT_MIN_PT, Math.floor(fit * 4) / 4));
};
