import { requestProductList } from "../../services/productService";
import type { Product } from "../../types/product";
import MiniProductCard from "./MiniProductCard";

const RELATED_LIMIT = 6;

const sameText = (left?: string, right?: string) =>
    Boolean(left && right && left.trim().toLocaleLowerCase("vi") === right.trim().toLocaleLowerCase("vi"));

/**
 * "Sản phẩm liên quan" (server component, stream trong Suspense): cùng danh mục trước, rồi cùng thương hiệu; bán chạy
 * trước, chỉ sản phẩm còn hàng. API lỗi hoặc không có sản phẩm nào thì không hiện khối này.
 */
export default async function RelatedProducts({ product }: { product: Product }) {
    const currentId = String(product._id || product.id || "");
    const category = product.category?.trim() || "";
    const brand = product.brand?.trim() || "";
    if (!category && !brand) return null;

    const results = await Promise.allSettled([
        category ? requestProductList({ category, limit: 12, sort: "-soldCount" }) : Promise.resolve([]),
        brand ? requestProductList({ brand, limit: 12, sort: "-soldCount" }) : Promise.resolve([]),
    ]);

    const unique = new Map<string, Product>();
    for (const result of results) {
        if (result.status !== "fulfilled") continue;
        for (const candidate of result.value) {
            const id = String(candidate._id || candidate.id || "");
            if (!id || id === currentId || candidate.name === product.name) continue;
            if (!sameText(candidate.category, category) && !sameText(candidate.brand, brand)) continue;
            if (!unique.has(id)) unique.set(id, candidate);
        }
    }
    const related = Array.from(unique.values()).slice(0, RELATED_LIMIT);
    if (!related.length) return null;

    return (
        <section aria-labelledby="pdp-related-title">
            <h2 id="pdp-related-title" className="mb-3 text-lg font-bold text-[#2B1B24]">
                Sản phẩm liên quan
            </h2>
            <ul className="flex snap-x gap-3 overflow-x-auto pb-2 [scrollbar-width:thin] lg:grid lg:overflow-visible lg:pb-0">
                {related.map((item) => (
                    <li key={item._id || item.id} className="w-[260px] shrink-0 snap-start lg:w-auto">
                        <MiniProductCard product={item} />
                    </li>
                ))}
            </ul>
        </section>
    );
}

export function RelatedProductsSkeleton() {
    return (
        <div aria-hidden="true">
            <div className="mb-3 h-6 w-40 animate-pulse rounded bg-[#F8EEF2]" />
            <div className="flex gap-3 overflow-hidden lg:grid">
                {[0, 1, 2, 3].map((index) => (
                    <div key={index} className="h-[100px] w-[260px] shrink-0 animate-pulse rounded-xl bg-[#FBF3F6] lg:w-auto" />
                ))}
            </div>
        </div>
    );
}
