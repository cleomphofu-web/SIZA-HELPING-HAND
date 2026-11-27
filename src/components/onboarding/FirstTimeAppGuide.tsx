"use client";

import React, { useEffect, useState, useCallback } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Sparkles, X, ArrowRight, Check } from "lucide-react";

export type GuideRole = "helper" | "host";

type GuideStep = {
  target: string;
  title: string;
  body: string;
};

const HELPER_STEPS: GuideStep[] = [
  {
    target: "gooey-location-setter",
    title: "Set Your Suburb",
    body: "Tap here to set your active Johannesburg or Vaal suburb. We'll instantly show open turnovers near you.",
  },
  {
    target: "helper-job-feed",
    title: "Inspect & Claim",
    body: "Tap any job card to review host trust badges, checklists, and your 100% direct ZAR payout before claiming.",
  },
  {
    target: "helper-lifecycle-tabs",
    title: "Check-In & Offline Protection",
    body: "Complete your SA ID check once to accept jobs. Your active job details and check-in codes even save offline if gate signal drops.",
  },
];

const HOST_STEPS: GuideStep[] = [
  {
    target: "host-create-job-cta",
    title: "Create & Fund Safely",
    body: "Post your turnover checklist and pay securely via Yoco. Funds are held safely until your helper arrives.",
  },
  {
    target: "host-bento-grid",
    title: "Live Bento Overview",
    body: "Monitor active bookings, helper arrival status, and property stats in real time.",
  },
  {
    target: "host-active-tracker",
    title: "Secure Check-In Code",
    body: "Share your unique check-in code when your verified helper arrives to start the session.",
  },
];

export function getGuideStorageKey(role: GuideRole, userId?: string): string {
  return `siza_guide_completed_${role}_${userId || "anon"}`;
}

type SpotlightRect = {
  top: number;
  left: number;
  width: number;
  height: number;
};

type FirstTimeAppGuideProps = {
  role: GuideRole;
  userId?: string;
  forceOpen?: boolean;
  onClose?: () => void;
};

