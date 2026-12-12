import { assertEquals } from "https://deno.land/std@0.190.0/testing/asserts.ts";
import {
  breakdownFromRow,
  formatBreakdownEmailLines,
  formatBreakdownStaffLine,
  formatEventBreakdownEmailLines,
  parseGuestBreakdown,
} from "./guest-breakdown.ts";

Deno.test("parseGuestBreakdown: 4項目とも無ければ未回答として通す", () => {
  assertEquals(parseGuestBreakdown({}, 4), { ok: true, value: null });
  assertEquals(
    parseGuestBreakdown({ maleCount: null, femaleCount: null, swimsuitMaleCount: null, swimsuitFemaleCount: null }, 4),
    { ok: true, value: null },
  );
});

Deno.test("parseGuestBreakdown: 正しい内訳は保存する形にして返す", () => {
  assertEquals(
    parseGuestBreakdown({ maleCount: 3, femaleCount: 1, swimsuitMaleCount: 2, swimsuitFemaleCount: 0 }, 4),
    {
      ok: true,
      value: { male_count: 3, female_count: 1, swimsuit_male_count: 2, swimsuit_female_count: 0 },
    },
  );
  // 片方の性別だけ
  assertEquals(
    parseGuestBreakdown({ maleCount: 0, femaleCount: 2, swimsuitMaleCount: 0, swimsuitFemaleCount: 2 }, 2),
    {
      ok: true,
      value: { male_count: 0, female_count: 2, swimsuit_male_count: 0, swimsuit_female_count: 2 },
    },
  );
});

Deno.test("parseGuestBreakdown: 一部だけ・数値でない・負の値はエラー", () => {
  const invalid = "男女の人数・水着レンタルの指定が正しくありません";
  assertEquals(parseGuestBreakdown({ maleCount: 2, femaleCount: 2 }, 4), { ok: false, error: invalid });
  assertEquals(
    parseGuestBreakdown({ maleCount: "2", femaleCount: 2, swimsuitMaleCount: 0, swimsuitFemaleCount: 0 }, 4),
    { ok: false, error: invalid },
  );
  assertEquals(
    parseGuestBreakdown({ maleCount: 5, femaleCount: -1, swimsuitMaleCount: 0, swimsuitFemaleCount: 0 }, 4),
    { ok: false, error: invalid },
  );
  assertEquals(
    parseGuestBreakdown({ maleCount: 1.5, femaleCount: 2.5, swimsuitMaleCount: 0, swimsuitFemaleCount: 0 }, 4),
    { ok: false, error: invalid },
  );
});

Deno.test("parseGuestBreakdown: 合計が予約人数と合わなければエラー", () => {
  assertEquals(
    parseGuestBreakdown({ maleCount: 2, femaleCount: 1, swimsuitMaleCount: 0, swimsuitFemaleCount: 0 }, 4),
    { ok: false, error: "男性と女性の人数の合計が、ご予約人数と合っていません" },
  );
});

Deno.test("parseGuestBreakdown: 水着が人数より多ければエラー", () => {
  const error = "水着レンタルの枚数が人数を超えています";
  assertEquals(
    parseGuestBreakdown({ maleCount: 2, femaleCount: 2, swimsuitMaleCount: 3, swimsuitFemaleCount: 0 }, 4),
    { ok: false, error },
  );
  assertEquals(
    parseGuestBreakdown({ maleCount: 4, femaleCount: 0, swimsuitMaleCount: 0, swimsuitFemaleCount: 1 }, 4),
    { ok: false, error },
  );
});

Deno.test("breakdownFromRow: 未回答は null、文字列で返ってきた数値も数値にする", () => {
  assertEquals(breakdownFromRow(null), null);
  assertEquals(breakdownFromRow({ male_count: null, female_count: null }), null);
  assertEquals(
    breakdownFromRow({ male_count: "2", female_count: "1", swimsuit_male_count: "2", swimsuit_female_count: "0" }),
    { male_count: 2, female_count: 1, swimsuit_male_count: 2, swimsuit_female_count: 0 },
  );
});

Deno.test("formatBreakdownStaffLine: スタッフ向けの1行", () => {
  assertEquals(formatBreakdownStaffLine(null), null);
  assertEquals(
    formatBreakdownStaffLine({ male_count: 2, female_count: 1, swimsuit_male_count: 2, swimsuit_female_count: 1 }),
    "内訳: 男性2名・女性1名 / 水着: 男性用2枚・女性用1枚",
  );
  assertEquals(
    formatBreakdownStaffLine({ male_count: 0, female_count: 3, swimsuit_male_count: 0, swimsuit_female_count: 0 }),
    "内訳: 女性3名 / 水着: なし（持参）",
  );
});

Deno.test("formatBreakdownEmailLines: 貸切は水着を無料と書く", () => {
  assertEquals(formatBreakdownEmailLines({}), []);
  assertEquals(
    formatBreakdownEmailLines({ male_count: 2, female_count: 2, swimsuit_male_count: 2, swimsuit_female_count: 1 }),
    ["内訳: 男性2名・女性2名", "水着レンタル: 男性用2枚・女性用1枚（無料）"],
  );
  assertEquals(
    formatBreakdownEmailLines({ male_count: 2, female_count: 0, swimsuit_male_count: 0, swimsuit_female_count: 0 }),
    ["内訳: 男性2名", "水着レンタル: なし（ご持参）"],
  );
});

Deno.test("formatEventBreakdownEmailLines: イベントは予約時点の単価で金額を出し、現地払いと書く", () => {
  assertEquals(formatEventBreakdownEmailLines(null), []);
  assertEquals(
    formatEventBreakdownEmailLines({
      male_count: 2,
      female_count: 1,
      swimsuit_male_count: 2,
      swimsuit_female_count: 1,
      swimsuit_unit_price: 500,
    }),
    ["内訳: 男性2名・女性1名", "水着レンタル: 男性用2枚・女性用1枚 1,500円（当日現地払い）"],
  );
  assertEquals(
    formatEventBreakdownEmailLines({
      male_count: 1,
      female_count: 1,
      swimsuit_male_count: 0,
      swimsuit_female_count: 0,
      swimsuit_unit_price: null,
    }),
    ["内訳: 男性1名・女性1名", "水着レンタル: なし（ご持参）"],
  );
  // 単価が残っていない行は金額を書かない
  assertEquals(
    formatEventBreakdownEmailLines({
      male_count: 1,
      female_count: 0,
      swimsuit_male_count: 1,
      swimsuit_female_count: 0,
    }),
    ["内訳: 男性1名", "水着レンタル: 男性用1枚（当日現地払い）"],
  );
});
