# Design brief: AI co-author in the Yoma partner portal

New idea for GenU · BBS consulting team · 1 December 2026 · Status: concept and mock-up only.
Everything named below (Arewa Tech Hub, the Green Jobs Fair, links, people) is **fictional sample data** from the team's
shared mock data. Figures marked **[assumption]** are ours and have not been measured; GenU should replace them.

## 1. Who it is for

- **Partner organisations** that list opportunities on Yoma, especially small ones with no comms staff: an events hub,
  a six-person solar business, a youth network. Example: *Arewa Tech Hub* (events partner, Kaduna).
- **GenU operations**, who today chase partners about incomplete or broken listings after they go live.
- Indirectly, **young people**, who get listings with a date, a time, a place and a working link.

## 2. How it is done today

A partner fills in Yoma's listing form: **8 steps** (General, Details, Rewards, Skills, Keywords, Verification,
Credential, Preview). The API's validator requires a title and a summary (150 characters each), a description, type,
at least one category, country and language, a start date, an incentive choice, effort (except jobs), and an
application deadline for jobs: about 10 required fields.

Then it is **published with no content review**. An approved partner's listing is public at once; the validator checks
only that fields are present and well-formed. Nothing checks that the link opens, the dates are real or the text matches
(Ziqi team review of the code, `zeki-vs-current-review.md`). In Yoma's public catalogue on 24 Nov 2026,
**2,211 of 2,411 live learning listings (92%) had no end date** and 15 had no link.

## 3. The time and cost of not having it

| | Today | With the co-author |
|---|---|---|
| Partner time per listing | 30 min **[assumption]** | 10 min **[assumption]** |
| Partner time per month (500 new listings **[assumption]**) | 250 h | 83 h: **about 167 hours saved a month** |
| Missing facts (time, access, link) | Found by young people, or by GenU after publishing | Asked before publishing |
| GenU follow-up on incomplete listings | 10% of listings × 15 min = 12.5 h a month **[assumption]** | Lower; not estimated |

Not having it also means fewer listings from small partners who give up on an 8-step form **[assumption: no drop-off
data exists yet]**, and listings that young people cannot act on (no time, no link, no access information).

## 4. The idea in one sentence

**A partner types one line about their opportunity, and an AI co-author drafts the whole Yoma listing, quoting its
source for every field and asking about anything missing, for the partner to check, Ziqi to check, and the partner to
publish.**

