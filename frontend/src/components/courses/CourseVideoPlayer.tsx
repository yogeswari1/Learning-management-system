import { useEffect, useRef, useState, type RefObject } from "react";
import type { LearnerLectureCaption } from "@/lib/subscriptions-api";
import {
  Settings,
  Gauge,
  Captions,
  Repeat,
  Check,
  ChevronLeft,
  ChevronRight,
  Maximize,
  Minimize,
  Pause,
  Play,
  PictureInPicture2,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX
} from "lucide-react";

type Props = {
  videoRef: RefObject<HTMLVideoElement | null>;
  src: string;
  captions: LearnerLectureCaption[];
  captionsLoading: boolean;
  captionsError: string;
  title: string;
  autoplay: boolean;
  autoplayNext: boolean;
  onAutoplayNextChange: (value: boolean) => void;
  hasPrevious: boolean;
  hasNext: boolean;
  onPrevious: () => void;
  onNext: () => void;
  onLoadedMetadata: (video: HTMLVideoElement) => void;
  onPlay: (video: HTMLVideoElement) => void;
  onSeeked: (video: HTMLVideoElement) => void;
  onTimeUpdate: (video: HTMLVideoElement) => void;
  onEnded: () => void;
  onPause: (video: HTMLVideoElement) => void;
  onAddNote: () => void;
};

