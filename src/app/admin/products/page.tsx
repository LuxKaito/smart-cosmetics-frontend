"use client";

import { Suspense, useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Edit3, EyeOff, PackageX, Plus, RotateCcw, Star, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import AdminPagination from "../../../components/admin/AdminPagination";
import ConfirmDialog from "../../../components/admin/ConfirmDialog";
import ProductForm, { type ProductFormResult } from "../../../components/admin/ProductForm";
import StatusBadge from "../../../components/admin/StatusBadge";
import { mapProductSaveError } from "../../../components/admin/product/productVariantsForm";
import { KpiCard, KpiRow, count, money } from "../../../components/admin/dashboard/dashboardUi";
import IconActionButton, { RowActions } from "../../../components/admin/ui/IconActionButton";
import ListTable, { CELL_MAIN, CELL_SUB, ListError, ROW, TD, TH, TableMessageRow } from "../../../components/admin/ui/ListTable";
import ListToolbar, { ToolbarButton, ToolbarSelect } from "../../../components/admin/ui/ListToolbar";
import ProductThumb from "../../../components/admin/ui/ProductThumb";
import StatusTabs from "../../../components/admin/ui/StatusTabs";
import { pickAllowed, readLimit, useListParams, useSearchParamText } from "../../../hooks/useListParams";
import { getErrorMessage } from "../../../lib/errors";
import { adminProductService, type AdminProductQuery } from "../../../services/adminProductService";
import type { Pagination } from "../../../types/api";
import type { Product } from "../../../types/product";

const emptyPagination: Pagination = { page: 1, limit: 10, total: 0, pages: 1 };
// Cùng ngưỡng "sắp hết hàng" với backend (LOW_STOCK_THRESHOLD của catalog) để nhãn khớp số liệu ở thẻ thống kê.
const LOW_STOCK_THRESHOLD = 10;
const TOAST_OPTIONS = { duration: 1000 };
const QUERY_KEY = ["admin-products"] as const;
const TABLE_ID = "admin-products-table";
const STATUS_VALUES = ["active", "hidden"] as const;
// Bộ lọc của hai thẻ kho (đếm theo PHÂN LOẠI đang bán, ngưỡng "sắp hết" của Cài đặt): sản phẩm có ít nhất một phân loại
// sắp hết (`low`) / đã hết (`out`).
const STOCK_FILTER_OPTIONS = [
    { value: "low", label: "Có phân loại sắp hết" },
    { value: "out", label: "Có phân loại hết hàng" },
] as const;
const STOCK_VALUES = STOCK_FILTER_OPTIONS.map((option) => option.value);
const DEFAULT_SORT = "-createdAt";
const SORT_OPTIONS = [
    { value: "-createdAt", label: "Mới thêm trước" },
    { value: "-soldCount", label: "Bán chạy nhất" },
    { value: "stock", label: "Tồn kho thấp nhất" },
    { value: "name", label: "Tên A → Z" },
] as const;
const SORT_VALUES = SORT_OPTIONS.map((option) => option.value);

const productId = (product: Product) => String(product._id || product.id || "");

export default function AdminProductsPage() {
    return (
        <Suspense fallback={null}>
            <ProductsList />
        </Suspense>
    );
}

/**
 * Sản phẩm (quyền `product.update`): tab Tất cả / Đang kinh doanh / Đã ẩn có số đếm, thanh công cụ (tìm, danh mục,
 * thương hiệu, sắp xếp) trên URL. Thẻ số liệu chỉ còn việc cần để ý về kho và hàng bán chạy; `stats` không theo bộ lọc.
 */
function ProductsList() {
    const queryClient = useQueryClient();
    const params = useListParams();
    const [searchText, setSearchText] = useSearchParamText(params);
    const status = pickAllowed(params.get("status"), STATUS_VALUES);
    const sort = pickAllowed(params.get("sort"), SORT_VALUES) || DEFAULT_SORT;
    const category = params.get("category");
    const brand = params.get("brand");
    const stockFilter = pickAllowed(params.get("stock"), STOCK_VALUES);
    const keyword = params.get("q").trim();
    const limit = readLimit(params.get("limit"));

    const [formOpen, setFormOpen] = useState(false);
    const [formMode, setFormMode] = useState<"create" | "edit">("create");
    const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
    const [confirmTarget, setConfirmTarget] = useState<Product | null>(null);
    const [saving, setSaving] = useState(false);

    const query: AdminProductQuery = {
        page: params.page,
        limit,
        sort,
        search: keyword || undefined,
        category: category || undefined,
        brand: brand || undefined,
        isActive: status ? status === "active" : undefined,
        stock: stockFilter || undefined,
    };
    const list = useQuery({
        queryKey: [...QUERY_KEY, "list", query],
        queryFn: () => adminProductService.list(query),
        placeholderData: keepPreviousData,
    });
    const stats = list.data?.stats;
    const products = list.data?.items ?? [];
    const categoryOptions = list.data?.filters?.categories ?? [];
    const brandOptions = list.data?.filters?.brands ?? [];
    const filtered = Boolean(keyword || category || brand || stockFilter || sort !== DEFAULT_SORT);
    const reload = () => queryClient.invalidateQueries({ queryKey: QUERY_KEY });

    const submitProduct = async ({ payload, stockDelta }: ProductFormResult) => {
        try {
            if (formMode === "create") {
                await adminProductService.create({ ...payload, stock: payload.stock ?? 0 });
                toast.success("Đã thêm sản phẩm.", TOAST_OPTIONS);
            } else if (selectedProduct && productId(selectedProduct)) {
                const id = productId(selectedProduct);
                await adminProductService.update(id, payload);
                if (stockDelta !== 0) {
                    // Cộng/trừ ngay trên số hiện có ở máy chủ (PATCH /:id/stock), không ghi đè số tuyệt đối.
                    try {
                        await adminProductService.updateStock(id, stockDelta);
                    } catch (stockError) {
                        await reload();
                        throw new Error(
                            `Đã lưu thông tin sản phẩm nhưng chưa chỉnh được tồn kho: ${
                                stockError instanceof Error ? stockError.message : "lỗi không xác định"
                            }`,
                        );
                    }
                }
                toast.success("Đã cập nhật sản phẩm.", TOAST_OPTIONS);
            }
            setFormOpen(false);
            await reload();
        } catch (requestError) {
            // VARIANT_IN_USE / VARIANT_REQUIRED… thành câu dễ hiểu; form tự thêm lại phân loại không xoá được.
            toast.error(mapProductSaveError(requestError).message, TOAST_OPTIONS);
            throw requestError;
        }
    };

    const toggleProductVisibility = async () => {
        if (!confirmTarget || !productId(confirmTarget)) return;
        try {
            setSaving(true);
            const id = productId(confirmTarget);
            if (confirmTarget.isActive === false) await adminProductService.restore(id);
            else await adminProductService.disable(id);
            toast.success(confirmTarget.isActive === false ? "Đã hiện lại sản phẩm." : "Đã ẩn sản phẩm.", TOAST_OPTIONS);
            setConfirmTarget(null);
            await reload();
        } catch (requestError) {
            toast.error(
                requestError instanceof Error ? requestError.message : "Không cập nhật được trạng thái sản phẩm.",
                TOAST_OPTIONS,
            );
        } finally {
            setSaving(false);
        }
    };

    const openEdit = (product: Product) => {
        setSelectedProduct(product);
        setFormMode("edit");
        setFormOpen(true);
    };

    return (
        <div className="min-w-0 space-y-5">
            {/* Tiêu đề và mô tả trang nằm ở dải đầu khung quản trị (`adminNav.ts`). */}
            <KpiRow columns={3}>
                <KpiCard
                    label="Phân loại sắp hết"
                    value={stats ? count(stats.lowStock) : "--"}
                    icon={TriangleAlert}
                    tone="amber"
                    href="/admin/products?status=active&stock=low&sort=stock"
                    sub="Phân loại đang bán còn ít (ngưỡng ở Cài đặt)"
                />
                <KpiCard
                    label="Phân loại hết hàng"
                    value={stats ? count(stats.outOfStock) : "--"}
                    icon={PackageX}
                    tone="rose"
                    href="/admin/products?status=active&stock=out&sort=stock"
                    sub="Phân loại đang bán đã hết hàng"
                />
                <KpiCard
                    label="Bán chạy"
                    value={stats ? count(stats.bestseller) : "--"}
                    icon={Star}
                    tone="pink"
                    href="/admin/products?sort=-soldCount"
                    sub="Đạt ngưỡng bán chạy trong Cài đặt"
                />
            </KpiRow>

            <StatusTabs
                tabs={[
                    { value: "", label: "Tất cả", count: stats?.total },
                    { value: "active", label: "Đang kinh doanh", count: stats?.active },
                    { value: "hidden", label: "Đã ẩn", count: stats?.hidden },
                ]}
                value={status}
                onChange={(value) => params.write({ status: value || null })}
                label="Lọc sản phẩm theo trạng thái"
                controls={TABLE_ID}
                actions={
                    <ToolbarButton
                        onClick={() => {
                            setSelectedProduct(null);
                            setFormMode("create");
                            setFormOpen(true);
                        }}>
                        <Plus size={17} aria-hidden="true" />
                        Thêm sản phẩm
                    </ToolbarButton>
                }
            />

            <ListToolbar
                search={{
                    value: searchText,
                    onChange: setSearchText,
                    placeholder: "Tìm tên, thương hiệu, mã SP, SKU…",
                    label: "Tìm sản phẩm",
                }}
                filtered={filtered}
                onReset={() => {
                    setSearchText("");
                    params.write({ q: null, category: null, brand: null, stock: null, sort: null });
                }}>
                <ToolbarSelect
                    aria-label="Lọc theo danh mục"
                    value={category}
                    onChange={(event) => params.write({ category: event.target.value || null })}>
                    <option value="">Mọi danh mục</option>
                    {/* Giá trị trên URL chưa có trong danh sách (đang tải) vẫn phải hiện đúng. */}
                    {category && !categoryOptions.includes(category) ? <option value={category}>{category}</option> : null}
                    {categoryOptions.map((option) => (
                        <option key={option} value={option}>
                            {option}
                        </option>
                    ))}
                </ToolbarSelect>
                <ToolbarSelect
                    aria-label="Lọc theo thương hiệu"
                    value={brand}
                    onChange={(event) => params.write({ brand: event.target.value || null })}>
                    <option value="">Mọi thương hiệu</option>
                    {brand && !brandOptions.includes(brand) ? <option value={brand}>{brand}</option> : null}
                    {brandOptions.map((option) => (
                        <option key={option} value={option}>
                            {option}
                        </option>
                    ))}
                </ToolbarSelect>
                <ToolbarSelect
                    aria-label="Lọc theo tồn kho phân loại"
                    value={stockFilter}
                    onChange={(event) => params.write({ stock: event.target.value || null })}>
                    <option value="">Mọi mức tồn kho</option>
                    {STOCK_FILTER_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                            {option.label}
                        </option>
                    ))}
                </ToolbarSelect>
                <ToolbarSelect
                    aria-label="Sắp xếp sản phẩm"
                    value={sort === DEFAULT_SORT ? "" : sort}
                    onChange={(event) => params.write({ sort: event.target.value || null })}>
                    {SORT_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value === DEFAULT_SORT ? "" : option.value}>
                            {option.label}
                        </option>
                    ))}
                </ToolbarSelect>
            </ListToolbar>

            {list.isError ? <ListError>{getErrorMessage(list.error, "Không tải được sản phẩm.")}</ListError> : null}

            <ListTable
                id={TABLE_ID}
                label="Danh sách sản phẩm"
                columns={["40%", "12%", "9%", "9%", "14%", 100]}
                busy={list.isFetching}
                head={
                    <tr>
                        <th className={TH}>Sản phẩm</th>
                        <th className={`${TH} text-right`}>Giá bán</th>
                        <th className={`${TH} text-right`}>Tồn kho</th>
                        <th className={`${TH} text-right`}>Đã bán</th>
                        <th className={TH}>Trạng thái</th>
                        <th className={`${TH} text-right`}>
                            <span className="sr-only">Thao tác</span>
                        </th>
                    </tr>
                }
                footer={
                    <AdminPagination
                        pagination={list.data?.pagination ?? { ...emptyPagination, limit }}
                        onPageChange={params.setPage}
                        onLimitChange={(next) => params.write({ limit: next === 10 ? null : next })}
                    />
                }>
                {list.isPending ? (
                    <TableMessageRow colSpan={6}>Đang tải sản phẩm...</TableMessageRow>
                ) : products.length ? (
                    products.map((product) => {
                        const id = productId(product);
                        const stock = Number(product.stock || 0);
                        const hidden = product.isActive === false;
                        const meta = [product.brand, product.category_level_2 || product.category_level_1, product.sku || id]
                            .filter(Boolean)
                            .join(" · ");
                        return (
                            <tr key={id || product.slug || product.name} className={ROW}>
                                <td className={TD}>
                                    <div className="flex min-w-0 items-center gap-3">
                                        <ProductThumb src={product.image} />
                                        <div className="min-w-0">
                                            <span className={CELL_MAIN} title={product.name}>
                                                {product.name}
                                            </span>
                                            <span className={CELL_SUB} title={meta}>
                                                {meta || "--"}
                                            </span>
                                        </div>
                                    </div>
                                </td>
                                <td className={`${TD} truncate text-right font-semibold tabular-nums text-[#2B1B24]`}>
                                    {money(product.sale_price || product.price || 0)}
                                </td>
                                <td
                                    className={`${TD} text-right tabular-nums ${
                                        !hidden && stock <= 0
                                            ? "font-semibold text-[#BE123C]"
                                            : !hidden && stock <= LOW_STOCK_THRESHOLD
                                              ? "font-semibold text-amber-700"
                                              : "text-[#2B1B24]"
                                    }`}>
                                    {count(stock)}
                                </td>
                                <td className={`${TD} text-right tabular-nums text-[#2B1B24]`}>{count(Number(product.soldCount || 0))}</td>
                                <td className={TD}>{renderProductStatus(product)}</td>
                                <td className={TD}>
                                    <RowActions>
                                        <IconActionButton label={`Sửa sản phẩm ${product.name}`} icon={Edit3} onClick={() => openEdit(product)} />
                                        {hidden ? (
                                            <IconActionButton
                                                label="Hiện lại sản phẩm"
                                                icon={RotateCcw}
                                                tone="success"
                                                onClick={() => setConfirmTarget(product)}
                                            />
                                        ) : (
                                            <IconActionButton
                                                label="Ẩn sản phẩm"
                                                icon={EyeOff}
                                                tone="danger"
                                                onClick={() => setConfirmTarget(product)}
                                            />
                                        )}
                                    </RowActions>
                                </td>
                            </tr>
                        );
                    })
                ) : (
                    <TableMessageRow colSpan={6}>
                        {filtered || status ? "Không có sản phẩm nào khớp bộ lọc." : "Chưa có sản phẩm nào."}
                    </TableMessageRow>
                )}
            </ListTable>

            <ProductForm
                open={formOpen}
                mode={formMode}
                initialValue={selectedProduct}
                onClose={() => setFormOpen(false)}
                onSubmit={submitProduct}
            />
            <ConfirmDialog
                open={Boolean(confirmTarget)}
                title={confirmTarget?.isActive === false ? "Hiện lại sản phẩm" : "Ẩn sản phẩm"}
                description={`Sản phẩm "${confirmTarget?.name || ""}" sẽ được cập nhật trạng thái.`}
                confirmLabel={confirmTarget?.isActive === false ? "Hiện lại" : "Ẩn"}
                danger={confirmTarget?.isActive !== false}
                isLoading={saving}
                onClose={() => setConfirmTarget(null)}
                onConfirm={() => void toggleProductVisibility()}
            />
        </div>
    );
}

function renderProductStatus(product: Product) {
    const stock = Number(product.stock || 0);
    if (product.isActive === false) return <StatusBadge tone="gray">Đã ẩn</StatusBadge>;
    if (stock <= 0) return <StatusBadge tone="red">Hết hàng</StatusBadge>;
    if (stock <= LOW_STOCK_THRESHOLD) return <StatusBadge tone="orange">Sắp hết hàng</StatusBadge>;
    return <StatusBadge tone="green">Đang kinh doanh</StatusBadge>;
}
