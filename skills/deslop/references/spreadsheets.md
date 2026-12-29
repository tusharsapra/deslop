# Spreadsheets

In a workbook the slop is mostly in the logic: typed numbers where formulas should be, assumptions nobody agreed to, a total that no longer adds up. A client who finds one wrong cell stops trusting the rest. So check the numbers before the appearance, and never change a number or formula without a yes from the user.

## 1. Read it

```
node scripts/check.mjs model.xlsx
node scripts/office.mjs read model.xlsx               (first 60 rows of each sheet; --all or --sheet "Name" for more)
```

`read` shows each cell with its formula, result and number format. For .csv, open and read it as text. For .xls or .xlsm, ask the user to save as .xlsx (macros are lost, so say so).

## 2. Check the logic

The checker lists most of these with cell addresses. Go through each and confirm it by reading the cells:

- **Totals** that do not match what is above them, or that are typed in.
- **Numbers buried in formulas**, such as `=B4*1.18`. The 1.18 belongs in a labelled input cell.
- **Pattern breaks:** a row where one month uses a different formula, or a typed number sits among formulas. Sometimes it is deliberate, so ask.
- **Assumptions** with no source or owner: growth of 15%, churn of 5%, an exchange rate. AI makes these up freely. List every one.
- **Units:** monthly against yearly, ₹ against ₹ lakh, with and without GST, percentages typed as 15 in one place and 0.15 in another.
- **Errors, blanks counted as zero, dates stored as text.**
- **Text against cells:** if a summary says "revenue doubles by March", find the cells and check.

Recalculate one line by hand from inputs to result. Then list what you found for approval, one row for each: cell, what is there now, what you suggest, what it changes in the result. Do not decide which of two figures is right.

## 3. Clean what the reader sees

These are safe to change directly in the copy:

- Labels in plain words, sentence case, with units in the heading: "Sales (₹ lakh)". No emoji.
- Number formats: thousands separators, sensible decimals, %, currency. The value underneath stays the same. For Indian grouping use `[>=10000000]#\,##\,##\,##0;[>=100000]#\,##\,##0;#,##0`. It is meant for positive numbers.
- Sheet names that say what is inside. Headings that stay in view, and sit on the same side as their numbers. Columns wide enough to show no ####. All columns on one page when printed.
- Notes: cut the long block of explanation to purpose, sources, date and open questions.
- Charts: heading, axis names with units, legend, zero start, as in [infographics.md](infographics.md).

These are cuts, so ask first or list them under "Removed on purpose" (see "Cut before you polish" in SKILL.md). The tool does not delete rows, columns or sheets, so tell the user which ones to take out:

- Sheets of raw exports, definitions and reconciliations. A client wants the finding, not the working.
- Lines naming the export file, and notes on what the export did not contain.
- Months or rows with no activity, and columns with a heading and nothing under it.
- A sheet that repeats another one by day or by segment and leads to no decision.
- On the summary sheet, the main numbers belong at the top, where they stand out.
- Text the client should not see: chatbot lines, "Sheet1", file properties naming a tool (`{ "meta": { "title": "...", "creator": "" }, "why": "..." }`).

Tell the user about hidden sheets, hidden rows and links to other files before the workbook goes out. Do not unhide or delete them yourself.

Colour should mean something. The usual habit in finance is blue for typed inputs and black for formulas. The tool cannot recolour cells, so suggest it if inputs and formulas look the same.

## 4. Edit a copy

```
node scripts/office.mjs apply model.xlsx edits.json model-clean.xlsx --changes model-changes.md
```

```json
{
  "questions": ["Summary!B9 says 4,20,000 but the rows above add up to 4,02,000. Which is right?"],
  "edits": [
    { "cell": "Summary!A1", "old": "🚀 Revenue Dashboard", "text": "Monthly sales, April to September 2026 (₹)", "why": "Says what the sheet holds" },
    { "cell": "Summary!B4:G9", "format": "#,##0", "why": "Same number style in the whole table" },
    { "sheet": "Sheet1", "rename": "Sales", "why": "Names the content" },
    { "sheet": "Summary", "freeze": "B4", "why": "Headings stay in view" },
    { "cell": "Summary!B3:G3", "align": "right", "why": "Month names stand above their numbers" },
    { "sheet": "Summary", "fitPage": "landscape", "why": "The last column printed on a second page" },
    { "sheet": "Summary", "width": { "A": 32, "B": 14 }, "why": "Text was cut off" },
    { "chart": "chart1", "title": "Sales rose every month but August", "valueAxis": "₹ lakh", "legend": "none", "why": "..." },
    { "cell": "Summary!B9", "old": "420000", "formula": "=SUM(B4:B8)", "approved": true, "why": "You confirmed the total should add up the rows" }
  ]
}
```

- `old` is the whole present content of the cell; a formula starts with `=`. Put sheet names with spaces in quotes: `'Cash flow'!B4`.
- Cells and sheets are named as in the original, even if another edit renames the sheet.
- `formula` and `value` work only with `"approved": true`. Add that after the user has said yes, never before.
- The tool refuses to change a label that a formula, lookup, table or pivot depends on, and says why.
- After a change to a number or formula, all stored results are cleared and Excel works them out when the file is opened. Until someone opens and saves it, email and phone previews show blank cells there. Check the new figures with `render.mjs`, and tell the user to open and save the copy once before sending it.

## 5. Check

**Google Sheets:** many clients get a link instead of a file. The upload can leave some dates blank (the checker names them), drop indents, and give charts Google's own look. Use column width for spacing, not indents. Tell the user to look at dates and charts after uploading.
`compare.mjs` goes through every cell. Any number or formula that differs is reported, so a clean run proves the figures are untouched. Then render the copy to PDF and look for ####, cut-off text and odd page breaks.
