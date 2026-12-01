# Regenerates the five screen HTML files: python3 make-screens.py .  (run inside this folder)
"""Writes the five co-author mock-up screens from one shared shell, so header, banner and nav stay identical."""
import pathlib, sys

OUT = pathlib.Path(sys.argv[1])
SCREENS = [
    ("1-describe.html", "Describe it in one line"),
    ("2-draft.html", "AI draft in the listing form"),
    ("3-confirm.html", "Partner checks and answers"),
    ("4-ziqi-check.html", "Ziqi checks before publishing"),
    ("5-published.html", "Published listing"),
]
STEPS = ["General", "Details", "Rewards", "Skills", "Keywords", "Verification", "Credential", "Preview"]


def banner(i):
    prev = SCREENS[i - 1][0] if i > 0 else None
    nxt = SCREENS[i + 1][0] if i < len(SCREENS) - 1 else None
    p = f'<a href="{prev}" rel="prev">&larr; Previous</a>' if prev else '<a aria-disabled="true" tabindex="-1">&larr; Previous</a>'
    n = f'<a href="{nxt}" rel="next">Next &rarr;</a>' if nxt else '<a aria-disabled="true" tabindex="-1">Next &rarr;</a>'
    return f'''<div class="mock-banner" role="note" aria-label="Mock-up notice">
  <strong>Mock-up &mdash; not a working build &middot; fictional sample data</strong>
  <span class="step">AI co-author in the partner portal &middot; Screen {i + 1} of 5: {SCREENS[i][1]}</span>
  <nav class="mock-nav" aria-label="Mock-up screens">{p}<a href="index.html">All screens</a>{n}</nav>
</div>'''


def topbar(partner=True):
    nav = ('<span>Dashboard</span><span class="on">Opportunities</span><span>Verifications</span><span>Links</span><span>Settings</span>'
           if partner else '<span>Opportunities</span><span class="on">Events</span><span>Marketplace</span><span>My Yoma</span>')
    who = ('<span class="avatar" aria-hidden="true">AT</span>Arewa Tech Hub <span class="req" style="color:inherit">&middot; partner admin</span>'
           if partner else '<span class="avatar" aria-hidden="true">HY</span>Signed in as a young person')
    return f'''<header class="topbar">
  <span class="wordmark">yoma</span>
  <nav aria-label="Main">{nav}</nav>
  <span class="org-chip">{who}</span>
</header>
<div class="band" aria-hidden="true"></div>'''


def menu(states, current, note=""):
    items = []
    for name in STEPS:
        st = states.get(name, "todo")
        sym = {"todo": "!", "ok": "&#10003;", "ai": "AI"}[st]
        lab = {"todo": "to do", "ok": "done", "ai": "drafted by AI"}[st]
        on = ' on' if name == current else ''
        cur = ' aria-current="step"' if name == current else ''
        items.append(f'<li><span class="item{on}"{cur}><span class="dot {st}" aria-hidden="true">{sym}</span>{name}<span class="sr-only" style="position:absolute;left:-9999px"> ({lab})</span></span></li>')
    n = f'<p class="menu-note">{note}</p>' if note else ""
    return f'<nav class="card menu" aria-label="Listing steps"><ul>{"".join(items)}</ul>{n}</nav>'


def page(i, title, body, partner=True):
    return f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Co-author mock-up {i + 1}/5 &middot; {SCREENS[i][1]}</title>
