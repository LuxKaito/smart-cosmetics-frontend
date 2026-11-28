import type { Metadata } from "next";
import { notFound } from "next/navigation";
import EditorialDetailPage from "../../../components/editorial/EditorialDetailPage";
import EditorialUnavailable from "../../../components/editorial/EditorialUnavailable";
import {
    articleMetadata,
    loadArticle,
} from "../../../components/editorial/editorialPages";

// Render mỗi lần mở: bài bị gỡ (về bản nháp) hoặc xoá thì trả 404 ngay. API là nguồn duy nhất, không dùng bài tĩnh.
export const dynamic = "force-dynamic";

const LISTING_HREF = "/tin-tuc-luxberry";
const LISTING_LABEL = "Tin tức LuxBerry";

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
    const { slug } = await params;
    return articleMetadata(await loadArticle(slug, "NEWS"), LISTING_LABEL);
}

export default async function LuxberryNewsDetailPage({ params }: PageProps) {
    const { slug } = await params;
    const result = await loadArticle(slug, "NEWS");
    if (result.status === "not-found") notFound();
    if (result.status === "error") {
        return (
            <EditorialUnavailable
                listingHref={LISTING_HREF}
                listingLabel={LISTING_LABEL}
            />
        );
    }

    return (
        <EditorialDetailPage
            article={result.article}
            listingHref={LISTING_HREF}
            listingLabel={LISTING_LABEL}
        />
    );
}
