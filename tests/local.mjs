import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { once } from "node:events";
import { createServer } from "node:net";

if (
  process.env.FIRESTORE_EMULATOR_HOST !== "127.0.0.1:8185" ||
  process.env.GCLOUD_PROJECT !== "demo-cpay" ||
  !process.env.CPAY_ADMIN_PASSWORD
)
  throw Error("Use local.cmd to launch");
const dir = resolve(".local/emulators");
for (const port of [8185, 3000]) {
  const check = createServer();
  check.listen(port, "127.0.0.1");
  await once(check, "listening");
  await new Promise((done) => check.close(done));
}
const java = spawn(
  resolve(dir, "jre/bin/java.exe"),
  [
    "-Duser.home=" + dir,
    "-Djava.io.tmpdir=" + dir,
    "-jar",
    resolve(dir, "firestore.jar"),
    "--host",
    "127.0.0.1",
    "--port",
    "8185",
    "--project_id",
    "demo-cpay",
    "--rules",
    resolve("firestore.rules"),
  ],
  { stdio: "inherit", cwd: dir, windowsHide: true },
);
let web;
const stop = () => {
  web?.kill();
  java.kill();
};
process.once("SIGINT", stop);
process.once("SIGTERM", stop);
try {
  for (let i = 0; ; i++) {
    if (i >= 90 || java.exitCode !== null)
      throw Error("Local database is unavailable");
    try {
      if ((await fetch("http://127.0.0.1:8185")).ok) break;
    } catch {}
    await wait(500);
  }
  web = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "dev",
      "--hostname",
      "127.0.0.1",
      "--port",
      "3000",
    ],
    { stdio: "inherit", windowsHide: true },
  );
  console.log("Local game manager: http://127.0.0.1:3000/admin");
  await Promise.race([once(web, "exit"), once(java, "exit")]);
} finally {
  stop();
}
