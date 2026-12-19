import { chromium } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import assert from "node:assert/strict";
const dir = resolve(".local/emulators"),
  base = "http://127.0.0.1:3192",
  secret = randomUUID();
const env = {
  ...process.env,
  TEMP: resolve(".local/tmp"),
  TMP: resolve(".local/tmp"),
  FIRESTORE_EMULATOR_HOST: "127.0.0.1:8197",
  GCLOUD_PROJECT: "demo-cpay",
  NEXT_TELEMETRY_DISABLED: "1",
  CPAY_ADMIN_PASSWORD: secret,
};
const db = spawn(
  resolve(dir, "jre/bin/java.exe"),
  [
    "-Duser.home=" + dir,
    "-Djava.io.tmpdir=" + dir,
    "-jar",
    resolve(dir, "firestore.jar"),
    "--host",
    "127.0.0.1",
    "--port",
    "8197",
    "--project_id",
    "demo-cpay",
    "--rules",
    resolve("firestore.rules"),
  ],
  { env, cwd: dir, windowsHide: true, stdio: "ignore" },
);
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3192"],
  { env, windowsHide: true, stdio: "inherit" },
);
let browser;
const natural = process.argv.includes("--natural");
const pages = [];
async function ready(url) {
  for (let i = 0; i < 90; i++) {
    if (db.exitCode !== null || server.exitCode !== null)
      throw Error("test server stopped");
    try {
      if ((await fetch(url)).ok) return;
    } catch {}
    await sleep(400);
  }
  throw Error("not ready");
}
async function page(width) {
  const context = await browser.newContext({
    viewport: { width, height: width < 500 ? 740 : 900 },
  });
  const p = await context.newPage();
  pages.push(p);
  p.setDefaultTimeout(16000);
  p.on("dialog", (d) => d.accept());
  p.on("pageerror", (e) => console.log("browser", e.message));
  p.on("response", (r) => {
    if (r.status() >= 400 && !r.url().includes("admin/games"))
      console.log("http", r.url(), r.status());
  });
  return p;
}
const click = (p, name) =>
  p
    .getByRole("button", { name, exact: typeof name === "string" })
    .first()
    .click();
const wait = (p, t) => p.getByText(t).first().waitFor();

