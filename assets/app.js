/* Shared app logic: data loading, the edit key, and rendering helpers. */

const TIERS = ["BUILT", "LAB-DEMONSTRATED", "PROBED", "STUDIED"];
const TIER_CLASS = { "BUILT": "t-BUILT", "LAB-DEMONSTRATED": "t-LAB", "PROBED": "t-PROBED", "STUDIED": "t-STUDIED" };
const TIER_VAR = { "BUILT": "--t-built", "LAB-DEMONSTRATED": "--t-lab", "PROBED": "--t-probed", "STUDIED": "--t-studied" };
const LAYERS = [
  { k: "F",  name: "Foundations" },
  { k: "L3", name: "Infrastructure" },
  { k: "L4", name: "Models" },
  { k: "L5", name: "Applications" },
];
const STATUSES = ["open", "active", "blocked", "done", "skipped"];

const State = { tasks: [], milestones: [], server: null, progress: {}, gates: {} };

function toast(message) {
  document.querySelectorAll(".toast").forEach(function (t) { t.remove(); });
  var el = document.createElement("div");
  el.className = "toast"; el.setAttribute("role", "status"); el.textContent = message;
  document.body.appendChild(el);
  setTimeout(function () { el.remove(); }, 2800);
}

const NAV = [
  ["index.html", "Dashboard", "00"],
  ["course.html", "Course", "01"],
  ["milestones.html", "Milestones", "02"],
  ["ledger.html", "Ledger", "03"],
  ["roles.html", "Roles", "04"],
];

function buildRail() {
  const rail = document.querySelector(".rail");
  if (!rail) return;
  const here = location.pathname.split("/").pop() || "index.html";
  rail.innerHTML =
    '<div class="brand"><b>Four Layers</b><span>Progress tracker</span></div>' +
    NAV.map(function (n) {
      return '<a class="nav" href="' + n[0] + '"' + (n[0] === here ? ' aria-current="page"' : "") +
        '><span class="k">' + n[2] + '</span><span>' + n[1] + '</span></a>';
    }).join("") +
    '<div class="railfoot">140 tasks, 20 milestones.<br>Tier honesty is the credential.</div>';
}

async function boot() {
  buildRail();
  var course = await fetch("data/course.json").then(function (r) { return r.json(); });
  State.tasks = course.tasks;
  State.milestones = course.milestones;
  return State;
}

const statusOf = function () { return "open"; };
const isDone = function () { return false; };
const tierOf = function (t) { return t.tier; };
const esc = function (s) {
  return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
  });
};
const fmtDate = function (s) {
  return s ? new Date(s).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "";
};

function tierCounts() {
  const c = { "BUILT": 0, "LAB-DEMONSTRATED": 0, "PROBED": 0, "STUDIED": 0 };
  State.tasks.forEach(function (t) { c[t.tier] = (c[t.tier] || 0) + 1; });
  return c;
}

function currentMilestone() { return State.milestones[0]; }

function firstTasks(n) {
  const m = currentMilestone();
  return State.tasks.filter(function (t) { return t.milestone === m.id; }).slice(0, n || 3);
}

function renderMap(el) {
  el.innerHTML = LAYERS.map(function (L) {
    const ts = State.tasks.filter(function (t) { return t.layer === L.k; });
    const done = ts.length;
    const cells = ts.map(function (t, i) {
      const cls = ["cell", "plan", TIER_CLASS[t.tier] || "t-STUDIED"];
      return '<button class="' + cls.join(" ") + '" style="animation-delay:' + (i * 6) + 'ms" ' +
        'title="' + esc(t.id) + ' — ' + esc(t.title) + ' — ' + esc(t.tier) + '" ' +
        "onclick=\"location.href='course.html#" + esc(t.id) + "'\" " +
        'aria-label="' + esc(t.id) + ' ' + esc(t.title) + ', ' + esc(t.tier) + '"></button>';
    }).join("");
    return '<div class="mapcol"><div class="lab"><span>' + L.name + '</span><b>' + ts.length +
      '</b></div><div class="cells">' + cells + "</div></div>";
  }).join("");
}

function renderTierBar(el) {
  const c = tierCounts(), total = State.tasks.length;
  el.innerHTML = TIERS.map(function (t) {
    return '<i style="width:' + ((c[t] / total) * 100) + "%;background:var(" + TIER_VAR[t] +
      ')" title="' + t + ": " + c[t] + '"></i>';
  }).join("");
}

function taskCard(t, open) {
  let res = t.self
    ? '<div class="res self"><span class="rt">Self-implementation — no resource by design</span><div class="rnote">' +
      esc(t.self) + "</div></div>"
    : "";
  res += t.resources.map(function (r) {
    if (r.type === "None needed") {
      return '<div class="res"><span class="rt">None needed</span><div class="rnote">' + esc(r.note) + "</div></div>";
    }
    const nm = r.url
      ? '<a href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(r.name) + "</a>"
      : esc(r.name);
    return '<div class="res"><span class="rt">' + esc(r.type) + '</span><div class="rn">' + nm +
      '</div><div class="rnote">' + esc(r.note) + "</div></div>";
  }).join("");

  return '<details class="task" id="' + esc(t.id) + '"' + (open ? " open" : "") + '>' +
    '<summary><span class="id mono">' + esc(t.id) + '</span><span class="ttl">' + esc(t.title) +
    '</span><span class="chip">' + esc(t.tier) + "</span></summary>" +
    '<div class="body">' +
      '<div class="field"><span class="k">Why it exists</span><div class="v">' + esc(t.why) + "</div></div>" +
      '<div class="field intuition"><span class="k">Builds this intuition</span><div class="v">' + esc(t.intuition) + "</div></div>" +
      '<div class="field"><span class="k">The exercise</span><div class="v">' + esc(t.exercise) + "</div></div>" +
      '<div class="field"><span class="k">Resources</span>' + res + "</div>" +
      '<div class="field"><span class="k">Ends with</span><div class="v">' + esc(t.measure) + "</div></div>" +
      '<div class="field exitq"><span class="k">Answer this out loud</span><div class="v">' + esc(t.exit) + "</div></div>" +
      (t.deeper ? '<div class="field"><span class="k">If you want more</span><div class="v">' + esc(t.deeper) + "</div></div>" : "") +
    "</div></details>";
}
