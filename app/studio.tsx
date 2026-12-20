"use client";
import {useText} from "@/app/preferences";

import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type CSSProperties,
  type Ref,
  type RefObject,
} from "react";
import {
  Pause,
  Play,
  RotateCcw,
  SlidersVertical,
  AudioLines,
  Power,
} from "lucide-react";
import { Box } from "./dialogs";
import { coverFor, type Song } from "@/lib/music";

const labels = ["31", "63", "125", "250", "500", "1k", "2k", "4k", "8k", "16k"];
const presets: Record<string, number[]> = {
  "Cân bằng": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  "Bass sâu": [2, 3, 2, 0, -1, 0, 1, 1, 1, 0, 3],
  "Giọng hát": [-2, -2, -1, 0, 1, 2, 3, 2, 0, 0, 0],
  "Chi tiết": [0, 0, -1, -1, 0, 1, 1, 2, 3, 2, 0],
  "Thư giãn": [1, 2, 1, 1, 0, 0, -1, -2, -2, -2, 1],
};
const fresh = { on: false, values: presets["Cân bằng"] };
type Settings = typeof fresh;
const key = "aura:studio:1";
const db = (n: number) => (n > 0 ? "+" + n : String(n));
// A purely visual interpolation: it never changes band values or the DSP.
function visualCurve(values: readonly number[]) {
  const y = (i: number) => 90 - 10 * values[i];
  let path = `M 50 ${y(0)}`;
  for (let i = 1; i < labels.length; i++) {
    const middle = 100 * i;
    path += ` C ${middle} ${y(i - 1)}, ${middle} ${y(i)}, ${middle + 50} ${y(i)}`;
  }
  return path;
}
function stored(): Settings {
  try {
    const s = JSON.parse(localStorage.getItem(key) || "null");
    if (
      typeof s?.on === "boolean" &&
      Array.isArray(s.values) &&
      s.values.length === 11 &&
      s.values.every(
        (v: number, i: number) =>
          Number.isInteger(v) && v <= 9 && v >= (i === 10 ? 0 : -9),
      )
    )
      return s;
  } catch {}
  return fresh;
}

// Rendering is optional. Loading the app or opening the panel never claims the
// media element. Connect it only once the requested audio processor is ready.
class Rack {
  context?: AudioContext;
  sources: MediaElementAudioSourceNode[]=[];
  node?: AudioWorkletNode;
  meter?: AnalyserNode;
  pending?: Promise<void>;
  stopped = false;
  constructor(
    private players: HTMLAudioElement[],
    private settings: () => Settings,
    private report: (message: string) => void,
    private failed: () => void,
  ) {}
  async start() {
    if (
      this.context?.state !== "running" &&
      (this.sources.length || this.settings().on)
    ) {
      this.context ??= new AudioContext({ latencyHint: "playback" });
      await this.context.resume();
    }
    if (this.stopped || !this.settings().on || this.node) return;
    if (!this.pending)
      this.pending = this.load().finally(() => {
        this.pending = undefined;
      });
    return this.pending;
  }
  private async load() {
    const ctx = this.context!;
    const [module] = await Promise.all([
      fetch("/sound/aura-v1.wasm")
        .then((r) => {
          if (!r.ok) throw Error("DSP");
          return r.arrayBuffer();
        })
        .then((b) => WebAssembly.compile(b)),
      ctx.audioWorklet.addModule("/sound/aura-v1.js"),
    ]);
    if (!this.settings().on || this.stopped) return;
    const node = new AudioWorkletNode(ctx, "aura-stereo-v1", {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      outputChannelCount: [2],
      channelCount: 2,
      channelCountMode: "explicit",
      processorOptions: { module },
    });
    const meter = ctx.createAnalyser();
    meter.fftSize = 2048;
    meter.smoothingTimeConstant = 0.78;
    node.onprocessorerror = () => {
      if (this.node !== node || this.stopped) return;
      this.bypass();
      this.failed();
    };
    node.port.onmessage = ({ data }) => {
      if (this.node === node && !this.stopped && this.settings().on) {
        this.report(
          (ctx.sampleRate / 1000).toLocaleString("vi-VN") +
            " kHz · " +
            (data.trim > 0.05
              ? "Bù mức −" + data.trim.toFixed(1).replace(".", ",") + " dB"
              : "Bù mức 0 dB"),
        );
      }
    };
    this.node = node;
    this.meter = meter;
    node.connect(meter).connect(ctx.destination);
    // Both decks share a single DSP graph, including during overlap.
    for(const [i,player] of this.players.entries()) {
      const source=this.sources[i]??=ctx.createMediaElementSource(player);
      source.disconnect();
      source.connect(node);
    }
    this.apply();
  }
  apply() {
    this.node?.port.postMessage(this.settings());
  }
  bypass() {
    this.node?.disconnect();
    this.node?.port.close();
    this.meter?.disconnect();
    this.node = undefined;
    this.meter = undefined;
    if(this.context)for(const source of this.sources){
      source.disconnect();
      source.connect(this.context.destination);
    }
  }
  dispose() {
    this.stopped = true;
    this.node?.port.close();
    for(const source of this.sources)source.disconnect();
    void this.context?.close().catch(() => {});
  }
}

