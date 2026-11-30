"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Image from "next/image";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { Lock, Plus, Search, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { readStock } from "../../lib/flashSale";
import { canOptimizeImage } from "../../lib/images";
import { getVariantLabel, variantLine, variantStock } from "../../lib/variants";
import { adminProductService } from "../../services/adminProductService";
import { ADMIN_FLASH_SALES_QUERY_KEY, adminFlashSaleService } from "../../services/adminFlashSaleService";
import { FLASH_SALE_CURRENT_QUERY_KEY } from "../../services/flashSaleService";
import type { FlashSaleStatus } from "../../types/flashSale";
import type { Product } from "../../types/product";
import StatusBadge from "./StatusBadge";
import IconActionButton from "./ui/IconActionButton";
import {
    DEFAULT_PER_ORDER_LIMIT,
    DEFAULT_QUOTA,
    MAX_NAME_LENGTH,
    MAX_QUOTA,
    STATUS_LABELS,
    STATUS_TONES,
    applyVariantData,
    formatMoney,
    hasFormErrors,
    isFlashPriceLocked,
    isStockChecked,
    mapFlashSaleError,
    percentOff,
    sellableVariants,
    toFormValues,
    toPayload,
    validateFlashSaleForm,
    type FlashSaleFormErrors,
    type FlashSaleFormRow,
    type FlashSaleFormValues,
} from "./flash-sale/flashSaleFormUtils";

interface FlashSaleFormProps {
    open: boolean;
    /** Mã đợt khi sửa / xem; null khi tạo mới. */
    code: string | null;
    onClose: () => void;
}

const inputClass =
    "h-11 w-full rounded-2xl border border-[#FFD4E1] bg-[#FFF7FA] px-4 text-sm text-[#2B1B24] outline-none placeholder:text-[#b59aa4] focus:border-[#F999B7] disabled:cursor-not-allowed disabled:opacity-60";
const cellInputClass =
    "h-10 w-full min-w-0 rounded-xl border border-[#FFD4E1] bg-white px-3 text-sm text-[#2B1B24] outline-none focus:border-[#F999B7] disabled:cursor-not-allowed disabled:bg-[#F7F2F4] disabled:text-[#7A6A70]";

const emptyValues: FlashSaleFormValues = { name: "", startsAt: "", endsAt: "", rows: [] };
const emptyErrors: FlashSaleFormErrors = { rows: {} };
const SEARCH_DEBOUNCE_MS = 300;
/** Sản phẩm của từng dòng (`GET /admin/products/:id`): biến thể, giá thường, tồn kho. */
const PRODUCT_QUERY_KEY = ["admin-flash-sale-product"] as const;

