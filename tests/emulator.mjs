import { initializeApp, deleteApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
if (
  !["127.0.0.1:8185", "127.0.0.1:8196"].includes(
    process.env.FIRESTORE_EMULATOR_HOST,
  )
)
  throw Error("Local emulator required");
const app = initializeApp({ projectId: "demo-cpay" });
const db = getFirestore(app);
try {
  const ref = db.collection("smoke").doc(randomUUID());
  await ref.create({ value: 1 });
  assert.equal((await ref.get()).get("value"), 1);
  await ref.delete();
  console.log("PASS: local Firestore create/read/delete");
} finally {
  await deleteApp(app);
}
