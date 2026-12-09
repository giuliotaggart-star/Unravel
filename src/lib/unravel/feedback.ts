/* On-device feedback for the report writer.
   A fixed set of checks, run in the browser: nothing a student writes leaves their device, and
   nothing is written for them. Each check looks for one thing university writing guides ask of a
   scientific report (see `writing.feedback.sources` in the data file). The checks can tell whether
   a part of the report is there; they cannot tell whether the science is right, and the page says so.
   Every sentence shown to the student lives in the data file under `writing.feedback.rules`. */

export interface ReportPart { id: string; text: string }
export type TipKind = "fix" | "good";
export interface Tip { rule: string; kind: TipKind }
export type PartStatus = "empty" | "started" | "solid";
export interface PartReview { id: string; words: number; status: PartStatus; tips: Tip[] }
export interface ReportReview { parts: PartReview[]; overall: Tip[]; written: number; total: number; words: number }

const RX = {
  number: /\d/,
  unit: /(\d\s?%|per ?cent|counts per million|\bcpm\b)/i,
  pValue: /\bp\s*(=|<|>|≤|≥)\s*0?[.,]\d+/i,
  donors: /\b\d+\s+(donors?|people|brains|participants)\b|\bn\s*=\s*\d+/i,
  median: /\bmedians?\b/i,
  citation: /\(\s*[A-Z][\p{L}’'-]+(\s+et al\.?|\s+(and|&)\s+[A-Z][\p{L}’'-]+)?,?\s+(19|20)\d{2}\s*\)|\bet al\.?/u,
  year: /\b(19|20)\d{2}\b/,
  hedge: /\b(suggests?|suggested|may|might|could|appears?|seems?|is linked to|are linked to|linked with|associated with|consistent with|indicates?|indicated)\b/i,
  overclaim: /\b(proves?|proved|proven|proof|definitely|certainly|undoubtedly|without doubt|100%)\b/i,
  causal: /\b(causes?|caused|leads? to|led to|results? in|because of)\b/i,
  past: /\b(was|were|compared|measured|counted|used|grouped|tested|calculated|divided|analysed|analyzed|took|came)\b/i,
  test: /mann[\s‐-―-]?whitney|\brank(ed)? test|statistical test|\bu test\b/i,
  direction: /\b(higher|lower|more|less|fewer|greater|smaller|increase[sd]?|decrease[sd]?|rises?|rose|falls?|fell|drop(s|ped)?|no differen(ce|t)|the same|rarer)\b/i,
  groups: /\b(not ad|high|low|intermediate|pathology|dementia|braak|tau stage|stages?|groups?)\b/i,
  predict: /\b(predict(s|ed)?|hypothes[ie]s(ed|e)?|expect(ed)?)\b/i,
  aim: /\b(aim(s|ed)?|asks? whether|asked whether|tests? whether|tested whether|investigat\w+|to find out)\b/i,
  gap: /\b(less is known|not (yet )?(been )?(known|clear|tested|checked)|unclear|unknown|has not been|have not been|remains|open question|however|but)\b/i,
  limit: /\b(limit(ation)?s?|however|only one|small|cannot|can not|could not|one region|after death|post[- ]?mortem|snapshot|older|age|confound\w*|by chance|overlap\w*)\b/i,
  next: /\b(next step|next|future|further|follow[- ]up|would be to|should test|more donors|another region|new data|repeat\w*)\b/i,
  verdict: /\b(support(s|ed)?|did not support|does not support|not supported|contradict(s|ed)?|consistent|reject(s|ed)?|cannot reject|as predicted|unexpected)\b/i,
  interpret: /\b(because|this means|which means|suggests?|therefore|probably|this shows that|due to|this proves)\b/i,
  figure: /\b(figure|fig\.?|chart|plot|graph|table)\s*\d*/i,
  oneValue: /\b(each donor|per donor|one value|counted once|one data point)\b/i,
  starter: /…|\.\.\./,
  link: /https?:\/\/|doi|\bjournal\b|nature|lancet|neuroscience/i,
  subject: /\b(neurons?|microglia|astrocytes?|oligodendrocytes?|sst|l2\/3|l5|cells?|trem2|apoe|gad1|mbp|c1qa|gene|share)\b/i,
  disease: /\b(alzheimer|dementia|pathology|donors?)\b/i,
};

