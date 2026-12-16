// Development-only previews. No database, game or sign-in needed.
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
const env = { ...process.env, NEXT_TELEMETRY_DISABLED: "1" };
const reuse = process.argv.includes("--existing");
const server = reuse
  ? undefined
  : spawn(
      process.execPath,
      [
        "node_modules/next/dist/bin/next",
        "dev",
        "--hostname",
        "127.0.0.1",
        "--port",
        "3188",
      ],
      { windowsHide: true, stdio: "inherit", env },
    );
let browser;
try {
  const url = reuse
    ? "http://127.0.0.1:3000/debug"
    : "http://127.0.0.1:3188/debug";
  for (let i = 0; i < 80; i++) {
    if (server && server.exitCode !== null) throw Error("dev server stopped");
    try {
      if ((await fetch(url, { signal: AbortSignal.timeout(6000) })).ok) break;
    } catch (error) {
      if (reuse) throw error;
    }
    await delay(500);
  }
  browser = await chromium.launch({ channel: "chrome", headless: true, env });
  const p = await browser.newPage({ viewport: { width: 375, height: 740 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript(() => {
    const start = OscillatorNode.prototype.start;
    window.notes = 0;
    OscillatorNode.prototype.start = function (...args) {
      window.notes++;
      return start.apply(this, args);
    };
  });
  await p.goto(url);
  await p.getByText("ガチャ演出プレビュー").waitFor();
  const close = () => p.locator("dialog").getByText("閉じる").click();
  const card = async (name) => {
    const button = p.getByRole("button", { name, exact: true });
    await button.click();
    await p.locator("dialog[open]").waitFor({ timeout: 6000 });
  };
  for (const name of [
    "N ・ ROTATE +60",
    "R ・ SCHRÖDINGER",
    "SSR ・ MAGNIFY",
  ]) {
    const before = await p.evaluate(() => window.notes);
    await card(name);
    assert.ok((await p.evaluate(() => window.notes)) > before);
    const tier = name.split(" ")[0];
    await p.locator("dialog." + tier).waitFor();
    if (tier === "SSR") {
      await p.waitForTimeout(2300);
      await p.locator("dialog").getByText("残高を1.8倍").waitFor();
      await p.screenshot({ path: ".local/magnify.png" });
    } else {
      await p.locator(".stage").click();
      await p.locator("dialog.instant").waitFor();
    }
    assert.ok(!(await p.locator(".pack").isVisible()));
    await close();
  }
  await p.setViewportSize({ width: 320, height: 568 });
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.evaluate(() => localStorage.setItem("cpay-audio", "off"));
  const notes = await p.evaluate(() => window.notes);
  await card("SSR ・ EULER");
  assert.equal(await p.evaluate(() => window.notes), notes);
  assert.equal(await p.locator(".pack").isVisible(), false);
  assert.ok(
    await p
      .locator("dialog")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  await close();
  assert.deepEqual(errors, []);
  console.log(
    "PASS: N/R/SSR reveals, MAGNIFY, audio, tap, mute, reduced motion and narrow viewport",
  );
} finally {
  await browser?.close();
  server?.kill();
}
