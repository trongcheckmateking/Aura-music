export type Profile = {
  handle: string;
  name: string;
  bio: string;
  avatar: string | null;
};
export type Song = {
  id: string;
  title: string;
  name: string;
  handle: string;
  avatar: string | null;
  genre: string;
  mood?: string;
  album?: string | null;
  opus_bytes?: number;
  bytes?: number;
  cover: string | null;
  lossless_verified?: number;
  format: string;
  detail: string;
  duration: number;
  source: string;
  published: number;
  credit?: string | null;
  licenseUrl?: string | null;
};
export type Account = {
  mediaStorage?:boolean;
  admin?:boolean;
  authenticated: boolean;
  profile: Profile | null;
  likes: string[];
  deleting?: boolean;
  suspended?: boolean;
  moderator?: boolean;
  blocked?: {handle: string; name: string}[];
};
export const normalize = (v: string) =>
  v
    .toLowerCase()
    .replace(/đ/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
export const moods=["Thư giãn","Vui vẻ","Tập trung","Buồn","Năng lượng","Khác"];
export const genres = [
  "V-pop", "Rap Việt", "Trữ tình", "Bolero", "Dân gian",
  "Lo-fi",
  "Indie",
  "Pop",
  "R&B",
  "Electronic",
  "Hip-hop",
  "Rock",
  "Jazz",
  "Acoustic",
  "Ambient",
  "Khác",
];
export const originals: Song[] = [
  ["Gió qua đồi", "Gác Mây", "gacmay", "Lo-fi", 38],
  ["Sau cơn mưa", "Lâm An", "laman", "Lo-fi", 41],
  ["Dưới làn nước", "Hạ Vy", "havy", "Ambient", 44],
  ["Tần số tím", "Nami", "nami", "Electronic", 28],
  ["Hoàng hôn xa", "Minh Vũ", "minhvu", "Indie", 35],
  ["Ngày xanh", "Gác Mây", "gacmay", "Pop", 32],
  ["Chuyển động", "Rin Đỗ", "rindo", "Hip-hop", 32],
  ["Sương sớm", "Hạ Vy", "havy", "Ambient", 47],
  ["Thành phố trên mây", "Nami", "nami", "Electronic", 30],
].map(([title, name, handle, genre, duration], i) => {
  const flac = [0, 2, 7].includes(i),
    format = flac ? "FLAC" : "MP3";
  return {
    id: "aura-" + i,
    title: String(title),
    name: String(name),
    handle: String(handle),
    genre: String(genre),
    mood:moods[[0,3,2,4,0,1,4,2,1][i]],
    duration: Number(duration),
    format,
    detail: flac ? "16 bit / 44,1 kHz" : "320 kbps",
    source: "/music/t" + i + "." + format.toLowerCase(),
    cover: "/music/cover-" + i + ".webp",
    avatar: null,
    published: 0,
  };
});
export const verified = (s: Song) => s.lossless_verified === 1 && ["FLAC","WAV"].includes(s.format);
export const formatLabel = (s: Song) => ["FLAC","WAV"].includes(s.format) && !verified(s)
  ? s.format + " (chưa xác minh)" : s.format;
export const PART = 5 * 1024 * 1024;
export {ACCOUNT_BYTES as MAX} from "./capacity.ts";
export const blankAccount: Account = {
  authenticated: false,
  profile: null,
  likes: [],
};
export const coverFor = (s: Song) =>
  s.cover || "/music/cover-" + (parseInt(s.id.slice(0, 4), 16) % 9) + ".webp";
