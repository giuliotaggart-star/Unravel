#!/usr/bin/env python3
"""Unravel poll analysis: from the poll sheet's export to a one-page summary, in one step.

    python tools/poll-analysis/analyse.py  "Unravel polls.xlsx"
    python tools/poll-analysis/analyse.py  start.csv exit.csv  --date 2026-12-15  --out pilot-1

Input: the Google Sheet written by tools/apps-script/poll-collector.gs, either downloaded whole as
.xlsx (File > Download > Microsoft Excel; it holds the "Start" and "Exit" tabs) or as two .csv files,
one per tab, in either order. This script only reads. It never writes to the sheet.

Output, in the folder given by --out (default: poll-summary):
    poll-summary.html      the one-page summary, pictures included, ready to open or print
    fig1-before-after.png  each confidence rating and the quiz score, start to end, student by student
    fig2-by-class.png      the same changes for each class code
    fig3-statements.png    each statement: share correct at the start and at the end
    fig4-exit-questions.png  the exit-only questions
    pairs.csv              one row per paired student: start and end values (no free text)
    comments-to-check.txt  the optional "one thing you learned" lines, kept apart because a student may
                           have typed a name: read them before quoting any

How students are paired: the site gives each device a random id. An exit row is paired with the latest
start row from the same id sent before it (within 12 hours). Exact repeats of a row (same id, same
time: the site resends a row if the wifi dropped) are dropped first. A row with no partner is counted
and left out of the before-and-after figures.

What the numbers can and cannot say: there is no comparison group, confidence is self-reported, and the
six statements are the same both times. A rise shows that these students rated themselves higher, or
answered more statements correctly, at the end of this lesson. It does not show the cause.

Needs Python 3.9 or later with pandas and matplotlib (openpyxl for .xlsx; scipy is used if present).
"""
from __future__ import annotations

import argparse
import base64
import html
import json
import math
import sys
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402

ITEMS = ["q1", "q2", "q3", "q4", "q5", "q6"]
CONF = ["c1", "c2", "c3"]
# Fallbacks, used only when the site's data file is not beside this script (it normally is).
CORRECT = {"q1": "true", "q2": "false", "q3": "false", "q4": "false", "q5": "true", "q6": "true"}
CONF_TEXT = {
    "c1": "I could explain what bioinformatics is",
    "c2": "I feel confident writing up results from data, like a results section in a report",
    "c3": "I could study biology or data science at university",
}
CONF_SHORT = {"c1": "Explain\nbioinformatics", "c2": "Write up results\nfrom data", "c3": "Could study biology\nor data science"}
SCORE_SHORT = "Statements\ncorrect"
ITEM_TEXT = {q: q for q in ITEMS}

UP, SAME, DOWN, INK, GREY = "#2166ac", "#9a9a9a", "#d6604d", "#1a1a2e", "#6b6b6b"  # blue / grey / orange-red: safe for colour-blind readers
SIZES = (9, 8, 7)  # titles and axis labels / notes / tick labels, in points at 7.2 inches wide
PAGE_W = 7.2


def load_site_wording() -> None:
    """Take the statements, the answer key and the rating wording from the site's own data file, so the two cannot drift."""
    f = Path(__file__).resolve().parents[2] / "src" / "data" / "seaad-mtg.json"
    if not f.exists():
        return
    try:
        poll = json.loads(f.read_text(encoding="utf-8"))["poll"]
        for it in poll["items"]:
            CORRECT[it["id"]] = it["correct"]
            ITEM_TEXT[it["id"]] = it["statement"]
        for c in poll["confidence"]:
            CONF_TEXT[c["id"]] = c["statement"]
    except (KeyError, ValueError, OSError):
        pass


# ---------------------------------------------------------------- reading

