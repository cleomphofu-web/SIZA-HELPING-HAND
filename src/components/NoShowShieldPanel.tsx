"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { MapPin, Camera, ShieldAlert, Banknote, CheckCircle2, Loader2 } from "lucide-react";

type NoShowShieldPanelProps = {
  bookingId: string;
  cashBalanceRands: string;
  initialCashConfirmed?: boolean;
  initialGateArrivedAt?: string | null;
  hasInAppMessage: boolean;
  onCashConfirmed?: () => void;
};

async function loadImageSource(file: File): Promise<{
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        width: bitmap.width,
        height: bitmap.height,
        draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
        cleanup: () => bitmap.close?.(),
      };
    } catch {
      // Fallback to HTMLImageElement on mobile browsers where createImageBitmap rejects EXIF/HEIC
    }
  }

  const objectUrl = URL.createObjectURL(file);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Could not decode image"));
    el.src = objectUrl;
  });

  return {
    width: img.naturalWidth || img.width,
    height: img.naturalHeight || img.height,
    draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
    cleanup: () => URL.revokeObjectURL(objectUrl),
  };
}

/**
 * Compresses an image file in the browser using <canvas>:
 * max width 1024px, JPEG quality 0.7 (< 200KB target).
 */
async function compressGatePhoto(file: File): Promise<Blob> {
  const source = await loadImageSource(file);
  try {
    const scale = source.width > 1024 ? 1024 / source.width : 1;
    const targetW = Math.max(1, Math.round(source.width * scale));
    const targetH = Math.max(1, Math.round(source.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D context unavailable");
    source.draw(ctx, targetW, targetH);

    let quality = 0.7;
    let blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/jpeg", quality),
    );
    while (blob && blob.size > 200_000 && quality > 0.3) {
      quality = Number((quality - 0.1).toFixed(1));
      blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/jpeg", quality),
      );
    }
    if (!blob) throw new Error("Photo compression produced an empty file");
    return blob;
  } finally {
    source.cleanup();
  }
}

