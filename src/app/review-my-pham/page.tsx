import type { Metadata } from "next";
import EditorialListingPage from "../../components/editorial/EditorialListingPage";
import {
    listingMetadata,
    loadListingPage,
} from "../../components/editorial/editorialPages";

// Bài viết lấy từ API mỗi lần mở trang: admin đăng, sửa hay gỡ bài thì có hiệu lực ngay; build image không cần BFF.
export const dynamic = "force-dynamic";

const TITLE = "Góc làm đẹp";
const DESCRIPTION =
    "Khám phá các bài review, danh sách sản phẩm đáng thử và hướng dẫn lựa chọn mỹ phẩm phù hợp với nhu cầu chăm sóc cá nhân.";

export async function generateMetadata(): Promise<Metadata> {
    return listingMetadata(await loadListingPage("REVIEW"), TITLE, DESCRIPTION);
}

export default async function BeautyReviewsPage() {
    return (
        <EditorialListingPage
            title="GÓC LÀM ĐẸP LUXBERRY"
            description={DESCRIPTION}
            featuredTitle="Bài viết nổi bật"
            postType="REVIEW"
            initialPage={await loadListingPage("REVIEW")}
            articleBaseHref="/review-my-pham"
        />
    );
}
