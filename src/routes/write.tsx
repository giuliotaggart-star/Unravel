import { createFileRoute, Link } from "@tanstack/react-router";
import { Bold, Check, CircleDashed, Heading2, HelpCircle, Italic, List, ListOrdered, PenLine, ShieldCheck, Sparkles, Underline } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/unravel/InsightGraphics";
import { SidePage, Ticks } from "@/components/unravel/SidePage";
import { data, fill } from "@/lib/unravel/data";
import { reviewReport, splitByHeadings, type ReportReview } from "@/lib/unravel/feedback";
import { store } from "@/lib/unravel/store";

export const Route = createFileRoute("/write")({
  head: () => ({
    meta: [
      { title: "Write your report — Unravel" },
      { name: "description", content: "Write up your findings one part at a time, with a writing guide and private feedback that runs on your device." },
      { property: "og:title", content: "Write your report — Unravel" },
      { property: "og:description", content: "Write up your own findings from real Alzheimer's data." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Write,
});

function Write() {
  const w = (data as any).write;
  const G = data.writing;
  const ed = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState(0);
  const [, tick] = useState(0);
  const [review, setReview] = useState<ReportReview | null>(null);
  const checking = useRef(false);
  /** Read the editor as headings and paragraphs, then run the on-device checks. Nothing leaves the page. */
  const check = () => {
    const el = ed.current; if (!el) return;
    const blocks = [...el.childNodes].map((n) => ({
      heading: n.nodeType === 1 && /^H[1-4]$/.test((n as HTMLElement).tagName),
      text: (n.nodeType === 1 ? (n as HTMLElement).innerText : n.textContent) || "",
    }));
    const parts = splitByHeadings(blocks, G.sections.map((x: any) => ({ id: x.id, name: x.name })));
    setReview(reviewReport(parts, G.sections.map((x: any) => x.id)));
  };
  const sync = () => {
    const el = ed.current; if (!el) return;
    store.set("report", el.innerHTML);
    const t = el.innerText.trim();
    setCount(t ? t.split(/\s+/).length : 0);
    if (checking.current) check();
  };
  useEffect(() => {
    if (ed.current) ed.current.innerHTML = store.get<string>("report") || "";
    sync();
    const f = () => tick((n) => n + 1);
    document.addEventListener("selectionchange", f);
    return () => document.removeEventListener("selectionchange", f);
  }, []);
  const cmd = (c: string, v?: string) => { ed.current?.focus(); document.execCommand(c, false, v); sync(); };
  const on = (c: string) => { try { return typeof document !== "undefined" && document.queryCommandState(c); } catch { return false; } };
  const tools = [
    { c: "bold", i: Bold, l: w.bold }, { c: "italic", i: Italic, l: w.italic }, { c: "underline", i: Underline, l: w.underline },
    { c: "insertUnorderedList", i: List, l: w.bullets }, { c: "insertOrderedList", i: ListOrdered, l: w.numbered },
  ];
  const addHeadings = () => {
    const el = ed.current; if (!el) return;
    const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    const have = new Set([...el.querySelectorAll("h2")].map((h) => h.textContent?.trim()));
    const add = G.sections.filter((x: any) => !have.has(x.name)).map((x: any) => `<h2>${esc(x.name)}</h2><p><br></p>`).join("");
    el.innerHTML = el.innerHTML + add;
    sync();
    toast(G.addHeadingsDone);
  };
  // Clear empties the page at once, so a slip of the finger must be reversible: the message offers Undo.
  const clear = () => {
    const el = ed.current; if (!el) return;
    const before = el.innerHTML;
    if (!el.innerText.trim()) return;
    el.innerHTML = "";
    sync();
    toast(w.cleared, { duration: 12000, action: { label: w.undo, onClick: () => { if (ed.current) { ed.current.innerHTML = before; sync(); } } } });
  };
  const btn = "inline-flex size-9 items-center justify-center rounded-lg transition-colors hover:bg-peri-soft aria-pressed:bg-go aria-pressed:text-primary-foreground";
  return (
    <SidePage heading={w.heading} intro={w.intro}>
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="card-surface min-w-0 overflow-hidden">
        <div role="toolbar" aria-label={w.heading} className="flex flex-wrap items-center gap-1 border-b border-border bg-surface p-2">
          <label className="sr-only" htmlFor="font">{w.font}</label>
          <select id="font" onChange={(e) => cmd("fontName", e.target.value)} className="mr-2 rounded-lg border border-border bg-card px-2 py-1.5 text-sm">
            {w.fonts.map((f: any) => <option key={f.value} value={f.value}>{f.label}</option>)}
          </select>
          {tools.map(({ c, i: I, l }) => (
            <button key={c} type="button" title={l} aria-label={l} aria-pressed={on(c)} onMouseDown={(e) => e.preventDefault()} onClick={() => cmd(c)} className={btn}><I className="size-4" /></button>
          ))}
          <button type="button" title={w.heading2} aria-label={w.heading2} onMouseDown={(e) => e.preventDefault()} onClick={() => cmd("formatBlock", "H2")} className={btn}><Heading2 className="size-4" /></button>
        </div>
        <div
          ref={ed}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline
          aria-label={w.heading}
          data-placeholder={w.placeholder}
          onInput={sync}
          className="report-editor min-h-[420px] p-6 leading-relaxed outline-none sm:p-8"
        />
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border p-3">
          <span className="text-sm text-muted-foreground">{fill(w.words, { count })}</span>
          <div className="flex flex-wrap gap-2">
            <Button variant="go" size="pillSm" onClick={addHeadings}>{G.addHeadings}</Button>
            <Button variant="soft" size="pillSm" onClick={() => { checking.current = true; check(); requestAnimationFrame(() => document.getElementById("report-feedback")?.scrollIntoView({ behavior: "smooth", block: "nearest" })); }}><Sparkles className="size-3.5" /> {review ? G.feedback.again : G.feedback.button}</Button>
            <Button variant="soft" size="pillSm" onClick={() => navigator.clipboard?.writeText(ed.current?.innerText || "").then(() => toast(data.ui["copied"]), () => {})}>{w.copy}</Button>
            <Button variant="quiet" size="pillSm" onClick={clear}>{w.clear}</Button>
          </div>
        </div>
      </div>
      <WritingGuide />
      </div>
      {review && <FeedbackPanel review={review} onHide={() => { checking.current = false; setReview(null); }} />}
      <div className="gold-shine flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5 text-gold-ink">
        <p className="font-semibold">{fill(w.prizeBanner)}</p>
        <Button asChild variant="gold" size="pill"><Link to="/prize">{w.prizeBannerLink} →</Link></Button>
      </div>
      {/* In a lesson the route is lab, report writer, exit poll: both ways are offered here, not only the way back to Solo explore. */}
      <nav aria-label={data.ui["sections"]} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <span className="flex flex-wrap gap-x-6">
          <Link to="/lab" className="inline-flex min-h-11 items-center text-sm font-semibold text-peri-ink hover:underline">← {w.toLab}</Link>
          <Link to="/explore" className="inline-flex min-h-11 items-center text-sm font-semibold text-peri-ink hover:underline">← {w.back}</Link>
        </span>
        <Button asChild variant="go" size="pill"><Link to="/exit-poll">{w.toExit} →</Link></Button>
      </nav>
    </SidePage>
  );
}

/** What the on-device checks found: for each part, one thing done well and up to two things to try next. */
function FeedbackPanel({ review, onHide }: { review: ReportReview; onHide: () => void }) {
  const G = data.writing, F = G.feedback;
  const nameOf = (id: string) => G.sections.find((x: any) => x.id === id)?.name ?? id;
  const tone: Record<string, string> = { empty: "bg-muted text-muted-foreground", started: "bg-gold-soft text-gold-ink", solid: "bg-good-soft text-good" };
  const Tip = ({ rule, kind }: { rule: string; kind: "fix" | "good" }) => {
    const text = F.rules[rule]?.[kind];
    if (!text) return null;
    return (
      <li className="flex items-start gap-2 text-sm leading-relaxed">
        {kind === "good" ? <Check className="mt-0.5 size-4 shrink-0 text-good" aria-label={F.goodLabel} /> : <span className="mt-[0.45rem] size-1.5 shrink-0 rounded-full bg-coral" aria-label={F.fixLabel} />}
        <span className={kind === "good" ? "text-foreground/70" : ""}>{text}</span>
      </li>
    );
  };
  return (
    <section id="report-feedback" aria-live="polite" className="card-surface scroll-mt-24 space-y-5 p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="font-display-tight text-2xl font-medium">{F.heading}</h2>
          <p className="max-w-2xl text-sm text-muted-foreground">{F.intro}</p>
        </div>
        <Button variant="quiet" size="pillSm" onClick={onHide}>{F.hide}</Button>
      </div>
      <p className="kicker">{fill(F.progress, { written: review.written, total: review.total, words: review.words })}</p>
      <ol className="grid gap-3 md:grid-cols-2">
        {review.parts.map((p) => (
          <li key={p.id} className="rounded-2xl border border-border p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-semibold">{nameOf(p.id)}</h3>
              <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone[p.status]}`}>
                {p.status === "solid" ? <Check className="size-3" /> : <CircleDashed className="size-3" />}{F.status[p.status]}
              </span>
            </div>
            {p.status === "empty" ? <p className="mt-2 text-sm text-muted-foreground">{F.emptyTip}</p> : (
              <ul className="mt-2 space-y-1.5">
                {p.tips.filter((t) => t.kind === "fix").map((t) => <Tip key={t.rule} {...t} />)}
                {p.tips.filter((t) => t.kind === "good").map((t) => <Tip key={t.rule} {...t} />)}
              </ul>
            )}
          </li>
        ))}
      </ol>
      {review.overall.length > 0 && (
        <div className="rounded-2xl border border-peri/25 bg-peri-soft/50 p-4">
          <p className="kicker">{F.overallHeading}</p>
          <ul className="mt-2 space-y-1.5">{review.overall.map((t) => <Tip key={t.rule} {...t} />)}</ul>
        </div>
      )}
      <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground"><ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />{F.note}</p>
      <p className="text-xs text-muted-foreground">{F.sources}</p>
    </section>
  );
}

/** Faded help: lots of tips and a sentence starter, then a tip and a question, then questions only. */
function WritingGuide() {
  const G = data.writing;
  const [lv, setLv] = useState(0);
  useEffect(() => setLv(store.get<number>("writeLevel") ?? 0), []);
  const pick = (v: string) => { const n = Number(v); setLv(n); store.set("writeLevel", n); };
  return (
    <aside className="card-surface h-fit space-y-4 p-5 lg:sticky lg:top-24">
      <div className="space-y-1">
        <p className="kicker">{G.heading}</p>
        <p className="text-sm text-muted-foreground">{G.intro}</p>
      </div>
      <Segmented label={G.heading} options={G.levels.map((l: string, i: number) => ({ id: String(i), label: l }))} value={String(lv)} onChange={pick} className="w-full" />
      <div className="divide-y divide-border rounded-xl border border-border">
        {G.sections.map((x: any) => (
          <details key={x.id} className="group px-3 py-2.5 open:bg-surface/60">
            <summary className="cursor-pointer list-none font-semibold marker:hidden [&::-webkit-details-marker]:hidden">
              <span className="flex items-center justify-between gap-2">{x.name}<span aria-hidden className="text-muted-foreground transition-transform group-open:rotate-45">+</span></span>
            </summary>
            <div className="mt-2 space-y-2 text-sm leading-relaxed">
              {lv === 0 && (
                <>
                  {x.easy.learned && <p className="text-muted-foreground">{x.easy.learned}</p>}
                  <ul className="list-disc space-y-1 pl-5">{x.easy.tips.map((t: string) => <li key={t}>{t}</li>)}</ul>
                  {x.easy.starter && <p className="flex gap-2 text-muted-foreground"><PenLine className="mt-0.5 size-4 shrink-0" /><em>{x.easy.starter}</em></p>}
                </>
              )}
              {lv === 1 && (
                <>
                  <p>{x.medium.tip}</p>
                  <p className="flex gap-2 text-peri-ink"><HelpCircle className="mt-0.5 size-4 shrink-0" />{x.medium.question}</p>
                </>
              )}
              {lv === 2 && (
                <ul className="space-y-1">{x.hard.questions.map((q: string) => <li key={q} className="flex gap-2 text-peri-ink"><HelpCircle className="mt-0.5 size-4 shrink-0" />{q}</li>)}</ul>
              )}
            </div>
          </details>
        ))}
      </div>
      <div className="space-y-2">
        <p className="kicker">{G.styleHeading}</p>
        <Ticks items={G.style} />
      </div>
      <p className="text-xs text-muted-foreground">{G.sources}</p>
    </aside>
  );
}
