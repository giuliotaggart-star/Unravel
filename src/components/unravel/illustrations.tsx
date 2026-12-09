/* Hand-drawn SVG illustrations: the brain, the tissue sample and the brain's cell types.
   Everything is drawn in code, so the site makes no request for an image and each picture
   stays sharp on a projector. No words live here: labels come from the data file. */
import { motion } from "framer-motion";
import { useId, useMemo } from "react";
import { useReducedMotion } from "@/lib/unravel/store";

/* ---------- small deterministic helpers ---------- */
const rng = (seed: number) => {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const f1 = (n: number) => n.toFixed(1);
const rad = (deg: number) => (deg * Math.PI) / 180;

interface Seg { d: string; w: number; depth: number; ex: number; ey: number }
/** One branching process (a dendrite or a glial arm), grown from a point in a direction. */
function grow(x: number, y: number, angle: number, len: number, depth: number, rand: () => number, o: { spread?: number; shrink?: number; w?: number; wobble?: number; twigs?: number } = {}, out: Seg[] = [], level = 0): Seg[] {
  const spread = o.spread ?? 34, shrink = o.shrink ?? 0.72, w = o.w ?? 3, wobble = o.wobble ?? 14;
  const a = angle + (rand() - 0.5) * wobble;
  const ex = x + Math.cos(rad(a)) * len, ey = y + Math.sin(rad(a)) * len;
  const bend = (rand() - 0.5) * len * 0.5;
  const mx = (x + ex) / 2 + Math.cos(rad(a + 90)) * bend, my = (y + ey) / 2 + Math.sin(rad(a + 90)) * bend;
  out.push({ d: `M${f1(x)} ${f1(y)} Q${f1(mx)} ${f1(my)} ${f1(ex)} ${f1(ey)}`, w: Math.max(0.7, w * Math.pow(0.66, level)), depth: level, ex, ey });
  if (depth > 0) {
    const n = (o.twigs ?? 2) + (rand() > 0.72 ? 1 : 0);
    for (let i = 0; i < n; i += 1) {
      const t = n === 1 ? 0 : i / (n - 1) - 0.5;
      grow(ex, ey, a + t * 2 * spread + (rand() - 0.5) * 12, len * (shrink + (rand() - 0.5) * 0.16), depth - 1, rand, o, out, level + 1);
    }
  }
  return out;
}

function Branches({ segs, colour, delay = 0, opacity = 1 }: { segs: Seg[]; colour: string; delay?: number; opacity?: number }) {
  const reduced = useReducedMotion();
  return (
    <>
      {segs.map((s, i) => (
        <motion.path
          key={i}
          d={s.d}
          fill="none"
          stroke={colour}
          strokeOpacity={opacity}
          strokeWidth={s.w}
          strokeLinecap="round"
          initial={{ pathLength: reduced ? 1 : 0 }}
          whileInView={{ pathLength: 1 }}
          viewport={{ once: true }}
          transition={{ duration: reduced ? 0 : 0.45, delay: reduced ? 0 : delay + s.depth * 0.22 }}
        />
      ))}
    </>
  );
}

/* ---------- the cell types ---------- */
export type CellKind = "pyramidal" | "interneuron" | "microglia" | "astrocyte" | "oligodendrocyte";
export const kindOf = (cellType?: string): CellKind =>
  cellType === "sst" ? "interneuron" : cellType === "microglia-pvm" ? "microglia" : cellType === "astrocyte" ? "astrocyte" : cellType === "oligodendrocyte" ? "oligodendrocyte" : "pyramidal";

/** A single cell drawn around the origin (its cell body sits at 0,0). Scale and place it with a transform. */
export function CellG({ kind, colour, seed = 1, delay = 0, dim = false, axon = true }: { kind: CellKind; colour: string; seed?: number; delay?: number; dim?: boolean; axon?: boolean }) {
  const reduced = useReducedMotion();
  const parts = useMemo(() => {
    const r = rng(seed * 7919 + kind.length * 104729);
    if (kind === "pyramidal") {
      return {
        segs: [
          ...grow(0, -13, -90, 24, 3, r, { spread: 30, w: 3.4, shrink: 0.7 }),
          ...grow(-9, 7, 152, 15, 2, r, { spread: 30, w: 2.4 }),
          ...grow(9, 7, 28, 15, 2, r, { spread: 30, w: 2.4 }),
          ...grow(-4, 9, 112, 11, 1, r, { spread: 26, w: 1.8 }),
        ],
      };
    }
    if (kind === "interneuron") {
      return { segs: [18, 92, 160, 232, 304].flatMap((a) => grow(Math.cos(rad(a)) * 8, Math.sin(rad(a)) * 8, a + (r() - 0.5) * 20, 13, 2, r, { spread: 38, w: 2.6, shrink: 0.75 })) };
    }
    if (kind === "microglia") {
      return { segs: [10, 70, 130, 190, 250, 310].flatMap((a) => grow(Math.cos(rad(a)) * 5, Math.sin(rad(a)) * 4, a + (r() - 0.5) * 26, 13, 3, r, { spread: 40, w: 2, shrink: 0.68, wobble: 30 })) };
    }
    if (kind === "astrocyte") {
      return { segs: [0, 45, 90, 135, 180, 225, 270, 315].flatMap((a) => grow(Math.cos(rad(a)) * 6, Math.sin(rad(a)) * 6, a + (r() - 0.5) * 18, 10, 3, r, { spread: 46, w: 3, shrink: 0.74, twigs: 2, wobble: 26 })) };
    }
    return { segs: [] as Seg[] };
  }, [kind, seed]);
  const o = dim ? 0.3 : 1;
  const pop = { initial: { scale: reduced ? 1 : 0.4, opacity: 0 }, whileInView: { scale: 1, opacity: o }, viewport: { once: true }, transition: { duration: reduced ? 0 : 0.4, delay } };
  if (kind === "oligodendrocyte") {
    // a small round cell whose arms each wrap a stretch of a different axon in myelin
    const arms: [number, number][] = [[-34, 26], [-12, 40], [14, 26], [36, 40]];
    return (
      <g opacity={o}>
        {[26, 40].map((y) => <line key={y} x1={-58} x2={58} y1={y} y2={y} stroke="var(--foreground)" strokeOpacity={0.28} strokeWidth={1.6} strokeLinecap="round" />)}
        {arms.map(([x, y], i) => (
          <g key={i}>
            <motion.path d={`M0 0 Q${f1(x * 0.4)} ${f1(y * 0.2)} ${x} ${y - 5}`} fill="none" stroke={colour} strokeWidth={2} strokeLinecap="round" initial={{ pathLength: reduced ? 1 : 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }} transition={{ duration: reduced ? 0 : 0.5, delay: delay + 0.1 + i * 0.08 }} />
            <motion.rect x={x - 11} y={y - 5} width={22} height={10} rx={5} fill={colour} fillOpacity={0.85} stroke="var(--card)" strokeWidth={1} {...pop} transition={{ ...pop.transition, delay: delay + 0.45 + i * 0.08 }} style={{ transformOrigin: `${x}px ${y}px` }} />
            <line x1={x - 7} x2={x + 7} y1={y - 1.8} y2={y - 1.8} stroke="var(--card)" strokeOpacity={0.55} strokeWidth={1} strokeLinecap="round" />
          </g>
        ))}
        <motion.circle r={8} fill={colour} {...pop} />
        <circle r={3} fill="var(--card)" fillOpacity={0.55} />
      </g>
    );
  }
  return (
    <g>
      {kind === "astrocyte" && (
        <g opacity={o}>
          {/* a blood vessel, with one of the astrocyte's end-feet resting on it */}
          <path d="M34 -40 C 40 -16, 38 14, 46 40" fill="none" stroke="var(--coral)" strokeOpacity={0.3} strokeWidth={9} strokeLinecap="round" />
          <path d="M34 -40 C 40 -16, 38 14, 46 40" fill="none" stroke="var(--card)" strokeOpacity={0.7} strokeWidth={3} strokeLinecap="round" />
          <motion.path d="M6 -2 Q20 -10 33 -8" fill="none" stroke={colour} strokeWidth={2.6} strokeLinecap="round" initial={{ pathLength: reduced ? 1 : 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }} transition={{ duration: reduced ? 0 : 0.5, delay: delay + 0.4 }} />
          <ellipse cx={34} cy={-8} rx={3.4} ry={6} fill={colour} />
        </g>
      )}
      {kind === "pyramidal" && axon && (
        <motion.path d="M0 12 C 0 26, 6 32, 22 34 C 42 36, 60 30, 78 32" fill="none" stroke={colour} strokeOpacity={o * 0.9} strokeWidth={1.5} strokeLinecap="round" initial={{ pathLength: reduced ? 1 : 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }} transition={{ duration: reduced ? 0 : 0.9, delay: delay + 0.5 }} />
      )}
      {kind === "interneuron" && axon && (
        <g opacity={o}>
          {/* its axon ends on a neighbour as a flat bar: the sign for "switch off" */}
          <motion.path d="M0 -9 C 4 -22, -8 -32, 2 -44" fill="none" stroke={colour} strokeWidth={1.5} strokeLinecap="round" initial={{ pathLength: reduced ? 1 : 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }} transition={{ duration: reduced ? 0 : 0.7, delay: delay + 0.5 }} />
          <motion.line x1={-6} x2={10} y1={-44} y2={-44} stroke={colour} strokeWidth={3.2} strokeLinecap="round" initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ delay: reduced ? 0 : delay + 1.1 }} />
        </g>
      )}
      <Branches segs={parts.segs} colour={colour} delay={delay} opacity={o} />
      {kind === "pyramidal" && <motion.path d="M0 -15 C 7 -7, 13 5, 13 11 C 8 15, -8 15, -13 11 C -13 5, -7 -7, 0 -15 Z" fill={colour} {...pop} />}
      {kind === "interneuron" && <motion.ellipse rx={10} ry={9} fill={colour} {...pop} />}
      {kind === "microglia" && <motion.ellipse rx={6.5} ry={5} fill={colour} {...pop} />}
      {kind === "astrocyte" && <motion.circle r={7.5} fill={colour} {...pop} />}
      <circle cy={kind === "pyramidal" ? 3 : 0} r={kind === "microglia" ? 2 : 3.2} fill="var(--card)" fillOpacity={dim ? 0.3 : 0.6} />
    </g>
  );
}

