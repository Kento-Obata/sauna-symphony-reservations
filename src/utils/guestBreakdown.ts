// 男女の人数と水着レンタルの枚数(予約フォーム・確認画面・管理画面で共通)。
// サーバー側の検証と通知の文面は supabase/functions/_shared/guest-breakdown.ts。

/** 利用日がこの日以降の予約で、男女の人数と水着レンタルを聞く(オーナー決定 2026-12-11) */
export const GUEST_BREAKDOWN_START_DATE = "2027-02-01";

/** この利用日("YYYY-MM-DD")の予約で、男女の人数と水着レンタルを聞くか */
export const asksGuestBreakdown = (ymd: string | null | undefined): boolean =>
  !!ymd && ymd >= GUEST_BREAKDOWN_START_DATE;

/** 管理画面で、予約の内訳を読み直すときのキャッシュのキー(人数を変えると DB 側で未回答に戻るため) */
export const guestBreakdownQueryKey = (reservationId: string) => ["reservation-guest-breakdown", reservationId];

/** 予約に保存する形(DB の列名と同じ) */
export interface GuestBreakdown {
  male_count: number;
  female_count: number;
  swimsuit_male_count: number;
  swimsuit_female_count: number;
}

/** フォームで入力中の状態。null はまだ選んでいない。女性の人数は「合計 − 男性」 */
export interface GuestBreakdownInput {
  male: number | null;
  swimsuitMale: number | null;
  swimsuitFemale: number | null;
}

export const EMPTY_GUEST_BREAKDOWN: GuestBreakdownInput = { male: null, swimsuitMale: null, swimsuitFemale: null };

/** 合計人数に対する男女の分け方(男性の多い順) */
export const genderSplits = (total: number): { male: number; female: number }[] =>
  total > 0 ? Array.from({ length: total + 1 }, (_, i) => ({ male: total - i, female: i })) : [];

/** 男女の人数が選ばれているか */
export const isGenderChosen = (total: number, input: GuestBreakdownInput): boolean =>
  total > 0 && input.male !== null && input.male >= 0 && input.male <= total;

const countChosen = (value: number | null, max: number): boolean =>
  max === 0 || (value !== null && value >= 0 && value <= max);

/** 水着の枚数が、いる性別のぶんすべて選ばれているか(0名の性別は選ばなくてよい) */
export const isSwimsuitChosen = (total: number, input: GuestBreakdownInput): boolean =>
  isGenderChosen(total, input) &&
  countChosen(input.swimsuitMale, input.male!) &&
  countChosen(input.swimsuitFemale, total - input.male!);

/** 入力がそろっていれば保存する形にする。そろっていなければ null */
export const resolveGuestBreakdown = (total: number, input: GuestBreakdownInput): GuestBreakdown | null => {
  if (!isSwimsuitChosen(total, input)) return null;
  const male = input.male!;
  const female = total - male;
  return {
    male_count: male,
    female_count: female,
    swimsuit_male_count: male === 0 ? 0 : input.swimsuitMale!,
    swimsuit_female_count: female === 0 ? 0 : input.swimsuitFemale!,
  };
};

type BreakdownRow = {
  male_count?: number | null;
  female_count?: number | null;
  swimsuit_male_count?: number | null;
  swimsuit_female_count?: number | null;
};

/** 予約の行から内訳を取り出す。未回答(機能の導入前の予約など)は null */
export const breakdownFromRow = (row: BreakdownRow | null | undefined): GuestBreakdown | null => {
  if (!row || row.male_count == null || row.female_count == null) return null;
  return {
    male_count: row.male_count,
    female_count: row.female_count,
    swimsuit_male_count: row.swimsuit_male_count ?? 0,
    swimsuit_female_count: row.swimsuit_female_count ?? 0,
  };
};

const joinParts = (parts: (string | false)[]) => parts.filter(Boolean).join("・");

/** 「男性2名・女性1名」。0名の性別は省く */
export const formatGenderSplit = (b: Pick<GuestBreakdown, "male_count" | "female_count">): string =>
  joinParts([b.male_count > 0 && `男性${b.male_count}名`, b.female_count > 0 && `女性${b.female_count}名`]);

export const swimsuitTotal = (b: Pick<GuestBreakdown, "swimsuit_male_count" | "swimsuit_female_count">): number =>
  b.swimsuit_male_count + b.swimsuit_female_count;

/** 「男性用2枚・女性用1枚」。借りないときは「なし（ご持参）」 */
export const formatSwimsuits = (b: Pick<GuestBreakdown, "swimsuit_male_count" | "swimsuit_female_count">): string =>
  swimsuitTotal(b) === 0
    ? "なし（ご持参）"
    : joinParts([
        b.swimsuit_male_count > 0 && `男性用${b.swimsuit_male_count}枚`,
        b.swimsuit_female_count > 0 && `女性用${b.swimsuit_female_count}枚`,
      ]);

/** スタッフ向けの1行。「男性2名・女性1名 / 水着 男性用2枚・女性用1枚」 */
export const formatBreakdownForStaff = (b: GuestBreakdown): string =>
  `${formatGenderSplit(b)} / 水着 ${swimsuitTotal(b) === 0 ? "なし（持参）" : formatSwimsuits(b)}`;
