import { apiRequest } from "../lib/apiClient";
import type { AdminProductListResult, AdminProductPayload } from "../types/admin";
import type { Product } from "../types/product";
import { cleanQuery, normalizePagination } from "./adminShared";

/** Một nút của cây danh mục trong `GET /admin/products/options`. */
export interface AdminCategoryOption {
    id: string;
    name: string;
    level: number;
    children: AdminCategoryOption[];
}

/** Giá trị gợi ý cho các ô của form sản phẩm (vẫn cho nhập giá trị mới). */
export interface AdminProductOptions {
    categories: AdminCategoryOption[];
    brands: string[];
    skinTypes: string[];
}

/**
 * Dữ liệu form gửi lên: thêm danh mục cấp 3, 4 (có trong DTO của backend). `stock` chỉ gửi khi tạo mới; khi sửa,
 * tồn kho đổi riêng qua `updateStock` (cộng/trừ) để không ghi đè phần đơn vừa giữ hàng.
 */
export type AdminProductFormPayload = Omit<AdminProductPayload, "stock"> & {
    stock?: number;
    category_level_3?: string;
    category_level_4?: string;
};

export interface AdminProductQuery {
    page?: number;
    limit?: number;
    search?: string;
    category?: string;
    brand?: string;
    isActive?: boolean;
    sort?: string;
}

const normalizeProduct = (product: Product): Product => ({
    ...(product || {}),
    _id: product?._id || product?.id,
    image:
        product?.image ||
        product?.image_url ||
        product?.imageUrl ||
        (Array.isArray(product?.images) ? product.images[0] : undefined),
    sale_price: Number(product?.sale_price ?? 0),
    price: Number(product?.sale_price ?? 0),
    stock: Number(product?.stock || 0),
    soldCount: Number(product?.soldCount || 0),
    category: product?.category || product?.category_level_2 || product?.category_level_1 || "",
    subcategory: product?.subcategory || product?.product_type || product?.benefits || "",
    usageInstructions: product?.usageInstructions || product?.usage_instructions || "",
});

export const adminProductService = {
    async list(query: AdminProductQuery = {}): Promise<AdminProductListResult> {
        const data = await apiRequest<AdminProductListResult>({
            url: "/admin/products",
            params: cleanQuery(query),
        });
        return {
            ...data,
            items: (data.items || []).map(normalizeProduct),
            pagination: normalizePagination(data.pagination),
        };
    },
    /** Một sản phẩm theo mã (SP000001), kể cả đã ẩn; form flash sale dùng để đọc tồn kho của dòng đã lưu. */
    async get(productId: string): Promise<Product> {
        const data = await apiRequest<{ product: Product }>({
            url: `/admin/products/${encodeURIComponent(productId)}`,
        });
        return normalizeProduct(data.product);
    },
    async getOptions(): Promise<AdminProductOptions> {
        const data = await apiRequest<Partial<AdminProductOptions>>({
            url: "/admin/products/options",
        });
        return {
            categories: Array.isArray(data?.categories) ? data.categories : [],
            brands: Array.isArray(data?.brands) ? data.brands : [],
            skinTypes: Array.isArray(data?.skinTypes) ? data.skinTypes : [],
        };
    },
    async create(payload: AdminProductFormPayload & { stock: number }): Promise<Product> {
        const data = await apiRequest<{ product: Product }>({
            url: "/admin/products",
            method: "POST",
            data: payload,
        });
        return normalizeProduct(data.product);
    },
    async update(productId: string, payload: Partial<AdminProductFormPayload>): Promise<Product> {
        const data = await apiRequest<{ product: Product }>({
            url: `/admin/products/${productId}`,
            method: "PATCH",
            data: payload,
        });
        return normalizeProduct(data.product);
    },
    /** Cộng (nhập hàng) hoặc trừ (số âm) vào số còn bán được; backend từ chối nếu kết quả âm. */
    async updateStock(productId: string, delta: number): Promise<Product> {
        const data = await apiRequest<{ product: Product }>({
            url: `/admin/products/${productId}/stock`,
            method: "PATCH",
            data: { delta },
        });
        return normalizeProduct(data.product);
    },
    disable(productId: string) {
        return apiRequest<{ deleted: boolean; disabled?: boolean }>({
            url: `/admin/products/${productId}`,
            method: "DELETE",
        });
    },
    async restore(productId: string): Promise<Product> {
        const data = await apiRequest<{ product: Product }>({
            url: `/admin/products/${productId}`,
            method: "PATCH",
            data: { isActive: true },
        });
        return normalizeProduct(data.product);
    },
};
