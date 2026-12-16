import { notFound } from "next/navigation";
import DebugPanel from "./panel";
export default function Debug() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <DebugPanel />;
}
