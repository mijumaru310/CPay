import assert from "node:assert/strict";
import { action } from "../src/lib/firebase/actions";
import {
  create,
  join,
  manage,
  roomRef,
  state,
  token,
} from "../src/lib/firebase/store";
import { op } from "./room.integration";
import { yen } from "../src/lib/complex";

export async function limits() {
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, "127.0.0.1:8196");
  const { id } = await create(op());
  const a = token(),
    b = token();
  await join(id, a, { ...op(), nickname: "Seller" });
  await join(id, b, { ...op(), nickname: "Buyer" });
  await manage(id, "start", op());
  const ref = roomRef(id).collection("players");
  const me = async (pid: string) => (await state(id, pid)).me!;
  const itemId = (await me(a)).cards[0].id;
  const { code } = await action(id, a, "list", { ...op(), itemId });
  const buy = () => action(id, b, "buy", { ...op(), code });
  await ref.doc(a).update({ trades: 15 });
  await assert.rejects(buy(), /取引上限/);
  await ref.doc(a).update({ trades: 14 });
  await ref.doc(b).update({ trades: 15 });
  await assert.rejects(buy(), /取引上限/);
  await ref.doc(b).update({ trades: 14, balance: yen(0, -1) });
  await assert.rejects(buy(), /実部/);
  await assert.rejects(action(id, b, "draw", { ...op(), axis: "im" }), /虚部/);
  await ref.doc(b).update({ balance: yen(1000) });
  const modified = { ...op(), code, price: 0, pid: a, now: 0, trades: 0 };
  await action(id, b, "buy", modified);
  assert.equal((await me(a)).trades, 15);
  assert.equal((await me(b)).trades, 15);
  assert.deepEqual((await me(b)).balance, yen(952.5));
  assert.deepEqual((await me(a)).balance, yen(1050));
  await assert.rejects(action(id, a, "use", { ...op(), itemId }), /所持/);
  await assert.rejects(buy(), /成立済み/);
  await assert.rejects(action(id, b, "list", { ...op(), itemId }), /取引上限/);
  console.log(
    "PASS: trade limits, insufficient funds, ignored client fields, ownership",
  );
}
