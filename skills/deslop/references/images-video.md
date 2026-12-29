# Images and video

A picture is slop when a client looks twice for the wrong reason: a hand that holds nothing, a sign in no alphabet, a product that changes shape. Many of these cannot be repaired by editing. Finding them, repairing what is safe, and saying clearly what must be made again is the job.

## 1. Look closely

```
node scripts/look.mjs photo.png <work folder>                       facts and nine enlarged tiles
node scripts/look.mjs photo.png <work folder> --crop 200,650,260,260    one part, enlarged
node scripts/look.mjs clip.mp4  <work folder>                       facts, cuts, and a sheet of 16 frames
node scripts/look.mjs clip.mp4  <work folder> --from 1.8 --to 2.6 --frames 24
```

Open what it saves. Faults hide at the edges and in the background, so go tile by tile. For video, take a closer look around each cut, each hand, each product and any text. You cannot hear sound: ask the user to listen, or work from the script or captions.

## 2. Check

**People:** count fingers and follow each arm back to a shoulder. Teeth, ears, glasses, hair edges. Skin like wax. Faces in a crowd that melt or repeat.

**Things:** hands that really hold what they hold. Straps, handles, wheels and cables that start and end somewhere. Tools and instruments that could work.

**Text and symbols:** read every sign, label, screen and T-shirt letter by letter, in every language you can. Flags, maps, uniforms, currency, plugs, number plates and which side the traffic drives on.

**Light:** shadows and reflections agree. Is there a lamp behind that beam? Does the picture on the phone match the scene?

**The client's product:** shape, colour, logo, label and number of buttons, against a real photo. This one matters most. If there is no real photo to compare with, ask for one.

**Style:** glossy, over-lit, orange and teal, everything in sharp focus, everybody smiling at nothing. Would a real photo do this job better? It usually would.

**Video, also:** things that appear, vanish or change between frames. A person who looks different after a cut. Movement that ignores weight. Text that shimmers. Many short clips with no story: who wants what, and what changes?

**Voice and captions:** run `check.mjs` on the .srt, .vtt or script. Read it aloud. People speak in shorter words, and in fragments. Check names, numbers and the spelling of brands in captions.

## 3. Decide for each fault

| Fault | Do |
|---|---|
| Colour cast, too much gloss or contrast, wrong crop or size | Repair in a copy |
| Small fault at an edge or in the background | Crop it out, if nothing important goes |
| Garbled sign, label or screen text | Cover it with real type, if the surface is flat and the right words are known. Otherwise make it again |
| Wrong logo or label on the client's product | Place the real logo or product photo over it. Never let an image model redraw it |
| Hands, faces, instruments, impossible objects | Make again or use a real photo. Do not patch by hand |
| Video: a fault in some seconds | Cut around it. Give exact times |
| Video: product changes shape | Real footage of the product, with AI only for the background |
| Text and logos inside generated video | Leave them out of the generated clip and add them in editing |

When something must be made again, write the brief for it: what to keep, what was wrong, what to show, and what to leave out (all text and logos). Suggest the real photo that would replace it.

## 4. Repair a picture

Build a page at the picture's own size with the original as an `<img>`, then make the change with CSS and render it:

```
node scripts/render.mjs photo-clean.html photo-clean.png --width 1024 --height 1024 --scale 1
```

- Crop: a smaller box with `overflow: hidden`, and the image shifted inside it.
- Colour: `filter: saturate(.85) contrast(.95) sepia(0)`. Keep it slight and compare side by side.
- Words: real text over the area, matched in perspective with `transform`, on a patch of the same colour.
- Keep a text version (the HTML), so the user can change it later.

This makes a PNG without the original's hidden data. If `look.mjs` reported Content Credentials or an AI mark, tell the user that the repaired copy no longer carries them, and that the AI label must be kept some other way.

Video cannot be cut with these tools. Hand over a cut list with times, the text for overlays, and corrected captions as `<name>-clean.srt`. If the user has an editor such as ffmpeg installed, make the cuts in a copy.

## 5. Limits

- Never remove a watermark, a provenance record or an AI label, and never present an AI picture as a real event, customer or place. Laws on AI labels differ by country and are changing. Ask where it will run.
- Do not alter what a real person did, wore, held or looked like. Light, colour, background and crop are fine.
- Do not add people, reviews or results that did not exist.
- Generated people as "our team" or "our customers" mislead. Ask for real ones.

## 6. Hand over

One table: where (area of the picture or time in the video), what is wrong, what you did or what is needed. Put the faults a client would notice first at the top. State plainly whether the file can be used: ready, ready after answers, or make again.
