import Home from "../../page";
export const dynamic="force-dynamic";
export default function Page(){return <Home/>}
export async function generateMetadata({params}:{params:Promise<{q:string}>}){
  const {q}=await params;
  return {title:"Tìm “"+q+"” · AURA Music",description:"Tìm bài hát và nghệ sĩ cho từ khóa "+q+".",robots:{index:false}};
}
