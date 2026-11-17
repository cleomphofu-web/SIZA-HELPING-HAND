import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

import { OnMyWayButton } from "@/components/OnMyWayButton";
import { NotificationBell } from "@/components/NotificationBell";
import { ExpandableJobFeed } from "@/components/ui/expandable-job-card";
import { HelperOnboardingForm } from "@/components/HelperOnboardingForm";
import { HelperHomeDashboard } from "@/components/HelperHomeDashboard";

describe("Fixed Components - Task 2 Verifications", () => {
  describe("OnMyWayButton", () => {
    it("renders ETA options when startAt is within 3 hours", () => {
      const nearFuture = new Date(Date.now() + 60 * 60 * 1000).toISOString();
      const html = renderToStaticMarkup(
        createElement(OnMyWayButton, {
          bookingId: "booking-123",
          startAt: nearFuture,
        }),
      );

      expect(html).toContain("Estimated arrival time");
      expect(html).toContain("~30 mins");
      expect(html).toContain("Confirm On My Way");
    });

    it("renders scheduled lock card with proper escaped quotes when startAt is far in the future", () => {
      const farFuture = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      const html = renderToStaticMarkup(
        createElement(OnMyWayButton, {
          bookingId: "booking-456",
          startAt: farFuture,
        }),
      );

      expect(html).toContain("Scheduled for");
      expect(html).toContain("departure alert unlocks 3 hours before");
      expect(html).not.toContain("Confirm On My Way");
    });
  });

  describe("NotificationBell", () => {
    it("renders bell trigger with unread badge", () => {
      const html = renderToStaticMarkup(
        createElement(NotificationBell, {
          initialUnreadCount: 3,
          userId: "user-test-1",
        }),
      );

      expect(html).toContain("<button");
      expect(html).toContain("3");
    });

    it("renders bell trigger without badge when unread is 0", () => {
      const html = renderToStaticMarkup(
        createElement(NotificationBell, {
          initialUnreadCount: 0,
        }),
      );

      expect(html).toContain("<button");
      expect(html).not.toContain("sr-only");
    });
  });

  describe("ExpandableJobFeed", () => {
    it("renders empty container when offers are empty", () => {
      const html = renderToStaticMarkup(
        createElement(ExpandableJobFeed, {
          offers: [],
        }),
      );

      expect(html).toContain('class="space-y-3"');
    });

    it("renders offer items when offers are available", () => {
      const html = renderToStaticMarkup(
        createElement(ExpandableJobFeed, {
          offers: [
            {
              id: "b-1",
              slot: 1,
              suburb: "Rosebank",
              payPerHelperCents: 35000,
              transportPerHelperCents: 10000,
              services: ["Standard Home Clean"],
              startAt: "2026-11-20T08:00:00Z",
              endAt: "2026-11-20T12:00:00Z",
            },
          ],
        }),
      );

      expect(html).toContain("Rosebank");
      expect(html).toContain("Slot #1");
      expect(html).toContain("View Scope");
      expect(html).toContain("100% Direct Pay");
    });
  });

  describe("HelperOnboardingForm", () => {
    it("renders onboarding greeting with first name", () => {
      const html = renderToStaticMarkup(
        createElement(HelperOnboardingForm, {
          firstName: "Lerato",
        }),
      );

      expect(html).toContain("Lerato");
    });
  });

  describe("HelperHomeDashboard", () => {
    it("renders navigation tabs and introductory banner", () => {
      const html = renderToStaticMarkup(
        createElement(HelperHomeDashboard, {
          profile: {
            firstName: "Nomsa",
            lastName: "Khumalo",
            phone: "0821234567",
          },
          helper: {
            id: "u-1",
            status: "approved",
            suburbs: ["Rosebank", "Sandton"],
            services: ["home"],
            jobTitle: "Home Cleaner",
            bio: "Experienced helper",
            subscriptionStatus: "active",
            subscriptionPaidUntil: new Date(Date.now() + 10 * 86400000).toISOString(),
            firstJobCompletedAt: null,
          },
          offers: [],
          assignedJobs: [],
        }),
      );

      expect(html).toContain("Nearby");
      expect(html).toContain("Active");
      expect(html).toContain("Earnings");
      expect(html).toContain("Introductory Free Job");
    });
  });
});
