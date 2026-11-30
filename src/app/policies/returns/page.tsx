import type { Metadata } from "next";
import { RefreshCcw } from "lucide-react";
import PolicyPage, { policyMetadata } from "../../../components/editorial/PolicyPage";

// Nội dung là bài POLICY đọc lúc chạy (xem PolicyPage). Lúc build image không có BFF.
export const dynamic = "force-dynamic";

const POLICY_SLUG = "chinh-sach-doi-tra";
const PAGE_TITLE = "Chính sách đổi trả";

export function generateMetadata(): Promise<Metadata> {
    return policyMetadata(POLICY_SLUG, PAGE_TITLE);
}

export default function ReturnPolicyPage() {
    return <PolicyPage slug={POLICY_SLUG} title={PAGE_TITLE} emptyIcon={RefreshCcw} />;
}
