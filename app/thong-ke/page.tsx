"use client";
import {useEffect,useState} from "react";
import {call} from "@/lib/client";
type Stats={tracks:{id:string;title:string;plays:number}[];days:{day:string;plays:number}[]};
export default function StatsPage(){
  const [data,set]=useState<Stats>(),[error,fail]=useState("");
  useEffect(()=>{void call<Stats>("stats").then(set).catch(e=>fail(e.message))},[]);
  return <main className="aura-policy"><a href="/#personal">← Cá nhân</a><h1>Thống kê nghệ sĩ</h1>
    <p>Lượt nghe từ 30 giây. Thống kê theo giờ Việt Nam.</p>
    {error&&<p role="alert">{error}</p>}
    {data&&<><h2>Theo bài</h2>{data.tracks.map(t=><p key={t.id}>{t.title} · {t.plays.toLocaleString("vi-VN")} lượt</p>)}
    <h2>90 ngày có lượt nghe gần nhất</h2>{data.days.length?data.days.map(d=><p key={d.day}>{d.day} · {d.plays.toLocaleString("vi-VN")} lượt</p>):<p>Chưa có lượt nghe.</p>}</>}
  </main>
}
