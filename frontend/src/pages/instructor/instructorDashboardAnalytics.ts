import type {
  InstructorDashboardPayload,
  InstructorRevenueTransactionItem,
} from "@/lib/instructors-api";

export type AnalyticsPeriod = "7-days" | "30-days" | "90-days" | "this-year";

export interface AnalyticsBucket {
  label: string;
  start: Date;
  end: Date;
  revenue: number;
  enrollments: number;
}

export interface CoursePeriodMetric {
  id: string;
  title: string;
  enrollments: number;
  revenue: number;
  rating: number | null;
}

export interface InstructorPeriodAnalytics {
  buckets: AnalyticsBucket[];
  courses: CoursePeriodMetric[];
  transactions: InstructorRevenueTransactionItem[];
  periodStart: Date;
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function makeBuckets(period: AnalyticsPeriod, now: Date): AnalyticsBucket[] {
  const today = startOfDay(now);
  if (period === "this-year") {
    return Array.from({ length: now.getMonth() + 1 }, (_, month) => {
      const start = new Date(now.getFullYear(), month, 1);
      const end = new Date(now.getFullYear(), month + 1, 1);
      return {
        label: start.toLocaleDateString(undefined, { month: "short" }),
        start,
        end,
        revenue: 0,
        enrollments: 0,
      };
    });
  }

  const dayCount = period === "7-days" ? 7 : period === "30-days" ? 30 : 90;
  const groupSize = period === "7-days" ? 1 : period === "30-days" ? 5 : 15;
  const start = new Date(today);
  start.setDate(start.getDate() - dayCount + 1);
  const count = Math.ceil(dayCount / groupSize);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  return Array.from({ length: count }, (_, index) => {
    const bucketStart = new Date(start);
    bucketStart.setDate(start.getDate() + index * groupSize);
    const bucketEnd = new Date(bucketStart);
    bucketEnd.setDate(bucketEnd.getDate() + groupSize);
    if (bucketEnd > tomorrow) {
      bucketEnd.setTime(tomorrow.getTime());
    }
    return {
      label:
        period === "7-days"
          ? bucketStart.toLocaleDateString(undefined, { weekday: "short" })
          : bucketStart.toLocaleDateString(undefined, { month: "short", day: "numeric" }),
      start: bucketStart,
      end: bucketEnd,
      revenue: 0,
      enrollments: 0,
    };
  });
}

export function getInstructorPeriodAnalytics(
  data: InstructorDashboardPayload,
  period: AnalyticsPeriod,
  now = new Date()
): InstructorPeriodAnalytics {
  const today = startOfDay(now);
  const periodStart = new Date(today);
  if (period === "this-year") {
    periodStart.setMonth(0, 1);
  } else {
    const days = period === "7-days" ? 7 : period === "30-days" ? 30 : 90;
    periodStart.setDate(periodStart.getDate() - days + 1);
  }

  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const transactions = (data.revenue_transactions ?? []).filter((transaction) => {
    const createdAt = new Date(transaction.created_at);
    return (
      !Number.isNaN(createdAt.getTime()) &&
      createdAt >= periodStart &&
      createdAt < tomorrow
    );
  });
  const buckets = makeBuckets(period, now);
  for (const transaction of transactions) {
    const createdAt = new Date(transaction.created_at);
    const bucket = buckets.find(
      (item) => createdAt >= item.start && createdAt < item.end
    );
    if (bucket) {
      bucket.revenue += transaction.amount;
      bucket.enrollments += 1;
    }
  }

  const courseMetrics = new Map<string, CoursePeriodMetric>();
  for (const transaction of transactions) {
    const metric = courseMetrics.get(transaction.course);
    if (metric) {
      metric.enrollments += 1;
      metric.revenue += transaction.amount;
    } else {
      const course = data.course_performance.find(
        (item) => item.id === transaction.course
      );
      courseMetrics.set(transaction.course, {
        id: transaction.course,
        title: transaction.course_title,
        enrollments: 1,
        revenue: transaction.amount,
        rating: course?.average_rating ?? null,
      });
    }
  }

  return {
    buckets,
    courses: [...courseMetrics.values()].sort(
      (a, b) => b.enrollments - a.enrollments || b.revenue - a.revenue
    ),
    transactions,
    periodStart,
  };
}
