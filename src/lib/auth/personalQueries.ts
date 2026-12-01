/**
 * Khoá TanStack Query của dữ liệu công khai (ai xem cũng như nhau) được giữ lại khi đăng xuất, để trang chủ không
 * phải tải lại. Mọi khoá khác coi là dữ liệu riêng của người vừa đăng xuất (lịch hẹn, đánh giá kèm quyền viết,
 * dữ liệu quản trị…) và bị xoá; khoá mới chưa có ở đây thì mặc định bị xoá, chỉ tốn một lần tải lại.
 */
const PUBLIC_ROOTS = new Set([
    "product-categories",
    "product-filters",
    "products",
    "collection-page",
    "comprehensive-care-products",
    "content-banners",
    "content-posts",
    "home-best-sellers",
    "home-hot-deals",
    "home-new-arrivals",
    "home-hot-collection",
    "public-vouchers",
    "shop-info",
    "flash-sale",
]);

/** Khoá công khai có tiền tố hai phần (phần đầu dùng chung với dữ liệu riêng, ví dụ `booking`/`my`). */
const PUBLIC_PREFIXES: ReadonlyArray<readonly [string, string]> = [
    ["vouchers", "public"],
    ["booking", "services"],
    ["booking", "slots"],
    ["booking", "next-free-day"],
];

export function isPublicQueryKey(queryKey: readonly unknown[]): boolean {
    const [root, second] = queryKey;
    if (typeof root !== "string") return false;
    if (PUBLIC_ROOTS.has(root)) return true;
    return PUBLIC_PREFIXES.some(([first, next]) => first === root && next === second);
}
