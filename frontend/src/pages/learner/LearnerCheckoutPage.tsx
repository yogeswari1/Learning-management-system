import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Copy,
  FileImage,
  Info,
  LoaderCircle,
  ShieldCheck,
} from "lucide-react";

import {
  fetchCourseForCheckout,
  type CheckoutCourseSource,
  type CourseRecord,
} from "@/lib/courses-api";
import {
  fetchMyPayments,
  getPaymentCourseId,
  submitManualPayment,
  type PaymentMethod,
  type PaymentRecord,
} from "@/lib/payments-api";
import { getDemoCourseId } from "@/data/demoCourseBackendMap";

const DEMO_PAYMENT_DETAILS = {
  upiId: "demo@upi",
  accountName: "DEMO COMPANY ACCOUNT",
  accountNumber: "000000000000",
  ifscCode: "DEMO0000001",
  bankName: "DEMO BANK - NOT A REAL ACCOUNT",
};

function formatAmount(amount: number | string, currency: string) {
  const value = Number(amount);

  if (!Number.isFinite(value)) return `${currency} ${amount}`;

  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currency || "INR",
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${currency || "INR"} ${value.toFixed(2)}`;
  }
}

export function LearnerCheckoutPage() {
  const { courseId } = useParams<{ courseId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const rawCourseType = (
    searchParams.get("type") ??
    searchParams.get("source") ??
    ""
  )
    .trim()
    .toLowerCase();
  const explicitCourseSource: CheckoutCourseSource | null =
    rawCourseType === "lms" || rawCourseType === "legacy"
      ? rawCourseType
      : null;

  const [course, setCourse] = useState<CourseRecord | null>(null);
  const [courseSource, setCourseSource] =
    useState<CheckoutCourseSource | null>(explicitCourseSource);
  const [loadingCourse, setLoadingCourse] = useState(true);
  const [pageError, setPageError] = useState("");

  const [utrNumber, setUtrNumber] = useState("");
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>("upi");
  const [proofImage, setProofImage] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const [existingPayment, setExistingPayment] =
    useState<PaymentRecord | null>(null);
  const [loadingPayment, setLoadingPayment] = useState(true);
  const [paymentCheckError, setPaymentCheckError] = useState("");

  /*
   * Checkout receives the backend UUID.
   * Course details page expects the original demo course ID.
   * Convert backend UUID back to demo ID before navigating.
   */
  const originalCourseId = courseId
    ? getDemoCourseId(courseId) || courseId
    : "";

  const courseDetailsPath = originalCourseId
    ? `/learn/courses/${encodeURIComponent(originalCourseId)}`
    : "/learn/explore";

  const handleBackToCourse = () => {
    navigate(courseDetailsPath);
  };

  // Load course information.
  useEffect(() => {
    if (!courseId) {
      setPageError("Course ID is missing.");
      setLoadingCourse(false);
      return;
    }

    const id = courseId;
    const controller = new AbortController();

    async function loadCourse() {
      try {
        setLoadingCourse(true);
        setPageError("");
        setCourse(null);
        setCourseSource(explicitCourseSource);

        const result = await fetchCourseForCheckout(
          id,
          explicitCourseSource,
          controller.signal
        );

        setCourse(result.course);
        setCourseSource(result.source);
      } catch (error) {
        if (!controller.signal.aborted) {
          setPageError(
            error instanceof Error
              ? error.message
              : "Unable to load course details."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoadingCourse(false);
        }
      }
    }

    void loadCourse();

    return () => controller.abort();
  }, [courseId, explicitCourseSource]);

  // Check whether this learner already has a payment for this course.
  useEffect(() => {
    let active = true;

    async function loadExistingPayment() {
      if (!courseId) {
        setLoadingPayment(false);
        return;
      }

      if (loadingCourse || !courseSource) {
        return;
      }

      try {
        setLoadingPayment(true);
        setPaymentCheckError("");

        const payments = await fetchMyPayments();

        const matchingPayments = payments
          .filter((payment) => {
            if (getPaymentCourseId(payment) !== courseId) {
              return false;
            }
            if (payment.course_type && payment.course_type !== courseSource) {
              return false;
            }
            return true;
          })
          .sort(
            (a, b) =>
              new Date(b.created_at).getTime() -
              new Date(a.created_at).getTime()
          );

        if (active) {
          setExistingPayment(matchingPayments[0] ?? null);
        }
      } catch {
        if (active) {
          setPaymentCheckError(
            "Unable to verify existing payments. Please refresh the page before continuing."
          );
        }
      } finally {
        if (active) {
          setLoadingPayment(false);
        }
      }
    }

    void loadExistingPayment();

    return () => {
      active = false;
    };
  }, [courseId, courseSource, loadingCourse]);

  const copyText = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      setSubmitError(
        "Unable to copy. Please select and copy the text manually."
      );
    }
  };

  const handleProofChange = (file: File | null) => {
    setSubmitError("");

    if (!file) {
      setProofImage(null);
      return;
    }

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      setSubmitError("Please upload a JPG, PNG, or WEBP image.");
      setProofImage(null);
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setSubmitError("Payment screenshot must be smaller than 5 MB.");
      setProofImage(null);
      return;
    }

    setProofImage(file);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError("");

    if (loadingPayment) {
      setSubmitError(
        "Please wait while we verify your payment status."
      );
      return;
    }

    if (paymentCheckError) {
      setSubmitError(paymentCheckError);
      return;
    }

    if (
      existingPayment?.status === "pending" ||
      existingPayment?.status === "created"
    ) {
      setSubmitError(
        "You already have a payment awaiting verification. Please wait for the Super Admin to review it."
      );
      return;
    }

    if (
      existingPayment?.status === "approved" ||
      existingPayment?.status === "paid"
    ) {
      setSubmitError(
        "Your payment has already been approved. You do not need to pay again."
      );
      return;
    }

    if (!courseId) {
      setSubmitError("Course ID is missing.");
      return;
    }

    if (!utrNumber.trim()) {
      setSubmitError(
        "Please enter the transaction reference number."
      );
      return;
    }

    if (!proofImage) {
      setSubmitError("Please upload your payment screenshot.");
      return;
    }

    try {
      setSubmitting(true);

      const payment = await submitManualPayment({
        courseId,
        courseType: courseSource ?? undefined,
        utrNumber: utrNumber.trim(),
        paymentMethod,
        proofImage,
      });

      setExistingPayment(payment);
      setSubmitted(true);
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "Payment submission failed. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingCourse) {
    return (
      <div className="flex min-h-[55vh] items-center justify-center">
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          <LoaderCircle className="h-5 w-5 animate-spin" />
          Loading checkout details...
        </div>
      </div>
    );
  }

  if (pageError || !course) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-red-700">
          <h2 className="font-semibold">Unable to open checkout</h2>

          <p className="mt-2 text-sm">
            {pageError || "Course details could not be found."}
          </p>

          <Link
            to="/learn/explore"
            className="mt-5 inline-flex items-center gap-2 text-sm font-semibold underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to courses
          </Link>
        </div>
      </div>
    );
  }

  if (loadingPayment) {
    return (
      <div className="flex min-h-[55vh] items-center justify-center">
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          <LoaderCircle className="h-5 w-5 animate-spin" />
          Checking your payment history...
        </div>
      </div>
    );
  }

  if (paymentCheckError) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-red-700">
          <h2 className="font-semibold">
            Unable to verify payment status
          </h2>

          <p className="mt-2 text-sm">
            {paymentCheckError}
          </p>

          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white"
          >
            Refresh Page
          </button>
        </div>
      </div>
    );
  }

  const paymentIsPending =
    existingPayment?.status === "pending" ||
    existingPayment?.status === "created";

  const paymentIsApproved =
    existingPayment?.status === "approved" ||
    existingPayment?.status === "paid";

  const paymentIsRejected =
    existingPayment?.status === "rejected" ||
    existingPayment?.status === "failed";

  // Show the payment status instead of the checkout form.
  if (submitted || paymentIsPending || paymentIsApproved) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <div className="rounded-2xl border bg-white p-8 text-center shadow-sm">
          {paymentIsApproved ? (
            <CheckCircle2 className="mx-auto h-14 w-14 text-green-600" />
          ) : (
            <Clock className="mx-auto h-14 w-14 text-amber-500" />
          )}

          <h1 className="mt-5 text-2xl font-bold text-gray-900">
            {paymentIsApproved
              ? "Payment Approved!"
              : "Payment Awaiting Verification"}
          </h1>

          <p className="mt-3 text-sm leading-6 text-gray-600">
            {paymentIsApproved
              ? "Your payment has been verified and your course enrollment is activated."
              : "Your payment has already been submitted. Please wait while the Super Admin verifies your transaction."}
          </p>

          {!paymentIsApproved && (
            <div className="mt-6 rounded-xl bg-amber-50 p-4 text-left text-sm text-amber-800">
              <strong>Payment status: Pending</strong>

              <p className="mt-1">
                You cannot submit another payment for this course while
                this transaction is awaiting verification.
              </p>
            </div>
          )}

          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            {paymentIsApproved ? (
              <button
                type="button"
                onClick={() =>
                  navigate(
                    `/learn/courses/${encodeURIComponent(originalCourseId)}/play`
                  )
                }
                className="rounded-lg bg-violet-600 px-6 py-3 text-sm font-semibold text-white hover:bg-violet-700"
              >
                Start Learning
              </button>
            ) : (
              <button
                type="button"
                onClick={handleBackToCourse}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-300 px-6 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Course
              </button>
            )}

            <button
              type="button"
              onClick={() => navigate("/learn/orders")}
              className="rounded-lg border border-violet-200 px-6 py-3 text-sm font-semibold text-violet-700 hover:bg-violet-50"
            >
              View Payment History
            </button>
          </div>
        </div>
      </div>
    );
  }

  const amount = formatAmount(
    course.price,
    course.currency || "INR"
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <button
        type="button"
        onClick={handleBackToCourse}
        className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-gray-600 hover:text-violet-700"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Course
      </button>

      <div className="mb-8">
        <p className="text-sm font-semibold text-violet-600">
          COURSE ENROLLMENT
        </p>

        <h1 className="mt-2 text-3xl font-bold text-gray-900">
          Checkout
        </h1>

        <p className="mt-2 text-sm text-gray-600">
          Submit your transaction details for manual payment verification.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1.4fr_0.8fr]">
        <form onSubmit={handleSubmit} className="space-y-6">
          {paymentIsRejected && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              <p className="font-bold">Previous Payment Rejected</p>

              <p className="mt-1">
                {existingPayment?.rejection_reason ||
                  "Your previous payment was rejected. You may submit a new payment."}
              </p>
            </div>
          )}

          <section className="rounded-2xl border bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-gray-900">
              Payment instructions
            </h2>

            <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4">
              <div className="flex items-start gap-3">
                <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />

                <div className="text-sm text-amber-900">
                  <p className="font-bold">
                    DEMO ONLY - NOT VALID FOR REAL PAYMENTS
                  </p>

                  <p className="mt-1 leading-6">
                    These are temporary sample details for testing the
                    checkout interface. Do not transfer money, scan a
                    payment QR, or make a real bank transfer using these
                    details. Replace them with verified company payment
                    details before production.
                  </p>
                </div>
              </div>
            </div>

            {paymentMethod === "upi" ? (
              <div className="mt-5 space-y-4">
                <div className="rounded-lg border bg-gray-50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                    Sample UPI ID
                  </p>

                  <div className="mt-2 flex items-center justify-between gap-3">
                    <p className="break-all font-semibold text-gray-800">
                      {DEMO_PAYMENT_DETAILS.upiId}
                    </p>

                    <button
                      type="button"
                      onClick={() =>
                        void copyText(DEMO_PAYMENT_DETAILS.upiId)
                      }
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border bg-white px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-100"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Copy
                    </button>
                  </div>

                  <p className="mt-2 text-xs font-medium text-red-600">
                    Placeholder only. Not a valid company payment address.
                  </p>
                </div>

                <div className="rounded-xl border border-dashed border-gray-300 bg-gray-50 p-5 text-center">
                  <div className="mx-auto flex h-44 w-44 flex-col items-center justify-center border-2 border-gray-300 bg-white p-4">
                    <div className="grid grid-cols-5 gap-1">
                      {Array.from({ length: 25 }).map((_, index) => (
                        <div
                          key={index}
                          className={`h-5 w-5 ${
                            [
                              0, 1, 3, 5, 7, 9, 10, 12,
                              14, 16, 18, 20, 21, 23, 24,
                            ].includes(index)
                              ? "bg-gray-800"
                              : "bg-white"
                          }`}
                        />
                      ))}
                    </div>

                    <span className="mt-2 text-[10px] font-bold text-red-600">
                      SAMPLE - NOT SCANNABLE
                    </span>
                  </div>

                  <p className="mt-3 text-sm font-semibold text-gray-700">
                    Illustrative QR placeholder
                  </p>

                  <p className="mt-1 text-xs text-gray-500">
                    This is not a payment QR code.
                  </p>
                </div>
              </div>
            ) : (
              <div className="mt-5 space-y-3">
                <div className="rounded-lg border bg-gray-50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                    Sample bank details
                  </p>

                  <div className="mt-3 space-y-3 text-sm">
                    <div>
                      <p className="text-xs text-gray-500">Account name</p>
                      <p className="font-semibold text-gray-800">
                        {DEMO_PAYMENT_DETAILS.accountName}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-gray-500">Account number</p>
                      <p className="font-semibold text-gray-800">
                        {DEMO_PAYMENT_DETAILS.accountNumber}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-gray-500">IFSC code</p>
                      <p className="font-semibold text-gray-800">
                        {DEMO_PAYMENT_DETAILS.ifscCode}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-gray-500">Bank</p>
                      <p className="font-semibold text-gray-800">
                        {DEMO_PAYMENT_DETAILS.bankName}
                      </p>
                    </div>
                  </div>

                  <p className="mt-3 text-xs font-medium text-red-600">
                    All values are placeholders. Do not use for a real transfer.
                  </p>
                </div>
              </div>
            )}
          </section>

          <section className="rounded-2xl border bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-gray-900">
              Transaction information
            </h2>

            <div className="mt-5">
              <label
                htmlFor="paymentMethod"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                Payment method
              </label>

              <select
                id="paymentMethod"
                value={paymentMethod}
                onChange={(event) => {
                  setPaymentMethod(event.target.value as PaymentMethod);
                  setSubmitError("");
                }}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
              >
                <option value="upi">UPI</option>
                <option value="bank_transfer">Bank Transfer</option>
              </select>
            </div>

            <div className="mt-5">
              <label
                htmlFor="utrNumber"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                UTR / Transaction Reference Number
              </label>

              <input
                id="utrNumber"
                type="text"
                value={utrNumber}
                onChange={(event) => setUtrNumber(event.target.value)}
                placeholder="Enter test reference number"
                maxLength={100}
                className="w-full rounded-lg border border-gray-300 px-3 py-3 text-sm outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
              />

              <p className="mt-2 text-xs text-gray-500">
                Demo testing only: enter a clearly identifiable test reference.
                Do not submit fabricated references for real transactions.
              </p>
            </div>

            <div className="mt-5">
              <label
                htmlFor="proofImage"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                Payment screenshot
              </label>

              <label
                htmlFor="proofImage"
                className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-gray-300 bg-gray-50 px-5 py-8 text-center hover:border-violet-400"
              >
                <FileImage className="h-9 w-9 text-gray-400" />

                <span className="mt-3 text-sm font-semibold text-gray-700">
                  Choose sample screenshot
                </span>

                <span className="mt-1 text-xs text-gray-500">
                  JPG, PNG or WEBP - maximum 5 MB
                </span>

                {proofImage && (
                  <span className="mt-3 break-all text-sm font-medium text-violet-700">
                    {proofImage.name}
                  </span>
                )}
              </label>

              <input
                id="proofImage"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) =>
                  handleProofChange(event.target.files?.[0] ?? null)
                }
                className="sr-only"
              />
            </div>
          </section>

          {submitError && (
            <div
              role="alert"
              className="whitespace-pre-line rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            >
              {submitError}
            </div>
          )}

          <button
            type="submit"
            disabled={
              submitting ||
              loadingPayment ||
              Boolean(paymentCheckError)
            }
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-6 py-4 text-sm font-bold text-white transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? (
              <>
                <LoaderCircle className="h-5 w-5 animate-spin" />
                Submitting payment...
              </>
            ) : (
              "Submit for verification"
            )}
          </button>
        </form>

        <aside>
          <div className="sticky top-6 rounded-2xl border bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-gray-900">
              Order summary
            </h2>

            {course.thumbnail_url ? (
              <img
                src={course.thumbnail_url}
                alt={course.title}
                className="mt-5 aspect-video w-full rounded-xl object-cover"
              />
            ) : (
              <div className="mt-5 flex aspect-video items-center justify-center rounded-xl bg-gray-100 text-sm text-gray-500">
                Course preview
              </div>
            )}

            <h3 className="mt-4 font-bold text-gray-900">
              {course.title}
            </h3>

            {course.instructor_name && (
              <p className="mt-2 text-sm text-gray-500">
                Instructor: {course.instructor_name}
              </p>
            )}

            <div className="my-5 border-t" />

            <div className="flex items-center justify-between text-sm text-gray-600">
              <span>Course price</span>
              <span>{amount}</span>
            </div>

            <div className="mt-4 flex items-center justify-between">
              <span className="font-bold text-gray-900">Total</span>

              <span className="text-xl font-bold text-violet-700">
                {amount}
              </span>
            </div>

            <div className="mt-5 rounded-lg bg-gray-50 p-3 text-xs leading-5 text-gray-600">
              <ShieldCheck className="mb-2 h-5 w-5 text-green-600" />
              Demo checkout: no real payment is collected. The submission
              remains pending until the Super Admin reviews it.
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

export default LearnerCheckoutPage;