async function checkBackground(page, selector, asset) {
  const src = await page.locator(selector).evaluate(async (el) => {
    const url =
      getComputedStyle(el).backgroundImage.match(/^url\("(.+)"\)$/)?.[1];
    if (!url) throw new Error("背景が未設定です");
    const image = new Image();
    image.src = url;
    await image.decode();
    return new URL(url).pathname;
  });
  assert.equal(src, asset);
}
try {
  await Promise.all([ready(base), ready("http://127.0.0.1:8197")]);
  browser = await chromium.launch({ channel: "chrome", headless: true, env });
  const admin = await page(1120),
    a = await page(360),
    b = await page(390);
  await a.addInitScript(() => {
    window.voicesPlayed = 0;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer?.duration > 0.1) window.voicesPlayed++;
      return start.apply(this, args);
    };
  });
  await admin.goto(base + "/admin");
  await admin.getByLabel("パスワード").fill(secret);
  await click(admin, "ログイン");
  if (!natural) {
    await click(admin, "試合を作成");
    const href = await admin.locator('a[href*="/g/"]').getAttribute("href");
    const old = href.split("/").at(-1);
    const api = base + "/api/admin/games/" + old;
    const unauthorized = await a.request.post(api + "/delete", {
      headers: { Origin: base },
      data: { confirmId: old.slice(-4) },
    });
    assert.equal(unauthorized.status(), 401);
    const watcher = await page(360);
    await watcher.goto(href);
    await watcher.getByLabel("ニックネーム").fill("削除確認");
    await click(watcher, "試合に参加する");
    await wait(watcher, /参加完了/);
    await admin
      .getByRole("region", { name: "試合履歴の削除" })
      .getByText(/1人/)
      .waitFor();
    await click(admin, "この試合を削除");
    await click(admin, "キャンセル");
    await click(admin, "この試合を削除");
    const input = admin.getByLabel(/試合IDの末尾/);
    await input.fill("!!!!");
    assert.ok(
      await admin.getByRole("button", { name: "完全に削除する" }).isDisabled(),
    );
    await input.fill(old.slice(-4));
    await admin
      .getByRole("region", { name: "試合履歴の削除" })
      .screenshot({ path: ".local/delete-room.png" });
    await click(admin, "完全に削除する");
    await wait(admin, /完全に削除しました/);
    await wait(watcher, /この試合は利用できません/);
    await watcher.close();
    assert.equal((await admin.request.get(api + "/monitor")).status(), 404);
    assert.equal(await admin.locator("aside").getByText(old).count(), 0);
    console.log("PASS: admin-only delete, cancel, confirm, removal and 404");
  }
  if (natural) await admin.getByRole("spinbutton").fill("45");
  await click(admin, "試合を作成");
  const url = await admin.locator('a[href*="/g/"]').getAttribute("href");
  assert.ok(url.startsWith(base + "/g/"));
  const id = url.split("/").at(-1);
  const projector = await admin.context().newPage();
  await projector.goto(base + "/display/" + id);
  await wait(projector, "参加受付中");
  for (const [p, n] of [
    [a, "あおい"],
    [b, "れん"],
  ]) {
    await p.goto(url);
    await p.getByLabel("ニックネーム").fill(n);
    await click(p, "試合に参加する");
    await wait(p, /参加完了/);
  }
  // The first player may have cycled through tips while the second joined.
  await click(a, "一時停止");
  await wait(a, "自動再生");
  const tips = a.locator(".lobby .tip b").first();
  const current = Number((await tips.innerText()).match(/(\d+)\s*\//)?.[1]);
  assert.ok(Number.isInteger(current) && current >= 1);
  for (let i = 1; i < current; i++) await click(a, "前へ");
  await wait(a, /PLAY TIPS\s*1\s*\//);
  const icon = await a
    .locator('link[rel="icon"][href*="icon"]')
    .first()
    .getAttribute("href");
  assert.ok((await a.request.get(new URL(icon, base).href)).ok());
  const swipe = async (dx, dy = 0) =>
    a.locator(".lobby").evaluate(
      (el, [dx, dy]) => {
        for (const [type, x, y] of [
          ["touchstart", 150, 130],
          ["touchend", 150 + dx, 130 + dy],
        ]) {
          const touch = new Touch({
            identifier: 1,
            target: el,
            clientX: x,
            clientY: y,
          });
          el.dispatchEvent(
            new TouchEvent(type, {
              bubbles: true,
              touches: type === "touchstart" ? [touch] : [],
              changedTouches: [touch],
            }),
          );
        }
      },
      [dx, dy],
    );
  await swipe(-90);
  await wait(a, /虚数を手に入れよう/);
  await swipe(90);
  await wait(a, /PLAY TIPS\s*1\s*\//);
  await swipe(-60, 120);
  await click(a, "次へ");
  await wait(a, /虚数を手に入れよう/);
  await a.waitForTimeout(1200);
  await checkBackground(a, ".lobby", "/lobby.webp");
  await a.screenshot({ path: ".local/lobby.png" });
  await click(a, "自動再生");
  await wait(a, /マイナスでも優勝/);
  await click(admin, "ゲーム開始");
  await wait(admin, "途中参加用QR");
  assert.equal(
    await admin.getByRole("button", { name: "この試合を削除" }).count(),
    0,
  );
  await admin.locator('svg[aria-label="参加用QR"]').waitFor();
  await wait(a, "利用可能残高");
  await wait(b, "利用可能残高");
  await a.locator(".game-start").waitFor({ state: "attached" });
  const tour = a.locator(".walkthrough");
  await tour.waitFor();
  await click(b, "スキップ");
  await click(a, "次へ");
  await wait(a, /2 \/ 6/);
  const checkSpot = async (target) => {
    await a.waitForFunction((t) => {
      const spot = document
        .querySelector(".tour-spot")
        ?.getBoundingClientRect();
      const node = document
        .querySelector('[data-tour="' + t + '"]')
        ?.getBoundingClientRect();
      return (
        spot &&
        node &&
        Math.abs(spot.top + 4 - node.top) < 2 &&
        spot.top >
          document.querySelector(".walkthrough").getBoundingClientRect()
            .bottom &&
        spot.bottom < innerHeight - 50
      );
    }, target);
  };
  await checkSpot("pay");
  await a.screenshot({ path: ".local/tour.png" });
  await click(a, "戻る");
  await checkSpot("balance");
  for (const target of ["pay", "cards", "play", "market", "friends"]) {
    await click(a, "次へ");
    await checkSpot(target);
  }
  await click(a, "はじめる");
  await click(a, "その他");
  await click(a, "使い方をもう一度見る");
  await checkSpot("balance");
  await click(a, "スキップ");
  await wait(a, /通常分（範囲外）/);
  assert.equal((await a.request.get(base + "/api/admin/games")).status(), 401);
  await a.reload();
  await wait(a, "利用可能残高");
  assert.equal(
    await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    true,
  );
  await a.waitForTimeout(1300);
  await a.screenshot({ path: ".local/home.png" });
  await click(a, "ガイド");
  const sheet = a.getByRole("dialog", { name: "CPay ガイド" });
  await sheet.getByText("原点から一番遠くへ").waitFor();
  await a.waitForTimeout(450);
  await a.screenshot({ path: ".local/guide.png" });
  await click(a, "カード図鑑");
  await wait(a, /全25種中 25件/);
  await a.getByLabel("カードを検索").fill("swap");
  await sheet.locator("summary").filter({ hasText: "SWAP" }).first().click();
  await click(a, /このカードを試す/);
  await sheet.locator("select").nth(1).selectOption("vertical");
  await sheet.getByText("1500i円", { exact: true }).waitFor();
  await sheet.getByText("0円", { exact: true }).waitFor();
  assert.equal(
    await sheet.evaluate((el) => el.scrollWidth <= el.clientWidth),
    true,
  );
  await a.screenshot({ path: ".local/trial.png" });
  await a.keyboard.press("Escape");
  await sheet.waitFor({ state: "hidden" });
  assert.equal(
    (await (await a.request.get(base + "/api/games/" + id + "/state")).json())
      .me.balance.re,
    100000,
  );
  console.log("PASS: guide, 25-card search, preview order, no charge");
  await a.setViewportSize({ width: 360, height: 640 });
  const payButton = await a
    .getByRole("button", { name: /支払う/ })
    .boundingBox();
  assert.ok(payButton.y + payButton.height < 580);
  await click(a, "決済音");
  assert.equal(await a.locator(".sound").getAttribute("aria-pressed"), "false");
  await click(a, "決済音");
  await a.waitForFunction(() => window.voicesPlayed === 1);
  await click(a, /ショップ/);
  await click(a, "180円で購入");
  await wait(a, /購入　REAL BONUS/);
  await a.waitForFunction(() => window.voicesPlayed === 2);
  await click(a, "カード");
  await wait(a, "×2");
  await click(a, /REAL BONUS/);
  await a.locator(".outlook svg:has(polyline)").first().waitFor();
  await a.getByLabel("並べ替え").selectOption({ label: "新しい順" });
  await a.getByRole("button", { name: "使用する", exact: true }).press("Enter");
  await wait(a, /使用　REAL BONUS/);
  await click(a, "ℂ Pay ホームへ戻る");
  await click(a, /ガチャ/);
  await a.route(
    "**/draw",
    async (route) => {
      await route.fetch();
      await route.abort();
    },
    { times: 1 },
  );
  await click(a, "1枚引く");
  await wait(a, /通信結果を確認中/);
  await a.reload();
  await wait(a, /ガチャ　/);
  await a.getByRole("button", { name: "もう一回引く" }).waitFor();
  await a.waitForTimeout(1450);
  await a.locator("dialog.reveal").getByText(/残高/).first().waitFor();
  await a.screenshot({ path: ".local/reveal.png" });
  await click(a, "閉じる");
  const afterDraw = await (
    await a.request.get(base + "/api/games/" + id + "/state")
  ).json();
  assert.equal(afterDraw.me.draws, 1);
  assert.equal(afterDraw.me.balance.re, 102000);
  await click(a, "ホーム");
  await click(a, /受け取る.*カードを売る/);
  await click(a, /REAL BONUS/);
  await click(a, /売る・QRを作る/);
  const code = await a
    .locator("strong")
    .filter({ hasText: /^[0-9A-F]{12}$/ })
    .innerText();
  if (natural) {
    const pixels = await a
      .locator("svg[width='218']")
      .first()
      .evaluate(async (svg) => {
        const img = new Image();
        img.src =
          "data:image/svg+xml;charset=utf-8," +
          encodeURIComponent(new XMLSerializer().serializeToString(svg));
        await img.decode();
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 480;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, 480, 480);
        return canvas.toDataURL();
      });
    await b.evaluate(async (src) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 480;
      canvas.getContext("2d").drawImage(img, 0, 0);
      setInterval(() => canvas.getContext("2d").drawImage(img, 0, 0), 100);
      Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
        value: async () => canvas.captureStream(10),
      });
    }, pixels);
  }
  await click(b, /支払う.*QRを読む/);
  await wait(b, /購入するカードのQRコード/);
  if (!natural) {
    await b.getByLabel("コード", { exact: true }).fill(code);
    await click(b, "実行");
  }

  await wait(b, /あおいさんから .*を受け取りました/);
  await wait(a, /れんさんに .*を販売しました/);
  await click(a, "履歴");
  await a.getByLabel("履歴をたどる").fill("1");
  await a.locator("svg:has(polyline)").first().waitFor();
  await click(a, "ホーム");
  await click(a, /市場ボーナスを受け取る/);
  await wait(a, "受け取り済み");
  await click(b, "その他");
  await click(b, "自己破産の確認へ");
  await click(b, "自己破産を確定");
  await wait(b, /自己破産　.*[/]/);
  if (!natural) await wait(projector, /れんさんが自己破産しました/);
  if (natural) await a.getByText(/順位の発表/).waitFor({ timeout: 55000 });
  else await click(admin, "強制終了");
  await wait(a, /順位の発表/);
  await wait(b, /順位の発表/);
  const hidden = await (
    await a.request.get(base + "/api/games/" + id + "/state")
  ).json();
  assert.equal(hidden.room.published, null);
  assert.ok(!hidden.players);
  await wait(projector, "発表待ち");
  const launch = projector.getByRole("button", { name: "結果発表を始める" });
  const box = await launch.boundingBox();
  assert.ok(box && box.y + box.height <= projector.viewportSize().height);
  assert.ok(!(await projector.locator("body").innerText()).includes("あおい"));
  await wait(admin, /スキルマスター賞.*あおい.*1種類/);
  if (natural) await click(admin, "この集計で結果発表を始める");
  else await click(projector, "結果発表を始める");
  for (const [i, title] of [
    "一度に一番増やしたで賞",
    "たくさん移動したで賞",
    "スキルマスター賞",
    "優勝",
  ].entries()) {
    for (const page of [projector, a, b]) {
      await page.getByRole("heading", { name: title, exact: true }).waitFor();
      if (i === 2) {
        await page
          .locator(".ceremony strong")
          .filter({ hasText: "あおい" })
          .waitFor();
        await wait(page, /使用カード 1種類/);
      }
      assert.equal(await page.locator(".standings").count(), 0);
    }
    if (i === 1) {
      await b.reload();
      await b.getByRole("heading", { name: title, exact: true }).waitFor();
    }
    await projector.waitForTimeout(1100);
    await projector.screenshot({ path: ".local/award" + i + ".png" });
    await a.screenshot({ path: ".local/award-phone" + i + ".png" });
    await click(projector, i === 3 ? "総合ランキングを表示" : /^次へ/);
  }
  await wait(projector, "総合ランキング");
  await wait(projector, /スキルマスター賞.*あおい.*1種類/);
  await wait(a, "残高の軌跡");
  const log = a.locator(".path-log");
  assert.ok((await log.locator("svg").boundingBox()).width > 240);
  const details = log.locator("details");
  assert.equal(await details.evaluate((d) => d.open), false);
  await click(a, "軌跡を再生");
  await click(a, "一時停止");
  await click(a, "最初へ");
  await click(a, "軌跡を再生");
  await a.waitForFunction(
    () => +document.querySelector(".path-log input").value >= 1,
  );
  await click(a, "一時停止");
  await click(a, "続きから再生");
  await log.getByRole("button", { name: "軌跡を再生" }).waitFor();
  await details.locator("summary").click();
  assert.ok(await details.evaluate((d) => d.open));
  await details.locator("summary").click();
  await log.screenshot({ path: ".local/path-replay.png" });
  await wait(projector, /たくさん移動したで賞/);
  await wait(projector, /一度に一番増やしたで賞/);
  await checkBackground(projector, ".champions", "/victory.webp");
  await projector.screenshot({ path: ".local/results.png" });
  await wait(a, /あなたは 1 位/);
  await checkBackground(a, ".champions", "/victory.webp");
  await a
    .locator(".champions")
    .screenshot({ path: ".local/winner.png", animations: "disabled" });
  await wait(b, /あなたは 2 位/);
  console.log(
    "PASS: mobile wallets, admin, sale, draw, bonus, reset, private results, publish",
  );
  await click(admin, "新しい試合でやり直す");
  await wait(a, /参加完了/);
  await wait(b, /参加完了/);
  assert.notEqual(a.url(), url);
  console.log("PASS: automatic restart");
  await click(admin, "ゲーム開始");
  await wait(a, "利用可能残高");
  await wait(b, "利用可能残高");
  await click(a, /コードバトル/);
  const answer = async (p) => {
    for (let i = 0; i < 3; i++)
      await p.locator(".box fieldset").nth(i).locator("button").first().click();
  };
  await click(a, "ホーム");
  await click(a, /コードバトル/);
  if (await a.getByRole("button", { name: "通知を閉じる" }).isVisible())
    await click(a, "通知を閉じる");
  await click(a, "無料で練習する");
  await answer(a);
  await click(a, "答えを見る");
  await wait(a, /練習結果/);
  const restartedId = new URL(a.url()).pathname.split("/").at(-1);
  assert.notEqual(restartedId, id);
  const practiceState = await (
    await a.request.get(base + "/api/games/" + restartedId + "/state")
  ).json();
  assert.equal(practiceState.me.balance.re, 100000);
  assert.equal(practiceState.me.battles ?? 0, 0);
  await click(a, "勝負に戻る");
  await click(a, "問題を見る");
  await answer(a);
  await a.screenshot({ path: ".local/battle.png", fullPage: true });
  await click(a, /を賭けて回答を確定/);
  await wait(a, /CPU.*問正解/);

  await click(a, "QR対戦");
  await click(a, /で対戦QRを作る/);
  const getCode = async (p) =>
    p
      .locator("strong")
      .filter({ hasText: /^[0-9A-F]{12}$/ })
      .innerText();
  const scanCode = async (p, code) => {
    await p.getByLabel("コード", { exact: true }).fill(code);
    await click(p, "実行");
  };
  await click(b, /支払う.*QRを読む/);
  await scanCode(b, await getCode(a));
  await Promise.all(
    [a, b].map(async (p) => {
      await wait(p, /さんと対戦中/);
      await answer(p);
      await wait(p, /選択を保存しました/);
      await click(p, "回答を確定する");
      await wait(p, /あなた.*問正解/);
      await click(p, "ホームへ戻る");
    }),
  );
  const outcomes = await Promise.all(
    [a, b].map(
      async (page) =>
        (
          await (
            await page.request.get(
              base + "/api/games/" + restartedId + "/state",
            )
          ).json()
        ).me,
    ),
  );
  assert.deepEqual(
    outcomes.map((x) => x.battles),
    [2, 1],
  );
  assert.equal(outcomes[0].lastBattle.id, outcomes[1].lastBattle.id);
  assert.deepEqual(
    outcomes.map((x) => x.lastBattle.name),
    ["れん", "あおい"],
  );
  console.log(
    "PASS: QR duel via payment scanner, simultaneous responses and results",
  );
  await a.emulateMedia({ reducedMotion: "reduce" });
  await click(a, "カード");
  await a.getByLabel("並べ替え").selectOption({ label: "名前順" });
  assert.ok((await a.locator(".skill-row .art").count()) >= 2);
  await a.screenshot({ path: ".local/cards.png" });
  await click(a, /Nカードを2枚合成/);
  for (let i = 0; i < 2; i++) await a.locator(".skill-row").nth(i).click();
  await click(a, "2枚を消費して合成");
  await a.locator("dialog.R").waitFor();
  assert.equal(await a.locator(".pack").isVisible(), false);
  await click(a, "閉じる");
  console.log("PASS: sorting, art, fusion, reduced motion");
  if (!natural) {
    const guest = await page(360);
    await guest.goto(a.url());
    await wait(guest, /途中参加できます/);
    await guest.getByLabel("ニックネーム").fill("途中参加");
    await click(guest, "試合に参加する");
    await click(guest, "スキップ");
    await click(guest, /ビットスロット/);
    await click(guest, "無料で回す");
    await wait(guest, /を賭ける ・ 残り15回/);
    await wait(guest, /当選率 50%/);
    await guest.locator(".notice").waitFor({ state: "hidden", timeout: 7500 });
    await checkBackground(guest, ".reels", "/slot.webp");
    await guest.screenshot({ path: ".local/slot.png" });
    await click(guest, "ホーム");
    await wait(guest, /角度一致/);
    await click(guest, /ガチャ/);
    await click(guest, "1枚引く");
    await guest.locator(".reveal[open]").waitFor();
    const originalModal = await guest.locator(".reveal").elementHandle();
    await guest.route(
      "**/draw",
      async (route) => {
        await sleep(600);
        await route.continue();
      },
      { times: 1 },
    );
    for (let n = 9; n >= 0; n--) {
      await guest
        .locator("dialog")
        .getByText(new RegExp("残り" + n + "回"))
        .waitFor();
      assert.ok(await originalModal.evaluate((d) => d.isConnected && d.open));
      if (n) await click(guest, "もう一回引く");
      if (n === 9) {
        await wait(guest, /抽選結果を確認中/);
        assert.ok(await originalModal.evaluate((d) => d.isConnected && d.open));
      }
    }
    await wait(guest, /上限に達しました/);
    assert.ok(
      await guest.getByRole("button", { name: "もう一回引く" }).isDisabled(),
    );
    await click(guest, "閉じる");
    const endState = await (
      await guest.request.get(base + "/api/games/" + restartedId + "/state")
    ).json();
    assert.equal(endState.me.draws, 10);
    assert.equal(endState.me.balance.re, 0);
    console.log("PASS: late join, slot, notice, market, 10 consecutive draws");
    await click(b, "ホーム");
    await click(b, /ビットスロット/);
    await click(b, "無料で回す");
    await wait(b, /初回無料の結果/);
    const freeState = await (
      await b.request.get(base + "/api/games/" + restartedId + "/state")
    ).json();
    const count = freeState.me.balance.im / 10000;
    assert.ok([6, 8].includes(count));
    await click(b, "ホーム");
    await click(b, /ガチャ/);
    await click(b, /100i円/);
    await click(b, "1枚引く");
    for (let n = 1; n <= count; n++) {
      await b
        .locator("dialog")
        .getByText(new RegExp("残り" + (10 - n) + "回"))
        .waitFor();
      if (n < count) await click(b, "もう一回引く");
    }
    await wait(b, /虚部の残高が不足/);
    assert.ok(
      await b.getByRole("button", { name: "もう一回引く" }).isDisabled(),
    );
    console.log(
      "PASS: repeat draws on imaginary axis stop before the cap when funds run out",
    );
    await click(b, "閉じる");
    await click(b, "ℂ Pay ホームへ戻る");
    await a
      .getByText("ペアチャレンジ", { exact: true })
      .first()
      .waitFor({ timeout: 65000 });
    await click(a, "ギフトQRで参加する");
    await click(a, "ギフトQRを見せる");
    await click(b, "ギフト");
    await click(b, "相手のQRを読む");
    await scanCode(b, await getCode(a));
    for (const p of [a, b]) {
      await p.locator("dialog.mail[open]").waitFor();
      await click(p, "封を開ける");
      await wait(p, /残高と手持ちに追加/);
      await p.waitForTimeout(1200);
      await p.screenshot({
        path: p === b ? ".local/letter.png" : ".local/letter-reduced.png",
      });
      await click(p, "閉じる");
    }
    await click(a, "届いた手紙を見る");
    await click(a, "手紙を開く");
    await click(a, "閉じる");
    await wait(guest, /達成！全員に配布済み/);
    await wait(guest, /さんがペア成立/);
    await guest.screenshot({ path: ".local/pair.png" });
    console.log("PASS X6: instant gift, team goal, letter and replay");
    await click(b, "カード");
    await b.locator(".skill-row").first().click();
    await wait(b, /マーケット手数料 20%/);
    await click(b, "マーケットに出品");
    await click(a, "ホーム");
    await click(a, /ショップ/);
    await wait(a, /れんさんの出品/);
    await click(a, /で即購入/);
    await wait(a, /れんさんから .*を受け取りました/);
    await click(a, "ホーム");
    await a.emulateMedia({ reducedMotion: "no-preference" });
    await click(a, /みんなのルーレット/);
    const re = a.getByLabel("1の実部", { exact: true });
    await re.waitFor({ timeout: 22000 });
    const loadRound = async () =>
      await (
        await a.request.get(base + "/api/games/" + restartedId + "/state")
      ).json();
    const startWheel = await loadRound();
    if ((startWheel.now - startWheel.room.start) % 60000 > 39000) {
      await re.waitFor({ state: "hidden", timeout: 8500 });
      await re.waitFor({ timeout: 22000 });
    }
    await wait(a, /締切まであと\d+秒/);
    await re.fill("5.123333");
    assert.equal(await re.inputValue(), "5.12");
    await re.fill("99999999");
    assert.equal(Number(await re.inputValue()), startWheel.me.balance.re / 100);
    await re.fill("5");
    const negativeI = a.getByLabel("−iの実部", { exact: true });
    await negativeI.fill("100");
    await wait(a, /払戻 −500i円/);
    await negativeI.fill("");
    await a.getByLabel("iの虚部", { exact: true }).fill("10");
    await click(a, /円を賭ける/);
    await wait(a, /あおいさん.*5円/);
    await a.screenshot({ path: ".local/wheel.png", fullPage: true });
    const disc = a.locator(".wheel-disc");
    await a
      .locator(".wheel-stage")
      .screenshot({ path: ".local/wheel-stage.png" });
    await a
      .locator(".wheel-stage")
      .getByText("回転中")
      .waitFor({ timeout: 50000 });
    const rotating = await loadRound();
    assert.equal(rotating.room.wheel.winner, undefined);
    assert.equal(rotating.room.landing.round, rotating.room.wheel.round);
    await a.locator(".wheel-stage").getByText(/^当選/).waitFor();
    const rotation = () =>
      disc.evaluate((el) => el.style.getPropertyValue("--turn"));
    const stopped = await rotation();
    const result = (await loadRound()).room.wheel.winner;
    assert.equal(result, rotating.room.landing.winner);
    assert.equal((parseFloat(stopped) + [1, 0, 3, 2][result] * 90) % 360, 0);
    await a.waitForTimeout(2700);
    assert.equal(await rotation(), stopped);
    console.log(
      "PASS W5 W6 market, stake clipping, prefetch, stable landing and history replay",
    );
  }
} catch (e) {
  for (const p of pages)
    console.log(
      (
        await p
          .locator("body")
          .innerText()
          .catch(() => "")
      )
        .replace(/[A-F0-9]{12}/g, "[code]")
        .slice(0, 500),
    );
  throw e;
} finally {
  await browser?.close();
  server.kill();
  db.kill();
}
