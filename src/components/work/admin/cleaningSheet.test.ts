import { describe, expect, it } from "vitest";
import {
  buildCleaningSheets,
  datesBetween,
  formatFullSheetDate,
  formatSheetDate,
  formatSheetMonth,
  formatSlashDate,
  monthFontSizePt,
  type SheetColumn,
  type SheetItem,
  type SheetLog,
} from "./cleaningSheet";

const items: SheetItem[] = [
  { id: "shower", name: "シャワー室", area_name: "脱衣棟" },
  { id: "toilet", name: "トイレ清掃", area_name: "脱衣棟" },
  { id: "bath", name: "水風呂清掃", area_name: "サウナエリア" },
];

const log = (overrides: Partial<SheetLog>): SheetLog => ({
  work_date: "2026-11-30",
  worked_at: "2026-11-30T12:00:00+00:00",
  item_id: "shower",
  title: "シャワー室",
  staff_name: "A",
  ...overrides,
});

describe("datesBetween", () => {
  it("両端を含めて並べる。月と年をまたげる", () => {
    expect(datesBetween("2026-12-30", "2027-01-02")).toEqual(["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
    expect(datesBetween("2028-02-28", "2028-03-01")).toEqual(["2028-02-28", "2028-02-29", "2028-03-01"]);
  });

  it("同じ日なら1日、逆順なら空", () => {
    expect(datesBetween("2026-12-08", "2026-12-08")).toEqual(["2026-12-08"]);
    expect(datesBetween("2026-12-09", "2026-12-08")).toEqual([]);
  });
});

describe("表示の整形", () => {
  it("日付に曜日を付ける", () => {
    expect(formatSheetDate("2026-12-03")).toBe("12/3(木)");
    expect(formatSheetDate("2026-12-06")).toBe("12/6(日)");
    expect(formatFullSheetDate("2026-12-03")).toBe("2026/12/03(木)");
  });

  it("月と期間の表記", () => {
    expect(formatSheetMonth("2026-03")).toBe("2026年3月");
    expect(formatSlashDate("2026-03-01")).toBe("2026/03/01");
  });
});

describe("buildCleaningSheets", () => {
  it("月ごとに分け、期間内のすべての日を行にする", () => {
    const sheets = buildCleaningSheets([log({})], items, "2026-11-29", "2026-12-02");
    expect(sheets.months.map((m) => [m.month, m.rows.map((r) => r.date)])).toEqual([
      ["2026-11", ["2026-11-29", "2026-11-30"]],
      ["2026-12", ["2026-12-01", "2026-12-02"]],
    ]);
  });

  it("列は記録のある項目だけを、マスタの並び順で出す", () => {
    const sheets = buildCleaningSheets(
      [log({ item_id: "bath", title: "水風呂清掃" }), log({ item_id: "shower" })],
      items,
      "2026-11-30",
      "2026-11-30",
    );
    expect(sheets.columns.map((c) => c.name)).toEqual(["シャワー室", "水風呂清掃"]);
    expect(sheets.months[0].rows[0].cells).toEqual([["A"], ["A"]]);
  });

  it("担当者は、その日に最初に記録した人から順に、どの列でも同じ順で並べる", () => {
    const sheets = buildCleaningSheets(
      [
        log({ staff_name: "A", item_id: "shower", worked_at: "2026-11-30T12:00:00+00:00" }),
        log({ staff_name: "B", item_id: "shower", worked_at: "2026-11-30T13:00:00+00:00" }),
        log({ staff_name: "B", item_id: "bath", title: "水風呂清掃", worked_at: "2026-11-30T11:00:00+00:00" }),
        log({ staff_name: "A", item_id: "bath", title: "水風呂清掃", worked_at: "2026-11-30T14:00:00+00:00" }),
      ],
      items,
      "2026-11-30",
      "2026-11-30",
    );
    expect(sheets.months[0].rows[0].cells).toEqual([
      ["B", "A"],
      ["B", "A"],
    ]);
  });

  it("同じ時刻に記録した人どうしは名前順にして、列ごとに順がぶれないようにする", () => {
    const sheets = buildCleaningSheets(
      [
        log({ staff_name: "B", item_id: "shower" }),
        log({ staff_name: "A", item_id: "shower" }),
        log({ staff_name: "A", item_id: "bath", title: "水風呂清掃" }),
        log({ staff_name: "B", item_id: "bath", title: "水風呂清掃" }),
      ],
      items,
      "2026-11-30",
      "2026-11-30",
    );
    expect(sheets.months[0].rows[0].cells).toEqual([
      ["A", "B"],
      ["A", "B"],
    ]);
  });

  it("同じ日・同じ項目は、記録した順に担当者を並べる。同じ人は1回だけ", () => {
    const sheets = buildCleaningSheets(
      [
        log({ staff_name: "B", worked_at: "2026-11-30T13:00:00+00:00" }),
        log({ staff_name: "A", worked_at: "2026-11-30T12:00:00+00:00" }),
        log({ staff_name: "A", worked_at: "2026-11-30T14:00:00+00:00" }),
      ],
      items,
      "2026-11-30",
      "2026-11-30",
    );
    expect(sheets.months[0].rows[0].cells).toEqual([["A", "B"]]);
  });

  it("記録のない日は空の行になる", () => {
    const sheets = buildCleaningSheets([log({})], items, "2026-11-29", "2026-11-30");
    expect(sheets.months[0].rows.map((r) => r.cells)).toEqual([[[]], [["A"]]]);
  });

  it("項目に結び付かない記録は、最後の「その他」の列に作業名つきで出す", () => {
    const sheets = buildCleaningSheets(
      [
        log({}),
        log({ item_id: null, title: "窓ふき", staff_name: "B" }),
        log({ item_id: "deleted", title: "消した項目", staff_name: null }),
      ],
      items,
      "2026-11-30",
      "2026-11-30",
    );
    expect(sheets.columns.map((c) => c.name)).toEqual(["シャワー室", "その他"]);
    expect(sheets.months[0].rows[0].cells).toEqual([["A"], ["窓ふき（B）", "消した項目（不明）"]]);
  });

  it("期間の外の記録は無視する。記録が無ければ列は空", () => {
    const sheets = buildCleaningSheets([log({ work_date: "2026-12-05" })], items, "2026-11-30", "2026-11-30");
    expect(sheets.months[0].rows[0].cells).toEqual([[]]);
    expect(buildCleaningSheets([], items, "2026-11-30", "2026-11-30").columns).toEqual([]);
  });
});

describe("monthFontSizePt", () => {
  // いちばん長い項目名が 12 文字のとき、本文に使える高さはおよそ 148mm
  const columns: SheetColumn[] = [{ item_id: "x", name: "あ".repeat(12), area_name: "作業場" }];
  const month = (lineCounts: number[]) => ({
    month: "2026-01",
    rows: lineCounts.map((count, index) => ({
      date: `2026-01-${String(index + 1).padStart(2, "0")}`,
      cells: [Array.from({ length: count }, (_, i) => `担当${i}`)],
    })),
  });

  it("1日1人の月は、いちばん大きい文字のまま", () => {
    expect(monthFontSizePt(month(Array(31).fill(1)), columns)).toBe(7.5);
    expect(monthFontSizePt(month(Array(31).fill(0)), columns)).toBe(7.5);
  });

  it("名前が縦に並ぶ行が増えると、収まる大きさまで小さくする", () => {
    // 31行のうち9行が2人: 40行ぶん
    expect(monthFontSizePt(month([...Array(22).fill(1), ...Array(9).fill(2)]), columns)).toBe(7.25);
    // 45行ぶん
    expect(monthFontSizePt(month([...Array(21).fill(1), ...Array(9).fill(2), 6]), columns)).toBe(6.5);
  });

  it("どれだけ多くても読める下限より小さくしない", () => {
    expect(monthFontSizePt(month(Array(31).fill(5)), columns)).toBe(6);
  });

  it("行のない月は、いちばん大きい文字", () => {
    expect(monthFontSizePt(month([]), columns)).toBe(7.5);
  });
});
