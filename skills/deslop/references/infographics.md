# Infographics and charts

Accuracy first. In a study of 600 AI-made infographics, the drawing matched the data in only about a quarter of checks, and even the best model got every detail right in just under half. A tidy chart with wrong bars is worse than an ugly one.

## 1. List what is in it

Open the picture and look closely. Zoom in with `node scripts/look.mjs chart.png <work folder>`, which saves enlarged tiles (`--crop x,y,w,h` for one part). Write down every piece of text, every number, every colour and what it stands for, and every logo, icon and photo. This list is your record of what must survive.

If the user has the data (a spreadsheet, a report, the prompt used), check against that. The data wins over the picture.

## 2. Check it

**Data**
- Every item is there once. No repeats, no extras.
- Each bar, slice, line and bubble matches its number. Measure: a value of 6 should be a quarter as long as 24.
- Parts add up. Shares of a whole come to 100, or a note says why not.
- Items are in a sensible order, usually by size or time.

**Reading it**
- Heading states the finding, not the topic. Write it only from what the data shows, in the past tense if the data is old.
- Units are stated once, clearly: %, ₹ lakh, users, per year.
- X and y axes are named, with units and even steps. If every bar carries its value, drop the axis and gridlines.
- Bars start at zero. No 3D and no second axis.
- A legend explains every colour used. Better still, label the items directly. No colour appears that the legend does not explain.
- Period, place and sample are given. There is a source line.

**Text**
- Spelling, letter by letter. Picture models write "WetChat" and "FIGLRES", and names suffer most.
- Sentence case in place of all capitals. Labels horizontal, dark, and large enough to read at the final size.

**Look**
- Colour means something. No decorative icon on every card, no box around everything, no gradient or glow without a purpose.
- Flags, logos and symbols are right and undistorted.
- One thing stands out first.

## 3. Never guess

You may fix what the picture itself, the data, or plain general knowledge settles: a misspelt well-known name, a bar drawn at the wrong length for its printed value, a missing axis label when the unit is stated elsewhere.

Ask about anything else: what an unexplained colour means, which of two entries is right, a missing unit, a source, a value that cannot be read. In the clean copy, leave the doubtful item visibly unresolved: keep the printed value, use a neutral colour, and leave the source line for the user to supply. Mark the copy as a draft in the hand-over. Do not print a guess, and do not print "source needed" on something that could go straight to a client without you saying so.

## 4. Choose the smallest repair that works

1. **Source file available** (SVG, HTML, Excel, slides): edit a copy of that. Real charts in Word, PowerPoint and Excel files can be repaired in place with `office.mjs`: `{ "chart": "chart1", "title": "...", "categoryAxis": "...", "valueAxis": "...", "legend": "top|bottom|left|right|none", "startAtZero": true, "why": "..." }`. The data and colours stay as they are.
2. **Flat picture with one or two small faults:** put the original in an HTML page as the background, place the missing legend or label over it in matching type, and render. Everything else stays untouched.
3. **Flat picture with wrong data or broken text:** rebuild the chart. Do not ask an image model to redraw it; that brings new errors.

## 5. Rebuilding

Write one HTML or SVG file at the original's size and shape, with real text and bars computed from the numbers (`width = value / max * length`), never placed by eye.

Keep the user's identity: the same colours, similar type, logo and overall arrangement. A client who approved the first version should recognise it. Reuse logos and photos by cropping them from the original image with CSS, and do not redraw them. Fonts must exist on the computer; name a fallback.

Avoid swapping their AI look for yours. Skip cream backgrounds with terracotta accents, serif headlines with one italic word, small letter-spaced capitals above the heading, rounded cards around everything, coloured side stripes and a "Key insight" box.

Usual shape: finding as the heading, then a subtitle with what is measured, unit, place and date, then the chart with direct labels, then notes and source in small type.

Save `<name>-clean.svg` or `.html` so the text stays editable, and render `<name>-clean.png` at the original size or twice that:

```
node scripts/render.mjs chart-clean.html chart-clean.png --width 1024 --height 1024 --scale 2
```

## 6. Check the result

- Open the PNG. Nothing overlaps, is cut off or falls back to an odd font.
- Go through the list from step 1 and tick off every item. `compare.mjs` cannot read pictures, so type the original's text into a .txt file and compare that with the clean HTML or SVG.
- Check three marks against their numbers, including the smallest.
- In the change list, show the data you used as a small table so the user can check it in one look.
