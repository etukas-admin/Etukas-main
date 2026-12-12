import { useEffect } from "react";
import { ExternalLink, PlayCircle, Sparkles, Video, X, Youtube } from "lucide-react";

interface PartnerLearningsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const UPCOMING_TRAINING_TOPICS = [
  "How to add products, variant pricing & delivery radius",
  "Managing incoming orders, vehicle loading & dispatch tracking",
  "Using Store Spotlight Promotions to boost local enquiries"
];

export function PartnerLearningsModal({
  isOpen,
  onClose
}: PartnerLearningsModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="partner-learnings-title"
    >
      <div
        className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm"
        onClick={onClose}
      />

      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-slate-700/80 bg-slate-900 text-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-500/20 text-red-400">
              <PlayCircle size={18} />
            </div>
            <div>
              <h2
                id="partner-learnings-title"
                className="text-base font-extrabold text-white"
              >
                Partner Learnings
              </h2>
              <p className="text-[11px] text-slate-400">
                Video tutorials for Etukas Partners
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close learnings modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div className="rounded-2xl border border-orange-500/30 bg-orange-500/10 p-4">
            <div className="flex items-center gap-2 text-xs font-extrabold text-orange-300">
              <Sparkles size={14} />
              <span>YouTube Training Hub — Coming Soon</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              We are adding step-by-step video guides so you can watch tutorials directly on YouTube and grow faster with Etukas Partner.
            </p>
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Upcoming Video Guides
            </p>
            {UPCOMING_TRAINING_TOPICS.map((topic) => (
              <div
                key={topic}
                className="flex items-start gap-2.5 rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs text-slate-200"
              >
                <Video size={14} className="mt-0.5 shrink-0 text-orange-400" />
                <span>{topic}</span>
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-2 pt-1 sm:flex-row">
            <a
              href="https://www.youtube.com/@Etukas"
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-red-700"
            >
              <Youtube size={16} />
              <span>Visit Etukas YouTube</span>
              <ExternalLink size={13} />
            </a>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs font-bold text-slate-200 transition hover:bg-slate-700"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
