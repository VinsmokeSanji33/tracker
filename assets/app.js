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

const Key = {
  get() { return localStorage.getItem("editKey") || ""; },
  set(v) { v ? localStorage.setItem("editKey", v) : localStorage.removeItem("editKey"); },
};

async function api(path, method = "GET", body) {
  const opts = { method, headers: {} };
  if (body) { opts.headers["content-type"] = "application/json"; opts.body = JSON.stringify(body); }
  if (method !== "GET") opts.headers["X-Edit-Key"] = Key.get();
  const res = await fetch("/api/" + path, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || ("Request failed (" + res.status + ")"));
  return data;
}

function toast(message) {
  document.querySelectorAll(".toast").forEach((t) => t.remove());
  const el = document.createElement("div");
  el.className = "toast"; el.setAttribute("role", "status"); el.textContent = message;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2800);
}

const NAV = [
  ["index.html", "Dashboard", "00"],
  ["course.html", "Course", "01"],
  ["milestones.html", "Milestones", "02"],
  ["ledger.html", "Ledger", "03"],
  ["blogs.html", "Writing", "04"],
  ["learning.html", "Learning", "05"],
  ["workouts.html", "Training", "06"],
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

function mountKeyBox() {
  const box = document.querySelector(".keybox");
  if (!box) return;
  box.innerHTML = '<input type="password" id="editKey" placeholder="edit key" value="' + Key.get() +
    '" aria-label="Edit key" autocomplete="off"><span class="keystate" id="keyState"></span>';
  const input = box.querySelector("#editKey");
  const state = box.querySelector("#keyState");
  function paint() {
    const on = Boolean(Key.get());
    state.textContent = on ? "editing on" : "read only";
    state.className = "keystate" + (on ? " on" : "");
  }
  input.addEventListener("input", function () { Key.set(input.value.trim()); paint(); });
  paint();
}

async function boot() {
  buildRail();
  const results = await Promise.all([
    fetch("data/course.json").then(function (r) { return r.json(); }),
    api("state").catch(function (e) {
      console.warn("API unavailable:", e.message);
      return { progress: [], gates: [], blogs: [], learning: [], workouts: [], notes: [] };
    }),
  ]);
  const course = results[0], server = results[1];
  State.tasks = course.tasks;
  State.milestones = course.milestones;
  State.server = server;
  server.progress.forEach(function (p) { State.progress[p.id] = p; });
  server.gates.forEach(function (g) { State.gates[g.id] = g; });
  mountKeyBox();
  return State;
}

const statusOf = function (id) { return (State.progress[id] && State.progress[id].status) || "open"; };
const isDone = function (id) { return statusOf(id) === "done"; };
const tierOf = function (t) { return (State.progress[t.id] && State.progress[t.id].tier) || t.tier; };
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
  State.tasks.forEach(function (t) { if (isDone(t.id)) c[tierOf(t)] = (c[tierOf(t)] || 0) + 1; });
  return c;
}

function currentMilestone() {
  for (let i = 0; i < State.milestones.length; i++) {
    if (!State.gates[State.milestones[i].id]) return State.milestones[i];
  }
  return State.milestones[State.milestones.length - 1];
}

function nextTasks(n) {
  const m = currentMilestone();
  return State.tasks.filter(function (t) {
    return t.milestone === m.id && ["done", "skipped"].indexOf(statusOf(t.id)) === -1;
  }).slice(0, n || 3);
}

