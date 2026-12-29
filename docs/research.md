# AI slop: tells by format

The research behind the deslop skill. Compiled in December 2026.

Evidence labels:

- **Measured**: a study or dataset counted it.
- **Guidance**: a professional body, university or model maker says so.
- **Opinion**: designers, vendors or bloggers say so.
- **Judgement**: our own view, no source found. Test on real files first.

No single sign proves AI made something. Act on clusters.

## 1. Shared core (every format)

| Tell | Fix | Evidence |
|---|---|---|
| Em dashes used as the all-purpose connector (17 per 10,000 words in AI text, 2 in human) | Full stop, comma, colon or brackets | Measured [1] |
| Bold scattered everywhere (65 vs 2) | Keep bold for one or two things per page | Measured [1] |
| Bullets replacing reasoning (28 vs 3) | Prose, unless it is a real list, step or comparison | Measured [1] |
| Stock phrases: delve, pivotal, seamless, robust, leverage, testament to, landscape, unlock, elevate, foster | Plain word, or cut | Measured [1][2] |
| Groups of three by habit (19 vs 5) | Use the real number of items | Measured [1] |
| "Not just X but Y", "It's not X, it's Y" | State Y | Measured [1] |
| Trailing -ing phrases: "..., ensuring alignment" (about 5 times the human rate in GPT-4o) | Cut, or make it a sentence with a fact | Measured [3] |
| Noun-heavy sentences: "the implementation of" (about twice the human rate) | Use the verb | Measured [3] |
| "Serves as", "stands as", "boasts" in place of "is" or "has" | is, has | Guidance [2] |
| Even rhythm: same sentence and paragraph length throughout | Vary by content | Measured in part [4] |
| Vague authority: "experts say", "studies show" | Name the source or cut the claim | Guidance [2] |
| Conclusion that repeats the piece | End on the last useful point | Guidance [2] |
| Chatbot leftovers: "Great question", "I hope this helps", stray ** or ##, [placeholders] | Delete | Guidance [2] |
| Title Case Headings, small letter-spaced capitals above headings, three case styles on one page | Sentence case, one style | Guidance [2][5] |
| Any headline a competitor could also use | Say what only this client can say | Opinion [6][7] |

Not reliable alone: good grammar, formal tone, one em dash, one "crucial", transition words [2].

## 2. Infographics and charts

These chart checks also apply to charts inside slides, documents, spreadsheets and web pages.

IGenBench tested 10 image models on 600 infographics with 5,259 yes/no checks [8]. Average pass rate:

| Check | Pass rate |
|---|---|
| All the data is there, nothing extra | 21% |
| Size, length or colour matches the value | 26% |
| Correct order | 27% |
| Bars, points and marks correct | 35% |
| Axes and scales | 40% |
| Labels and callouts | 40% |
| Legend | 46% |
| Right chart type | 49% |
| Title | 54% |
| Decoration | 66% |

The best model passed 90% of single checks, but only 49% of its infographics were fully correct. This covers infographics made as flat images. Charts built from code fail more on design than on data.

**Accuracy tells**

- Missing or extra data points; bars, slices or bubbles that do not match their numbers [8] (Measured)
- Labels that add up to 100% while the slices do not match (Opinion)
- Percentage points confused with percentage change; bar axis not starting at zero (Guidance)
- Trend lines drawn across gaps in the data (Opinion)
- No source, or a vague one such as "Internal analytics" (Guidance [9], [5])

**Readability tells**

- No legend and no direct labels, or a tiny grey legend tucked in a corner [5]
- Axes missing, untitled or without units; line charts with no axis at all [5]
- Heading names a topic ("Task Completion Overview") and gives no finding [5]
- Everything given equal weight, so there is no first thing to look at (Judgement)

**Styling tells**

- Title Case title, grey subtitle, dashed gridlines, tints of one colour, boxed legend and a "Key insight" box, all together [5]
- Donut with a big number in the hole and dot legend [5]
- Icon in a tinted circle on every card; identical rounded cards [5]
- Speckle or grain over areas that should be flat [10]
- Uneven letter spacing, the same symbol drawn differently, crowded text, distorted logo, drifting brand colours [11]

**Human standard**

- Heading states the finding in one sentence [9]
- Label data directly where possible. Otherwise put the legend at the top, in the same order as the data [9]
- State the unit once, in the subtitle or on the axis. Start bars at zero. Avoid dual axes and 3D [9]
- Give a full source line. Define abbreviations in the notes [9]
- Chart text above 12px, nearly black, not rotated. Round numbers sensibly [12]

**Never guess.** If a legend is missing, ask for the data. Do not assign colours to categories by assumption.

## 3. Landing pages and websites

**Look**

