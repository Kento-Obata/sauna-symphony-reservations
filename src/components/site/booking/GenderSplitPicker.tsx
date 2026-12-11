import { genderSplits } from "@/utils/guestBreakdown";
import { cn } from "@/lib/utils";

interface GenderSplitPickerProps {
  /** 合計人数 */
  total: number;
  /** 選ばれている男性の人数(null は未選択)。女性は「合計 − 男性」 */
  value: number | null;
  onChange: (male: number) => void;
}

/** 合計人数を男性・女性に分ける。分け方をそのまま並べて、1回押せば決まるようにしている */
export const GenderSplitPicker = ({ total, value, onChange }: GenderSplitPickerProps) => (
  <div role="radiogroup" aria-label="男女の人数" className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
    {genderSplits(total).map(({ male, female }) => {
      const selected = value === male;
      const dim = selected ? "text-u-paper/70" : "text-u-ink/65";
      return (
        <button
          key={male}
          type="button"
          role="radio"
          aria-checked={selected}
          aria-label={`男性${male}名・女性${female}名`}
          data-selected={selected}
          onClick={() => onChange(male)}
          className="u-choice flex items-center justify-center gap-3 px-2 py-3.5 !text-center"
        >
          <span className="flex items-baseline gap-1">
            <span className={cn("text-xs", dim)}>男性</span>
            <span className="u-num text-2xl font-light leading-none">{male}</span>
          </span>
          <span className={cn("text-xs", dim)} aria-hidden>
            ·
          </span>
          <span className="flex items-baseline gap-1">
            <span className={cn("text-xs", dim)}>女性</span>
            <span className="u-num text-2xl font-light leading-none">{female}</span>
          </span>
        </button>
      );
    })}
  </div>
);
