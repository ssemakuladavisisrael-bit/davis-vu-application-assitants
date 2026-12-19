import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { freshnessOf, createKnowledge } from "../knowledge.js";

test("freshness marks old programme facts stale and expired", () => {
  const now = new Date("2026-12-16T00:00:00.000Z");
  assert.equal(freshnessOf({ category: "programme", verifiedAt: "2026-12-01T00:00:00.000Z" }, now), "fresh");
  assert.equal(freshnessOf({ category: "programme", verifiedAt: "2026-10-01T00:00:00.000Z" }, now), "expired");
  assert.equal(freshnessOf({ category: "news", verifiedAt: "2026-12-09T00:00:00.000Z" }, now), "expired");
  assert.equal(freshnessOf({ category: "fees", verifiedAt: "not-a-date" }, now), "unverified");
});

test("knowledge search returns only valid, fresh, relevant records", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "vu-knowledge-"));
  try {
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, "index.json"), JSON.stringify([
      {
        id: "law-entry", category: "programme", title: "Law programme information",
        summary: "Verified programme overview for prospective law students.",
        tags: ["law", "programme"], source: { type: "official_website", label: "VU website", url: "https://vu.ac.ug/" },
        verifiedAt: new Date().toISOString(), verifiedBy: "test", active: true
      },
      {
        id: "old-fees", category: "fees", title: "Old tuition fees",
        summary: "Old fee information.", tags: ["fees"],
        source: { type: "official_website", label: "VU website", url: "https://vu.ac.ug/" },
        verifiedAt: "2020-01-01T00:00:00.000Z", verifiedBy: "test"
      },
      {
        id: "unsupported", category: "programme", title: "Unverified programme",
        summary: "No source link.", tags: ["law"],
        source: { type: "official_website", label: "Unknown" },
        verifiedAt: new Date().toISOString(), verifiedBy: "test"
      }
    ]));
    const kb = await createKnowledge(dir);
    const found = kb.search("law course");
    assert.equal(found.length, 1);
    assert.equal(found[0].id, "law-entry");
    assert.equal(kb.get("old-fees"), null);
    assert.equal(kb.stats().total, 2);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
