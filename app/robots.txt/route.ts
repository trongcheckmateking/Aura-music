import {origin} from "@/server/seo";
export function GET(){
  return new Response("User-agent: *\nAllow: /\nDisallow: /api/review-audio/\nDisallow: /kiem-duyet\nDisallow: /quan-tri\nDisallow: /api/admin/\nSitemap: "+origin()+"/sitemap.xml\n",
    {headers:{"Content-Type":"text/plain; charset=utf-8"}});
}
