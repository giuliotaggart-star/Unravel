import { motion } from "framer-motion";
import { CellG } from "@/components/unravel/illustrations";
import { cellColourVar, LUI } from "@/lib/unravel/data";
import type { LabStats } from "@/lib/unravel/stats";
import { useReducedMotion } from "@/lib/unravel/store";
import type { CaseStudy } from "@/lib/unravel/types";

/** Step 1: the cell type in its place, drawn among its neighbours in the layers of the cortex. */
export function IntroVisual({ cs }: { cs: CaseStudy }) {
  const cell = cs.views[0]!.cellType;
  const col = cellColourVar(cell);
  const grey = "var(--muted-foreground)";
  const place = (x: number, y: number, k: number) => `translate(${x} ${y}) scale(${k})`;
  return (
    <svg viewBox="0 0 440 280" className="h-full w-full" role="img" aria-label={cs.plainTitle}>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <rect key={i} x={0} y={i * 46 + 2} width={440} height={45} fill="var(--peri)" fillOpacity={i % 2 ? 0.03 : 0.065} rx={6} />
      ))}
      {cs.id === "sst" && (
        <>
          {([[70, 150, 0.8], [176, 196, 0.85], [286, 148, 0.8], [384, 206, 0.8], [228, 96, 0.7]] as const).map(([x, y, k], i) => (
            <g key={i} transform={place(x, y, k)}><CellG kind="pyramidal" colour={grey} seed={i + 40} dim axon={false} /></g>
          ))}
          {([[122, 116, 62], [232, 180, -40], [338, 110, 118], [46, 224, 20]] as const).map(([x, y, rot], i) => (
            <g key={i} transform={`${place(x, y, 0.95)} rotate(${rot})`}><CellG kind="interneuron" colour={col} seed={i + 3} delay={i * 0.15} /></g>
          ))}
        </>
      )}
      {cs.id === "microglia" && (
        <>
          {([[64, 96, 0.75], [170, 70, 0.75], [300, 92, 0.75], [396, 150, 0.75], [110, 214, 0.75], [250, 226, 0.75]] as const).map(([x, y, k], i) => (
            <g key={i} transform={place(x, y, k)}><CellG kind="pyramidal" colour={grey} seed={i + 50} dim axon={false} /></g>
          ))}
          {[[176, 156], [330, 196]].map(([x, y], i) => (
            <g key={i}>
              <circle cx={x} cy={y} r={20} fill="var(--foreground)" fillOpacity={0.07} />
              <circle cx={x} cy={y} r={13} fill="var(--foreground)" fillOpacity={0.16} />
              {Array.from({ length: 12 }, (_, j) => {
                const a = (j * 137.5 * Math.PI) / 180;
                return <line key={j} x1={x!} y1={y!} x2={x! + Math.cos(a) * (8 + (j % 4) * 2.5)} y2={y! + Math.sin(a) * (8 + (j % 4) * 2.5)} stroke="var(--foreground)" strokeOpacity={0.3} strokeWidth={1.2} strokeLinecap="round" />;
              })}
            </g>
          ))}
          {([[142, 132], [212, 150], [168, 192], [300, 172], [356, 220], [366, 168], [60, 166], [258, 60]] as const).map(([x, y], i) => (
            <g key={i} transform={place(x, y, 0.72)}><CellG kind="microglia" colour={col} seed={i + 7} delay={i * 0.08} /></g>
          ))}
        </>
      )}
      {cs.id === "layers" && (
        <>
          {([[90, 214, 0.9], [214, 236, 0.9], [330, 218, 0.9], [150, 184, 0.75]] as const).map(([x, y, k], i) => (
            <g key={i} transform={place(x, y, k)}><CellG kind="pyramidal" colour={grey} seed={i + 60} dim axon={false} /></g>
          ))}
          {([[56, 98], [150, 88], [246, 104], [338, 92]] as const).map(([x, y], i) => (
            <g key={i}>
              <path d={`M${x} ${y + 10} C ${x} ${y + 34}, ${x + 30} ${y + 44}, ${x + 70} ${y + 40} S ${Math.min(430, x + 170)} ${y + 24}, 436 ${y + 30 + i * 6}`} fill="none" stroke={col} strokeOpacity={0.55} strokeWidth={1.6} strokeLinecap="round" />
              <g transform={place(x, y, 0.82)}><CellG kind="pyramidal" colour={col} seed={i + 12} delay={i * 0.12} axon={false} /></g>
            </g>
          ))}
          <path d="M428 122 l8 6 l-8 6 M428 134 l8 6 l-8 6" fill="none" stroke={col} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
    </svg>
  );
}

