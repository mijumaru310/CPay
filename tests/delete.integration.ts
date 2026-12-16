import assert from "node:assert/strict";
import {
  create,
  manage,
  join,
  state,
  db,
  hash,
  roomRef,
  token,
} from "../src/lib/firebase/store";
import { action } from "../src/lib/firebase/actions";
import { deleteRoom } from "../src/lib/firebase/delete-room";
import { op } from "./room.integration";
export async function deletion() {
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, "127.0.0.1:8196");
  const pid = token();
  const auth = async (id: string) => {
    const r = (await roomRef(id).get()).data()!;
    return {
      created: r.created,
      status: r.status,
      published: !!r.published,
      count: r.count,
      next: r.next,
      confirmId: id.slice(-4),
    };
  };
  const body = op(),
    { id } = await create(body),
    ref = roomRef(id);
  const initial = await auth(id);
  await assert.rejects(deleteRoom(id, { ...initial, confirmId: "" }));
  await join(id, pid, { ...op(), nickname: "テスト" });
  await assert.rejects(deleteRoom(id, initial));
  await manage(id, "start", op());
  await assert.rejects(deleteRoom(id, await auth(id)), /開催中/);
  await action(id, pid, "claim", { ...op(), index: 0 });
  await action(id, pid, "invite", op());
  await ref
    .collection("extra")
    .doc("test")
    .collection("nested")
    .doc("deep")
    .set({ x: true });
  await manage(id, "finish", op());
  const before = await auth(id);
  await manage(id, "publish", op());
  await assert.rejects(deleteRoom(id, before));
  const { id: child } = await manage(id, "restart", op());
  const confirmation = await auth(id);
  const created = db().doc("adminReceipts/" + hash(body.opId));
  assert.ok((await created.get()).exists);
  await deleteRoom(id, confirmation);
  await deleteRoom(id, confirmation);
  assert.ok(!(await created.get()).exists);
  assert.ok(!(await ref.get()).exists);
  assert.equal((await ref.listCollections()).length, 0);
  assert.ok(
    !(
      await ref
        .collection("extra")
        .doc("test")
        .collection("nested")
        .doc("deep")
        .get()
    ).exists,
  );
  await assert.rejects(state(id, pid));
  assert.equal((await state(child, pid)).me?.name, "テスト");
  await manage(child, "start", op());
  const { id: next } = await manage(child, "restart", op());
  const frozen = await auth(next);
  await roomRef(next).update({ deleting: true });
  await assert.rejects(manage(next, "start", op()));
  await assert.rejects(join(next, token(), { ...op(), nickname: "追加" }));
  await deleteRoom(next, frozen);
  assert.equal((await state(child, pid)).room.next, "");
  assert.equal(
    (
      await roomRef(child)
        .collection("operationReceipts")
        .where("result.id", "==", next)
        .get()
    ).size,
    0,
  );
  await deleteRoom(child, await auth(child));
  assert.ok(!(await roomRef(child).get()).exists);
  console.log(
    "PASS: hard delete, children, receipts, restart links, retries, running and stale guards",
  );
}
