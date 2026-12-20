import { ApiError, authenticatedFetch, parseErrorMessage } from "@/lib/api";

export const ORDERS_ENDPOINT = "/api/v1/orders/";

export type OrderStatus = "paid" | "pending" | "failed" | "refunded";
export type OrderStatusFilter = "all" | OrderStatus;
export type OrderRangeFilter = "7d" | "30d" | "90d" | "all";

export interface OrderRecord {
  id: string;
  order_number: string;
  enrollment_id: string;
  learner_name: string;
  learner_email: string;
  course_id: string;
  course_title: string;
  amount: number;
  currency: string;
  payment_method: string;
  status: OrderStatus;
  enrollment_status: string;
  created_at: string;
}

export interface OrdersSummary {
  total_revenue: number;
  paid_count: number;
  pending_count: number;
  refunded_count: number;
}

export interface PaginatedOrdersResponse {
  count: number;
  next: string | null;
  previous: string | null;
  summary: OrdersSummary;
  results: OrderRecord[];
}

export interface OrderListQuery {
  search?: string;
  status?: OrderStatusFilter;
  range?: OrderRangeFilter;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  pageSize?: number;
}

export async function fetchOrders(
  query: OrderListQuery = {},
  signal?: AbortSignal
): Promise<PaginatedOrdersResponse> {
  const params = new URLSearchParams();
  params.set("page", String(query.page ?? 1));
  params.set("page_size", String(query.pageSize ?? 8));

  if (query.search?.trim()) {
    params.set("search", query.search.trim());
  }
  if (query.status && query.status !== "all") {
    params.set("status", query.status);
  }
  if (query.range && query.range !== "all") {
    params.set("range", query.range);
  }
  if (query.dateFrom) {
    params.set("date_from", query.dateFrom);
  }
  if (query.dateTo) {
    params.set("date_to", query.dateTo);
  }

  const response = await authenticatedFetch(`${ORDERS_ENDPOINT}?${params.toString()}`, {
    method: "GET",
    signal,
  });

  if (!response.ok) {
    throw new ApiError(
      response.status,
      await parseErrorMessage(
        response,
        `Failed to load orders and payments (HTTP ${response.status}).`
      )
    );
  }

  return (await response.json()) as PaginatedOrdersResponse;
}
