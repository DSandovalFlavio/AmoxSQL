# Analyst

**🌐 English · [Español](../../es/analyst/analyst.md)**

> The view for looking into your files without writing SQL: open an Excel workbook, click its columns, and leave with a table, a chart or a presentation.

<img src="../../images/analyst/start.png" alt="Analyst just opened: the project's files, the area to drop one, and the box to ask" width="100%" />

## What it is

AmoxSQL has two views of the **same project**:

| View | For |
|---|---|
| **Studio** | Writing SQL, building processes, charts and presentations: every tool |
| **Analyst** | Answering questions about your files with clicks, or by asking the AI |

You choose on the welcome screen (Studio comes selected) and switch whenever you like with **Studio / Analyst** in the title bar. Each project remembers its own, and neither view loses what you had open.

Analyst is not a cut-down version: every click writes a step, and the steps are SQL you can read, export and carry on with in Studio.

## When to use it

- Someone sent you an Excel or CSV file and you want to know what it says.
- You need to put two files together ("sales with their targets") and today you do it with VLOOKUP.
- You want the same summary every month without redoing it.
- To write SQL, schedule a process or craft a chart in detail, use Studio.

## How to use it

### Open a file
Click one in **Files**, drop it on the window, or use **Browse…**. It opens Excel, CSV, TSV, Parquet and JSON, page by page, whatever the size. It opens as a new **session**; if you already have one in front of you, the file joins it as another answer.

From Studio, **Open in Analyst** is in the context menu of a data file, a `.sql` file and a table, and in a query's export menu. It always starts a new session.

**Your files are never changed.** Analyst only reads them.

### Ask with clicks

<img src="../../images/analyst/column-menu.png" alt="The menu of the region column: summarize, filter, sort, convert, rename and hide" width="100%" />

- **A column** offers what makes sense for it: summarize by it, add it up, average it, filter, sort, change its type, rename or hide it.
- **A cell** offers to keep only its value or remove it.
- **The bar** has the same things to start from scratch: **Filter**, **Summarize**, **Sort**, **Calculate** and **Combine**. **More** has the rest: first rows, duplicates, share of the total, the top of each group, change from the row before, one column per value, comparing two periods, and a step in SQL.

### The steps

<img src="../../images/analyst/steps.png" alt="Three steps on the left and the Combine form on the right, warning about a region without a match" width="100%" />

Each click stays on the left as a step written in words, with the rows it leaves.

- **Click a step** to change it and to see the result up to there. Changes apply at once.
- **A step in amber is telling you something.** When you combine two files it says how many rows had no match and whether any was repeated, which is what usually inflates a total. When you convert a column, how many values could not be read.
- **Ctrl+Z** undoes the last thing, and **Ctrl+Shift+Z** redoes it.

### One question, one answer
A session has as many answers as questions. **New answer** starts another one from a file; **Continue in a new answer**, below a table, goes on from that result and leaves the first one as it was.

### See it as a chart
**Table | Chart** switches how an answer is shown. Analyst picks the type from what is there (a date asks for a line, names ask for bars) and you can change it. If it cannot be drawn, it says why.

### Take it with you
**Export…**, or **Deliverables** on the left, saves the answers you choose into the project:

| Format | What it holds |
|---|---|
| **Notebook** | A `.sqlnb` with one cell per answer. It gives the same numbers you see |
| **SQL** | One `.sql` per answer, with its steps as comments |
| **Report Flow** | A presentation with one slide per answer, which refreshes with the data |
| **Word** | A document with the tables and charts |

It never overwrites a file: it looks for a free name.

### Run a report someone prepared

<img src="../../images/analyst/report-form.png" alt="A report with two fields, already run, and the file it left" width="100%" />

**Reports** appears in the sidebar when the project has any. It is a [Data Flow](../data-flow/data-flow.md) process that someone prepared in Studio: fill in the form, press **Run** and see the files it left. **Look at it here** opens the result in a session, so you can keep asking.

To prepare one: in Studio, open the process → **⋯ → Open as a form** → tick **Always open this process as a form, and list it in Analyst**.

## Reference

### Where it is saved
Each session is a file in the project, `.amoxsql/analyst/<id>.json`, saved on its own as you work. It holds the steps, not the data: opening it calculates again with today's file. They are listed in **Sessions**.

### Seeing the SQL
**See the SQL**, under the title, shows the SQL of one answer. **Show SQL**, at the top, keeps it in view for the whole session.

An exported `.sql` can be opened in Analyst again with its steps. If you edited it by hand in Studio, what you changed comes in as a step in SQL: your text is in charge.

## Tips and gems

- **If a total looks wrong, check the amber steps first.** It is almost always a combined file with repeated or unmatched rows.
- **The list of steps is the explanation:** read it aloud and it is what you did to the data.
- **If the file changes on disk,** the session notices and calculates again.
- **The short guide is inside:** *What you can do here*, on the start screen, or **Help › Analyst**.

## Related

- [Asking the AI in Analyst](asking-ai.md)
- [Data Flow](../data-flow/data-flow.md) · [Report Flow](../reports/report-flow.md) · [Notebooks](../notebooks/notebooks.md)
- [File formats](../reference/file-formats.md) · [The interface](../user-guide/interface.md)