- Purple to blue gradient hero, everything centred [5][6]
- Cream background (near #F4F1EA), high-contrast serif headline, terracotta accent (near #D97757) [13]
- Near-black background with one acid green or vermilion accent [13]
- Three identical rounded cards, same soft grey shadow, icon in a tinted circle [5][6][13]
- Small all-caps label above every heading; 01/02/03 numbering where there is no sequence [13]
- One word of the headline in italics or colour; arrow on every button and link [13]
- Fade and slide-up on every section, hover effect on every card [13]
- Inter, Roboto, Arial or Space Grotesk chosen by default [13]

**Copy**

- Headline any company in the category could use: "Streamline your workflow" [7]
- Strings of adjectives: powerful, seamless, end-to-end [7]
- "Get Started" repeated with no hint of what happens next [7]
- No answer to price, switching or "will it work for me" [7]
- Hero, three cards, logos, pricing, FAQ in exactly that order [7]

**Trust**

- Invented testimonials, placeholder logos, precise statistics with no source [7]
- In 33 user sessions on AI tool homepages, 57% did not trust the claims and 67% were frustrated by the lack of product examples [14] (small study of AI products, not AI-made pages)

**Leftovers to check** (Judgement): dead links, lorem ipsum, wrong page title or share image, missing alt text, broken mobile layout.

## 4. Text (posts, emails, ads, articles)

The shared core does most of the work. Extra signs by channel:

- Quotes that sound as formal as the article around them [4] (Measured)
- Generic names, and people introduced as "Dr." or "Prof." too often [4] (Measured)
- Over-explaining what the reader already knows [4] (Measured)
- LinkedIn: one-line paragraphs, a teaser hook, "Here's the thing", a question at the end (Judgement, weak sources)
- Email: "I hope this email finds you well", a summary of the reader's own company back to them (Opinion)
- Ads: benefit words with no product detail (Judgement)

## 5. Presentations

- Titles that name a topic where they should state a point [15]
- Sans-serif title ending in an italic serif phrase [15]
- Coloured bar beside each block, small all-caps label above each heading [5][15]
- Row of giant statistics with equal weight; dark KPI tiles like an app dashboard [5][15]
- Cream background with muted red accents [15]
- Same headline length, bullet count and layout on every slide [16]
- Agenda slide with 01 to 04, "Deep Dive", and a "Thank You / Questions?" closer [5]
- Stock photos of smiling teams and handshakes [16]
- The same metric with different values on different slides [17]
- Charts pasted as pictures, wrong or missing disclaimer, unformatted logos [15][17]

Ignore advice to add deliberate flaws, such as rotating an image by half a degree.

## 6. Spreadsheets

Here the slop is mostly in the logic, so accuracy comes before appearance.

- Typed-in numbers where formulas should be, or constants inside formulas such as =B4*1.15 [18][19]
- Formulas that change across a row of months or years [18]
- Assumptions nobody supplied and nobody flagged [19]
- Inputs, formulas and outputs that look the same, all in black [17][18]
- Hidden sheets, rows or columns; unexpected links to other files [18]
- Figures forced to balance; checks that only work in the first period [18]
- Units and scale unclear: monthly against annual, thousands against units [19]
- Written summary that does not match the cells [19]
- Appearance: emoji in headers, a colour for everything, merged cells, a long notes block (Judgement)

Appearance can be fixed directly. Formula changes should be listed for approval.

## 7. Documents (reports, proposals, Word, PDF)

- A heading every two or three paragraphs whether or not it is needed [20]
- Every bullet starting with a bold label and a colon [20]
- Sections of equal size and weight, so nothing stands out [20]
- "Challenges" and "Future outlook" sections written to a formula [2]
- References that do not exist, or do not say what is claimed [2]
- Markdown marks, or dashes standing in for real bullets after pasting [2]
- The same point in the summary, the body and the conclusion [2]
- Word file built without real heading styles, page numbers or a working contents list (Judgement)

## 8. Images

From Northwestern University researchers [21] (Guidance):

- **Bodies:** extra or merged fingers, odd teeth, non-round pupils
- **Style:** waxy skin, too much gloss, face and background lit differently, over-cinematic look
- **Objects:** straps melting into clothes, hands not really holding things, misspelt text
- **Physics:** shadows in different directions, reflections that do not match
- **Context:** things that would not happen in that place, culture or period

For products: garbled label text, warped logo, wrong reflections on glass and metal [22].

Older tells such as six fingers and garbled text are fading in new models.

## 9. Video and voice

- Product changes shape or shade between frames; logo and label text warp [22]
- Fingers bend wrongly or pass through the product; liquid and hinges move wrongly [22]
- People merge into objects; a character looks different from shot to shot [23]
- Short stitched clips (Opinion)
- Voice with flat pitch, even pace, breaths in the wrong places, wrong emphasis (Opinion)
- Generic story: only 30% of AI ads used storytelling [24]

Ipsos tested 10 human and 10 AI ads with 3,000 people. Human ads scored 14% higher on short-term sales effect and 17% higher on brand effect. Only 25% of people who saw AI ads were at least somewhat confident they were AI [24]. Sameness costs more than glitches.

Fix: real product footage over an AI background, text and logos added in editing, human or directed voice.

Do not remove watermarks, provenance data or legally required AI labels. New York and EU disclosure rules are reported to have started in 2026. Check the current law for each client market.

## 10. How humans write, compared with AI

**Our own count (Measured).** 450 matched pairs of blogs, news and academic writing from the HAP-E mini set [25]: a human text and GPT-4o's version of the same piece. We also ran 2,500 finance answers and 2,500 Reddit answers against 2023 ChatGPT [26].

| Trait | Human | GPT-4o | Pairs where the difference holds |
|---|---|---|---|
| Average words per sentence | 22.8 | 21.1 | No real difference (52%) |
| Variation in sentence length (spread divided by average) | 0.55 | 0.34 | Human more varied in 95% |
| Sentences of 12 to 28 words | 49% | 71% | AI higher in 88% |
| Sentences of 7 words or fewer | 14% | 5% | Human higher in 59%, AI in 11% |
| Average letters per word | 4.8 | 5.6 | AI longer in 99% |
| Noun-heavy words (-tion, -ment, -ity) per 1,000 | 31 | 56 | AI higher in 95% |
| Trailing -ing phrases per 1,000 | 2 | 11 | AI higher in 94% |
| Stock AI words per 1,000 | 0.5 | 10 | AI higher in 92% |
| Groups of three per 1,000 | 0.9 | 3.4 | AI higher in 63% |
| Numbers per 1,000 | 20 | 5 | Human higher in 83% |
| Names (capitalised words inside a sentence) per 1,000 | 62 | 23 | Human higher in 92% |
| Brackets per 1,000 | 9.5 | 2.5 | Human higher in 66% |

What this means:

- Do not shorten every sentence. The averages match. AI clusters in the middle; people mix very short and long.
- Plain words matter more than any single banned word. Word length separates the pairs almost perfectly.
- People put facts in: numbers, names, places, asides in brackets. AI fills the same space with general statements.
- People change style with the job. Casual words (probably, really, a lot) run at 7.6 per 1,000 in blogs, 3.5 in news and 0.3 in academic writing. Do not make a formal report chatty.
- The 2023 ChatGPT answers show the same rhythm gap (84% and 77% of pairs) but few stock words or trailing -ing phrases. Word lists age.

**Check against 2025 models (Measured) [32].** 729 answers of 200 words or more from Claude 4, GPT-4.1, o3, Gemini 2.5 and others, compared with the same human texts. These are not matched pairs, so differences in topic play a part.

| Trait, plain paragraphs only | Human blogs | Human news | Academic | AI 2025 | Claude 2025 |
|---|---|---|---|---|---|
| Variation in sentence length | 0.62 | 0.61 | 0.41 | 0.45 | 0.37 |
| Letters per word | 4.2 | 4.7 | 5.4 | 5.3 | 5.7 |
| Noun-heavy words per 1,000 | 10 | 19 | 59 | 51 | 50 |

- The rhythm gap is much smaller than with GPT-4o, and the ranges overlap. Use it as a weak sign only.
- Long words and noun-heavy phrasing hold up best.
- Layout is a strong habit in these chat answers: 62% of words sit in lists or tables, 45 bold phrases per 1,000 words, 58% of headings in Title Case, 48% of bullets open with a bold label.
- Lists of three concrete things are normal in human writing, so they are not counted in the checker's total.

Limits of the matched-pair table: the AI texts are from 2023 and 2024 models, not current ones. GPT-4o was continuing a text it had not seen the end of, which partly explains the missing facts. Names and noun-heavy words are rough pattern counts. Em dashes could not be compared, because this dataset turned the AI's dashes into hyphens; the em dash figures in section 1 are Pangram's.

**What professional editors change (Measured) [27].** 18 trained creative writers made 8,035 edits to 1,057 AI paragraphs. Figures are from a summary of the paper, not checked line by line.

- Awkward wording 28%, poor sentence structure 20%, over-explaining 18%, clichés 17%. The rest: purple prose, lack of detail, tense slips.
- They replaced text 74% of the time, deleted 18%, added 8%.
- Readers ranked writer-edited text first, AI-edited second, raw AI last.
- AI editing was good at simplifying ornate writing, weaker on clichés (it swapped one for another), and mostly failed at adding specific detail.

So a tool can do the simplifying and cutting. Missing specifics must be flagged to a person, never invented.

**Craft advice (Guidance).** Use plain words, cut what is not needed, and let the rhythm follow the ideas [28].

**Websites, extra numbers.** A scan of recent Show HN sites found 22% with four or more AI design patterns [29]. A news report on it gives single patterns [30]: gradients 28%, centred title 23.5%, default shadcn/ui 23.5%, permanent dark mode 20%, identical feature cards 20%, coloured stripe on cards 13%, statistics banner 12%, all-caps labels 10.5%. The two sources disagree on sample size, so treat these as rough. The author estimates 5 to 10% false positives and says one pattern proves nothing.

**Presentations, human process (Opinion, seller of templates) [31].** Start from the answer, write the storyline so the titles alone read as one argument, one point per slide, a source on every data slide, then cut repeated slides and fix spacing, alignment and footnotes. AI decks skip the pruning and the last step.

## Sources

1. Pangram, Signs of AI writing (vendor data): https://www.pangram.com/signs-of-ai-writing
2. Wikipedia, Signs of AI writing: https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing
3. Reinhart et al., PNAS 2025: https://arxiv.org/html/2410.16107v2
4. Russell et al., ACL 2025: https://arxiv.org/html/2501.15654v2
5. "Claude tells", hosted at MIT, author not named: https://web.mit.edu/phillipi/www/claude-tells.pdf
6. 925 Studios: https://www.925studios.co/blog/ai-slop-design-tells
7. Landing Doctor (sells audits): https://landingdoctors.com/guides/why-ai-landing-pages-convert-worse
8. IGenBench, ACL 2026: https://arxiv.org/html/2601.04498v1
9. Urban Institute style guide: https://urbaninstitute.github.io/graphics-styleguide
10. DEV Community on GPT Image 2: https://dev.to/jacob_is_surfing/why-gpt-image-2-infographics-often-look-ai-generated-2eeh
11. Venngage (sells a design tool): https://venngage.com/blog/ai-slop-in-design/
12. Datawrapper: https://www.datawrapper.de/blog/text-in-data-visualizations
13. Anthropic frontend-design skill: https://raw.githubusercontent.com/anthropics/skills/main/skills/frontend-design/SKILL.md
14. Crazy Egg: https://www.crazyegg.com/blog/ai-tool-homepages/
15. Plus AI (sells slides software): https://plusai.com/blog/how-to-make-ai-slides-that-dont-look-like-ai-slop
16. 2Slides (sells slides software; its figures are unverified): https://2slides.com/blog/why-ai-slides-look-fake-and-how-to-fix
17. Macabacus (sells review software): https://macabacus.com/blog/review-ai-generated-models-decks
18. ICAEW: https://www.icaew.com/insights/viewpoints-on-the-news/2026/jun-2026/how-to-identify-ai-errors-in-financial-models
19. Vincent Schmalbach: https://www.vincentschmalbach.com/how-to-check-an-ai-built-financial-model/
20. AI Smells: https://aismells.pages.dev/emphasis-epidemic.html and Popular AI: https://www.popularai.org/p/how-list-formatting-makes-chatgpt-style-writing-easy-to-spot
21. Kellogg Insight: https://insight.kellogg.northwestern.edu/article/ai-photos-identification
22. Larry Jordan: https://larryjordan.com/articles/where-ai-video-still-breaks-in-product-content/
23. Popular Science, 2024: https://www.popsci.com/diy/how-to-spot-ai-generated-video/
24. Ipsos, 2026: https://www.ipsos.com/en-us/ai-ads-are-good-enough-and-thats-problem
25. HAP-E mini, paired human and AI texts (MIT licence): https://huggingface.co/datasets/browndw/human-ai-parallel-corpus-mini
26. HC3, paired human and ChatGPT answers (CC BY-SA 4.0): https://huggingface.co/datasets/Hello-SimpleAI/HC3
27. Chakrabarty et al., CHI 2025: https://arxiv.org/html/2409.14509v5
28. Paul Graham, Good Writing: https://paulgraham.com/goodwriting.html
29. Adrian Krebs, design slop scoring: https://www.adriankrebs.ch/blog/design-slop/
30. GIGAZINE on the same scan: https://www.gigazine.net/gsc_news/en/20260423-design-slop
31. Slideworks: https://slideworks.io/resources/how-consulting-decks-differ-from-ai-generated-decks-and-how-to-use-ai-well
32. LMArena human preference set, 2025 (CC BY 4.0): https://huggingface.co/datasets/lmarena-ai/arena-human-preference-140k

Could not be read: the Kim Witten article on Medium, and pages from Fast Company, Inc. and Darwin Apps.
