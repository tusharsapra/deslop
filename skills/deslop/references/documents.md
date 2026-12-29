# Documents

For Word files, reports, proposals, case studies and PDFs.

## Editing a Word file

The document keeps its own fonts, styles, links, notes and images, because only the paragraphs you name are changed.

```
node scripts/office.mjs read  report.docx
node scripts/office.mjs apply report.docx edits.json report-clean.docx --changes report-changes.md
```

`read` prints each paragraph with a number, its style and its place in a table. `**` marks bold. `{{image1}}`, `{{note1}}`, `{{field1}}` and similar are real objects in the file: keep each one, in the same order.

`edits.json`:

```json
{
  "questions": ["Who is the proposal from? The draft says [Your Company Name] in three places."],
  "edits": [
    { "id": "6", "old": "This proposal outlines the", "text": "The new full paragraph.", "why": "Plain reason the user will understand" },
    { "id": "63", "old": "Let me know if you'd like", "delete": true, "why": "Chatbot closing line" },
    { "id": "10", "old": "Authentication: Integration", "text": "...", "list": false, "why": "Bullets joined into a paragraph" },
    { "id": "54", "old": "Next Steps:", "text": "Next steps", "style": "heading 2", "why": "Was bold text, now a real heading" },
    { "id": "31", "old": "{{image1}}", "alt": "Bar chart: orders by month, January to June 2026", "why": "For screen readers" },
    { "id": "8", "old": "2. Scope", "after": ["A new paragraph below this one."], "why": "..." },
    { "meta": { "title": "Machine health dashboard proposal" }, "why": "File title was empty" }
  ]
}
```

- `old` is the start of the current paragraph, at least 15 characters or all of it. It guards against editing the wrong place.
- `text` replaces the paragraph. Bold appears only where you write `**`, so leaving the marks out removes the bold. A paragraph that was bold from end to end stays bold, unless you add `"bold": false` or a `style`.
- To turn bullets into a paragraph, put the joined text in the first one with `"list": false` and delete the others. It takes the spacing of the ordinary paragraphs around it.
- Every edit starts from the original. To revise, change `edits.json` and run again with `--overwrite`.
- The command writes the change list for you from the `why` lines, so write those for the user.

A contents list keeps its old wording until Word refreshes it. If you change headings, edit the matching contents lines too, or tell the user to right-click it and choose Update Field.

If the file has tracked changes or comments, ask whether to settle them first.

Then render and look: `node scripts/render.mjs report-clean.docx check.pdf`, and open the PDF. Look for orphaned headings, broken tables, odd spacing and changed page count. LibreOffice may lay out pages slightly differently from Word, so say the check was done there.

**PDF only:** a PDF cannot be edited cleanly. Ask for the source file. If there is none, offer to rebuild it as a Word document and say plainly that the layout will be new.

**Old .doc files:** ask the user to save as .docx, or convert a copy with LibreOffice.

## What gives a document away

- A heading every few lines, each section the same length. Merge thin sections.
- Bold label and colon at the start of every bullet.
- Sections written to a formula: Introduction, Key benefits, Challenges, Future outlook, Conclusion.
- The same point in the summary, the body and the conclusion. The summary may repeat the finding; the conclusion should say what happens next.
- Notes about the drafting itself, such as "Document length: 2 pages (matching template guidelines)".
- Typed dashes for bullets, stray ** or #, bold lines posing as headings.
- References to things that are not there: "see Appendix A" with no appendix, "the chart below" with no chart.
- Sources that do not exist or do not say what is claimed. Check those you can. List the rest for the user.

## Plans and reports for a client

- Start with the result and its main numbers, then what is planned, then what is needed from the client.
- Keep bullets and tables for facts, actions and steps. Use a paragraph where something needs explaining.
- Neutral headings: "Restrictions on the website", not "Restrictions on your website". Go easy on "we" and "you" unless the client's own style is chatty.
- Terms the client's trade uses every day need no explanation.
- A chart needs a heading, not a source line, when the data is the client's own account.
- Go through "Cut before you polish" in SKILL.md section by section. Whole sections often go: background, competitors, "still to be confirmed", rules for the team.
- If it will be shared as a Google Doc, look at it there once. Spacing in tables and lists can change.

## Check the sums and promises

Clients read the numbers first. Add up tables, compare totals with the text, and check that dates run in order and names are the same throughout. Do not correct a figure: list it, because you cannot know which one is right.

In proposals, look hard at promises such as "24/7 response" or "guaranteed". AI adds these freely and the user will be held to them. Keep the wording, and ask the user to confirm each one.

Contracts, policies, medical and safety text: change layout and obvious leftovers only. List any wording changes as suggestions.

Charts inside a document follow the checklist in [infographics.md](infographics.md). `read` lists each real chart, and an edit such as `{ "chart": "chart1", "title": "...", "valueAxis": "...", "why": "..." }` fixes its heading, axis names or legend.
