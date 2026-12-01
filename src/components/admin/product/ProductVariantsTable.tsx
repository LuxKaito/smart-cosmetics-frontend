"use client";

import { Fragment, useState } from "react";
import { ImagePlus, Plus, Trash2 } from "lucide-react";
import ProductLightbox from "../../product-detail/ProductLightbox";
import ImageUploadField from "../ImageUploadField";
import IconActionButton from "../ui/IconActionButton";
import ProductThumb from "../ui/ProductThumb";
import { variantLabelOf } from "../../../lib/variantLabel";
import {
    MAX_VARIANTS,
    emptyVariantRow,
    priceSourceRow,
    totalStock,
    type VariantField,
    type VariantRow,
    type VariantRowErrors,
} from "./productVariantsForm";

interface ProductVariantsTableProps {
    /** Nhãn phân loại đang chọn ở form ("Dung tích"…); null = tự động, cột tên hiện "Phân loại". */
    variantLabel?: string | null;
    rows: VariantRow[];
    onChange: (rows: VariantRow[]) => void;
    errors: VariantRowErrors;
    /** Lỗi chung của bảng (VD: không còn phân loại nào). */
    formError?: string;
    disabled?: boolean;
}

const cellInputClass =
    "h-10 w-full min-w-0 rounded-xl border border-[#FFD4E1] bg-white px-3 text-sm text-[#2B1B24] outline-none placeholder:text-[#b59aa4] focus:border-[#F999B7] disabled:cursor-not-allowed disabled:bg-[#F7F2F4] aria-[invalid=true]:border-[#E11D48]";

/**
 * Bảng phân loại (biến thể = đơn vị bán) của form sản phẩm: tên, SKU, giá bán, giá gốc, tồn kho, "Đang bán", ảnh; thêm /
 * xoá bằng nút biểu tượng. Phân loại đang bán đầu tiên là nguồn giá ở danh sách sản phẩm; tắt "Đang bán" (hàng tặng,
 * tester, mã chưa giá) thì phân loại hiện "Không bán" ở trang sản phẩm, được để giá 0đ. Tổng tồn kho chỉ đọc.
 */