def read_tables(paths: list[Path]) -> tuple[pd.DataFrame, pd.DataFrame]:
    tables: list[pd.DataFrame] = []
    for p in paths:
        if p.suffix.lower() in (".xlsx", ".xlsm"):
            book = pd.read_excel(p, sheet_name=None, dtype=str)
            tables += [t for name, t in book.items() if name.strip().lower() in ("start", "exit")]
        else:
            tables.append(pd.read_csv(p, dtype=str))
    start = exit_ = None
    for t in tables:
        t.columns = [str(c).strip() for c in t.columns]
        if "e1_useful" in t.columns:
            exit_ = t
        elif "year" in t.columns and "anon_id" in t.columns:
            start = t
    if start is None or exit_ is None:
        sys.exit("Could not find both tabs. Give the .xlsx with its Start and Exit tabs, or the two .csv files (one per tab).")
    return start, exit_


def clean(t: pd.DataFrame, kind: str) -> tuple[pd.DataFrame, int]:
    t = t.copy()
    t = t[t["anon_id"].notna() & (t["anon_id"].str.strip() != "")]
    t["anon_id"] = t["anon_id"].str.strip()
    t["sent"] = pd.to_datetime(t["sent_at"], errors="coerce", utc=True)
    t = t[t["sent"].notna()]
    t["class_code"] = t["class_code"].fillna("").str.strip().str.upper()
    for c in CONF + (["r1_before_report_conf", "e1_useful"] if kind == "exit" else []):
        t[c] = pd.to_numeric(t[c], errors="coerce")
    for q in ITEMS:
        t[q] = t[q].fillna("").str.strip().str.lower()
    t["answered"] = (t[ITEMS] != "").sum(axis=1)
    t["score_site"] = pd.to_numeric(t.get("score"), errors="coerce")
    t["score"] = sum((t[q] == CORRECT[q]).astype(int) for q in ITEMS)
    before = len(t)
    t = t.drop_duplicates(subset=["anon_id", "sent_at"]).sort_values("sent").reset_index(drop=True)
    return t, before - len(t)


def pair(start: pd.DataFrame, exit_: pd.DataFrame) -> pd.DataFrame:
    """Each exit row takes the latest unused start row from the same device, sent up to 12 hours before it."""
    used: set[int] = set()
    rows = []
    by_id = {k: g for k, g in start.groupby("anon_id")}
    for _, e in exit_.iterrows():
        g = by_id.get(e["anon_id"])
        if g is None:
            continue
        ok = g[(g["sent"] <= e["sent"]) & (g["sent"] >= e["sent"] - pd.Timedelta(hours=12)) & (~g.index.isin(used))]
        if ok.empty:
            continue
        s = ok.iloc[-1]
        used.add(s.name)
        row = {"anon_id": e["anon_id"], "class_code": s["class_code"] or "(no code)", "year": s.get("year", ""),
               "start_sent": s["sent"], "exit_sent": e["sent"], "minutes_between": round((e["sent"] - s["sent"]).total_seconds() / 60, 1)}
        for c in CONF + ["score"]:
            row[c + "_before"], row[c + "_after"] = s[c], e[c]
        for q in ITEMS:
            row[q + "_before"], row[q + "_after"] = s[q], e[q]
        row.update({"r1": e["r1_before_report_conf"], "e1": e["e1_useful"], "e2": e.get("e2_degree", ""), "e3": e.get("e3_next", "")})
        rows.append(row)
    return pd.DataFrame(rows)


# ---------------------------------------------------------------- statistics

def sign_test_p(up: int, down: int) -> float:
    """Exact two-sided sign test: if a change were as likely to be up as down, how often would the split be this uneven?"""
    n, k = up + down, max(up, down)
    if n == 0:
        return float("nan")
    tail = sum(math.comb(n, i) for i in range(k, n + 1)) / 2 ** n
    return min(1.0, 2 * tail)