function renderMap(el) {
  el.innerHTML = LAYERS.map(function (L) {
    const ts = State.tasks.filter(function (t) { return t.layer === L.k; });
    const done = ts.filter(function (t) { return isDone(t.id); }).length;
    const cells = ts.map(function (t, i) {
      const st = statusOf(t.id);
      const cls = ["cell"];
      if (st === "done") { cls.push("done", TIER_CLASS[tierOf(t)] || "t-STUDIED"); }
      else if (st === "active") cls.push("active");
      else if (st === "blocked") cls.push("blocked");
      return '<button class="' + cls.join(" ") + '" style="animation-delay:' + (i * 6) + 'ms" ' +
        'title="' + esc(t.id) + ' — ' + esc(t.title) + ' — ' + esc(st) + '" ' +
        "onclick=\"location.href='course.html#" + esc(t.id) + "'\" " +
        'aria-label="' + esc(t.id) + ' ' + esc(t.title) + ', ' + esc(st) + '"></button>';
    }).join("");
    return '<div class="mapcol"><div class="lab"><span>' + L.name + '</span><b>' + done + "/" + ts.length +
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
  const p = State.progress[t.id] || {};
  const st = p.status || "open";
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

  return '<details class="task s-' + st + '" id="' + esc(t.id) + '"' + (open ? " open" : "") + '>' +
    '<summary><span class="id mono">' + esc(t.id) + '</span><span class="ttl">' + esc(t.title) +
    '</span><span class="chip">' + esc(tierOf(t)) + '</span><span class="chip">' + esc(st) + "</span></summary>" +
    '<div class="body">' +
      '<div class="field"><span class="k">Why it exists</span><div class="v">' + esc(t.why) + "</div></div>" +
      '<div class="field intuition"><span class="k">Builds this intuition</span><div class="v">' + esc(t.intuition) + "</div></div>" +
      '<div class="field"><span class="k">The exercise</span><div class="v">' + esc(t.exercise) + "</div></div>" +
      '<div class="field"><span class="k">Resources</span>' + res + "</div>" +
      '<div class="field"><span class="k">Ends with</span><div class="v">' + esc(t.measure) + "</div></div>" +
      '<div class="field exitq"><span class="k">Answer this out loud</span><div class="v">' + esc(t.exit) + "</div></div>" +
      (t.deeper ? '<div class="field"><span class="k">If you want more</span><div class="v">' + esc(t.deeper) + "</div></div>" : "") +
      '<div class="saverow" data-task="' + esc(t.id) + '">' +
        '<select class="f-status">' + STATUSES.map(function (s) {
          return "<option" + (s === st ? " selected" : "") + ">" + s + "</option>"; }).join("") + "</select>" +
        '<select class="f-tier">' + TIERS.map(function (x) {
          return "<option" + (x === tierOf(t) ? " selected" : "") + ">" + x + "</option>"; }).join("") + "</select>" +
        '<input type="text" class="f-result search" placeholder="the number this produced" value="' + esc(p.result || "") + '">' +
        '<button class="primary f-save">Save</button>' +
      "</div>" +
    "</div></details>";
}

function wireTaskSaves(root) {
  root.querySelectorAll(".f-save").forEach(function (btn) {
    btn.addEventListener("click", async function () {
      const row = btn.closest(".saverow");
      const id = row.dataset.task;
      const status = row.querySelector(".f-status").value;
      const result = row.querySelector(".f-result").value.trim();
      const tier = row.querySelector(".f-tier").value;
      if (status === "done" && !result) {
        toast("Every task ends in a number. Add it before marking done.");
        row.querySelector(".f-result").focus();
        return;
      }
      btn.disabled = true;
      try {
        await api("task", "POST", { id: id, status: status, result: result, tier: tier });
        State.progress[id] = { id: id, status: status, result: result, tier: tier };
        row.closest(".task").className = "task s-" + status;
        toast(id + " saved");
        document.querySelectorAll("[data-map]").forEach(renderMap);
        document.querySelectorAll("[data-tierbar]").forEach(renderTierBar);
      } catch (e) { toast(e.message); }
      finally { btn.disabled = false; }
    });
  });
}

async function addRow(table, payload, onDone) {
  try { const r = await api(table, "POST", payload); toast("Added"); onDone(r.id); }
  catch (e) { toast(e.message); }
}
async function removeRow(table, id, onDone) {
  try { await api(table + "/" + id, "DELETE"); toast("Removed"); onDone(); }
  catch (e) { toast(e.message); }
}
