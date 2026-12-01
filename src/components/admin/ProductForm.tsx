"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Controller, useForm, type Control } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Product } from "../../types/product";
import {
    adminProductService,
    type AdminCategoryOption,
    type AdminProductFormPayload,
} from "../../services/adminProductService";
import { getApiErrorInfo } from "../../lib/errors";
import { DEFAULT_VARIANT_LABEL, variantLabelSelectOptions } from "../../lib/variantLabel";
import AdminFormModal, { AdminFormCancelButton, AdminFormFooter } from "./ui/AdminFormModal";
import SearchableSelect from "./ui/SearchableSelect";
import ProductGallery from "./product/ProductGallery";
import ProductVariantsTable from "./product/ProductVariantsTable";
import { galleryChanged, initialGallery, toGalleryPayload } from "./product/galleryList";
import {
    DEFAULT_VARIANT_TITLE,
    emptyVariantRow,
    hasEditableVariants,
    hasVariantErrors,
    applyStockChanged,
    mapProductSaveError,
    toVariantPayload,
    toVariantRows,
    totalStock,
    validateVariantRows,
    type VariantRow,
} from "./product/productVariantsForm";

const CATEGORY_LEVELS = [
    "category_level_1",
    "category_level_2",
    "category_level_3",
    "category_level_4",
] as const;

const productSchema = z
    .object({
        name: z.string().trim().min(2, "Nhập tên sản phẩm."),
        slug: z.string().trim().optional(),
        sku: z.string().trim().optional(),
        brand: z.string().trim().optional(),
        category_level_1: z.string().trim().optional(),
        category_level_2: z.string().trim().optional(),
        category_level_3: z.string().trim().optional(),
        category_level_4: z.string().trim().optional(),
        benefits: z.string().trim().optional(),
        sale_price: z.coerce.number().min(0, "Giá bán không hợp lệ."),
        original_price: z
            .union([z.coerce.number().min(0), z.literal(""), z.null()])
            .optional(),
        stock: z.coerce
            .number()
            .int("Tồn kho phải là số nguyên.")
            .min(0, "Tồn kho không hợp lệ."),
        stockDelta: z.coerce.number().int("Nhập số nguyên (có thể âm)."),
        description: z.string().trim().optional(),
        shortDescription: z.string().trim().optional(),
        detailDescription: z.string().trim().optional(),
        ingredients: z.string().trim().optional(),
        usage_instructions: z.string().trim().optional(),
        // Nhãn phân loại; "" = tự động (khách thấy "Phân loại"), gửi lên là null.
        variantLabel: z.string().trim().optional(),
        isActive: z.boolean().default(true),
    })
    .superRefine((values, context) => {
        // Backend bỏ các cấp trống rồi ghép phần còn lại thành đường dẫn danh mục, nên cấp dưới mà thiếu cấp trên
        // sẽ bị hiểu sai cấp. Bắt buộc điền lần lượt từ cấp 1.
        CATEGORY_LEVELS.forEach((field, index) => {
            if (index === 0 || !values[field]) return;
            if (!values[CATEGORY_LEVELS[index - 1]]) {
                context.addIssue({
                    code: "custom",
                    path: [field],
                    message: `Điền danh mục cấp ${index} trước.`,
                });
            }
        });
    });

type ProductFormValues = z.infer<typeof productSchema>;

/**
 * Kết quả form: thông tin sản phẩm và số tồn kho cần cộng/trừ (chỉ dùng khi sửa theo cách cũ; 0 là không đổi). Bán
 * theo biến thể thì tồn kho nằm trong `payload.variants` và `stockDelta` luôn là 0.
 */
export interface ProductFormResult {
    payload: AdminProductFormPayload;
    stockDelta: number;
}

interface ProductFormProps {
    open: boolean;
    mode: "create" | "edit";
    initialValue?: Product | null;
    onClose: () => void;
    onSubmit: (result: ProductFormResult) => Promise<void> | void;
}

const sameName = (left?: string, right?: string) =>
    (left ?? "").trim().toLocaleLowerCase("vi") ===
    (right ?? "").trim().toLocaleLowerCase("vi");

