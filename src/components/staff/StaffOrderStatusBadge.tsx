import OrderStatusBadge from "../orders/OrderStatusBadge";

// Giữ tên cũ cho các trang nhân viên; nhãn và màu dùng chung với trang khách (components/orders/orderStatus.ts).
export default function StaffOrderStatusBadge({ status }: { status: string }) {
    return <OrderStatusBadge status={status} />;
}