export function NoShowShieldPanel({
  bookingId,
  cashBalanceRands,
  initialCashConfirmed = false,
  initialGateArrivedAt = null,
  hasInAppMessage,
  onCashConfirmed,
}: NoShowShieldPanelProps) {
  const router = useRouter();
  const [cashConfirmed, setCashConfirmed] = useState(initialCashConfirmed);
  const [cashPending, setCashPending] = useState(false);
  const [cashError, setCashError] = useState<string | null>(null);

  const [gateArrivedAt, setGateArrivedAt] = useState<string | null>(initialGateArrivedAt);
  const [gatePending, setGatePending] = useState(false);
  const [gateError, setGateError] = useState<string | null>(null);

  const [photoUploading, setPhotoUploading] = useState(false);
  const [claimSuccess, setClaimSuccess] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);

  const handleConfirmCash = async () => {
    setCashPending(true);
    setCashError(null);
    try {
      const res = await fetch("/api/helper/jobs/confirm-cash", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.ok) {
        setCashConfirmed(true);
        onCashConfirmed?.();
        router.refresh();
      } else {
        setCashError(json?.error?.message || "Could not confirm cash receipt.");
      }
    } catch {
      setCashError("Network error. Please try again.");
    } finally {
      setCashPending(false);
    }
  };

  const handleArrivedAtGate = () => {
    setGatePending(true);
    setGateError(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGateError("GPS location is required to verify arrival at the gate.");
      setGatePending(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await fetch("/api/helper/jobs/gate-arrive", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              bookingId,
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
            }),
          });
          const json = await res.json().catch(() => null);
          if (res.ok && json?.ok) {
            setGateArrivedAt(json.data.gateArrivedAt);
            router.refresh();
          } else {
            setGateError(json?.error?.message || "Must be within 100m of the property gate.");
          }
        } catch {
          setGateError("Network error logging gate arrival.");
        } finally {
          setGatePending(false);
        }
      },
      () => {
        setGateError("Could not read GPS location. Enable location services and retry.");
        setGatePending(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const handleGatePhotoCapture = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoUploading(true);
    setClaimError(null);

    try {
      const compressed = await compressGatePhoto(file);
      const formData = new FormData();
      formData.append("bookingId", bookingId);
      formData.append("photo", compressed, "gate-photo.jpg");

      const uploadRes = await fetch("/api/helper/jobs/no-show-photo", {
        method: "POST",
        body: formData,
      });
      const uploadJson = await uploadRes.json().catch(() => null);

      if (!uploadRes.ok || !uploadJson?.ok || !uploadJson.data?.path) {
        const msg = uploadJson?.error?.message || "Could not upload gate photo.";
        if (process.env.NODE_ENV !== "production") {
          console.error("[NoShowShieldPanel] Photo upload error:", uploadJson);
        }
        setClaimError(`${msg} Please retake and try again.`);
        return;
      }

      const res = await fetch("/api/helper/jobs/no-show-claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId,
          noShowPhotoUrl: uploadJson.data.path,
          callAttemptLogged: hasInAppMessage,
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.ok) {
        setClaimSuccess(true);
        router.refresh();
      } else {
        setClaimError(json?.error?.message || "No-show claim requirements not yet met.");
      }
    } catch (err) {
      if (process.env.NODE_ENV !== "production") {
        console.error("[NoShowShieldPanel] Gate photo failure:", err);
      }
      setClaimError("Could not process or upload your gate photo. Please check your connection and try again.");
    } finally {
      setPhotoUploading(false);
      e.target.value = "";
    }
  };

  const waitTargetTime = gateArrivedAt
    ? new Date(Date.parse(gateArrivedAt) + 15 * 60 * 1000).toLocaleTimeString("en-ZA", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Africa/Johannesburg",
      })
    : null;

  return (
    <div className="space-y-4">
      {/* On-Site Cash Confirmation */}
      <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Banknote className="size-4 text-emerald-700" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-950">
              On-Site Cash Handover
            </h4>
          </div>
          {cashConfirmed && (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
              <CheckCircle2 className="size-3.5" />
              Cash Confirmed
            </span>
          )}
        </div>
        {!cashConfirmed ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-emerald-900">
              Collect <strong>R{cashBalanceRands}</strong> in cash from the host before completing the job.
            </p>
            <button
              type="button"
              onClick={handleConfirmCash}
              disabled={cashPending}
              className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer shrink-0"
            >
              {cashPending ? "Saving..." : `Confirm R${cashBalanceRands} Cash Received`}
            </button>
          </div>
        ) : (
          <p className="text-xs text-emerald-800">
            R{cashBalanceRands} cash receipt logged. You may now complete the job with the host&apos;s code.
          </p>
        )}
        {cashError && <p className="text-xs text-red-700">{cashError}</p>}
      </div>

      {/* 4-Point Objective No-Show Shield */}
      <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldAlert className="size-4 text-[#E87A41]" />
          <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-900">
            4-Point Gate No-Show Shield (R100 Protection)
          </h4>
        </div>
        <p className="text-[11px] text-neutral-600 leading-relaxed">
          If the host is unreachable at the property: (1) tap Arrived at Gate within 100m, (2) wait 15 minutes, (3) message/call the host in-app, (4) take a live camera photo of the gate.
        </p>

        {!gateArrivedAt ? (
          <button
            type="button"
            onClick={handleArrivedAtGate}
            disabled={gatePending}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-neutral-900 hover:bg-black text-white text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
          >
            {gatePending ? <Loader2 className="size-3.5 animate-spin" /> : <MapPin className="size-3.5 text-[#E87A41]" />}
            <span>{gatePending ? "Checking 100m GPS..." : "Arrived at Gate"}</span>
          </button>
        ) : claimSuccess ? (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-medium">
            R100 no-show compensation has been credited to your helper ledger.
          </div>
        ) : (
          <div className="space-y-3">
            <div className="text-xs text-neutral-800">
              Gate arrival logged. Wait until <strong>{waitTargetTime}</strong> (15 min), send a message in the Job Room, then upload a live gate photo:
            </div>
            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#E87A41] hover:bg-[#d66a32] text-white text-xs font-semibold cursor-pointer transition-colors">
              {photoUploading ? <Loader2 className="size-3.5 animate-spin" /> : <Camera className="size-3.5" />}
              <span>{photoUploading ? "Compressing & Uploading..." : "Take Live Gate Photo"}</span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleGatePhotoCapture}
                disabled={photoUploading}
                className="sr-only"
              />
            </label>
          </div>
        )}

        {gateError && <p className="text-xs text-red-700">{gateError}</p>}
        {claimError && <p className="text-xs text-red-700">{claimError}</p>}
      </div>
    </div>
  );
}