/** A cell type on its own card: the same drawings, framed. `support` shows an astrocyte and an oligodendrocyte side by side. */
export function CellPortrait({ cellType, colour, className }: { cellType: string; colour: string; className?: string }) {
  const kind = kindOf(cellType);
  const uid = useId();
  return (
    <svg viewBox="0 0 240 132" className={className} aria-hidden>
      <defs>
        <radialGradient id={`${uid}-bg`} cx="50%" cy="50%" r="70%">
          <stop offset="0%" stopColor={colour} stopOpacity={0.16} />
          <stop offset="100%" stopColor={colour} stopOpacity={0.02} />
        </radialGradient>
      </defs>
      <rect width={240} height={132} rx={14} fill={`url(#${uid}-bg)`} />
      {kind === "pyramidal" && (
        <>
          <g transform="translate(64 92) scale(0.92)"><CellG kind="pyramidal" colour={colour} seed={3} /></g>
          <g transform="translate(186 96) scale(0.72)" opacity={0.75}><CellG kind="pyramidal" colour={colour} seed={9} delay={0.9} axon={false} /></g>
          <circle cx={135.8} cy={121.4} r={3} fill={colour} />
        </>
      )}
      {kind === "interneuron" && (
        <>
          <g transform="translate(158 62) scale(0.8)"><CellG kind="pyramidal" colour="var(--muted-foreground)" seed={5} dim axon={false} /></g>
          <g transform="translate(96 84) scale(1.02) rotate(58)"><CellG kind="interneuron" colour={colour} seed={4} /></g>
        </>
      )}
      {kind === "microglia" && (
        <>
          <g transform="translate(78 66) scale(1.12)"><CellG kind="microglia" colour={colour} seed={2} /></g>
          <g transform="translate(176 78) scale(0.95)"><CellG kind="microglia" colour={colour} seed={11} delay={0.5} /></g>
        </>
      )}
      {(kind === "astrocyte" || kind === "oligodendrocyte") && (
        <>
          <g transform="translate(70 66) scale(1.0)"><CellG kind="astrocyte" colour={colour} seed={6} /></g>
          <g transform="translate(174 46) scale(0.92)"><CellG kind="oligodendrocyte" colour="var(--cell-oligodendrocyte)" seed={1} delay={0.5} /></g>
        </>
      )}
    </svg>
  );
}

