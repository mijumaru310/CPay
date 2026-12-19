import { action, lookup } from "../src/lib/firebase/actions";
import {
  create,
  join,
  state,
  manage,
  token,
  roomRef,
  type Input,
} from "../src/lib/firebase/store";
import { op } from "./room.integration";
import assert from "node:assert/strict";
export async function play() {
  const { id } = await create(op());
  const users = [token(), token(), token()];
  const [a, b, d] = users;
  for (const u of users)
    await join(id, u, { ...op(), nickname: u.slice(0, 8) });
  const act = (pid: string, kind: string, body: Partial<Input> = {}) =>
    action(id, pid, kind, { ...op(), ...body });
  const get = async (pid = a) => (await state(id, pid)).me!;
  await assert.rejects(act(a, "shop", { skillId: "reverse" }));
  await roomRef(id).update({
    "config.arcade": null,
    "config.version": "0.7.0",
    "config.skillMaster": false,
  });
  await manage(id, "start", op());
  const p = await get(),
    itemId = p.cards[2].id;
  await act(a, "shop", { skillId: "real_bonus" });
  assert.equal((await get()).balance.re, 82000);
  await assert.rejects(act(a, "shop", { skillId: "euler" }));
  const consumeCard = () => act(a, "use", { itemId: p.cards[1].id });
  const one = async (arr: Promise<unknown>[]) =>
    assert.equal(
      (await Promise.allSettled(arr)).filter((x) => x.status === "fulfilled")
        .length,
      1,
    );
  await one([consumeCard(), consumeCard()]);
  await act(a, "emergency");
  await assert.rejects(act(a, "emergency"));
  const same = op();
  assert.deepEqual(
    await act(a, "draw", { ...same, axis: "re" }),
    await act(a, "draw", { ...same, axis: "re" }),
  );
  assert.equal((await get()).draws, 1);
  const { code } = await act(a, "list", { itemId });
  await assert.rejects(act(a, "use", { itemId }));
  assert.deepEqual(
    (await get()).history.flatMap((e) => (e.usedSkill ? [e.usedSkill] : [])),
    ["reverse"],
  );
  await assert.rejects(act(a, "list", { itemId }));
  await assert.rejects(act(a, "buy", { code }));
  assert.equal((await lookup(id, b, code)).skill, "real_bonus");
  await one([act(b, "buy", { code }), act(d, "buy", { code })]);
  assert.equal((await get()).balance.re, 88000);
  const buyer = (await get(b)).trades ? b : d;
  assert.equal((await get(buyer)).balance.re, 84000);
  await assert.rejects(act(buyer, "buy", { code }));
  await one([act(a, "claim", { index: 0 }), act(a, "claim", { index: 0 })]);
  await assert.rejects(act(a, "claim", { index: 1 }));
  const invite = await act(a, "invite");
  await assert.rejects(act(a, "request", invite));
  await act(buyer, "request", { code: invite.code });
  await act(a, "approve", { code: invite.code });
  assert.equal((await get()).friends[buyer].traded, false);
  const sell = await act(buyer, "list", { itemId });
  await act(a, "buy", { code: sell.code });
  assert.equal((await get()).friends[buyer].traded, true);
  const listed = await act(a, "list", { itemId });
  const old = await get();
  await act(a, "bankruptcy", { expectedRevision: old.rev });
  const reset = await get();
  assert.equal(reset.cards.length, 2);
  assert.equal(reset.balance.re, 100000);
  assert.equal(reset.draws, 0);
  assert.equal(reset.trades, 0);
  assert.deepEqual(reset.bought, {});
  assert.deepEqual(reset.claims, old.claims);
  assert.equal(reset.resets, 1);
  assert.deepEqual(reset.history.slice(1), old.history);
  assert.deepEqual(reset.friends, old.friends);
  assert.equal(reset.rescues, 0);
  await assert.rejects(act(b, "buy", { code: listed.code }));
  await one([
    act(a, "bankruptcy", { expectedRevision: reset.rev }),
    act(a, "bankruptcy", { expectedRevision: reset.rev }),
  ]);
  await assert.rejects(
    act(a, "bankruptcy", { expectedRevision: (await get()).rev }),
  );
  const logs = await roomRef(id)
    .collection("transactions")
    .where("actorIds", "array-contains", a)
    .orderBy("at", "desc")
    .get();
  assert.equal(logs.size, (await get()).history.length);
  for (const log of logs.docs) {
    const row = log.data();
    const receipt = await roomRef(id)
      .collection("operationReceipts")
      .doc(
        (await import("../src/lib/firebase/store")).hash(
          row.actorIds[0] + ":" + row.opId,
        ),
      )
      .get();
    assert.ok(receipt.exists);
    assert.equal(JSON.stringify(row).includes("cpay_admin"), false);
  }
  const room = (await state(id, a)).room;
  const timedShop = (delta: number) =>
    action(
      id,
      a,
      "shop",
      { ...op(), skillId: "reverse" },
      () => room.end + delta,
    );
  await timedShop(-1);
  for (const delta of [0, 1])
    await assert.rejects(timedShop(delta), /開催時間外/);
  await manage(id, "finish", op());
  await assert.rejects(act(a, "draw", { axis: "re" }));
  const final = await state(id, a, true);
  assert.equal(final.preview?.sales, 2);
  assert.deepEqual(
    final.preview?.rows.find((p) => p.name === a.slice(0, 8))?.balance,
    (await get()).balance,
  );
  assert.equal((await state(id, a)).room.published, null);
  await manage(id, "publish", op());
  for (const index of [1, 2, 3])
    await manage(id, "advance", { ...op(), index });
  assert.deepEqual((await state(id, a)).room.published, final.preview);
  console.log(
    "PASS: shop, QR contention, claims, usage, friend, draw, bankruptcy, ledger, results",
  );
}
