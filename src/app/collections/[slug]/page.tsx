import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache, Suspense } from "react";
import Footer from "../../../components/layout/Footer";
import Header from "../../../components/layout/Header";
import CollectionListing from "../../../components/catalog/CollectionListing";
import { ProductGridSkeleton } from "../../../components/ui/ProductSection";
import { ALL_COLLECTION_SLUG, collectionHref } from "../../../lib/catalogLinks";
import { requestCollection, type CollectionPage } from "../../../services/productService";

// Danh sách sản phẩm đổi liên tục (giá, tồn kho, flash sale) và lúc build image không có BFF: dựng theo request.
export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ slug: string }> };

type CollectionLoadResult = { status: "found"; collection: CollectionPage } | { status: "not-found" } | { status: "error" };

// `cache` gộp lời gọi của generateMetadata và của trang trong cùng một request thành một lần gọi API.
const loadCollection = cache(async (slug: string): Promise<CollectionLoadResult> => {
    try {
        const collection = await requestCollection(slug);
        return collection ? { status: "found", collection } : { status: "not-found" };
    } catch {
        return { status: "error" };
    }
});

const slugOf = async (params: PageProps["params"]) => decodeURIComponent((await params).slug).trim().toLowerCase();

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
    const slug = await slugOf(params);
    const result = await loadCollection(slug);
    if (result.status === "not-found") return { title: "Không tìm thấy danh mục", robots: { index: false } };
    const name = result.status === "found" ? result.collection.name : "Sản phẩm";
    return {
        title: slug === ALL_COLLECTION_SLUG ? "Tất cả sản phẩm" : name,
        // Bộ lọc, trang, từ khoá nằm ở query: mọi biến thể cùng trỏ về một URL chuẩn của danh mục.
        alternates: { canonical: collectionHref(slug) },
    };
}

export default async function CollectionRoutePage({ params }: PageProps) {
    const slug = await slugOf(params);
    const result = await loadCollection(slug);
    if (result.status === "not-found") notFound();

    return (
        <div className="page-shell">
            <Header />
            <main className="main-content mx-auto w-[min(1280px,calc(100%-30px))] pb-14 pt-4">
                {/* CollectionListing đọc query bằng useSearchParams: cần Suspense để phần còn lại dựng được trên server. */}
                <Suspense fallback={<CollectionFallback />}>
                    <CollectionListing
                        slug={slug}
                        collection={result.status === "found" ? result.collection : null}
                    />
                </Suspense>
            </main>
            <Footer />
        </div>
    );
}

function CollectionFallback() {
    return (
        <div aria-busy="true">
            <div className="mb-4 h-4 w-48 animate-pulse rounded bg-[#F8EEF2]" />
            <div className="grid items-start gap-6 lg:grid-cols-[250px_minmax(0,1fr)]">
                <div className="hidden h-96 animate-pulse rounded-xl bg-[#FBF3F6] lg:block" />
                <ProductGridSkeleton count={8} />
            </div>
        </div>
    );
}
