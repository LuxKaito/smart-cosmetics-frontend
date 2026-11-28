import { redirect } from "next/navigation";

// Trang cũ: lịch sử đơn hàng nằm ở /account/orders.
export default function LegacyOrdersPage() {
    redirect("/account/orders");
}
