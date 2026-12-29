# Presentations

Someone should be able to read only the slide titles, in order, and get the whole argument. AI decks fail that test: each title names a topic and every slide has the same shape.

## 1. Read and look

```
node scripts/check.mjs deck.pptx
node scripts/office.mjs read deck.pptx
node scripts/render.mjs deck.pptx deck.pdf
```

Open the PDF and look at every slide (for a long deck, `--pages 1-8` and so on makes smaller files). `read` lists each shape with its number, position and text, plus speaker notes and charts.

Ask how it will be used if that is not clear. A deck that is presented needs few words. A deck that is sent has to explain itself.

## 2. Story

- Write down the titles in order. Does each one say something the audience did not know? "Market overview" becomes "Repeat customers bring in 62% of sales", using a figure on that slide. If the slide supports no conclusion, it may not be needed.
- One idea per slide. Split a slide that holds two, and remove one that only repeats another.
- Cut the agenda on a short deck, the "Thank you / Questions?" slide, and "Deep dive" dividers. End on the decision or next step you want.
- The same figure must have the same value everywhere. If two slides disagree, ask which is right.

## 3. Slides

- **Text:** cut paragraphs to what must be seen, and move the rest into the speaker notes. Nothing important may disappear. Bullets need not come in threes, or in the same number on each slide.
- **Charts:** follow [infographics.md](infographics.md). Titles, axis names, legend and zero start can be changed directly in real charts. A chart pasted as a picture cannot; ask for its data.
- **Figures** need a source line on the slide. Ask for it if there is none.
- **Look:** remove the bar beside every block, small capitals above titles, boxes around everything, stock handshake photos, emoji. Keep the client's template, colours and fonts. Avoid small text: 12 pt is about the least for a sent deck, 18 pt for a projected one.
- **Finish:** slide numbers, one date format, no empty "Click to add text" boxes, alt text on pictures and charts, disclaimers still there.

Leave deliberate flaws to others. A tilted picture does not make a deck human.

## 4. Edit a copy

```
node scripts/office.mjs apply deck.pptx edits.json deck-clean.pptx --changes deck-changes.md
```

```json
{
  "questions": ["Where does the 62% on slide 4 come from? The deck gives no source."],
  "edits": [
    { "id": "4.1.1", "old": "Market Overview", "text": "Repeat customers bring in 62% of sales", "why": "The title now says what the slide shows" },
    { "id": "4.2.3", "old": "Leverage synergies", "delete": true, "why": "Said nothing" },
    { "id": "5.2.1", "old": "Retention is", "text": "...", "bullet": false, "after": ["Another paragraph."], "why": "..." },
    { "id": "4.notes.1", "old": "Talk about", "text": "...", "why": "Detail moved here from the slide" },
    { "shape": "4.6", "delete": true, "why": "Decorative bar" },
    { "shape": "4.5", "alt": "Bar chart: sales by customer type, 2025", "why": "For screen readers" },
    { "chart": "chart2", "title": "Repeat customers spend twice as much", "valueAxis": "Sales (₹ lakh)", "categoryAxis": "Customer type", "legend": "none", "startAtZero": true, "why": "..." },
    { "slide": 12, "old": "Thank you", "delete": true, "why": "Empty closing slide" },
    { "slide": 9, "moveTo": 3, "why": "The result comes before the method" }
  ]
}
```

- Paragraph numbers are slide, shape, paragraph. Table cells look like `6.3.r2c1`. All numbers refer to the original file, even after a slide is deleted or moved.
- `old` is the start of the present text, as for Word files. A shape with text also needs `old` when you delete it.
- Pictures, charts and tables need `"force": true` to delete. Say so in the change list.
- Nothing is saved unless every edit works. The tool keeps fonts, animations and layout. It cannot add slides, move boxes or change the template. For those, give the user the instruction, or use another PowerPoint tool on the clean copy.

## 5. Check

Render the clean copy and look at every slide again. A longer title may wrap or run into the box below it, so shorten it. Run `compare.mjs`, then read the titles in order one last time.

Check once more for text that was hidden from view: speaker notes with chatbot phrases, hidden slides, comments, and file properties naming the tool. Clients see these.
