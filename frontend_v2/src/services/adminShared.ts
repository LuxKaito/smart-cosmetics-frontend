export const cleanQuery = <T extends object>(query: T) =>
    Object.fromEntries(
        Object.entries(query as Record<string, unknown>).filter(
            ([, value]) =>
                value !== undefined &&
                value !== null &&
                value !== "" &&
                !(typeof value === "number" && Number.isNaN(value)),
        ),
    );

// Trang tổng quan (admin và nhân viên): BFF gộp số liệu từ nhiều dịch vụ; dịch vụ không trả lời kịp nằm trong
// `unavailable` và phần số liệu của nó là 0 giả. Tên dịch vụ đổi sang phần số liệu bị ảnh hưởng.
const UNAVAILABLE_SOURCE_LABELS: Record<string, string> = {
    catalog: "danh sách sản phẩm sắp hết hàng",
    "user-access": "số liệu khách hàng",
};

export const formatUnavailableSources = (sources?: string[]) =>
    (sources || []).map((source) => UNAVAILABLE_SOURCE_LABELS[source] || source).join(", ");

export const normalizePagination = (pagination?: {
    page?: number;
    limit?: number;
    total?: number;
    pages?: number;
}) => ({
    page: Number(pagination?.page || 1),
    limit: Number(pagination?.limit || 10),
    total: Number(pagination?.total || 0),
    pages: Number(pagination?.pages || 1),
});
