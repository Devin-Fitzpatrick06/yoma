# Final presentation: Jongmin's slides (Ziqi, Phase 1)

Slide text ready to paste into Charisse's master template. Every number is either measured, with its source named, or
marked **[assumption]**. Replace each assumption with GenU's own figure if they give one.

Contents:

- Midterm recap, Slide 2: What We Changed (Jongmin)
- Phase 1, Slide 1: Roadmap (Charisse's template; Jongmin supplies the line)
- Phase 1, Slide 2: Cost & Handover
- The team's standard cost method (proposed; use it for all four phases)
- Handover package checklist (Ziqi)
- New idea: AI co-author, in `new-idea-ai-co-author/`

---

## Midterm recap, Slide 2: What We Changed

Title: **What we changed since the midterm.**

Each row is before → after, the feedback point it answers, and the new rubric criterion: the time and cost of not having
the feature.

| Prototype | Feedback point | Before (midterm) | After (final) | Time and cost of not having it |
| --- | --- | --- | --- | --- |
| **Ziqi** | "Show AI end to end in Yoma, with cost" | Rules only, with AI as an optional add-on that had never run | A live AI check through Yoma's backend on a free local model, with tokens and cost per run on the reviewer card; one setting swaps the model (local, government-hosted or Claude) | No listing gets a content check today: about 300 reviewer-hours per full pass **[assumption: 4 min per listing]** |
| **Ziqi** | "Beyond courses" and "dead links across Yoma, YouthHub and 1MiO" | Courses only | Events, impact actions and jobs audited (jobs also graded A–D); a link-health checker that works on any platform, with or without Yoma | Dead links are found by youth clicking them; no platform checks links today |
| **Ziqi** | "Partner badges" and "outcomes in the score" | Not built | Bronze to Platinum partner badges; learner outcomes shown, and in the rubric at weight 0 until real data exists | — |
| **PathFinder** | *(Anagha to confirm)* "Build on Yoma's FunDoo WhatsApp work" | *(Anagha)* | RapidPro flows with the Skills Backpack, a plan across P2E, Yoma and imaGen, and mocked YoID writes | *(Anagha)* |
| **SkillLens** | *(Charisse to confirm)* "Design the credential into YoID" | *(Charisse)* | The passed challenge issues a Skill Credential, written to YoID as a mock-up; documentation | *(Charisse)* |
| **YoCV** | *(Nathan to confirm)* "Credential loop with QR" | *(Nathan)* | The LLM strengthens the CV with verified and self-declared kept apart; a signed QR an employer scans | *(Nathan)* |
| **All four** | "Feels like four separate tools" | Four separate demos | One click-through for one user: Saved Opportunity → Learning Plan → Skill Credential → Job Application → back to the listing; tested 62/62 | — |

Speaker note: the last row is the bridge into the phase sections.

---

## Phase 1, Slide 1: Roadmap

- Journey step: **Sign-up and discovery**
- One line: **Ziqi checks every Yoma listing (courses, jobs, events, impact actions) so that what a young person finds and
  saves is real, open and worth her time.**
- Hands on: **Saved Opportunity**, the verified solar trainee job Halima saves. PathFinder's roadmap slide must use the
  same name.

---

## Phase 1, Slide 2: Cost & Handover

Title: **What Ziqi costs, what it saves, and how GenU takes it over.**

### Block 1: Cost estimate and assumptions

| Model | Cost per AI check | Per month, Yoma (≈2,500 checks) | Yoma + YouthHub + 1MiO (≈7,500) |
| --- | --- | --- | --- |
| Local open model (government-hosted) | **$0** in tokens; about 80 s of CPU | $0 in tokens; about 55 CPU-hours | $0 in tokens; about 165 CPU-hours |
| Claude Haiku 5.5 | $0.0003 | **≈ $0.70** | ≈ $2 |
| Claude Sonnet 5.5 | $0.0053 | ≈ $13 | ≈ $40 |
| Claude Opus 5.5 | $0.0107 | ≈ $27 | ≈ $80 |

Footnotes for the slide:

- **Tokens, measured:** 8 live AI checks averaged 1,105 tokens in and 313 out, on 28 Nov 2026, from Ziqi's own usage
  panel.
- **Prices:** per million tokens in/out. Haiku $0.10/$0.50, Sonnet $2/$10, Opus $4/$20. Check before quoting externally.
- **Volume [assumption]:** each live course, event and impact action (≈2,460) is re-checked once a month, plus new
  listings. The 7,500 figure for three platforms is a **[guess]** until GenU gives catalogue sizes.
- **No-AI parts:** jobs, link health and grading use no AI, so they cost $0 in tokens.

Headline: **auditing Yoma's whole catalogue every month costs under $1 on a small model, and $0 in tokens on a model the
government hosts.**

### Block 2: The cost of not having it

- **What Yoma checks today** (from its code): nothing checks a listing's link, dates or content. An approved partner's
  listing is public at once and is removed only when its end date passes.
- **Manual equivalent [assumption]:** about 4 minutes per listing × 4,460 listings ≈ **300 hours per full pass**, or about
  **$3,000 a pass at $10 an hour**.
- **Hidden cost:** youth waste time on dead or expired links and lose trust, and partners are never told their listing
  is broken.

### Block 3: What is live, rule-based and mocked

- **Live:**
  - the Yoma catalogue (≈2,400 courses, 2,000 jobs, events, impact actions);
  - real link checks and page reading;
  - the AI check on a local model.
- **Rule-based:**
  - every pass or fail and every A–D grade;
  - partner badges.

  The AI can only lower a result, never raise it.
- **Mocked or synthetic:**
  - the demo learners and the outcome figures;
  - the YoID writes in the connected journey;
  - Halima and her solar job (shared fictional data).

### Block 4: Handover plan

- **How it enters GenU's systems:** it is already built inside Yoma's own codebase, and every feature is off by default.
  1. Yoma's API owner (Adrian) and web owner (Jason) review it.
  2. It is merged into Yoma's main branch.
  3. It is switched on in Yoma's test environment.
  4. The AI setting is pointed at GenU's or a government's model.
- **Still missing:**
  - checking its verdicts against human ratings (a 100-course sample is ready but not yet rated);
  - real outcome data;
  - a load test;
  - "draft this for me" for partners (the new idea).
- **What it would take [assumption]:** about 2–3 weeks of engineering for review, merge and rollout to the test
  environment, plus 1–2 weeks of validation with GenU reviewers.

---

## The team's standard cost method (proposed for all four phases)

So that the four Cost slides add up, everyone uses the same three numbers and the same prices:

1. **Tokens per run.** Measure it from a real run where possible (Ziqi: 1,105 in and 313 out). Otherwise estimate it as
   prompt length plus output length, and say so.
2. **Cost per run** = tokens in × price in + tokens out × price out, per million tokens:

   | Model | In ($ per million) | Out ($ per million) |
   | --- | --- | --- |
   | Local open model | 0 | 0 |
   | Claude Haiku 5.5 | 0.10 | 0.50 |
   | Claude Sonnet 5.5 | 2 | 10 |
   | Claude Opus 5.5 | 4 | 20 |

3. **Monthly cost at GenU's scale** = cost per run × runs per month. State the volume assumption: catalogue size, users,
   or chats per month.

Every slide shows the local model ($0 in tokens) next to one hosted model, and marks each assumption.

---

## Handover package checklist (Ziqi, all in this repository)

| Required | Where |
| --- | --- |
| Code with setup instructions, no keys or secrets committed | `docs/ziqi-handover/SETUP.md`; keys are only ever passed through environment variables |
| Prompts, rubrics and test cases as files | `docs/ziqi-handover/prompts/`, `rubrics/`, `test-cases/` (kept in step with the code by a test) |
| What is live, rule-based and mocked | `docs/ziqi-handover/LIVE-RULES-MOCKED.md` |
| Known limitations and next steps | `docs/ziqi-handover/LIMITATIONS-AND-NEXT-STEPS.md` |
| Connected journey | `docs/work/active/course-quality-judger/connected-journey.md`, and https://github.com/jchae7/genu-connected-journey |
