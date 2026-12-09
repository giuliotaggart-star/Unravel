#!/usr/bin/env python3
"""Write MADE-UP poll rows for testing analyse.py. They are invented by this script: not real students.

    python tools/poll-analysis/make_example.py            # writes MADE-UP-start.csv and MADE-UP-exit.csv here
    python tools/poll-analysis/analyse.py tools/poll-analysis/MADE-UP-start.csv tools/poll-analysis/MADE-UP-exit.csv

Every device id starts "madeup-" and every class code starts "MADEUP-"; analyse.py sees that and stamps
the summary and each figure "MADE-UP DATA". The rows include the awkward cases a real lesson produces:
a row delivered twice, a retake on one device, exit polls with no start poll, and a missing class code.
The columns are the ones tools/apps-script/poll-collector.gs writes.
"""
import csv
import random
from datetime import datetime, timedelta, timezone
from pathlib import Path

ITEMS = ["q1", "q2", "q3", "q4", "q5", "q6"]
CORRECT = {"q1": "true", "q2": "false", "q3": "false", "q4": "false", "q5": "true", "q6": "true"}
START = ["received", "sent_at", "anon_id", "class_code", "year"] + ITEMS + ["score", "c1", "c2", "c3"]
EXIT = ["received", "sent_at", "anon_id", "class_code"] + ITEMS + ["score", "c1", "c2", "c3", "r1_before_report_conf", "e1_useful", "e2_degree", "e3_next", "e4_learned"]
NEXT = ["Write about it for UCAS or a CV", "Try Solo explore", "Enter the competition", "Read more", "Nothing yet"]
LEARNED = ["made-up comment: one dot is one donor", "made-up comment: not significant is not the same as no difference", "made-up comment: write the hypothesis before looking", ""]

def clamp(v, lo=1, hi=5):
    return max(lo, min(hi, v))

def answers(rng, p_right):
    out = {}
    for q in ITEMS:
        r = rng.random()
        out[q] = CORRECT[q] if r < p_right else "dk" if r < p_right + 0.2 else ("false" if CORRECT[q] == "true" else "true")
    return out

def main():
    rng = random.Random(20261209)   # fixed, so the example is the same every time
    here = Path(__file__).resolve().parent
    day = datetime(2026, 12, 15, 9, 5, tzinfo=timezone.utc)
    starts, exits, n = [], [], 0
    for code, size, lost, hour in (("MADEUP-A", 26, 2, 0), ("MADEUP-B", 18, 3, 2)):
        for i in range(size):
            n += 1
            aid = f"madeup-{n:03d}"
            t0 = day + timedelta(hours=hour, seconds=rng.randint(0, 240))
            a0 = answers(rng, 0.5)
            c0 = [clamp(round(rng.gauss(m, 0.9))) for m in (1.9, 2.6, 3.2)]
            starts.append({"received": t0.strftime("%d/%m/%Y %H:%M:%S"), "sent_at": t0.isoformat().replace("+00:00", "Z"), "anon_id": aid,
                           "class_code": "" if (code == "MADEUP-B" and i == 0) else code, "year": rng.choice(["Year 12", "Year 12", "Year 13"]),
                           **a0, "score": sum(a0[q] == CORRECT[q] for q in ITEMS), "c1": c0[0], "c2": c0[1], "c3": c0[2]})
            if i < lost:
                continue                      # left before the exit poll
            t1 = t0 + timedelta(minutes=rng.randint(38, 46))
            a1 = answers(rng, 0.72)
            c1 = [clamp(c0[k] + rng.choice(ch)) for k, ch in enumerate(([0, 1, 1, 2, 2], [-1, 0, 0, 1, 1, 2], [-1, 0, 0, 0, 1]))]
            exits.append({"received": t1.strftime("%d/%m/%Y %H:%M:%S"), "sent_at": t1.isoformat().replace("+00:00", "Z"), "anon_id": aid, "class_code": starts[-1]["class_code"],
                          **a1, "score": sum(a1[q] == CORRECT[q] for q in ITEMS), "c1": c1[0], "c2": c1[1], "c3": c1[2],
                          "r1_before_report_conf": clamp(c0[1] - rng.choice([0, 0, 1])), "e1_useful": clamp(round(rng.gauss(4, 0.8))),
                          "e2_degree": rng.choice(["More likely", "More likely", "No change", "No change", "No change", "Less likely"]),
                          "e3_next": "; ".join(sorted(rng.sample(NEXT[:4], rng.randint(1, 2)))) if rng.random() > 0.2 else "Nothing yet", "e4_learned": rng.choice(LEARNED)})
    # the awkward cases
    exits.append(dict(exits[3]))                                         # one exit row delivered twice (the site resends after a wifi drop)
    retake = dict(starts[5]); t = datetime.fromisoformat(retake["sent_at"].replace("Z", "+00:00")) + timedelta(minutes=3)
    retake["sent_at"] = t.isoformat().replace("+00:00", "Z"); retake["c2"] = clamp(int(retake["c2"]) + 1); starts.append(retake)  # a retake on one device
    for k in (1, 2):                                                     # two students who arrived late: exit poll only
        t1 = day + timedelta(minutes=44 + k)
        a1 = answers(rng, 0.7)
        exits.append({"received": t1.strftime("%d/%m/%Y %H:%M:%S"), "sent_at": t1.isoformat().replace("+00:00", "Z"), "anon_id": f"madeup-late-{k}", "class_code": "",
                      **a1, "score": sum(a1[q] == CORRECT[q] for q in ITEMS), "c1": 3, "c2": 3, "c3": 4, "r1_before_report_conf": 2, "e1_useful": 4, "e2_degree": "No change", "e3_next": "Read more", "e4_learned": ""})
    for name, cols, rows in (("MADE-UP-start.csv", START, starts), ("MADE-UP-exit.csv", EXIT, exits)):
        with open(here / name, "w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=cols); w.writeheader(); w.writerows(rows)
    print(f"Wrote {len(starts)} made-up start rows and {len(exits)} made-up exit rows to {here}")

if __name__ == "__main__":
    main()
