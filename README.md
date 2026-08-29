# Four Layers

A self-directed programme across foundations, inference infrastructure,
post-training and applications. 20 milestones, 140 tasks.

This site is the reference copy: every task with why it exists, the intuition it
builds, the exercise, verified resources, the number it ends with, and the
question you have to answer before moving on.

Static — no build step, no framework, no database. Plain HTML, CSS and
JavaScript, so it still works in two years when the tooling has moved on.

## Publish on GitHub Pages

Push the repo, then in **Settings → Pages**:

- Source: **Deploy from a branch**
- Branch: **main**, folder: **/ (root)**

Save. The site appears at `https://<username>.github.io/<repo>/` within a minute
or two.

## Structure

```
index.html        The task map, the first milestone, the first three tasks
course.html       All 140 tasks, filterable and searchable
milestones.html   The 20 gates: entry, exit conditions, failure modes, unlocks
ledger.html       Tier distribution and the untouched list

assets/style.css  The design system
assets/app.js     Data loading and rendering
data/course.json  The 140 tasks and 20 milestones
```

To change the content, regenerate `data/course.json` and push. Nothing else
needs touching.

## Tracking progress

Progress is tracked separately, not here. This site is the plan; the record of
what you have actually closed lives with the tracker skill.

The tier system is the point: **BUILT**, **LAB-DEMONSTRATED**, **PROBED**,
**STUDIED**. Claim nothing above the tier a task was actually built at. The
honesty is the credential.