/** Step 3: Donors → Tissue → Nuclei → One value per donor. */
function Arrow({ dir }: { dir: "up" | "down" | "same" | null }) {
  if (!dir) return <span className="block size-7 rounded-md border border-dashed border-border" />;
  const [x1, y1, x2, y2] = dir === "up" ? [6, 21, 22, 7] : dir === "down" ? [6, 7, 22, 21] : [5, 14, 23, 14];
  const a = Math.atan2(y2 - y1, x2 - x1), hd = 7;
  const p = (k: number) => `${(x2 - hd * Math.cos(a + k)).toFixed(1)} ${(y2 - hd * Math.sin(a + k)).toFixed(1)}`;
  return (
    <motion.svg key={dir} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} viewBox="0 0 28 28" width={28} height={28} aria-hidden>
      <path d={`M${x1} ${y1} L${x2} ${y2} M${p(0.55)} L${x2} ${y2} L${p(-0.55)}`} fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
    </motion.svg>
  );
}

/** What you predicted and what was observed: two small glyph boxes above the plot, never arrows over the data. */

/** Methods: how the rank test works, on made-up numbers so the real result stays hidden until Results. */
export function StatsIllustration() {
  const reduced = useReducedMotion();
  const M = LUI().methods;
  const steps: string[] = M.illustrationSteps;
  const groups: string[] = M.illustrationGroups;
  const A = [5, 7, 8, 10, 11, 12], B = [1, 2, 3, 4, 6, 9];
  // Dots start clear of the "GROUP B" label on the left (it ends near x = 100).
  const x = (v: number) => 132 + (v - 1) * 56;
  const part = (i: number) => ({ initial: { opacity: 0, y: reduced ? 0 : 8 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.5, delay: reduced ? 0 : i * 0.8 } });
  const mono = { fontFamily: "var(--font-mono)", letterSpacing: 1 } as const;
  const head = (y: number, t: string | undefined) => <text x={20} y={y} fontSize={21} fontWeight={600} fill="var(--foreground)">{t}</text>;
  const med = (vals: number[]) => { const v = [...vals].sort((p, q) => p - q); return (v[2]! + v[3]!) / 2; };
  const row = (vals: number[], y: number, fill: string, name: string | undefined) => (
    <g>
      <text x={20} y={y + 5} fontSize={17} {...mono} fill="var(--muted-foreground)">{String(name ?? "").toUpperCase()}</text>
      <line x1={x(1) - 20} x2={x(12) + 20} y1={y} y2={y} stroke="var(--border)" strokeWidth={2} />
      {vals.map((v) => <circle key={v} cx={x(v)} cy={y} r={10} fill={fill} />)}
      <line x1={x(med(vals))} x2={x(med(vals))} y1={y - 20} y2={y + 20} stroke="var(--foreground)" strokeWidth={3} />
    </g>
  );
  return (
    <svg viewBox="0 0 830 420" className="h-full w-full" role="img" aria-label={[M.illustration, ...steps].join(". ")}>
      <text x={20} y={22} fontSize={16} {...mono} fill="var(--muted-foreground)">{String(M.illustration ?? "").toUpperCase()}</text>
      <motion.g {...part(0)}>
        {head(60, steps[0])}
        {row(A, 100, "var(--peri)", groups[0])}
        {row(B, 150, "var(--coral)", groups[1])}
      </motion.g>
      <motion.g {...part(1)}>
        {head(215, steps[1])}
        <line x1={x(1) - 20} x2={x(12) + 20} y1={255} y2={255} stroke="var(--border)" strokeWidth={2} />
        {Array.from({ length: 12 }, (_, k) => k + 1).map((r) => (
          <g key={r}>
            <circle cx={x(r)} cy={255} r={10} fill={A.includes(r) ? "var(--peri)" : "var(--coral)"} />
            <text x={x(r)} y={288} textAnchor="middle" fontSize={17} {...mono} fill="var(--muted-foreground)">{r}</text>
          </g>
        ))}
      </motion.g>
      <motion.g {...part(2)}>
        {head(345, steps[2])}
        <path d={`M${x(1) - 12} 365 L${x(1) - 12} 375 L${x(6) + 12} 375 L${x(6) + 12} 365`} fill="none" stroke="var(--coral)" strokeWidth={3} />
        <text x={(x(1) + x(6)) / 2} y={408} textAnchor="middle" fontSize={19} fill="var(--coral-ink)">{M.illustrationNote}</text>
      </motion.g>
    </svg>
  );
}

export function PredictionIndicator({ predicted, observed }: { predicted: "up" | "down" | "same" | null; observed: "up" | "down" | "same" | null }) {
  const ui = LUI();
  const match = predicted && observed && predicted === observed;
  const box = (label: string, dir: typeof predicted, tone: string) => (
    <div className={`flex items-center gap-3 rounded-xl border bg-card px-3 py-2 ${dir ? tone : "border-border text-muted-foreground"}`} aria-label={dir ? `${label}: ${ui.hypothesis[dir]}` : label}>
      <span className="kicker">{label}</span>
      <Arrow dir={dir} />
    </div>
  );
  return (
    <div className="flex flex-wrap items-center gap-2">
      {box(ui.arrows.predicted, predicted, "border-peri/40 text-peri-ink")}
      {box(ui.arrows.observed, observed, match ? "border-good/40 text-good" : "border-coral/40 text-coral-ink")}
    </div>
  );
}
