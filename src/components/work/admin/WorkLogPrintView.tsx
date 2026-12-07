import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { Printer, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { fetchAllPages } from "./fetchAllPages";
import { buildCleaningSheets, formatSlashDate } from "./cleaningSheet";
import { CleaningRecordPages } from "./CleaningRecordPages";
import { printCss, type PrintFormat } from "./cleaningPrintCss";

interface WorkLogPrintViewProps {
  /** 期間（JST の yyyy-MM-dd、両端を含む） */
  from: string;
  to: string;
  onClose: () => void;
}

/**
 * 清掃の記録を、期間を指定して印刷する。画面全体にプレビューを重ねて出し、ブラウザの印刷を呼ぶ
 * （印刷画面の送信先を「PDFに保存」にすれば PDF になる）
 */
export const WorkLogPrintView = ({ from, to, onClose }: WorkLogPrintViewProps) => {
  const [format, setFormat] = useState<PrintFormat>("monthly");

  const { data, isLoading, error } = useQuery({
    queryKey: ["work-logs-print", from, to],
    queryFn: async () => {
      const [rows, areasRes] = await Promise.all([
        // 否認された記録は載せない
        fetchAllPages((rangeFrom, rangeTo) =>
          supabase
            .from("work_logs")
            .select(
              "id, work_date, worked_at, item_id, title, quantity, quantity_unit, note, staff:profiles!work_logs_staff_id_fkey(username), area:work_areas(name)",
            )
            .eq("category", "cleaning")
            .eq("rejected", false)
            .gte("work_date", from)
            .lte("work_date", to)
            .order("worked_at")
            .order("id")
            .range(rangeFrom, rangeTo),
        ),
        supabase.from("work_areas").select("name, sort_order, work_items(id, name, sort_order, created_at)").order("sort_order"),
      ]);
      if (areasRes.error) throw areasRes.error;
      const items = areasRes.data.flatMap((area) =>
        [...area.work_items]
          .sort((a, b) => a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at))
          .map((item) => ({ id: item.id, name: item.name, area_name: area.name })),
      );
      const logs = rows.map((row) => ({
        id: row.id,
        work_date: row.work_date,
        worked_at: row.worked_at,
        item_id: row.item_id,
        title: row.title,
        quantity: row.quantity,
        quantity_unit: row.quantity_unit,
        note: row.note,
        staff_name: row.staff?.username ?? null,
        area_name: row.area?.name ?? null,
      }));
      return { logs, items };
    },
  });

  const sheets = useMemo(() => (data ? buildCleaningSheets(data.logs, data.items, from, to) : null), [data, from, to]);

  // 開いている間は後ろの画面をスクロールさせない。Esc で閉じる
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  const hasLogs = !!data && data.logs.length > 0;

  return createPortal(
    <div className="work-print fixed inset-0 z-50 overflow-auto bg-zinc-200">
      <style>{printCss(format)}</style>

      <div className="work-print-toolbar sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b bg-white px-4 py-3 text-zinc-900 shadow-sm">
        <div className="mr-auto">
          <p className="font-semibold">清掃記録の印刷</p>
          <p className="text-xs text-zinc-500">
            {formatSlashDate(from)}〜{formatSlashDate(to)}
            {data ? `・${data.logs.length}件` : ""}
            ・PDF にするときは、印刷画面の送信先で「PDFに保存」を選びます
          </p>
        </div>
        <ToggleGroup type="single" value={format} onValueChange={(value) => value && setFormat(value as PrintFormat)}>
          <ToggleGroupItem value="monthly" variant="outline">
            月ごとの表
          </ToggleGroupItem>
          <ToggleGroupItem value="detail" variant="outline">
            明細
          </ToggleGroupItem>
        </ToggleGroup>
        <Button onClick={() => window.print()} disabled={!hasLogs} className="gap-1">
          <Printer className="h-4 w-4" />
          印刷・PDF保存
        </Button>
        <Button variant="outline" onClick={onClose} className="gap-1">
          <X className="h-4 w-4" />
          閉じる
        </Button>
      </div>

      {isLoading ? (
        <p className="p-8 text-center text-sm text-zinc-600">読み込み中...</p>
      ) : error || !data || !sheets ? (
        <p className="p-8 text-center text-sm text-red-600">記録を読み込めませんでした。閉じてもう一度お試しください</p>
      ) : !hasLogs ? (
        <p className="p-8 text-center text-sm text-zinc-600">この期間の清掃の記録はありません</p>
      ) : (
        <CleaningRecordPages format={format} sheets={sheets} logs={data.logs} from={from} to={to} />
      )}
    </div>,
    document.body,
  );
};
