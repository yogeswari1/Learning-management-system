import { AlertTriangle, ClipboardCheck, Receipt } from "lucide-react";

import type { SectionLoadState } from "@/components/dashboard/AnalyticsTrendCharts";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  RECENT_ENROLLMENTS_ENDPOINT,
  RECENT_TRANSACTIONS_ENDPOINT,
  type AnalyticsRange,
  type RecentEnrollmentRecord,
  type RecentTransactionRecord,
} from "@/lib/api";
import { formatRevenue, formatShortDate } from "@/lib/formatters";

interface TableState<T> {
  loadState: SectionLoadState;
  rows: T[];
  statusCode: number | null;
  errorMessage: string | null;
}

interface RecentActivityTablesProps {
  range: AnalyticsRange;
  enrollments: TableState<RecentEnrollmentRecord>;
  transactions: TableState<RecentTransactionRecord>;
}

function getStatusVariant(
  rawStatus: string
): "success" | "warning" | "error" | "secondary" {
  const normalized = rawStatus.trim().toLowerCase();
  if (["active", "completed", "paid", "succeeded"].includes(normalized)) {
    return "success";
  }
  if (["pending", "processing", "in_progress"].includes(normalized)) {
    return "warning";
  }
  if (["failed", "cancelled", "refunded", "revoked"].includes(normalized)) {
    return "error";
  }
  return "secondary";
}

function UnavailableTableNotice({
  endpoint,
  range,
  statusCode,
  errorMessage,
}: {
  endpoint: string;
  range: AnalyticsRange;
  statusCode: number | null;
  errorMessage: string | null;
}) {
  return (
    <div className="flex min-h-[168px] flex-col justify-center rounded-lg border border-warning/35 bg-warning-muted/60 p-4 text-xs text-warning-foreground">
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
        <div className="space-y-1.5">
          <p className="font-semibold">
            {statusCode === 404
              ? "Endpoint Not Implemented (404)"
              : "Table Data Unavailable"}
          </p>
          <p className="text-warning-foreground/90">
            {errorMessage ?? "Records could not be retrieved from the backend."}
          </p>
          <p>
            <span className="font-semibold">Expected Endpoint:</span>{" "}
            <code className="rounded bg-card/85 px-1.5 py-0.5 font-mono text-[11px] text-foreground">
              GET {endpoint}?range={range}&amp;limit=10
            </code>
          </p>
          <p className="text-[11px] text-warning-foreground/80">
            No sample or hardcoded table rows are displayed.
          </p>
        </div>
      </div>
    </div>
  );
}

