"use client";
import {useEffect, useRef, useState} from "react";

// Stream through the analyser, never decode an entire 300 MB submission in memory.
export function Spectrum({id,title}:{id:string;title:string}) {
  const player=useRef<HTMLAudioElement>(null), canvas=useRef<HTMLCanvasElement>(null);
  const graph=useRef<{ctx:AudioContext; analyser:AnalyserNode}|null>(null);
  const timer=useRef<number|undefined>(undefined);
  const [status,setStatus]=useState("");
  const stop=()=>window.clearInterval(timer.current);
  useEffect(()=>()=>{stop(); void graph.current?.ctx.close()},[]);
  async function analyse(){
    const media=player.current!;
    try{
      if(!graph.current){
        const ctx=new AudioContext(), analyser=ctx.createAnalyser();
        analyser.fftSize=8192;
        analyser.smoothingTimeConstant=0.2;
        ctx.createMediaElementSource(media).connect(analyser).connect(ctx.destination);
        graph.current={ctx,analyser};
      }
      const {ctx,analyser}=graph.current;
      await ctx.resume();
      await media.play();
      if(!canvas.current) return;
      const c=canvas.current.getContext("2d")!;
      const bins=new Uint8Array(analyser.frequencyBinCount);
      const peaks=new Uint8Array(640);
      const limit=ctx.sampleRate/2000;
      setStatus("Đỉnh phổ từ 0 đến "+limit.toLocaleString("vi-VN")+" kHz · Phổ phụ thuộc thiết bị. Điểm cắt chỉ là dấu hiệu tham khảo.");
      stop();
      const draw=()=>{
        analyser.getByteFrequencyData(bins);
        bins.forEach((v,i)=>{const x=Math.floor(i*640/bins.length);peaks[x]=Math.max(peaks[x],v)});
        c.fillStyle="#080e0f";c.fillRect(0,0,640,196);
        c.fillStyle="#98f5c0";peaks.forEach((v,i)=>c.fillRect(i,165,1,-v*0.62));
        c.font="16px sans-serif";c.fillStyle="#fff";
        for(let k=0;k<limit;k+=4){
          const x=640*k/limit;
          c.fillText(k+"k",x,186);c.fillRect(x,160,1,10);
        }
      };
      draw();
      timer.current=window.setInterval(draw,window.matchMedia("(prefers-reduced-motion: reduce)").matches?1000:125);
    }catch{setStatus("Không thể phân tích phổ trên thiết bị này.")}
  }
  return <div>
    <audio aria-label={"Nghe thử "+title} ref={player} controls preload="none" onPause={stop} src={"/api/review-audio/"+id}/>
    <button className="btn soft compact" onClick={analyse}>Phát và đo phổ tần</button>
    <canvas hidden={!status} aria-label={"Phổ tần "+title} ref={canvas} width={640} height={196} style={{width:"100%"}}/>
    <p role="status">{status}</p>
  </div>
}
