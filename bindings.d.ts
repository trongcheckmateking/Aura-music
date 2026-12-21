declare namespace Cloudflare {
  interface Env {
    YOUTUBE_API_KEY?:string;
    JAMENDO_CLIENT_ID?:string;
    AURA_YOUTUBE_SEARCHES_DAY?:string;
    AURA_JAMENDO_SEARCHES_DAY?:string;
    AURA_ADMIN_IDS?:string;
    AURA_RESERVED_BYTES?:string;
    AURA_CF_ACCOUNT_ID?:string;
    AURA_CF_ANALYTICS_TOKEN?:string;
    AURA_MODERATION_WEBHOOK?:string;
    AURA_LISTEN_BYTES_HOUR?:string;
    AURA_MODERATOR_IDS?:string;
    AURA_MODERATOR_EMAILS?:string;
    AURA_ORIGIN?:string;
    AURA_DEMO?:string;
    DB:D1Database;
    BUCKET:R2Bucket;
  }
}