export function RecentActivityTables({
  range,
  enrollments,
  transactions,
}: RecentActivityTablesProps) {
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      {/* Recent Enrollments Table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-base">
              <ClipboardCheck className="size-4 text-teal" />
              Recent Enrollments
            </CardTitle>
            <CardDescription>
              Latest learner course enrollments ({range})
            </CardDescription>
          </div>
          {enrollments.loadState === "ready" ? (
            <Badge variant="teal">Live</Badge>
          ) : enrollments.loadState === "loading" ? (
            <Badge variant="secondary">Loading</Badge>
          ) : (
            <Badge variant="outline">Unavailable</Badge>
          )}
        </CardHeader>

        <CardContent className="border-t border-border pt-4">
          {enrollments.loadState === "loading" && (
            <div className="flex min-h-[168px] items-center justify-center rounded-lg border border-dashed border-border bg-background/60 text-xs text-muted-foreground">
              Loading recent enrollments...
            </div>
          )}

          {enrollments.loadState === "unavailable" && (
            <UnavailableTableNotice
              endpoint={RECENT_ENROLLMENTS_ENDPOINT}
              range={range}
              statusCode={enrollments.statusCode}
              errorMessage={enrollments.errorMessage}
            />
          )}

          {enrollments.loadState === "ready" && enrollments.rows.length === 0 && (
            <div className="flex min-h-[168px] items-center justify-center rounded-lg border border-dashed border-border bg-background/60 px-4 text-center text-xs text-muted-foreground">
              No recent enrollments recorded in this date range.
            </div>
          )}

          {enrollments.loadState === "ready" && enrollments.rows.length > 0 && (
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full min-w-[480px] text-left text-xs">
                <thead className="border-b border-border bg-background text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                  <tr>
                    <th className="px-3.5 py-2.5">Learner</th>
                    <th className="px-3.5 py-2.5">Course</th>
                    <th className="px-3.5 py-2.5">Status</th>
                    <th className="px-3.5 py-2.5 text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-card">
                  {enrollments.rows.map((row) => (
                    <tr
                      key={row.id}
                      className="transition-colors hover:bg-background/70"
                    >
                      <td className="px-3.5 py-2.5">
                        <p className="font-medium text-foreground">
                          {row.learner_name}
                        </p>
                        <p className="font-mono text-[11px] text-muted-foreground">
                          {row.learner_email}
                        </p>
                      </td>
                      <td className="px-3.5 py-2.5 font-medium text-foreground">
                        {row.course_title}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <Badge
                          variant={getStatusVariant(row.status)}
                          className="capitalize"
                        >
                          {row.status}
                        </Badge>
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums text-muted-foreground">
                        {formatShortDate(row.enrolled_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Transactions Table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-base">
              <Receipt className="size-4 text-teal" />
              Recent Transactions
            </CardTitle>
            <CardDescription>
              Latest orders and payment settlements ({range})
            </CardDescription>
          </div>
          {transactions.loadState === "ready" ? (
            <Badge variant="teal">Live</Badge>
          ) : transactions.loadState === "loading" ? (
            <Badge variant="secondary">Loading</Badge>
          ) : (
            <Badge variant="outline">Unavailable</Badge>
          )}
        </CardHeader>

        <CardContent className="border-t border-border pt-4">
          {transactions.loadState === "loading" && (
            <div className="flex min-h-[168px] items-center justify-center rounded-lg border border-dashed border-border bg-background/60 text-xs text-muted-foreground">
              Loading recent transactions...
            </div>
          )}

          {transactions.loadState === "unavailable" && (
            <UnavailableTableNotice
              endpoint={RECENT_TRANSACTIONS_ENDPOINT}
              range={range}
              statusCode={transactions.statusCode}
              errorMessage={transactions.errorMessage}
            />
          )}

          {transactions.loadState === "ready" &&
            transactions.rows.length === 0 && (
              <div className="flex min-h-[168px] items-center justify-center rounded-lg border border-dashed border-border bg-background/60 px-4 text-center text-xs text-muted-foreground">
                No recent transactions recorded in this date range.
              </div>
            )}

          {transactions.loadState === "ready" &&
            transactions.rows.length > 0 && (
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full min-w-[500px] text-left text-xs">
                  <thead className="border-b border-border bg-background text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                    <tr>
                      <th className="px-3.5 py-2.5">Order</th>
                      <th className="px-3.5 py-2.5">Course</th>
                      <th className="px-3.5 py-2.5">Amount</th>
                      <th className="px-3.5 py-2.5">Status</th>
                      <th className="px-3.5 py-2.5 text-right">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border bg-card">
                    {transactions.rows.map((row) => (
                      <tr
                        key={row.id}
                        className="transition-colors hover:bg-background/70"
                      >
                        <td className="px-3.5 py-2.5">
                          <p className="font-mono font-medium text-foreground">
                            {row.order_number}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {row.learner_name}
                          </p>
                        </td>
                        <td className="px-3.5 py-2.5 font-medium text-foreground">
                          {row.course_title}
                        </td>
                        <td className="px-3.5 py-2.5 font-semibold tabular-nums text-foreground">
                          {formatRevenue(row.amount, row.currency) ?? "—"}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <Badge
                            variant={getStatusVariant(row.status)}
                            className="capitalize"
                          >
                            {row.status}
                          </Badge>
                        </td>
                        <td className="px-3.5 py-2.5 text-right tabular-nums text-muted-foreground">
                          {formatShortDate(row.created_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
        </CardContent>
      </Card>
    </div>
  );
}
