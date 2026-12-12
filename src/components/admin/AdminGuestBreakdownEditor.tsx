import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  breakdownFromRow,
  formatGenderSplit,
  formatSwimsuits,
  genderSplits,
  guestBreakdownQueryKey,
  type GuestBreakdown,
} from "@/utils/guestBreakdown";

interface BreakdownRow {
  guest_count: number;
  male_count?: number | null;
  female_count?: number | null;
  swimsuit_male_count?: number | null;
  swimsuit_female_count?: number | null;
}

interface AdminGuestBreakdownEditorProps {
  reservationId: string;
  /** 呼び出し元が持つ予約(保存後すぐには更新されないため、表示は下の問い合わせを正とする) */
  reservation: BreakdownRow;
}

const counts = (max: number) => Array.from({ length: max + 1 }, (_, n) => n);

/**
 * 管理画面・受付: 貸切予約の男女の人数と水着レンタルの枚数を表示し、代理入力・変更する。
 * 予約の人数を変えると DB 側で未回答に戻るため、そのときはここで入れ直す
 */
export const AdminGuestBreakdownEditor = ({ reservationId, reservation }: AdminGuestBreakdownEditorProps) => {
  const queryClient = useQueryClient();
  const { data: row } = useQuery({
    queryKey: guestBreakdownQueryKey(reservationId),
    queryFn: async (): Promise<BreakdownRow> => {
      const { data, error } = await supabase
        .from("reservations")
        .select("guest_count, male_count, female_count, swimsuit_male_count, swimsuit_female_count")
        .eq("id", reservationId)
        .single();
      if (error) throw error;
      return data;
    },
    placeholderData: reservation,
  });

  const current = row ?? reservation;
  const total = current.guest_count;
  const saved = breakdownFromRow(current);

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [male, setMale] = useState(0);
  const [swimsuitMale, setSwimsuitMale] = useState(0);
  const [swimsuitFemale, setSwimsuitFemale] = useState(0);
  const female = total - male;

  useEffect(() => {
    setEditing(false);
  }, [reservationId]);

  const startEditing = () => {
    setMale(saved ? Math.min(saved.male_count, total) : total);
    setSwimsuitMale(saved?.swimsuit_male_count ?? 0);
    setSwimsuitFemale(saved?.swimsuit_female_count ?? 0);
    setEditing(true);
  };

  const save = async (next: GuestBreakdown | null) => {
    setSaving(true);
    const { error } = await supabase
      .from("reservations")
      .update({
        male_count: next?.male_count ?? null,
        female_count: next?.female_count ?? null,
        swimsuit_male_count: next?.swimsuit_male_count ?? null,
        swimsuit_female_count: next?.swimsuit_female_count ?? null,
      })
      .eq("id", reservationId);
    setSaving(false);
    if (error) {
      console.error("Error saving guest breakdown:", error);
      toast.error("男女の人数・水着レンタルを保存できませんでした");
      return;
    }
    toast.success(next ? "男女の人数・水着レンタルを保存しました" : "男女の人数・水着レンタルを未回答に戻しました");
    setEditing(false);
    await queryClient.invalidateQueries({ queryKey: guestBreakdownQueryKey(reservationId) });
    await queryClient.invalidateQueries({ queryKey: ["admin-reservations"] });
    await queryClient.invalidateQueries({ queryKey: ["reservations"] });
  };

  if (!editing) {
    return (
      <div className="space-y-2">
        {saved ? (
          <dl className="grid grid-cols-[6rem_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-muted-foreground">男女の人数:</dt>
            <dd>{formatGenderSplit(saved)}</dd>
            <dt className="text-muted-foreground">水着レンタル:</dt>
            <dd>{formatSwimsuits(saved)}</dd>
          </dl>
        ) : (
          <p className="text-sm text-muted-foreground">未回答</p>
        )}
        <Button variant="outline" size="sm" onClick={startEditing}>
          {saved ? "男女の人数・水着を変更" : "男女の人数・水着を入力"}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-md border p-3">
      <div className="space-y-1">
        <Label>男女の人数（合計 {total}名）</Label>
        <Select
          value={String(male)}
          onValueChange={(v) => {
            const nextMale = Number(v);
            setMale(nextMale);
            setSwimsuitMale((n) => Math.min(n, nextMale));
            setSwimsuitFemale((n) => Math.min(n, total - nextMale));
          }}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {genderSplits(total).map((split) => (
              <SelectItem key={split.male} value={String(split.male)}>
                男性{split.male}名・女性{split.female}名
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {[
          { label: "水着 男性用", max: male, value: swimsuitMale, set: setSwimsuitMale },
          { label: "水着 女性用", max: female, value: swimsuitFemale, set: setSwimsuitFemale },
        ].map((field) => (
          <div key={field.label} className="space-y-1">
            <Label>{field.label}</Label>
            <Select value={String(field.value)} onValueChange={(v) => field.set(Number(v))} disabled={field.max === 0}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {counts(field.max).map((n) => (
                  <SelectItem key={n} value={String(n)}>
                    {n === 0 ? "0枚（持参）" : `${n}枚`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">貸切の水着レンタルは無料です</p>

      <div className="flex flex-wrap justify-end gap-2">
        {saved && (
          <Button variant="ghost" size="sm" className="mr-auto" onClick={() => save(null)} disabled={saving}>
            未回答に戻す
          </Button>
        )}
        <Button variant="outline" size="sm" onClick={() => setEditing(false)} disabled={saving}>
          キャンセル
        </Button>
        <Button
          size="sm"
          disabled={saving}
          onClick={() =>
            save({
              male_count: male,
              female_count: female,
              swimsuit_male_count: Math.min(swimsuitMale, male),
              swimsuit_female_count: Math.min(swimsuitFemale, female),
            })
          }
        >
          保存
        </Button>
      </div>
    </div>
  );
};
