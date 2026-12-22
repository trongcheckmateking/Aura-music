import {details} from "@/server/seo";
import Home from "../../page";
export const dynamic="force-dynamic";
export default function Page(){return <Home/>}
export async function generateMetadata({params}:{params:Promise<{id:string}>}){
  const {id}=await params;
  return details("song",id);
}
