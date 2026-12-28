# Testing

## Automated tests

Requires Node.js 18+ (uses the built-in `node:test` runner — no dependencies to install).

```bash
npm test
# equivalent: node --test tests/*.test.js
```

12 tests in `tests/core.test.js` cover the pure logic in `core.js`:

- skill extraction (including substring false-positive guard, e.g. "available" ≠ "VA")
- ATS keyword check: match %, matched/missing keywords, missing skills, empty-input error
- application validation (required fields, stage enum, salary, URL)
- salary/shift fit scorer (remote evening/night scores high; onsite morning scores low; unknowns handled)
- stats (stage counts, response rate), follow-up planner (overdue/today/+7-day suggestion)
- search/filter, honest cover-letter opener (brackets for missing facts)
- CSV export/import round-trip with commas and quotes
- sample data is valid and clearly labelled fictional

## Manual checks (browser)

1. Open `index.html` (or `npm start`, then http://localhost:8000).
2. Click **Load sample data** — 4 fictional entries appear across the kanban columns; stats update.
3. Add an application with an empty title → validation error, nothing saved.
4. Move a card via its stage dropdown; switch to **List view**; search and filter.
5. ATS tab → **Try with sample text** → **Check match** → % meter, matched/missing chips.
6. Fit Scorer tab → change salary/shift → score and reasons update live.
7. Follow-ups tab → copy a message, mark one done; the tab badge clears when nothing is due.
8. Cover Opener → generate with some fields empty → gaps stay as `[brackets]`.
9. Export JSON and CSV; delete all data; re-import the JSON → applications return.
10. Toggle dark mode, reload → theme, target salary and applications persist (localStorage).
11. Resize to a phone width → layout stacks, kanban scrolls horizontally; tab through with keyboard only.
