import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import PolicyPage, { policyMetadata } from "../../../components/editorial/PolicyPage";

// Nội dung là bài POLICY đọc lúc chạy (xem PolicyPage). Lúc build image không có BFF.
// Trang công khai, không cần đăng nhập: đây là địa chỉ "Chính sách bảo mật" khai ở màn hình đồng ý OAuth của Google.
export const dynamic = "force-dynamic";

const POLICY_SLUG = "chinh-sach-bao-mat";
const PAGE_TITLE = "Chính sách bảo mật";

export function generateMetadata(): Promise<Metadata> {
    return policyMetadata(POLICY_SLUG, PAGE_TITLE);
}

export default function PrivacyPolicyPage() {
    return <PolicyPage slug={POLICY_SLUG} title={PAGE_TITLE} emptyIcon={ShieldCheck} />;
}
