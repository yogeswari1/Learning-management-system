import { useEffect, useState, type FormEvent } from "react";
import { authenticatedFetch } from "@/lib/api";
import {
  SaButton,
  SaNoticeBanner,
  SaPageHeader,
} from "@/super-admin/components/SaPrimitives";

interface PaymentSettings {
  upi_id: string;
  account_holder_name: string;
  bank_name: string;
  account_number: string;
  ifsc_code: string;
  branch_name: string;
  instructions: string;
  is_active: boolean;
}

const emptySettings: PaymentSettings = {
  upi_id: "",
  account_holder_name: "",
  bank_name: "",
  account_number: "",
  ifsc_code: "",
  branch_name: "",
  instructions: "",
  is_active: true,
};

const endpoint = "/api/v1/subscriptions/admin/payment-settings/";

export function PaymentSettingsPage() {
  const [settings, setSettings] = useState(emptySettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        const response = await authenticatedFetch(endpoint);

        if (!response.ok) {
          throw new Error("Unable to load payment settings.");
        }

        const data: PaymentSettings = await response.json();
        setSettings(data);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Something went wrong."
        );
      } finally {
        setLoading(false);
      }
    };

    void load();
  }, []);

  const update = (
    field: keyof PaymentSettings,
    value: string | boolean
  ) => {
    setSettings((previous) => ({ ...previous, [field]: value }));
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await authenticatedFetch(endpoint, {
        method: "PUT",
        body: JSON.stringify(settings),
      });

      if (!response.ok) {
        throw new Error("Unable to save payment settings.");
      }

      const data = await response.json();
      setSettings(data.settings);
      setSuccess("Payment settings saved successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setSaving(false);
    }
  };

  const fields: {
    key: keyof PaymentSettings;
    label: string;
  }[] = [
    { key: "upi_id", label: "UPI ID" },
    { key: "account_holder_name", label: "Account holder name" },
    { key: "bank_name", label: "Bank name" },
    { key: "account_number", label: "Account number" },
    { key: "ifsc_code", label: "IFSC code" },
    { key: "branch_name", label: "Branch name" },
  ];

  if (loading) {
    return <p className="p-6">Loading payment settings...</p>;
  }

  return (
    <div className="space-y-6">
      <SaPageHeader
        title="Payment Settings"
        description="Manage manual payment instructions for learners and organizations."
      />

      {error && <SaNoticeBanner tone="warning" title="Unable to save or load settings">{error}</SaNoticeBanner>}
      {success && <SaNoticeBanner tone="success" title="Success">{success}</SaNoticeBanner>}

      <form
        onSubmit={handleSave}
        className="max-w-3xl space-y-5 rounded-xl border border-slate-200 bg-white p-6"
      >
        <div className="grid gap-4 md:grid-cols-2">
          {fields.map((field) => (
            <label key={field.key} className="space-y-2">
              <span className="text-sm font-medium text-slate-700">
                {field.label}
              </span>
              <input
                type="text"
                value={String(settings[field.key] ?? "")}
                onChange={(event) =>
                  update(field.key, event.target.value)
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
          ))}
        </div>

        <label className="block space-y-2">
          <span className="text-sm font-medium text-slate-700">
            Payment instructions
          </span>
          <textarea
            rows={4}
            value={settings.instructions}
            onChange={(event) =>
              update("instructions", event.target.value)
            }
            placeholder="Enter instructions for submitting payment proof."
            className="w-full rounded-lg border border-slate-300 px-3 py-2"
          />
        </label>

        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={settings.is_active}
            onChange={(event) =>
              update("is_active", event.target.checked)
            }
          />
          Enable payment instructions
        </label>

        <SaButton type="submit" disabled={saving}>
          {saving ? "Saving..." : "Save payment settings"}
        </SaButton>
      </form>
    </div>
  );
}
