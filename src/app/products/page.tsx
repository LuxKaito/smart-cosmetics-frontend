import { permanentRedirect, redirect } from "next/navigation";
import { collectionHref, legacyCollectionSlug } from "../../lib/catalogLinks";
import { requestProductCategories } from "../../services/productService";

// Trang danh sách cũ `/products?category=…&subcategory=…&search=…` chuyển vĩnh viễn (308) sang `/collections/{slug}`
// (`/collections/all` khi không lọc danh mục), giữ các tham số lọc còn lại; `search` đổi thành `q`. Không làm được bằng
// `redirects()` của next.config vì phải tra tên danh mục ra slug qua API. `permanentRedirect` trong server component trả
// 308 khi chưa stream gì (trang này không có loading.tsx hay Suspense phía trên).
export const dynamic = "force-dynamic";

/** Cây danh mục giữ 5 phút trong Data Cache của Next, như menu và trang chủ. */
const CATEGORIES_REVALIDATE_SECONDS = 300;

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim() || undefined;

export default async function LegacyProductsPage({ searchParams }: PageProps) {
    const params = await searchParams;
    const category = first(params.category);
    const subcategory = first(params.subcategory);

    const rest = new URLSearchParams();
    const hasQ = Boolean(first(params.q));
    for (const [key, value] of Object.entries(params)) {
        if (key === "category" || key === "subcategory" || value === undefined) continue;
        if (key === "search" && hasQ) continue;
        const name = key === "search" ? "q" : key;
        (Array.isArray(value) ? value : [value]).forEach((item) => rest.append(name, item));
    }

    if (!category && !subcategory) permanentRedirect(collectionHref(null, rest));

    let slug: string | null | undefined;
    try {
        const { collections } = await requestProductCategories(CATEGORIES_REVALIDATE_SECONDS);
        slug = legacyCollectionSlug(collections, category, subcategory);
    } catch {
        slug = undefined;
    }
    // Không tra được danh mục (BFF lỗi, hoặc tên không còn khớp danh mục nào): chuyển tạm (307) sang tất cả sản phẩm, để trình duyệt
    // không nhớ mãi một đích sai như với 308. Gọi ngoài try/catch vì redirect hoạt động bằng cách ném lỗi.
    if (slug === undefined) redirect(collectionHref(null, rest));
    permanentRedirect(collectionHref(slug, rest));
}