function Spectrum({
  meter,
  playing,
}: {
  meter?: AnalyserNode;
  playing: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !meter || !playing) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const bytes = new Uint8Array(meter.frequencyBinCount);
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    const color = getComputedStyle(canvas).color;
    const bands = 56;
    const bins = Array.from({ length: bands + 1 }, (_, i) =>
      Math.min(
        bytes.length - 1,
        Math.max(
          1,
          Math.round(
            (35 * 520 ** (i / bands) * meter.fftSize) /
              meter.context.sampleRate,
          ),
        ),
      ),
    );
    let frame = 0,
      last = -100;
    function render(t: number) {
      if (!ctx || !meter || !canvas) return;
      if (t - last >= 1000 / 30) {
        meter.getByteFrequencyData(bytes);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = color;
        for (let i = 0; i < bands; i++) {
          let value = bytes[bins[i]];
          for (let j = bins[i] + 1; j < bins[i + 1]; j++)
            value = Math.max(value, bytes[j]);
          const h = Math.max(3, Math.round((value / 255) ** 2 * canvas.height));
          ctx.fillRect(10 * i, canvas.height - h, 6, h);
        }
        last = t;
      }
      frame = requestAnimationFrame(render);
    }
    function update() {
      cancelAnimationFrame(frame);
      if (!document.hidden && !still.matches)
        frame = requestAnimationFrame(render);
      else ctx?.clearRect(0, 0, 560, 80);
    }
    update();
    document.addEventListener("visibilitychange", update);
    still.addEventListener("change", update);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", update);
      still.removeEventListener("change", update);
      ctx.clearRect(0, 0, 560, 80);
    };
  }, [meter, playing]);
  return <canvas ref={ref} width="560" height="80" aria-hidden="true" />;
}

