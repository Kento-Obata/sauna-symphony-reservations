import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { BatchRecordEntry } from "./batchRecord";

export interface BatchRecordResult {
  /** 記録できた件数 */
  recorded: number;
  /** 獲得ポイントの合計 */
  points: number;
  /** 通信エラーなどで記録できずに残った件数 */
  failed: number;
}

interface BatchRecordDialogProps {
  token: string;
  /** まとめて記録する候補。null のときは閉じている */
  entries: BatchRecordEntry[] | null;
  onClose: () => void;
  onRecorded: (result: BatchRecordResult) => void;
}

/** 毎日の作業をまとめて記録する。チェックを外した作業は記録しない。写真・メモは付けない */
export const BatchRecordDialog = ({ token, entries, onClose, onRecorded }: BatchRecordDialogProps) => {
  const [unchecked, setUnchecked] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setUnchecked(new Set());
  }, [entries]);

  if (!entries) return null;

  const selected = entries.filter((entry) => !unchecked.has(entry.item.id));
  const totalPoints = selected.reduce((sum, entry) => sum + entry.item.points, 0);

  const toggle = (itemId: string, checked: boolean) =>
    setUnchecked((prev) => {
      const next = new Set(prev);
      if (checked) next.delete(itemId);
      else next.add(itemId);
      return next;
    });

  const handleSubmit = async () => {
    setSaving(true);
    const result: BatchRecordResult = { recorded: 0, points: 0, failed: 0 };
    // 1件ずつ順に記録する。途中で失敗したら止めて、記録できた分だけ伝える
    for (const [index, entry] of selected.entries()) {
      const { data, error } = await supabase.rpc("staff_work_log_create", {
        p_token: token,
        p_area_id: entry.areaId,
        p_item_id: entry.item.id,
        p_task_id: null,
        p_title: null,
        p_quantity: null,
        p_note: null,
        p_photo_paths: [],
      });
      if (!error) {
        result.recorded += 1;
        result.points += (data as { points: number }).points;
        continue;
      }
      // 別の画面などからすでに記録していた作業は飛ばす
      if (error.message === "already_recorded") continue;
      console.error("Error recording work:", error);
      result.failed = selected.length - index;
      break;
    }
    setSaving(false);
    onRecorded(result);
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>毎日の作業をまとめて記録</DialogTitle>
          <DialogDescription>
            終わった作業にチェックを入れてください。写真やメモを付けるときは、作業を1つずつ記録します
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          {entries.map((entry) => (
            <label key={entry.item.id} className="flex cursor-pointer items-center gap-3 rounded-lg border p-3">
              <Checkbox
                className="h-5 w-5"
                checked={!unchecked.has(entry.item.id)}
                onCheckedChange={(checked) => toggle(entry.item.id, checked === true)}
                disabled={saving}
              />
              <div className="min-w-0 flex-1">
                <p className="font-medium">{entry.item.name}</p>
                <p className="text-xs text-muted-foreground">{entry.areaName}</p>
              </div>
              <span className="shrink-0 text-sm font-semibold text-sky-600">+{entry.item.points}</span>
            </label>
          ))}
        </div>

        <Button className="h-12 w-full text-base" onClick={handleSubmit} disabled={saving || selected.length === 0}>
          {saving
            ? "記録中..."
            : `${selected.length}件を記録する${totalPoints > 0 ? `（+${totalPoints}pt）` : ""}`}
        </Button>
      </DialogContent>
    </Dialog>
  );
};
