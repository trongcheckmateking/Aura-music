import { env } from "cloudflare:workers";
import { api } from "../../../server/api";
export const dynamic = "force-dynamic";
async function handler(request: Request) {
  return api(request, env);
}
export {
  handler as GET,
  handler as HEAD,
  handler as POST,
  handler as PATCH,
  handler as PUT,
  handler as DELETE,
};
