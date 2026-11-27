import type { ReactNode } from "react";
import { SizaHeader } from "@/components/SizaHeader";

export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <main className="admin-shell">
      <SizaHeader />
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-3 flex justify-end">
        <form action="/api/auth/logout" method="post">
          <button
            type="submit"
            className="text-xs font-semibold text-neutral-600 hover:text-black px-3 py-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 transition-colors cursor-pointer"
          >
            Sign out
          </button>
        </form>
      </div>
      {children}
    </main>
  );
}

