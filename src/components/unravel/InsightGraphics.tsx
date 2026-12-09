import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useId, useState } from "react";
import { CellG, CellPortrait } from "@/components/unravel/illustrations";
import { cellColourVar, cellOf, label } from "@/lib/unravel/data";
import { useReducedMotion } from "@/lib/unravel/store";
import { cn } from "@/lib/utils";

export function Segmented<T extends string>({ options, value, onChange, label, className, disabled }: { options: { id: T; label: string }[]; value: T | null | undefined; onChange: (v: T) => void; label?: string; className?: string; disabled?: boolean }) {
  const uid = useId();
  return (
    <div role="radiogroup" aria-label={label} className={cn("inline-flex flex-wrap gap-1 rounded-full border border-border bg-muted/60 p-1", disabled && "opacity-70", className)}>
      {options.map((o) => {
        const on = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={disabled}
            onClick={() => onChange(o.id)}
            className={cn(
              "relative rounded-full px-4 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed",
              on ? "text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {on && <motion.span layoutId={`seg-${uid}`} className="absolute inset-0 rounded-full bg-card shadow-card ring-1 ring-border" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* 1 · dementia is a ring of symptoms holding several diseases */
export function GfxSymptoms({ g }: { g: any }) {
  const [hi, setHi] = useState<number | null>(0);
  const discs: { name: string; line: string }[] = g.discs;
  const pos = [
    { cx: 168, cy: 178, r: 84 },
    { cx: 300, cy: 128, r: 40 },
    { cx: 306, cy: 222, r: 36 },
    { cx: 214, cy: 66, r: 30 },
  ];
  const fills = ["var(--coral)", "var(--peri)", "var(--cell-sst)", "var(--cell-l5-it)"];
  return (
    <div className="grid items-center gap-6 md:grid-cols-[1.1fr_1fr]">
      <svg viewBox="0 0 420 340" className="w-full" role="img" aria-label={g.ringLabel}>
        <circle cx={220} cy={170} r={158} fill="var(--surface)" stroke="var(--foreground)" strokeOpacity={0.25} strokeWidth={2} strokeDasharray="3 7" strokeLinecap="round" />
        <text x={220} y={332} textAnchor="middle" fontFamily="var(--font-mono)" fontSize={11} letterSpacing={1.4} fill="var(--muted-foreground)">{String(g.ringLabel).toUpperCase()}</text>
        {pos.map((p, i) => (
          <motion.g key={i} onMouseEnter={() => setHi(i)} onFocus={() => setHi(i)} tabIndex={0} style={{ cursor: "pointer", outline: "none" }} initial={{ scale: 0.6, opacity: 0 }} whileInView={{ scale: 1, opacity: 1 }} viewport={{ once: true }} transition={{ delay: 0.1 + i * 0.12, type: "spring", stiffness: 200, damping: 18 }}>
            <circle cx={p.cx} cy={p.cy} r={p.r} style={{ fill: fills[i] }} fillOpacity={hi === i ? 0.95 : 0.32} stroke={fills[i]} strokeWidth={2} className="transition-[fill-opacity] duration-300" />
            {i === 0 && (
              <text x={p.cx} y={p.cy + 5} textAnchor="middle" fontSize={14} fontWeight={700} fill={hi === 0 ? "var(--card)" : "var(--foreground)"}>
                {discs[0]?.name.split(" ")[0]}
              </text>
            )}
          </motion.g>
        ))}
      </svg>
      <div className="space-y-2">
        <ul className="space-y-2">
          {discs.map((d, i) => (
            <li key={d.name}>
              <button type="button" onMouseEnter={() => setHi(i)} onFocus={() => setHi(i)} onClick={() => setHi(i)} className={cn("flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-all", hi === i ? "border-border bg-card shadow-card" : "border-transparent hover:bg-card/60")}>
                <span className="mt-1.5 size-3 shrink-0 rounded-full" style={{ background: fills[i] }} />
                <span>
                  <span className="block font-semibold">{d.name}</span>
                  <span className="block text-sm text-muted-foreground">{d.line}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p className="kicker pt-2">{g.note}</p>
      </div>
    </div>
  );
}

/* 2 · as the pathology level rises, links fade, neurons dim, plaques and tangles build up and immune cells gather */
const NEURONS = [[62, 78], [150, 52], [250, 86], [342, 58], [92, 176], [202, 158], [312, 176], [142, 258], [262, 256], [372, 244]] as const;
const LINKS = [[0, 1], [1, 2], [2, 3], [0, 4], [1, 5], [2, 5], [3, 6], [4, 5], [5, 6], [4, 7], [5, 7], [5, 8], [6, 8], [6, 9], [7, 8], [8, 9], [2, 6], [1, 4]] as const;
const PLAQUES = [[206, 104], [118, 128], [298, 124], [226, 210], [352, 204], [70, 228]] as const;
const GLIA = [[186, 82], [232, 122], [100, 104], [320, 100], [250, 196], [336, 226], [50, 204], [136, 148]] as const;
function Plaque({ x, y, r = 13 }: { x: number; y: number; r?: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r + 5} fill="var(--coral)" fillOpacity={0.12} />
      <circle cx={x} cy={y} r={r} fill="var(--coral)" fillOpacity={0.3} />
      {Array.from({ length: 14 }, (_, i) => {
        const a = (i * 137.5 * Math.PI) / 180, k = 0.35 + ((i * 7) % 5) / 8;
        return <line key={i} x1={x + Math.cos(a) * r * 0.15} y1={y + Math.sin(a) * r * 0.15} x2={x + Math.cos(a) * r * k * 1.25} y2={y + Math.sin(a) * r * k * 1.25} stroke="var(--coral-ink)" strokeOpacity={0.75} strokeWidth={1.3} strokeLinecap="round" />;
      })}
      <circle cx={x} cy={y} r={r * 0.32} fill="var(--coral-ink)" fillOpacity={0.8} />
    </g>
  );
}
const Tangle = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <path d={`M${x - 5 * s} ${y - 3 * s} q ${2.5 * s} ${-5 * s} ${5 * s} 0 t ${5 * s} 0 M${x - 5 * s} ${y + 3 * s} q ${2.5 * s} ${5 * s} ${5 * s} 0 t ${5 * s} 0`} fill="none" stroke="var(--coral-ink)" strokeWidth={2 * s} strokeLinecap="round" />
);
export function GfxCellsDisease({ g }: { g: any }) {
  const levels: string[] = g.levels;
  const legend: string[] = g.legend ?? [];
  const [lv, setLv] = useState(levels[0]!);
  const k = levels.indexOf(lv);
  const t = k / Math.max(1, levels.length - 1);
  const reduced = useReducedMotion();
  const tr = { duration: reduced ? 0 : 0.6 };
  const show = (on: boolean) => ({ initial: false as const, animate: { opacity: on ? 1 : 0, scale: on ? 1 : 0.5 }, transition: tr });
  return (
    <div className="space-y-4">
      <Segmented label="levels" options={levels.map((l) => ({ id: l, label: l }))} value={lv} onChange={setLv} />
      <svg viewBox="0 0 430 310" className="w-full rounded-2xl border border-border bg-surface" role="img" aria-label={lv}>
        {LINKS.map(([a, b], i) => {
          const gone = (i * 0.37) % 1 < t * 0.75;
          const [x1, y1] = NEURONS[a], [x2, y2] = NEURONS[b];
          const mx = (x1 + x2) / 2 + (y2 - y1) * 0.12, my = (y1 + y2) / 2 - (x2 - x1) * 0.12;
          return <motion.path key={i} d={`M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}`} fill="none" stroke="var(--peri)" strokeWidth={2} strokeLinecap="round" strokeDasharray={gone ? "2 7" : undefined} initial={false} animate={{ opacity: gone ? 0.14 : 0.5 - t * 0.15 }} transition={tr} />;
        })}
        {PLAQUES.map(([x, y], i) => (
          <motion.g key={i} {...show(i < Math.round(t * PLAQUES.length))} style={{ transformOrigin: `${x}px ${y}px` }}><Plaque x={x} y={y} r={10 + (i % 3) * 2} /></motion.g>
        ))}
        {NEURONS.map(([x, y], i) => {
          const dim = (i * 0.53) % 1 < t * 0.6;
          return (
            <motion.g key={i} initial={false} animate={{ opacity: dim ? 0.32 : 1 }} transition={tr}>
              <g transform={`translate(${x} ${y}) scale(0.62)`}><CellG kind="pyramidal" colour="var(--peri)" seed={i + 2} axon={false} /></g>
            </motion.g>
          );
        })}
        {NEURONS.map(([x, y], i) => (
          <motion.g key={i} {...show((i * 0.53) % 1 < t * 0.6)} style={{ transformOrigin: `${x}px ${y}px` }}><Tangle x={x} y={y + 1} s={1.15} /></motion.g>
        ))}
        {GLIA.map(([x, y], i) => (
          <motion.g key={i} {...show(i < Math.round(t * GLIA.length))} style={{ transformOrigin: `${x}px ${y}px` }}>
            <g transform={`translate(${x} ${y}) scale(0.55)`}><CellG kind="microglia" colour="var(--cell-sst)" seed={i + 20} /></g>
          </motion.g>
        ))}
      </svg>
      {legend.length >= 4 && (
        <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-foreground/80">
          <li className="flex items-center gap-2"><span className="size-3 rotate-45 rounded-[3px] bg-peri" />{legend[0]}</li>
          <li className="flex items-center gap-2"><span className="size-3 rounded-full bg-coral/60 ring-2 ring-coral/25" />{legend[1]}</li>
          <li className="flex items-center gap-2"><svg viewBox="0 0 16 12" className="h-3 w-4" aria-hidden><Tangle x={8} y={6} s={0.9} /></svg>{legend[2]}</li>
          <li className="flex items-center gap-2"><span className="size-3 rounded-full" style={{ background: "var(--cell-sst)" }} />{legend[3]}</li>
        </ul>
      )}
      <p className="kicker">{g.note}</p>
    </div>
  );
}

/* amyloid collects between neurons; tau tangles form inside them */
export function SceneSvg({ scene }: { scene: string }) {
  return (
    <svg viewBox="0 0 220 124" className="w-full rounded-xl border border-border bg-card" aria-hidden>
      <path d="M72 70 C 96 62, 124 62, 148 70" fill="none" stroke="var(--peri)" strokeOpacity={0.5} strokeWidth={2} strokeLinecap="round" />
      {[[52, 72], [168, 72]].map(([x, y], i) => (
        <g key={i}>
          <g transform={`translate(${x} ${y}) scale(${i ? -0.95 : 0.95} 0.95)`}><CellG kind="pyramidal" colour="var(--peri)" seed={i + 31} axon={false} /></g>
          {scene === "tangle" && <Tangle x={x!} y={y! + 1} s={1.25} />}
        </g>
      ))}
      {scene === "plaque" && <Plaque x={110} y={52} r={15} />}
    </svg>
  );
}

/* 3 · four kinds of brain cell, each drawn with its real shape */
export function GfxCellGroups({ g }: { g: any }) {
  const groups: { plain: string; sci: string; job: string; cellType: string }[] = g.groups;
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {groups.map((x, i) => (
        <motion.li key={x.plain} initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.08 }} className="relative overflow-hidden rounded-2xl border border-border bg-card shadow-card">
          <span className="absolute inset-x-0 top-0 z-10 h-1" style={{ background: cellColourVar(x.cellType) }} />
          <CellPortrait cellType={x.cellType} colour={cellColourVar(x.cellType)} className="block w-full" />
          <div className="space-y-1 p-4 pt-3">
            <p className="font-semibold leading-tight">{x.plain}</p>
            <p className="font-mono text-xs tracking-wide text-muted-foreground">{x.sci}</p>
            <p className="pt-1 text-sm leading-relaxed text-foreground/80">{x.job}</p>
          </div>
        </motion.li>
      ))}
    </ul>
  );
}

/* 4 · ground-up tissue gives one average; one cell at a time shows each type */
export function GfxOneAtATime({ g }: { g: any }) {
  const reduced = useReducedMotion();
  const types = ["l2-3-it", "sst", "microglia-pvm", "astrocyte", "l2-3-it", "astrocyte", "sst", "l2-3-it", "microglia-pvm", "astrocyte"];
  const [n, setN] = useState(0);
  useEffect(() => {
    if (reduced) return;
    const t = setInterval(() => setN((k) => k + 1), 1500);
    return () => clearInterval(t);
  }, [reduced]);
  const SLOT = 60, CX = 210, VIS = 9;
  // cell k sits at x = CX + (k - n) * SLOT; cells with k <= n have been read
  const ks = Array.from({ length: VIS + 2 }, (_, j) => n - 5 + j);
  const cur = types[((n % types.length) + types.length) % types.length]!;
  const curCell = cellOf(cur);
  return (
    <div className="space-y-4">
      <svg viewBox="0 0 420 200" className="w-full rounded-2xl border border-border bg-surface" role="img" aria-label={g.labels[1]}>
        <defs>
          <clipPath id="belt-clip"><rect x="0" y="0" width="420" height="200" /></clipPath>
        </defs>
        {/* scanner */}
        <path d={`M${CX - 34} 18 h68 l-10 22 h-48 z`} fill="var(--foreground)" opacity="0.85" />
        <motion.path d={`M${CX - 24} 40 L${CX - 34} 112 L${CX + 34} 112 L${CX + 24} 40 Z`} fill="var(--go)" initial={false} animate={{ opacity: [0.08, 0.2, 0.08] }} transition={{ duration: 1.5, repeat: Infinity }} />
        <circle cx={CX} cy={29} r={4} fill="var(--go)" />
        {/* belt */}
        <rect x="6" y="128" width="408" height="16" rx="8" fill="var(--muted)" stroke="var(--border)" />
        {Array.from({ length: 14 }, (_, j) => (
          <line key={j} x1={22 + j * 29} x2={22 + j * 29} y1={131} y2={141} stroke="var(--border)" strokeWidth={2} />
        ))}
        <circle cx="14" cy="136" r="10" fill="var(--card)" stroke="var(--border)" />
        <circle cx="406" cy="136" r="10" fill="var(--card)" stroke="var(--border)" />
        <g clipPath="url(#belt-clip)">
          {ks.map((k) => {
            const t = types[((k % types.length) + types.length) % types.length]!;
            const read = k <= n;
            const x = CX + (k - n) * SLOT;
            return (
              <motion.g key={k} initial={{ x: x + SLOT, opacity: 0 }} animate={{ x, opacity: 1 }} transition={{ duration: reduced ? 0 : 0.8, ease: [0.22, 1, 0.36, 1] }}>
                <motion.circle cy={108} r={k === n ? 17 : 14} initial={false} animate={{ fill: read ? cellColourVar(t) : "var(--muted-foreground)", fillOpacity: read ? 0.9 : 0.3 }} transition={{ duration: 0.4 }} stroke="var(--card)" strokeWidth={2} />
                <circle cy={108} r={4} fill="var(--card)" opacity={0.7} />
              </motion.g>
            );
          })}
        </g>
        {/* readout */}
        <rect x={CX - 90} y={156} width={180} height={30} rx={8} fill="var(--card)" stroke="var(--border)" />
        <circle cx={CX - 74} cy={171} r={6} fill={cellColourVar(cur)} />
        <AnimatePresence mode="wait">
          <motion.text key={n} x={CX - 62} y={175} fontSize="12" fill="var(--foreground)" fontWeight={600} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            {curCell ? label(curCell) : cur}
          </motion.text>
        </AnimatePresence>
      </svg>
      <p className="kicker">{g.labels[1]}</p>
    </div>
  );
}
