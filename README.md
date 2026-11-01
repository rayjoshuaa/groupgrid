# 🧩 GroupGrid

**Random student groups — balanced, fair, and under your control.**

Making groups by hand takes ten minutes and starts three arguments. GroupGrid does it in one click: perfectly balanced group sizes, optional **keep-apart rules** for students who shouldn't be together, and **drag-and-drop** so you can fine-tune the result instead of starting over.

🔗 **Live:** https://groupgrid.pages.dev *(link goes live on deployment)*

## Why it's different

- **Balanced by design** — group sizes never differ by more than one student
- **Keep-apart rules** — list pairs ("Ben + Jay") and GroupGrid separates them; if a pairing is impossible it tells you honestly instead of hiding it
- **Your choice of maths** — set the *number of groups* or the *students per group*
- **Drag to fix** — don't like a placement? Drag the name to another group. No reshuffle roulette
- **Fun team names** — Red Pandas, Blue Whales, Golden Eagles… or plain Group 1–8
- **Print-ready** — one click prints just the groups for your desk or the board
- **Saved class lists** — keep Year 5A, Year 6B and your clubs in the browser. No sign-up, no ads, works offline

## How teachers use it

1. Paste your class list (one name per line) and save it under the class name
2. Choose 4 groups — or 5 students per group
3. Add any keep-apart pairs, press **Make groups**, then drag to perfect it

## Tech

One self-contained `index.html` (HTML + CSS + vanilla JS with drag-and-drop, `localStorage` for lists). No build step, no dependencies. Hosted on Cloudflare Pages.

## Part of a teacher-tools family

Built by [Ray Joshua](https://rayjoshuaa-portfolio.pages.dev) — ICT & Robotics Educator, Bangkok. Sibling tools: ClassTimer+, FairPick, CalmMeter, TeamPoints and more.
