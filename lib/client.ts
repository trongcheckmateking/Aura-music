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
      ...(binary?{"X-Aura-Size":String(data.size)}:{}),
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
  if (!res.ok) throw Object.assign(new Error(result.error || "Đã xảy ra lỗi."),{status:res.status});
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
  // Hash chunks serially so a same-sized replacement cannot be spliced into a draft.
  const hash=async(b:ArrayBuffer)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b))).join(".");
  const chunks:string[]=[];
  for(let pos=0;pos<file.size;pos+=PART) {
    signal.throwIfAborted();
    chunks.push(await hash(await file.slice(pos,pos+PART).arrayBuffer()));
  }
  const key="aura:resume:"+await hash(new TextEncoder().encode(JSON.stringify([fields,chunks])).buffer);
  type Part={partNumber:number;etag:string};
  type Draft={id:string;uploadId:string;parts:Part[];moderation?:string;created:number;cover?:string};
  let draft:Draft|null=null;
  try{draft=JSON.parse(localStorage.getItem(key)||"null")}catch{}
  const forget=()=>{try{localStorage.removeItem(key)}catch{}};
  if(draft?.id && /^[0-9a-f-]{36}$/.test(draft.id)){
    try {
      const saved=await call<Draft>("upload/"+draft.id,"GET",undefined,signal);
      if(saved.moderation!=="draft"){forget();return {id:saved.id,status:"pending" as const}}
      if(saved.uploadId===draft.uploadId && saved.created>Date.now()-86400000)draft=saved;
      else {forget();draft=null}
    }catch(e){if((e as {status:number}).status!==404)throw e;forget();draft=null}
  }else draft=null;
  if(!draft)draft={...await call<Draft>("upload","POST",{...fields,bytes:file.size},signal),created:Date.now(),parts:[]};
  const persist=()=>{try{localStorage.setItem(key,JSON.stringify(draft))}catch{}};
  persist();
  const root="upload/"+draft.id;
  if(cover && !draft.cover)await call(root+"/cover","PUT",cover,signal);
  const parts:Part[]=[];
  for(let pos=0;pos<file.size;pos+=PART){
    const n=parts.length+1,chunk=file.slice(pos,pos+PART);
    let part=draft.parts.find(p=>p.partNumber===n);
    if(!part){
      const put=()=>call<Part>(root+"/"+n,"PUT",chunk,signal);
      try{part=await put()}catch(e){if(signal.aborted)throw e;part=await put()}
      draft.parts.push(part);persist();
    }
    parts.push(part);
    progress(Math.round((pos+chunk.size)/file.size*96));
  }
  const result=await call<{id:string;status:"pending"}>(root+"/publish","POST",{parts});
  forget();
  return result;
}
