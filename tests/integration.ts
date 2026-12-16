import { deletion } from "./delete.integration";
import { social } from "./social.integration";
import { playgrounds } from "./playgrounds.integration";
import { limits } from "./limits.integration";
import { boundaries } from "./boundaries.integration";
import { play } from "./play.integration";
import { rooms } from "./room.integration";
import { deleteApp, getApps } from "firebase-admin/app";
async function run() {
  try {
    if (process.argv[4] === "limits") return await limits();
    await deletion();
    await social();
    await rooms();
    await play();
    await boundaries();
    await limits();
    await playgrounds();
  } finally {
    await Promise.all(getApps().map((a) => deleteApp(a)));
  }
}
export default run;
