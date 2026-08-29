// Single Pages Function serving the whole API.
// Reads are public. Writes need the X-Edit-Key header to match EDIT_KEY.

const JSON_HEADERS = { "content-type": "application/json; charset=utf-8" };

const ok = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });

const fail = (message, status = 400) =>
  new Response(JSON.stringify({ error: message }), { status, headers: JSON_HEADERS });

const now = () => new Date().toISOString();

function authorised(request, env) {
  const key = request.headers.get("X-Edit-Key");
  return Boolean(env.EDIT_KEY) && key === env.EDIT_KEY;
}

async function readBody(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------- handlers

async function getState(env) {
  const [progress, gates, blogs, learning, workouts, notes] = await env.DB.batch([
    env.DB.prepare("SELECT * FROM task_progress"),
    env.DB.prepare("SELECT * FROM gates ORDER BY passed_at"),
    env.DB.prepare("SELECT * FROM blogs ORDER BY COALESCE(published_at, created_at) DESC"),
    env.DB.prepare("SELECT * FROM learning ORDER BY created_at DESC"),
    env.DB.prepare("SELECT * FROM workouts ORDER BY date DESC LIMIT 400"),
    env.DB.prepare("SELECT * FROM notes ORDER BY created_at DESC LIMIT 200"),
  ]);
  return ok({
    progress: progress.results,
    gates: gates.results,
    blogs: blogs.results,
    learning: learning.results,
    workouts: workouts.results,
    notes: notes.results,
  });
}

async function putTask(env, body) {
  if (!body || !body.id || !body.status) return fail("id and status are required");
  const doneAt = body.status === "done" ? body.done_at || now() : null;
  await env.DB.prepare(
    `INSERT INTO task_progress (id, status, result, tier, note, done_at, updated_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
     ON CONFLICT(id) DO UPDATE SET
       status = ?2, result = ?3, tier = ?4, note = ?5, done_at = ?6, updated_at = ?7`
  )
    .bind(body.id, body.status, body.result ?? null, body.tier ?? null,
          body.note ?? null, doneAt, now())
    .run();
  return ok({ saved: body.id });
}

async function putGate(env, body) {
  if (!body || !body.id) return fail("id is required");
  await env.DB.prepare(
    `INSERT INTO gates (id, passed_at, post_url, note) VALUES (?1, ?2, ?3, ?4)
     ON CONFLICT(id) DO UPDATE SET passed_at = ?2, post_url = ?3, note = ?4`
  )
    .bind(body.id, body.passed_at || now(), body.post_url ?? null, body.note ?? null)
    .run();
  return ok({ saved: body.id });
}

const TABLES = {
  blogs: {
    fields: ["title", "url", "milestone", "status", "summary", "published_at"],
    required: ["title", "status"],
  },
  learning: {
    fields: ["title", "category", "url", "note", "status"],
    required: ["title", "status"],
  },
  workouts: {
    fields: ["date", "kind", "minutes", "note"],
    required: ["date", "kind"],
  },
  notes: {
    fields: ["body"],
    required: ["body"],
  },
};

async function insertRow(env, table, body) {
  const spec = TABLES[table];
  if (!body) return fail("body is required");
  for (const key of spec.required) {
    if (!body[key]) return fail(`${key} is required`);
  }
  const cols = spec.fields.filter((f) => body[f] !== undefined);
  const placeholders = cols.map((_, i) => `?${i + 1}`);
  const values = cols.map((f) => body[f]);
  values.push(now());
  const sql = `INSERT INTO ${table} (${cols.join(", ")}, created_at)
               VALUES (${placeholders.join(", ")}, ?${cols.length + 1})`;
  const res = await env.DB.prepare(sql).bind(...values).run();
  return ok({ id: res.meta.last_row_id }, 201);
}

async function updateRow(env, table, id, body) {
  const spec = TABLES[table];
  if (!body) return fail("body is required");
  const cols = spec.fields.filter((f) => body[f] !== undefined);
  if (cols.length === 0) return fail("nothing to update");
  const sets = cols.map((c, i) => `${c} = ?${i + 1}`);
  const values = cols.map((f) => body[f]);
  values.push(id);
  await env.DB.prepare(
    `UPDATE ${table} SET ${sets.join(", ")} WHERE id = ?${cols.length + 1}`
  ).bind(...values).run();
  return ok({ updated: id });
}

async function deleteRow(env, table, id) {
  await env.DB.prepare(`DELETE FROM ${table} WHERE id = ?1`).bind(id).run();
  return ok({ deleted: id });
}

// Escape hatch: everything as one JSON file, so the repo stays the source of truth.
async function exportAll(env) {
  const res = await getState(env);
  const data = await res.json();
  return new Response(JSON.stringify({ exported_at: now(), ...data }, null, 2), {
    headers: {
      ...JSON_HEADERS,
      "content-disposition": `attachment; filename="tracker-${new Date()
        .toISOString()
        .slice(0, 10)}.json"`,
    },
  });
}

// ---------------------------------------------------------------- router

export async function onRequest(context) {
  const { request, env, params } = context;
  const segments = Array.isArray(params.path) ? params.path : [params.path].filter(Boolean);
  const [resource, id] = segments;
  const method = request.method.toUpperCase();

  if (!env.DB) return fail("D1 binding 'DB' is missing. Add it in Pages settings.", 500);

  if (method === "OPTIONS") return new Response(null, { status: 204 });

  if (method === "GET") {
    if (!resource || resource === "state") return getState(env);
    if (resource === "export") return exportAll(env);
    return fail("Unknown endpoint", 404);
  }

  if (!authorised(request, env)) {
    return fail("Edit key missing or wrong. Enter it in the header bar to make changes.", 401);
  }

  const body = await readBody(request);

  if (resource === "task" && (method === "POST" || method === "PUT")) return putTask(env, body);
  if (resource === "gate" && (method === "POST" || method === "PUT")) return putGate(env, body);

  if (TABLES[resource]) {
    if (method === "POST") return insertRow(env, resource, body);
    if (method === "PUT" && id) return updateRow(env, resource, id, body);
    if (method === "DELETE" && id) return deleteRow(env, resource, id);
  }

  return fail("Unknown endpoint", 404);
}