<meta name="description" content="Mock-up of an AI co-author in the Yoma partner portal. Not a working build. Fictional sample data.">
<link rel="stylesheet" href="tokens.css">
<link rel="stylesheet" href="mockup.css">
</head>
<body>
{banner(i)}
{topbar(partner)}
<main class="page rel">
{body}
</main>
<script>if (/[?&]annotate=1/.test(location.search)) document.body.classList.add('annotate');</script>
</body>
</html>
'''

NOTE = "Green jobs fair at our hub on 12 Dec, solar and recycling companies coming, free, bring your CV"
DESC_AI = ('Meet solar and recycling employers <mark class="added" title="Not in your note">hiring in Kaduna</mark>. '
           'Bring a printed or phone CV, <mark class="added" title="Not in your note">ask about trainee roles</mark>, and join a '
           '<mark class="added" title="Not in your note">20-minute CV clinic</mark>. Free entry, '
           '<mark class="added" title="Not in your note">open to ages 18 to 35</mark>.')
DESC_OK = DESC_AI.replace('mark class="added" title="Not in your note"', 'mark class="confirmed" title="Confirmed by you"')
TAG = '<span class="ai-tag">&#10022; Drafted by AI &mdash; check this</span>'
MINE = '<span class="ok-tag">&#10003; Checked by you</span>'
EDITED = '<span class="ok-tag">&#10003; Edited by you</span>'
COST = ('Co-author estimate for this draft: about 5,600 tokens in and 1,200 out over two AI calls. '
        'Claude Haiku 5.5 &asymp; $0.0012; a local open model $0 in token fees. Estimate, not measured.')

# ── Screen 1 ────────────────────────────────────────────────────────────
s1 = f'''<div class="crumb"><span>&larr; Opportunities</span><span class="sep">|</span><span>Create</span></div>
<h1 class="page-title">New opportunity</h1>
<div class="layout">
{menu({}, "General", "Yoma's listing form has 8 steps and about 10 required fields.")}
<section class="card form rel" aria-labelledby="co-h">
  <div class="form-head">
    <h2 id="co-h">&#10022; Start with one line</h2>
    <p>Tell the co-author what your opportunity is, in your own words. It drafts the listing form for you to check. Nothing is published or saved until you do it.</p>
  </div>
  <div class="field full">
    <label class="label" for="note">What is it? <span class="req">One or two sentences: what, when, where, who it is for, cost</span></label>
    <div class="input big" id="note" role="textbox" aria-multiline="true">{NOTE}</div>
    <span class="count">95 / 500 characters</span>
  </div>
  <div class="field full" style="margin-top:8px">
    <span class="label" id="type-l">Type <span class="req">Required. Picks which fields the draft fills</span></span>
    <div class="chips" role="radiogroup" aria-labelledby="type-l">
      <span class="chip" role="radio" aria-checked="false">Learning</span>
      <span class="chip sel" role="radio" aria-checked="true">&#10003; Event</span>
      <span class="chip" role="radio" aria-checked="false">Job</span>
      <span class="chip" role="radio" aria-checked="false">Impact action</span>
    </div>
  </div>
  <div class="grid2" style="margin-top:16px">
    <div class="box ai">
      <h3 style="font-size:14px;margin-bottom:6px">What the co-author reads</h3>
      <ul class="ul">
        <li>Your line above, and the type you picked</li>
        <li>Your organisation profile: <b>Arewa Tech Hub</b>, events partner, Kaduna State, Nigeria</li>
        <li>Yoma's own lists: categories, skills, countries, languages</li>
      </ul>
    </div>
    <div class="box">
      <h3 style="font-size:14px;margin-bottom:6px">What it will not do</h3>
      <ul class="ul">
        <li>Publish or save anything: you do that</li>
        <li>Make up facts: it asks you about anything missing</li>
        <li>Set rewards or verification: those stay your choice</li>
      </ul>
    </div>
  </div>
  <div class="actions">
    <button class="btn btn-primary" type="button">&#10022; Draft my listing</button>
    <a class="btn btn-ghost" href="#">Skip, fill in the form myself</a>
  </div>
  <p class="footnote">Uses about 2 AI calls per listing. No young person's data is sent.</p>
  <span class="pin" style="left:-14px;top:110px">1</span>
  <span class="pin" style="left:-14px;top:212px">2</span>
</section>
<aside class="card side" aria-labelledby="z1">
  <h2 id="z1"><span aria-hidden="true">&#10022;</span> Ziqi check</h2>
  <p class="hint">What Ziqi would say if you published now. It only advises: you can save at any time.</p>
  <p class="box">Choose the listing's type, then add a title and a link, and Ziqi will check it as you type.</p>
  <div style="border-top:1px solid var(--yoma-gray);padding-top:10px">
    <h3 style="font-size:14px">How the co-author works</h3>
    <ol class="ul" style="margin-top:6px">
      <li><b>You</b> describe it in one line</li>
      <li><b>AI</b> drafts the form, quotes its source for every field, asks about gaps</li>
      <li><b>You</b> check each field and answer the questions</li>
      <li><b>Ziqi</b> checks links, dates and completeness</li>
      <li><b>You</b> publish</li>
    </ol>
  </div>
</aside>
</div>
<div class="legend" style="left:250px;top:560px">
  <div><span class="n">1</span>The partner types one line, as they would in a WhatsApp message.</div>
  <div><span class="n">2</span>The type decides which of Yoma's fields the draft fills.</div>
