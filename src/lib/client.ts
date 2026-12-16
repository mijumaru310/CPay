export class RequestError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export async function request<T>(
  path: string,
  body?: object,
  timeout = 10000,
): Promise<T> {
  const response = await fetch("/api/" + path, {
    cache: "no-store",
    signal: AbortSignal.timeout(timeout),
    ...(body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
  });
  const data = await response.json();
  if (!response.ok) throw new RequestError(data.message, response.status);
  return data;
}
export const message = (e: unknown) =>
  e instanceof RequestError ? e.message : "通信を確認しています";
export const jst = (time: number) =>
  new Date(time).toLocaleString("ja-JP", {
    timeZone: "Asia/Tokyo",
    hour12: false,
  });
export const roomPath = (id: string) => "/g/" + id;