def paired_summary(before: pd.Series, after: pd.Series) -> dict:
    ok = before.notna() & after.notna()
    b, a = before[ok].astype(float), after[ok].astype(float)
    d = a - b
    out = {"n": int(ok.sum()), "mean_before": b.mean(), "mean_after": a.mean(), "mean_change": d.mean(), "median_change": d.median(),
           "rose": int((d > 0).sum()), "same": int((d == 0).sum()), "fell": int((d < 0).sum()), "p_sign": float("nan"), "p_wilcoxon": float("nan")}
    if out["n"] >= 10:
        out["p_sign"] = sign_test_p(out["rose"], out["fell"])
        try:
            from scipy.stats import wilcoxon
            if (d != 0).sum() >= 6:
                out["p_wilcoxon"] = float(wilcoxon(d[d != 0]).pvalue)
        except Exception:
            pass
    return out


def fmt_p(p: float) -> str:
    if p != p:
        return "not tested"
    return "p < 0.001" if p < 0.001 else f"p = {p:.3f}" if p < 0.01 else f"p = {p:.2f}"


# ---------------------------------------------------------------- figures

def style() -> None:
    plt.rcParams.update({
        "font.family": "DejaVu Sans", "font.size": SIZES[0], "axes.titlesize": SIZES[0], "axes.labelsize": SIZES[0],
        "legend.fontsize": SIZES[1], "xtick.labelsize": SIZES[2], "ytick.labelsize": SIZES[2],
        "axes.titleweight": "regular", "axes.titlelocation": "left", "axes.spines.top": False, "axes.spines.right": False,
        "xtick.direction": "out", "ytick.direction": "out", "legend.frameon": False, "axes.grid": False,
        "savefig.dpi": 300, "savefig.bbox": "standard", "figure.dpi": 100,  # the file is exactly the page width, so the type sizes are true
    })


def stamp(fig, made_up: bool) -> None:
    if made_up:
        fig.text(0.5, 0.5, "MADE-UP DATA\nnot real students", ha="center", va="center", fontsize=30, color="#b00020", alpha=0.13, rotation=20, zorder=0).set_in_layout(False)


def before_after_panel(ax, before: pd.Series, after: pd.Series, lo: int, hi: int, title: str, show_y: bool) -> dict:
    """One student is one line from their start value to their end value; lines on the same path are drawn once, thicker."""
    S = paired_summary(before, after)
    ok = before.notna() & after.notna()
    b, a = before[ok].astype(int), after[ok].astype(int)
    paths = pd.crosstab(b, a)
    most = max(1, int(paths.values.max())) if paths.size else 1
    for bv in paths.index:
        for av in paths.columns:
            k = int(paths.loc[bv, av])
            if k:
                col = UP if av > bv else DOWN if av < bv else SAME
                ax.plot([0, 1], [bv, av], color=col, lw=0.6 + 3.4 * k / most, alpha=0.75, solid_capstyle="round", zorder=2)
    for x, vals in ((0, b), (1, a)):
        counts = vals.value_counts()
        ax.scatter([x] * len(counts), counts.index, s=14 + 150 * counts.values / max(1, len(vals)), color=INK, zorder=3, linewidths=0)
    for x, m, ha, side in ((0, S["mean_before"], "right", -1), (1, S["mean_after"], "left", 1)):
        if S["n"]:
            # the mean: a short bar just outside the dots, so it is neither hidden by them nor read as a student
            ax.plot([x + side * 0.12, x + side * 0.28], [m, m], color=INK, lw=2.2, zorder=4)
            ax.text(x + side * 0.33, m, f"{m:.1f}", ha=ha, va="center", fontsize=SIZES[1], color=INK)
    ax.set_xlim(-0.72, 1.72)
    ax.set_ylim(lo - 0.45, hi + 0.45)
    ax.set_xticks([0, 1], ["Start", "End"])
    ax.set_yticks(range(lo, hi + 1))
    if not show_y:
        ax.tick_params(labelleft=False)
    ax.set_title(title)
    ax.set_xlabel(f"n = {S['n']} students\n{S['rose']} rose · {S['same']} same · {S['fell']} fell", fontsize=SIZES[1], color=GREY, labelpad=6)
    return S


