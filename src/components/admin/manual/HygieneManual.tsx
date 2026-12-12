import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Printer, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  collectPendingItems,
  manualMeta,
  manualSections,
  ordinanceMap,
  pendingPattern,
  postingNotice,
  type ManualBlock,
} from "./hygieneManualContent";

type PrintTarget = "manual" | "notice" | null;

/** 【要確認…】【要記入…】を黄色で強調する */
const Marked = ({ text }: { text: string }) => {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(new RegExp(pendingPattern.source, "g"))) {
    const start = m.index ?? 0;
    if (start > last) parts.push(text.slice(last, start));
    parts.push(
      <mark key={start} className="hm-pending rounded bg-amber-200 px-0.5 text-amber-950">
        {m[0]}
      </mark>,
    );
    last = start + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
};

const Block = ({ block }: { block: ManualBlock }) => {
  switch (block.kind) {
    case "p":
      return (
        <p className="leading-relaxed">
          <Marked text={block.text} />
        </p>
      );
    case "list":
      return (
        <ul className="list-disc space-y-1 pl-5 leading-relaxed">
          {block.items.map((item) => (
            <li key={item}>
              <Marked text={item} />
            </li>
          ))}
        </ul>
      );
    case "kv":
      return (
        <table className="hm-table w-full border-collapse text-sm">
          <tbody>
            {block.rows.map((row) => (
              <tr key={row.label}>
                <th className="w-40 border bg-muted/60 px-2 py-1.5 text-left align-top font-medium">
                  {row.label}
                </th>
                <td className="border px-2 py-1.5 align-top">
                  <Marked text={row.value} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      );
    case "table":
      return (
        <table className="hm-table w-full border-collapse text-sm">
          <thead>
            <tr className="bg-muted/60">
              <th className="border px-2 py-1.5 text-left font-medium">実施項目</th>
              <th className="w-48 border px-2 py-1.5 text-left font-medium">頻度・時期</th>
              <th className="w-40 border px-2 py-1.5 text-left font-medium">記録</th>
              <th className="w-14 border px-2 py-1.5 text-left font-medium">条例</th>
            </tr>
          </thead>
          <tbody>
            {block.rows.map((row) => (
              <tr key={row.item}>
                <td className="border px-2 py-1.5 align-top">
                  <Marked text={row.item} />
                </td>
                <td className="border px-2 py-1.5 align-top">
                  <Marked text={row.frequency} />
                </td>
                <td className="border px-2 py-1.5 align-top">{row.record ?? "—"}</td>
                <td className="border px-2 py-1.5 align-top whitespace-nowrap">{row.refs ?? ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      );
  }
};

const ManualDocument = () => (
  <article className="hm-doc space-y-6 text-[15px]">
    <header className="space-y-3 border-b pb-4">
      <h2 className="text-2xl font-bold tracking-wide">{manualMeta.title}</h2>
      <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-muted-foreground">施設</dt>
        <dd>
          {manualMeta.facility}（{manualMeta.address}）
        </dd>
        <dt className="text-muted-foreground">営業者</dt>
        <dd>{manualMeta.operator}</dd>
        <dt className="text-muted-foreground">衛生管理責任者</dt>
        <dd>
          <Marked text={manualMeta.hygieneManager} />
        </dd>
        <dt className="text-muted-foreground">根拠</dt>
        <dd>{manualMeta.basis}</dd>
        <dt className="text-muted-foreground">改訂履歴</dt>
        <dd>
          {manualMeta.revisions.map((r) => (
            <div key={r.date}>
              {r.date} {r.note}
            </div>
          ))}
        </dd>
      </dl>
    </header>

    {manualSections.map((section) => (
      <section key={section.id} id={`hm-${section.id}`} className="hm-section space-y-3">
        <h3 className="flex flex-wrap items-baseline gap-x-3 text-lg font-semibold">
          {section.title}
          {section.refs && (
            <span className="text-xs font-normal text-muted-foreground">条例第4条第2項 {section.refs}</span>
          )}
        </h3>
        {section.blocks.map((block, i) => (
          <Block key={i} block={block} />
        ))}
      </section>
    ))}

    <section id="hm-map" className="hm-section space-y-3">
      <h3 className="text-lg font-semibold">別表 条例第4条第2項 各号との対応</h3>
      <table className="hm-table w-full border-collapse text-sm">
        <thead>
          <tr className="bg-muted/60">
            <th className="w-14 border px-2 py-1.5 text-left font-medium">号</th>
            <th className="border px-2 py-1.5 text-left font-medium">内容</th>
            <th className="w-36 border px-2 py-1.5 text-left font-medium">本書の該当箇所</th>
          </tr>
        </thead>
        <tbody>
          {ordinanceMap.map((row) => (
            <tr key={row.no}>
              <td className="border px-2 py-1">第{row.no}号</td>
              <td className="border px-2 py-1">{row.summary}</td>
              <td className="border px-2 py-1">{row.where}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  </article>
);

const NoticeDocument = () => (
  <article className="hm-notice space-y-6 text-[15px]">
    <h2 className="text-center text-2xl font-bold tracking-widest">{postingNotice.title}</h2>
    <ul className="list-disc space-y-2 pl-6 leading-relaxed">
      {postingNotice.rules.map((r) => (
        <li key={r}>{r}</li>
      ))}
    </ul>
    <div className="space-y-2">
      <p className="font-semibold">{postingNotice.illnessLead}</p>
      <ul className="list-disc space-y-1 pl-6 leading-relaxed">
        {postingNotice.illnesses.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
    </div>
    <p className="leading-relaxed">{postingNotice.medicatedBath}</p>
    <p className="pt-4 text-right text-sm">{postingNotice.footer}</p>
  </article>
);

const printCss = `
@page { size: A4 portrait; margin: 14mm; }
@media print {
  body > *:not(.hm-print-root) { display: none !important; }
  html, body { height: auto !important; overflow: visible !important; background: #fff !important; }
  .hm-print-root { display: block !important; color: #000; font-size: 10.5pt; }
  .hm-print-root .hm-pending { background: none !important; border-bottom: 1px dashed #000; }
  .hm-print-root .hm-table th, .hm-print-root .hm-table td { border: 0.5pt solid #444 !important; }
  .hm-print-root .hm-section, .hm-print-root tr { break-inside: avoid; }
  .hm-print-root .hm-notice { font-size: 14pt; }
}
@media screen { .hm-print-root { display: none; } }
`;

export const HygieneManual = () => {
  const [view, setView] = useState<"manual" | "notice">("manual");
  const [printTarget, setPrintTarget] = useState<PrintTarget>(null);
  const pending = collectPendingItems();

  useEffect(() => {
    if (!printTarget) return;
    const done = () => setPrintTarget(null);
    window.addEventListener("afterprint", done, { once: true });
    // ポータルが描画されてから印刷ダイアログを開く
    const id = window.setTimeout(() => window.print(), 50);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("afterprint", done);
    };
  }, [printTarget]);

  return (
    <div className="space-y-6">
      <style>{printCss}</style>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-md border p-1">
          <Button
            size="sm"
            variant={view === "manual" ? "default" : "ghost"}
            onClick={() => setView("manual")}
          >
            自主管理手引書
          </Button>
          <Button
            size="sm"
            variant={view === "notice" ? "default" : "ghost"}
            onClick={() => setView("notice")}
          >
            掲示文（脱衣室）
          </Button>
        </div>
        <Button variant="outline" className="gap-2" onClick={() => setPrintTarget(view)}>
          <Printer className="h-4 w-4" />
          {view === "manual" ? "手引書を印刷" : "掲示文を印刷"}
        </Button>
      </div>

      {view === "manual" && pending.length > 0 && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          <p className="mb-2 flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4" />
            未確定の項目（{pending.length}件）— 埋めてから保健所に提出
          </p>
          <ul className="list-disc space-y-0.5 pl-5">
            {pending.map((p) => (
              <li key={p}>{p.replace(/^【|】$/g, "")}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="rounded-lg border bg-card p-5 md:p-8">
        {view === "manual" ? <ManualDocument /> : <NoticeDocument />}
      </div>

      {printTarget &&
        createPortal(
          <div className="hm-print-root">
            {printTarget === "manual" ? <ManualDocument /> : <NoticeDocument />}
          </div>,
          document.body,
        )}
    </div>
  );
};

