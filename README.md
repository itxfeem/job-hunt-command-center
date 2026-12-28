# 🎯 Job Hunt Command Center

An offline, single-page job-hunt toolkit built for remote/freelance job seekers in Pakistan who prefer **evening/night shifts (PKT)** — for example students whose mornings are taken by university. Vanilla HTML/CSS/JS: no framework, no build step, no account, no server. **Your data never leaves your browser.**

> Honest scope: this is a personal productivity tool, not a job board and not a guarantee of interviews. The ATS checker is a transparent local keyword heuristic — it is *not* any employer's real applicant-tracking system. Sample entries are clearly labelled fictional.

## Features

- **Application tracker** — kanban board (Saved → Applied → Interview → Offer → Rejected) plus a list view; add/edit/delete, move stages from each card, job link, source, notes, dates.
- **Search & filters** — by text, stage, and work mode (remote/hybrid/onsite).
- **Stats dashboard** — total tracked, active applications, response rate, remote count, average fit score, follow-ups due.
- **ATS keyword checker** — paste CV + job description → weighted keyword match %, matched/missing keywords, and recognised skills present in the job but missing from your CV (with a reminder to only claim skills you genuinely have).
- **Salary & shift fit scorer** — any role scored /100: salary vs *your* editable target (40), remote-first work mode (25), evening/night PKT timing with free mornings (35), each with plain-language reasons.
- **Follow-up planner** — overdue / due-today / upcoming list, +7-day suggestions for applied roles, copy-ready polite follow-up message, mark-done.
- **Honest cover-letter opener generator** — assembled only from facts you type; missing pieces stay as `[brackets]` instead of invented experience.
- **Export / import** — JSON and CSV (with validation and per-row error reporting), plus delete-all.
- **Sample data** — four fictional entries (including a deliberately low-fit onsite morning role) to explore safely.
- **Polished basics** — localStorage persistence, light/dark theme (remembered), responsive layout, keyboard focus states, skip link, ARIA labels/live regions, reduced-motion support.

## Run it

No install needed. Either open `index.html` in a browser, or serve it:

```bash
npm start          # python3 -m http.server 8000
# then visit http://localhost:8000
```

### GitHub Pages

Push this folder to a repository, then **Settings → Pages → Deploy from branch** (root). `index.html` at the repo root is the entry point — no build step, relative asset paths only.

## Test it

```bash
npm test           # node --test tests/*.test.js — 12 tests, zero dependencies
```

See [TESTING.md](TESTING.md) for coverage and a manual browser checklist.

## Project structure

```
index.html      page structure (tracker, ATS, fit scorer, follow-ups, cover opener, data)
styles.css      responsive light/dark styling
core.js         pure logic: ATS check, fit scorer, stats, follow-ups, CSV, validation
app.js          browser UI wiring + localStorage
tests/          Node test suite for core.js
package.json    npm test / npm start scripts (no dependencies)
```

`core.js` is environment-agnostic (browser global + CommonJS export), which is what makes the logic unit-testable without a DOM.

## Privacy

Everything is stored in your browser's `localStorage` under `jhcc.*` keys. Nothing is uploaded anywhere. Export JSON/CSV for backups or to move devices; clearing browser site data deletes it.

## License

MIT © Faheem — see [LICENSE](LICENSE).