/** Tạo / sửa một đợt flash sale. Đợt đã kết thúc hoặc đã dừng chỉ xem được. */
export default function FlashSaleForm({ open, code, onClose }: FlashSaleFormProps) {
    const queryClient = useQueryClient();
    const detailQuery = useQuery({
        queryKey: [...ADMIN_FLASH_SALES_QUERY_KEY, "detail", code],
        queryFn: () => adminFlashSaleService.get(code as string),
        enabled: open && Boolean(code),
        staleTime: 0,
        // Không tải lại khi quay lại tab: dữ liệu mới sẽ ghi đè phần quản trị viên đang sửa.
        refetchOnWindowFocus: false,
    });
    const detail = code ? detailQuery.data ?? null : null;
    const status: FlashSaleStatus | null = detail?.status ?? null;
    const readOnly = status === "ENDED" || status === "STOPPED";

    const [values, setValues] = useState<FlashSaleFormValues>(emptyValues);
    const [errors, setErrors] = useState<FlashSaleFormErrors>(emptyErrors);
    const [submitted, setSubmitted] = useState(false);
    const [serverError, setServerError] = useState("");
    const [searchText, setSearchText] = useState("");
    const [searchTerm, setSearchTerm] = useState("");
    // Form đã nạp dữ liệu cho đợt nào ("new" khi tạo); chỉ nạp một lần mỗi lần mở, chờ bản mới nhất từ máy chủ.
    const [loadedKey, setLoadedKey] = useState<string | null>(null);
    const formKey = code ?? "new";

    useEffect(() => {
        if (!open) {
            setLoadedKey(null);
            return;
        }
        if (loadedKey === formKey) return;
        if (code && (!detailQuery.data || detailQuery.isFetching)) return;
        setValues(code ? toFormValues(detailQuery.data ?? null) : emptyValues);
        setErrors(emptyErrors);
        setSubmitted(false);
        setServerError("");
        setSearchText("");
        setSearchTerm("");
        setLoadedKey(formKey);
    }, [open, code, formKey, loadedKey, detailQuery.data, detailQuery.isFetching]);

    useEffect(() => {
        const timer = setTimeout(() => setSearchTerm(searchText.trim()), SEARCH_DEBOUNCE_MS);
        return () => clearTimeout(timer);
    }, [searchText]);

    const searchQuery = useQuery({
        queryKey: ["admin-flash-sale-product-search", searchTerm],
        queryFn: () => adminProductService.list({ search: searchTerm, limit: 8, isActive: true }),
        enabled: open && !readOnly && searchTerm.length >= 2,
        staleTime: 30_000,
    });
    const addedCodes = useMemo(() => new Set(values.rows.map((row) => row.product_code)), [values.rows]);

    // Tra `GET /admin/products/:id` cho mọi dòng: danh sách biến thể (ô chọn biến thể), giá thường và tồn kho của biến
    // thể đang chọn để kiểm giá flash / suất phía trình duyệt. Chưa tra xong (hoặc lỗi) thì dùng số đang có trên dòng
    // (tồn kho chưa biết thì bỏ qua kiểm), máy chủ vẫn kiểm lại.
    const rowCodes = useMemo(() => values.rows.map((row) => row.product_code), [values.rows]);
    const productQueries = useQueries({
        queries: rowCodes.map((productCode) => ({
            queryKey: [...PRODUCT_QUERY_KEY, productCode],
            queryFn: () => adminProductService.get(productCode),
            enabled: open && !readOnly && loadedKey === formKey,
            staleTime: 30_000,
            refetchOnWindowFocus: false,
        })),
    });
    const fetchedProducts = new Map<string, Product>();
    productQueries.forEach((query, index) => {
        if (query.data) fetchedProducts.set(rowCodes[index], query.data);
    });
    const productLoading = new Set(rowCodes.filter((_, index) => productQueries[index]?.isPending));
    // Dòng đã ghép biến thể đang chọn (giá thường, tồn kho của biến thể); backend cũ: chỉ lấp tồn kho sản phẩm.
    const resolveRow = (row: FlashSaleFormRow) => applyVariantData(row, fetchedProducts.get(row.product_code));
    const withStock = (next: FlashSaleFormValues): FlashSaleFormValues => ({ ...next, rows: next.rows.map(resolveRow) });
    const searchResults = (searchQuery.data?.items ?? []).filter(
        (product) => !addedCodes.has(String(product._id || product.id || "")),
    );

    // Sau lần bấm lưu đầu tiên thì kiểm lại mỗi khi sửa, để lỗi tự mất khi đã sửa đúng.
    const updateValues = (next: FlashSaleFormValues) => {
        setValues(next);
        if (submitted) setErrors(validateFlashSaleForm(withStock(next), status));
    };

    const updateRow = (productCode: string, patch: Partial<FlashSaleFormRow>) =>
        updateValues({
            ...values,
            rows: values.rows.map((row) => (row.product_code === productCode ? { ...row, ...patch } : row)),
        });

    const addProduct = (product: Product) => {
        const productCode = String(product._id || product.id || "");
        const stock = readStock(product.stock);
        // Hết hàng thì catalog từ chối (FLASH_SALE_QUOTA_EXCEEDS_STOCK): không cho chọn.
        if (!productCode || addedCodes.has(productCode) || stock === 0) return;
        const defaultQuota = stock !== null ? Math.min(DEFAULT_QUOTA, stock) : DEFAULT_QUOTA;
        updateValues({
            ...values,
            rows: [
                ...values.rows,
                {
                    product_code: productCode,
                    name: product.name,
                    image_url: product.image || product.image_url || null,
                    // Mặc định gắn suất cho biến thể mặc định; đổi được ở ô chọn phân loại khi đã tra xong biến thể.
                    variant_id: product.default_variant_id ? String(product.default_variant_id) : null,
                    variant_title: null,
                    saved_variant_id: null,
                    // Admin API trả giá bán thường ở `sale_price` (không phủ giá flash).
                    regular_price: Number(product.sale_price || 0),
                    flash_price: "",
                    // Số suất mặc định không vượt tồn kho để dòng mới không báo lỗi ngay khi thêm.
                    quota: String(defaultQuota),
                    // Giới hạn mỗi đơn không vượt số suất (tồn kho 1 thì suất 1, tối đa 1/đơn).
                    per_order_limit: String(Math.min(DEFAULT_PER_ORDER_LIMIT, defaultQuota)),
                    sold: 0,
                    existing: false,
                    saved_quota: 0,
                    stock,
                },
            ],
        });
        setSearchText("");
        setSearchTerm("");
    };

    const removeRow = (productCode: string) =>
        updateValues({ ...values, rows: values.rows.filter((row) => row.product_code !== productCode) });

    const saveMutation = useMutation({
        mutationFn: (payload: ReturnType<typeof toPayload>) =>
            code ? adminFlashSaleService.update(code, payload) : adminFlashSaleService.create(payload),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: ADMIN_FLASH_SALES_QUERY_KEY });
            void queryClient.invalidateQueries({ queryKey: FLASH_SALE_CURRENT_QUERY_KEY });
            toast.success(code ? "Đã cập nhật đợt flash sale." : "Đã tạo đợt flash sale.");
            onClose();
        },
        onError: (error) => {
            const mapped = mapFlashSaleError(error);
            setServerError(mapped.message);
            if (mapped.productCode) {
                const productCode = mapped.productCode;
                // Giá / tồn kho của biến thể vừa đổi ở máy chủ: tra lại sản phẩm để dòng hiện số mới.
                void queryClient.invalidateQueries({ queryKey: [...PRODUCT_QUERY_KEY, productCode] });
                if (mapped.regularPrice !== undefined) {
                    setValues((prev) => ({
                        ...prev,
                        rows: prev.rows.map((row) =>
                            row.product_code === productCode ? { ...row, regular_price: mapped.regularPrice as number } : row,
                        ),
                    }));
                }
                // Tồn kho máy chủ vừa đọc (FLASH_SALE_QUOTA_EXCEEDS_STOCK) mới hơn số đang hiện: ghi đè lên dòng.
                if (mapped.stock !== undefined) {
                    setValues((prev) => ({
                        ...prev,
                        rows: prev.rows.map((row) =>
                            row.product_code === productCode ? { ...row, stock: mapped.stock as number } : row,
                        ),
                    }));
                }
                setErrors((prev) => ({
                    ...prev,
                    rows: {
                        ...prev.rows,
                        [productCode]: {
                            ...prev.rows[productCode],
                            [mapped.field ?? "product"]: mapped.rowMessage ?? mapped.message,
                        },
                    },
                }));
            }
        },
    });

    const handleSubmit = () => {
        if (readOnly || saveMutation.isPending) return;
        setSubmitted(true);
        setServerError("");
        const nextErrors = validateFlashSaleForm(withStock(values), status);
        setErrors(nextErrors);
        if (hasFormErrors(nextErrors)) {
            toast.error("Còn ô chưa hợp lệ, xem các ô báo đỏ.");
            return;
        }
        // Gửi biến thể đã ghép (dòng mới chưa chọn thì là biến thể mặc định vừa tra).
        saveMutation.mutate(toPayload(withStock(values)));
    };

    if (!open) return null;

    const loadingDetail = Boolean(code) && loadedKey !== formKey && !detailQuery.isError;
    const title = !code ? "Tạo đợt flash sale" : readOnly ? "Chi tiết đợt flash sale" : "Sửa đợt flash sale";
    const startLocked = status === "ACTIVE";

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2B1B24]/35 p-3 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="flash-sale-form-title">
            <div className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-[#FFD4E1] bg-white shadow-[0_25px_60px_rgba(43,27,36,0.22)]">
                <div className="flex items-start justify-between gap-3 border-b border-[#FFE3EC] px-5 py-4 sm:px-6">
                    <div className="min-w-0">
                        <h3 id="flash-sale-form-title" className="text-2xl font-semibold text-[#2B1B24]">
                            {title}
                        </h3>
                        <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-[#7A6A70]">
                            {detail ? (
                                <>
                                    <StatusBadge tone="pink">{detail.code}</StatusBadge>
                                    <StatusBadge tone={STATUS_TONES[detail.status]}>{STATUS_LABELS[detail.status]}</StatusBadge>
                                </>
                            ) : (
                                "Đặt khung giờ, sản phẩm, giá flash và số suất. Giờ theo giờ Việt Nam (GMT+7)."
                            )}
                        </p>
                    </div>
                    <button type="button" onClick={onClose} className="rounded-xl border border-[#FFD4E1] p-2 text-[#7A6A70]" aria-label="Đóng">
                        <X size={16} />
                    </button>
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
                    {loadingDetail ? (
                        <p className="py-10 text-center text-sm text-[#7A6A70]">Đang tải đợt flash sale...</p>
                    ) : code && detailQuery.isError ? (
                        <p className="rounded-2xl border border-[#FFD4E1] bg-[#FFF7FA] p-4 text-sm text-[#E11D48]">
                            {mapFlashSaleError(detailQuery.error).message}
                        </p>
                    ) : (
                        <div className="grid gap-5">
                            {status === "ACTIVE" ? (
                                <p className="flex items-start gap-2 rounded-2xl bg-[#FFF7FA] p-3 text-sm text-[#7A6A70] ring-1 ring-[#FFE3EC]">
                                    <Lock size={16} className="mt-0.5 shrink-0 text-[#B14063]" aria-hidden="true" />
                                    Đợt đang chạy: không đổi được giờ bắt đầu và giá flash của sản phẩm đã có; số suất không hạ dưới số đã bán.
                                    Muốn đổi giá, hãy dừng đợt rồi tạo đợt mới.
                                </p>
                            ) : null}

                            <div className="grid gap-4 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
                                <Field label="Tên đợt" error={errors.name}>
                                    <input
                                        value={values.name}
                                        onChange={(event) => updateValues({ ...values, name: event.target.value })}
                                        className={inputClass}
                                        maxLength={MAX_NAME_LENGTH}
                                        disabled={readOnly}
                                        placeholder="VD: Flash Sale cuối tuần"
                                    />
                                </Field>
                                <Field label="Bắt đầu (giờ VN)" error={errors.startsAt}>
                                    <input
                                        type="datetime-local"
                                        value={values.startsAt}
                                        onChange={(event) => updateValues({ ...values, startsAt: event.target.value })}
                                        className={inputClass}
                                        disabled={readOnly || startLocked}
                                    />
                                </Field>
                                <Field label="Kết thúc (giờ VN)" error={errors.endsAt}>
                                    <input
                                        type="datetime-local"
                                        value={values.endsAt}
                                        onChange={(event) => updateValues({ ...values, endsAt: event.target.value })}
                                        className={inputClass}
                                        disabled={readOnly}
                                    />
                                </Field>
                            </div>

                            {!readOnly ? (
                                <div className="relative">
                                    <span className="mb-1 block text-sm font-semibold text-[#2B1B24]">Thêm sản phẩm</span>
                                    <div className="relative">
                                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[#7A6A70]" size={17} aria-hidden="true" />
                                        <input
                                            value={searchText}
                                            onChange={(event) => setSearchText(event.target.value)}
                                            className="admin-input has-left-icon"
                                            placeholder="Tìm sản phẩm đang bán theo tên hoặc mã (ít nhất 2 ký tự)..."
                                            aria-label="Tìm sản phẩm để thêm vào đợt"
                                        />
                                    </div>
                                    {searchTerm.length >= 2 ? (
                                        <div className="absolute inset-x-0 top-full z-10 mt-2 max-h-72 overflow-y-auto rounded-2xl border border-[#FFE3EC] bg-white p-2 shadow-[0_18px_40px_rgba(43,27,36,0.14)]">
                                            {searchQuery.isPending ? (
                                                <p className="px-3 py-4 text-center text-sm text-[#7A6A70]">Đang tìm...</p>
                                            ) : searchQuery.isError ? (
                                                <p className="px-3 py-4 text-center text-sm text-[#E11D48]">Không tìm được sản phẩm, thử lại sau.</p>
                                            ) : searchResults.length ? (
                                                searchResults.map((product) => {
                                                    const stock = readStock(product.stock);
                                                    // Hết hàng: hiện nhưng không chọn được (catalog từ chối sản phẩm tồn kho 0).
                                                    const outOfStock = stock === 0;
                                                    return (
                                                        <button
                                                            key={String(product._id || product.id)}
                                                            type="button"
                                                            onClick={() => addProduct(product)}
                                                            disabled={outOfStock}
                                                            title={outOfStock ? "Hết hàng: không đưa vào flash sale được" : undefined}
                                                            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-[#FFF7FA] disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:bg-transparent">
                                                            <Thumb src={product.image || product.image_url} />
                                                            <span className="min-w-0 flex-1">
                                                                <span className="block truncate text-sm font-semibold text-[#2B1B24]">{product.name}</span>
                                                                <span className="block text-xs text-[#7A6A70]">
                                                                    {product._id} · Giá thường {formatMoney(product.sale_price)} · Tồn kho:{" "}
                                                                    {stock !== null ? stock.toLocaleString("vi-VN") : "--"}
                                                                </span>
                                                            </span>
                                                            {outOfStock ? (
                                                                <span className="shrink-0 rounded-md bg-[#EEF0F4] px-2 py-0.5 text-xs font-semibold text-[#7A6A70]">Hết hàng</span>
                                                            ) : (
                                                                <Plus size={16} className="shrink-0 text-[#F999B7]" aria-hidden="true" />
                                                            )}
                                                        </button>
                                                    );
                                                })
                                            ) : (
                                                <p className="px-3 py-4 text-center text-sm text-[#7A6A70]">Không có sản phẩm phù hợp (hoặc đã có trong đợt).</p>
                                            )}
                                        </div>
                                    ) : null}
                                </div>
                            ) : null}

                            <section aria-label="Sản phẩm trong đợt">
                                {errors.items ? <p className="mb-2 text-xs text-[#c25879]">{errors.items}</p> : null}
                                {values.rows.length ? (
                                    <div className="overflow-x-auto rounded-2xl border border-[#FFE3EC]">
                                        <table className="w-full min-w-[860px] text-left text-sm">
                                            <thead className="bg-[#FFF7FA] text-xs uppercase text-[#7A6A70]">
                                                <tr>
                                                    <th className="px-4 py-3">Sản phẩm</th>
                                                    <th className="px-4 py-3">Giá thường</th>
                                                    <th className="w-[170px] px-4 py-3">Giá flash</th>
                                                    <th className="w-[130px] px-4 py-3">Số suất</th>
                                                    <th className="w-[120px] px-4 py-3">Tối đa / đơn</th>
                                                    <th className="w-12 px-2 py-3" aria-label="Thao tác" />
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-[#F5E5EC]">
                                                {values.rows.map((savedRow) => {
                                                    const row = resolveRow(savedRow);
                                                    const rowErrors = errors.rows[row.product_code] ?? {};
                                                    const off = percentOff(row.regular_price, Number(row.flash_price));
                                                    const priceLocked = isFlashPriceLocked(row, status);
                                                    const variants = sellableVariants(fetchedProducts.get(row.product_code));
                                                    // Đổi biến thể của dòng đã bán suất / đợt đang chạy sẽ lệch số đã bán: khoá như giá flash.
                                                    const variantLocked = priceLocked || row.sold > 0;
                                                    const stock = row.stock;
                                                    const remaining = Number(row.quota) - row.sold;
                                                    const overStock = stock !== null && Number.isFinite(remaining) && remaining > stock;
                                                    return (
                                                        <tr key={row.product_code} className="align-top">
                                                            <td className="px-4 py-3">
                                                                <div className="flex min-w-0 items-center gap-3">
                                                                    <Thumb src={row.image_url} />
                                                                    <div className="min-w-0">
                                                                        <p className="max-w-[260px] truncate font-semibold text-[#2B1B24]" title={row.name}>{row.name || row.product_code}</p>
                                                                        <p className="text-xs text-[#7A6A70]">
                                                                            {row.product_code}
                                                                            {row.sold ? ` · Đã bán ${row.sold.toLocaleString("vi-VN")}` : ""}
                                                                        </p>
                                                                        {!readOnly ? (
                                                                            <p
                                                                                className={`text-xs ${overStock ? "font-semibold text-[#B14063]" : "text-[#7A6A70]"}`}
                                                                                title={
                                                                                    overStock && row.existing && !isStockChecked(row, Number(row.quota))
                                                                                        ? "Suất còn lại nhiều hơn tồn kho: phần vượt tự hết khi kho không đủ hàng."
                                                                                        : undefined
                                                                                }>
                                                                                Tồn kho:{" "}
                                                                                {stock !== null
                                                                                    ? stock.toLocaleString("vi-VN")
                                                                                    : productLoading.has(row.product_code)
                                                                                      ? "…"
                                                                                      : "--"}
                                                                            </p>
                                                                        ) : null}
                                                                        {!readOnly && variants.length > 1 ? (
                                                                            <select
                                                                                value={row.variant_id ?? ""}
                                                                                onChange={(event) => {
                                                                                    const variant = variants.find(
                                                                                        (item) => item.variant_id === event.target.value,
                                                                                    );
                                                                                    if (!variant?.variant_id) return;
                                                                                    // Giá thường, tồn kho theo biến thể mới (resolveRow), kiểm lại ngay.
                                                                                    updateRow(row.product_code, {
                                                                                        variant_id: variant.variant_id,
                                                                                        variant_title: getVariantLabel(variant),
                                                                                    });
                                                                                }}
                                                                                disabled={variantLocked}
                                                                                title={
                                                                                    variantLocked
                                                                                        ? "Đợt đang chạy hoặc đã bán suất: không đổi được phân loại"
                                                                                        : "Phân loại được giá flash"
                                                                                }
                                                                                aria-label={`Phân loại gắn suất của ${row.name}`}
                                                                                className={`${cellInputClass} mt-1 h-9 max-w-[260px]`}>
                                                                                {variants.map((variant) => {
                                                                                    const variantQty = variantStock(variant);
                                                                                    return (
                                                                                        <option key={variant.variant_id} value={variant.variant_id}>
                                                                                            {`${getVariantLabel(variant)} · ${formatMoney(variant.sale_price)} · Tồn ${
                                                                                                variantQty !== null ? variantQty.toLocaleString("vi-VN") : "--"
                                                                                            }`}
                                                                                        </option>
                                                                                    );
                                                                                })}
                                                                            </select>
                                                                        ) : variantLine(row.variant_title, row.variant_label) ? (
                                                                            <p className="text-xs font-semibold text-[#2B1B24]">
                                                                                {variantLine(row.variant_title, row.variant_label)}
                                                                            </p>
                                                                        ) : null}
                                                                        {rowErrors.product ? <p className="mt-1 text-xs text-[#c25879]">{rowErrors.product}</p> : null}
                                                                    </div>
                                                                </div>
                                                            </td>
                                                            <td className="whitespace-nowrap px-4 py-3 pt-5 font-semibold text-[#2B1B24]">
                                                                {row.regular_price ? formatMoney(row.regular_price) : "--"}
                                                            </td>
                                                            <td className="px-4 py-3">
                                                                <input
                                                                    type="number"
                                                                    inputMode="numeric"
                                                                    min={1}
                                                                    step={1000}
                                                                    value={row.flash_price}
                                                                    onChange={(event) => updateRow(row.product_code, { flash_price: event.target.value })}
                                                                    className={cellInputClass}
                                                                    disabled={readOnly || priceLocked}
                                                                    aria-label={`Giá flash của ${row.name}`}
                                                                    aria-invalid={Boolean(rowErrors.flash_price) || undefined}
                                                                />
                                                                {rowErrors.flash_price ? (
                                                                    <p className="mt-1 text-xs text-[#c25879]">{rowErrors.flash_price}</p>
                                                                ) : off ? (
                                                                    <p className="mt-1 text-xs font-semibold text-[#168A42]">Giảm {off}%</p>
                                                                ) : null}
                                                            </td>
                                                            <td className="px-4 py-3">
                                                                <input
                                                                    type="number"
                                                                    inputMode="numeric"
                                                                    min={Math.max(1, row.sold)}
                                                                    max={MAX_QUOTA}
                                                                    value={row.quota}
                                                                    onChange={(event) => updateRow(row.product_code, { quota: event.target.value })}
                                                                    className={cellInputClass}
                                                                    disabled={readOnly}
                                                                    aria-label={`Số suất của ${row.name}`}
                                                                    aria-invalid={Boolean(rowErrors.quota) || undefined}
                                                                />
                                                                {rowErrors.quota ? <p className="mt-1 text-xs text-[#c25879]">{rowErrors.quota}</p> : null}
                                                            </td>
                                                            <td className="px-4 py-3">
                                                                <input
                                                                    type="number"
                                                                    inputMode="numeric"
                                                                    min={1}
                                                                    value={row.per_order_limit}
                                                                    onChange={(event) => updateRow(row.product_code, { per_order_limit: event.target.value })}
                                                                    className={cellInputClass}
                                                                    disabled={readOnly}
                                                                    aria-label={`Giới hạn mỗi đơn của ${row.name}`}
                                                                    aria-invalid={Boolean(rowErrors.per_order_limit) || undefined}
                                                                />
                                                                {rowErrors.per_order_limit ? (
                                                                    <p className="mt-1 text-xs text-[#c25879]">{rowErrors.per_order_limit}</p>
                                                                ) : null}
                                                            </td>
                                                            <td className="px-2 py-3">
                                                                {!readOnly ? (
                                                                    <div className="mt-1">
                                                                        <IconActionButton
                                                                            label={`Bỏ ${row.name || row.product_code} khỏi đợt`}
                                                                            icon={Trash2}
                                                                            tone="danger"
                                                                            onClick={() => removeRow(row.product_code)}
                                                                            // Dòng đã bán suất thì giữ lại để còn đối chiếu đơn (bỏ dòng sẽ mất số đã bán).
                                                                            disabled={row.sold > 0}
                                                                            disabledReason="Đã bán suất, không bỏ được"
                                                                        />
                                                                    </div>
                                                                ) : null}
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                ) : (
                                    <p className="rounded-2xl border border-dashed border-[#FFD4E1] bg-[#FFF7FA] p-6 text-center text-sm text-[#7A6A70]">
                                        Chưa có sản phẩm. Tìm và thêm sản phẩm ở ô phía trên.
                                    </p>
                                )}
                            </section>
                        </div>
                    )}
                </div>

                <div className="border-t border-[#FFE3EC] px-5 py-4 sm:px-6">
                    {serverError ? (
                        <p role="alert" className="mb-3 rounded-2xl bg-[#FFF0F5] px-4 py-3 text-sm text-[#B14063]">
                            {serverError}
                        </p>
                    ) : null}
                    <div className="flex justify-end gap-3">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={saveMutation.isPending}
                            className="rounded-xl border border-[#FFD4E1] px-4 py-2 text-sm font-semibold text-[#2B1B24] disabled:opacity-60">
                            {readOnly ? "Đóng" : "Hủy"}
                        </button>
                        {!readOnly ? (
                            <button
                                type="button"
                                onClick={handleSubmit}
                                disabled={saveMutation.isPending || loadingDetail || (Boolean(code) && detailQuery.isError)}
                                className="rounded-xl bg-[#F999B7] px-5 py-2 text-sm font-semibold text-white disabled:opacity-65">
                                {saveMutation.isPending ? "Đang lưu..." : code ? "Lưu thay đổi" : "Tạo đợt"}
                            </button>
                        ) : null}
                    </div>
                </div>
            </div>
        </div>
    );
}

function Thumb({ src }: { src?: string | null }) {
    return (
        <span className="relative grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#FFF7FA]">
            {src ? <Image src={src} alt="" fill sizes="44px" className="object-contain" unoptimized={!canOptimizeImage(src)} /> : null}
        </span>
    );
}

function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
    return (
        <label className="block">
            <span className="mb-1 block text-sm font-semibold text-[#2B1B24]">{label}</span>
            {children}
            {error ? <span className="mt-1 block text-xs text-[#c25879]">{error}</span> : null}
        </label>
    );
}
