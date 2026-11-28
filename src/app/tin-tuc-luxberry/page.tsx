import type { Metadata } from "next";
import EditorialListingPage from "../../components/editorial/EditorialListingPage";
import {
    listingMetadata,
    loadListingPage,
} from "../../components/editorial/editorialPages";

// Bài viết lấy từ API mỗi lần mở trang: admin đăng, sửa hay gỡ bài thì có hiệu lực ngay; build image không cần BFF.
export const dynamic = "force-dynamic";

const TITLE = "Tin tức";
const DESCRIPTION =
    "Theo dõi thông tin mới về sản phẩm, ưu đãi và chính sách mua sắm tại LuxBerry Beauty.";

export async function generateMetadata(): Promise<Metadata> {
    return listingMetadata(await loadListingPage("NEWS"), TITLE, DESCRIPTION);
}

export default async function LuxberryNewsPage() {
    return (
        <EditorialListingPage
            title="Tin tức LuxBerry"
            description={DESCRIPTION}
            featuredTitle="Tin tức nổi bật"
            postType="NEWS"
            initialPage={await loadListingPage("NEWS")}
            articleBaseHref="/tin-tuc-luxberry"
        />
    );
}