export type SoundControl = { wake: () => void };
type Props = {
  audio: RefObject<HTMLAudioElement | null>;
  decks: RefObject<HTMLAudioElement | null>[];
  ref: Ref<SoundControl>;
  song: Song;
  playing: boolean;
  toggle: () => void;
  visible: boolean;
  show: () => void;
  close: () => void;
};
export function Studio({
  audio,
  decks,
  ref,
  song,
  playing,
  toggle,
  visible,
  show,
  close,
}: Props) {
  const t=useText();
  const [settings, set] = useState(fresh);
  const [status, report] = useState("");
  const [issue, error] = useState(false);
  const cfg = useRef(fresh);
  const rack = useRef<Rack | null>(null);
  const saveId = useRef<ReturnType<typeof setTimeout> | null>(null);
  const on = settings.on;
  function persist() {
    if (saveId.current) clearTimeout(saveId.current);
    saveId.current = null;
    try {
      localStorage.setItem(key, JSON.stringify(cfg.current));
    } catch {}
  }
  function commit(s: Settings) {
    cfg.current = s;
    set(s);
    if (saveId.current) clearTimeout(saveId.current);
    saveId.current = setTimeout(persist, 180);
  }
  useEffect(() => {
    cfg.current = stored();
    set(cfg.current);
    const flush = () => {
      if (saveId.current) persist();
    };
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
      rack.current?.dispose();
      rack.current = null;
    };
  }, []);
  function fail() {
    rack.current?.bypass();
    commit({ ...cfg.current, on: false });
    report("");
    error(true);
  }
  function wake() {
    if (!audio.current || (!cfg.current.on && !rack.current)) return;
    const r = (rack.current ??= new Rack(
      decks.flatMap(deck=>deck.current?[deck.current]:[]),
      () => cfg.current,
      report,
      fail,
    ));
    void r.start().catch(() => {
      if (!r.stopped) fail();
    });
  }
  useImperativeHandle(ref, () => ({ wake }));
  // Let the sound thread sleep after a pause. A short delay avoids cutting
  // off the transition when the source changes or the user compares presets.
  useEffect(() => {
    if (playing || !rack.current?.context) return;
    const id = setTimeout(() => {
      const ctx = rack.current?.context;
      if (audio.current?.paused && ctx?.state === "running")
        void ctx.suspend().catch(() => {});
    }, 1500);
    return () => clearTimeout(id);
  }, [audio, playing, status, on]);
  function change(s: Settings) {
    error(false);
    commit(s);
    if (rack.current?.node) rack.current.apply();
    if (s.on) wake();
    else report("");
  }
  function adjust(index: number, value: number) {
    const values = [...cfg.current.values];
    values[index] = value;
    change({ on: true, values });
  }
  const preset = Object.keys(presets).find((name) =>
    presets[name].every((n, i) => n === settings.values[i]),
  );
  return (
    <>
      <button
        className={"eqTrigger" + (on ? " enabled" : "")}
        aria-label={t("Bộ chỉnh âm")}
        title={t("Bộ chỉnh âm")}
        onClick={show}
      >
        <SlidersVertical size={18} />
        <span>EQ</span>
      </button>
      {visible && (
        <Box close={close} label={t("Bộ chỉnh âm")} variant="studio">
          <div className="listenRow">
            <img src={coverFor(song)} alt="" />
            <div className="studioTrack">
              <b>{song.title}</b>
              <small>
                {song.name} · {song.format}
              </small>
            </div>
            <Spectrum
              meter={on ? rack.current?.meter : undefined}
              playing={playing}
            />
            <button
              className="audition"
              aria-label={playing ? t("Tạm dừng") : t("Nghe thử")}
              onClick={toggle}
            >
              {playing ? (
                <Pause size={17} fill="currentColor" />
              ) : (
                <Play size={17} fill="currentColor" />
              )}
            </button>
          </div>
          <div className="between studioMode">
            <div>
              <strong>{on ? t("EQ 10 dải") : t("Âm thanh gốc")}</strong>
              <small>
                {on
                  ? status.replace("Bù mức −",t("Bù mức −")).replace("Bù mức 0 dB",t("Bù mức 0 dB")) ||
                    (playing ? t("Đang khởi động…") : t("Sẵn sàng khi phát"))
                  : t("Bật EQ hoặc chọn một cấu hình")}
              </small>
            </div>
            <button
              role="switch"
              aria-label={t("Bật EQ")}
              aria-checked={on}
              className="power"
              onClick={() => change({ ...settings, on: !on })}
            >
              <Power size={16} />
            </button>
          </div>
          {issue && (
            <p role="alert">
              {t("Không thể bật EQ trên trình duyệt này. AURA đã chuyển về âm thanh gốc.")}
            </p>
          )}
          <div className="presets">
            {Object.entries(presets).map(([name, values]) => (
              <button
                key={name}
                aria-pressed={on && preset === name}
                onClick={() => change({ on: true, values })}
              >
                {t(name)}
              </button>
            ))}
          </div>
          <div className={"graphicEQ eqGlass" + (on ? " live" : "")}>
            <div className="eqGraph">
              <span className="eqZero" aria-hidden="true"><b>0 dB</b></span>
              <svg className="eqCurve" viewBox="0 0 1000 180" preserveAspectRatio="none" aria-hidden="true">
                <path d={visualCurve(settings.values)} fill="none" vectorEffect="non-scaling-stroke" />
              </svg>
              {labels.map((label, i) => {
                const n = settings.values[i];
                return (
                  <label key={i} className="eqBand"
                    style={{"--level": ((n + 9) / 18) * 100 + "%"} as CSSProperties}>
                    <span className="eqTravel" aria-hidden="true">
                      <span className="eqRail"><span className="eqFill" /></span>
                      <span className="eqKnob" />
                      <span className="eqValue">{db(n)} dB</span>
                    </span>
                    <input type="range" min={-9} max={9} step={1} value={n}
                      aria-label={label + " Hz"} aria-valuetext={db(n) + " dB"}
                      onChange={(e) => adjust(i, Number(e.target.value))} />
                    <span className="eqFrequency" aria-hidden="true">{label}</span>
                  </label>
                );
              })}
            </div>
          </div>
          <label className="bass">
            <span>
              <AudioLines size={18} />
              {t("Tăng bass")}
            </span>
            <input
              aria-label={t("Tăng bass")}
              type="range"
              min={0}
              max={9}
              value={settings.values[10]}
              step={1}
              aria-valuetext={db(settings.values[10]) + " dB"}
              style={
                {
                  "--pos": (settings.values[10] / 9) * 100 + "%",
                } as CSSProperties
              }
              onChange={(e) => adjust(10, Number(e.target.value))}
            />
            <output>{db(settings.values[10])} dB</output>
          </label>
          <div className="between studioFoot">
            <small>Hz · ±9 dB</small>
            <button onClick={() => change(fresh)}>
              <RotateCcw size={16} />
              {t("Đặt lại")}
            </button>
          </div>
        </Box>
      )}
    </>
  );
}