def fig_before_after(P: pd.DataFrame, made_up: bool):
    fig = plt.figure(figsize=(PAGE_W, 3.3), layout="constrained")
    gs = fig.add_gridspec(1, 5, width_ratios=[1, 1, 1, 0.34, 1], wspace=0.04)
    axes = [fig.add_subplot(gs[0, k]) for k in (0, 1, 2, 4)]  # the quiz score has its own scale, so it stands apart and keeps its own numbers
    stats = {}
    for i, c in enumerate(CONF):
        stats[c] = before_after_panel(axes[i], P[c + "_before"], P[c + "_after"], 1, 5, CONF_SHORT[c], show_y=(i == 0))
    axes[0].set_ylabel("Rating: 1 strongly disagree, 5 strongly agree")
    stats["score"] = before_after_panel(axes[3], P["score_before"], P["score_after"], 0, 6, SCORE_SHORT, show_y=True)
    axes[3].set_ylabel("Correct out of 6")
    handles = [plt.Line2D([0], [0], color=c, lw=3, label=l) for c, l in ((UP, "rose"), (SAME, "same"), (DOWN, "fell"))]
    fig.legend(handles=handles, loc="outside upper right", ncol=3, handlelength=1.4, columnspacing=1.2)
    stamp(fig, made_up)
    return fig, stats


def fig_by_class(P: pd.DataFrame, made_up: bool):
    classes = sorted(P["class_code"].unique())
    fig, axes = plt.subplots(1, 4, figsize=(PAGE_W, 1.5 + 0.42 * len(classes)), sharey=True, layout="constrained")
    rng = np.random.default_rng(7)
    titles = {**CONF_SHORT, "score": SCORE_SHORT}
    for ax, c in zip(axes, CONF + ["score"]):
        lim = 1
        for y, cl in enumerate(classes):
            g = P[P["class_code"] == cl]
            d = (g[c + "_after"] - g[c + "_before"]).dropna().astype(float)
            if d.empty:
                ax.text(0, y, "n.d.", ha="center", va="center", fontsize=SIZES[2], color=GREY)
                continue
            lim = max(lim, float(d.abs().max()))
            col = [UP if v > 0 else DOWN if v < 0 else SAME for v in d]
            ax.scatter(d + rng.uniform(-0.13, 0.13, len(d)), y + rng.uniform(-0.16, 0.16, len(d)), s=11, color=col, alpha=0.75, linewidths=0, zorder=2)
            ax.plot([d.mean(), d.mean()], [y - 0.3, y + 0.3], color=INK, lw=2.2, zorder=3)
        ax.axvline(0, color=GREY, lw=0.7, zorder=1)
        ax.set_xlim(-lim - 0.6, lim + 0.6)
        ax.set_ylim(-0.6, len(classes) - 0.4)
        ax.set_xticks(range(-int(lim), int(lim) + 1, 1 if lim <= 3 else 2))
        ax.set_title(titles[c])
        ax.invert_yaxis()
    axes[0].set_yticks(range(len(classes)), [f"{cl}  (n = {int((P['class_code'] == cl).sum())})" for cl in classes])
    fig.supxlabel("Change from start to end, one dot per student (bar = class mean)", fontsize=SIZES[0])
    stamp(fig, made_up)
    return fig


