declare namespace Cloudflare {
  interface Env { AURA_ORIGIN?:string; AURA_DEMO?:string; DB: D1Database; BUCKET: R2Bucket }
}
