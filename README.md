# deslop

I am [Tushar Sapra](https://tusharsapra.com/), a marketing expert with experience across clients and campaigns. I built this skill to give finished client work its last edit: remove the signs that it was made with AI, cut what the client does not need, and keep every fact that matters. See my other projects on [tusharsapra.com](https://tusharsapra.com/projects/).

A skill for Claude that checks and cleans text, Word documents, presentations, spreadsheets, websites, infographics, images and video before they are sent.

**It never edits the original.** It saves a clean copy next to it, with a list of what changed and the questions that only you can answer.

## Before and after

| Before | After |
| --- | --- |
| ![Chart called Performance Overview, with no legend and an axis starting at 500](examples/chart/orders-chart.png) | ![Chart called Online orders passed walk-in orders in May, with both lines named and an axis starting at 0](examples/chart/orders-chart-clean.png) |

The first chart does not say which colour is which. The skill does not guess: it asked, and named the lines once it had the answer. [See the full list of changes](examples/chart/orders-chart-changes.md).

The same goes for words:

> **Before:** The implementation of the new system will facilitate a significant reduction in processing time, ensuring enhanced operational efficiency.
>
> **After:** The new system will cut processing time.
>
> **Question for you:** By how much? The draft gives no figure.

## What it cuts first

The clearest sign of AI in client work is often not the wording. It is everything the draft says about itself. Polishing those lines makes them read better, but they still should not be there, so the skill cuts before it polishes.

| Cut | Example |
| --- | --- |
| Caveats and gaps in the data | "Regional split not supplied." |
| Notes on how the work was done | Export file names, definitions, sheets of raw data |
| Conditions and fallback plans | "Launch the page, but only once testing is confirmed" becomes "Launch the page" |
| The team's own tasks | Change logs, checking rules |
| Background nobody asked for | Market statistics, a table of competitors |
| Places where nothing happened | A row of zeros, a column with a heading and no figures |
| The second copy | A section or sheet whose facts are already somewhere else |

Results, charts, budgets, dates, next steps and anything the client has to do stay in. So does a caveat that changes how a result should be read. The skill asks before it cuts anything legal, medical, or about safety, personal data or the client's money.

Every cut is listed under "Removed on purpose", so any of them can be put back.

## What it checks in each format

Wording is checked everywhere: stock AI phrases, strings of dashes, stiff or complicated sentences, bold all over the page, and chatbot lines left in by mistake.

| Format | Also checked | You get |
| --- | --- | --- |
| Text | Claims any competitor could make, points made twice | A clean text file |
| Word | Headings every few lines, promises that may be hard to keep, tables that do not add up | A clean .docx with its styles, links and images as they were |
| Presentations | Titles that make no point, clutter on every slide, figures with no source | A clean .pptx |
| Spreadsheets | Typed-over formulas, wrong totals, hidden sheets, empty columns, numbers buried in formulas | A clean .xlsx. Numbers and formulas change only after you say yes |
| Websites | Dead links, invented reviews, stock layouts, faint text, phone view | A clean copy of the code |
| Infographics and charts | Missing legend, unnamed axes, vague heading, bars that do not match their numbers | A redrawn picture, with an editable version |
| Images and video | Hands, signs, products and light that could not be real | A verdict, a cut list by time and a brief for the replacement. Light repairs only |

## How it works

1. It reads the whole file and notes what has to survive: numbers, names, links, quotations, legal wording and the strength of every claim.
2. It cuts what the client does not need.
3. A script finds the remaining signs and quotes the text behind each one. It gives no score.
4. It fixes structure first, then wording, then layout, in Indian or UK English.
5. A second script compares the copy with the original and lists any number, name, link or quotation that went missing or appeared from nowhere.
6. You get the clean copy, the list of changes and the open questions.

## What it will not do

- **Invent anything.** A missing number, source, name or legend becomes a question.
- **Hide where a file came from.** Watermarks, AI labels and hidden data about how a file was made stay in.
- **Disguise AI writing.** It adds no mistakes on purpose and does not aim for a score on an AI detector.
- **Judge other people's work.** It does not say whether a text was written by AI.

## Install

### Claude Code

```text
/plugin marketplace add tusharsapra/deslop
/plugin install deslop@deslop
```

This needs [Git](https://git-scm.com). Without it, download the [ZIP archive](https://github.com/tusharsapra/deslop/archive/refs/heads/main.zip), extract it, and copy the folder `skills/deslop` into `~/.claude/skills/`. Keep its `references` and `scripts` folders with it.

### Claude app and claude.ai

1. Download the [ZIP archive](https://github.com/tusharsapra/deslop/archive/refs/heads/main.zip), extract it, and make a new ZIP of the folder `skills/deslop`. The new ZIP must contain the folder itself, not only the files in it.
2. In Claude, open **Plugins**, choose **Add**, then **Upload plugin**, and pick the new ZIP. If your menu still has **Customize**, go to **Skills** there and choose **Upload a skill**.
3. Under **Settings > Capabilities**, code execution and file creation must be on.

## Use

Ask in plain words, for example:

```text
Deslop proposal.docx
Is this deck ready for the client? Clean it up before I send it.
This chart has no legend and the axes make no sense. Fix it.
Only work on the design of this sheet. Do not change the data.
```

The command is `/deslop:deslop` when installed as a plugin, and `/deslop` when the folder is copied by hand.

If the chat box refuses a Word, Excel or PowerPoint file, give its full path instead.

For `proposal.docx`, you get:

| File | What it is |
| --- | --- |
| `proposal-clean.docx` | The clean copy |
| `proposal-changes.md` | Questions that need an answer, what changed and why, and what was removed on purpose |

Answer the questions at the top of the list before sending the clean copy.

## What it needs

The scripts need [Node.js](https://nodejs.org) and have nothing else to install. Some checks use programs you may already have:

- Web pages, pictures and video: Node.js 22 or newer, and Chrome or Edge
- PDF previews of Office files: LibreOffice

If one of these is missing, the skill still works and says what it could not check.

## Use the scripts without Claude

```bash
node skills/deslop/scripts/check.mjs report.docx                  # what sounds or looks like AI
node skills/deslop/scripts/compare.mjs report.docx clean.docx     # facts that went missing
node skills/deslop/scripts/page.mjs index.html pictures           # website faults, desktop and phone pictures
```

## Files

```text
skills/deslop/
  SKILL.md                  the steps, what must survive, what to cut
  references/               one guide for each format
  scripts/                  the checks, the comparison and the tools that edit Office files
examples/                   a chart and a café forecast: original, clean copy and list of changes
docs/research.md            the studies and figures behind the wording checks
test/run.mjs                the tests
```

To use another kind of English, edit the line that starts with "English" in [SKILL.md](skills/deslop/SKILL.md).

## Tests

```bash
node test/run.mjs
```

The Office tools were also run on 288 public test files, most of them from the [Apache POI](https://github.com/apache/poi) project, which collects awkward and damaged files. Four could not be opened: three are damaged or not what their name says, and one has tables nested too deeply. The other 284 (106 Word, 69 PowerPoint, 109 Excel) came through with nothing lost.

The wording checks were set by comparing human blogs, news and academic papers with AI answers. The numbers and sources are in [docs/research.md](docs/research.md).

## Limits worth knowing

- **Judgement:** the scripts find patterns. Whether a line is needed depends on the client, so read the list of changes before sending.
- **Microsoft Office:** edited files were opened in LibreOffice, not in Microsoft Office.
- **Windows only:** the scripts have not been run on a Mac or Linux.
- **Other agents:** the skill uses the Agent Skills format, but it has been used only with Claude.

## Privacy

- The scripts run on your computer and upload nothing. Claude reads the files you give it.
- When Claude checks a published figure, the skill tells it to search for the source and the figure only, never for the client's name or text.
- The examples are invented. No client work is included.
- Keep client files out of contributions. `.gitignore` already leaves out clean copies and lists of changes.

## Licence

MIT. See [LICENSE](LICENSE). The research notes link to the work of others, which has its own terms.