/* ---------- the brain ---------- */
const CEREBRUM = "M60 170 C 38 120, 72 60, 134 42 C 186 24, 256 22, 306 42 C 356 60, 396 100, 394 146 C 393 176, 372 198, 342 204 C 322 208, 306 204, 292 208 C 276 228, 236 244, 196 242 C 160 240, 128 228, 118 206 C 112 192, 118 182, 128 178 C 110 184, 84 186, 60 170 Z";
const TEMPORAL = "M128 178 C 170 170, 220 152, 264 138 C 282 150, 292 178, 292 208 C 276 228, 236 244, 196 242 C 160 240, 128 228, 118 206 C 112 192, 118 182, 128 178 Z";
/* the middle of the temporal lobe's three folds */
const MTG = "M127 199 C 172 192, 224 176, 278 162 C 285 172, 289 184, 291 196 C 240 208, 186 220, 140 224 C 131 218, 126 208, 127 199 Z";
const SULCI = [
  "M128 178 C 170 170, 220 152, 268 136", // lateral (Sylvian) fissure
  "M236 31 C 224 62, 240 96, 228 136", // central sulcus
  "M198 30 C 190 58, 204 92, 194 128", // precentral
  "M272 34 C 262 62, 276 92, 266 124", // postcentral
  "M92 98 C 126 84, 152 92, 184 78",
  "M78 134 C 112 122, 150 134, 186 118",
  "M112 66 C 138 56, 160 60, 180 50",
  "M292 66 C 314 80, 334 78, 352 96",
  "M296 104 C 318 112, 340 110, 366 124",
  "M318 150 C 338 152, 356 164, 376 160",
  "M296 138 C 306 156, 302 178, 310 196",
  "M70 160 C 88 164, 104 160, 118 166",
];
const TEMPORAL_SULCI = ["M127 199 C 172 192, 224 176, 278 162", "M140 224 C 186 220, 240 208, 291 196"];

