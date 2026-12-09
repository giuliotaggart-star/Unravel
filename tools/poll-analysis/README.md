# Poll analysis

From the poll sheet to a one-page summary, in one step.

```
python tools/poll-analysis/analyse.py "Unravel polls.xlsx" --date 2026-12-15 --out pilot-1
```

1. In the Google Sheet the collector writes to: **File > Download > Microsoft Excel (.xlsx)**. The file holds
   the `Start` and `Exit` tabs. (Or download each tab as `.csv` and give both files, in either order.)
2. Run the command above. `--date` keeps only rows sent that day (UTC); `--class CODE` keeps one class code.
3. Open `pilot-1/poll-summary.html`. It prints on two sides of A4.

The script only reads the files you give it. It never contacts or changes the sheet.

It needs Python 3.9 or later with `pandas` and `matplotlib` (plus `openpyxl` for `.xlsx`). Anaconda has all
three. If `scipy` is installed, a Wilcoxon signed-rank test is added beside the sign test.

## What comes out

| File | What it is |
| --- | --- |
| `poll-summary.html` | The summary: the headline table, four figures, what was counted, and what the numbers cannot show. |
| `fig1-before-after.png` | Each confidence rating and the quiz score, start to end, student by student. |
| `fig2-by-class.png` | The same changes for each class code. |
| `fig3-statements.png` | Each of the six statements: share correct at the start and at the end. |
| `fig4-exit-questions.png` | The exit-only questions. |
| `pairs.csv` | One row per paired student, with no free text. |
| `comments-to-check.txt` | The optional "one thing you learned" lines. A student may have typed a name: read them before quoting any. |

## How students are paired

The site gives each device a random id. An exit row is paired with the latest start row from the same id sent
up to 12 hours before it. Exact repeats of a row (same id and time) are dropped first: the site resends a row
if the wifi dropped as it was sent. Rows with no partner are counted in the summary and left out of the
before-and-after figures. One row is one device, so two students sharing a device count once.

## Trying it without real data

```
python tools/poll-analysis/make_example.py
python tools/poll-analysis/analyse.py tools/poll-analysis/MADE-UP-start.csv tools/poll-analysis/MADE-UP-exit.csv
```

`make_example.py` invents 45 start rows and 42 exit rows, including a row delivered twice, a retake, two
exit polls with no start poll and a missing class code. Every id starts `madeup-`, and the summary and each
figure are stamped **MADE-UP DATA**. They are not real students and say nothing about the lesson.

## What the numbers can and cannot say

There is no comparison group, confidence is self-reported, and the six statements are the same both times.
A rise shows that these students rated themselves higher, or answered more statements correctly, at the end
of this lesson. It does not show that the lesson caused it, or that the change lasts.
