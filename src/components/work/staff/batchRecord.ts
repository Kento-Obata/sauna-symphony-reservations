import type { StaffWorkArea, StaffWorkItem } from "../staffWorkTypes";

export interface BatchRecordEntry {
  areaId: string;
  areaName: string;
  item: StaffWorkItem;
}

/**
 * まとめて記録できる項目。頻度の目安が「毎日」の項目のうち、今日まだ自分が記録しておらず、
 * 写真・数量の入力が要らないもの（入力が要る項目は1件ずつ記録する）。
 * どの項目を対象にするかは、管理画面で項目の頻度の目安を 1 にするかどうかで決まる
 */
export const dailyBatchEntries = (areas: StaffWorkArea[]): BatchRecordEntry[] =>
  areas.flatMap((area) =>
    area.items
      .filter(
        (item) =>
          item.frequency_days === 1 &&
          !item.repeatable &&
          item.my_today_count === 0 &&
          !item.photo_required &&
          !item.quantity_label,
      )
      .map((item) => ({ areaId: area.id, areaName: area.name, item })),
  );
