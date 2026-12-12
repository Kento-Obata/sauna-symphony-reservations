import { cn } from "@/lib/utils";

interface SwimsuitPickerProps {
  /** 男性・女性の人数(それぞれ、この人数まで選べる) */
  male: number;
  female: number;
  /** 選ばれている枚数(null は未選択) */
  swimsuitMale: number | null;
  swimsuitFemale: number | null;
  onChange: (next: { swimsuitMale: number | null; swimsuitFemale: number | null }) => void;
}

/** 水着レンタルの枚数を、男性用・女性用それぞれ選ぶ。0枚は持参。いない性別の行は出さない */
export const SwimsuitPicker = ({ male, female, swimsuitMale, swimsuitFemale, onChange }: SwimsuitPickerProps) => {
  const rows = [
    { key: "swimsuitMale" as const, label: "男性用", max: male, value: swimsuitMale },
    { key: "swimsuitFemale" as const, label: "女性用", max: female, value: swimsuitFemale },
  ].filter((row) => row.max > 0);

  return (
    <div className="space-y-5">
      {rows.map((row) => (
        <div key={row.key}>
          <p className="mb-2.5 text-sm tracking-[0.1em]">
            {row.label}
            <span className="ml-2 text-xs tracking-normal text-u-ink/65">{row.max}名様分まで</span>
          </p>
          <div role="radiogroup" aria-label={`${row.label}の水着レンタル`} className="grid grid-cols-4 gap-2 sm:grid-cols-7 sm:gap-3">
            {Array.from({ length: row.max + 1 }, (_, n) => n).map((n) => {
              const selected = row.value === n;
              return (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={n === 0 ? `${row.label} レンタルなし（持参）` : `${row.label} ${n}枚`}
                  data-selected={selected}
                  onClick={() => onChange({ swimsuitMale, swimsuitFemale, [row.key]: n })}
                  className="u-choice flex flex-col items-center px-1 py-3 !text-center"
                >
                  <span className="flex items-baseline">
                    <span className="u-num text-2xl font-light leading-none">{n}</span>
                    <span className="ml-0.5 text-xs">枚</span>
                  </span>
                  <span className={cn("mt-1.5 text-[0.625rem] leading-tight", selected ? "text-u-paper/70" : "text-u-ink/65")}>
                    {n === 0 ? "持参" : "レンタル"}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
};
