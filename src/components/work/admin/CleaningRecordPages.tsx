import { formatClock, todayJst } from "../workUtils";
import {
  formatFullSheetDate,
  formatSheetDate,
  formatSheetMonth,
  formatSlashDate,
  monthFontSizePt,
  type CleaningSheets,
  type SheetColumn,
} from "./cleaningSheet";
import type { PrintFormat } from "./cleaningPrintCss";

export interface DetailLog {
  id: string;
  work_date: string;
  worked_at: string;
  title: string;
  quantity: number | null;
  quantity_unit: string | null;
  note: string | null;
  staff_name: string | null;
  area_name: string | null;
}

const STORE_NAME = "U sauna";

/** 作業場ごとに見出しをまとめるための、連続する同じ作業場の列数 */
const areaSpans = (columns: SheetColumn[]) => {
  const spans: { area_name: string; count: number }[] = [];
  for (const column of columns) {
    const last = spans[spans.length - 1];
    if (last && last.area_name === column.area_name) last.count += 1;
    else spans.push({ area_name: column.area_name, count: 1 });
  }
  return spans;
};

interface CleaningRecordPagesProps {
  format: PrintFormat;
  sheets: CleaningSheets;
  /** 明細に出す記録（記録した順） */
  logs: DetailLog[];
  from: string;
  to: string;
}

/** 印刷する紙の中身。月ごとの表は1か月で1枚、明細は続けて1つの表 */
export const CleaningRecordPages = ({ format, sheets, logs, from, to }: CleaningRecordPagesProps) => {
  const meta = `${STORE_NAME}\u3000期間 ${formatSlashDate(from)}〜${formatSlashDate(to)}\u3000出力 ${formatSlashDate(todayJst())}`;

  if (format === "detail") {
    return (
      <section className="work-print-sheet">
        <div className="work-print-head">
          <h2>清掃記録（明細）</h2>
          <p className="work-print-meta">{meta}</p>
        </div>
        <table>
          <colgroup>
            <col style={{ width: "25mm" }} />
            <col style={{ width: "12mm" }} />
            <col style={{ width: "26mm" }} />
            <col style={{ width: "46mm" }} />
            <col style={{ width: "20mm" }} />
            <col />
          </colgroup>
          <thead>
            <tr>
              <th>日付</th>
              <th>時刻</th>
              <th>作業場</th>
              <th>作業</th>
              <th>担当</th>
              <th>メモ</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((log) => (
              <tr key={log.id}>
                <td>{formatFullSheetDate(log.work_date)}</td>
                <td>{formatClock(log.worked_at)}</td>
                <td className="work-print-left">{log.area_name}</td>
                <td className="work-print-left">
                  {log.title}
                  {log.quantity !== null ? ` ${log.quantity}${log.quantity_unit ?? ""}` : ""}
                </td>
                <td>{log.staff_name ?? "不明"}</td>
                <td className="work-print-left">{log.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    );
  }

  return (
    <>
      {sheets.months.map((month) => (
        <section key={month.month} className="work-print-sheet">
          <div className="work-print-head">
            <h2>{`清掃記録\u3000${formatSheetMonth(month.month)}`}</h2>
            <p className="work-print-meta">{meta}</p>
          </div>
          <table>
            <colgroup>
              <col style={{ width: "15mm" }} />
              {sheets.columns.map((column) => (
                <col key={column.item_id ?? "other"} />
              ))}
            </colgroup>
            <thead>
              <tr>
                <th rowSpan={2}>日付</th>
                {areaSpans(sheets.columns).map((span, index) => (
                  <th key={index} colSpan={span.count}>
                    {span.area_name}
                  </th>
                ))}
              </tr>
              <tr>
                {sheets.columns.map((column) => (
                  <th key={column.item_id ?? "other"} className="work-print-item">
                    <span>{column.name}</span>
                  </th>
                ))}
              </tr>
            </thead>
            {/* 名前が縦に並ぶ行の多い月は、1枚に収まるように本文の文字を少し小さくする */}
            <tbody style={{ fontSize: `${monthFontSizePt(month, sheets.columns)}pt` }}>
              {month.rows.map((row) => (
                <tr key={row.date}>
                  <td>{formatSheetDate(row.date)}</td>
                  {row.cells.map((names, index) => (
                    <td key={index}>
                      {names.map((name) => (
                        <div key={name}>{name}</div>
                      ))}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </>
  );
};
