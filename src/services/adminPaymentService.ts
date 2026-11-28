import { apiRequest } from "../lib/apiClient";
import type {
    UnmatchedResolveAction,
    UnmatchedResolvePayload,
    UnmatchedTransfer,
    UnmatchedTransferListResult,
} from "../types/content";
import { cleanQuery, normalizePagination } from "./adminShared";

export interface UnmatchedTransferQuery {
    page?: number;
    limit?: number;
    status?: string;
}

type RawRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is RawRecord =>
    Boolean(value) && typeof value === "object" && !Array.isArray(value);

const text = (...values: unknown[]): string => {
    for (const value of values) {
        if (typeof value === "string" && value) return value;
        if (typeof value === "number" && Number.isFinite(value)) {
            return String(value);
        }
    }
    return "";
};

const RESOLVE_ACTIONS: readonly UnmatchedResolveAction[] = ["MATCH", "IGNORE", "REFUNDED"];

// Chỉ nhận thao tác backend đã biết; BFF cũ không có `actions` thì danh sách rỗng (không tự suy từ status/issue).
const normalizeActions = (raw: unknown): UnmatchedResolveAction[] =>
    Array.isArray(raw)
        ? raw.filter((value): value is UnmatchedResolveAction =>
              RESOLVE_ACTIONS.includes(value as UnmatchedResolveAction),
          )
        : [];

// Một khoản tiền SePay báo về (BankTransferResponseDto của BFF, tên trường camelCase).
const normalizeTransfer = (raw: unknown): UnmatchedTransfer | null => {
    if (!isRecord(raw)) return null;
    const id = text(raw._id);
    if (!id) return null;
    return {
        _id: id,
        sepayId: text(raw.sepayId) || undefined,
        gateway: text(raw.gateway) || undefined,
        accountNumber: text(raw.accountNumber) || undefined,
        content: text(raw.content) || undefined,
        code: text(raw.code) || undefined,
        transferAmount: Number(raw.transferAmount ?? 0) || 0,
        referenceCode: text(raw.referenceCode) || undefined,
        transactionDate: text(raw.transactionDate) || undefined,
        status: text(raw.status).toUpperCase() || "UNMATCHED",
        issue: text(raw.issue) || undefined,
        issueLabel: text(raw.issueLabel) || undefined,
        excessAmount: Number(raw.excessAmount ?? 0) || 0,
        orderCode: text(raw.orderCode) || undefined,
        orderStatus: text(raw.orderStatus) || undefined,
        orderRefundRequired: raw.orderRefundRequired === true,
        canResolve: raw.canResolve === true,
        actions: raw.canResolve === true ? normalizeActions(raw.actions) : [],
        refundAtOrder: raw.refundAtOrder === true,
        resolvedBy: text(raw.resolvedBy) || undefined,
        resolvedNote: text(raw.resolvedNote) || undefined,
        resolvedAt: text(raw.resolvedAt) || undefined,
        createdAt: text(raw.createdAt) || undefined,
    };
};

export const adminPaymentService = {
    async listUnmatched(
        query: UnmatchedTransferQuery = {},
    ): Promise<UnmatchedTransferListResult> {
        const data = await apiRequest<unknown>({
            url: "/admin/payments/unmatched",
            params: cleanQuery(query),
        });
        const rawItems =
            isRecord(data) && Array.isArray(data.items)
                ? data.items
                : Array.isArray(data)
                  ? data
                  : [];
        const items = rawItems
            .map(normalizeTransfer)
            .filter((item): item is UnmatchedTransfer => Boolean(item));
        const pagination =
            isRecord(data) && isRecord(data.pagination)
                ? data.pagination
                : undefined;
        return {
            items,
            pagination: normalizePagination(
                pagination || { total: items.length },
            ),
        };
    },
    resolve(transferId: string, payload: UnmatchedResolvePayload) {
        return apiRequest<unknown>({
            url: `/admin/payments/unmatched/${encodeURIComponent(transferId)}/resolve`,
            method: "POST",
            data: cleanQuery(payload),
        });
    },
};
