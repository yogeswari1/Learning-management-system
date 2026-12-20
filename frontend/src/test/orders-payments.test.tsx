import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { clearTokens, setTokens } from "@/lib/auth-storage";
import { OrdersPaymentsPage } from "@/pages/orders/OrdersPaymentsPage";

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("Super Admin Orders & Payments Real API Integration (Phase 4.1)", () => {
  beforeEach(() => {
    clearTokens();
    setTokens({
      access: "admin-access-token",
      refresh: "admin-refresh-token",
      role: "super_admin",
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    clearTokens();
  });

  it("loads PostgreSQL orders, filters by status/search, and opens invoice detail drawer", async () => {
    const user = userEvent.setup();
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input) => {
        const url = String(input);
        if (url.includes("status=refunded")) {
          return jsonResponse({
            count: 0,
            next: null,
            previous: null,
            summary: {
              total_revenue: 0,
              paid_count: 0,
              pending_count: 0,
              refunded_count: 0,
            },
            results: [],
          });
        }
        return jsonResponse({
          count: 1,
          next: null,
          previous: null,
          summary: {
            total_revenue: 149,
            paid_count: 1,
            pending_count: 0,
            refunded_count: 0,
          },
          results: [
            {
              id: "enr-1",
              order_number: "ORD-ENR1",
              enrollment_id: "enr-1",
              learner_name: "Priya Nair",
              learner_email: "priya@example.com",
              course_id: "c-1",
              course_title: "Enterprise Django Systems",
              amount: 149,
              currency: "USD",
              payment_method: "LMS Checkout",
              status: "paid",
              enrollment_status: "active",
              created_at: "2026-12-18T10:00:00Z",
            },
          ],
        });
      });

    render(
      <MemoryRouter>
        <OrdersPaymentsPage />
      </MemoryRouter>
    );

    expect(await screen.findByText("ORD-ENR1")).toBeInTheDocument();
    expect(screen.getByText("Enterprise Django Systems")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /View/i }));
    expect(
      await screen.findByText(/Invoice Detail · ORD-ENR1/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Refunded" }));
    expect(
      await screen.findByText("No orders match your filters")
    ).toBeInTheDocument();

    expect(fetchSpy).toHaveBeenCalled();
  });

  it("displays API error banner and retries cleanly", async () => {
    const user = userEvent.setup();
    let calls = 0;
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => {
      calls += 1;
      if (calls === 1) {
        return jsonResponse({ detail: "Super Admin privileges required." }, 403);
      }
      return jsonResponse({
        count: 0,
        next: null,
        previous: null,
        summary: {
          total_revenue: 0,
          paid_count: 0,
          pending_count: 0,
          refunded_count: 0,
        },
        results: [],
      });
    });

    render(
      <MemoryRouter>
        <OrdersPaymentsPage />
      </MemoryRouter>
    );

    expect(
      await screen.findByText(/Super Admin privileges required/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Retry/i }));
    await waitFor(() => {
      expect(screen.getByText("No orders recorded yet")).toBeInTheDocument();
    });
  });
});
