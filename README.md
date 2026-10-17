# 🛡️ SECOPS: ZERO DAY — CompTIA Security+ SY0-701 Trainer

An immersive, browser-based study **game** that turns Security+ prep into a SOC-analyst
career. You defend NEXUS Corp, climb from **Tier‑1 Analyst → CISO**, and the game
won't let you call yourself "Certified Ready" until you've genuinely earned it.

No install, no server, no account. Just open it.

---

## ▶️ How to play

Open `index.html` in any modern browser.

- **WSL → Windows browser:** from this folder run
  `explorer.exe index.html` (or drag the file into Chrome/Edge).
- **Anywhere:** double‑click `index.html`.

Progress saves automatically in your browser (`localStorage`). Play a little every day —
the spaced‑repetition schedule is built around daily review.

---

## 🎯 The "you will pass" guarantee — and why it's honest

This isn't a hype claim. The game **measures demonstrated mastery** and gates a
**CERTIFIED READY** status behind criteria that mirror real exam success:

1. **Every one of the 5 domains ≥ 80% mastery**, where
   `mastery = coverage × retention` — you must both *see* enough material **and**
   *retain* it over spaced reviews (not just cram once).
2. **Pass 2 full exam simulations at ≥ 83%** (the real SY0-701 passing scaled score is
   750/900 ≈ 83%), under timed, domain‑weighted conditions.

The readiness ring only reaches 100% and unlocks 👑 **CERTIFIED READY** when those hold.
If you grind until the meter says ready, you are *actually* ready. That's the guarantee:
the bar is calibrated to the real exam, and the game refuses to lie to you.

---

## 🧠 The learning science baked in

Every feature maps to a technique with strong evidence for durable learning:

| Technique | How the game uses it |
|---|---|
| **Active recall** | You answer questions, never passively re-read. |
| **Spaced repetition** | A Leitner‑box + ease‑factor engine schedules each concept; misses come back fast, mastered ones stretch out to 35 days. |
| **Interleaving** | Training and exams mix domains/objectives instead of blocking one topic. |
| **Elaborative feedback** | Every answer reveals **why** it's right — the explanation is the learning, not the score. |
| **Targeted practice** | The engine finds your weakest objectives and drills them on demand. |
| **Testing under exam conditions** | The 90‑question, timed, weighted simulation rehearses the real thing. |
| **Gamification for adherence** | XP, levels, ranks, streaks, combos, and achievements keep you coming back — adherence is what actually moves the needle. |

---

## 🕹️ Modes

- **🎓 Training** — learn with instant feedback + explanations (pick a domain or interleave all).
- **🔁 Spaced Review** — clears the cards your SRS schedule says are due. Do this daily.
- **🎯 Targeted Drill** — auto-attacks your weakest objectives.
- **🔤 Acronym Drill** — rapid-fire recall of 160+ exam acronyms (both directions).
- **⚔️ Boss Battles** — timed, per-domain defense challenges with a network‑integrity meter; 80% earns the domain badge.
- **📝 Final Exam Simulation** — 90 questions, timed, weighted exactly like SY0‑701. Gates certification.
- **📊 Readiness Dashboard** — per-domain mastery bars with the 80% gate line, weak‑spot finder, and sim history.

---

## 📚 Coverage

- **145 exam-style questions** spanning **all 28 objectives** across the five domains,
  weighted to the real blueprint (D1 12% · D2 22% · D3 18% · D4 28% · D5 20%).
- **168 acronyms** from the official SY0‑701 acronym list.
- Questions use CompTIA‑style scenario phrasing (BEST / MOST likely / FIRST) with
  plausible distractors and a teaching explanation on every item.

### Want more questions?
The bank is trivially expandable and the SRS picks up new items automatically.
Add to any `data/q_domainN.js` file using this schema (compact keys):

```js
{id:'d4-036', d:4, o:'4.5', t:'Topic', df:2,
 q:'Question text…',
 a:['Option A','Option B','Option C','Option D'], c:1,   // c = index of correct option
 e:'Explanation of why the answer is correct.'}
```

`d`=domain, `o`=objective, `t`=topic, `df`=difficulty 1–3, `a`=options, `c`=correct index, `e`=explanation.

---

## 🗂️ Project structure

```
Security-Plus-Game/
├── index.html              # entry point (open this)
├── css/styles.css          # SOC cyber theme
├── js/
│   ├── srs.js              # spaced-repetition + mastery/readiness engine
│   ├── audio.js            # synthesized SFX (Web Audio, no asset files)
│   └── game.js             # game loop, modes, XP/ranks, dashboard, achievements
└── data/
    ├── q_domain1.js … q_domain5.js   # question bank
    └── acronyms.js                   # acronym bank
```

Pure vanilla JS — no build step, no dependencies, runs from `file://`.

---

*Built as a study tool. It complements, but doesn't replace, official CompTIA objectives
and hands-on practice. Now go defend the network, analyst.* 🛡️

> **Related:** [[2026-06-04 - SECOPS Zero Day - Security+ Study Game]] — build log and design notes for this game.
