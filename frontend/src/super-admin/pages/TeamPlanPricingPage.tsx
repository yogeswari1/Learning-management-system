
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  DollarSign,
  Loader2,
  Save,
  Users,
} from "lucide-react";

import { authenticatedFetch } from "@/lib/api";
import {
  SaBadge,
  SaButton,
  SaNoticeBanner,
  SaPageHeader,
} from "@/super-admin/components/SaPrimitives";

interface TeamPlanPricing {
  price_per_seat: string | number | null;
  currency: string;
  is_active: boolean;
}

interface PricingResponse {
  detail?: string;
  pricing?: TeamPlanPricing;
}

export function TeamPlanPricingPage() {
  const [pricing, setPricing] = useState<TeamPlanPricing>({
    price_per_seat: null,
    currency: "INR",
    is_active: true,
  });

  const [price, setPrice] = useState("");
  const [currency, setCurrency] = useState("INR");
  const [isActive, setIsActive] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadPricing = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await authenticatedFetch(
        "/api/v1/organizations/admin/team-pricing/",
        { method: "GET" }
      );

      if (!response.ok) {
        throw new Error("Unable to load Team Plan pricing.");
      }

      const data = (await response.json()) as TeamPlanPricing;

      setPricing(data);
      setPrice(
        data.price_per_seat === null ? "" : String(data.price_per_seat)
      );
      setCurrency(data.currency || "INR");
      setIsActive(data.is_active);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while loading pricing."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPricing();
  }, [loadPricing]);

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    const amount = Number(price);

    if (!price.trim() || !Number.isFinite(amount) || amount <= 0) {
      setError("Enter a valid annual price greater than zero.");
      return;
    }

    if (!currency.trim()) {
      setError("Currency is required.");
      return;
    }

    setSaving(true);

    try {
      const response = await authenticatedFetch(
        "/api/v1/organizations/admin/team-pricing/",
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            price_per_seat: amount.toFixed(2),
            currency: currency.trim().toUpperCase(),
            is_active: isActive,
          }),
        }
      );

      const data = (await response.json()) as PricingResponse;

      if (!response.ok) {
        throw new Error(
          data.detail || "Unable to update Team Plan pricing."
        );
      }

      if (data.pricing) {
        setPricing(data.pricing);
        setPrice(
          data.pricing.price_per_seat === null
            ? ""
            : String(data.pricing.price_per_seat)
        );
        setCurrency(data.pricing.currency);
        setIsActive(data.pricing.is_active);
      }

      setSuccess("Team Plan pricing updated successfully.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while saving pricing."
      );
    } finally {
      setSaving(false);
    }
  };

  const hasPublishedPrice =
    pricing.is_active &&
    pricing.price_per_seat !== null &&
    Number(pricing.price_per_seat) > 0;

  return (
    <div className="space-y-5">
      <SaPageHeader
        title="Team Plan Pricing"
        description="Manage the common annual per-seat price displayed publicly on the HRX Team Plan."
      />

      <SaNoticeBanner tone="info" title="Global Team Plan Pricing">
        This price applies to the public Team Plan listing. Organization-specific
        subscription quotes remain separately managed through the organization
        pricing workflow.
      </SaNoticeBanner>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          {error}
        </div>
      )}

      {success && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700"
        >
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
          {success}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="sa-surface p-5 lg:col-span-2">
          <div className="mb-5 flex items-center gap-3">
            <div className="flex size-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <DollarSign className="size-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Annual Per-Seat Price
              </h2>
              <p className="text-xs text-slate-500">
                Configure the common public Team Plan rate.
              </p>
            </div>
          </div>

          {loading ? (
            <div className="flex items-center gap-2 py-8 text-sm text-slate-500">
              <Loader2 className="size-4 animate-spin" />
              Loading current pricing...
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label
                  htmlFor="team-price"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Annual price per team member
                </label>
                <input
                  id="team-price"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={price}
                  onChange={(event) => setPrice(event.target.value)}
                  placeholder="Enter annual price"
                  className="sa-input"
                  required
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  This is the price for one team member for one year.
                </p>
              </div>

              <div>
                <label
                  htmlFor="team-currency"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Currency
                </label>
                <select
                  id="team-currency"
                  value={currency}
                  onChange={(event) => setCurrency(event.target.value)}
                  className="sa-select"
                >
                  <option value="INR">INR - Indian Rupee</option>
                  <option value="USD">USD - US Dollar</option>
                </select>
              </div>

              <div className="rounded-xl border border-slate-200 p-3">
                <label className="flex cursor-pointer items-center justify-between gap-3">
                  <span>
                    <span className="block text-xs font-bold text-slate-800">
                      Publish Team Plan price
                    </span>
                    <span className="mt-1 block text-[11px] text-slate-500">
                      When disabled, the public page will show custom pricing.
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(event) => setIsActive(event.target.checked)}
                    className="size-4 accent-indigo-600"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                <SaButton type="submit" disabled={saving}>
                  {saving ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Save className="size-3.5" />
                  )}
                  {saving ? "Saving..." : "Save Team Plan Pricing"}
                </SaButton>
              </div>
            </form>
          )}
        </div>

        <div className="sa-surface p-5">
          <div className="flex items-center gap-2">
            <Users className="size-4 text-indigo-600" />
            <h2 className="text-sm font-bold text-slate-900">
              Public Price Preview
            </h2>
          </div>

          <p className="mt-3 text-xs text-slate-500">
            Team Plan Â· 2â€“50 members
          </p>

          <div className="mt-4">
            {hasPublishedPrice ? (
              <>
                <p className="text-2xl font-extrabold text-slate-900">
                  {pricing.currency}{" "}
                  {Number(pricing.price_per_seat).toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Per member / year
                </p>
                <div className="mt-3">
                  <SaBadge tone="success">Published</SaBadge>
                </div>
              </>
            ) : (
              <>
                <p className="text-xl font-bold text-slate-900">
                  Custom team pricing
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  No active public annual price is currently available.
                </p>
                <div className="mt-3">
                  <SaBadge tone="warning">Not published</SaBadge>
                </div>
              </>
            )}
          </div>

          <div className="mt-5 border-t border-slate-100 pt-4">
            <p className="text-[11px] leading-relaxed text-slate-500">
              The public Pricing page reads the published price from the
              backend. Saving here does not automatically activate any
              organization's subscription.
            </p>
          </div>
        </div>
      </div>
      <PendingTeamQuotations />
    </div>
  );
}