/** A side view of the left half of the brain (front on the left). `mark` tints the temporal lobe, or its middle fold. */
export function BrainG({ mark = "none", delay = 0 }: { mark?: "none" | "lobe" | "mtg"; delay?: number }) {
  const uid = useId();
  const reduced = useReducedMotion();
  const draw = (i: number) => ({ initial: { pathLength: reduced ? 1 : 0, opacity: reduced ? 1 : 0 }, animate: { pathLength: 1, opacity: 1 }, transition: { duration: reduced ? 0 : 0.7, delay: reduced ? 0 : delay + 0.25 + i * 0.05 } });
  return (
    <g>
      <defs>
        <radialGradient id={`${uid}-c`} cx="38%" cy="30%" r="85%">
          <stop offset="0%" stopColor="var(--card)" />
          <stop offset="55%" stopColor="var(--peri-soft)" />
          <stop offset="100%" stopColor="color-mix(in oklab, var(--peri) 26%, var(--card))" />
        </radialGradient>
        <linearGradient id={`${uid}-t`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="color-mix(in oklab, var(--coral) 14%, var(--card))" />
          <stop offset="100%" stopColor="color-mix(in oklab, var(--coral) 34%, var(--card))" />
        </linearGradient>
        <filter id={`${uid}-s`} x="-10%" y="-10%" width="120%" height="130%">
          <feDropShadow dx="0" dy="6" stdDeviation="7" floodColor="var(--peri)" floodOpacity="0.18" />
        </filter>
      </defs>
      {/* brain stem and cerebellum sit behind the cerebrum */}
      <path d="M226 232 C 232 256, 240 280, 246 298 L 272 298 C 266 278, 262 258, 262 238 Z" fill="color-mix(in oklab, var(--peri) 20%, var(--card))" stroke="var(--peri)" strokeOpacity={0.55} strokeWidth={2} strokeLinejoin="round" />
      <path d="M258 226 C 268 204, 332 198, 368 214 C 388 226, 380 258, 346 266 C 312 274, 268 262, 258 226 Z" fill="color-mix(in oklab, var(--peri) 16%, var(--card))" stroke="var(--peri)" strokeOpacity={0.6} strokeWidth={2} />
      {[0, 1, 2, 3, 4].map((i) => (
        <path key={i} d={`M${270 + i * 3} ${226 + i * 8} C ${300} ${214 + i * 9}, ${340} ${212 + i * 9}, ${370 - i * 5} ${224 + i * 8}`} fill="none" stroke="var(--peri)" strokeOpacity={0.35} strokeWidth={1.4} strokeLinecap="round" />
      ))}
      <motion.path d={CEREBRUM} fill={`url(#${uid}-c)`} stroke="var(--peri)" strokeWidth={2.6} strokeLinejoin="round" filter={`url(#${uid}-s)`} initial={{ opacity: 0, scale: reduced ? 1 : 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: reduced ? 0 : 0.5, delay }} style={{ transformOrigin: "220px 140px" }} />
      {mark !== "none" && <motion.path d={TEMPORAL} fill={`url(#${uid}-t)`} stroke="var(--coral)" strokeOpacity={0.7} strokeWidth={2} initial={{ opacity: 0 }} animate={{ opacity: mark === "lobe" ? 1 : 0.65 }} transition={{ duration: reduced ? 0 : 0.6, delay: reduced ? 0 : delay + 0.5 }} />}
      {SULCI.map((d, i) => <motion.path key={d} d={d} fill="none" stroke="var(--peri)" strokeOpacity={i < 2 ? 0.75 : 0.42} strokeWidth={i < 2 ? 2.2 : 1.7} strokeLinecap="round" {...draw(i)} />)}
      {TEMPORAL_SULCI.map((d, i) => <motion.path key={d} d={d} fill="none" stroke={mark === "none" ? "var(--peri)" : "var(--coral)"} strokeOpacity={0.5} strokeWidth={1.7} strokeLinecap="round" {...draw(12 + i)} />)}
      {mark === "mtg" && (
        <motion.path d={MTG} fill="var(--coral)" fillOpacity={0.78} stroke="var(--coral-ink)" strokeWidth={1.6} initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0.75, 1] }} transition={{ duration: reduced ? 0 : 1.4, delay: reduced ? 0 : delay + 0.9 }} />
      )}
    </g>
  );
}

