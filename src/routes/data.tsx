import { createFileRoute, Link } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { BrainG, CortexSlab, Nucleus, NucleusGradient } from "@/components/unravel/illustrations";
import { GlossaryScope, Rich } from "@/components/unravel/Rich";
import { ChapterOpener, ChapterPager, PageWrap } from "@/components/unravel/Shell";
import { data, donorUnit, fill } from "@/lib/unravel/data";
import { useReducedMotion } from "@/lib/unravel/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/data")({
  head: () => ({
    meta: [
      { title: "Where the data comes from — Unravel" },
      { name: "description", content: "From brain donation to one dot on a chart: how the SEA-AD middle temporal gyrus data was made." },
      { property: "og:title", content: "Where the data comes from — Unravel" },
      { property: "og:description", content: "Follow the donor journey behind every dot in the lab." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DataJourney,
});

/* Six scenes, drawn in code: donors, grading, the sample, single nuclei, counting mRNA, one dot per donor. */
function Scene({ step }: { step: number }) {
  const uid = useId();
  const reduced = useReducedMotion();
  const labels = data.video.brainLabels;
  const order: string[] = data.groupings.find((g) => g.id === "adnc")!.order;
  const byLevel = order.map((o) => data.donors.filter((d) => d.adnc === o).length);
  const total = data.donors.length;
  const genes: string[] = data.video.sceneLabels?.genes ?? [];
  const copies = [3, 2, 1];
  const geneColour = ["var(--coral)", "var(--go)", "var(--cell-sst)"];
  const sp = { type: "spring" as const, stiffness: 170, damping: 20 };
  const levelColour = (i: number) => `color-mix(in oklab, var(--peri) ${100 - i * 33}%, var(--coral))`;
  const nuclei = Array.from({ length: 44 }, (_, i) => {
    const col = i % 8, row = Math.floor(i / 8);
    return { x: 176 + col * 29 + (row % 2) * 13 + ((i * 37) % 9) - 4, y: 44 + row * 34 + ((i * 53) % 11) - 5, r: 8 + ((i * 7) % 4), hit: (i * 5) % 7 === 0 };
  });
  const lens = { cx: 330, cy: 108, r: 76 };
  return (
    <svg viewBox="0 0 420 260" className="h-full w-full" role="img" aria-label={data.dataSteps[step]?.alt}>
      <defs>
        <NucleusGradient id={`${uid}-n`} />
        <NucleusGradient id={`${uid}-h`} colour="var(--coral)" />
        <clipPath id={`${uid}-lens`}><circle cx={lens.cx} cy={lens.cy} r={lens.r - 3} /></clipPath>
        <clipPath id={`${uid}-block`}><rect x={22} y={66} width={112} height={128} rx={14} /></clipPath>
      </defs>

      {step === 0 && (
        <g>
          <g transform="translate(-14 26) scale(0.66)"><BrainG /></g>
          {data.donors.map((d, i) => (
            <motion.circle key={d.id} cx={292 + (i % 7) * 17} cy={32 + Math.floor(i / 7) * 17} r={5.6} fill="var(--peri)" initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 0.85 }} transition={{ ...sp, delay: reduced ? 0 : 0.5 + i * 0.012 }} style={{ transformOrigin: `${292 + (i % 7) * 17}px ${32 + Math.floor(i / 7) * 17}px` }} />
          ))}
          <text x={343} y={246} textAnchor="middle" fontFamily="var(--font-mono)" fontSize={11} letterSpacing={1.2} fill="var(--muted-foreground)">{`${total} ${donorUnit()}`.toUpperCase()}</text>
        </g>
      )}

      {step === 1 && (
        <g>
          {order.map((o, i) => {
            const x0 = 38 + i * 94;
            return (
              <g key={o}>
                <rect x={x0 - 8} y={30} width={72} height={186} rx={12} fill="var(--card)" stroke="var(--border)" />
                {Array.from({ length: byLevel[i]! }, (_, k) => {
                  const cx = x0 + 7 + (k % 4) * 14, cy = 204 - Math.floor(k / 4) * 14;
                  return <motion.circle key={k} cx={cx} cy={cy} r={5.4} fill={levelColour(i)} initial={{ opacity: 0, y: -18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduced ? 0 : 0.35, delay: reduced ? 0 : i * 0.25 + k * 0.018 }} />;
                })}
                <motion.text x={x0 + 28} y={48} textAnchor="middle" fontSize={15} fontWeight={700} fill="var(--foreground)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: reduced ? 0 : 0.3 + i * 0.25 }}>{byLevel[i]}</motion.text>
                <text x={x0 + 28} y={238} textAnchor="middle" fontSize={11.5} fontWeight={600} fill="var(--foreground)">{o}</text>
              </g>
            );
          })}
        </g>
      )}

      {step === 2 && (
        <g>
          <g transform="translate(-14 26) scale(0.66)"><BrainG mark="mtg" /></g>
          <path d="M70 196 L52 226" stroke="var(--coral)" strokeOpacity={0.7} strokeWidth={1.4} />
          <text x={20} y={242} fontSize={12} fontWeight={600} fill="var(--coral-ink)">{labels.lobe}</text>
          {/* a lens over the sample: the layers of the cortex */}
          <motion.g initial={{ opacity: 0, scale: reduced ? 1 : 0.7 }} animate={{ opacity: 1, scale: 1 }} transition={{ ...sp, delay: reduced ? 0 : 1.1 }} style={{ transformOrigin: `${lens.cx}px ${lens.cy}px` }}>
            <path d={`M124 150 L${lens.cx - 62} ${lens.cy - 54} M124 164 L${lens.cx - 50} ${lens.cy + 64}`} stroke="var(--coral)" strokeOpacity={0.6} strokeWidth={1.4} strokeDasharray="3 4" />
            <circle cx={lens.cx} cy={lens.cy} r={lens.r} fill="var(--card)" stroke="var(--coral)" strokeWidth={3} />
            <g clipPath={`url(#${uid}-lens)`}><CortexSlab x={lens.cx - lens.r} y={lens.cy - lens.r} w={lens.r * 2} h={lens.r * 2} /></g>
            <circle cx={lens.cx} cy={lens.cy} r={lens.r} fill="none" stroke="var(--card)" strokeOpacity={0.6} strokeWidth={1} />
          </motion.g>
          <circle cx={124} cy={157} r={8} fill="none" stroke="var(--coral-ink)" strokeWidth={2.2} />
          <rect x={240} y={206} width={176} height={30} rx={8} fill="var(--card)" stroke="var(--coral)" strokeWidth={1.6} />
          <text x={328} y={225} textAnchor="middle" fontSize={11} fontWeight={700} fill="var(--foreground)">{labels.sample}</text>
        </g>
      )}

      {step === 3 && (
        <g>
          <motion.g initial={{ opacity: 1 }} animate={{ opacity: 0.55 }} transition={{ duration: reduced ? 0 : 1.2, delay: 0.4 }}>
            <g clipPath={`url(#${uid}-block)`}><CortexSlab x={22} y={66} w={112} h={128} seed={9} /></g>
            <rect x={22} y={66} width={112} height={128} rx={14} fill="none" stroke="var(--peri)" strokeWidth={2} />
          </motion.g>
          <path d="M140 130 h18 m-6 -6 l6 6 l-6 6" fill="none" stroke="var(--muted-foreground)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          {nuclei.map((n, i) => (
            <motion.g key={i} initial={{ x: 78 - n.x, y: 130 - n.y, opacity: 0, scale: 0.4 }} animate={{ x: 0, y: 0, opacity: 1, scale: 1 }} transition={{ ...sp, delay: reduced ? 0 : 0.3 + i * 0.02 }} style={{ transformOrigin: `${n.x}px ${n.y}px` }}>
              <Nucleus cx={n.x} cy={n.y} r={n.r} gid={`${uid}-${n.hit ? "h" : "n"}`} colour={n.hit ? "var(--coral)" : "var(--peri)"} />
            </motion.g>
          ))}
        </g>
      )}

      {step === 4 && (
        <g>
          {/* one nucleus, opened up: a double membrane around tangled DNA, with mRNA copies leaving it */}
          <motion.g initial={{ scale: reduced ? 1 : 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={sp} style={{ transformOrigin: "128px 130px" }}>
            <circle cx={128} cy={130} r={92} fill={`url(#${uid}-n)`} stroke="var(--peri)" strokeWidth={2.5} strokeDasharray="34 5" strokeLinecap="round" />
            <circle cx={128} cy={130} r={84} fill="none" stroke="var(--peri)" strokeOpacity={0.45} strokeWidth={1.4} strokeDasharray="34 5" />
            <path d="M84 116 C 70 96, 104 74, 122 90 C 140 106, 108 122, 126 136 C 144 150, 172 120, 160 100 C 150 84, 184 86, 184 112 C 184 138, 150 152, 164 170 C 172 182, 132 196, 112 180 C 92 164, 122 150, 100 146 C 82 142, 72 168, 84 176" fill="none" stroke="var(--peri)" strokeOpacity={0.35} strokeWidth={5} strokeLinecap="round" />
            <circle cx={150} cy={152} r={13} fill="var(--peri)" fillOpacity={0.35} />
          </motion.g>
          {copies.flatMap((n, row) =>
            Array.from({ length: n }, (_, k) => {
              const x = 74 + k * 36 + row * 6, y = 96 + row * 34;
              return <motion.path key={`${row}-${k}`} d={`M${x} ${y} q 5 -7 10 0 t 10 0 t 10 0`} fill="none" stroke={geneColour[row]} strokeWidth={3.2} strokeLinecap="round" initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 1 }} transition={{ duration: reduced ? 0 : 0.5, delay: reduced ? 0 : 0.5 + (row * 3 + k) * 0.1 }} />;
            }),
          )}
          {genes.map((g, r) => (
            <motion.g key={g} initial={{ opacity: 0, x: reduced ? 0 : -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: reduced ? 0 : 1.3 + r * 0.18 }}>
              <rect x={246} y={62 + r * 50} width={160} height={40} rx={10} fill="var(--card)" stroke="var(--border)" />
              <text x={258} y={87 + r * 50} fontSize={11.5} fontWeight={600} fill="var(--foreground)">{g}</text>
              <text x={398} y={73 + r * 50} textAnchor="end" fontFamily="var(--font-mono)" fontSize={10} fill="var(--muted-foreground)">{copies[r]}</text>
              <rect x={308} y={77 + r * 50} width={86} height={10} rx={5} fill="var(--muted)" />
              <motion.rect x={308} y={77 + r * 50} height={10} rx={5} fill={geneColour[r]} initial={{ width: 0 }} animate={{ width: (copies[r]! / 3) * 78 }} transition={{ duration: reduced ? 0 : 0.7, delay: reduced ? 0 : 1.5 + r * 0.18 }} />
            </motion.g>
          ))}
        </g>
      )}

      {step === 5 && (
        <g>
          <rect x={236} y={28} width={170} height={204} rx={14} fill="var(--card)" stroke="var(--border)" />
          <line x1={262} y1={48} x2={262} y2={208} stroke="var(--foreground)" strokeOpacity={0.35} strokeWidth={1.5} />
          <line x1={262} y1={208} x2={392} y2={208} stroke="var(--foreground)" strokeOpacity={0.35} strokeWidth={1.5} />
          {[[292, 120], [300, 176], [286, 148], [352, 104], [362, 150], [372, 122], [348, 132]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={5.5} fill="var(--peri)" fillOpacity={0.4} />)}
          {nuclei.slice(0, 18).map((n, i) => {
            const x = 36 + (i % 6) * 30, y = 74 + Math.floor(i / 6) * 38;
            return (
              <motion.g key={i} initial={{ x: 0, y: 0, opacity: 1 }} animate={{ x: 110 - x, y: 130 - y, opacity: 0 }} transition={{ duration: reduced ? 0 : 0.9, delay: reduced ? 0 : 0.2 + i * 0.03, ease: [0.65, 0, 0.35, 1] }}>
                <Nucleus cx={x} cy={y} r={9} gid={`${uid}-n`} />
              </motion.g>
            );
          })}
          <motion.circle r={11} fill="var(--coral)" stroke="var(--card)" strokeWidth={2} initial={{ cx: 110, cy: 130, opacity: 0, scale: 0.3 }} animate={{ cx: [110, 110, 322], cy: [130, 130, 146], opacity: [0, 1, 1], scale: [0.3, 1.25, 1] }} transition={{ duration: reduced ? 0 : 1.8, times: [0, 0.5, 1], delay: reduced ? 0 : 0.7 }} />
        </g>
      )}
    </svg>
  );
}

