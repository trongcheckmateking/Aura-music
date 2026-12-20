// Billing units are decimal. Multipart chunks still use binary MiB.
export const ACCOUNT_BYTES=300_000_000;
export const FREE_BYTES=10_000_000_000;
export const WARNING_BYTES=8_000_000_000;
export const STOP_BYTES=9_500_000_000;
export const freeLimits={workers:100_000, classA:1_000_000, classB:10_000_000, reads:5_000_000, writes:100_000};
export type Quota={used:number; remaining:number; drafts:number; paused:boolean};
export type RequestCounts={api:number;listens:number;classA:number;classB:number};
export type ProviderCounts={workers:number;classA:number;classB:number;unknown:number;reads:number;writes:number};
export type Dashboard={
  intake:boolean; at:number; day:string; since:string;
  storage:{external:number;physical:number|null;files:number|null;scanned:number|null;
    used:number;reserved:number;paused:boolean;originals:number;drafts:number;opus:number;art:number;
    estimated:number;tracks:number;draftCount:number;unlinked:number};
  today:RequestCounts; month:RequestCounts;
  provider:ProviderCounts|null; analytics:"off"|"ready"|"error";
};
export function prettyBytes(bytes:number,locale="vi"){
  const [unit,divisor]=bytes>=1e9?["GB",1e9] as const:bytes>=1e6?["MB",1e6] as const:
    bytes>=1000?["kB",1000] as const:["B",1] as const;
  return (bytes/divisor).toLocaleString(locale,{maximumFractionDigits:3})+" "+unit;
}
