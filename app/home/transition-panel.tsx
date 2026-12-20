"use client";
import {useEffect,useState,type CSSProperties} from "react";
import {AudioLines,Moon} from "lucide-react";
import {Box} from "@/app/dialogs";
import {useText} from "@/app/preferences";
import {seconds} from "@/lib/client";
import type {Player} from "./use-player";

export function TransitionPanel({mix,close}:{mix:Player["mix"],close:()=>void}){
  const t=useText();
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{
    if(mix.sleep<=0)return;
    setNow(Date.now());
    const id=setInterval(()=>setNow(Date.now()),1000);
    return ()=>clearInterval(id);
  },[mix.sleep]);
  const left=Math.max(0,Math.ceil((mix.sleep-now)/1000));
  return <Box label={t("Chuyển bài và hẹn giờ")} close={close} variant="transitionPanel">
    <div className="between">
      <strong><AudioLines/>{t("Chồng âm")}</strong>
      <output>{mix.fade?mix.fade+" s":t("Tắt")}</output>
    </div>
    <input type="range" min={0} max={12} step={1} value={mix.fade}
      aria-label={t("Chồng âm")} aria-valuetext={mix.fade?mix.fade+" s":t("Tắt")}
      style={{"--pos":mix.fade/12*100+"%"} as CSSProperties}
      onChange={e=>mix.changeFade(Number(e.target.value))}/>
    <p className="muted">{t("Bài sau lớn dần khi bài trước nhỏ đi. Dùng khi phát theo thứ tự và trình duyệt hỗ trợ chỉnh âm lượng.")}</p>
    <div className="between">
      <strong><Moon/>{t("Hẹn giờ ngủ")}</strong>
      <output>{mix.sleep===-1?t("Hết bài"):mix.sleep?seconds(left):t("Tắt")}</output>
    </div>
    <div className="sleepOptions">
      {[15,30,60].map(m=><button key={m} className="btn soft compact" onClick={()=>mix.timer(m)}>{m} {t("phút")}</button>)}
      <button className="btn soft compact" aria-pressed={mix.sleep===-1} onClick={()=>mix.timer(-1)}>{t("Hết bài")}</button>
      <button className="btn soft compact" disabled={!mix.sleep} onClick={()=>mix.timer(0)}>{t("Hủy hẹn giờ")}</button>
    </div>
    <button className="btn mint" onClick={close}>{t("Quay lại")}</button>
  </Box>;
}
