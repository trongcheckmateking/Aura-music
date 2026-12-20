"use client";
import {useText} from "@/app/preferences";
import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { seconds } from "@/lib/client";

type Props = {
  audio: RefObject<HTMLAudioElement | null>;
  source: string;
  total: number;
};

// Keep frequent playback updates local to the active progress bars.
export function Timeline({ audio, source, total }: Props) {
  const t=useText();
  const [elapsed, setElapsed] = useState(0);
  const dragging = useRef(false);
  useEffect(() => {
    const player = audio.current;
    if (!player) return;
    function sync() {
      if (!dragging.current && player) {
        setElapsed(player.getAttribute("src") ? player.currentTime : 0);
      }
    }
    sync();
    player.addEventListener("timeupdate", sync);
    player.addEventListener("seeked", sync);
    return () => {
      player.removeEventListener("timeupdate", sync);
      player.removeEventListener("seeked", sync);
    };
  }, [audio, source]);

  function seek(t: number) {
    const player = audio.current;
    if (!player) return;
    if (!player.src) player.src = source;
    player.currentTime = t;
    setElapsed(t);
  }

  const current = Math.min(elapsed, total);
  return (
    <div className="time liquidTimeline">
      <small>{seconds(current)}</small>
      <input
        type="range"
        aria-label={t("Tua bài hát")}
        aria-valuetext={seconds(current) + " / " + seconds(total)}
        min={0}
        max={total || 1}
        step=".01"
        value={current}
        style={{ "--pos": (current / (total || 1)) * 100 + "%" } as CSSProperties}
        onPointerDown={() => (dragging.current = true)}
        onLostPointerCapture={() => (dragging.current = false)}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
        onBlur={() => (dragging.current = false)}
        onChange={(e) => seek(+e.target.value)}
      />
      <small>{seconds(total)}</small>
    </div>
  );
}
