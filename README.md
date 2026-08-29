# Four Layers — progress tracker

A live tracker for a 20-milestone, 140-task programme across foundations,
inference infrastructure, post-training and applications.

Static site + Cloudflare Pages Functions + D1. No build step, no framework, no
npm install — plain HTML, CSS and JavaScript, so it still works in two years
when you have not touched the tooling.

---

## Deploy — about 10 minutes, all free tier

### 1. Push to GitHub

```bash
cd tracker
git init && git add -A
git commit -m "Tracker"
git branch -M main
git remote add origin git@github.com:YOUR_USERNAME/tracker.git
git push -u origin main
```

### 2. Create the database

```bash
npm i -g wrangler          # if you don't have it
wrangler login
wrangler d1 create tracker
wrangler d1 execute tracker --remote --file=schema.sql
```

### 3. Create the Pages project

Cloudflare dashboard → **Workers & Pages → Create → Pages → Connect to Git**,
pick the repo, then:

- Framework preset: **None**
- Build command: *leave empty*
- Build output directory: `/`

Deploy.

### 4. Bind the database and set your key

Pages project → **Settings**:

- **Bindings → Add → D1 database.** Variable name `DB` (exactly this),
  database `tracker`.
- **Environment variables → Add.** Name `EDIT_KEY`, value a long random string,
  marked encrypted. Generate one with `openssl rand -hex 24`.

Then **Deployments → Retry deployment** so the bindings take effect.

### 5. Use it

Open the site and paste your `EDIT_KEY` into the box at the top right. It is
kept in browser localStorage, so this is once per device. The indicator reads
*read only* until you do, then *editing on*.

---

## How it is wired

```
index.html        Dashboard — the task map, current milestone, next up
course.html       All 140 tasks, filterable and editable
milestones.html   The 20 gates: entry, exit conditions, failure modes
ledger.html       Tier counts, the untouched list, JSON export
blogs.html        The 20 unlocking posts plus anything else
learning.html     Anything outside the course
workouts.html     Training log

assets/style.css  The whole design system
assets/app.js     Data loading, the edit key, shared rendering
data/course.json  140 tasks + 20 milestones. Static; never written to.
functions/api/    One Pages Function serving the whole API
schema.sql        D1 tables
```

**Course content and progress are separate on purpose.** You never edit the 140
tasks, only their status — so regenerating `course.json` from the workbook never
touches your history.

### API

| Method | Path | Auth | Does |
|---|---|---|---|
| GET | `/api/state` | public | Everything in one call |
| GET | `/api/export` | public | Full JSON download |
| POST | `/api/task` | key | Upsert task status, tier, result |
| POST | `/api/gate` | key | Record a gate pass |
| POST | `/api/blogs` · `learning` · `workouts` · `notes` | key | Insert |
| PUT / DELETE | `/api/<table>/<id>` | key | Update / remove |

Reads are public so the site doubles as a portfolio. Writes need the header.

---

## The free tier, and the escape hatch

D1's free plan gives 5 GB storage, 5 million row reads and 100,000 row writes
per day. This tracker uses a few hundred reads and a handful of writes a day —
roughly 0.01% of it.

Free tiers still evaporate: PlanetScale removed its free tier in 2024, Firebase
cut storage from its free plan in 2026. So the rule is **the database is a
cache, the repo is the truth.** Hit *Download tracker JSON* on the Ledger page
periodically and commit the file. If Cloudflare changes terms, you move in an
afternoon instead of losing three years of history.

---

## Two rules the interface enforces

**A task cannot be marked done without a number.** Every task in this programme
ends in a number or a decision document. Save refuses otherwise.

**A gate cannot be passed with open tasks, or without a post URL.** If you
cannot write the unlocking post, the milestone is not finished — whatever the
task statuses say.

Both are deliberate friction. They are the only thing keeping the tier ledger
honest, and the honesty is the whole credential.
