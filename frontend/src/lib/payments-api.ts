import { authenticatedFetch } from "@/lib/api";

export type PaymentStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "created"
  | "paid"
  | "failed"
  | "refunded";

export type PaymentMethod = "upi" | "bank_transfer";
export type PaymentCourseType = "legacy" | "lms";

export interface PaymentRecord {
  id: string;
  learner: string;
  learner_email: string;
  course: string | null;
  lms_course?: string | null;
  course_id?: string | null;
  course_type?: PaymentCourseType;
  course_title: string;
  enrollment: string | null;
  lms_enrollment?: string | null;
  amount: number | string;
  currency: string;
  payment_method: PaymentMethod;
  utr_number: string;
  proof_image: string | null;
  status: PaymentStatus;
  reviewed_by: string | null;
  reviewer_email: string | null;
  reviewed_at: string | null;
  rejection_reason: string | null;
  created_at: string;
}

export function getPaymentCourseId(payment: PaymentRecord): string | null {
  return payment.course_id ?? payment.lms_course ?? payment.course ?? null;
}

interface PaymentListResponse {
  results?: PaymentRecord[];
}

interface SubmitPaymentResponse {
  detail: string;
  payment: PaymentRecord;
}

async function getErrorMessage(response: Response): Promise<string> {
  try {
    const data = await response.json();

    if (typeof data.detail === "string") return data.detail;

    if (typeof data === "object" && data !== null) {
      const messages = Object.entries(data)
        .map(([field, value]) => {
          const message = Array.isArray(value)
            ? value.join(", ")
            : String(value);
          return `${field}: ${message}`;
        })
        .join("\n");

      if (messages) return messages;
    }
  } catch {
    // Response was not JSON.
  }

  return `Request failed (${response.status})`;
}

async function request<T>(
  url: string,
  init?: RequestInit
): Promise<T> {
  const response = await authenticatedFetch(url, init);

  if (!response.ok) {
    throw new Error(await getErrorMessage(response));
  }

  return (await response.json()) as T;
}

function normalizeList(data: PaymentRecord[] | PaymentListResponse) {
  return Array.isArray(data) ? data : data.results ?? [];
}

export async function submitManualPayment(input: {
  courseId: string;
  courseType?: PaymentCourseType;
  utrNumber: string;
  paymentMethod: PaymentMethod;
  proofImage: File;
}): Promise<PaymentRecord> {
  const formData = new FormData();

  formData.append("course_id", input.courseId);
  if (input.courseType) {
    formData.append("course_type", input.courseType);
  }
  formData.append("utr_number", input.utrNumber.trim());
  formData.append("payment_method", input.paymentMethod);
  formData.append("proof_image", input.proofImage);

  const data = await request<SubmitPaymentResponse>(
    "/api/v1/payments/submit/",
    {
      method: "POST",
      body: formData,
    }
  );

  return data.payment;
}

export async function fetchMyPayments(): Promise<PaymentRecord[]> {
  const data = await request<PaymentRecord[] | PaymentListResponse>(
    "/api/v1/payments/my/"
  );

  return normalizeList(data);
}

export async function fetchPendingPayments(): Promise<PaymentRecord[]> {
  const data = await request<PaymentRecord[] | PaymentListResponse>(
    "/api/v1/payments/admin/pending/"
  );

  return normalizeList(data);
}

export async function approvePayment(
  paymentId: string
): Promise<unknown> {
  return request(
    `/api/v1/payments/admin/${paymentId}/approve/`,
    { method: "POST" }
  );
}

export async function rejectPayment(
  paymentId: string,
  reason: string
): Promise<unknown> {
  return request(
    `/api/v1/payments/admin/${paymentId}/reject/`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason }),
    }
  );
}
