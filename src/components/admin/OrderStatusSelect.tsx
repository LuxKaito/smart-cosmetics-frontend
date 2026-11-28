"use client";

import { ChevronDown } from "lucide-react";
import {
    STAFF_ORDER_ACTION_LABELS,
    STATUS_TONE_CLASS,
    formatOrderStatus,
    getOrderStatusTone,
    getStaffOrderActions,
    type StaffOrderAction,
} from "../orders/orderStatus";

interface OrderStatusSelectProps {
    status: string;
    disabled?: boolean;
    onAction: (action: StaffOrderAction) => void;
}

// Ô chọn trên danh sách đơn của nhân viên: hiện trạng thái hiện tại và chỉ những thao tác backend cho phép
// (bảng trong orderStatus.ts). Đơn chờ thanh toán và đơn đã kết thúc không có thao tác nào.
export default function OrderStatusSelect({ status, disabled, onAction }: OrderStatusSelectProps) {
    const actions = getStaffOrderActions(status);
    const label = formatOrderStatus(status);
    const hint =
        status === "PENDING_PAYMENT"
            ? "Đơn đang chờ khách chuyển khoản: hệ thống tự chuyển khi nhận đủ tiền hoặc tự hủy khi hết hạn."
            : actions.length
              ? `Trạng thái: ${label}. Chọn thao tác.`
              : `Trạng thái: ${label}. Không còn thao tác.`;

    return (
        <div className="relative inline-flex w-full max-w-[170px]" title={hint}>
            <select
                value=""
                aria-label={`Thao tác với đơn (${label})`}
                disabled={disabled || !actions.length}
                onChange={(event) => {
                    const action = event.target.value as StaffOrderAction;
                    if (action) onAction(action);
                }}
                className={`h-9 w-full appearance-none rounded-xl border pl-3 pr-8 text-xs font-semibold outline-none disabled:cursor-not-allowed disabled:opacity-80 ${STATUS_TONE_CLASS[getOrderStatusTone(status)]}`}>
                <option value="" disabled>
                    {label}
                </option>
                {actions.map((action) => (
                    <option key={action} value={action}>
                        {STAFF_ORDER_ACTION_LABELS[action]}
                    </option>
                ))}
            </select>
            {actions.length ? (
                <ChevronDown
                    size={14}
                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-current"
                />
            ) : null}
        </div>
    );
}
