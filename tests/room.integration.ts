import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  db,
  create,
  join,
  state,
  manage,
  authorize,
  login,
  token,
  once,
  Failure,
} from "../src/lib/firebase/store";
export const op = () => ({ opId: randomUUID() });
export async function rooms() {
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, "127.0.0.1:8196");
  const password = token();
  process.env.CPAY_ADMIN_PASSWORD = password;
  await assert.rejects(authorize(""));
  await assert.rejects(login("wrong"));
  const key = await login(password),
    session = await authorize(key);
  await session.update({ until: 1 });
  await assert.rejects(authorize(key));
  const ref = db().collection("test").doc();
  const value = ref.collection("test").doc();
  const input = op();

  const transaction = () =>
    once(ref, input, "debit", async (tx) => {
      const marker = randomUUID();
      tx.create(value, { n: 1, marker });
      return { marker };
    });
  const results = await Promise.all(Array.from({ length: 10 }, transaction));
  assert.equal(results.length, 10);
  assert.ok(results.every((r) => r.marker === results[0].marker));
  assert.equal((await value.get()).get("marker"), results[0].marker);
  await assert.rejects(
    once(ref, { ...input, index: 2 }, "debit", async () => ({})),
    (e) => e instanceof Failure && e.status === 409,
  );
  const abort = ref.collection("test").doc();
  await assert.rejects(
    once(abort, op(), "fail", async (tx) => {
      tx.update(value, { n: 2 });
      throw Error("abort");
    }),
  );
  assert.equal((await value.get()).get("n"), 1);
  assert.equal((await abort.get()).exists, false);
  const { id } = await create(op()),
    a = token(),
    b = token();
  const enter = (pid: string, nickname: string, gid = id) =>
    join(gid, pid, { ...op(), nickname });
  await Promise.all([enter(a, "Ａ"), enter(a, "Ａ")]);
  await assert.rejects(enter(b, "A"));
  await enter(b, "B");
  const other = await create(op());
  await enter(b, "A", other.id);
  const waiting = await state(id, a);
  assert.equal(waiting.room.count, 2);
  assert.equal(waiting.me?.cards.length, 3);
  assert.equal(waiting.me?.balance.re, 100000);
  await manage(id, "start", op());
  const running = await state(id, a);
  assert.equal(running.me?.shop.length, 7);
  assert.notDeepEqual(running.me?.shop, (await state(id, b)).me?.shop);
  await assert.rejects(manage(id, "start", op()));
  await new Promise((resolve) => setTimeout(resolve, 15));
  const late = token();
  await Promise.all([enter(late, "C"), enter(late, "C")]);
  const joined = await state(id, late);
  assert.equal(joined.room.count, 3);
  assert.equal(joined.room.end, running.room.end);
  assert.equal(joined.me?.shop.length, 7);
  assert.notDeepEqual(joined.me?.shop, running.me?.shop);
  await assert.rejects(enter(token(), "C"));
  await Promise.all([manage(id, "finish", op()), manage(id, "finish", op())]);
  assert.equal((await state(id, a)).room.published, null);
  const early = await state(
    id,
    a,
    true,
    running.room.start,
    joined.me!.joinedAt,
  );
  assert.equal(early.preview?.rows.length, 2);
  await manage(id, "publish", op());
  const monitor = await state(id, "", "display");
  assert.equal(monitor.room.stage, 1);
  assert.equal(monitor.players, undefined);
  const first = await state(id, a);
  assert.equal(first.room.published, null);
  assert.equal(first.award?.winners, "該当なし");
  const attempt = { ...op(), index: 1 };
  await Promise.all([
    manage(id, "advance", attempt),
    manage(id, "advance", attempt),
  ]);
  await assert.rejects(manage(id, "advance", { ...op(), index: 1 }));
  assert.equal((await state(id, b)).award?.stage, 2);
  await manage(id, "advance", { ...op(), index: 2 });
  const skills = await state(id, b);
  assert.equal(skills.award?.title, "スキルマスター賞");
  assert.equal(skills.award?.winners, "該当なし");
  assert.equal(skills.room.published, null);
  await manage(id, "advance", { ...op(), index: 3 });
  const top = await state(id, b);
  assert.equal(top.award?.winners.split("・").length, 3);
  assert.equal(top.room.published, null);
  await manage(id, "advance", { ...op(), index: 4 });
  await assert.rejects(manage(id, "advance", { ...op(), index: 5 }));
  assert.deepEqual(
    (await state(id, b)).room.published?.rows.map((p) => p.rank),
    [1, 1, 1],
  );
  const next = await manage(id, "restart", op());
  assert.equal((await manage(id, "restart", op())).id, next.id);
  assert.equal((await state(next.id, a)).me?.name, "A");
  assert.equal((await state(next.id, a)).room.status, "WAITING");
  const short = await create({ ...op(), seconds: 1 });
  await manage(short.id, "start", op());
  await new Promise((resolve) => setTimeout(resolve, 1050));
  await assert.rejects(enter(token(), "D", short.id));
  assert.equal((await state(short.id, a)).room.status, "FINISHED");
  console.log(
    "PASS: authentication, idempotency, rollback, isolation, concurrent join/finish, restart, expiry",
  );
}
