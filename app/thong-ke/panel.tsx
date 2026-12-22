"use client";
import {useLook} from "@/app/preferences";
import {useEffect,useState} from "react";
import {call} from "@/lib/client";
type Stats={tracks:{id:string;title:string;plays:number}[];days:{day:string;plays:number}[]};
export default function StatsPage(){
  const {t,look}=useLook();
  const [data,set]=useState<Stats>(),[error,fail]=useState("");
  useEffect(()=>{void call<Stats>("stats").then(set).catch(e=>fail(e.message))},[]);
  return <main className="aura-policy"><a href="/ca-nhan">{t("← Cá nhân")}</a><h1>{t("Thống kê nghệ sĩ")}</h1>
    <p>{t("Lượt nghe từ 30 giây. Thống kê theo giờ Việt Nam.")}</p>
    {error&&<p role="alert">{error}</p>}
    {data&&<><h2>{t("Theo bài")}</h2>{data.tracks.map(track=><p key={track.id}>{track.title} · {track.plays.toLocaleString(look.language)} {t("lượt")}</p>)}
    <h2>{t("90 ngày có lượt nghe gần nhất")}</h2>{data.days.length?data.days.map(d=><p key={d.day}>{d.day} · {d.plays.toLocaleString(look.language)} {t("lượt")}</p>):<p>{t("Chưa có lượt nghe.")}</p>}</>}
  </main>
}
