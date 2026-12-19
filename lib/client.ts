import { type Song, type Profile, PART, MAX } from "./music";
export const seconds = (t: number) =>
  Number.isFinite(t)
    ? Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0")
    : "0:00";
export async function call<T = any>(
  path: string,
  method = "GET",
  data?: any,
  signal?: AbortSignal,
): Promise<T> {
  const binary = data instanceof Blob;
  const opt: RequestInit = {
    method,
    signal,
    cache: path.startsWith("catalog?") && !/saved=|liked=/.test(path) ? "default" : "no-store",
    headers: {
      "X-Aura": "1",
      ...(data
        ? {
            "Content-Type": binary
              ? "application/octet-stream"
              : "application/json",
          }
        : {}),
    },
    body: data ? (binary ? data : JSON.stringify(data)) : undefined,
  };
  const res = await fetch("/api/" + path, opt);
  if (!(res.headers.get("content-type") || "").includes("application/json"))
    throw new Error("Không kết nối được với AURA. Hãy tải lại trang.");
  const result: any = await res.json();
  if (!res.ok) throw new Error(result.error || "Đã xảy ra lỗi.");
  return result;
}
export type Feed = { songs: Song[]; person: Profile | null; more: boolean; after?:string|null };
export async function imageFile(file: File) {
  if (
    file.size > 12 * 1024 * 1024 ||
    !["image/jpeg", "image/png", "image/webp"].includes(file.type)
  )
    throw new Error("Chọn ảnh JPG, PNG hoặc WebP không quá 12 MB.");
  const img = await createImageBitmap(file).catch(() => {
    throw new Error("Không đọc được ảnh.");
  });
  const size = Math.min(img.width, img.height),
    canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.min(800, size);
  canvas
    .getContext("2d")!
    .drawImage(
      img,
      (img.width - size) / 2,
      (img.height - size) / 2,
      size,
      size,
      0,
      0,
      canvas.width,
      canvas.height,
    );
  img.close();
  const blob = await new Promise<Blob | null>((r) =>
    canvas.toBlob(r, "image/webp", 0.88),
  );
  if (!blob || blob.type !== "image/webp")
    throw new Error(
      "Hãy thử trình duyệt có hỗ trợ lưu WebP, chẳng hạn Chrome.",
    );
  return blob;
}
export async function inspect(file: File) {
  const format = file.name.split(".").pop()?.toUpperCase() || "";
  if (!["FLAC", "WAV", "MP3"].includes(format) || file.size > MAX)
    throw new Error("Chọn nhạc FLAC, WAV hoặc MP3 tối đa 300 MB.");
  const media = new Audio(),
    url = URL.createObjectURL(file);
  try {
    const duration = await new Promise<number>((ok, fail) => {
      const h = setTimeout(
        () => fail(new Error("Không đọc được thời lượng.")),
        18000,
      );
      media.onloadedmetadata = () => {
        clearTimeout(h);
        ok(media.duration);
      };
      media.onerror = () => {
        clearTimeout(h);
        fail(new Error("Tệp lỗi hoặc trình duyệt không hỗ trợ định dạng này."));
      };
      media.preload = "metadata";
      media.src = url;
    });
    if (!isFinite(duration) || duration < 1 || duration > 7200)
      throw new Error("Chọn bài dài từ 1 giây đến 2 giờ.");
    return { format, duration };
  } finally {
    media.removeAttribute("src");
    URL.revokeObjectURL(url);
  }
}
export async function uploadSong(
  file: File,
  cover: Blob | null,
  fields: Record<string, any>,
  progress: (n: number) => void,
  signal: AbortSignal,
) {
  const { id } = await call(
    "upload",
    "POST",
    { ...fields, bytes: file.size },
    signal,
  );
  let publishing = false;
  try {
    const parts: { partNumber: number; etag: string }[] = [];
    if (cover) await call("upload/" + id + "/cover", "PUT", cover, signal);
    for (let offset = 0; offset < file.size; offset += PART) {
      const chunk = file.slice(offset, offset + PART);
      const path: string = "upload/" + id + "/" + (parts.length + 1);
      let part;
      try {
        part = await call(path, "PUT", chunk, signal);
      } catch (e) {
        if (signal.aborted) throw e;
        part = await call(path, "PUT", chunk, signal);
      }
      parts.push(part);
      progress(Math.round(((offset + chunk.size) / file.size) * 96));
    }
    publishing = true;
    return await call<{id:string; status:"pending"}>("upload/" + id + "/publish", "POST", { parts });
  } catch (e) {
    if (!publishing) await call("upload/" + id, "DELETE").catch(() => {});
    else {
      const check = await call<{id:string; moderation:string}[]>("submissions").catch(() => null);
      if (check?.some((track) => track.id === id && track.moderation !== "draft")) return {id, status:"pending" as const};
    }
    throw e;
  }
}
