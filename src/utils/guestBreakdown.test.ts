import { describe, expect, it } from "vitest";
import {
  EMPTY_GUEST_BREAKDOWN,
  asksGuestBreakdown,
  breakdownFromRow,
  formatBreakdownForStaff,
  formatGenderSplit,
  formatSwimsuits,
  genderSplits,
  isGenderChosen,
  isSwimsuitChosen,
  resolveGuestBreakdown,
} from "./guestBreakdown";

describe("asksGuestBreakdown", () => {
  it("利用日が 2027-02-01 以降なら聞く", () => {
    expect(asksGuestBreakdown("2027-02-01")).toBe(true);
    expect(asksGuestBreakdown("2027-03-15")).toBe(true);
    expect(asksGuestBreakdown("2028-01-01")).toBe(true);
  });

  it("それより前の利用日・日付がまだないときは聞かない", () => {
    expect(asksGuestBreakdown("2027-01-31")).toBe(false);
    expect(asksGuestBreakdown("2026-12-20")).toBe(false);
    expect(asksGuestBreakdown(null)).toBe(false);
    expect(asksGuestBreakdown(undefined)).toBe(false);
    expect(asksGuestBreakdown("")).toBe(false);
  });
});

describe("genderSplits", () => {
  it("男性の多い順に、すべての分け方を返す", () => {
    expect(genderSplits(3)).toEqual([
      { male: 3, female: 0 },
      { male: 2, female: 1 },
      { male: 1, female: 2 },
      { male: 0, female: 3 },
    ]);
  });

  it("人数がまだないときは空", () => {
    expect(genderSplits(0)).toEqual([]);
  });
});

describe("入力がそろっているか", () => {
  it("男女の人数を選ぶまでは、どちらも未完了", () => {
    expect(isGenderChosen(4, EMPTY_GUEST_BREAKDOWN)).toBe(false);
    expect(isSwimsuitChosen(4, EMPTY_GUEST_BREAKDOWN)).toBe(false);
    expect(resolveGuestBreakdown(4, EMPTY_GUEST_BREAKDOWN)).toBeNull();
  });

  it("男女の人数だけ選んだ状態では、水着が未完了", () => {
    const input = { male: 2, swimsuitMale: null, swimsuitFemale: null };
    expect(isGenderChosen(4, input)).toBe(true);
    expect(isSwimsuitChosen(4, input)).toBe(false);
    expect(resolveGuestBreakdown(4, { ...input, swimsuitMale: 2 })).toBeNull();
  });

  it("両方の性別の水着を選ぶと保存する形になる", () => {
    expect(resolveGuestBreakdown(4, { male: 3, swimsuitMale: 2, swimsuitFemale: 0 })).toEqual({
      male_count: 3,
      female_count: 1,
      swimsuit_male_count: 2,
      swimsuit_female_count: 0,
    });
  });

  it("0名の性別の水着は選ばなくてよく、0枚になる", () => {
    expect(resolveGuestBreakdown(2, { male: 0, swimsuitMale: null, swimsuitFemale: 2 })).toEqual({
      male_count: 0,
      female_count: 2,
      swimsuit_male_count: 0,
      swimsuit_female_count: 2,
    });
    // 前の選択が残っていても、いない性別のぶんは数えない
    expect(resolveGuestBreakdown(2, { male: 2, swimsuitMale: 1, swimsuitFemale: 3 })?.swimsuit_female_count).toBe(0);
  });

  it("人数より多い値は受け付けない", () => {
    expect(isGenderChosen(3, { male: 4, swimsuitMale: null, swimsuitFemale: null })).toBe(false);
    expect(resolveGuestBreakdown(4, { male: 2, swimsuitMale: 3, swimsuitFemale: 0 })).toBeNull();
    expect(resolveGuestBreakdown(4, { male: 2, swimsuitMale: 0, swimsuitFemale: 3 })).toBeNull();
  });
});

describe("breakdownFromRow", () => {
  it("未回答の予約は null", () => {
    expect(breakdownFromRow(null)).toBeNull();
    expect(breakdownFromRow({})).toBeNull();
    expect(breakdownFromRow({ male_count: null, female_count: null })).toBeNull();
  });

  it("入っていればそのまま返す", () => {
    expect(
      breakdownFromRow({ male_count: 1, female_count: 2, swimsuit_male_count: 1, swimsuit_female_count: 0 }),
    ).toEqual({ male_count: 1, female_count: 2, swimsuit_male_count: 1, swimsuit_female_count: 0 });
  });
});

describe("表示", () => {
  it("男女の人数は、0名の性別を省く", () => {
    expect(formatGenderSplit({ male_count: 2, female_count: 1 })).toBe("男性2名・女性1名");
    expect(formatGenderSplit({ male_count: 0, female_count: 3 })).toBe("女性3名");
    expect(formatGenderSplit({ male_count: 4, female_count: 0 })).toBe("男性4名");
  });

  it("水着は借りる枚数だけ出し、借りないときは持参と書く", () => {
    expect(formatSwimsuits({ swimsuit_male_count: 2, swimsuit_female_count: 1 })).toBe("男性用2枚・女性用1枚");
    expect(formatSwimsuits({ swimsuit_male_count: 0, swimsuit_female_count: 2 })).toBe("女性用2枚");
    expect(formatSwimsuits({ swimsuit_male_count: 0, swimsuit_female_count: 0 })).toBe("なし（ご持参）");
  });

  it("スタッフ向けは1行にまとめる", () => {
    expect(
      formatBreakdownForStaff({ male_count: 2, female_count: 1, swimsuit_male_count: 2, swimsuit_female_count: 0 }),
    ).toBe("男性2名・女性1名 / 水着 男性用2枚");
    expect(
      formatBreakdownForStaff({ male_count: 0, female_count: 2, swimsuit_male_count: 0, swimsuit_female_count: 0 }),
    ).toBe("女性2名 / 水着 なし（持参）");
  });
});