const speeds = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
const timeLabel = (seconds: number) => {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const n = Math.floor(seconds);
  const h = Math.floor(n / 3600);
  const m = Math.floor(n / 60) % 60;
  const s = String(n % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
};

export function CourseVideoPlayer(props: Props) {
  const { videoRef } = props;
  const stage = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [full, setFull] = useState(false);
  const [error, setError] = useState("");
  const [pip, setPip] = useState(false);
  const [captionLanguage, setCaptionLanguage] = useState("");
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [transcriptLanguage, setTranscriptLanguage] = useState("");
  const [transcriptCues, setTranscriptCues] = useState<
    { start: number; end: number; text: string }[]
    >([]);
  const transcriptPanel = useRef<HTMLDivElement>(null);

  const [settingsOpen, setSettingsOpen] = useState(false);

const [settingsPage, setSettingsPage] = useState<
  "main" | "speed" | "captions"
>("main");

  const selectedTranscriptLanguage =
    transcriptLanguage || props.captions[0]?.language_code || "";

  const activeCueIndex = transcriptCues.findIndex(
    (cue) => current >= cue.start && current < cue.end
  );

    useEffect(() => {
        setCaptionLanguage("");
        setTranscriptLanguage("");
        setTranscriptOpen(false);
        setTranscriptCues([]);
    }, [props.src]);

    useEffect(() => {
  const video = videoRef.current;

  if (!video) {
    setTranscriptCues([]);
    return;
  }

  const elements = Array.from(video.querySelectorAll("track"));

  elements.forEach((element) => {
    const track = element.track;

    if (
      transcriptOpen &&
      track.language === selectedTranscriptLanguage &&
      track.language !== captionLanguage
    ) {
      track.mode = "hidden";
    } else {
      track.mode =
        track.language === captionLanguage && captionLanguage
          ? "showing"
          : "disabled";
    }
  });

  if (!transcriptOpen) {
    setTranscriptCues([]);
    return;
  }

  const selectedElement = elements.find(
    (element) => element.track.language === selectedTranscriptLanguage
  );

  if (!selectedElement) {
    setTranscriptCues([]);
    return;
  }

  const updateCues = () => {
    const cues = Array.from(selectedElement.track.cues ?? [])
      .filter((cue): cue is VTTCue => cue instanceof VTTCue)
      .map((cue) => ({
        start: cue.startTime,
        end: cue.endTime,
        text: cue.text,
      }));

    setTranscriptCues(cues);
  };

  const handleError = () => setTranscriptCues([]);

  selectedElement.addEventListener("load", updateCues);
  selectedElement.addEventListener("error", handleError);
  updateCues();

  return () => {
    selectedElement.removeEventListener("load", updateCues);
    selectedElement.removeEventListener("error", handleError);
  };
}, [
  captionLanguage,
  selectedTranscriptLanguage,
  transcriptOpen,
  props.captions,
  props.src,
  videoRef,
]);

    useEffect(() => {
        setPip(document.pictureInPictureEnabled === true);
        const onFullscreen = () => setFull(document.fullscreenElement === stage.current);
        document.addEventListener("fullscreenchange", onFullscreen);
        return () => document.removeEventListener("fullscreenchange", onFullscreen);
    }, []);

    useEffect(() => {
  if (!transcriptOpen || activeCueIndex < 0) return;

  const panel = transcriptPanel.current;
  const item = panel?.querySelector<HTMLElement>(
    `[data-cue-index="${activeCueIndex}"]`
  );

  if (!panel || !item) return;

  const top = item.offsetTop - panel.offsetTop;
  const bottom = top + item.offsetHeight;

  if (top < panel.scrollTop || bottom > panel.scrollTop + panel.clientHeight) {
    panel.scrollTo({
      top: top - panel.clientHeight / 3,
      behavior: "smooth",
    });
  }
}, [activeCueIndex, transcriptOpen]);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      if (video.ended) video.currentTime = 0;
      void video.play().catch(() => setError("Playback could not start. Please try again."));
    } else video.pause();
  };

  const seek = (value: number) => {
    const video = videoRef.current;
    if (!video || !Number.isFinite(video.duration)) return;
    video.currentTime = Math.max(0, Math.min(video.duration, value));
  };

  const changeSpeed = (value: number) => {
    if (videoRef.current) videoRef.current.playbackRate = value;
    setSpeed(value);
  };

  const changeVolume = (value: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.volume = value;
    video.muted = value === 0;
    setVolume(value);
    setMuted(value === 0);
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setMuted(video.muted);
  };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    else if (stage.current) void stage.current.requestFullscreen().catch(() => {});
  };

  const togglePip = () => {
    const video = videoRef.current;
    if (!video || !document.pictureInPictureEnabled) return;
    const action = document.pictureInPictureElement === video
      ? document.exitPictureInPicture()
      : video.requestPictureInPicture();
    void action.catch(() => setError("Picture-in-Picture is unavailable for this video."));
  };

  const buttonClass = "inline-flex h-9 min-w-9 items-center justify-center rounded px-2 text-white hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white disabled:opacity-40";

  return (
    <>
    <div ref={stage} tabIndex={0} className="group relative flex aspect-video w-full flex-col justify-end bg-black text-white focus:outline-none" onKeyDown={(event) => {
  if (
    event.target !== event.currentTarget &&
    event.target !== videoRef.current
  ) return;

  if (event.ctrlKey || event.altKey || event.metaKey) return;

  const key = event.key.toLowerCase();

  if (key === "?" || (event.shiftKey && key === "/")) {
    event.preventDefault();
    setShowShortcuts((open) => !open);
    return;
  }

  if (key === "escape") {
    setShowShortcuts(false);
    return;
  }

  if (showShortcuts) return;

  if (key === "b") {
    event.preventDefault();
    props.onAddNote();
    return;
   }

  const video = videoRef.current;
  if (!video) return;

  if (key === " " || key === "k") {
    event.preventDefault();
    togglePlay();
  } else if (key === "arrowleft") {
    event.preventDefault();

    if (event.shiftKey) {
      const index = speeds.indexOf(speed);
      changeSpeed(speeds[Math.max(0, index - 1)]);
    } else {
      seek(video.currentTime - 5);
    }
  } else if (key === "arrowright") {
    event.preventDefault();

    if (event.shiftKey) {
      const index = speeds.indexOf(speed);
      changeSpeed(speeds[Math.min(speeds.length - 1, index + 1)]);
    } else {
      seek(video.currentTime + 5);
    }
  } else if (key === "arrowup") {
    event.preventDefault();
    changeVolume(Math.min(1, video.volume + 0.1));
  } else if (key === "arrowdown") {
    event.preventDefault();
    changeVolume(Math.max(0, video.volume - 0.1));
  } else if (key === "f") {
    event.preventDefault();
    toggleFullscreen();
  } else if (key === "m") {
    event.preventDefault();
    toggleMute();
  }
}}>
      <video ref={videoRef} src={props.src} preload="metadata" autoPlay={props.autoplay} tabIndex={0} aria-label={props.title}
        className="absolute inset-0 h-full w-full object-contain" onClick={togglePlay}
        onLoadedMetadata={(e) => {
          const video = e.currentTarget;
          setDuration(Number.isFinite(video.duration) ? video.duration : 0);
          video.playbackRate = speed;
          props.onLoadedMetadata(video);
        }}
        onPlay={(e) => { setPlaying(true); setError(""); props.onPlay(e.currentTarget); }}
        onPause={(e) => {
            setPlaying(false);
            if (!e.currentTarget.ended) {
                props.onPause(e.currentTarget);
            }
        }}
        onSeeked={(e) => props.onSeeked(e.currentTarget)}
        onTimeUpdate={(e) => { setCurrent(e.currentTarget.currentTime); props.onTimeUpdate(e.currentTarget); }}
        onEnded={props.onEnded}
        onError={() => setError("Unable to load this video. Please try again.")}
      >
        {props.captions.map((caption) => (
        <track
            key={caption.id}
            kind="subtitles"
            src={caption.caption_url}
            srcLang={caption.language_code}
            label={caption.language_name}
        />
        ))}
        Your browser does not support video playback.
      </video>
      {!playing && !error && <button type="button" aria-label="Play lecture" onClick={togglePlay} className="absolute left-1/2 top-1/2 z-10 flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/70 hover:bg-violet-700"><Play className="size-7" /></button>}
      {error && <p role="alert" className="absolute inset-0 grid place-items-center bg-black/70 p-4 text-center">{error}</p>}
      <div className="relative z-10 space-y-1 bg-gradient-to-t from-black via-black/85 to-transparent px-3 pb-2 pt-5">
        <input aria-label="Seek video" type="range" min={0} max={duration || 0} step={0.1} value={Math.min(current, duration)} disabled={!duration} onChange={(e) => seek(Number(e.target.value))} className="h-1 w-full cursor-pointer accent-white" />
        <div className="flex flex-wrap items-center gap-1">
          <button type="button" className={buttonClass} aria-label={playing ? "Pause" : "Play"} onClick={togglePlay}>{playing ? <Pause size={19}/> : <Play size={19}/>}</button>
          <button type="button" className={buttonClass} aria-label="Back 5 seconds" onClick={() => seek(current - 5)}><RotateCcw size={17}/><span className="text-xs">5</span></button>
          <button type="button" className={buttonClass} aria-label="Forward 5 seconds" onClick={() => seek(current + 5)}><RotateCw size={17}/><span className="text-xs">5</span></button>
          <span className="px-1 text-xs tabular-nums">{timeLabel(current)} / {timeLabel(duration)}</span>
          <div className="flex-1"/>
          <button type="button" className={buttonClass} aria-label={muted ? "Unmute" : "Mute"} onClick={toggleMute}>{muted || volume === 0 ? <VolumeX size={19}/> : <Volume2 size={19}/>}</button>
          <input aria-label="Volume" type="range" min={0} max={1} step={0.05} value={muted ? 0 : volume} onChange={(e) => changeVolume(Number(e.target.value))} className="hidden w-16 accent-white sm:block"/>
          <div className="relative">
  {/* Settings Gear */}
  <button
    type="button"
    className={buttonClass}
    aria-label="Player settings"
    aria-expanded={settingsOpen}
    title="Settings"
    onClick={() => {
      setSettingsOpen(!settingsOpen);
      setSettingsPage("main");
    }}
  >
    <Settings size={20} />
  </button>

  {settingsOpen && (
    <div
      className="absolute bottom-12 right-0 z-50 w-64
                 rounded-lg bg-[#242424] p-2 text-white
                 shadow-xl"
    >
      {/* Main Settings */}
      {settingsPage === "main" && (
        <>
          <p className="px-3 py-2 text-sm font-semibold">
            Settings
          </p>

          {/* Autoplay */}
          <button
            type="button"
            className="flex w-full items-center gap-3
                       rounded px-3 py-3 text-sm
                       hover:bg-white/10"
            onClick={() =>
              props.onAutoplayNextChange(!props.autoplayNext)
            }
          >
            <Repeat size={18} />

            <span className="flex-1 text-left">
              Autoplay next lecture
            </span>

            <span
              className={`flex h-5 w-9 items-center rounded-full p-1
                ${
                  props.autoplayNext
                    ? "justify-end bg-violet-600"
                    : "justify-start bg-gray-500"
                }`}
            >
              <span className="h-3 w-3 rounded-full bg-white" />
            </span>
          </button>

          {/* Playback Speed */}
          <button
            type="button"
            className="flex w-full items-center gap-3
                       rounded px-3 py-3 text-sm
                       hover:bg-white/10"
            onClick={() => setSettingsPage("speed")}
          >
            <Gauge size={18} />

            <span className="flex-1 text-left">
              Playback speed
            </span>

            <span>{speed}x</span>

            <ChevronRight size={16} />
          </button>

          {/* Captions */}
          <button
            type="button"
            className="flex w-full items-center gap-3
                       rounded px-3 py-3 text-sm
                       hover:bg-white/10"
            onClick={() => setSettingsPage("captions")}
          >
            <Captions size={18} />

            <span className="flex-1 text-left">
              Captions
            </span>

            <span>
              {captionLanguage
                ? props.captions.find(
                    (caption) =>
                      caption.language_code === captionLanguage
                  )?.language_name
                : "Off"}
            </span>

            <ChevronRight size={16} />
          </button>
        </>
      )}

      {/* Playback Speed Submenu */}
      {settingsPage === "speed" && (
        <>
          <button
            type="button"
            className="flex w-full items-center gap-2
                       px-3 py-2 text-sm font-semibold
                       hover:bg-white/10"
            onClick={() => setSettingsPage("main")}
          >
            <ChevronLeft size={18} />
            Playback speed
          </button>

          {speeds.map((value) => (
            <button
              key={value}
              type="button"
              className="flex w-full items-center justify-between
                         rounded px-4 py-2 text-sm
                         hover:bg-white/10"
              onClick={() => {
                changeSpeed(value);
                setSettingsPage("main");
              }}
            >
              {value}x

              {speed === value && <Check size={17} />}
            </button>
          ))}
        </>
      )}

      {/* Captions Submenu */}
      {settingsPage === "captions" && (
        <>
          <button
            type="button"
            className="flex w-full items-center gap-2
                       px-3 py-2 text-sm font-semibold
                       hover:bg-white/10"
            onClick={() => setSettingsPage("main")}
          >
            <ChevronLeft size={18} />
            Captions
          </button>

          {props.captionsLoading ? (
            <p className="px-4 py-2 text-sm">
              Loading captions...
            </p>
          ) : props.captionsError ? (
            <p className="px-4 py-2 text-sm text-red-400">
              Unable to load captions.
            </p>
          ) : (
            <>
              <button
                type="button"
                className="flex w-full items-center justify-between
                           rounded px-4 py-2 text-sm
                           hover:bg-white/10"
                onClick={() => {
                  setCaptionLanguage("");
                  setSettingsPage("main");
                }}
              >
                Off

                {!captionLanguage && <Check size={17} />}
              </button>

              {props.captions.map((caption) => (
                <button
                  key={caption.id}
                  type="button"
                  className="flex w-full items-center justify-between
                             rounded px-4 py-2 text-sm
                             hover:bg-white/10"
                  onClick={() => {
                    setCaptionLanguage(caption.language_code);
                    setSettingsPage("main");
                  }}
                >
                  {caption.language_name}

                  {captionLanguage === caption.language_code && (
                    <Check size={17} />
                  )}
                </button>
              ))}
            </>
          )}
        </>
      )}
    </div>
  )}
</div>
          <select
            aria-label="Closed captions"
            title={props.captionsError || "Closed captions"}
            value={captionLanguage}
            disabled={props.captionsLoading || props.captions.length === 0}
            onChange={(e) => setCaptionLanguage(e.target.value)}
            className="rounded bg-black px-1 py-2 text-xs text-white disabled:opacity-40"
          >
          <option value="">
            {props.captionsLoading ? "Loading CC..." : "CC Off"}
          </option>

            {props.captions.map((caption) => (
            <option key={caption.id} value={caption.language_code}>
                {caption.language_name}
            </option>
            ))}
          </select>
          {pip && <button type="button" className={buttonClass} aria-label="Picture in Picture" onClick={togglePip}><PictureInPicture2 size={19}/></button>}
          <button
                type="button"
                className={buttonClass}
                aria-label={transcriptOpen ? "Close transcript" : "Open transcript"}
                title="Transcript"
                aria-pressed={transcriptOpen}
                onClick={() => setTranscriptOpen((open) => !open)}
            >
                <span className="text-xs font-medium">Transcript</span>
            </button>
          <button type="button" className={buttonClass} aria-label={full ? "Exit fullscreen" : "Fullscreen"} onClick={toggleFullscreen}>{full ? <Minimize size={19}/> : <Maximize size={19}/>}</button>
        </div>
      </div>
      {showShortcuts && (
  <div
    role="region"
    aria-label="Keyboard shortcuts"
    className="absolute inset-0 z-20 flex items-center justify-center bg-black/85 p-4"
  >
    <div className="w-full max-w-md rounded-lg bg-slate-900 p-5 text-white">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-lg font-semibold">
          Keyboard shortcuts
        </h3>

        <button
          type="button"
          aria-label="Close keyboard shortcuts"
          onClick={() => setShowShortcuts(false)}
          className="rounded px-3 py-1 hover:bg-white/20"
        >
          Close
        </button>
      </div>

      <div className="space-y-3 text-sm">
        {[
          ["Space / K", "Play or pause"],
          ["← / →", "Seek 5 seconds"],
          ["↑ / ↓", "Volume up or down"],
          ["Shift + ←", "Decrease playback speed"],
          ["Shift + →", "Increase playback speed"],
          ["M", "Mute or unmute"],
          ["F", "Toggle fullscreen"],
          ["B", "Add a note at the current timestamp"],
          ["? / Esc", "Open or close shortcuts"],
        ].map(([shortcut, description]) => (
          <div
            key={shortcut}
            className="flex items-center justify-between gap-4"
          >
            <kbd className="rounded bg-white/10 px-2 py-1">
              {shortcut}
            </kbd>
            <span>{description}</span>
          </div>
        ))}
      </div>
    </div>
  </div>
)}
      <div className="sr-only" aria-live="polite">{props.title}</div>
    </div>
    {transcriptOpen && (
  <section className="border border-slate-200 bg-white text-slate-900">
    <div className="flex items-center justify-between border-b px-4 py-3">
      <h3 className="text-base font-semibold">Transcript</h3>

      <div className="flex items-center gap-3">
        {props.captions.length > 1 && (
          <select
            aria-label="Transcript language"
            value={selectedTranscriptLanguage}
            onChange={(e) => setTranscriptLanguage(e.target.value)}
            className="rounded border px-2 py-1 text-sm"
          >
            {props.captions.map((caption) => (
              <option key={caption.id} value={caption.language_code}>
                {caption.language_name}
              </option>
            ))}
          </select>
        )}

        <button
          type="button"
          aria-label="Close transcript"
          className="text-sm hover:underline"
          onClick={() => setTranscriptOpen(false)}
        >
          Close
        </button>
      </div>
    </div>

    <div
      ref={transcriptPanel}
      className="max-h-64 overflow-y-auto p-2"
    >
      {props.captionsLoading ? (
        <p className="p-4 text-sm text-slate-500">
          Loading transcript...
        </p>
      ) : props.captionsError ? (
        <p className="p-4 text-sm text-red-600">
          Unable to load transcript.
        </p>
      ) : transcriptCues.length === 0 ? (
        <p className="p-4 text-sm text-slate-500">
          No transcript available for this lecture.
        </p>
      ) : (
        transcriptCues.map((cue, index) => (
          <button
            key={`${cue.start}-${index}`}
            type="button"
            data-cue-index={index}
            onClick={() => seek(cue.start)}
            aria-current={activeCueIndex === index}
            className={`flex w-full gap-4 rounded px-3 py-2 text-left text-sm transition-colors ${
              activeCueIndex === index
                ? "bg-violet-100 font-semibold text-violet-800"
                : "hover:bg-slate-100"
            }`}
          >
            <span className="shrink-0 tabular-nums">
              {timeLabel(cue.start)}
            </span>

            <span className="whitespace-pre-line">
              {cue.text}
            </span>
          </button>
        ))
      )}
    </div>
  </section>
)}
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-3 py-2">
      <button type="button" className="flex items-center gap-1 text-sm font-medium disabled:opacity-40" disabled={!props.hasPrevious} onClick={props.onPrevious}><ChevronLeft size={18}/> Previous</button>
      <label className="flex items-center gap-2 text-xs">
  <input
    type="checkbox"
    checked={props.autoplayNext}
    onChange={(e) =>
      props.onAutoplayNextChange(e.target.checked)
    }
    className="accent-violet-700"
  />
  Autoplay next
</label>
      <button type="button" className="flex items-center gap-1 text-sm font-medium disabled:opacity-40" disabled={!props.hasNext} onClick={props.onNext}>Next <ChevronRight size={18}/></button>
    </div>
    </>
  );
}
