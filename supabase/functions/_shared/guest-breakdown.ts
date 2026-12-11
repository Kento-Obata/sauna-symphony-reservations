// 男女の人数と水着レンタルの枚数(予約作成の検証と、通知の文面)。
// DB アクセスや副作用を含まない純ロジックで、Deno の単体テスト対象。
// 画面側は src/utils/guestBreakdown.ts。
//
// 「利用日が 2027-02-01 以降の予約で聞く」という出し分けは画面側だけで行う。
// サーバーは「送られてきたら検証して保存、送られてこなければ未回答(null)」とする
// (切り替え前の画面を開いたままのお客様の予約を、エラーで落とさないため)。

export interface GuestBreakdown {
  male_count: number;
  female_count: number;
  swimsuit_male_count: number;
  swimsuit_female_count: number;
}

export interface GuestBreakdownBody {
  maleCount?: unknown;
  femaleCount?: unknown;
  swimsuitMaleCount?: unknown;
  swimsuitFemaleCount?: unknown;
}

export type GuestBreakdownParse =
  | { ok: true; value: GuestBreakdown | null }
  | { ok: false; error: string };

const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0;

/**
 * リクエストの内訳を検証する。4項目とも無ければ未回答(value: null)。
 * 一部だけ・合計が人数と合わない・水着が人数より多い、はエラー。
 */
export const parseGuestBreakdown = (
  body: GuestBreakdownBody,
  guestCount: number,
): GuestBreakdownParse => {
  const raw = [body.maleCount, body.femaleCount, body.swimsuitMaleCount, body.swimsuitFemaleCount];
  if (raw.every((value) => value === undefined || value === null)) {
    return { ok: true, value: null };
  }
  if (!raw.every(isCount)) {
    return { ok: false, error: "男女の人数・水着レンタルの指定が正しくありません" };
  }
  const [male, female, swimsuitMale, swimsuitFemale] = raw as number[];
  if (male + female !== guestCount) {
    return { ok: false, error: "男性と女性の人数の合計が、ご予約人数と合っていません" };
  }
  if (swimsuitMale > male || swimsuitFemale > female) {
    return { ok: false, error: "水着レンタルの枚数が人数を超えています" };
  }
  return {
    ok: true,
    value: {
      male_count: male,
      female_count: female,
      swimsuit_male_count: swimsuitMale,
      swimsuit_female_count: swimsuitFemale,
    },
  };
};

export interface GuestBreakdownRow {
  male_count?: number | string | null;
  female_count?: number | string | null;
  swimsuit_male_count?: number | string | null;
  swimsuit_female_count?: number | string | null;
}

/** 予約の行から内訳を取り出す。未回答は null */
export const breakdownFromRow = (row: GuestBreakdownRow | null | undefined): GuestBreakdown | null => {
  if (!row || row.male_count == null || row.female_count == null) return null;
  return {
    male_count: Number(row.male_count),
    female_count: Number(row.female_count),
    swimsuit_male_count: Number(row.swimsuit_male_count ?? 0),
    swimsuit_female_count: Number(row.swimsuit_female_count ?? 0),
  };
};

const joinParts = (parts: (string | false)[]) => parts.filter(Boolean).join("・");

/** 「男性2名・女性1名」。0名の性別は省く */
export const formatGenderSplit = (b: GuestBreakdown): string =>
  joinParts([b.male_count > 0 && `男性${b.male_count}名`, b.female_count > 0 && `女性${b.female_count}名`]);

export const swimsuitTotal = (b: GuestBreakdown): number =>
  b.swimsuit_male_count + b.swimsuit_female_count;

/** 「男性用2枚・女性用1枚」。借りないときは「なし（ご持参）」 */
export const formatSwimsuits = (b: GuestBreakdown): string =>
  swimsuitTotal(b) === 0
    ? "なし（ご持参）"
    : joinParts([
      b.swimsuit_male_count > 0 && `男性用${b.swimsuit_male_count}枚`,
      b.swimsuit_female_count > 0 && `女性用${b.swimsuit_female_count}枚`,
    ]);

/** スタッフ向け(LINE)の1行。未回答なら null */
export const formatBreakdownStaffLine = (row: GuestBreakdownRow | null | undefined): string | null => {
  const b = breakdownFromRow(row);
  if (!b) return null;
  return `内訳: ${formatGenderSplit(b)} / 水着: ${swimsuitTotal(b) === 0 ? "なし（持参）" : formatSwimsuits(b)}`;
};

/**
 * お客様向けメールに足す行(貸切。水着は無料)。未回答なら空配列。
 * 「人数: ◯名様」のすぐ下に入れる
 */
export const formatBreakdownEmailLines = (row: GuestBreakdownRow | null | undefined): string[] => {
  const b = breakdownFromRow(row);
  if (!b) return [];
  return [
    `内訳: ${formatGenderSplit(b)}`,
    `水着レンタル: ${swimsuitTotal(b) === 0 ? formatSwimsuits(b) : `${formatSwimsuits(b)}（無料）`}`,
  ];
};

/**
 * お客様向けメールに足す行(イベント。水着は有料・当日の現地払い)。未回答なら空配列。
 * unitPrice は予約時点の単価(event_reservations.swimsuit_unit_price)
 */
export const formatEventBreakdownEmailLines = (
  row: (GuestBreakdownRow & { swimsuit_unit_price?: number | string | null }) | null | undefined,
): string[] => {
  const b = breakdownFromRow(row);
  if (!b) return [];
  const lines = [`内訳: ${formatGenderSplit(b)}`];
  const count = swimsuitTotal(b);
  if (count === 0) {
    lines.push(`水着レンタル: ${formatSwimsuits(b)}`);
  } else if (row?.swimsuit_unit_price == null) {
    lines.push(`水着レンタル: ${formatSwimsuits(b)}（当日現地払い）`);
  } else {
    const fee = Number(row.swimsuit_unit_price) * count;
    lines.push(`水着レンタル: ${formatSwimsuits(b)} ${fee.toLocaleString("ja-JP")}円（当日現地払い）`);
  }
  return lines;
};
