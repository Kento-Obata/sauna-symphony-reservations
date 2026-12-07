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
