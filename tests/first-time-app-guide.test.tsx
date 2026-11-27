// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import {
  FirstTimeAppGuide,
  getGuideStorageKey,
} from "@/components/onboarding/FirstTimeAppGuide";

describe("FirstTimeAppGuide", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("auto-opens on first visit for helper, advances through 3 steps, and persists completion", async () => {
    render(<FirstTimeAppGuide role="helper" userId="helper-1" />);

    await waitFor(() => {
      expect(screen.getByText("Set Your Suburb")).toBeDefined();
      expect(screen.getByText("1 / 3")).toBeDefined();
    });

    fireEvent.click(screen.getByText("Next"));
    await waitFor(() => {
      expect(screen.getByText("Inspect & Claim")).toBeDefined();
      expect(screen.getByText("2 / 3")).toBeDefined();
    });

    fireEvent.click(screen.getByText("Next"));
    await waitFor(() => {
      expect(screen.getByText("Check-In & Offline Protection")).toBeDefined();
      expect(screen.getByText("3 / 3")).toBeDefined();
    });

    fireEvent.click(screen.getByText(/Got it, let's go/i));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });

    expect(localStorage.getItem(getGuideStorageKey("helper", "helper-1"))).toBe(
      "true",
    );
  });

  it("does not re-trigger on refresh after skipping and supports replay event for host", async () => {
    const { unmount } = render(<FirstTimeAppGuide role="host" userId="host-1" />);

    await waitFor(() => {
      expect(screen.getByText("Create & Fund Safely")).toBeDefined();
    });

    fireEvent.click(screen.getByText("Skip tour"));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    expect(localStorage.getItem(getGuideStorageKey("host", "host-1"))).toBe(
      "true",
    );

    unmount();

    // Remounting should NOT show the guide
    render(<FirstTimeAppGuide role="host" userId="host-1" />);
    expect(screen.queryByRole("dialog")).toBeNull();

    // Dispatching replay event relaunches the guide
    window.dispatchEvent(new CustomEvent("siza:replay-guide"));
    await waitFor(() => {
      expect(screen.getByText("Create & Fund Safely")).toBeDefined();
    });
  });
});
