import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";
import Footer from "../../../components/layout/Footer";
import Header from "../../../components/layout/Header";
import ProductDetailTabs from "../../../components/product-detail/ProductDetailTabs";
import ProductOverview from "../../../components/product-detail/ProductOverview";
import RecentlyViewed from "../../../components/product-detail/RecentlyViewed";
import RelatedProducts, { RelatedProductsSkeleton } from "../../../components/product-detail/RelatedProducts";
import {
    collectProductImages,
    loadProduct,
    productMetadata,
    resolveSelectedVariantId,
} from "../../../components/product-detail/productDetailData";
import { ALL_PRODUCTS_HREF, collectionHref, productHref } from "../../../lib/catalogLinks";

// Giá, tồn kho đổi liên tục và lúc build image không có BFF: luôn dựng theo request.
export const dynamic = "force-dynamic";

// Đoạn đường dẫn là slug (`/products/son-kem-li`); link cũ theo mã SP (`/products/SP001588`) vẫn mở được vì API nhận
// cả hai, và được chuyển vĩnh viễn (308) sang slug ngay dưới đây.
type PageProps = {
    params: Promise<{ id: string }>;
    searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
    const { id } = await params;
    return productMetadata(await loadProduct(decodeURIComponent(id)));
}

export default async function ProductDetailPage({ params, searchParams }: PageProps) {
    const { id } = await params;
    const requested = decodeURIComponent(id);
    const result = await loadProduct(requested);
    if (result.status === "not-found") notFound();

    // Mã SP, slug viết hoa… -> URL chuẩn theo slug (308), giữ query (utm…); trình duyệt tự giữ phần #reviews.
    // permanentRedirect trả 308 vì chưa stream gì: route này không có loading.tsx hay Suspense bọc ngoài trang.
    if (result.status === "found" && result.product.slug && requested !== result.product.slug) {
        const query = new URLSearchParams();
        Object.entries(await searchParams).forEach(([key, value]) =>
            (Array.isArray(value) ? value : value === undefined ? [] : [value]).forEach((item) => query.append(key, item)),
        );
        const search = query.toString();
        permanentRedirect(`${productHref({ slug: result.product.slug })}${search ? `?${search}` : ""}`);
    }

    if (result.status === "error") {
        return (
            <div className="page-shell">
                <Header />
                <main className="main-content mx-auto w-[min(1240px,calc(100%-30px))] py-16">
                    <div className="rounded-3xl border border-[#FFE3EC] bg-white p-10 text-center shadow-sm">
                        <h1 className="text-2xl font-bold text-[#2B1B24]">Chưa tải được sản phẩm</h1>
                        <p className="mt-2 text-[#7A6A70]">Máy chủ đang bận, bạn thử tải lại trang sau ít phút nhé.</p>
                        <Link
                            href={ALL_PRODUCTS_HREF}
                            className="mt-5 inline-block rounded-full bg-[#F06C98] px-5 py-2 text-sm font-bold text-white hover:bg-[#D84478]">
                            Xem sản phẩm khác
                        </Link>
                    </div>
                </main>
                <Footer />
            </div>
        );
    }

    const { product } = result;
    const images = collectProductImages(product);
    // `?variant=<id>`: biến thể đang chọn (link chia sẻ / quay lại đúng dung tích); sai hoặc thiếu thì biến thể mặc định.
    const initialVariantId = resolveSelectedVariantId(product, (await searchParams).variant);
    // Danh mục trên breadcrumb là cấp 2 (thiếu thì cấp 1), cùng cấp với `product.category`.
    const categorySlug = product.category_slugs?.[1] ?? product.category_slugs?.[0];
    // key theo mã sản phẩm: chuyển sang sản phẩm khác (link "liên quan") thì ảnh, số lượng, biến thể, tab về mặc định.
    const productKey = String(product._id || product.id || id);

    return (
        <div className="page-shell">
            <Header />
            <main className="main-content bg-white pb-10 pt-4 md:pb-14">
                <div className="mx-auto w-[min(1240px,calc(100%-30px))]">
                    <nav
                        className="mb-4 flex min-w-0 items-center gap-2 text-[13px] text-[#82747A]"
                        aria-label="Đường dẫn">
                        <Link href="/" className="shrink-0 hover:text-[#D84478]">
                            Trang chủ
                        </Link>
                        <span aria-hidden="true">/</span>
                        <Link href={ALL_PRODUCTS_HREF} className="shrink-0 hover:text-[#D84478]">
                            Sản phẩm
                        </Link>
                        {product.category && categorySlug ? (
                            <>
                                <span aria-hidden="true">/</span>
                                <Link
                                    href={collectionHref(categorySlug)}
                                    className="hidden shrink-0 hover:text-[#D84478] sm:inline">
                                    {product.category}
                                </Link>
                                <span aria-hidden="true" className="hidden sm:inline">
                                    /
                                </span>
                            </>
                        ) : null}
                        <span className="truncate text-[#4A3B42]" aria-current="page">
                            {product.name}
                        </span>
                    </nav>

                    <ProductOverview
                        key={productKey}
                        product={product}
                        images={images}
                        initialVariantId={initialVariantId}
                    />

                    <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
                        <ProductDetailTabs key={productKey} product={product} />
                        <aside className="min-w-0">
                            <Suspense fallback={<RelatedProductsSkeleton />}>
                                <RelatedProducts product={product} />
                            </Suspense>
                        </aside>
                    </div>

                    <RecentlyViewed product={product} />
                </div>
            </main>
            <Footer />
        </div>
    );
}