export default function ProductVariantsTable({
    variantLabel = null,
    rows,
    onChange,
    errors,
    formError,
    disabled = false,
}: ProductVariantsTableProps) {
    // Cột tên theo nhãn của sản phẩm ("Dung tích", "Màu sắc"), như khách thấy ở trang sản phẩm.
    const nameHeader = variantLabelOf({ variant_label: variantLabel });
    // Dòng đang mở ô ảnh (dán URL / tải ảnh lên) ngay dưới dòng đó.
    const [imageRowKey, setImageRowKey] = useState<string | null>(null);
    // Xem ảnh lớn: ảnh của mọi phân loại có ảnh, mũi tên chuyển giữa các phân loại; null = đang đóng.
    const [previewIndex, setPreviewIndex] = useState<number | null>(null);
    const previewRows = rows.filter((row) => row.imageUrl.trim());
    const previewImages = previewRows.map((row) => row.imageUrl.trim());

    const updateRow = (key: string, field: VariantField, value: string) =>
        onChange(rows.map((row) => (row.key === key ? { ...row, [field]: value } : row)));
    const removeRow = (key: string) => {
        if (imageRowKey === key) setImageRowKey(null);
        onChange(rows.filter((row) => row.key !== key));
    };
    const addRow = () => onChange([...rows, emptyVariantRow()]);
    const toggleSellable = (key: string, isSellable: boolean) =>
        onChange(rows.map((row) => (row.key === key ? { ...row, isSellable } : row)));
    const priceSourceKey = priceSourceRow(rows)?.key;

    const input = (row: VariantRow, field: VariantField, label: string, options: { type?: string; placeholder?: string } = {}) => {
        const error = errors[row.key]?.[field];
        const describedBy = error ? `variant-${row.key}-${field}-error` : undefined;
        return (
            <>
                <input
                    type={options.type ?? "text"}
                    inputMode={options.type === "number" ? "numeric" : undefined}
                    min={options.type === "number" ? 0 : undefined}
                    value={row[field]}
                    onChange={(event) => updateRow(row.key, field, event.target.value)}
                    placeholder={options.placeholder}
                    disabled={disabled}
                    aria-label={`${label} của phân loại ${row.title || "mới"}`}
                    aria-invalid={Boolean(error) || undefined}
                    aria-describedby={describedBy}
                    className={cellInputClass}
                />
                {error ? (
                    <span id={describedBy} className="mt-1 block text-xs text-[#c25879]">
                        {error}
                    </span>
                ) : null}
            </>
        );
    };

    return (
        <section aria-label="Phân loại sản phẩm" className="grid gap-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-sm font-semibold text-[#2B1B24]">Phân loại (dung tích, màu…)</span>
                <span className="text-xs text-[#7A6A70]">
                    Giá ở danh sách sản phẩm là giá của phân loại đang bán đầu tiên.
                </span>
            </div>
            <div className="overflow-x-auto rounded-2xl border border-[#FFE3EC]">
                <table className="w-full min-w-[940px] text-left text-sm">
                    <thead className="bg-[#FFF7FA] text-xs uppercase text-[#7A6A70]">
                        <tr>
                            <th className="px-3 py-3">{nameHeader}</th>
                            <th className="w-[130px] px-3 py-3">SKU</th>
                            <th className="w-[130px] px-3 py-3">Giá bán</th>
                            <th className="w-[130px] px-3 py-3">Giá gốc</th>
                            <th className="w-[100px] px-3 py-3">Tồn kho</th>
                            <th className="w-[80px] px-3 py-3">Đang bán</th>
                            <th className="w-[70px] px-3 py-3">Ảnh</th>
                            <th className="w-[96px] px-3 py-3 text-right">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F5E5EC]">
                        {rows.map((row, index) => {
                            const imageOpen = imageRowKey === row.key;
                            const label = row.title.trim() || `dòng ${index + 1}`;
                            return (
                                <Fragment key={row.key}>
                                    <tr className="align-top">
                                        <td className="px-3 py-2">
                                            {input(row, "title", "Tên", { placeholder: "VD: 50ml" })}
                                            {row.key === priceSourceKey ? (
                                                <span className="mt-1 block text-[11px] font-semibold text-[#B14063]">Giá hiển thị</span>
                                            ) : null}
                                            {!row.isSellable ? (
                                                <span className="mt-1 block text-[11px] font-semibold text-[#7A6A70]">Không bán</span>
                                            ) : null}
                                            {!row.variantId ? (
                                                <span className="mt-1 block text-[11px] text-[#7A6A70]">Mới, tạo khi lưu</span>
                                            ) : null}
                                        </td>
                                        <td className="px-3 py-2">{input(row, "sku", "SKU")}</td>
                                        <td className="px-3 py-2">{input(row, "salePrice", "Giá bán", { type: "number" })}</td>
                                        <td className="px-3 py-2">
                                            {input(row, "originalPrice", "Giá gốc", { type: "number", placeholder: "Không có" })}
                                        </td>
                                        <td className="px-3 py-2">{input(row, "stockQuantity", "Tồn kho", { type: "number" })}</td>
                                        <td className="px-3 py-2">
                                            <label className="flex h-10 items-center gap-2 text-xs text-[#2B1B24]">
                                                <input
                                                    type="checkbox"
                                                    checked={row.isSellable}
                                                    onChange={(event) => toggleSellable(row.key, event.target.checked)}
                                                    disabled={disabled}
                                                    aria-label={`Đang bán phân loại ${label}`}
                                                    className="h-4 w-4 accent-[#E86A92]"
                                                />
                                                <span aria-hidden="true">{row.isSellable ? "Bán" : "Tắt"}</span>
                                            </label>
                                        </td>
                                        <td className="px-3 py-2">
                                            {row.imageUrl.trim() ? (
                                                <button
                                                    type="button"
                                                    onClick={() => setPreviewIndex(previewRows.indexOf(row))}
                                                    aria-label={`Xem ảnh lớn của phân loại ${label}`}
                                                    title="Xem ảnh lớn"
                                                    className="block cursor-zoom-in rounded-lg outline-none transition hover:ring-2 hover:ring-[#F999B7] focus-visible:ring-2 focus-visible:ring-[#F999B7]">
                                                    <ProductThumb src={row.imageUrl} size={40} />
                                                </button>
                                            ) : (
                                                <ProductThumb src={null} size={40} />
                                            )}
                                            {errors[row.key]?.imageUrl ? (
                                                <span className="mt-1 block text-xs text-[#c25879]">{errors[row.key]?.imageUrl}</span>
                                            ) : null}
                                        </td>
                                        <td className="px-3 py-2">
                                            <div className="flex items-center justify-end gap-1.5">
                                                <IconActionButton
                                                    label={imageOpen ? `Đóng ô ảnh của ${label}` : `Đổi ảnh của ${label}`}
                                                    icon={ImagePlus}
                                                    pressed={imageOpen}
                                                    onClick={() => setImageRowKey(imageOpen ? null : row.key)}
                                                    disabled={disabled}
                                                    disabledReason="Đang lưu sản phẩm"
                                                />
                                                <IconActionButton
                                                    label={`Xoá phân loại ${label}`}
                                                    icon={Trash2}
                                                    tone="danger"
                                                    onClick={() => removeRow(row.key)}
                                                    disabled={disabled || rows.length <= 1}
                                                    disabledReason={
                                                        rows.length <= 1 ? "Sản phẩm cần ít nhất một phân loại" : "Đang lưu sản phẩm"
                                                    }
                                                />
                                            </div>
                                        </td>
                                    </tr>
                                    {imageOpen ? (
                                        <tr>
                                            <td colSpan={8} className="bg-[#FFFAFC] px-3 py-3">
                                                <span className="mb-2 block text-xs font-semibold text-[#2B1B24]">Ảnh của phân loại {label}</span>
                                                <ImageUploadField
                                                    folder="products"
                                                    value={row.imageUrl}
                                                    onChange={(url) => updateRow(row.key, "imageUrl", url)}
                                                    disabled={disabled}
                                                    previewClassName="h-28 w-28"
                                                />
                                            </td>
                                        </tr>
                                    ) : null}
                                </Fragment>
                            );
                        })}
                    </tbody>
                </table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-[#2B1B24]">
                    Tổng tồn kho: <strong>{totalStock(rows).toLocaleString("vi-VN")}</strong>
                    <span className="ml-1 text-xs text-[#7A6A70]">(tự cộng từ các phân loại)</span>
                </p>
                <div className="flex items-center gap-2 text-xs text-[#7A6A70]">
                    <span aria-hidden="true">Thêm phân loại</span>
                    <IconActionButton
                        label="Thêm phân loại"
                        icon={Plus}
                        onClick={addRow}
                        disabled={disabled || rows.length >= MAX_VARIANTS}
                        disabledReason={rows.length >= MAX_VARIANTS ? `Tối đa ${MAX_VARIANTS} phân loại` : "Đang lưu sản phẩm"}
                    />
                </div>
            </div>
            {formError ? <p className="text-xs text-[#c25879]">{formError}</p> : null}
            {previewIndex !== null && previewImages.length ? (
                <ProductLightbox
                    images={previewImages}
                    name={`Phân loại ${previewRows[Math.min(previewIndex, previewRows.length - 1)]?.title.trim() || "chưa đặt tên"}`}
                    index={Math.min(previewIndex, previewImages.length - 1)}
                    onIndexChange={setPreviewIndex}
                    onClose={() => setPreviewIndex(null)}
                />
            ) : null}
        </section>
    );
}
