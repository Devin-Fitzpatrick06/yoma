# Slides: New idea, AI co-author in the partner portal

Two slides for the final presentation to GenU. Text below is the exact slide text; *Notes* are speaker notes, not on
the slide. Figures marked [assumption] are ours, not measured, and must keep that label on the slide.
Screenshots are in this folder (1440 × 900 at 2×, so 2880 × 1800 px).

---

## Slide 1: Problem & Concept

**Title:** AI co-author: a listing from one line

**Left column: the problem**

- **Who:** partner organisations listing on Yoma, especially small ones with no comms staff, and GenU operations.
- **Today:** an 8-step form with about 10 required fields, then published with **no content review**. In Yoma's public
  catalogue, 92% of live learning listings have no end date (2,211 of 2,411, 24 Nov 2026).
- **Cost of not having it:** about 30 minutes per listing for a partner [assumption]; at 500 new listings a month
  [assumption] that is about **167 partner hours a month** the co-author could save. Missing times, links and access
  details are found by young people after publishing.

**Right column: the idea (large text)**

> A partner types one line, and an AI co-author drafts the whole Yoma listing, quoting its source for every field and
> asking about anything missing, for the partner to check, Ziqi to check, and the partner to publish.

**Under it, small:** *"Green jobs fair at our hub on 12 Dec, solar and recycling companies coming, free, bring your CV"*
→ **Kaduna Youth Green Jobs Fair** · Fictional sample data.

**Image:** `screen-1-describe.png`, cropped to the centre card ("Start with one line"), right-hand column under the
idea, about one third of the slide width. Optional: leave out if the slide is crowded.

*Notes:* Yoma's 28/30 AI use case is "co-author and check listings before they publish". Ziqi already built the "check"
half (the pre-publish Ziqi check panel). This is the "co-author" half, on the same form.

---

## Slide 2: Mock-up Walkthrough

**Title:** Drafted with AI, checked by Ziqi, confirmed by the partner

**Main image (left, about 60% of the slide):** `screen-2-draft-annotated.png`
Callouts are already on the image:
1. Each AI field says "Drafted by AI — check this" and quotes its source.
2. Words not in the note are highlighted to confirm or delete.
3. Missing facts become questions, not guesses.

**Second image (right, top, about 35% width):** `screen-4-ziqi-check-annotated.png`, cropped to the Ziqi check panel
and the Publish button. Caption: "Ziqi's existing pre-publish check runs on the draft. Only the partner can publish."

**Right column, under the image: three short blocks**

- **Data used:** the partner's note and type; their organisation profile; Yoma's own lists (categories, skills,
  countries, languages). No young person's data. Ziqi's check adds links, dates and completeness.
- **What it would take:** builds on Ziqi's pre-publish panel and its switchable AI provider. New: full-listing drafting
  with source quotes and questions, and one new check. About 4 weeks for two developers, plus 1 week testing with
  GenU on 50 real notes [assumption].
- **Cost per draft:** about 5,600 tokens in, 1,200 out [assumption]. Claude Haiku 5.5 $0.0012 a draft, **$0.58 a
  month** at 500 listings [assumption]; Sonnet 5.5 $11.60; Opus 5.5 $23.20; a local open model $0 in token fees.

**Footer, small:** Mock-up, not a working build. All names and data are fictional.

*Notes:* Walk the five screens if time allows (index.html, Next →): one line → AI draft → partner answers four
questions (time, step-free access, link, venue) → Ziqi check → published with "Drafted with AI, checked by Ziqi,
confirmed by partner". Point out that the sample draft itself added "ages 18 to 35" and a "20-minute CV clinic",
which the note never said: that is exactly why added words are highlighted and must be confirmed.

---

## Screenshot list

| File | Use |
| --- | --- |
| `screen-1-describe.png` | Slide 1 (optional crop) |
| `screen-2-draft-annotated.png` | Slide 2, main image |
| `screen-4-ziqi-check-annotated.png` | Slide 2, second image |
| `screen-2-draft.png`, `screen-3-confirm.png`, `screen-4-ziqi-check.png`, `screen-5-published.png` | Clean versions for the appendix or a click-through |

Regenerate after editing a screen: `NODE_PATH=/opt/node22/lib/node_modules node screenshots.js` (in this folder);
screens come from `python3 make-screens.py .`, the brief from `python3 make-brief.py`.