export const wordCount = (t: string) => (t.trim() ? t.trim().split(/\s+/).length : 0);
const sentences = (t: string) => t.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter((s) => wordCount(s) > 0);

type Check = { rule: string; ok: (t: string, all: string) => boolean; praise?: boolean; min?: number };
/* In each part the checks run in order, most important first. `min` skips a check until the part is long enough to judge. */
const CHECKS: Record<string, Check[]> = {
  title: [
    { rule: "title.subject", ok: (t) => RX.subject.test(t) && RX.disease.test(t), praise: true },
    { rule: "title.short", ok: (t) => wordCount(t) <= 18 },
    { rule: "title.statement", ok: (t) => !/\?/.test(t) },
  ],
  abstract: [
    { rule: "abstract.result", ok: (t) => RX.number.test(t), praise: true },
    { rule: "abstract.length", ok: (t) => wordCount(t) >= 40 && wordCount(t) <= 160 },
    { rule: "abstract.aim", ok: (t) => RX.aim.test(t) || RX.predict.test(t) },
    { rule: "abstract.conclusion", ok: (t) => RX.hedge.test(t) || RX.verdict.test(t), min: 40 },
  ],
  introduction: [
    { rule: "intro.source", ok: (t) => RX.citation.test(t), praise: true },
    { rule: "intro.gap", ok: (t) => RX.gap.test(t), min: 25 },
    { rule: "intro.question", ok: (t) => RX.aim.test(t) || RX.predict.test(t) || /\?/.test(t), min: 25 },
    { rule: "intro.topic", ok: (t) => RX.disease.test(t) && RX.subject.test(t) },
  ],
  aims: [
    { rule: "aims.direction", ok: (t) => RX.direction.test(t), praise: true },
    { rule: "aims.groups", ok: (t) => RX.groups.test(t) },
    { rule: "aims.predict", ok: (t) => RX.predict.test(t) || RX.aim.test(t) },
  ],
  methods: [
    { rule: "methods.donors", ok: (t) => RX.donors.test(t), praise: true },
    { rule: "methods.test", ok: (t) => RX.test.test(t) },
    { rule: "methods.past", ok: (t) => RX.past.test(t) },
    { rule: "methods.oneValue", ok: (t) => RX.oneValue.test(t), min: 30 },
  ],
  results: [
    { rule: "results.numbers", ok: (t) => RX.median.test(t) && RX.number.test(t), praise: true },
    { rule: "results.units", ok: (t) => RX.unit.test(t) },
    { rule: "results.p", ok: (t) => RX.pValue.test(t) },
    { rule: "results.n", ok: (t, all) => RX.donors.test(t) || RX.donors.test(all) },
    { rule: "results.noMeaning", ok: (t) => !RX.interpret.test(t) },
    { rule: "results.figure", ok: (t) => RX.figure.test(t), min: 30 },
  ],
  discussion: [
    { rule: "discussion.verdict", ok: (t) => RX.verdict.test(t), praise: true },
    { rule: "discussion.limit", ok: (t) => RX.limit.test(t) },
    { rule: "discussion.careful", ok: (t) => !RX.overclaim.test(t) && RX.hedge.test(t) },
    { rule: "discussion.next", ok: (t) => RX.next.test(t), min: 30 },
    { rule: "discussion.cause", ok: (t) => !RX.causal.test(t) || RX.hedge.test(t), min: 30 },
  ],
  references: [
    { rule: "references.complete", ok: (t) => RX.year.test(t) && RX.link.test(t), praise: true },
    { rule: "references.matched", ok: (t, all) => citedNames(all).every((n) => t.toLowerCase().includes(n)) },
  ],
};

