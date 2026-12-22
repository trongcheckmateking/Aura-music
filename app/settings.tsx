"use client";

import {Check,Globe2,Palette,RotateCcw,Type,AudioLines} from "lucide-react";
import {languages,fonts,presets,palette,defaultLook,type Appearance} from "@/lib/appearance";
import {useLook} from "./preferences";
import {Box} from "./dialogs";
import {ThemeToggle,setTheme} from "./theme-toggle";

export function Settings({close,cover,title}:{close:()=>void;cover:string;title:string}){
  const {look,update,t}=useLook();
  const names={inter:"Inter",roboto:"Roboto",times:"Times New Roman",system:t("Hệ thống")};
  const custom=!presets.some(([color])=>color===look.color);
  return <Box label={t("Cài đặt")} variant="lookSettings" close={close}>
    <div className="lookSample">
      <img src={cover} alt=""/>
      <div><small>{t("Giao diện")}</small><strong>{title}</strong></div>
      <AudioLines aria-hidden/>
    </div>
    <label className="lookRow">
      <Globe2 aria-hidden/><span>{t("Ngôn ngữ")}</span>
      <select aria-label={t("Ngôn ngữ")} value={look.language}
        onChange={e=>update({language:e.target.value as Appearance["language"]})}>
        {Object.entries(languages).map(([id,name])=><option key={id} value={id} lang={id}>{name}</option>)}
      </select>
    </label>
    <label className="lookRow">
      <Type aria-hidden/><span>{t("Phông chữ")}</span>
      <select aria-label={t("Phông chữ")} value={look.font}
        onChange={e=>update({font:e.target.value as Appearance["font"]})}>
        {fonts.map(id=><option key={id} value={id}>{names[id]}</option>)}
      </select>
    </label>
    <div className="lookRow"><Palette aria-hidden/><span>{t("Nền sáng hoặc tối")}</span><ThemeToggle/></div>
    <fieldset className="swatches">
      <legend>{t("Màu chủ đạo")}</legend>
      <div>{presets.map(([color,label])=><button key={color} type="button"
        style={{backgroundColor:color,color:palette(color).ink}}
        title={t(label)} aria-label={t(label)} aria-pressed={look.color===color}
        onClick={()=>update({color})}>{look.color===color&&<Check aria-hidden/>}</button>)}</div>
    </fieldset>
    <label className="customColor">
      <span className="wheel" style={custom?{background:look.color,color:palette(look.color).ink}:undefined}>
        {custom&&<Check aria-hidden/>}
        <input type="color" aria-label={t("Màu tùy chọn")} value={look.color} onChange={e=>update({color:e.target.value})}/>
      </span>
      {t("Màu tùy chọn")}<code>{look.color.toUpperCase()}</code>
    </label>
    <button className="btn soft resetLook" onClick={()=>{update(defaultLook);setTheme(false)}}><RotateCcw/>{t("Khôi phục mặc định")}</button>
  </Box>;
}
