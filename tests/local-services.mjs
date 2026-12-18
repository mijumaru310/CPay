import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";

const mode = process.argv[2];
const dir = resolve(".local/emulators");
const java = resolve(dir, "jre/bin/java.exe");
const db = mode === "db";
if (!["dev", "start", "db"].includes(mode)) throw Error("Use db, dev or start");
if (db && !existsSync(java)) throw Error("Run emulator.ps1 setup first");
const port = db ? 8196 : 3186;
const url = "http://127.0.0.1:" + port;
const child = db
  ? spawn(
      java,
      [
        "-Duser.home=" + dir,
        "-Djava.io.tmpdir=" + dir,
        "-jar",
        resolve(dir, "firestore.jar"),
        "--host",
        "127.0.0.1",
        "--port",
        String(port),
        "--project_id",
        "demo-cpay",
        "--rules",
        resolve("firestore.rules"),
      ],
      { cwd: dir, stdio: "inherit", windowsHide: true },
    )
  : spawn(
      process.execPath,
      [
        "node_modules/next/dist/bin/next",
        mode,
        "--hostname",
        "127.0.0.1",
        "--port",
        String(port),
      ],
      {
        stdio: "inherit",
        windowsHide: true,
        env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
      },
    );
try {
  let ready = false;
  for (let i = 0; i < 90; i++) {
    if (child.exitCode !== null) throw Error("service exited early");
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
      if (res.ok) {
        ready = true;
        break;
      }
    } catch {}
    await delay(500);
  }
  assert.ok(ready, "service not ready");
  if (db) {
    process.env.GCLOUD_PROJECT = "demo-cpay";
    process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:" + port;
    await import("./emulator.mjs");
    if (process.argv[3] === "integration") {
      const { default: run } = await import("./integration.ts");
      await run();
    }
  } else {
    const res = await fetch(url + "/debug");
    assert.equal(res.status, mode === "dev" ? 200 : 404);
    if (mode === "start") {
      assert.equal((await fetch(url, { redirect: "manual" })).status, 200);
      const admin = await fetch(url + "/api/admin/games");
      assert.equal(admin.status, 401);
      assert.match(admin.headers.get("cache-control") ?? "", /no-store/);
      const foreign = await fetch(url + "/api/games/test/session", {
        method: "POST",
        headers: {
          origin: "https://foreign.invalid",
          "content-type": "application/json",
        },
        body: "{}",
      });
      assert.equal(foreign.status, 403);
      assert.equal(foreign.headers.get("set-cookie"), null);
      console.log("PASS: home 200, admin 401 no-store, foreign POST 403");
    }
    if (mode === "dev") assert.match(await res.text(), /マイショップ/);
    console.log(mode, "/debug", res.status);
  }
} finally {
  child.kill();
}