/** Surnames cited in the text as (Name 2024), (Name et al. 2024) or (Name and Other 2016). */
export function citedNames(all: string): string[] {
  const out = new Set<string>();
  for (const m of all.matchAll(/\(\s*([A-Z][\p{L}’'-]+)(?:\s+et al\.?|\s+(?:and|&)\s+[A-Z][\p{L}’'-]+)?,?\s+(?:19|20)\d{2}\s*\)/gu)) out.add(m[1]!.toLowerCase());
  return [...out];
}

/** Review one part: at most `maxFix` things to change, plus one thing done well. */
export function reviewPart(id: string, text: string, all: string, maxFix = 2): PartReview {
  const words = wordCount(text);
  if (!words) return { id, words: 0, status: "empty", tips: [] };
  const checks = (CHECKS[id] ?? []).filter((c) => words >= (c.min ?? 0));
  const failed = checks.filter((c) => !c.ok(text, all));
  const tips: Tip[] = failed.slice(0, maxFix).map((c) => ({ rule: c.rule, kind: "fix" as const }));
  if (RX.starter.test(text) && tips.length < maxFix + 1) tips.unshift({ rule: "any.starter", kind: "fix" });
  const praise = checks.find((c) => c.praise && c.ok(text, all));
  if (praise) tips.push({ rule: praise.rule, kind: "good" });
  return { id, words, status: failed.length || RX.starter.test(text) ? "started" : "solid", tips };
}

/** Review the whole report. `order` is the list of part ids, in the order they should appear. */
export function reviewReport(parts: ReportPart[], order: string[]): ReportReview {
  const byId = new Map(parts.map((p) => [p.id, p.text]));
  const all = parts.filter((p) => p.id !== "references").map((p) => p.text).join("\n");
  const reviews = order.map((id) => reviewPart(id, byId.get(id) ?? "", all));
  const body = parts.map((p) => p.text).join(" ");
  const overall: Tip[] = [];
  const sents = sentences(all);
  const longest = Math.max(0, ...sents.map(wordCount));
  if (RX.overclaim.test(all)) overall.push({ rule: "any.overclaim", kind: "fix" });
  if (longest > 40) overall.push({ rule: "any.longSentence", kind: "fix" });
  const loose = byId.get("untitled") ?? "";
  if (wordCount(loose) > 15) overall.push({ rule: "any.headings", kind: "fix" });
  const written = reviews.filter((r) => r.status !== "empty").length;
  if (written === order.length && !reviews.some((r) => r.status === "started") && !overall.length) overall.push({ rule: "any.complete", kind: "good" });
  return { parts: reviews, overall, written, total: order.length, words: wordCount(body) };
}

/** Split the editor's content into parts by its headings. Text above the first heading is kept as "untitled". */
export function splitByHeadings(blocks: { heading: boolean; text: string }[], names: { id: string; name: string }[]): ReportPart[] {
  const key = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");
  const lookup = new Map(names.map((n) => [key(n.name), n.id]));
  // common ways of naming a part that the guide spells slightly differently
  for (const [alias, id] of [["aims", "aims"], ["aim", "aims"], ["hypothesis", "aims"], ["aimsandhypothesis", "aims"], ["method", "methods"], ["result", "results"], ["conclusion", "discussion"], ["reference", "references"], ["background", "introduction"]] as const) if (!lookup.has(alias)) lookup.set(alias, id);
  const out: ReportPart[] = [];
  let cur: ReportPart = { id: "untitled", text: "" };
  for (const b of blocks) {
    if (b.heading) {
      if (cur.text.trim() || cur.id !== "untitled") out.push(cur);
      cur = { id: lookup.get(key(b.text)) ?? "untitled", text: "" };
    } else if (b.text.trim()) cur.text += (cur.text ? "\n" : "") + b.text.trim();
  }
  if (cur.text.trim() || cur.id !== "untitled") out.push(cur);
  // merge repeats of the same heading
  const merged = new Map<string, string>();
  for (const p of out) merged.set(p.id, [merged.get(p.id), p.text].filter(Boolean).join("\n"));
  return [...merged].map(([id, text]) => ({ id, text }));
}
