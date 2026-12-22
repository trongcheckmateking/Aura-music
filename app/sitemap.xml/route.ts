import {env} from "cloudflare:workers";
import {origin} from "@/server/seo";
import {linkFor} from "@/lib/routes";
export const dynamic="force-dynamic";
export async function GET(){
  const db=env.DB;
  const paths=["/","/tat-ca","/dieu-khoan","/rieng-tu","/cai-dat","/ban-quyen"];
  const rows=await db.prepare(`SELECT 'song/'||s.id route FROM songs s JOIN artists a ON a.uid=s.owner
    WHERE s.moderation IN ('legacy','approved') AND s.published IS NOT NULL AND a.suspended IS NULL AND a.deleting IS NULL
    UNION ALL SELECT '@'||handle FROM artists WHERE suspended IS NULL AND deleting IS NULL ORDER BY route LIMIT 49994`).all<{route:string}>();
  for(const row of rows.results)paths.push(linkFor(row.route));
  const root=origin();
  return new Response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+
    paths.map(path=>"<url><loc>"+root+path+"</loc></url>").join("")+"</urlset>",
    {headers:{"Content-Type":"application/xml; charset=utf-8","Cache-Control":"public, max-age=30, s-maxage=60"}});
}
