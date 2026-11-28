import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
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
} from "../../../components/product-detail/productDetailData";

// Giá, tồn kho đổi liên tục và lúc build image không có BFF: luôn dựng theo request.
export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
    const { id } = await params;
    return productMetadata(await loadProduct(decodeURIComponent(id)));
}

export default async function ProductDetailPage({ params }: PageProps) {
    const { id } = await params;
    const result = await loadProduct(decodeURIComponent(id));
    if (result.status === "not-found") notFound();

    if (result.status === "error") {
        return (
            <div className="page-shell">
                <Header />
                <main className="main-content mx-auto w-[min(1240px,calc(100%-30px))] py-16">
                    <div className="rounded-3xl border border-[#FFE3EC] bg-white p-10 text-center shadow-sm">
                        <h1 className="text-2xl font-bold text-[#2B1B24]">Chưa tải được sản phẩm</h1>
                        <p className="mt-2 text-[#7A6A70]">Máy chủ đang bận, bạn thử tải lại trang sau ít phút nhé.</p>
                        <Link
                            href="/products"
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
                        <Link href="/products" className="shrink-0 hover:text-[#D84478]">
                            Sản phẩm
                        </Link>
                        {product.category ? (
                            <>
                                <span aria-hidden="true">/</span>
                                <Link
                                    href={`/products?category=${encodeURIComponent(product.category)}`}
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

                    <ProductOverview key={productKey} product={product} images={images} />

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