/** A slice of cortex as it looks down a microscope: six layers of cells above the white matter. */
export function CortexSlab({ x, y, w, h, seed = 4 }: { x: number; y: number; w: number; h: number; seed?: number }) {
  const cells = useMemo(() => {
    const r = rng(seed);
    const dens = [0.15, 0.9, 1, 0.8, 0.9, 0.7];
    return Array.from({ length: 6 }, (_, L) =>
      Array.from({ length: Math.round(dens[L]! * (w / 9)) }, () => ({ cx: x + 4 + r() * (w - 8), cy: y + ((L + 0.12 + r() * 0.76) * h * 0.82) / 6, r: 1.6 + r() * (L === 2 || L === 4 ? 2.2 : 1.3), k: r() })),
    ).flat();
  }, [x, y, w, h, seed]);
  return (
    <g>
      {[0, 1, 2, 3, 4, 5].map((L) => <rect key={L} x={x} y={y + (L * h * 0.82) / 6} width={w} height={(h * 0.82) / 6 + 0.5} fill="var(--peri)" fillOpacity={0.05 + (L % 2) * 0.05} />)}
      <rect x={x} y={y + h * 0.82} width={w} height={h * 0.18} fill="var(--card)" />
      {Array.from({ length: Math.floor(w / 7) }, (_, i) => <line key={i} x1={x + 4 + i * 7} x2={x + 2 + i * 7} y1={y + h * 0.83} y2={y + h} stroke="var(--peri)" strokeOpacity={0.3} strokeWidth={1} />)}
      {cells.map((c, i) => (c.k > 0.72 ? <circle key={i} cx={c.cx} cy={c.cy} r={c.r * 0.7} fill="var(--coral)" fillOpacity={0.75} /> : <path key={i} d={`M${f1(c.cx)} ${f1(c.cy - c.r * 1.3)} L${f1(c.cx + c.r)} ${f1(c.cy + c.r * 0.8)} L${f1(c.cx - c.r)} ${f1(c.cy + c.r * 0.8)} Z`} fill="var(--peri)" fillOpacity={0.6} />))}
    </g>
  );
}

/** A cell nucleus: a ball with a lighter rim, holding a darker knot (the nucleolus). */
export function Nucleus({ cx, cy, r, colour = "var(--peri)", gid }: { cx: number; cy: number; r: number; colour?: string; gid: string }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill={`url(#${gid})`} stroke={colour} strokeOpacity={0.55} strokeWidth={0.9} />
      <circle cx={cx + r * 0.22} cy={cy + r * 0.18} r={r * 0.3} fill={colour} fillOpacity={0.5} />
    </g>
  );
}
export function NucleusGradient({ id, colour = "var(--peri)" }: { id: string; colour?: string }) {
  return (
    <radialGradient id={id} cx="35%" cy="30%" r="75%">
      <stop offset="0%" stopColor="var(--card)" />
      <stop offset="100%" stopColor={`color-mix(in oklab, ${colour} 55%, var(--card))`} />
    </radialGradient>
  );
}
