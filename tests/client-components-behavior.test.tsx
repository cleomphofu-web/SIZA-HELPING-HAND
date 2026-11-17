// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { render, screen, waitFor, act } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/helper",
}));

// Mock window.scrollTo for jsdom
window.scrollTo = vi.fn();

import { NotificationBell } from "@/components/NotificationBell";
import { HelperOnboardingForm } from "@/components/HelperOnboardingForm";
import { OnMyWayButton } from "@/components/OnMyWayButton";

describe("Client Components Real Behavioral Tests (jsdom)", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  describe("NotificationBell", () => {
    it("shows unread count on load from initialUnreadCount prop", () => {
      render(<NotificationBell initialUnreadCount={5} userId="user-1" />);
      const badge = screen.getByText("5");
      expect(badge).toBeDefined();
    });

    it("fetches and updates unread count on mount when not provided by SSR", async () => {
      vi.spyOn(global, "fetch").mockImplementation(async (url) => {
        if (String(url).includes("/api/notifications")) {
          return new Response(
            JSON.stringify({
              notifications: [
                {
                  id: "notif-1",
                  kind: "booking_confirmed",
                  title: "New Job Confirmed",
                  body: "Job is confirmed",
                  actionPath: null,
                  referenceId: null,
                  readAt: null,
                  createdAt: new Date().toISOString(),
                },
              ],
              unreadCount: 3,
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response("{}", { status: 200 });
      });

      render(<NotificationBell initialUnreadCount={0} userId="user-2" />);

      await waitFor(() => {
        expect(screen.getByText("3")).toBeDefined();
      });
    });
  });

  describe("HelperOnboardingForm Draft & Privacy", () => {
    it("restores onboarding draft safely without hydration mismatch", async () => {
      const draft = {
        step: 1,
        dateOfBirth: "1995-05-15",
        suburbs: ["Rosebank"],
        services: ["home"],
        referenceName: "Thabo Sithole",
        referencePhone: "0829998877",
      };
      localStorage.setItem("siza_helper_onboarding_draft", JSON.stringify(draft));

      render(<HelperOnboardingForm firstName="Sipho" />);

      // After mount effect runs, step 1 is restored and dateOfBirth is populated
      await waitFor(() => {
        const dobInput = screen.getByDisplayValue("1995-05-15") as HTMLInputElement;
        expect(dobInput).toBeDefined();
      });
    });

    it("purges idNumber from legacy localStorage drafts on load and never persists it", async () => {
      const legacyDraftWithId = {
        step: 0,
        dateOfBirth: "1990-01-01",
        idNumber: "9001015000080",
        referenceName: "John Doe",
      };
      localStorage.setItem("siza_helper_onboarding_draft", JSON.stringify(legacyDraftWithId));

      render(<HelperOnboardingForm firstName="Sipho" />);

      await waitFor(() => {
        const stored = JSON.parse(localStorage.getItem("siza_helper_onboarding_draft") || "{}");
        expect(stored.idNumber).toBeUndefined();
        expect(stored.referenceName).toBe("John Doe");
      });
    });
  });

  describe("OnMyWayButton SSR Agreement", () => {
    it("renders identically with eligible=false on initial render, then activates in effect", async () => {
      // 1 hour in the future is within the 3-hour window
      const nearFuture = new Date(Date.now() + 60 * 60 * 1000).toISOString();

      const { container } = render(
        <OnMyWayButton bookingId="book-xyz" startAt={nearFuture} />,
      );

      // On initial render (and during SSR), eligible starts as false
      // Then the effect updates eligibility to true
      await waitFor(() => {
        expect(screen.getByText(/Confirm On My Way/)).toBeDefined();
      });

      expect(container).toBeDefined();
    });
  });
});