def fig_statements(P: pd.DataFrame, made_up: bool):
    import textwrap
    fig, ax = plt.subplots(figsize=(PAGE_W, 3.9), layout="constrained")
    rows = []
    for q in ITEMS:
        ok = (P[q + "_before"] != "") & (P[q + "_after"] != "")
        g = P[ok]
        rows.append((q, len(g), 100 * (g[q + "_before"] == CORRECT[q]).mean() if len(g) else float("nan"), 100 * (g[q + "_after"] == CORRECT[q]).mean() if len(g) else float("nan")))
    for y, (q, n, b, a) in enumerate(rows):
        if n == 0:
            ax.text(50, y, "n.d.", ha="center", va="center", fontsize=SIZES[2], color=GREY)
            continue
        ax.plot([b, a], [y, y], color=UP if a > b else DOWN if a < b else SAME, lw=2.2, zorder=2, solid_capstyle="round")
        ax.scatter([b], [y], s=34, facecolor="white", edgecolor=INK, linewidths=1.1, zorder=3)
        ax.scatter([a], [y], s=34, color=INK, zorder=3)
    ax.set_yticks(range(len(rows)), [textwrap.fill(ITEM_TEXT[q], 54) + f"\n({CORRECT[q]}; n = {n})" for q, n, _, _ in rows])
    ax.set_xlim(-4, 104)
    ax.set_ylim(-0.6, len(rows) - 0.4)
    ax.invert_yaxis()
    ax.set_xticks(range(0, 101, 25), [f"{v}%" for v in range(0, 101, 25)])
    ax.set_xlabel("Students answering correctly")
    ax.set_title("Each statement at the start and at the end")
    handles = [plt.Line2D([0], [0], marker="o", ls="", markersize=6, markerfacecolor="white", markeredgecolor=INK, label="start"),
               plt.Line2D([0], [0], marker="o", ls="", markersize=6, color=INK, label="end")]
    fig.legend(handles=handles, loc="outside upper right", ncol=2, columnspacing=1.2, handletextpad=0.3)
    stamp(fig, made_up)
    return fig, rows


def fig_exit(E: pd.DataFrame, made_up: bool):
    import textwrap
    from matplotlib.ticker import MaxNLocator
    fig, axes = plt.subplots(1, 3, figsize=(PAGE_W, 2.5), layout="constrained", gridspec_kw={"width_ratios": [1, 1, 1]})
    e1 = E["e1_useful"].dropna().astype(int)
    c1 = e1.value_counts().reindex(range(1, 6), fill_value=0)
    axes[0].bar(c1.index, c1.values, color=INK, width=0.7)
    axes[0].set_xticks(range(1, 6))
    axes[0].set_xlabel("1 not useful … 5 very useful")
    axes[0].set_ylabel("Students")
    axes[0].set_title(f"How useful was today?\nn = {len(e1)}")
    axes[0].yaxis.set_major_locator(MaxNLocator(integer=True, nbins=5))
    e2 = E["e2_degree"].fillna("").str.strip()
    e2 = e2[e2 != ""]
    order = ["More likely", "No change", "Less likely"]
    c2 = e2.value_counts().reindex(order + [x for x in e2.unique() if x not in order], fill_value=0)
    axes[1].barh(range(len(c2)), c2.values, color=INK, height=0.6)
    axes[1].set_yticks(range(len(c2)), c2.index)
    axes[1].set_title(f"Consider a related degree?\nn = {len(e2)}")
    e3 = E["e3_next"].fillna("").astype(str)
    answered = e3[e3.str.strip() != ""]
    c3 = pd.Series([x.strip() for row in answered for x in row.split(";") if x.strip()]).value_counts() if len(answered) else pd.Series(dtype=int)
    axes[2].barh(range(len(c3)), c3.values, color=INK, height=0.6)
    axes[2].set_yticks(range(len(c3)), [textwrap.fill(str(x), 18) for x in c3.index])
    axes[2].set_title(f"What next? (tick any)\nn = {len(answered)}")
    for ax in axes[1:]:
        ax.invert_yaxis()
        ax.set_xlabel("Students")
        ax.xaxis.set_major_locator(MaxNLocator(integer=True, nbins=5))
    stamp(fig, made_up)
    return fig


def save(fig, path: Path) -> str:
    fig.savefig(path)
    plt.close(fig)
    return base64.b64encode(path.read_bytes()).decode()


# ---------------------------------------------------------------- the page

