import { useEffect, useState } from "react";
import { CheckCircle2, FileVideo, Mic, Monitor, Sun, Upload } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type ActivePanel = "overview" | "advice" | "upload";

const EQUIPMENT_TIPS = [
  {
    icon: Monitor,
    title: "Camera & Framing (720p / 1080p)",
    detail:
      "Use a 1080p webcam or DSLR at eye level. Keep 16:9 widescreen framing with clean headroom.",
  },
  {
    icon: Mic,
    title: "Microphone & Audio",
    detail:
      "Use a USB condenser or lavalier mic 6–8 inches away. Record in a quiet room to avoid echo.",
  },
  {
    icon: Sun,
    title: "Lighting & Background",
    detail:
      "Face a soft key light or window. Avoid strong backlighting and keep your background uncluttered.",
  },
] as const;

export function InstructorTestVideoPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [panel, setPanel] = useState<ActivePanel>("overview");
  const [videoUrl, setVideoUrl] = useState("");
  const [videoSource, setVideoSource] = useState("");
  const [videoName, setVideoName] = useState("");
  const [videoError, setVideoError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!videoSource.startsWith("blob:")) return;
    return () => URL.revokeObjectURL(videoSource);
  }, [videoSource]);

  const handleExit = () => {
    const historyIdx =
      typeof window !== "undefined" &&
      window.history.state &&
      typeof window.history.state.idx === "number"
        ? window.history.state.idx
        : 0;
    const fromState = (location.state as { from?: string } | null)?.from;

    if (historyIdx > 0) {
      navigate(-1);
      return;
    }
    if (fromState && fromState.startsWith("/instructor")) {
      navigate(fromState, { replace: true });
      return;
    }
    navigate("/instructor/tools", { replace: true });
  };

  const handleLoadUrl = () => {
    const trimmed = videoUrl.trim();
    if (!trimmed) {
      setVideoError("Enter a valid MP4/WebM video URL or upload a local file.");
      return;
    }
    setVideoError("");
    setSubmitted(false);
    setVideoName(trimmed);
    setVideoSource(trimmed);
  };

  const handleFileChange = (file: File | undefined) => {
    if (!file) return;
    setVideoError("");
    setSubmitted(false);
    setVideoName(file.name);
    setVideoSource(URL.createObjectURL(file));
  };

  return (
    <div className="min-h-screen bg-white text-[#171717]">
      {/* Minimal Top Bar matching reference */}
      <header className="border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-4 sm:px-8">
          <Link
            to="/instructor"
            className="inline-flex items-center gap-2.5 focus:outline-none"
          >
            <div className="flex size-8 items-center justify-center rounded-md bg-[#6D28D9] text-white shadow-2xs">
              <svg
                aria-hidden="true"
                className="size-4"
                fill="none"
                viewBox="0 0 24 24"
              >
                <path
                  d="M5.5 7V17M10.5 7V17M5.5 12H10.5"
                  stroke="#FFFFFF"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2.2"
                />
                <path
                  d="M14 7L19 17M19 7L14 17"
                  stroke="#EDE9FE"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2.2"
                />
              </svg>
            </div>
            <span className="text-lg font-extrabold tracking-tight text-[#171717]">
              HRX LMS
            </span>
          </Link>

          <button
            type="button"
            onClick={handleExit}
            className="text-sm font-semibold text-[#6D28D9] transition-colors hover:text-[#5B21B6]"
          >
            Exit
          </button>
        </div>
      </header>

      {/* Main Centered Content */}
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:py-14">
        <div className="grid grid-cols-1 items-center gap-10 md:grid-cols-2 lg:gap-14">
          {/* Left Illustration */}
          <div className="flex justify-center">
            <svg
              aria-label="Instructor recording a test video"
              className="h-auto w-full max-w-[360px]"
              viewBox="0 0 380 300"
              fill="none"
            >
              {/* Chair */}
              <rect x="65" y="135" width="75" height="80" rx="8" fill="#F0523A" />
              <rect x="60" y="195" width="90" height="16" rx="4" fill="#E2E8F0" />
              <line x1="75" y1="211" x2="75" y2="275" stroke="#475569" strokeWidth="3" />
              <line x1="138" y1="211" x2="138" y2="275" stroke="#475569" strokeWidth="3" />
              {/* Person */}
              <circle cx="105" cy="86" r="18" fill="#E07A5F" />
              <path d="M88 80C88 68 118 66 122 82C116 74 96 74 88 80Z" fill="#1E293B" />
              <path d="M78 122C78 106 130 106 132 128L136 168H78Z" fill="#FDE68A" />
              <path d="M118 166L172 186L164 252L144 252L148 202L96 196Z" fill="#4338CA" />
              <rect x="142" y="252" width="32" height="12" rx="4" fill="#D9F99D" />
              {/* Desk */}
              <rect x="200" y="168" width="135" height="8" rx="3" fill="#D9F99D" />
              <line x1="216" y1="176" x2="216" y2="275" stroke="#64748B" strokeWidth="2.5" />
              <line x1="318" y1="176" x2="318" y2="275" stroke="#64748B" strokeWidth="2.5" />
              {/* Microphone */}
              <rect x="225" y="122" width="22" height="32" rx="11" fill="#159A91" />
              <path d="M219 140C219 152 253 152 253 140" stroke="#6D28D9" strokeWidth="3" />
              <line x1="236" y1="154" x2="236" y2="168" stroke="#6D28D9" strokeWidth="3" />
              {/* Camera on Tripod */}
              <rect x="268" y="68" width="44" height="30" rx="4" fill="#A855F7" />
              <polygon points="254,76 268,82 268,90 254,96" fill="#7E22CE" />
              <circle cx="288" cy="58" r="9" fill="#6D28D9" />
              <line x1="290" y1="98" x2="268" y2="168" stroke="#475569" strokeWidth="2.5" />
              <line x1="290" y1="98" x2="290" y2="168" stroke="#475569" strokeWidth="2.5" />
              <line x1="290" y1="98" x2="312" y2="168" stroke="#475569" strokeWidth="2.5" />
            </svg>
          </div>

          {/* Right Copy */}
          <div className="space-y-4">
            <h1 className="text-2xl font-extrabold leading-tight tracking-tight text-[#171717] sm:text-[28px]">
              We check production so you can focus on instruction
            </h1>

            <p className="text-sm font-bold leading-relaxed text-[#171717]">
              You don&apos;t have to be an audio/video expert to teach what you
              know. By submitting a two-minute test video, you can:
            </p>

            <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-[#334155]">
              <li>Fine tune your audio/video setup with personalized feedback</li>
              <li>Make sure your audio and video meet our technical standards</li>
              <li>Practice your delivery before you record your course</li>
            </ul>

            <p className="text-sm leading-relaxed text-[#334155]">
              Remember to use the same setup, including camera, microphone, and
              recording environment, that you will use for your course.
            </p>

            <p className="text-sm leading-relaxed text-[#334155]">
              Also, if you change any part of your setup, submit a new test video
              for an up-to-date review.
            </p>
          </div>
        </div>

        {/* Bottom Action Buttons */}
        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate("/instructor/tools/equipment-advice")}
            className="h-11 border-[#6D28D9] text-sm font-semibold text-[#6D28D9] hover:bg-[#F5F3FF] hover:text-[#5B21B6]"
          >
            I need equipment advice
          </Button>
          <Button
            type="button"
            onClick={() => setPanel("upload")}
            className="h-11 bg-[#6D28D9] text-sm font-semibold text-white hover:bg-[#5B21B6]"
          >
            I have my equipment
          </Button>
        </div>

        {/* Interactive Panels */}
        {panel === "advice" && (
          <Card className="mt-8 border-[#E2E8F0] bg-[#F8FAFC]">
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <CardTitle className="text-base font-bold">
                HRX LMS Equipment &amp; Setup Recommendations
              </CardTitle>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setPanel("upload")}
              >
                Ready to test video
              </Button>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {EQUIPMENT_TIPS.map((tip) => {
                const Icon = tip.icon;
                return (
                  <div
                    key={tip.title}
                    className="rounded-lg border border-[#E2E8F0] bg-white p-4"
                  >
                    <Icon className="mb-2 size-5 text-[#6D28D9]" />
                    <p className="text-sm font-semibold text-[#171717]">
                      {tip.title}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
                      {tip.detail}
                    </p>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        )}

        {panel === "upload" && (
          <Card className="mt-8 border-[#E2E8F0] bg-[#F8FAFC]">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base font-bold">
                <FileVideo className="size-4 text-[#6D28D9]" />
                <span>Submit Your 2-Minute Test Video</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto]">
                <Input
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="Paste an MP4/WebM video URL..."
                />
                <Button type="button" onClick={handleLoadUrl}>
                  Preview Video
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#171717] hover:bg-[#F1F5F9]">
                  <Upload className="size-3.5 text-[#6D28D9]" />
                  <span>Choose local video file</span>
                  <input
                    type="file"
                    accept="video/*"
                    className="hidden"
                    onChange={(e) => handleFileChange(e.target.files?.[0])}
                  />
                </label>
                {videoName && (
                  <span className="text-xs text-[#64748B]">{videoName}</span>
                )}
              </div>

              {videoError && (
                <p className="text-xs font-medium text-red-600">{videoError}</p>
              )}

              {videoSource && (
                <div className="space-y-3">
                  <video
                    src={videoSource}
                    controls
                    className="max-h-72 w-full rounded-lg border border-[#E2E8F0] bg-black"
                  />
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[#64748B]">
                      Check audio clarity, lighting, and 720p/1080p framing.
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setSubmitted(true)}
                    >
                      Submit Test Video
                    </Button>
                  </div>
                </div>
              )}

              {submitted && (
                <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                  <CheckCircle2 className="size-4 shrink-0" />
                  <span>
                    Test video queued for HRX LMS production review.
                  </span>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