</div>'''

# ── Screen 2 ────────────────────────────────────────────────────────────
def questions(done):
    qs = [
        ("Start and end time", "Your note gives the day, not the time.", "10:00 to 15:00"),
        ("Is there step-free access?", "Yoma asks every event about access. Your note does not say.", "Yes: ground floor, ramp at the main entrance"),
        ("Registration or info link", "Where do young people confirm or read more? Leave blank if it is walk-in only.", "https://example.org/events/green-jobs-fair"),
        ("Venue", "Your note says &ldquo;our hub&rdquo;. Is it at the address on your profile?", "Yes: Arewa Tech Hub, Kaduna"),
    ]
    out = []
    for k, (q, why, ans) in enumerate(qs, 1):
        if done:
            out.append(f'<div class="q done"><span class="qt">&#10003; {k}. {q}</span><div class="input edited">{ans}</div></div>')
        else:
            out.append(f'<div class="q"><span class="qt">{k}. {q}</span><span class="why">{why}</span><div class="input empty">Your answer&hellip;</div></div>')
    return "\n    ".join(out)

s2 = f'''<div class="crumb"><span>&larr; Opportunities</span><span class="sep">|</span><span>Create</span><span class="sep">|</span><span>AI draft</span></div>
<h1 class="page-title">Kaduna Youth Green Jobs Fair <span class="pill">Draft &middot; not saved</span></h1>
<div class="layout">
{menu({"General": "ai", "Details": "ai", "Skills": "ai", "Keywords": "ai"}, "General", "AI filled 4 steps. Rewards, verification and credential stay yours.")}
<section class="card form rel" aria-labelledby="f2">
  <div class="form-head">
    <h2 id="f2">Check your draft</h2>
    <p>9 fields drafted (7 here; keywords and language on later steps) &middot; 4 questions &middot; <mark class="added">4 phrases</mark> not in your note</p>
    <p class="box ai" style="font-size:12px;margin-top:6px;padding:6px 10px"><b>Your note:</b> &ldquo;{NOTE}&rdquo; &middot; <b>Type:</b> Event</p>
  </div>
  <div class="grid2">
    <div class="field"><span class="label">Title {TAG}</span><div class="input ai">Kaduna Youth Green Jobs Fair</div>
      <span class="src">From your note <q>Green jobs fair</q> and your profile <q>Kaduna</q></span></div>
    <div class="field"><span class="label">Categories {TAG}</span><div class="input ai chips"><span class="chip">Agriculture, Food, Environment and Climate</span><span class="chip">Personal Development &amp; Career Readiness</span></div>
      <span class="src">Yoma's list, from <q>solar and recycling</q>, <q>CV</q></span></div>
    <div class="field full"><span class="label">Summary <span class="req">max 150</span> {TAG}</span><div class="input ai">Free green jobs fair at Arewa Tech Hub on 12 Dec: meet solar and recycling employers and bring your CV.</div>
      <span class="src">From <q>free</q>, <q>12 Dec</q>, <q>solar and recycling companies coming</q>, <q>bring your CV</q></span></div>
    <div class="field full"><span class="label">Description {TAG}</span><div class="input ai big">{DESC_AI}</div>
      <span class="src"><mark class="added">Highlighted</mark> words are not in your note or profile. Confirm or delete each one: the AI may have guessed.</span></div>
    <div class="field"><span class="label">Date {TAG}</span><div class="input ai">Sat 12 Dec 2026 (one day) &middot; time: <b>see question 1</b></div>
      <span class="src">From <q>on 12 Dec</q>; year is the next 12 Dec</span></div>
    <div class="field"><span class="label">Location {TAG}</span><div class="input ai">Arewa Tech Hub, Kaduna, Nigeria</div>
      <span class="src">From <q>at our hub</q> and your profile &middot; see question 4</span></div>
    <div class="field"><span class="label">Skills {TAG}</span><div class="input ai chips"><span class="chip">Finding &amp; applying for jobs</span><span class="chip">Writing a CV</span><span class="chip">Clear communication</span></div>
      <span class="src">Yoma's skills list, from <q>bring your CV</q></span></div>
    <div class="field"><span class="label">Link <span class="req">optional in Yoma, needed by Ziqi</span></span><div class="input empty">Not drafted &mdash; see question 3</div>
      <span class="src">No link in your note, so none was made up.</span></div>
  </div>
  <div class="actions">
    <button class="btn btn-primary" type="button">Accept checked fields</button>
    <button class="btn btn-ghost" type="button">Redraft</button>
    <button class="btn btn-ghost" type="button">Discard draft</button>
  </div>
  <p class="footnote">{COST}</p>
  <span class="pin" style="left:-14px;top:100px">1</span>
  <span class="pin" style="left:-14px;top:318px">2</span>
