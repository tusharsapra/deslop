# Websites and landing pages

A page is slop when it could belong to any company in the field. New colours do not fix that. Get the message right first, then the proof, then the look.

## 1. Look at it as a visitor

Work on a copy of the page or project folder. Then:

```
node scripts/page.mjs <index.html | http://localhost:3000 | https://...> <work folder> --name home
node scripts/check.mjs <work folder>/home.html
```

The first command opens the page on a desktop and a phone, saves a picture of each, and lists what looks AI-made, what is broken, and what needs proof. Open both pictures. The second checks the wording as the visitor sees it, which works for React, Vue and other built pages too. For a project, start its own dev server and give that address.

If you only have a web address and no files, you cannot change the page. Deliver the change list with ready-to-paste text and code.

## 2. Message

Read only the first screen. It must answer three questions: what is it, who is it for, and what do I do next. Then:

- **Headline:** "Streamline your workflow" fits anyone. Say the thing itself, with facts from the page: "Billing and table orders for restaurants, ₹300 per user a month".
- **Each feature** says what the visitor can do, in place of an adjective. "Lightning fast" and "powerful" tell nobody anything.
- **Buttons** say what happens next: "Start the 14-day trial" beats "Get started". One main action per screen.
- **Objections:** price, setup, switching, what happens to my data. If the page never answers one, ask the user. Do not write the answer yourself.
- **Order:** hero, three cards, quotes, pricing, FAQ, in that order, is the default. Keep only the sections that do some work.
- Keep search keywords, the page title's main term, form names and tracking code.

## 3. Proof

Every one of these is a promise in the client's name. Leave out nothing silently, and approve nothing yourself:

- customer quotes, names, photos and logos
- numbers: users, uptime, savings, ratings, years
- badges, certificates, "as seen in", guarantees

Names such as Sarah Johnson at TechCorp, and photos from randomuser.me, are nearly always invented. Take an obviously invented quote out of the copy, record it under "Removed on purpose", and ask for a real one. A publishable page must not carry a made-up customer; that can break advertising law. Do the same with a claim the page itself shows to be a placeholder, such as a rating inside a widget marked "replace with actual code". Keep any other claim that might be true, and put it in the questions. If the user says the page is only a demo, leave these alone.

## 4. Look

Brand colours, fonts and logo stay. If the user has none, change as little as removes the default look:

| Sign | Repair |
|---|---|
| Purple to blue gradient, glow, frosted glass | One solid brand colour and plain backgrounds |
| Three identical cards with an icon in a circle | A list, a table, a real screenshot, or cards sized by importance |
| Emoji as icons | Nothing, or one consistent icon set |
| Small spaced capitals above each heading; 01, 02, 03 on things with no order | Remove |
| Row of giant statistics | One sourced number, in a sentence |
| Pill label over the headline, two buttons side by side | Remove the pill; one button and one text link |
| Everything centred | Left-align anything longer than two lines |
| Fade-in on every section, lift on every hover | Remove. Text that waits for a script can stay blank |

Do not swap one default for another: cream with terracotta and a serif headline, or near-black with acid green, are today's versions of the purple gradient. Avoid a full redesign unless asked. The client approved this page once and should still recognise it.

## 5. Finish

Fix without asking: dead links that have an obvious target on the page, missing alt text for pictures you can see, faint text, small tap targets, sideways scrolling on phones, the tab title, the search description, page language, heading order, an outdated copyright year, builder badges (check that the user's plan allows it), lorem ipsum that has a real replacement on the page.

Ask about: links with no target, forms that go nowhere, missing legal pages, the share picture, analytics.

Keep the code as you found it: same framework, same class names, no new libraries. Do not reformat files. Small edits are easier for the user's developer to accept.

## 6. Check

Run `page.mjs` again on the clean copy and look at both pictures next to the first ones. Then run `compare.mjs` on the two saved `.html` files. Click through the menu, buttons and form if the page runs locally.

Clean copy: `<name>-clean.html`, or for a project a folder or branch the user can compare. In the change list, group by section of the page, top to bottom.