export function FirstTimeAppGuide({
  role,
  userId,
  forceOpen = false,
  onClose,
}: FirstTimeAppGuideProps) {
  const steps = role === "helper" ? HELPER_STEPS : HOST_STEPS;
  const [isOpen, setIsOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [spotlightRect, setSpotlightRect] = useState<SpotlightRect | null>(null);

  const storageKey = getGuideStorageKey(role, userId);

  const measureTarget = useCallback((targetId: string) => {
    if (typeof document === "undefined") return;
    const el = document.querySelector(`[data-guide-target="${targetId}"]`);
    if (!el) {
      setSpotlightRect(null);
      return;
    }
    const rect = el.getBoundingClientRect();
    const inViewport =
      rect.width > 0 &&
      rect.height > 0 &&
      rect.bottom > 0 &&
      rect.top < window.innerHeight &&
      rect.right > 0 &&
      rect.left < window.innerWidth;

    if (!inViewport) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      // Re-measure after scroll settles
      setTimeout(() => {
        const updated = el.getBoundingClientRect();
        if (updated.width > 0 && updated.height > 0) {
          setSpotlightRect({
            top: updated.top - 6,
            left: updated.left - 6,
            width: updated.width + 12,
            height: updated.height + 12,
          });
        } else {
          setSpotlightRect(null);
        }
      }, 320);
      return;
    }

    setSpotlightRect({
      top: rect.top - 6,
      left: rect.left - 6,
      width: rect.width + 12,
      height: rect.height + 12,
    });
  }, []);

  // Hydration-safe initial check + replay listener
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const isReplayQuery = params.get("guide") === "replay";
      const completed = localStorage.getItem(storageKey) === "true";

      if (forceOpen || isReplayQuery || !completed) {
        setStepIndex(0);
        setIsOpen(true);
      }
    } catch {
      // Ignore storage errors
    }

    const handleReplay = () => {
      try {
        localStorage.removeItem(storageKey);
      } catch {
        // Ignore
      }
      setStepIndex(0);
      setIsOpen(true);
    };

    window.addEventListener("siza:replay-guide", handleReplay);
    return () => window.removeEventListener("siza:replay-guide", handleReplay);
  }, [storageKey, forceOpen]);

  // Measure active target whenever open or step changes
  useEffect(() => {
    if (!isOpen) return;
    const currentStep = steps[stepIndex];
    if (!currentStep) return;

    measureTarget(currentStep.target);
    const onResize = () => measureTarget(currentStep.target);
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onResize, { passive: true });
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onResize);
    };
  }, [isOpen, stepIndex, steps, measureTarget]);

  const completeGuide = useCallback(() => {
    try {
      localStorage.setItem(storageKey, "true");
      // Clean ?guide=replay from URL if present without reload
      if (typeof window !== "undefined" && window.location.search.includes("guide=replay")) {
        const url = new URL(window.location.href);
        url.searchParams.delete("guide");
        window.history.replaceState({}, "", url.toString());
      }
    } catch {
      // Ignore storage errors
    }
    setIsOpen(false);
    setSpotlightRect(null);
    onClose?.();
  }, [storageKey, onClose]);

  const handleNext = () => {
    if (stepIndex < steps.length - 1) {
      setStepIndex((prev) => prev + 1);
    } else {
      completeGuide();
    }
  };

  const currentStep = steps[stepIndex];
  const isLastStep = stepIndex === steps.length - 1;

  return (
    <AnimatePresence>
      {isOpen && currentStep && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="App Guide"
          className="fixed inset-0 z-50 pointer-events-auto"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={completeGuide}
            className="fixed inset-0 bg-black/75 backdrop-blur-xs"
          />

          {/* Spotlight Ring around target element (when visible) */}
          {spotlightRect && (
            <motion.div
              layoutId="siza-guide-spotlight"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{
                opacity: 1,
                scale: 1,
                top: spotlightRect.top,
                left: spotlightRect.left,
                width: spotlightRect.width,
                height: spotlightRect.height,
              }}
              exit={{ opacity: 0 }}
              transition={{ type: "spring", stiffness: 360, damping: 32 }}
              className="fixed z-50 rounded-2xl pointer-events-none border-2 border-[#E87A41]"
              style={{
                boxShadow:
                  "0 0 0 4px rgba(232, 122, 65, 0.28), 0 0 28px rgba(232, 122, 65, 0.55)",
              }}
            />
          )}

          {/* Mobile Bottom-Sheet / Centered Fallback Card */}
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
            className={
              spotlightRect
                ? "fixed inset-x-0 bottom-0 sm:inset-x-auto sm:bottom-6 sm:left-1/2 sm:-translate-x-1/2 z-50 w-full sm:max-w-md px-0 sm:px-4"
                : "fixed inset-x-0 bottom-0 sm:inset-0 sm:m-auto sm:h-fit z-50 w-full sm:max-w-md px-0 sm:px-4"
            }
          >
            <div className="bg-[#141414] text-white border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 shadow-2xl pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))]">
              {/* Top row: badge + step counter + close */}
              <div className="flex items-center justify-between gap-3 mb-4">
                <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[#E87A41]/15 border border-[#E87A41]/30 text-[#E87A41] text-[11px] font-semibold uppercase tracking-wider">
                  <Sparkles className="size-3" />
                  <span>{role === "helper" ? "Helper Guide" : "Host Guide"}</span>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-xs font-mono text-neutral-400">
                    {stepIndex + 1} / {steps.length}
                  </span>
                  <button
                    type="button"
                    onClick={completeGuide}
                    aria-label="Close guide"
                    className="p-1.5 rounded-full text-neutral-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <X className="size-4" />
                  </button>
                </div>
              </div>

              {/* Content */}
              <h2 className="text-lg sm:text-xl font-bold tracking-tight text-white mb-2">
                {currentStep.title}
              </h2>
              <p className="text-sm text-neutral-300 leading-relaxed mb-6">
                {currentStep.body}
              </p>

              {/* Step dots + Actions */}
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  {steps.map((s, idx) => (
                    <span
                      key={s.target}
                      className={`h-1.5 rounded-full transition-all duration-300 ${
                        idx === stepIndex
                          ? "w-6 bg-[#E87A41]"
                          : "w-1.5 bg-white/20"
                      }`}
                    />
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={completeGuide}
                    className="px-3.5 py-2.5 rounded-xl text-xs font-semibold text-neutral-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    Skip tour
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#E87A41] hover:bg-[#d66a32] text-white text-xs font-semibold transition-colors shadow-lg shadow-[#E87A41]/20 cursor-pointer"
                  >
                    {isLastStep ? (
                      <>
                        <span>Got it, let&apos;s go</span>
                        <Check className="size-3.5" />
                      </>
                    ) : (
                      <>
                        <span>Next</span>
                        <ArrowRight className="size-3.5" />
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
