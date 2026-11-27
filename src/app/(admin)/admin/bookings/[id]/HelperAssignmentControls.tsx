"use client";

import { useState } from "react";
import { assignHelpers } from "@/app/(admin)/admin/bookings/actions";

type ShortlistHelper = { index: number; rateNote: string; profile: { first_name: string; phone: string } };

export function AssignmentControls({ bookingId, helpers, version }: { bookingId: string; helpers: ShortlistHelper[]; version: string }) {
  const [selected, setSelected] = useState<number[]>([]);
  const [isPending, setIsPending] = useState(false);

  const handleAssign = async () => {
    setIsPending(true);
    try {
      await assignHelpers(bookingId, { indexes: selected, version });
    } finally {
      setIsPending(false);
    }
  };

  if (!helpers.length) {
    return <p className="text-sm text-neutral-500 py-2">No eligible helpers available for assignment right now.</p>;
  }

  return (
    <div className="space-y-4">
      <ul className="space-y-2">
        {helpers.map((helper) => {
          const isChecked = selected.includes(helper.index);
          return (
            <li
              key={helper.index}
              className={`p-3 rounded-xl border transition-colors cursor-pointer ${isChecked
                  ? "bg-neutral-50 border-neutral-900"
                  : "bg-white border-neutral-200 hover:border-neutral-300"
                }`}
            >
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={(event) =>
                    setSelected(
                      event.target.checked
                        ? [...selected, helper.index]
                        : selected.filter((index) => index !== helper.index)
                    )
                  }
                  className="mt-1 size-4 rounded border-neutral-300 text-black focus:ring-black"
                />
                <div className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-neutral-900">
                    {helper.profile.first_name}
                  </span>
                  <span className="block text-xs text-neutral-500 mt-0.5">
                    {helper.profile.phone} {helper.rateNote ? `· ${helper.rateNote}` : ""}
                  </span>
                </div>
              </label>
            </li>
          );
        })}
      </ul>
      <button
        disabled={!selected.length || isPending}
        onClick={handleAssign}
        className="w-full py-2.5 px-4 rounded-xl bg-black text-white text-xs font-semibold hover:bg-neutral-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        type="button"
      >
        {isPending ? "Assigning…" : `Assign selected (${selected.length})`}
      </button>
    </div>
  );
}
