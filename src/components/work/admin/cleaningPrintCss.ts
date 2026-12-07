/** 月ごとの表（日付×項目に担当者名・A4横） / 明細（1件1行・A4縦） */
export type PrintFormat = "monthly" | "detail";

/**
 * 画面ではプレビューとして紙の形で見せ、印刷のときは .work-print の中身だけを紙に出す。
 * 用紙の向きは形式で変える
 */
export const printCss = (format: PrintFormat) => `
@page { size: A4 ${format === "monthly" ? "landscape" : "portrait"}; margin: 8mm; }

.work-print-sheet {
  box-sizing: content-box;
  width: ${format === "monthly" ? "281mm" : "194mm"};
  margin: 16px auto;
  padding: 8mm;
  background: #fff;
  color: #000;
  box-shadow: 0 1px 6px rgba(0, 0, 0, 0.25);
}
.work-print-sheet .work-print-head { display: flex; align-items: baseline; justify-content: space-between; gap: 4mm; }
.work-print-sheet h2 { margin: 0; font-size: 12pt; font-weight: 700; }
.work-print-sheet .work-print-meta { margin: 0; font-size: 8pt; }
.work-print-sheet table {
  width: 100%;
  margin-top: 2mm;
  border-collapse: collapse;
  table-layout: fixed;
  font-size: ${format === "monthly" ? "7.5pt" : "8pt"};
  line-height: 1.2;
}
.work-print-sheet thead { display: table-header-group; }
.work-print-sheet tr { break-inside: avoid; }
.work-print-sheet th,
.work-print-sheet td {
  border: 0.5pt solid #444;
  padding: ${format === "monthly" ? "0.8pt 1pt" : "1.5pt 2pt"};
  text-align: center;
  vertical-align: middle;
  overflow-wrap: anywhere;
}
.work-print-sheet th {
  background: #eee;
  font-weight: 600;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
.work-print-sheet th.work-print-item { vertical-align: top; padding: 2pt 0; font-size: 7pt; }
.work-print-sheet th.work-print-item span { writing-mode: vertical-rl; text-align: left; white-space: nowrap; }
.work-print-sheet td.work-print-left { text-align: left; }

@media print {
  body > *:not(.work-print) { display: none !important; }
  html, body { height: auto !important; overflow: visible !important; background: #fff !important; }
  .work-print { position: static !important; overflow: visible !important; background: #fff !important; }
  .work-print-toolbar { display: none !important; }
  .work-print-sheet { width: auto; margin: 0; padding: 0; box-shadow: none; break-after: page; }
  .work-print-sheet:last-child { break-after: auto; }
}
`;
