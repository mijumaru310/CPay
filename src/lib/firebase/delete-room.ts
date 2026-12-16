import { check, db, roomRef } from "./store";
import type { Room } from "../game/model";

type Confirmation = {
  confirmId?: unknown;
  created?: unknown;
  count?: unknown;
  status?: unknown;
  published?: unknown;
  next?: unknown;
};

export async function deleteRoom(id: string, input: Confirmation) {
  const ref = roomRef(id),
    store = db();
  check(
    input?.confirmId === id.slice(-4),
    "試合IDの末尾4文字を確認してください",
    400,
  );
  const found = await store.runTransaction(async (tx) => {
    const room = (await tx.get(ref)).data() as Room | undefined;
    if (!room) return false;
    check(
      room.status === "WAITING" || room.status === "FINISHED",
      "開催中の試合は終了してから削除してください",
    );
    if (!room.deleting) {
      check(
        room.created === input.created &&
          room.count === input.count &&
          room.status === input.status &&
          !!room.published === input.published &&
          room.next === input.next,
        "試合の状態が変わりました。もう一度確認してください",
      );
      tx.update(ref, { deleting: true });
    }
    return true;
  });
  if (!found) return { deleted: true };

  // Keep the locked root visible for a retry even if a child deletion fails.
  for (const collection of await ref.listCollections()) {
    await store.recursiveDelete(collection);
  }
  check(
    !(await ref.listCollections()).length,
    "削除が完了していません。再度削除してください",
    503,
  );
  await store.runTransaction(async (tx) => {
    const root = await tx.get(ref);
    if (!root.exists) return;
    check(root.get("deleting") === true, "削除状態を確認してください");
    const created = await tx.get(
      store.collection("adminReceipts").where("result.id", "==", id),
    );
    const parents = await tx.get(
      store.collection("games").where("next", "==", id),
    );
    const restarts = await Promise.all(
      parents.docs.map((p) =>
        tx.get(
          p.ref.collection("operationReceipts").where("result.id", "==", id),
        ),
      ),
    );
    for (const receipt of created.docs) tx.delete(receipt.ref);
    for (const receipts of restarts)
      for (const receipt of receipts.docs) tx.delete(receipt.ref);
    for (const parent of parents.docs) tx.update(parent.ref, { next: "" });
    tx.delete(ref);
  });
  return { deleted: true };
}
