import { describe, expect, it } from "vitest";
import type { StaffWorkArea, StaffWorkItem } from "../staffWorkTypes";
import { dailyBatchEntries } from "./batchRecord";

const item = (overrides: Partial<StaffWorkItem>): StaffWorkItem => ({
  id: "item",
  name: "項目",
  description: null,
  category: "cleaning",
  frequency_days: 1,
  quantity_label: null,
  quantity_unit: null,
  photo_required: false,
  points: 1,
  repeatable: false,
  my_today_count: 0,
  my_today_log: null,
  last_worked_at: null,
  last_staff_name: null,
  ...overrides,
});

const area = (id: string, items: StaffWorkItem[]): StaffWorkArea => ({ id, name: `作業場${id}`, items, tasks: [] });

describe("dailyBatchEntries", () => {
  it("毎日の項目を、作業場をまたいで並び順のまま集める", () => {
    const entries = dailyBatchEntries([
      area("a", [item({ id: "a1" }), item({ id: "a2" })]),
      area("b", [item({ id: "b1" })]),
    ]);
    expect(entries.map((e) => [e.areaId, e.areaName, e.item.id])).toEqual([
      ["a", "作業場a", "a1"],
      ["a", "作業場a", "a2"],
      ["b", "作業場b", "b1"],
    ]);
  });

  it("毎日ではない項目・目安のない項目は含めない", () => {
    const entries = dailyBatchEntries([
      area("a", [item({ id: "weekly", frequency_days: 7 }), item({ id: "none", frequency_days: null }), item({ id: "daily" })]),
    ]);
    expect(entries.map((e) => e.item.id)).toEqual(["daily"]);
  });

  it("今日すでに自分が記録した項目は含めない", () => {
    const entries = dailyBatchEntries([area("a", [item({ id: "done", my_today_count: 1 }), item({ id: "todo" })])]);
    expect(entries.map((e) => e.item.id)).toEqual(["todo"]);
  });

  it("写真・数量の入力が要る項目と、繰り返し記録する項目は含めない", () => {
    const entries = dailyBatchEntries([
      area("a", [
        item({ id: "photo", photo_required: true }),
        item({ id: "quantity", quantity_label: "枚数" }),
        item({ id: "repeatable", repeatable: true }),
        item({ id: "plain" }),
      ]),
    ]);
    expect(entries.map((e) => e.item.id)).toEqual(["plain"]);
  });

  it("対象がなければ空", () => {
    expect(dailyBatchEntries([])).toEqual([]);
    expect(dailyBatchEntries([area("a", [])])).toEqual([]);
  });
});
