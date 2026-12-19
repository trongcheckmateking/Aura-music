export class Failure extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export function ensure(
  pass: unknown,
  msg = "Dữ liệu không hợp lệ.",
  status = 400,
): asserts pass {
  if (!pass) throw new Failure(msg, status);
}
export const types: Record<string, string> = {
  FLAC: "audio/flac",
  WAV: "audio/wav",
  MP3: "audio/mpeg",
};
export function tag(b: Uint8Array, pos = 0) {
  return String.fromCharCode(...b.slice(pos, pos + 4));
}
export function info(
  b: Uint8Array,
  format: string,
  size: number,
  duration: number,
) {
  const d = new DataView(b.buffer, b.byteOffset, b.length);
  const bad = "File âm thanh bị hỏng hoặc không đúng định dạng đã chọn.";
  ensure(b.length >= 44, bad);
  let bits = 0,
    rate = 0,
    channels = 0;
  if (format === "FLAC") {
    ensure(
      tag(b) === "fLaC" &&
        (b[4] & 127) === 0 &&
        (d.getUint32(4) & 0xffffff) === 34,
      bad,
    );
    rate = d.getUint32(18) >>> 12;
    bits = 1 + ((d.getUint16(20) >>> 4) & 31);
    channels = 1 + ((b[20] >>> 1) & 7);
    const frames = (b[21] & 15) * 4294967296 + d.getUint32(22);
    if (frames) duration = frames / rate;
  } else if (format === "WAV") {
    ensure(
      tag(b) === "RIFF" &&
        tag(b, 8) === "WAVE" &&
        d.getUint32(4, true) + 8 <= size,
      bad,
    );
    let bytesPerSec = 0;
    for (let i = 12; i + 8 <= b.length; ) {
      const n = d.getUint32(i + 4, true);
      if (tag(b, i) === "fmt " && i + 24 <= b.length && n >= 16) {
        ensure(
          [1, 65534].includes(d.getUint16(i + 8, true)),
          "Vui lòng dùng WAV PCM hoặc FLAC.",
        );
        if (d.getUint16(i + 8, true) === 65534)
          ensure(i + 48 <= b.length && d.getUint16(i + 32, true) === 1, bad);
        channels = d.getUint16(i + 10, true);
        rate = d.getUint32(i + 12, true);
        bits = d.getUint16(i + 22, true);
        bytesPerSec = d.getUint32(i + 16, true);
        ensure(bytesPerSec === (rate * channels * bits) / 8, bad);
      }
      if (tag(b, i) === "data") {
        ensure(i + 8 + n <= size && bytesPerSec > 0, bad);
        duration = n / bytesPerSec;
        break;
      }
      i += 8 + n + (n % 2);
    }
  } else {
    let i = 0;
    if (tag(b).slice(0, 3) === "ID3")
      i =
        10 +
        (((b[6] & 127) * 128 + (b[7] & 127)) * 128 + (b[8] & 127)) * 128 +
        (b[9] & 127);
    ensure(
      i + 4 <= b.length &&
        b[i] === 255 &&
        (b[i + 1] & 0xe6) === 0xe2 &&
        (b[i + 2] & 12) !== 12 &&
        b[i + 2] >> 4 !== 15,
      bad,
    );
  }
  if (format !== "MP3")
    ensure(
      rate >= 8000 &&
        rate <= 384000 &&
        bits >= 8 &&
        bits <= 32 &&
        channels >= 1 &&
        channels <= 8,
      bad,
    );
  ensure(
    Number.isFinite(duration) && duration > 0 && duration <= 7200,
    "Độ dài bài hát phải từ 1 giây đến 2 giờ.",
  );
  return {
    detail: rate
      ? bits + " bit / " + String(rate / 1000).replace(".", ",") + " kHz"
      : "",
    duration,
  };
}
export function byteRange(range: string | null, size: number) {
  if (!range) return { start: 0, end: size - 1 };
  const m = range.match(/^bytes=(\d*)-(\d*)$/i);
  if (!m || !(m[1] || m[2])) return null;
  const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2])),
    end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  return start <= end && start < size ? { start, end } : null;
}