function DataJourney() {
  const steps = data.dataSteps;
  const v = data.video;
  const [k, setK] = useState(0);
  const reduced = useReducedMotion();
  const last = k === steps.length - 1;
  return (
    <div>
      <ChapterOpener id="video" heading={v.heading} />
      <PageWrap className="mt-12">
        <div className="card-surface overflow-hidden">
          <div className="grid lg:grid-cols-[1.25fr_1fr]">
            <div className="dot-grid relative aspect-[420/260] border-b border-border bg-surface lg:aspect-auto lg:min-h-[440px] lg:border-b-0 lg:border-r">
              <AnimatePresence mode="wait">
                <motion.div key={k} className="absolute inset-0 p-6 sm:p-10" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : 0.25 }}>
                  <Scene step={k} />
                </motion.div>
              </AnimatePresence>
            </div>
            <div className="flex flex-col p-6 sm:p-10">
              <ol className="flex gap-1.5" aria-hidden>
                {steps.map((_, i) => (
                  <li key={i} className={cn("h-1.5 flex-1 rounded-full transition-colors duration-300", i <= k ? "bg-coral" : "bg-muted")} />
                ))}
              </ol>
              <p className="kicker mt-6">{fill(v.stepLabel, { n: k + 1, total: steps.length })}</p>
              <div className="relative mt-3 min-h-[9rem] flex-1">
                <AnimatePresence mode="wait">
                  <motion.div key={k} initial={{ opacity: 0, y: reduced ? 0 : 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reduced ? 0 : -6 }} transition={{ duration: 0.3 }}>
                    <GlossaryScope>
                      <Rich as="p" text={steps[k]!.caption} className="font-display-tight text-[clamp(1.4rem,2.6vw,2rem)] font-normal leading-snug" />
                    </GlossaryScope>
                  </motion.div>
                </AnimatePresence>
              </div>
              <div className="mt-8 flex items-center justify-between gap-3">
                <button type="button" onClick={() => setK((x) => Math.max(0, x - 1))} disabled={k === 0} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-peri-ink hover:underline disabled:invisible">
                  <ArrowLeft className="size-4" /> {data.poll.backLabel}
                </button>
                {last ? (
                  <Button asChild variant="go" size="pill">
                    <Link to="/lab">
                      {v.nextLabel} <ArrowRight className="size-4" />
                    </Link>
                  </Button>
                ) : (
                  <Button variant="go" size="pill" onClick={() => setK((x) => x + 1)}>
                    {v.nextLabel} <ArrowRight className="size-4" />
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
        <p className="mt-4 text-sm text-muted-foreground">{fill(v.footnote)}</p>
      </PageWrap>
      {!last && <ChapterPager id="video" />}
    </div>
  );
}