</section>
<aside class="card side rel" aria-labelledby="q2">
  <h2 id="q2"><span aria-hidden="true">?</span> 4 things the AI could not find</h2>
  <p class="hint">It asks rather than guessing. Answers go straight into the form.</p>
    {questions(False)}
  <span class="pin" style="left:-14px;top:14px">3</span>
</aside>
</div>
<div class="legend" style="right:24px;top:676px;max-width:320px;font-size:12px;padding:8px 12px">
  <div><span class="n">1</span>Each AI field says &ldquo;Drafted by AI &mdash; check this&rdquo; and quotes its source.</div>
  <div><span class="n">2</span>Words not in the note are highlighted to confirm or delete.</div>
  <div><span class="n">3</span>Missing facts become questions, not guesses.</div>
</div>'''

# ── Screen 3 ────────────────────────────────────────────────────────────
s3 = f'''<div class="crumb"><span>&larr; Opportunities</span><span class="sep">|</span><span>Create</span><span class="sep">|</span><span>AI draft</span></div>
<h1 class="page-title">Kaduna Youth Green Jobs Fair <span class="pill">Draft &middot; saved, not published</span></h1>
<div class="layout">
{menu({s: "ok" for s in STEPS[:7]}, "General", "All steps checked by you. Rewards: 20 ZLTO, set by you.")}
<section class="card form" aria-labelledby="f3">
  <div class="form-head">
    <h2 id="f3">Every field checked</h2>
    <p>You confirmed 9 fields, edited 1, answered 4 questions and confirmed 4 added phrases. 0 left unchecked.</p>
  </div>
  <div class="grid2">
    <div class="field"><span class="label">Title {MINE}</span><div class="input edited">Kaduna Youth Green Jobs Fair</div></div>
    <div class="field"><span class="label">Categories {MINE}</span><div class="input edited chips"><span class="chip">Agriculture, Food, Environment and Climate</span><span class="chip">Personal Development &amp; Career Readiness</span></div></div>
    <div class="field full"><span class="label">Summary <span class="req">max 150</span> {EDITED}</span><div class="input edited">Free green jobs fair, 12 Dec, 10am to 3pm at Arewa Tech Hub: meet solar and recycling employers. Bring your CV.</div>
      <span class="src">You added the time from question 1.</span></div>
    <div class="field full"><span class="label">Description {MINE}</span><div class="input edited big">{DESC_OK}</div>
      <span class="src"><mark class="confirmed">4 added phrases</mark> confirmed by you: the hub does run a CV clinic and the fair is for ages 18 to 35.</span></div>
    <div class="field"><span class="label">Date and time {MINE}</span><div class="input edited">Sat 12 Dec 2026 &middot; 10:00 to 15:00</div></div>
    <div class="field"><span class="label">Location {MINE}</span><div class="input edited">Arewa Tech Hub, Kaduna, Nigeria</div></div>
    <div class="field"><span class="label">Skills {MINE}</span><div class="input edited chips"><span class="chip">Finding &amp; applying for jobs</span><span class="chip">Writing a CV</span><span class="chip">Clear communication</span></div></div>
    <div class="field"><span class="label">Link {MINE}</span><div class="input edited">https://example.org/events/green-jobs-fair</div></div>
  </div>
  <div class="actions">
    <button class="btn btn-primary" type="button">Save and run Ziqi check</button>
    <button class="btn btn-ghost" type="button">Back to the draft</button>
  </div>
</section>
<aside class="card side" aria-labelledby="q3">
  <h2 id="q3"><span aria-hidden="true">&#10003;</span> 4 questions answered</h2>
  <p class="hint">Your answers are in the form now. You can change them on any step.</p>
    {questions(True)}
  <p class="trust">&#10022; The AI wrote a first draft. Every field on this listing is now yours.</p>
