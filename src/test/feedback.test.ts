import { describe, expect, it } from "vitest";
import raw from "@/data/seaad-mtg.json";
import { citedNames, reviewPart, reviewReport, splitByHeadings, wordCount } from "@/lib/unravel/feedback";

const order = (raw as any).writing.sections.map((s: any) => s.id) as string[];
const names = (raw as any).writing.sections.map((s: any) => ({ id: s.id, name: s.name }));
const rules = (raw as any).writing.feedback.rules as Record<string, { fix?: string; good?: string }>;

const strong = {
  title: "The share of Sst neurons in donors with and without Alzheimer’s pathology",
  abstract: "Inhibitory Sst neurons help keep brain activity balanced. We tested whether the share of neurons that are Sst neurons differs between donors with no Alzheimer’s pathology and donors with high pathology, and predicted it would be lower. Comparing 9 donors with 42 donors, the median was 6.1% and 3.9% (p = 0.082). This suggests a fall that is not yet conclusive.",
  introduction: "Alzheimer’s disease involves the loss of neurons (Gabitto et al. 2024). Some networks become overactive (Palop and Mucke 2016). Less is known about whether Sst neurons are rarer where pathology is highest. This study asks whether their share falls.",
  aims: "The aim of this study was to test whether Sst neurons are a lower share of neurons in High donors than in Not AD donors. We predicted that the share would be lower in the High group.",
  methods: "Brain tissue from 84 donors was analysed. For each donor, we counted the Sst neurons and divided by all of that donor’s neurons, so each donor gave one value. The groups were compared using a Mann-Whitney U test.",
  results: "The median was 6.1% of neurons in 9 Not AD donors and 3.9% in 42 High donors (p = 0.082), as shown in Figure 1.",
  discussion: "These results do not clearly support our hypothesis. The median was lower, which suggests a fall, however the groups overlap and the Not AD group is small. A next step would be to repeat the comparison in another region.",
  references: "Gabitto, M. I. et al. (2024) Nature Neuroscience 27, 2366–2383. https://doi.org/10.1038/s41593-024-01774-5\nPalop, J. J. and Mucke, L. (2016) Nature Reviews Neuroscience 17, 777–792.",
};
const parts = (o: Record<string, string>) => Object.entries(o).map(([id, text]) => ({ id, text }));

describe("report feedback", () => {
  it("has a sentence in the data file for every rule it can raise", () => {
    const src = require("node:fs").readFileSync("src/lib/unravel/feedback.ts", "utf8") as string;
    const used = [...src.matchAll(/rule: "([a-zA-Z.]+)"/g)].map((m) => m[1]!);
    expect(used.length).toBeGreaterThan(25);
    for (const r of new Set(used)) expect(rules[r], `missing writing.feedback.rules["${r}"]`).toBeTruthy();
    for (const r of new Set(used)) expect(rules[r]!.fix || rules[r]!.good, r).toBeTruthy();
  });

  it("passes a careful report and says so", () => {
    const r = reviewReport(parts(strong), order);
    expect(r.written).toBe(order.length);
    expect(r.parts.filter((p) => p.status !== "solid").map((p) => p.id)).toEqual([]);
    expect(r.overall).toEqual([{ rule: "any.complete", kind: "good" }]);
  });

  it("asks for the missing pieces, two at a time", () => {
    const r = reviewPart("results", "The Sst neurons were lower in High donors because they died.", "");
    expect(r.status).toBe("started");
    expect(r.tips.filter((t) => t.kind === "fix").map((t) => t.rule)).toEqual(["results.numbers", "results.units"]);
  });

  it("flags overclaiming and interpretation in the wrong place", () => {
    const d = reviewPart("discussion", "This proves that Alzheimer’s causes Sst neurons to die. Our hypothesis was supported, however the sample was small.", "");
    expect(d.tips.map((t) => t.rule)).toContain("discussion.careful");
    const r = reviewPart("results", "The median was 6.1% and 3.9% of neurons in 9 and 42 donors (p = 0.08), which suggests the cells died.", "");
    expect(r.tips.map((t) => t.rule)).toContain("results.noMeaning");
  });

  it("notices an unfinished sentence starter and an empty part", () => {
    expect(reviewPart("methods", "Brain tissue from … donors was …", "").tips[0]).toEqual({ rule: "any.starter", kind: "fix" });
    expect(reviewPart("methods", "   ", "").status).toBe("empty");
  });

  it("checks that every source cited in the text is in the reference list", () => {
    expect(citedNames("known (Gabitto et al. 2024) and (Palop and Mucke 2016).")).toEqual(["gabitto", "palop"]);
    const r = reviewReport(parts({ ...strong, references: "Gabitto, M. I. et al. (2024) Nature Neuroscience 27, 2366–2383." }), order);
    expect(r.parts.find((p) => p.id === "references")!.tips.map((t) => t.rule)).toContain("references.matched");
  });

  it("splits the editor's content by its headings", () => {
    const blocks = [
      { heading: false, text: "notes to self" },
      { heading: true, text: "Introduction" }, { heading: false, text: "Alzheimer’s disease is common." },
      { heading: true, text: "Aim and hypothesis" }, { heading: false, text: "We predicted lower." },
      { heading: true, text: "Conclusion" }, { heading: false, text: "It may be lower." },
    ];
    const got = splitByHeadings(blocks, names);
    expect(got.map((p) => p.id)).toEqual(["untitled", "introduction", "aims", "discussion"]);
    expect(wordCount(got[1]!.text)).toBe(4);
  });
});
