import { useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Compass,
  CreditCard,
  ShoppingCart,
  Trash2,
  User,
} from "lucide-react";
import { Link } from "react-router-dom";

import { CourseThumbnail } from "@/components/shared/CourseThumbnail";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useLearnerDemo } from "@/context/useLearnerDemo";
import { useDemoPlatformStore } from "@/data/demoPlatformStore";
import { formatRevenue } from "@/lib/formatters";
import { cn } from "@/lib/utils";

/** Dedicated Learner Shopping Cart page with real price/subtotal calculations and honest checkout state. */
export function LearnerCartPage() {
  const { cartIds, enrollments, removeFromCart, clearCart } = useLearnerDemo();
  const { courses: demoStoreCourses } = useDemoPlatformStore();
  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);

  const enrolledIds = new Set(enrollments.map((e) => e.courseId));
  const cartCourses = cartIds
    .filter((id) => !enrolledIds.has(id))
    .map((id) =>
      demoStoreCourses.find((c) => c.id === id && c.status === "published")
    )
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  const subtotal = cartCourses.reduce(
    (sum, course) =>
      sum + (typeof course.price === "number" ? course.price : 0),
    0
  );

  const handleCheckout = () => {
    setCheckoutNotice(
      "Online payment checkout integration is pending backend gateway configuration. No charges were made and no fake order was recorded."
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Learner Portal Â· Shopping Cart"
        title="Shopping Cart"
        description="Review selected courses before checkout. Already-enrolled courses are automatically excluded from repurchase."
        actions={
          <div className="flex items-center gap-2">
            {cartCourses.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  clearCart();
                  setCheckoutNotice(null);
                }}
              >
                Clear Cart
              </Button>
            )}
            <Link
              to="/learn/explore"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              <Compass className="size-4" />
              <span>Keep Shopping</span>
            </Link>
          </div>
        }
      />

      {checkoutNotice && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-700" />
          <div>
            <p className="font-semibold">Checkout Pending Backend Payment API</p>
            <p className="mt-0.5 leading-relaxed">{checkoutNotice}</p>
          </div>
        </div>
      )}

      {cartCourses.length === 0 ? (
        <EmptyState
          icon={ShoppingCart}
          title="Your shopping cart is empty"
          description="Browse Explore Courses or your Wishlist and click Add to Cart on any course you want to enroll in."
          action={
            <Link
              to="/learn/explore"
              className={cn(buttonVariants({ variant: "default", size: "sm" }))}
            >
              Browse Courses
            </Link>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-8">
            <p className="text-xs font-semibold text-[#64748B]">
              {cartCourses.length}{" "}
              {cartCourses.length === 1 ? "Course" : "Courses"} in Cart
            </p>

            {cartCourses.map((course) => {
              const priceLabel =
                course.price === 0
                  ? "Free"
                  : (formatRevenue(course.price, course.currency) ?? "â€”");
              return (
                <Card
                  key={course.id}
                  className="overflow-hidden border-[#E2E8F0] bg-white"
                >
                  <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 flex-1 items-start gap-4">
                      <Link
                        to={`/learn/courses/${encodeURIComponent(course.id)}`}
                        className="w-32 shrink-0 overflow-hidden rounded-lg border border-[#E2E8F0] bg-[#F5F3FF]"
                      >
                        <CourseThumbnail
                          src={course.thumbnail_url}
                          alt={course.title}
                          className="aspect-video w-full"
                          iconClassName="size-5"
                        />
                      </Link>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="brand" className="text-[10px]">
                            {course.category}
                          </Badge>
                          {course.level && (
                            <span className="text-[11px] font-medium text-[#64748B]">
                              {course.level}
                            </span>
                          )}
                        </div>
                        <Link
                          to={`/learn/courses/${encodeURIComponent(course.id)}`}
                          className="block truncate text-sm font-bold text-[#171717] hover:text-[#6D28D9]"
                        >
                          {course.title}
                        </Link>
                        <p className="flex items-center gap-1 text-xs text-[#64748B]">
                          <User className="size-3 shrink-0" />
                          <span>
                            By {course.instructor_name || "HRX Faculty"}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-4 border-t border-[#E2E8F0] pt-3 sm:border-t-0 sm:pt-0">
                      <div className="text-right">
                        <p className="text-base font-extrabold text-[#171717] tabular-nums">
                          {priceLabel}
                        </p>
                        <p className="text-[11px] text-[#64748B]">
                          Subtotal: {priceLabel}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        onClick={() => removeFromCart(course.id)}
                        aria-label={`Remove ${course.title} from cart`}
                        className="text-red-600 hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="size-3.5" />
                        <span>Remove</span>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <div className="lg:col-span-4">
            <Card className="border-[#E2E8F0] bg-white lg:sticky lg:top-20">
              <CardHeader className="border-b border-[#E2E8F0] pb-3">
                <CardTitle className="text-base font-bold text-[#171717]">
                  Order Summary
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 p-5 text-sm">
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between text-[#64748B]">
                    <span>Courses ({cartCourses.length})</span>
                    <span className="font-semibold text-[#171717] tabular-nums">
                      {formatRevenue(subtotal, "INR") ?? "₹0"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[#64748B]">
                    <span>Platform Fee</span>
                    <span className="font-semibold text-[#171717]">₹0</span>
                  </div>
                </div>

                <div className="border-t border-[#E2E8F0] pt-3">
                  <div className="flex items-baseline justify-between">
                    <span className="text-sm font-bold text-[#171717]">
                      Total
                    </span>
                    <span className="text-2xl font-extrabold text-[#171717] tabular-nums">
                      {formatRevenue(subtotal, "INR") ?? "₹0"}
                    </span>
                  </div>
                </div>

                <Button
                  type="button"
                  size="default"
                  className="w-full"
                  onClick={handleCheckout}
                >
                  <CreditCard className="size-4" />
                  <span>Proceed to Checkout</span>
                  <ArrowRight className="size-4" />
                </Button>

                <p className="text-[11px] leading-relaxed text-[#64748B]">
                  Checkout submits real orders once the payment gateway API is
                  connected. Your cart stays saved automatically across page
                  refreshes.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}