</aside>
</div>'''

# ── Screen 4 ────────────────────────────────────────────────────────────
s4 = f'''<div class="crumb"><span>&larr; Opportunities</span><span class="sep">|</span><span>Kaduna Youth Green Jobs Fair</span><span class="sep">|</span><span>Preview</span></div>
<h1 class="page-title">Kaduna Youth Green Jobs Fair <span class="pill">Draft &middot; saved, not published</span></h1>
<div class="layout">
{menu({s: "ok" for s in STEPS}, "Preview")}
<section class="card form rel" aria-labelledby="f4">
  <div class="form-head"><h2 id="f4">Preview</h2><p>This is what young people will see. Publish when you are happy.</p></div>
  <div class="box" style="background:var(--yoma-white);border:1px solid var(--yoma-gray)">
    <p class="src">Arewa Tech Hub &middot; Event</p>
    <h3 style="font-size:20px;margin:2px 0 6px">Kaduna Youth Green Jobs Fair</h3>
    <div class="chips" style="margin-bottom:8px"><span class="chip">Sat 12 Dec 2026, 10:00 to 15:00</span><span class="chip">Arewa Tech Hub, Kaduna</span><span class="chip">Free</span><span class="chip">20 ZLTO</span><span class="chip">Step-free access</span></div>
    <p>Free green jobs fair, 12 Dec, 10am to 3pm at Arewa Tech Hub: meet solar and recycling employers. Bring your CV.</p>
  </div>
  <div class="grid2" style="margin-top:14px">
    <div class="field"><span class="label">Visibility</span><div class="input">&#9744; Make this opportunity active</div></div>
    <div class="field"><span class="label">Who confirmed it</span><div class="input">Arewa Tech Hub (partner admin), all 13 fields</div></div>
  </div>
  <div class="actions">
    <button class="btn btn-primary" type="button">Publish</button>
    <button class="btn btn-ghost" type="button">Save as draft</button>
    <span class="src">Only you can publish. The co-author has no publish button.</span>
  </div>
  <p class="footnote">The Ziqi check is rule-based (links, dates, completeness): no AI tokens. It already runs on the listing form in the Ziqi build (iteration 4, &ldquo;Ziqi check&rdquo; panel).</p>
  <span class="pin" style="left:-14px;top:268px">3</span>
</section>
<aside class="card side rel" aria-labelledby="z4">
  <h2 id="z4"><span aria-hidden="true">&#10022;</span> Ziqi check</h2>
  <p class="hint">What Ziqi would say if you published now. It only advises: you can save at any time.</p>
  <div class="verdict">
    <svg class="ring" viewBox="0 0 56 56" role="img" aria-label="Score 90 out of 100">
      <circle class="track" cx="28" cy="28" r="22" fill="none" stroke-width="6"/>
      <circle class="val" cx="28" cy="28" r="22" fill="none" stroke-width="6" stroke-linecap="round" stroke-dasharray="124.4 138.2" transform="rotate(-90 28 28)"/>
      <text x="28" y="33" text-anchor="middle">90</text>
    </svg>
    <div><span class="src">Predicted verdict</span><br><span class="badge verified">Verified</span></div>
  </div>
  <ul class="checks" aria-label="Checks">
    <li><span class="dot ok" aria-hidden="true">&#10003;</span><span><span class="name">Link works</span><br><span class="sub">example.org/events/green-jobs-fair opened</span></span><span class="res">Pass</span></li>
    <li><span class="dot ok" aria-hidden="true">&#10003;</span><span><span class="name">Dates are real</span><br><span class="sub">12 Dec 2026 is ahead; ends the same day</span></span><span class="res">Pass</span></li>
    <li><span class="dot ok" aria-hidden="true">&#10003;</span><span><span class="name">Data is complete</span><br><span class="sub">Title, summary, description, date, place, skills, link</span></span><span class="res">Pass</span></li>
    <li><span class="dot ok" aria-hidden="true">&#10003;</span><span><span class="name">No fee asked</span><br><span class="sub">Free entry</span></span><span class="res">Pass</span></li>
    <li><span class="dot ok" aria-hidden="true">&#10003;</span><span><span class="name">AI text confirmed</span><br><span class="sub">New for AI drafts: 4 of 4 added phrases confirmed</span></span><span class="res">Pass</span></li>
  </ul>
  <div class="fix">
    <span style="font-weight:700;font-size:13px">One fix (optional)</span>
    <p>You said the venue is step-free. Add it under Accessibility so young people can filter for it.</p>
    <span class="jump">Go to Details &rarr; Accessibility</span>
  </div>
  <div>
    <p class="src" style="margin-bottom:4px">Expected grade after publishing: <b style="color:var(--yoma-black)">B</b></p>
    <div class="scores"><div><b>4</b>Clarity</div><div><b>4</b>Relevance</div><div><b>3</b>Access</div><div><b>5</b>Safety</div></div>
  </div>
  <span class="pin" style="left:-14px;top:110px">1</span>
  <span class="pin" style="left:-14px;top:450px">2</span>
