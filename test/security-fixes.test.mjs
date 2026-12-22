/**
 * Security regression tests for the P0 host-side fixes
 * (H-1 / H-2 / M-1 / M-2 / M-3 / M-4 / M-5) from
 * `release/01-security-audit-and-fix-plan.md`.
 *
 * These tests are deliberately self-contained: every case runs against a
 * throw-away home under `os.tmpdir()` and never touches the real $DSH_HOME.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, symlink, unlink, utimes, writeFile, stat, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { readArchiveIndex, reconcileArchive, runArchive, restoreArchive, assertRealInside, latestFileMtimeMs } from "../lib/archiver.js";
import { sanitizeConfig, sanitizeSnapshot, readConfig, writeConfig, MAX_SNAPSHOTS } from "../lib/config-store.js";
import { assertMutationRequest, registerRoutes } from "../lib/index.js";

const DAY_MS = 86_400_000;
const OLD = new Date(Date.now() - 45 * DAY_MS);
const MUTATION_HEADERS = Object.freeze({ "content-type": "application/json", "x-dsh-qingzhou": "1" });

async function makeTempDir(prefix) {
  return mkdtemp(path.join(os.tmpdir(), prefix));
}

/**
 * Build a throw-away $DSH_HOME containing one *old* (safe) session and one
 * *active* session. All paths are inside the temp dir.
 */
async function makeHome() {
  const home = await makeTempDir("dsh-qingzhou-sec-");
  const oldDir = path.join(home, "sessions", "--WS--", "session-old-1");
  await mkdir(oldDir, { recursive: true });
  const oldFile = path.join(oldDir, "session.v4.jsonl.zstd");
  await writeFile(oldFile, "x".repeat(4096));
  await utimes(oldFile, OLD, OLD);
  await utimes(oldDir, OLD, OLD);

  const activeDir = path.join(home, "sessions", "--WS--", "session-active-1");
  await mkdir(activeDir, { recursive: true });
  await writeFile(path.join(activeDir, "session.v4.jsonl.zstd"), "y".repeat(2048));
  return home;
}

function makeRoutes(home, getWorkspaceRegistry = () => undefined) {
  const routes = new Map();
  const conn = {
    fetch: {
      register(def) {
        routes.set(def.path, def);
        return () => routes.delete(def.path);
      }
    }
  };
  const dispose = registerRoutes(conn, () => home, getWorkspaceRegistry);
  return { routes, dispose };
}

function routeRequest(route, pathname, method, body, extraHeaders = {}) {
  return route.fetch(new Request(`http://127.0.0.1${pathname}`, {
    method,
    headers: { ...MUTATION_HEADERS, ...extraHeaders },
    body: body === undefined ? undefined : (typeof body === "string" ? body : JSON.stringify(body))
  }));
}

function streamBody(bytes, onCancel, keepOpen = false) {
  return new ReadableStream({
    start(controller) {
      controller.enqueue(bytes);
      if (!keepOpen) controller.close();
    },
    cancel() {
      if (onCancel) onCancel();
    }
  });
}

// ---------------------------------------------------------------------------------
// H-1 — active-session guard must look at FILE mtimes, not just directory mtimes
// ---------------------------------------------------------------------------------

