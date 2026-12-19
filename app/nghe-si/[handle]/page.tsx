import {details} from "@/server/seo";
import Home from "../../page";
export const dynamic="force-dynamic";
export default function Page(){return <Home/>}
export async function generateMetadata({params}:{params:Promise<{handle:string}>}){
  const {handle}=await params;
  return details("artist",handle);
}