def build(paths: list[Path], out: Path, date: str | None, only_class: str | None) -> dict:
    load_site_wording()
    style()
    start_raw, exit_raw = read_tables(paths)
    start, dup_s = clean(start_raw, "start")
    exit_, dup_e = clean(exit_raw, "exit")
    if date:
        day = pd.Timestamp(date).date()
        start, exit_ = start[start["sent"].dt.date == day], exit_[exit_["sent"].dt.date == day]
    if only_class:
        ids = set(start[start["class_code"] == only_class.strip().upper()]["anon_id"])
        start, exit_ = start[start["anon_id"].isin(ids)], exit_[exit_["anon_id"].isin(ids)]
    if start.empty and exit_.empty:
        sys.exit("No poll rows match. Check the date and class code.")
    made_up = bool(len(start)) and start["anon_id"].str.startswith("madeup-").all()
    P = pair(start, exit_)
    out.mkdir(parents=True, exist_ok=True)

    counts = {
        "start_rows": len(start), "exit_rows": len(exit_), "paired": len(P),
        "start_without_exit": len(start) - len(P), "exit_without_start": len(exit_) - len(P),
        "exact_repeats_dropped": dup_s + dup_e,
        "devices_with_more_than_one_start": int((start["anon_id"].value_counts() > 1).sum()),
        "score_differs_from_sheet": int(((start["score_site"].notna()) & (start["score_site"] != start["score"])).sum() + ((exit_["score_site"].notna()) & (exit_["score_site"] != exit_["score"])).sum()),
        "class_codes": sorted(c for c in start["class_code"].unique() if c),
        "start_rows_without_class_code": int((start["class_code"] == "").sum()),
    }
    if P.empty:
        sys.exit(f"No start and exit rows could be paired ({counts['start_rows']} start, {counts['exit_rows']} exit). Nothing to compare yet.")

    fig1, stats = fig_before_after(P, made_up)
    img1 = save(fig1, out / "fig1-before-after.png")
    img2 = save(fig_by_class(P, made_up), out / "fig2-by-class.png")
    fig3, statements = fig_statements(P, made_up)
    img3 = save(fig3, out / "fig3-statements.png")
    img4 = save(fig_exit(exit_, made_up), out / "fig4-exit-questions.png")

    # the "looking back" question: how the same students rate their starting confidence once they know what was involved
    then = paired_summary(P["r1"], P["c2_after"])
    shift = paired_summary(P["c2_before"], P["r1"])

    by_class = []
    for cl, g in P.groupby("class_code"):
        row = {"class_code": cl, "pairs": len(g)}
        for c in CONF + ["score"]:
            row[c] = (g[c + "_after"] - g[c + "_before"]).mean()
        by_class.append(row)

    P.to_csv(out / "pairs.csv", index=False)
    comments = exit_["e4_learned"].dropna().astype(str).str.strip() if "e4_learned" in exit_ else pd.Series(dtype=str)
    comments = comments[comments != ""]
    (out / "comments-to-check.txt").write_text(
        "One thing you learned (optional free text). A student may have typed a name: read every line before quoting any.\n\n" + "\n".join("- " + c for c in comments) + "\n", encoding="utf-8")

    n_ = lambda k, word: f"{k} {word}" + ("" if k == 1 else "s")
    labels = {"c1": CONF_TEXT["c1"], "c2": CONF_TEXT["c2"], "c3": CONF_TEXT["c3"], "score": "Statements answered correctly (out of 6)"}
    h = html.escape
    rows_html = "".join(
        f"<tr><td>{h(labels[c])}</td><td>{s['n']}</td><td>{s['mean_before']:.2f}</td><td>{s['mean_after']:.2f}</td><td><b>{s['mean_change']:+.2f}</b></td>"
        f"<td>{s['rose']} / {s['same']} / {s['fell']}</td><td>{fmt_p(s['p_sign'])}</td><td>{fmt_p(s['p_wilcoxon'])}</td></tr>" for c, s in stats.items())
    class_html = "".join(
        f"<tr><td>{h(r['class_code'])}</td><td>{r['pairs']}</td>" + "".join(f"<td>{r[c]:+.2f}</td>" for c in CONF + ['score']) + "</tr>" for r in by_class)
    when = f"{P['start_sent'].min():%d %b %Y}" if P["start_sent"].min().date() == P["exit_sent"].max().date() else f"{P['start_sent'].min():%d %b %Y} to {P['exit_sent'].max():%d %b %Y}"
    banner = '<p class="madeup">MADE-UP DATA. These rows were invented to test the analysis. They are not real students and show nothing about the lesson.</p>' if made_up else ""
    small = '<p class="warn">Fewer than 10 paired students: too few for a test, so no p-values are given. Read the figures as a description of these students only.</p>' if len(P) < 10 else ""
    page = f"""<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><title>Unravel poll summary</title>
<style>
body{{font:15px/1.45 system-ui,-apple-system,Segoe UI,sans-serif;color:#1a1a2e;max-width:860px;margin:28px auto;padding:0 18px}}
h1{{font-size:24px;margin:0 0 4px}} h2{{font-size:17px;margin:26px 0 6px}} p{{margin:6px 0}} .sub{{color:#555}}
table{{border-collapse:collapse;width:100%;font-size:13.5px;margin:8px 0}} th,td{{border-bottom:1px solid #ddd;padding:5px 7px;text-align:right;vertical-align:top}}
th:first-child,td:first-child{{text-align:left;white-space:normal}} td{{white-space:nowrap}} th{{font-weight:600;border-bottom:2px solid #999}}
img{{width:100%;height:auto;margin:6px 0}} .cap{{font-size:13px;color:#444}}
.madeup{{background:#fde8ea;border:2px solid #b00020;color:#7a0016;font-weight:700;padding:10px 12px;border-radius:6px}}
.warn{{background:#fff6dc;border:1px solid #d9b84a;padding:8px 12px;border-radius:6px}}
.key{{display:flex;flex-wrap:wrap;gap:10px 28px;margin:10px 0}} .key div{{min-width:120px}} .key b{{display:block;font-size:22px}}
@media print{{body{{margin:8mm auto;font-size:12px}} h2{{break-after:avoid}} img{{break-inside:avoid}}}}
</style></head><body>
<h1>Unravel poll summary</h1>
<p class="sub">Rows sent {h(when)}{' · class ' + h(only_class.upper()) if only_class else ''} · made by tools/poll-analysis/analyse.py</p>
{banner}{small}
<div class="key">
<div><b>{counts['paired']}</b>students with both polls</div>
<div><b>{counts['start_rows']}</b>start polls</div>
<div><b>{counts['exit_rows']}</b>exit polls</div>
<div><b>{len(counts['class_codes'])}</b>class codes</div>
</div>
<h2>Start to end, for the students who did both polls</h2>
<table><tr><th>Measure</th><th>n</th><th>Start mean</th><th>End mean</th><th>Change</th><th>Rose / same / fell</th><th>Sign test</th><th>Wilcoxon</th></tr>{rows_html}</table>
<p class="cap">Ratings run from 1 (strongly disagree) to 5 (strongly agree). Sign test: exact, two-sided, on students who changed. Wilcoxon signed-rank: given when scipy is installed and at least six students changed. Four comparisons are shown and the p-values are not adjusted for that.</p>
<img alt="Each confidence rating and the quiz score, start to end" src="data:image/png;base64,{img1}">
<p class="cap"><b>Figure 1.</b> Each line is the path students took from their start answer to their end answer; thicker lines carry more students. Dots show how many students gave each answer. The short bar is the mean.</p>
<h2>By class code</h2>
<table><tr><th>Class code</th><th>Paired students</th><th>{h(CONF_SHORT['c1'].replace(chr(10), ' '))}</th><th>{h(CONF_SHORT['c2'].replace(chr(10), ' '))}</th><th>{h(CONF_SHORT['c3'].replace(chr(10), ' '))}</th><th>Statements correct</th></tr>{class_html}</table>
<p class="cap">Mean change, end minus start. A class code is whatever the students typed, in capitals; “(no code)” means it was left blank.</p>
<img alt="Change from start to end for each class code" src="data:image/png;base64,{img2}">
<p class="cap"><b>Figure 2.</b> One dot per student: how far their answer moved. Dots are spread slightly so they do not hide each other. The bar is the class mean; the line marks no change. Blue rose, grey stayed the same, red fell.</p>
<h2>The six statements</h2>
<img alt="Share of students answering each statement correctly at the start and at the end" src="data:image/png;base64,{img3}">
<p class="cap"><b>Figure 3.</b> Share of paired students answering each statement correctly. “Don’t know” counts as not correct.</p>
<h2>Looking back, and the exit questions</h2>
<p>At the end, students also rated how confident they had been <i>before</i> the lesson about writing up results. Their mean was {then['mean_before']:.2f} looking back, against {shift['mean_before']:.2f} when asked at the start (n = {shift['n']}); their end rating was {then['mean_after']:.2f}. A lower “looking back” figure means students judged their starting point more harshly once they had tried it.</p>
<img alt="Answers to the exit-only questions" src="data:image/png;base64,{img4}">
<p class="cap"><b>Figure 4.</b> All exit polls sent ({counts['exit_rows']}), paired or not. {len(comments)} students wrote a line under “one thing you learned”; they are in comments-to-check.txt, to be read for names before any is quoted.</p>
<h2>What was counted</h2>
<p>{n_(counts['start_rows'], 'start poll')} and {n_(counts['exit_rows'], 'exit poll')}; {counts['paired']} paired by device. {n_(counts['start_without_exit'], 'start poll')} had no exit poll and {n_(counts['exit_without_start'], 'exit poll')} had no start poll. {n_(counts['exact_repeats_dropped'], 'exact repeat')} dropped. {n_(counts['devices_with_more_than_one_start'], 'device')} sent more than one start poll (a retake, or a shared device). {n_(counts['start_rows_without_class_code'], 'start poll')} had no class code. {n_(counts['score_differs_from_sheet'], 'row')} had a score in the sheet that differs from the answer key; the answer key is used.</p>
<h2>What this can and cannot show</h2>
<p>There is no comparison group, confidence is self-reported, and the six statements are the same both times. A rise shows that these students rated themselves higher, or got more statements right, at the end of this lesson. It does not show that the lesson caused it, or that the change lasts. One row is one device: where two students shared a device, they count once.</p>
</body></html>"""
    (out / "poll-summary.html").write_text(page, encoding="utf-8")
    return {"counts": counts, "stats": stats, "by_class": by_class, "statements": statements, "looking_back": {"start": shift["mean_before"], "looking_back": then["mean_before"], "end": then["mean_after"], "n": shift["n"]}, "made_up": made_up, "out": str(out)}