interface PendingTeamQuotation {
  id: string;
  organization_name: string;
  organization_email: string;
  contact_name: string;
  owner_email: string;
  seat_count: number;
  billing_interval: string;
  currency: string;
  status: string;
  created_at: string;
}

function PendingTeamQuotations() {
  const [requests, setRequests] = useState<PendingTeamQuotation[]>([]);
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await authenticatedFetch(
        "/api/v1/organizations/admin/team-subscriptions/pending-pricing/"
      );

      if (!response.ok) {
        throw new Error("Unable to load quotation requests.");
      }

      const data = await response.json();

      setRequests(Array.isArray(data) ? data : data.results ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load quotation requests."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const confirmQuotation = async (
    request: PendingTeamQuotation
  ) => {
    const price = Number(prices[request.id]);

    setError("");
    setSuccess("");

    if (
      !Number.isFinite(price) ||
      price < 0.01 ||
      price > 99999999.99
    ) {
      setError("Enter a valid annual price per seat.");
      return;
    }

    setSavingId(request.id);

    try {
      const response = await authenticatedFetch(
        `/api/v1/organizations/admin/team-subscriptions/${request.id}/set-price/`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            price_per_seat: price.toFixed(2),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail ||
          data.price_per_seat?.[0] ||
          "Unable to confirm quotation."
        );
      }

      setSuccess(
        `Quotation confirmed for ${request.organization_name}. The organization can now submit payment.`
      );

      setPrices((previous) => {
        const updated = { ...previous };
        delete updated[request.id];
        return updated;
      });

      await loadRequests();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to confirm quotation."
      );
    } finally {
      setSavingId("");
    }
  };

  return (
    <section className="space-y-4 pt-4">
      <SaPageHeader
        title="Pending Organization Quotations"
        description="Confirm annual per-seat pricing for registered organizations."
      />

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {success && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700"
        >
          {success}
        </div>
      )}

      {loading ? (
        <div className="flex items-center gap-2 py-5 text-sm text-slate-500">
          <Loader2 className="size-4 animate-spin" />
          Loading quotation requests...
        </div>
      ) : requests.length === 0 ? (
        <div className="sa-surface p-5 text-sm text-slate-500">
          No organizations are currently waiting for a quotation.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {requests.map((request) => {
            const price = prices[request.id] ?? "";
            const amount = Number(price);
            const validPrice =
              price.trim() !== "" &&
              Number.isFinite(amount) &&
              amount >= 0.01;

            return (
              <div
                key={request.id}
                className="sa-surface space-y-4 p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-slate-900">
                      {request.organization_name}
                    </h3>

                    <p className="mt-1 text-xs text-slate-500">
                      {request.organization_email}
                    </p>
                  </div>

                  <SaBadge tone="warning">
                    Pending pricing
                  </SaBadge>
                </div>

                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-slate-500">
                      Contact person
                    </p>
                    <p className="font-medium">
                      {request.contact_name}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-500">
                      Requested seats
                    </p>
                    <p className="font-medium">
                      {request.seat_count}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-500">
                      Billing interval
                    </p>
                    <p className="font-medium capitalize">
                      {request.billing_interval}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-500">
                      Currency
                    </p>
                    <p className="font-medium">
                      {request.currency}
                    </p>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor={`quotation-${request.id}`}
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Annual price per seat
                  </label>

                  <input
                    id={`quotation-${request.id}`}
                    type="number"
                    min="0.01"
                    max="99999999.99"
                    step="0.01"
                    value={price}
                    onChange={(event) =>
                      setPrices((previous) => ({
                        ...previous,
                        [request.id]: event.target.value,
                      }))
                    }
                    placeholder="Enter annual price"
                    className="sa-input"
                  />
                </div>

                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">
                    Total quotation
                  </p>

                  <p className="mt-1 text-xl font-bold text-slate-900">
                    {request.currency}{" "}
                    {validPrice
                      ? (amount * request.seat_count).toLocaleString(
                          "en-IN",
                          {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          }
                        )
                      : "0.00"}
                  </p>
                </div>

                <SaButton
                  type="button"
                  disabled={!validPrice || savingId !== ""}
                  onClick={() => void confirmQuotation(request)}
                >
                  {savingId === request.id
                    ? "Confirming..."
                    : "Confirm Quotation"}
                </SaButton>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