/** Danh mục con của danh mục tên `name`; tên mới (chưa có trong cây) thì không có gợi ý cấp dưới. */
const childrenOf = (nodes: AdminCategoryOption[], name?: string) =>
    name ? (nodes.find((node) => sameName(node.name, name))?.children ?? []) : [];

/** Biến thể đang có xếp theo mã (id tăng dần, như backend), dòng mới ở cuối: dòng đầu luôn là biến thể mặc định. */
const byVariantId = (left: VariantRow, right: VariantRow) => {
    if (!left.variantId || !right.variantId) return left.variantId ? -1 : right.variantId ? 1 : 0;
    return left.variantId.length - right.variantId.length || left.variantId.localeCompare(right.variantId);
};

export default function ProductForm({
    open,
    mode,
    initialValue,
    onClose,
    onSubmit,
}: ProductFormProps) {
    const queryClient = useQueryClient();
    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState("");
    const isEdit = mode === "edit";
    const productCode = String(initialValue?._id || initialValue?.id || "");

    // Bảng phân loại: null = sửa theo cách cũ (backend chưa bán theo biến thể: giá + nhập/xuất kho cấp sản phẩm).
    // Khi sửa phải đọc chi tiết sản phẩm (dòng danh sách không có biến thể): gửi thiếu biến thể nào là xoá biến thể đó.
    const [variantRows, setVariantRows] = useState<VariantRow[] | null>(null);
    // Bảng phân loại lúc vừa nạp, để biết quản trị đã sửa bảng chưa (hỏi lại trước khi đóng form).
    const [initialVariantRows, setInitialVariantRows] = useState<VariantRow[] | null>(null);
    // Biến thể đang có vừa bị bỏ khỏi bảng: thêm lại nếu máy chủ từ chối xoá (VARIANT_IN_USE).
    const [removedRows, setRemovedRows] = useState<VariantRow[]>([]);
    const [variantErrors, setVariantErrors] = useState<ReturnType<typeof validateVariantRows>>({ rows: {} });
    const [variantsSubmitted, setVariantsSubmitted] = useState(false);
    const [variantsLoadedFor, setVariantsLoadedFor] = useState<string | null>(null);
    const variantsKey = isEdit ? `edit:${productCode}` : "create";
    // Bộ ảnh (ảnh đầu là ảnh đại diện): nạp cùng lúc với bảng phân loại; chỉ gửi `images` khi khác bộ lúc mở form.
    const [initialImages, setInitialImages] = useState<string[]>([]);
    const [gallery, setGallery] = useState<string[]>([]);

    const detailQuery = useQuery({
        queryKey: ["admin-product-detail", productCode],
        queryFn: () => adminProductService.get(productCode),
        enabled: open && isEdit && Boolean(productCode),
        staleTime: 0,
        // Không tải lại khi quay lại tab: dữ liệu mới sẽ ghi đè bảng phân loại đang sửa.
        refetchOnWindowFocus: false,
    });

    useEffect(() => {
        if (!open) {
            setVariantsLoadedFor(null);
            return;
        }
        if (variantsLoadedFor === variantsKey) return;
        if (isEdit) {
            // Chờ bản mới nhất từ máy chủ (không dựng bảng từ cache cũ). Lỗi thì không lưu được (báo kèm "Thử lại"):
            // sửa theo cách cũ trên sản phẩm nhiều biến thể sẽ ghi lệch tồn kho / giá của các biến thể.
            if (!productCode || detailQuery.isError || !detailQuery.data || detailQuery.isFetching) return;
            const rows = hasEditableVariants(detailQuery.data) ? toVariantRows(detailQuery.data) : null;
            setVariantRows(rows);
            setInitialVariantRows(rows);
            // Bộ ảnh cũng đọc từ chi tiết (dòng danh sách chỉ có ảnh đại diện).
            const images = initialGallery(detailQuery.data);
            setInitialImages(images);
            setGallery(images);
        } else {
            // Sản phẩm mới: một phân loại "Mặc định"; thêm dòng để bán nhiều dung tích / màu ngay từ đầu.
            const rows = [emptyVariantRow(DEFAULT_VARIANT_TITLE)];
            setVariantRows(rows);
            setInitialVariantRows(rows);
            setInitialImages([]);
            setGallery([]);
        }
        setRemovedRows([]);
        setVariantErrors({ rows: {} });
        setVariantsSubmitted(false);
        setVariantsLoadedFor(variantsKey);
    }, [open, isEdit, productCode, variantsKey, variantsLoadedFor, detailQuery.data, detailQuery.isFetching, detailQuery.isError]);

    const changeVariantRows = (next: VariantRow[]) => {
        const current = variantRows ?? [];
        const dropped = current.filter((row) => row.variantId && !next.some((item) => item.key === row.key));
        if (dropped.length) setRemovedRows((prev) => [...prev, ...dropped]);
        setVariantRows(next);
        if (variantsSubmitted) setVariantErrors(validateVariantRows(next));
    };

    // Gợi ý thương hiệu và cây danh mục; tải lại mỗi lần mở form để thấy cả giá trị vừa được tạo.
    const optionsQuery = useQuery({
        queryKey: ["admin-product-options"],
        queryFn: adminProductService.getOptions,
        enabled: open,
    });

    const {
        register,
        control,
        handleSubmit,
        formState: { errors, isDirty },
        reset,
        watch,
    } = useForm<ProductFormValues>({
        resolver: zodResolver(productSchema),
        defaultValues: {
            name: "",
            slug: "",
            sku: "",
            brand: "",
            category_level_1: "",
            category_level_2: "",
            category_level_3: "",
            category_level_4: "",
            benefits: "",
            sale_price: 0,
            original_price: "",
            stock: 0,
            stockDelta: 0,
            description: "",
            shortDescription: "",
            detailDescription: "",
            ingredients: "",
            usage_instructions: "",
            variantLabel: "",
            isActive: true,
        },
    });

    useEffect(() => {
        if (!open) return;
        setSubmitError("");
        reset({
            name: initialValue?.name || "",
            slug: initialValue?.slug || "",
            sku: initialValue?.sku || "",
            brand: initialValue?.brand || "",
            category_level_1: initialValue?.category_level_1 || "",
            category_level_2: initialValue?.category_level_2 || "",
            category_level_3: initialValue?.category_level_3 || "",
            // Backend coi "loại sản phẩm" là danh mục cấp 4.
            category_level_4:
                initialValue?.category_level_4 || initialValue?.product_type || "",
            benefits: initialValue?.benefits || "",
            sale_price: Number(initialValue?.sale_price || initialValue?.price || 0),
            original_price:
                initialValue?.original_price === null ||
                initialValue?.original_price === undefined
                    ? ""
                    : Number(initialValue.original_price),
            stock: Number(initialValue?.stock || 0),
            stockDelta: 0,
            description: initialValue?.description || "",
            shortDescription: initialValue?.shortDescription || "",
            detailDescription: initialValue?.detailDescription || "",
            ingredients: initialValue?.ingredients || "",
            usage_instructions: initialValue?.usage_instructions || initialValue?.usageInstructions || "",
            variantLabel: initialValue?.variant_label?.trim() || "",
            isActive: initialValue?.isActive ?? true,
        });
    }, [initialValue, open, reset]);

    // Thay đổi chưa lưu: ô của form, bảng phân loại (so với lúc nạp) hoặc bộ ảnh. Bảng / ảnh chỉ tính khi đã nạp xong
    // cho lần mở này (trước đó vẫn là dữ liệu của lần mở trước).
    const dirty =
        isDirty ||
        (variantsLoadedFor === variantsKey &&
            (JSON.stringify(variantRows) !== JSON.stringify(initialVariantRows) ||
                galleryChanged(initialImages, gallery)));

    if (!open) return null;

    const currentStock = Number(initialValue?.stock || 0);
    const variantMode = variantRows !== null;
    const variantsLoading = open && variantsLoadedFor !== variantsKey;
    const options = optionsQuery.data;
    const level1Options = options?.categories ?? [];
    const level2Options = childrenOf(level1Options, watch("category_level_1"));
    const level3Options = childrenOf(level2Options, watch("category_level_2"));
    const level4Options = childrenOf(level3Options, watch("category_level_3"));
    const currentVariantLabel = watch("variantLabel") || "";
    // Nhãn đang lưu mà không có trong danh sách chọn (VD "Dung tích / Mùi hương" do script điền) vẫn phải hiện đúng.
    const variantLabelChoices = variantLabelSelectOptions(initialValue?.variant_label);

    return (
        <AdminFormModal
            open={open}
            title={mode === "create" ? "Thêm sản phẩm" : "Chỉnh sửa sản phẩm"}
            description="Điền đầy đủ thông tin để cập nhật sản phẩm."
            dirty={dirty}
            busy={submitting}
            onClose={onClose}
            className="max-h-[92vh] max-w-4xl">
                <form
                    className="mt-5 grid gap-4"
                    onSubmit={handleSubmit(async (values) => {
                        if (variantsLoading) return;
                        const rows = variantRows ?? [];
                        if (variantMode) {
                            setVariantsSubmitted(true);
                            const checked = validateVariantRows(rows);
                            setVariantErrors(checked);
                            if (hasVariantErrors(checked)) {
                                setSubmitError("Còn ô phân loại chưa hợp lệ, xem các ô báo đỏ.");
                                return;
                            }
                        }
                        try {
                            setSubmitting(true);
                            setSubmitError("");
                            const normalizedOriginalPrice =
                                values.original_price === "" ||
                                values.original_price === null ||
                                values.original_price === undefined
                                    ? null
                                    : Number(values.original_price);
                            const variants = variantMode ? toVariantPayload(rows) : undefined;
                            // Bán theo biến thể: giá cấp sản phẩm = phân loại đang bán đầu tiên, tồn kho = tổng. Backend
                            // mới tự tính lại từ `variants`; gửi kèm để backend cũ (bỏ qua `variants`) vẫn lưu đúng giá.
                            const sourceIndex = rows.findIndex((row) => row.isSellable);
                            const priceSource = variants ? variants[sourceIndex >= 0 ? sourceIndex : 0] : undefined;
                            const salePrice = priceSource ? priceSource.salePrice : Number(values.sale_price);
                            const originalPrice = priceSource ? (priceSource.originalPrice ?? null) : normalizedOriginalPrice;
                            const initialStock = variants ? totalStock(rows) : Number(values.stock || 0);

                            const payload: AdminProductFormPayload = {
                                name: values.name,
                                slug: values.slug || undefined,
                                sku: values.sku || undefined,
                                brand: values.brand || "",
                                category_level_1: values.category_level_1 || "",
                                category_level_2: values.category_level_2 || "",
                                category_level_3: values.category_level_3 || "",
                                category_level_4: values.category_level_4 || "",
                                product_type: values.category_level_4 || "",
                                benefits: values.benefits || "",
                                sale_price: salePrice,
                                original_price: originalPrice,
                                // Khi sửa không gửi `stock`: PATCH /:id ghi đè số tuyệt đối, có thể xoá mất phần
                                // đơn vừa giữ hàng. Tồn kho khi sửa đổi bằng số cộng/trừ (stockDelta), hoặc nằm
                                // trong từng phân loại (`variants[].stockQuantity`).
                                ...(isEdit ? {} : { stock: initialStock }),
                                ...(variants ? { variants } : {}),
                                // Bộ ảnh đã đổi: gửi cả bộ theo thứ tự, `image_url` = ảnh đầu (backend thay cả bộ).
                                // Không đụng bộ ảnh thì không gửi trường ảnh nào, backend giữ nguyên ảnh.
                                ...(galleryChanged(initialImages, gallery) ? toGalleryPayload(gallery) : {}),
                                description: values.description || "",
                                shortDescription: values.shortDescription || "",
                                detailDescription: values.detailDescription || "",
                                ingredients: values.ingredients || "",
                                usage_instructions: values.usage_instructions || "",
                                // Luôn gửi: null = tự động ("Phân loại").
                                variantLabel: values.variantLabel || null,
                                isActive: values.isActive,
                            };
                            await onSubmit({
                                payload,
                                // Bán theo biến thể: không chỉnh tồn kho cấp sản phẩm (sẽ lệch tổng các phân loại).
                                stockDelta: isEdit && !variantMode ? Number(values.stockDelta || 0) : 0,
                            });
                            // Lần mở sau đọc lại phân loại mới từ máy chủ (không dựng bảng từ bản cũ trong cache);
                            // form flash sale cũng tra lại giá / tồn kho của phân loại.
                            queryClient.removeQueries({ queryKey: ["admin-product-detail", productCode] });
                            void queryClient.invalidateQueries({ queryKey: ["admin-flash-sale-product", productCode] });
                            onClose();
                        } catch (requestError) {
                            const titleOf = (variantId: string) =>
                                [...removedRows, ...rows].find((row) => row.variantId === variantId)?.title;
                            const mapped = mapProductSaveError(requestError, titleOf);
                            setSubmitError(mapped.message);
                            // Tồn kho phân loại vừa đổi (đơn mới giữ hàng, người khác vừa sửa): nạp số hiện tại vào dòng đó,
                            // lần lưu sau so với số mới; ô tồn kho báo lỗi để quản trị nhập lại nếu cần.
                            if (mapped.variantId && mapped.current !== undefined) {
                                const reloaded = applyStockChanged(rows, mapped.variantId, mapped.current);
                                setVariantRows(reloaded.rows);
                                setVariantErrors((prev) => ({ ...prev, rows: { ...prev.rows, ...reloaded.errors } }));
                            }
                            // Máy chủ không cho xoá phân loại đang được dùng: đưa (các) dòng đã bỏ trở lại bảng.
                            if (getApiErrorInfo(requestError).code === "VARIANT_IN_USE" && removedRows.length) {
                                const restore = mapped.variantId
                                    ? removedRows.filter((row) => row.variantId === mapped.variantId)
                                    : removedRows;
                                if (restore.length) {
                                    setVariantRows((prev) => [...(prev ?? []), ...restore].sort(byVariantId));
                                    setRemovedRows((prev) => prev.filter((row) => !restore.includes(row)));
                                }
                            }
                        } finally {
                            setSubmitting(false);
                        }
                    })}>
                    <div className="grid gap-4 md:grid-cols-2">
                        <Field
                            label="Tên sản phẩm"
                            error={errors.name?.message}>
                            <input
                                {...register("name")}
                                className={inputClass}
                                placeholder="VD: Serum Vitamin C"
                            />
                        </Field>
                        <Field label="Slug" error={errors.slug?.message}>
                            <input
                                {...register("slug")}
                                className={inputClass}
                                placeholder="tu-dong-neu-bo-trong"
                            />
                        </Field>
                        <Field label="SKU" error={errors.sku?.message}>
                            <input
                                {...register("sku")}
                                className={inputClass}
                                placeholder="LUX-SERUM-001"
                            />
                        </Field>
                        {/* Ô chữ kèm danh sách gợi ý từ GET /admin/products/options (`SearchableSelect` chế độ tự do): chọn giá
                            trị có sẵn hoặc gõ tên mới (backend tự tạo thương hiệu, danh mục chưa có). Gợi ý cấp 2..4 là con
                            của tên đang điền ở cấp trên. */}
                        <Field label="Thương hiệu" error={errors.brand?.message}>
                            <SuggestInput
                                control={control}
                                name="brand"
                                options={options?.brands ?? []}
                                newItemLabel="thương hiệu mới"
                                listLabel="Thương hiệu"
                                placeholder="Chọn hoặc nhập thương hiệu mới"
                            />
                        </Field>
                        <Field label="Danh mục cấp 1" error={errors.category_level_1?.message}>
                            <SuggestInput
                                control={control}
                                name="category_level_1"
                                options={level1Options.map((node) => node.name)}
                                newItemLabel="danh mục mới"
                                listLabel="Danh mục cấp 1"
                                placeholder="Chọn hoặc nhập danh mục"
                            />
                        </Field>
                        <Field
                            label="Danh mục cấp 2"
                            error={errors.category_level_2?.message}>
                            <SuggestInput
                                control={control}
                                name="category_level_2"
                                options={level2Options.map((node) => node.name)}
                                newItemLabel="danh mục mới"
                                listLabel="Danh mục cấp 2"
                                placeholder="VD: Chăm Sóc Da Mặt"
                            />
                        </Field>
                        <Field
                            label="Danh mục cấp 3"
                            error={errors.category_level_3?.message}>
                            <SuggestInput
                                control={control}
                                name="category_level_3"
                                options={level3Options.map((node) => node.name)}
                                newItemLabel="danh mục mới"
                                listLabel="Danh mục cấp 3"
                                placeholder="Chọn hoặc nhập danh mục"
                            />
                        </Field>
                        <Field
                            label="Loại sản phẩm (danh mục cấp 4)"
                            error={errors.category_level_4?.message}>
                            <SuggestInput
                                control={control}
                                name="category_level_4"
                                options={level4Options.map((node) => node.name)}
                                newItemLabel="danh mục mới"
                                listLabel="Loại sản phẩm (danh mục cấp 4)"
                                placeholder="VD: Sữa Rửa Mặt"
                            />
                        </Field>
                        <Field label="Công dụng" error={errors.benefits?.message}>
                            <input
                                {...register("benefits")}
                                className={inputClass}
                                placeholder="VD: Làm sạch da"
                            />
                        </Field>
                        <Field
                            label="Tên phân loại"
                            hint={`Chữ đứng trước tên phân loại ở trang sản phẩm, giỏ, đơn: "${currentVariantLabel || DEFAULT_VARIANT_LABEL}: ${
                                variantRows?.[0]?.title || "50ml"
                            }".`}>
                            <select {...register("variantLabel")} className={inputClass}>
                                <option value="">Tự động ({DEFAULT_VARIANT_LABEL})</option>
                                {variantLabelChoices.map((label) => (
                                    <option key={label} value={label}>
                                        {label}
                                    </option>
                                ))}
                            </select>
                        </Field>
                        {variantMode || variantsLoading ? null : (
                            <>
                                <Field label="Giá bán" error={errors.sale_price?.message}>
                                    <input
                                        {...register("sale_price")}
                                        className={inputClass}
                                        type="number"
                                        min={0}
                                    />
                                </Field>
                                <Field
                                    label="Giá gốc"
                                    error={errors.original_price?.message as string}>
                                    <input
                                        {...register("original_price")}
                                        className={inputClass}
                                        type="number"
                                        min={0}
                                        placeholder="Bỏ trống nếu không có"
                                    />
                                </Field>
                                {isEdit ? (
                                    <Field
                                        label={`Nhập thêm / xuất bớt (đang còn ${currentStock.toLocaleString("vi-VN")})`}
                                        error={errors.stockDelta?.message}
                                        hint="Số dương để nhập thêm, số âm để xuất bớt; để 0 nếu không đổi tồn kho.">
                                        <input
                                            {...register("stockDelta")}
                                            className={inputClass}
                                            type="number"
                                            step={1}
                                        />
                                    </Field>
                                ) : (
                                    <Field label="Tồn kho ban đầu" error={errors.stock?.message}>
                                        <input
                                            {...register("stock")}
                                            className={inputClass}
                                            type="number"
                                            min={0}
                                        />
                                    </Field>
                                )}
                            </>
                        )}
                    </div>

                    {variantsLoading && isEdit && detailQuery.isError && !detailQuery.isFetching ? (
                        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#FFE7EE] px-4 py-3 text-sm text-[#B14063]">
                            <span>Không tải được phân loại của sản phẩm nên chưa lưu được. Hãy thử lại.</span>
                            <button
                                type="button"
                                onClick={() => void detailQuery.refetch()}
                                className="rounded-xl border border-[#F999B7] bg-white px-3 py-1.5 text-xs font-semibold text-[#B14063]">
                                Thử lại
                            </button>
                        </div>
                    ) : variantsLoading ? (
                        <p className="rounded-2xl bg-[#FFF7FA] px-4 py-3 text-sm text-[#7A6A70]">Đang tải phân loại của sản phẩm...</p>
                    ) : variantMode ? (
                        <ProductVariantsTable
                            variantLabel={currentVariantLabel || null}
                            rows={variantRows ?? []}
                            onChange={changeVariantRows}
                            errors={variantErrors.rows}
                            formError={variantErrors.form}
                            disabled={submitting}
                        />
                    ) : null}

                    {optionsQuery.isError ? (
                        <p className="text-xs text-[#7A6A70]">
                            Không tải được danh sách gợi ý thương hiệu, danh mục; bạn vẫn có thể nhập tay.
                        </p>
                    ) : null}

                    {variantsLoading ? (
                        <p className="rounded-2xl bg-[#FFF7FA] px-4 py-3 text-sm text-[#7A6A70]">Đang tải ảnh của sản phẩm...</p>
                    ) : (
                        <ProductGallery value={gallery} onChange={setGallery} disabled={submitting} />
                    )}

                    <Field
                        label="Mô tả ngắn"
                        error={errors.shortDescription?.message}>
                        <textarea
                            {...register("shortDescription")}
                            className={`${inputClass} min-h-20 resize-y`}
                            placeholder="Tóm tắt công dụng hiện trên danh sách..."
                        />
                    </Field>

                    <Field
                        label="Mô tả chi tiết"
                        error={errors.description?.message}>
                        <textarea
                            {...register("description")}
                            className={`${inputClass} min-h-28 resize-y`}
                            placeholder="Mô tả sản phẩm..."
                        />
                    </Field>
                    <Field
                        label="Thông tin bổ sung"
                        error={errors.detailDescription?.message}>
                        <textarea
                            {...register("detailDescription")}
                            className={`${inputClass} min-h-24 resize-y`}
                            placeholder="Thông tin chi tiết bổ sung nếu có..."
                        />
                    </Field>
                    <Field
                        label="Thành phần"
                        error={errors.ingredients?.message}>
                        <textarea
                            {...register("ingredients")}
                            className={`${inputClass} min-h-24 resize-y`}
                            placeholder="Thành phần nổi bật..."
                        />
                    </Field>
                    <Field
                        label="Hướng dẫn sử dụng"
                        error={errors.usage_instructions?.message}>
                        <textarea
                            {...register("usage_instructions")}
                            className={`${inputClass} min-h-24 resize-y`}
                            placeholder="Hướng dẫn sử dụng..."
                        />
                    </Field>

                    <label className="flex items-center gap-3 text-sm text-[#2B1B24]">
                        <input
                            type="checkbox"
                            {...register("isActive")}
                            className="h-4 w-4 rounded border-[#FFD4E1]"
                        />
                        {"Sản phẩm đang hoạt động"}
                    </label>

                    {submitError ? (
                        <p className="rounded-xl bg-[#FFE7EE] px-4 py-3 text-sm text-[#E11D48]">
                            {submitError}
                        </p>
                    ) : null}

                    <AdminFormFooter>
                        <AdminFormCancelButton />
                        <button
                            type="submit"
                            disabled={submitting || variantsLoading}
                            className="rounded-xl bg-[#F999B7] px-5 py-2 text-sm font-semibold text-white disabled:opacity-65">
                            {submitting ? "Đang lưu..." : "Lưu sản phẩm"}
                        </button>
                    </AdminFormFooter>
                </form>
        </AdminFormModal>
    );
}

