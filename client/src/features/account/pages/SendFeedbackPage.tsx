import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, Star } from "lucide-react";
import {
  AUTH_CHANGE_EVENT,
  getStoredUser,
  marketplaceApi,
  type User
} from "../../../services/api";

const MAX_FEEDBACK_LENGTH = 2000;

export function SendFeedbackPage() {
  const navigate = useNavigate();
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [currentUser, setCurrentUser] = useState<User | null>(() => getStoredUser());
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const syncAuth = () => setCurrentUser(getStoredUser());
    window.addEventListener(AUTH_CHANGE_EVENT, syncAuth);
    return () => window.removeEventListener(AUTH_CHANGE_EVENT, syncAuth);
  }, []);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(40, el.scrollHeight)}px`;
  }, [message]);

  const submitMutation = useMutation({
    mutationFn: (text: string) => marketplaceApi.submitCustomerFeedback({ message: text }),
    onSuccess: () => {
      setSubmitted(true);
      setMessage("");
      setErrorMessage(null);
    },
    onError: (err: unknown) => {
      setErrorMessage(
        err instanceof Error && err.message
          ? err.message
          : "Could not submit your feedback. Please try again."
      );
    }
  });

  const trimmed = message.trim();
  const canSubmit = Boolean(currentUser) && trimmed.length >= 3 && !submitMutation.isPending;

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/customer");
    }
  };

  const handleOpenSupport = () => {
    window.dispatchEvent(new Event("etukas_open_support_chat"));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitted(false);
    setErrorMessage(null);
    submitMutation.mutate(trimmed);
  };

  return (
    <main className="flex min-h-screen flex-col bg-white text-etukas-black">
      {/* Top minimal back header */}
      <header className="sticky top-0 z-20 flex h-14 items-center bg-white px-3 sm:px-6">
        <button
          type="button"
          onClick={handleBack}
          aria-label="Go back"
          className="flex h-10 w-10 items-center justify-center rounded-full text-etukas-black transition hover:bg-etukas-pink hover:text-etukas-red active:scale-95"
        >
          <ArrowLeft size={22} strokeWidth={2.2} />
        </button>
      </header>

      <form
        onSubmit={handleSubmit}
        className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-between px-5 pb-6 pt-1 sm:px-6"
      >
        <div className="space-y-6">
          {/* Heading & Subtitle */}
          <div>
            <h1 className="text-[26px] font-extrabold leading-tight tracking-tight text-etukas-black">
              Send Feedback
            </h1>
            <p className="mt-1.5 text-[14.5px] leading-snug text-gray-500">
              Tell us what you love about the app, or what we could be doing better.
            </p>
          </div>

          {/* Signed-out prompt */}
          {!currentUser ? (
            <div className="rounded-2xl border border-etukas-red/20 bg-etukas-pink/50 p-4 text-xs text-etukas-black">
              <p className="font-bold">Please sign in to submit feedback</p>
              <p className="mt-0.5 text-gray-600">
                Your feedback is linked to your customer account so our team can follow up if needed.
              </p>
              <Link
                to="/login"
                state={{ returnTo: "/account/feedback" }}
                className="mt-3 inline-flex min-h-[38px] items-center justify-center rounded-xl bg-etukas-red px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-red-700"
              >
                Sign In
              </Link>
            </div>
          ) : null}

          {/* Enter Feedback Underline Input */}
          <div>
            <label
              htmlFor="etukas-feedback-input"
              className="block text-[13px] font-semibold text-etukas-red"
            >
              Enter feedback
            </label>
            <textarea
              ref={textareaRef}
              id="etukas-feedback-input"
              rows={1}
              autoFocus={Boolean(currentUser)}
              maxLength={MAX_FEEDBACK_LENGTH}
              value={message}
              onChange={(e) => {
                setMessage(e.target.value);
                if (errorMessage) setErrorMessage(null);
                if (submitted) setSubmitted(false);
              }}
              placeholder=""
              className="mt-1 w-full resize-none overflow-hidden border-0 border-b-2 border-etukas-red bg-transparent py-2 text-base text-etukas-black caret-etukas-red outline-none transition placeholder:text-gray-400 focus:border-etukas-red"
            />
            {message.length > 0 ? (
              <div className="mt-1.5 flex items-center justify-between text-[11px] text-gray-400">
                <span>
                  {trimmed.length < 3 ? "Enter at least 3 characters" : ""}
                </span>
                <span className="tabular-nums">
                  {message.length}/{MAX_FEEDBACK_LENGTH}
                </span>
              </div>
            ) : null}
          </div>

          {/* Order Help Card */}
          <button
            type="button"
            onClick={handleOpenSupport}
            className="flex w-full items-center gap-3.5 rounded-2xl border border-gray-100 bg-white p-4 text-left shadow-[0_6px_22px_rgba(17,17,17,0.08)] transition hover:border-etukas-red/25 hover:shadow-[0_8px_26px_rgba(17,17,17,0.11)] active:scale-[0.99]"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-gray-100 bg-gray-50">
              <Star
                size={24}
                strokeWidth={2}
                className="fill-amber-400 text-etukas-black"
              />
            </span>
            <div className="min-w-0">
              <p className="text-[15px] font-bold text-etukas-black">
                Need help with your order?
              </p>
              <p className="mt-0.5 text-[13px] text-gray-600">
                Get instant help from our customer support team
              </p>
            </div>
          </button>

          {/* Status Messages */}
          {errorMessage ? (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700"
            >
              {errorMessage}
            </div>
          ) : null}

          {submitted ? (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs font-semibold text-emerald-900"
            >
              <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-etukas-green" />
              <div>
                <p className="font-extrabold">Thank you! Your feedback has been submitted.</p>
                <p className="mt-0.5 font-normal text-emerald-800">
                  Our team reviews every customer suggestion to improve Etukas.
                </p>
              </div>
            </div>
          ) : null}
        </div>

        {/* Bottom Sticky-Style Submit Button */}
        <div className="mt-8 pt-4">
          <button
            type="submit"
            disabled={!canSubmit}
            className={`min-h-[50px] w-full rounded-xl px-5 py-3 text-[15px] font-bold transition ${
              canSubmit
                ? "bg-etukas-red text-white shadow-md shadow-red-500/20 hover:bg-red-700 active:scale-[0.99]"
                : "cursor-not-allowed bg-slate-400/80 text-white"
            }`}
          >
            {submitMutation.isPending ? "Submitting..." : "Submit feedback"}
          </button>
        </div>
      </form>
    </main>
  );
}