test("H-1: latestFileMtimeMs sees file appends that leave the directory mtime stale", async () => {
  const home = await makeTempDir("dsh-qingzhou-h1-");
  try {
    const dir = path.join(home, "sessions", "--WS--", "session-1");
    await mkdir(dir, { recursive: true });
    const file = path.join(dir, "session.v4.jsonl.zstd");
    await writeFile(file, "a".repeat(1024));
    await utimes(file, OLD, OLD);
    await utimes(dir, OLD, OLD);

    const dirMtime = (await stat(dir)).mtimeMs;
    assert.ok(dirMtime <= OLD.getTime() + 2000, "directory mtime must be forced old for the assertion to be meaningful");

    // DSH appends to the already-existing file: the file mtime moves, the NTFS
    // directory mtime typically does not.
    await writeFile(file, "b".repeat(16), { flag: "a" });
    const latest = await latestFileMtimeMs(dir);
    assert.ok(latest > dirMtime, `file mtime (${latest}) must be newer than the stale directory mtime (${dirMtime})`);

    // Empty directory has no file activity.
    const emptyDir = path.join(home, "sessions", "--WS--", "empty");
    await mkdir(emptyDir, { recursive: true });
    assert.equal(await latestFileMtimeMs(emptyDir), 0);

    // The guard must reject the appended session even though its DIRECTORY is old.
    const res = await runArchive(home, [{ workspace: "--WS--", sessionId: "session-1" }]);
    assert.equal(res.ok, true);
    assert.equal(res.movedCount, 0);
    assert.equal(res.failed[0].reason, "active-session-guard");
    await stat(path.join(home, "sessions", "--WS--", "session-1"));
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------------
// M-2 — non-GET routes require explicit JSON + anti-CSRF header (+ local Origin)
// ---------------------------------------------------------------------------------

test("M-2: mutation routes reject simple/cross-site requests", async () => {
  const home = await makeHome();
  const { routes, dispose } = makeRoutes(home);
  try {
  assert.equal(routes.size, 16, "all 16 routes must register (v1.3.0 removed /reload; v1.6.0 added sidebar/assets endpoints)");
    const configRoute = routes.get("/api/dsh-qingzhou/config");
    const url = "http://127.0.0.1/api/dsh-qingzhou/config";

    // GET stays public / unchanged.
    const getRes = await configRoute.fetch(new Request(url, { method: "GET" }));
    assert.equal(getRes.status, 200);
    assert.equal((await getRes.json()).ok, true);

    // Missing header -> 403 (this is what blocks cross-site "simple requests").
    const noHeader = await configRoute.fetch(new Request(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ value: { maxMessages: 111 } })
    }));
    assert.equal(noHeader.status, 403);
    assert.deepEqual(await noHeader.json(), { ok: false, status: 403, reason: "missing-csrf-header" });

    // Wrong content-type -> 415 (even with the header).
    const textPlain = await configRoute.fetch(new Request(url, {
      method: "POST",
      headers: { "content-type": "text/plain", "x-dsh-qingzhou": "1" },
      body: "{}"
    }));
    assert.equal(textPlain.status, 415);
    assert.equal((await textPlain.json()).reason, "unsupported-media-type");

    // Cross-site Origin -> 403.
    const badOrigin = await routeRequest(configRoute, "/api/dsh-qingzhou/config", "POST",
      { value: { maxMessages: 112 } }, { origin: "https://evil.example" });
    assert.equal(badOrigin.status, 403);
    assert.equal((await badOrigin.json()).reason, "bad-origin");

    // Local Origin + header -> accepted, and the write actually persists.
    const okRes = await routeRequest(configRoute, "/api/dsh-qingzhou/config", "POST",
      { value: { maxMessages: 113 } }, { origin: "http://127.0.0.1:52825" });
    assert.equal(okRes.status, 200);
    assert.equal((await okRes.json()).value.maxMessages, 113);
    assert.equal((await readConfig(home)).value.maxMessages, 113);

    // Unit-level contract.
    assert.equal(assertMutationRequest(new Request(url, { method: "GET" })), null);
    assert.equal(assertMutationRequest(new Request(url, {
      method: "POST",
      headers: MUTATION_HEADERS,
      body: "{}"
    })), null);
    assert.ok(assertMutationRequest(new Request(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}"
    })) instanceof Response);
  } finally {
    dispose();
    assert.equal(routes.size, 0);
    await rm(home, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------------
// M-1 — bounded request body reader
// ---------------------------------------------------------------------------------

test("M-1: oversized bodies are rejected without unbounded buffering", async () => {
  const home = await makeHome();
  const { routes, dispose } = makeRoutes(home);
  try {
    const configRoute = routes.get("/api/dsh-qingzhou/config");
    const url = "http://127.0.0.1/api/dsh-qingzhou/config";

    // 1. Declared Content-Length over the route budget -> immediate 413.
    const declared = await configRoute.fetch(new Request(url, {
      method: "PUT",
      headers: { ...MUTATION_HEADERS, "content-length": "999999" },
      body: JSON.stringify({ value: { maxMessages: 120 } })
    }));
    assert.equal(declared.status, 413);
    assert.equal((await declared.json()).reason, "body-too-large");

    // 2. Streaming body without Content-Length, 70 KB > config budget (64 KB):
    //    the reader must stop and cancel the stream.
    let cancelled = false;
    const big = new TextEncoder().encode(JSON.stringify({ value: { label: "z".repeat(70 * 1024) } }));
    const streaming = await configRoute.fetch(new Request(url, {
      method: "PUT",
      headers: MUTATION_HEADERS,
      // Keep the source open: the reader must actively cancel the stream when it
      // hits the byte budget, rather than simply consuming a stream that already closed.
      body: streamBody(big, () => { cancelled = true; }, true),
      duplex: "half"
    }));
    assert.equal(streaming.status, 413);
    assert.equal((await streaming.json()).reason, "body-too-large");
    assert.equal(cancelled, true, "the reader must cancel the incoming stream on overflow");

    // 3. A body under the limit still parses normally.
    const okBody = JSON.stringify({ value: { maxMessages: 121 } }) + " ".repeat(32 * 1024);
    const okRes = await configRoute.fetch(new Request(url, {
      method: "PUT",
      headers: MUTATION_HEADERS,
      body: okBody
    }));
    assert.equal(okRes.status, 200);
    assert.equal((await okRes.json()).value.maxMessages, 121);

    // 4. open-folder has a much tighter 8 KB budget.
    const openRoute = routes.get("/api/dsh-qingzhou/open-folder");
    const bigOpen = await routeRequest(openRoute, "/api/dsh-qingzhou/open-folder", "POST", {
      relPath: "storages",
      pad: "p".repeat(9000)
    });
    assert.equal(bigOpen.status, 413);
  } finally {
    dispose();
    await rm(home, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------------
// M-3 — real-path containment (lexical escapes + symlink/junction escape)
// ---------------------------------------------------------------------------------

test("M-3: assertRealInside rejects lexical escapes and junction escapes", async (t) => {
  const home = await makeTempDir("dsh-qingzhou-m3-");
  const outside = await makeTempDir("dsh-qingzhou-m3-outside-");
  try {
    await mkdir(path.join(home, "sessions", "--WS--", "session-1"), { recursive: true });
    await writeFile(path.join(home, "sessions", "--WS--", "session-1", "a.jsonl"), "a");
    await mkdir(path.join(outside, "session-1"), { recursive: true });
    await writeFile(path.join(outside, "session-1", "a.jsonl"), "a");

    // Pure lexical containment.
    assert.equal(await assertRealInside(path.join(home, "sessions"), path.join(outside, "session-1")), false);
    assert.equal(await assertRealInside(path.join(home, "sessions"), path.join(home, "sessions", "..", "sessions", "--WS--", "session-1")), true);
    // Target does not exist yet, but its live root is real -> allowed (it will be created).
    assert.equal(await assertRealInside(path.join(home, "sessions"), path.join(home, "sessions", "--WS--", "new-session")), true);

    // Junction escape: sessions/--WS-- is a junction that points outside the home.
    let linked = false;
    try {
      await rm(path.join(home, "sessions", "--WS--"), { recursive: true, force: true });
      await symlink(outside, path.join(home, "sessions", "--WS--"), "junction");
      linked = true;
    } catch (err) {
      if (["EPERM", "EACCES", "ENOTSUP", "EINVAL"].includes(err?.code)) {
        t.skip(`symlink/junction creation not permitted on this host: ${err.code}`);
        return;
      }
      throw err;
    }
    assert.equal(linked, true);

    // The real path chain contains a junction between the root and the target.
    assert.equal(await assertRealInside(path.join(home, "sessions"), path.join(home, "sessions", "--WS--", "session-1")), false);

    // The archive mutation must refuse the junction-escaped session instead of moving outside data.
    const res = await runArchive(home, [{ workspace: "--WS--", sessionId: "session-1" }]);
    assert.equal(res.movedCount, 0);
    assert.equal(res.failed[0].reason, "path-escape");
    assert.equal((await stat(path.join(outside, "session-1", "a.jsonl"))).isFile(), true, "outside data must be untouched");

    // The open-folder route must not open a junction that escapes $DSH_HOME.
    const { routes, dispose } = makeRoutes(home);
    try {
      const openRoute = routes.get("/api/dsh-qingzhou/open-folder");
      const openRes = await routeRequest(openRoute, "/api/dsh-qingzhou/open-folder", "POST",
        { relPath: "--WS--", dryRun: true });
      assert.equal(openRes.status, 400);
      assert.equal((await openRes.json()).reason, "invalid-path");
    } finally {
      dispose();
    }
  } finally {
    // Remove the junction itself first so recursive cleanup can never recurse into `outside`.
    try { await unlink(path.join(home, "sessions", "--WS--")); } catch {}
    await rm(home, { recursive: true, force: true });
    await rm(outside, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------------
// M-4 — archive-index.json is untrusted input
// ---------------------------------------------------------------------------------

test("M-4: hostile archive-index entries are whitelisted and never crash search", async () => {
  const home = await makeTempDir("dsh-qingzhou-m4-");
  try {
    const indexDir = path.join(home, "storages", "dsh-light-guard");
    await mkdir(indexDir, { recursive: true });
    await writeFile(path.join(indexDir, "archive-index.json"), JSON.stringify({
      version: 1,
      entries: [
        { workspace: "--WS--", sessionId: "sess-ok", title: "正常会话", bytes: 10, mb: 0.1, archivedAt: "2026-01-01T00:00:00.000Z" },
        null,
        42,
        "not-an-entry",
        [],
        { workspace: "../evil", sessionId: "x" },
        { workspace: "--WS--", sessionId: "../../etc" },
        { workspace: "a/b", sessionId: "c" },
        {
          workspace: "--WS--",
          sessionId: "sess-hostile",
          title: { nested: "<script>" },
          bytes: "999999999999999999999",
          mb: -5,
          originalMtimeMs: "NaN",
          archivedAt: "not-a-date",
          projCacheArchived: "yes",
          wasOfficialArchived: 1,
          originWorkspaceId: { huge: true },
          extraJunk: { deep: "payload" }
        }
      ]
    }));

    const { routes, dispose } = makeRoutes(home);
    try {
      const listRoute = routes.get("/api/dsh-qingzhou/archive/list");
      const listRes = await listRoute.fetch(new Request("http://127.0.0.1/api/dsh-qingzhou/archive/list"));
      assert.equal(listRes.status, 200);
      const listed = await listRes.json();
      assert.equal(listed.ok, true);
      assert.equal(listed.totalCount, 2, "only the two well-formed entries survive whitelisting");
      assert.equal(listed.entries.length, 2);
      const hostile = listed.entries.find((e) => e.sessionId === "sess-hostile");
      assert.ok(hostile, "the hostile but structurally-valid entry must be normalized, not dropped");
      assert.equal(hostile.title, "", "non-string titles are dropped");
      assert.equal(hostile.bytes, 0, "string bytes become 0");
      assert.equal(hostile.mb, 0, "negative mb becomes 0");
      assert.equal(hostile.originalMtimeMs, 0);
      assert.equal(hostile.archivedAt, new Date(0).toISOString(), "invalid archive dates fall back to epoch");
      assert.equal(hostile.projCacheArchived, false);
      assert.equal(hostile.wasOfficialArchived, false);
      assert.equal(hostile.originWorkspaceId, null);
      assert.equal("extraJunk" in hostile, false, "unknown fields must never be echoed back");

      // Searching a hostile index must never throw (listArchive guards on string types).
      const q2 = await listRoute.fetch(new Request("http://127.0.0.1/api/dsh-qingzhou/archive/list?q=%E6%AD%A3%E5%B8%B8"));
      assert.equal(q2.status, 200);
      const j2 = await q2.json();
      assert.equal(j2.ok, true);
      assert.equal(j2.matchedCount, 1);
      assert.equal(j2.entries[0].sessionId, "sess-ok");
      const q3 = await listRoute.fetch(new Request("http://127.0.0.1/api/dsh-qingzhou/archive/list?q=sess"));
      assert.equal(q3.status, 200);
      assert.equal((await q3.json()).ok, true);

      // readArchiveIndex itself normalizes too.
      const idx = await readArchiveIndex(home);
      assert.equal(idx.entries.length, 2);
      assert.equal(idx.entries.some((e) => e.workspace === "../evil"), false);
    } finally {
      dispose();
    }
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------------
// M-5 — snapshots are whitelisted (no arbitrary object persisted into config.json)
// ---------------------------------------------------------------------------------

test("M-5: snapshots are whitelisted and capped at 20 entries", async () => {
  const home = await makeTempDir("dsh-qingzhou-m5-");
  try {
    const snaps = [];
    for (let i = 0; i < 25; i++) {
      snaps.push({
        at: new Date(Date.UTC(2026, 0, 1, 0, 0, i)).toISOString(),
        label: `快照-${i}`,
        domNodes: i,
        longTasks: 1,
        maxLtMs: 10,
        sessionsCount: 1,
        sessionsMB: 2,
        storageFiles: 3,
        storageMB: 4,
        hostUptimeMin: 5,
        jsHeapUsedMB: 6,
        hostRssMB: 7
      });
    }
    snaps.push(null, 42, "junk", { at: "not-a-date" }, { at: 123 });
    snaps.push({ at: "2026-02-01T00:00:00.000Z", evil: { nested: true }, domNodes: "not-a-number", label: "x".repeat(200) });

    const clean = sanitizeConfig({ snapshots: snaps, maxMessages: 120 });
    assert.equal(clean.snapshots.length, MAX_SNAPSHOTS);
    assert.equal(MAX_SNAPSHOTS, 20);
    const last = clean.snapshots[clean.snapshots.length - 1];
    assert.equal(last.label, "x".repeat(60), "labels are truncated to 60 chars");
    assert.equal("evil" in last, false, "arbitrary snapshot fields must never be persisted");
    assert.equal(last.domNodes, undefined, "non-numeric metrics are dropped");
    for (const s of clean.snapshots) {
      assert.equal(typeof s.at, "string");
      assert.ok(s.at.length <= 64);
      assert.ok(s.label.length <= 60);
    }

    // Bad entries are dropped entirely by the single-entry sanitizer.
    assert.equal(sanitizeSnapshot(null), null);
    assert.equal(sanitizeSnapshot([]), null);
    assert.equal(sanitizeSnapshot({}), null);
    assert.equal(sanitizeSnapshot({ at: "garbage" }), null);

    // Round-trip through config.json: whitelist survives, junk never lands on disk.
    const saved = await writeConfig(home, { snapshots: snaps });
    assert.equal(saved.ok, true);
    const onDisk = JSON.parse(await readFile(path.join(home, "storages", "dsh-light-guard", "config.json"), "utf8"));
    assert.equal(onDisk.snapshots.length, 20);
    assert.equal(JSON.stringify(onDisk).includes("evil"), false);
    const loaded = await readConfig(home);
    assert.equal(loaded.value.snapshots.length, 20);
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------------
// H-2 — archive index self-healing via /archive/reconcile
// ---------------------------------------------------------------------------------

test("H-2: reconcileArchive rebuilds a lost index from the archive tree", async () => {
  const home = await makeTempDir("dsh-qingzhou-h2-reconcile-");
  try {
    // Two archived sessions on disk, one carried projcache title.
    const sess1 = path.join(home, "sessions-archive", "ws-a", "sess-1");
    await mkdir(sess1, { recursive: true });
    await writeFile(path.join(sess1, "session.v4.jsonl.zstd"), "a".repeat(3000));
    const sess2 = path.join(home, "sessions-archive", "ws-b", "sess-2");
    await mkdir(sess2, { recursive: true });
    await writeFile(path.join(sess2, "session.v4.jsonl.zstd"), "b".repeat(1000));
    // Decoy directory inside the archive root must never become a workspace entry.
    await mkdir(path.join(home, "sessions-archive", "_projcache"), { recursive: true });
    await writeFile(
      path.join(home, "sessions-archive", "_projcache", "sess-1.json"),
      JSON.stringify({ record: { rows: { title: { val: "归档前的项目排查" } } } })
    );
    // The official sidebar still lists sess-2 as archived -> heuristic source.
    await mkdir(path.join(home, "storages"), { recursive: true });
    await writeFile(path.join(home, "storages", "workspace.json"),
      JSON.stringify({ archivedSessionIds: ["sess-2"] }));
    // A stale index that only knows a long-gone ghost + one session.
    const indexDir = path.join(home, "storages", "dsh-light-guard");
    await mkdir(indexDir, { recursive: true });
    await writeFile(path.join(indexDir, "archive-index.json"), JSON.stringify({
      version: 1,
      entries: [{ workspace: "dead-ws", sessionId: "ghost", title: "幽灵", archivedAt: "2025-01-01T00:00:00.000Z" }]
    }));

    const res = await reconcileArchive(home);
    assert.deepEqual({ ok: res.ok, rebuilt: res.rebuilt, count: res.count }, { ok: true, rebuilt: true, count: 2 });

    const idx = await readArchiveIndex(home);
    assert.equal(idx.entries.length, 2);
    assert.equal(idx.entries.some((e) => e.sessionId === "ghost"), false, "stale entries are dropped");
    const e1 = idx.entries.find((e) => e.sessionId === "sess-1");
    const e2 = idx.entries.find((e) => e.sessionId === "sess-2");
    assert.equal(e1.workspace, "ws-a");
    assert.equal(e1.title, "归档前的项目排查", "title is recovered from the archived projcache");
    assert.equal(e1.projCacheArchived, true);
    assert.equal(e1.wasOfficialArchived, false);
    assert.ok(e1.bytes >= 3000, "bytes are re-derived from disk");
    assert.equal(e2.workspace, "ws-b");
    assert.equal(e2.wasOfficialArchived, true, "official archivedSessionIds is used as the heuristic");

    // The same rebuild is exposed through the host route.
    const { routes, dispose } = makeRoutes(home);
    try {
      // Corrupt the index again to prove the route really rebuilds it.
      await writeFile(path.join(indexDir, "archive-index.json"), "{\"version\":1,\"entries\":[]}");
      const reconcileRoute = routes.get("/api/dsh-qingzhou/archive/reconcile");
      assert.ok(reconcileRoute, "POST /archive/reconcile must be registered");
      const routeRes = await routeRequest(reconcileRoute, "/api/dsh-qingzhou/archive/reconcile", "POST", {});
      assert.equal(routeRes.status, 200);
      assert.deepEqual(await routeRes.json(), { ok: true, rebuilt: true, count: 2 });
    } finally {
      dispose();
    }
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------------
// H-2 — compensating rollbacks (never hide live data, never lose archived data)
// ---------------------------------------------------------------------------------

test("H-2: registry detach failure rolls the move back and keeps the index clean", async () => {
  const home = await makeHome();
  try {
    const item = { workspace: "--WS--", sessionId: "session-old-1" };

    // a) list() itself throws -> wrapped as registry-detach-failed.
    const brokenList = { list() { throw new Error("registry-down"); } };
    const r1 = await runArchive(home, [item], { workspaceRegistry: brokenList });
    assert.equal(r1.ok, false);
    assert.equal(r1.reason, "registry-detach-failed");
    assert.equal(r1.movedCount, 0);
    assert.equal(r1.failed.at(-1).reason, "registry-detach-failed");
    assert.equal((await stat(path.join(home, "sessions", "--WS--", "session-old-1"))).isDirectory(), true,
      "the session directory must be moved back when the registry fails");
    await assert.rejects(() => stat(path.join(home, "sessions-archive", "--WS--", "session-old-1")));
    assert.equal((await readArchiveIndex(home)).entries.length, 0, "no index entry may be written for a rolled-back move");

    // b) detachSession() throws after the move -> same rollback + best-effort re-attach.
    let reattached = null;
    const fakeWs = {
      id: "ws-main",
      sessionIds: ["session-old-1"],
      async detachSession() { throw new Error("detach-boom"); },
      async attachSession(id) { reattached = id; }
    };
    const brokenDetach = {
      list: () => [fakeWs],
      get: (id) => (id === "ws-main" ? fakeWs : undefined),
      archivedSessionIds: []
    };
    const r2 = await runArchive(home, [item], { workspaceRegistry: brokenDetach });
    assert.equal(r2.ok, false);
    assert.equal(r2.reason, "registry-detach-failed");
    assert.equal((await stat(path.join(home, "sessions", "--WS--", "session-old-1"))).isDirectory(), true);
    await assert.rejects(() => stat(path.join(home, "sessions-archive", "--WS--", "session-old-1")));
    assert.equal(reattached, "session-old-1", "a partially detached session is best-effort re-attached");
    assert.equal((await readArchiveIndex(home)).entries.length, 0);
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});

test("H-2: index write failure rolls every archived directory back to live", async () => {
  const home = await makeHome();
  try {
    // Make the index path a DIRECTORY: tmp write succeeds, rename(tmp, dir) fails.
    const indexDir = path.join(home, "storages", "dsh-light-guard", "archive-index.json");
    await mkdir(indexDir, { recursive: true });
    // The proj cache is archived alongside the session; a rollback must bring it back.
    const liveCache = path.join(home, "storages", "session_projcache", "sessions", "session-old-1.json");
    await mkdir(path.dirname(liveCache), { recursive: true });
    await writeFile(liveCache, JSON.stringify({ title: "cached title" }));

    const res = await runArchive(home, [{ workspace: "--WS--", sessionId: "session-old-1" }]);
    assert.equal(res.ok, false);
    assert.equal(res.reason, "index-write-failed");
    assert.equal(res.movedCount, 1);
    assert.equal(Array.isArray(res.moved), true, "the moved list must be returned for reconciliation");
    assert.equal(res.moved[0].sessionId, "session-old-1");
    assert.equal(Array.isArray(res.rolledBack), true);
    assert.equal(res.rolledBack.length, 1, "the moved directory must be compensated back");
    assert.equal((await stat(path.join(home, "sessions", "--WS--", "session-old-1"))).isDirectory(), true);
    await assert.rejects(() => stat(path.join(home, "sessions-archive", "--WS--", "session-old-1")));
    assert.equal((await stat(liveCache)).isFile(), true, "the proj cache must be restored to the live tree");
    await assert.rejects(() => stat(path.join(home, "sessions-archive", "_projcache", "session-old-1.json")));
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});

test("H-2: registry attach failure on restore moves the session back into the archive", async () => {
  const home = await makeHome();
  try {
    const item = { workspace: "--WS--", sessionId: "session-old-1" };
    const goodWs = { id: "ws-main", sessionIds: ["session-old-1"], async detachSession() {}, async attachSession() {} };
    const goodReg = {
      list: () => [goodWs],
      get: (id) => (id === "ws-main" ? goodWs : undefined),
      archivedSessionIds: []
    };
    const archived = await runArchive(home, [item], { workspaceRegistry: goodReg });
    assert.equal(archived.ok, true);
    assert.equal((await readArchiveIndex(home)).entries[0].originWorkspaceId, "ws-main");

    const badReg = {
      list: () => [{ id: "ws-main", sessionIds: [] }],
      get: () => ({ async attachSession() { throw new Error("attach-boom"); } }),
      archivedSessionIds: []
    };
    const restored = await restoreArchive(home, [item], { workspaceRegistry: badReg });
    assert.equal(restored.ok, false);
    assert.equal(restored.reason, "registry-attach-failed");
    assert.equal(restored.restoredCount, 0);
    await assert.rejects(() => stat(path.join(home, "sessions", "--WS--", "session-old-1")));
    assert.equal((await stat(path.join(home, "sessions-archive", "--WS--", "session-old-1"))).isDirectory(), true,
      "the session must be rolled back to the archive when it cannot be re-attached");
    const idx = await readArchiveIndex(home);
    assert.equal(idx.entries.length, 1, "the index entry must be kept for the rolled-back restore");
    assert.equal(idx.entries[0].sessionId, "session-old-1");
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});