/** Ô chữ tự do có gợi ý (thương hiệu, danh mục): giá trị là chữ trong ô, gửi lên đúng như gõ (zod tự cắt khoảng trắng). */
function SuggestInput({
    control,
    name,
    options,
    newItemLabel,
    listLabel,
    placeholder,
}: {
    control: Control<ProductFormValues>;
    name: "brand" | (typeof CATEGORY_LEVELS)[number];
    options: string[];
    newItemLabel: string;
    listLabel: string;
    placeholder: string;
}) {
    return (
        <Controller
            control={control}
            name={name}
            render={({ field }) => (
                <SearchableSelect
                    mode="free"
                    name={field.name}
                    value={field.value ?? ""}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    inputRef={field.ref}
                    options={options}
                    newItemLabel={newItemLabel}
                    listLabel={listLabel}
                    placeholder={placeholder}
                    inputClassName={inputClass}
                />
            )}
        />
    );
}

function Field({
    label,
    error,
    hint,
    children,
}: {
    label: string;
    error?: string;
    hint?: string;
    children: ReactNode;
}) {
    return (
        <label className="block">
            <span className="mb-1 block text-sm font-semibold text-[#2B1B24]">
                {label}
            </span>
            {children}
            {hint && !error ? (
                <span className="mt-1 block text-xs text-[#7A6A70]">{hint}</span>
            ) : null}
            {error ? (
                <span className="mt-1 block text-xs text-[#c25879]">{error}</span>
            ) : null}
        </label>
    );
}

const inputClass =
    "h-11 w-full rounded-2xl border border-[#FFD4E1] bg-[#FFF7FA] px-4 text-sm text-[#2B1B24] outline-none placeholder:text-[#b59aa4] focus:border-[#F999B7]";
