"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  MapPin,
  Phone,
  MessageSquare,
  CheckCircle2,
  KeyRound,
  ExternalLink,
  Send,
  Navigation,
  Loader2,
} from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";
import { NoShowShieldPanel } from "@/components/NoShowShieldPanel";
import { OnMyWayButton } from "@/components/OnMyWayButton";
import { HelperSafetyReportModal } from "@/components/HelperSafetyReportModal";

export type ActiveJobData = {
  bookingId: string;
  slot?: number;
  status: string;
  suburb: string;
  addressLine?: string | null;
  hostFirstName?: string | null;
  hostPhone?: string | null;
  startAt: string;
  services?: string[];
  accessNotes?: string | null;
  payPerHelperCents: number | string;
  transportPerHelperCents: number | string;
  checkedInAt?: string | null;
};

type MessageItem = {
  id: string;
  booking_id: string;
  sender_id: string;
  sender_role: "host" | "helper" | "admin";
  sender_first_name: string;
  message: string;
  created_at: string;
};

export function HelperActiveJobPanel({
  job,
  showDetailsHeader = true,
}: {
  job: ActiveJobData;
  showDetailsHeader?: boolean;
}) {
  const router = useRouter();
  const [checkInCode, setCheckInCode] = useState("");
  const [checkingIn, setCheckingIn] = useState(false);
  const [checkInSuccess, setCheckInSuccess] = useState(Boolean(job.checkedInAt));
  const [checkInError, setCheckInError] = useState<string | null>(null);

  const [completing, setCompleting] = useState(false);
  const [completeError, setCompleteError] = useState<string | null>(null);
  const [completed, setCompleted] = useState(job.status === "completed");

  const [chatMessages, setChatMessages] = useState<MessageItem[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [sendingMessage, setSendingMessage] = useState(false);

  useEffect(() => {
    setCheckInSuccess(Boolean(job.checkedInAt));
    setCompleted(job.status === "completed");
  }, [job.checkedInAt, job.status, job.bookingId]);

  useEffect(() => {
    let isMounted = true;
    async function loadMessages() {
      try {
        const res = await fetch(`/api/bookings/${job.bookingId}/messages`);
        const json = await res.json().catch(() => null);
        if (isMounted && json?.ok && Array.isArray(json.data)) {
          setChatMessages(json.data);
        }
      } catch {
        // Fallback gracefully
      }
    }
    loadMessages();

    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const roomChannel = supabase
      .channel(`job_room:${job.bookingId}`)
      .on(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        "postgres_changes" as any,
        {
          event: "INSERT",
          schema: "public",
          table: "booking_messages",
          filter: `booking_id=eq.${job.bookingId}`,
        },
        (payload: { new?: MessageItem }) => {
          if (payload.new) {
            setChatMessages((prev) =>
              prev.some((m) => m.id === payload.new!.id) ? prev : [...prev, payload.new!],
            );
          }
        },
      )
      .subscribe();

    return () => {
      isMounted = false;
      supabase.removeChannel(roomChannel);
    };
  }, [job.bookingId]);

  const handleCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = checkInCode.replace(/\D/g, "");
    if (cleaned.length !== 6) {
      setCheckInError("Please enter the full 6-digit code from the host.");
      return;
    }

    setCheckInError(null);
    setCheckingIn(true);
    try {
      const res = await fetch("/api/helper/jobs/check-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId: job.bookingId,
          code: cleaned,
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok && data.data?.checkedIn) {
        setCheckInSuccess(true);
        router.refresh();
      } else {
        setCheckInError(data?.error?.message || "Invalid check-in code. Please confirm with host.");
      }
    } catch {
      setCheckInError("Network error. Please try again.");
    } finally {
      setCheckingIn(false);
    }
  };

  const handleCompleteJob = async () => {
    setCompleting(true);
    setCompleteError(null);
    try {
      const res = await fetch("/api/bookings/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId: job.bookingId }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok) {
        setCompleted(true);
        router.refresh();
      } else {
        setCompleteError(data?.error?.message || "Could not complete job yet.");
      }
    } catch {
      setCompleteError("Network error. Please try again.");
    } finally {
      setCompleting(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || sendingMessage) return;
    setSendingMessage(true);

    try {
      const text = newMessage.trim();
      setNewMessage("");
      const res = await fetch(`/api/bookings/${job.bookingId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok && data.data) {
        setChatMessages((prev) =>
          prev.some((m) => m.id === data.data.id) ? prev : [...prev, data.data],
        );
      }
    } catch {
      // Ignored
    } finally {
      setSendingMessage(false);
    }
  };

  const cashBalanceRands = (
    Number(BigInt(job.payPerHelperCents || 0) + BigInt(job.transportPerHelperCents || 0)) / 100
  ).toFixed(0);

  return (
    <div className="bg-white rounded-3xl p-6 sm:p-8 border border-neutral-200/80 shadow-sm space-y-6">
      {showDetailsHeader && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-100 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex size-2 rounded-full bg-emerald-500 animate-ping" />
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-emerald-600">
                Active Assignment {job.slot ? `· Slot #${job.slot}` : ""}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-neutral-900">
              {job.suburb}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-left sm:text-right">
              <span className="text-xs text-neutral-500">Agreed Direct Payout</span>
              <p className="text-2xl font-black text-neutral-900">R{cashBalanceRands}</p>
            </div>
            <HelperSafetyReportModal bookingId={job.bookingId} />
          </div>
        </div>
      )}

      {/* Unlocked Address & Host Details */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-neutral-500">
            <MapPin className="size-4 text-emerald-600" />
            <span>Unlocked Street Address</span>
          </div>
          <p className="text-sm font-bold text-neutral-900">
            {job.addressLine || `${job.suburb}, Johannesburg`}
          </p>
          <a
            href={`https://maps.google.com/?q=${encodeURIComponent(job.addressLine || job.suburb)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs text-emerald-700 font-semibold hover:underline pt-1"
          >
            <span>Open in Google Maps</span>
            <ExternalLink className="size-3" />
          </a>
        </div>

        <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-neutral-500">
            <Phone className="size-4 text-emerald-600" />
            <span>Host Contact</span>
          </div>
          <p className="text-sm font-bold text-neutral-900">
            {job.hostFirstName || "Host"} · {job.hostPhone || "Phone on file"}
          </p>
          {job.hostPhone && (
            <div className="flex items-center gap-2 pt-1">
              <a
                href={`tel:${job.hostPhone}`}
                className="px-3 py-1.5 rounded-lg bg-neutral-900 text-white text-xs font-semibold hover:bg-black transition-colors"
              >
                Call Host
              </a>
              <a
                href={`https://wa.me/${job.hostPhone.replace(/\D/g, "")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-500 transition-colors"
              >
                WhatsApp
              </a>
            </div>
          )}
        </div>
      </div>

      {/* Scheduled Date, Time & Scope Details */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-neutral-50 border border-neutral-200 text-xs">
        <div>
          <span className="font-semibold text-neutral-500 block">Scheduled Start Time:</span>
          <span className="text-neutral-900 font-medium">
            {new Intl.DateTimeFormat("en-ZA", {
              timeZone: "Africa/Johannesburg",
              weekday: "short",
              day: "numeric",
              month: "short",
              hour: "2-digit",
              minute: "2-digit",
            }).format(new Date(job.startAt))}
          </span>
        </div>
        {job.services && job.services.length > 0 && (
          <div>
            <span className="font-semibold text-neutral-500 block">Requested Services:</span>
            <div className="flex flex-wrap gap-1 mt-1">
              {job.services.map((svc) => (
                <span key={svc} className="px-2 py-0.5 rounded-full bg-neutral-200 text-neutral-800 text-[10px] font-bold capitalize">
                  {svc.replace(/_/g, " ")}
                </span>
              ))}
            </div>
          </div>
        )}
        {job.accessNotes && (
          <div className="col-span-full pt-1 border-t border-neutral-200">
            <span className="font-semibold text-neutral-500 block">Access & Gate Notes:</span>
            <p className="text-neutral-700 text-xs mt-0.5 leading-relaxed">{job.accessNotes}</p>
          </div>
        )}
      </div>

      {/* On My Way (prior to check-in) */}
      {!completed && !checkInSuccess && (
        <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-neutral-700">
            <Navigation className="size-3.5" />
            <span>On My Way ETA</span>
          </div>
          <OnMyWayButton bookingId={job.bookingId} startAt={job.startAt} />
        </div>
      )}

      {/* Arrival Check-In Code Section */}
      <div className="p-5 sm:p-6 rounded-2xl bg-neutral-950 text-white space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KeyRound className="size-5 text-emerald-400" />
            <h3 className="text-base font-bold text-white">Arrival Check-In Confirmation</h3>
          </div>
          {checkInSuccess && (
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-semibold border border-emerald-500/40">
              Checked In ✓
            </span>
          )}
        </div>

        {completed ? (
          <div className="space-y-3">
            <p className="text-xs text-emerald-300 leading-relaxed">
              Job completed & confirmed. Thank you for working with siZa!
            </p>
            <Link
              href="/helper"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-black text-xs font-semibold"
            >
              Back to Helper Hub
            </Link>
          </div>
        ) : checkInSuccess ? (
          <div className="space-y-3">
            <p className="text-xs text-emerald-300 leading-relaxed">
              You have checked in for this job. Collect your cash balance below, then tap Complete Job when finished.
            </p>
            <button
              type="button"
              onClick={handleCompleteJob}
              disabled={completing}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold transition-all cursor-pointer"
            >
              {completing ? <Loader2 className="size-3.5 animate-spin" /> : <CheckCircle2 className="size-3.5" />}
              <span>{completing ? "Completing..." : "Complete Job"}</span>
            </button>
            {completeError && <p className="text-xs text-rose-400">{completeError}</p>}
          </div>
        ) : (
          <form onSubmit={handleCheckIn} className="space-y-3">
            <p className="text-xs text-neutral-300 leading-relaxed">
              Ask your host for their 6-digit access code upon entering the premises to log arrival.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                inputMode="numeric"
                maxLength={8}
                value={checkInCode}
                onChange={(e) => setCheckInCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="Enter 6-digit code"
                className="w-48 px-4 py-2.5 rounded-xl bg-white/10 border border-white/20 text-white font-mono text-center tracking-widest text-base focus:outline-none focus:ring-2 focus:ring-emerald-400"
                required
              />
              <button
                type="submit"
                disabled={checkingIn || checkInCode.replace(/\D/g, "").length !== 6}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold transition-all cursor-pointer"
              >
                {checkingIn ? "Verifying..." : "Confirm Arrival"}
              </button>
            </div>
            {checkInError && <p className="text-xs text-rose-400">{checkInError}</p>}
          </form>
        )}
      </div>

      {/* On-Site Cash Confirmation & 4-Point No-Show Shield */}
      {!completed && (
        <NoShowShieldPanel
          bookingId={job.bookingId}
          cashBalanceRands={cashBalanceRands}
          hasInAppMessage={chatMessages.some((m) => m.sender_role === "helper")}
        />
      )}

      {/* Realtime Job Room Chat */}
      <div className="space-y-3 pt-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-neutral-900">
            <MessageSquare className="size-4 text-emerald-600" />
            <span>Job Room: Direct Host Coordination</span>
          </div>
          <span className="text-[10px] text-emerald-700 font-mono bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
            Live Room Active
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 h-64 overflow-y-auto space-y-3">
          {chatMessages.length > 0 ? (
            chatMessages.map((msg) => {
              const isMe = msg.sender_role === "helper";
              return (
                <div key={msg.id} className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}>
                  <div
                    className={`max-w-[80%] p-3 rounded-2xl text-xs ${
                      isMe
                        ? "bg-neutral-900 text-white rounded-br-xs"
                        : "bg-white text-neutral-900 border border-neutral-200 rounded-bl-xs"
                    }`}
                  >
                    <span className="block text-[10px] font-bold opacity-60 mb-0.5">
                      {msg.sender_first_name} ({msg.sender_role})
                    </span>
                    <p className="leading-relaxed">{msg.message}</p>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="h-full flex items-center justify-center text-xs text-neutral-400">
              <span>No messages yet. Send a note to your host.</span>
            </div>
          )}
        </div>

        <form onSubmit={handleSendMessage} className="flex items-center gap-2">
          <input
            type="text"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder="Write a message to host (e.g. at the gate)..."
            className="flex-1 px-4 py-2.5 rounded-xl border border-neutral-300 text-xs focus:outline-none focus:ring-2 focus:ring-black"
          />
          <button
            type="submit"
            disabled={sendingMessage || !newMessage.trim()}
            className="p-2.5 rounded-xl bg-neutral-900 hover:bg-black text-white transition-colors cursor-pointer disabled:opacity-50"
            aria-label="Send message"
          >
            <Send className="size-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
