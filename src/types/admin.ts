import type { Pagination } from "./api";
import type { User } from "./auth";
import type { Product } from "./product";

export type VoucherDiscountType = "percent" | "fixed";
export type AdminAssignableRole = "admin" | "staff";
export type AdminDepartment = "sales" | "warehouse" | "support" | "marketing";

export interface AdminTopSellingProduct {
    productId: string;
    name: string;
    image?: string;
    /** Mỗi dòng một (sản phẩm, phân loại); đơn cũ chưa ghi phân loại: null. */
    variantId?: string | null;
    variantTitle?: string | null;
    unitsSold: number;
    revenue: number;
}

export interface AdminMonthlyRevenue {
    month: number;
    revenue: number;
    orders: number;
}

export interface AdminRevenuePoint {
    date: string;
    revenue: number;
    orders?: number;
}

export interface AdminOverviewStatusStat {
    status?: string;
    method?: string;
    label: string;
    count: number;
    percent: number;
}

export interface AdminOverview {
    totalRevenue: number;
    totalOrders: number;
    newCustomers: number;
    returningCustomers: number;
    soldProducts: number;
    averageOrderValue: number;
    revenueChart: AdminRevenuePoint[];
    orderStatusStats: AdminOverviewStatusStat[];
    paymentMethodStats: AdminOverviewStatusStat[];
    topSellingProducts: AdminTopSellingProduct[];
    /** Mỗi dòng một PHÂN LOẠI đang bán còn 1…ngưỡng "sắp hết hàng" (Cài đặt); hết hàng không nằm ở đây. */
    lowStockProducts: Array<{
        productId: string;
        name: string;
        image?: string;
        variantId?: string | null;
        variantTitle?: string | null;
        /** Số còn bán được của phân loại. */
        stock: number;
        soldCount: number;
    }>;
    customerStats: {
        totalCustomers: number;
        newCustomers: number;
        returningCustomers: number;
        returningRate: number;
    };
    // Nguồn không trả lời kịp ("catalog": tồn kho thấp; "user-access": tổng khách, khách mới):
    // phần tương ứng là 0 hoặc rỗng giả, không được hiện như số thật.
    unavailable?: string[];
}

export interface AdminStatistics {
    year: number;
    totalRevenue: number;
    totalOrders: number;
    totalCustomers: number;
    totalProducts: number;
    topSellingProducts: AdminTopSellingProduct[];
    monthlyRevenue: AdminMonthlyRevenue[];
}

export interface AdminProductListResult {
    items: Product[];
    pagination: Pagination;
    stats?: {
        total: number;
        active: number;
        hidden: number;
        lowStock: number;
        outOfStock: number;
        bestseller: number;
    };
    filters?: {
        categories: string[];
        brands: string[];
    };
}

export interface AdminProductPayload {
    name: string;
    slug?: string;
    sku?: string;
    product_name_vn?: string;
    product_name_en?: string;
    brand?: string;
    category_level_1?: string;
    category_level_2?: string;
    benefits?: string;
    product_type?: string;
    sale_price: number;
    original_price?: number | null;
    stock: number;
    image_url?: string;
    images?: string[];
    description?: string;
    shortDescription?: string;
    detailDescription?: string;
    ingredients?: string;
    usage_instructions?: string;
    skin_type?: string;
    volume?: string;
    /** Nhãn phân loại ("Dung tích", "Màu sắc"…); null = tự động (khách thấy "Phân loại"). Thiếu = giữ nguyên. */
    variantLabel?: string | null;
    origin?: string;
    isActive?: boolean;
}

export interface AdminUser extends User {
    isBlocked?: boolean;
    phone?: string;
    department?: AdminDepartment | "";
    createdAt?: string;
    lastLoginAt?: string;
}

export interface AdminUserListResult {
    items: AdminUser[];
    pagination: Pagination;
    stats?: {
        total: number;
        admins: number;
        staff: number;
        customers: number;
        blocked: number;
    };
}

export interface AdminUserPayload {
    name: string;
    email: string;
    phone?: string;
    password: string;
    role: AdminAssignableRole;
    department?: AdminDepartment | "";
    isBlocked?: boolean;
}

export interface AdminVoucher {
    _id: string;
    code: string;
    name: string;
    description?: string;
    discountType: VoucherDiscountType;
    discountValue: number;
    minOrderValue: number;
    maxDiscount?: number | null;
    startDate: string;
    endDate: string;
    usageLimit: number;
    usedCount: number;
    /** Số lần mỗi khách được dùng; 0 = không giới hạn (voucher cũ). */
    perUserLimit?: number;
    isActive: boolean;
    createdAt?: string;
    updatedAt?: string;
}

export interface AdminVoucherListResult {
    items: AdminVoucher[];
    pagination: Pagination;
    stats?: {
        total: number;
        active: number;
        inactive: number;
        expired: number;
        lowUsageLeft: number;
    };
}

export interface AdminVoucherPayload {
    code: string;
    name: string;
    description?: string;
    discountType: VoucherDiscountType;
    discountValue: number;
    minOrderValue: number;
    maxDiscount?: number | null;
    startDate: string;
    endDate: string;
    usageLimit: number;
    /** Số lần mỗi khách được dùng. Lượt đã dùng (usedCount) không gửi: chỉ đơn hàng mới đổi số này. */
    perUserLimit: number;
    isActive?: boolean;
}