</aside>
</div>
<div class="legend" style="left:250px;top:470px">
  <div><span class="n">1</span>Ziqi's existing pre-publish check runs on the AI draft: links, dates, completeness, fees.</div>
  <div><span class="n">2</span>Fixes are advice with a jump to the field; they never block saving.</div>
  <div><span class="n">3</span>Publishing is a partner action only.</div>
</div>'''

# ── Screen 5 ────────────────────────────────────────────────────────────
s5 = f'''<div class="crumb"><span>&larr; Events</span><span class="sep">|</span><span>Kaduna Youth Green Jobs Fair</span></div>
<h1 class="page-title">Kaduna Youth Green Jobs Fair <span class="pill">Live on Yoma</span></h1>
<div class="layout" style="grid-template-columns:minmax(0,1fr) 360px">
<section class="card form" aria-labelledby="f5">
  <p class="src">Arewa Tech Hub &middot; Event &middot; Kaduna, Nigeria</p>
  <h2 id="f5" style="font-size:24px;margin:4px 0 10px">Kaduna Youth Green Jobs Fair</h2>
  <div class="chips" style="margin-bottom:14px"><span class="chip">Sat 12 Dec 2026, 10:00 to 15:00</span><span class="chip">Arewa Tech Hub, Kaduna</span><span class="chip">Free</span><span class="chip">20 ZLTO</span><span class="chip">Step-free access</span><span class="chip">English</span></div>
  <h3 style="font-size:15px;margin-bottom:4px">About</h3>
  <p style="margin-bottom:10px">Free green jobs fair, 12 Dec, 10am to 3pm at Arewa Tech Hub: meet solar and recycling employers. Bring your CV.</p>
  <p style="margin-bottom:14px">Meet solar and recycling employers hiring in Kaduna. Bring a printed or phone CV, ask about trainee roles, and join a 20-minute CV clinic. Free entry, open to ages 18 to 35.</p>
  <h3 style="font-size:15px;margin-bottom:6px">Skills you will practise</h3>
  <div class="chips" style="margin-bottom:16px"><span class="chip">Finding &amp; applying for jobs</span><span class="chip">Writing a CV</span><span class="chip">Clear communication</span></div>
  <div class="actions" style="margin-top:0">
    <a class="btn btn-primary" href="#">Go to the event page</a>
    <button class="btn btn-ghost" type="button">Save</button>
  </div>
  <p class="footnote">Link: https://example.org/events/green-jobs-fair (fictional)</p>
</section>
<aside class="card side" aria-labelledby="t5">
  <h2 id="t5">How this listing was made</h2>
  <p class="trust"><span aria-hidden="true">&#10022;</span> Drafted with AI, checked by Ziqi, confirmed by partner</p>
  <ul class="checks">
    <li><span class="dot ai" aria-hidden="true">AI</span><span><span class="name">Drafted with AI</span><br><span class="sub">From Arewa Tech Hub's one-line note</span></span><span></span></li>
    <li><span class="dot ok" aria-hidden="true">&#10003;</span><span><span class="name">Checked by Ziqi</span><br><span class="sub">Link, dates and details checked &middot; grade B</span></span><span></span></li>
    <li><span class="dot ok" aria-hidden="true">&#10003;</span><span><span class="name">Confirmed by partner</span><br><span class="sub">Every field, by Arewa Tech Hub</span></span><span></span></li>
  </ul>
  <div class="box">
    <p class="src">Took the partner about 8 minutes from note to live [assumption, not measured]. GenU sees each AI draft's model, tokens and cost in the existing AI usage panel.</p>
  </div>
</aside>
</div>'''

for i, body in enumerate([s1, s2, s3, s4, s5]):
    (OUT / SCREENS[i][0]).write_text(page(i, SCREENS[i][1], body, partner=(i < 4)))
print("ok")