It answers the use case Yoma scored highest for partners in its AI use-case note (19 Nov 2026): *AI-assisted opportunity
management (co-author for partners)*, 28/30 (summed up in Ziqi's iteration 4 plan as "co-author and check listings before they publish"). Ziqi already
built the check; this is the co-author.

## 5. The flow (mock-up screens 1 to 5)

1. **Describe it in one line.** *"Green jobs fair at our hub on 12 Dec, solar and recycling companies coming, free,
   bring your CV"* and the type (Event).
2. **AI draft in the listing form.** Yoma's own fields are filled and each is marked *Drafted by AI: check this*, with
   the words it came from. Words the AI added that are not in the note (*"20-minute CV clinic"*, *"ages 18 to 35"*) are
   highlighted. Missing facts become **questions**, not guesses: start and end time, step-free access, registration
   link, venue.
3. **Partner checks and answers.** Confirms or deletes each highlighted phrase, edits the summary, answers the four
   questions, sets the reward (20 ZLTO). Rewards and verification are never drafted.
4. **Ziqi checks before publishing.** Ziqi's existing pre-publish check (rule-based) runs: link works, dates are real,
   data complete, no fee; one advisory fix (add step-free access under Accessibility). Expected grade B.
5. **Published.** *Kaduna Youth Green Jobs Fair* is live with a small note: *Drafted with AI, checked by Ziqi,
   confirmed by partner.*

## 6. Data it would use

- **Yoma:** the partner's note and chosen type; the organisation profile (name, location, partner type); Yoma's lookup
  lists (types, categories, countries, languages, the skills list) so the draft only uses values Yoma accepts; the
  listing form's rules (field lengths, required fields); Ziqi's pre-publish check and grade.
- **YoID:** **no young person's data.** The link to YoID is downstream: the skills picked are from the same list YoID
  credentials use, so a verified completion can later land in a young person's YoID.
- **Logged for GenU:** model, tokens, cost and outcome per draft, in Ziqi's existing AI usage log.

## 7. What it would take to build

- **Already built (Ziqi branch):** the pre-publish *Ziqi check* panel on the listing form, its draft-check endpoint, a
  switchable AI provider (a free local open model or Claude), per-run token and cost logging, and an empty *Draft this
  for me* slot ("Available when AI is configured") behind an `ICourseQualityDraftSuggester` interface that today
  suggests only summary, dates and skills from a link.
- **New:** extend that interface from "a link" to "a partner's note" and to all text fields; a structured output with a
  source quote per field and a list of questions; a check that every chosen category or skill exists in Yoma's lists
  and that every quoted source is really in the note or profile (anything else is highlighted); the *Start with one
  line* card, the per-field *Drafted by AI* markers and the questions panel in the web form; one new Ziqi check (*AI
  text confirmed*).
- **Effort [assumption]:** about 4 weeks for one API and one web developer, plus 1 week testing on 50 real partner notes
  with GenU operations, in English first.

## 8. Risks and how the design handles them

| Risk | Handling |
|---|---|
| **Hallucinated facts** (the sample draft itself adds "ages 18 to 35" and a "20-minute CV clinic") | Every field quotes its source; added words are highlighted; the partner must confirm each one; Ziqi's *AI text confirmed* check fails while any is unconfirmed. |
| **AI publishes on its own** | It cannot: the co-author has no save or publish action. Only the partner publishes. |
| **Wrong but plausible listing goes live** | **Ziqi checks the draft before publishing** (links, dates, completeness, fees) and grades it after. |
| Partners click through without reading | Confirmation is per field, not one button; GenU can sample AI-drafted listings in Ziqi's review queue. |
| Notes contain personal data (a phone number) | Strip numbers and emails before the AI call; nothing about young people is sent. |
| Cost or provider outage | The form works without the AI; a local model costs $0 in tokens; monthly cap per partner. |
| Notes in Hausa, Yoruba or Pidgin | English first; test other languages before turning them on. |

## 9. Cost per draft

Method: token estimate × price per million tokens × monthly volume.

- **Tokens per draft [assumption]:** call 1 (draft): about 2,400 in (instructions, Yoma's field rules and lists, the
  partner profile, the note) and 700 out (fields, quotes, questions). Call 2 (redraft after answers): about 3,200 in and
  500 out. **Total about 5,600 in and 1,200 out.** For scale, Ziqi's local model used about 1,100 in and 300 out per
  course check (8 courses, 28 Nov 2026).
- **Volume [assumption]:** **500 new hand-written listings a month** across Yoma partners (imports and partner syncs do
  not need it). GenU can confirm from opportunity-creation logs; 2,000 a month shown as a high case.

| Model (price in / out per million) | Per draft | 500 a month | 2,000 a month |
|---|---|---|---|
| Local open model ($0 / $0) | $0 | $0 (hosting only) | $0 (hosting only) |
| Claude Haiku 5.5 ($0.10 / $0.50) | $0.0012 | **$0.58** | $2.32 |
| Claude Sonnet 5.5 ($2 / $10) | $0.023 | $11.60 | $46.40 |
| Claude Opus 5.5 ($4 / $20) | $0.046 | $23.20 | $92.80 |

Ziqi's pre-publish check is rule-based and adds no token cost. **Recommendation:** start on Haiku 5.5 (well under $1 a
month at the assumed volume) and compare a local open model on the same 50 notes; the model is a configuration switch.