def main() -> None:
    ap = argparse.ArgumentParser(description="Unravel poll analysis: export in, one-page summary out.")
    ap.add_argument("export", nargs="+", type=Path, help="the sheet as .xlsx, or the Start and Exit tabs as two .csv files")
    ap.add_argument("--out", type=Path, default=Path("poll-summary"), help="folder for the summary (default: poll-summary)")
    ap.add_argument("--date", help="only rows sent on this day, YYYY-MM-DD (UTC), for example the pilot day")
    ap.add_argument("--class", dest="only_class", help="only this class code")
    a = ap.parse_args()
    R = build(a.export, a.out, a.date, a.only_class)
    c = R["counts"]
    print(("MADE-UP DATA. " if R["made_up"] else "") + f"{c['paired']} students paired ({c['start_rows']} start polls, {c['exit_rows']} exit polls).")
    for k, s in R["stats"].items():
        print(f"  {k:5s} n={s['n']:3d}  {s['mean_before']:.2f} -> {s['mean_after']:.2f}  change {s['mean_change']:+.2f}  rose/same/fell {s['rose']}/{s['same']}/{s['fell']}  sign test {fmt_p(s['p_sign'])}  Wilcoxon {fmt_p(s['p_wilcoxon'])}")
    print(f"Open {Path(R['out']) / 'poll-summary.html'}")


if __name__ == "__main__":
    main()
