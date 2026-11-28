"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import type { Product } from "../../types/product";
import {
    adminProductService,
    type AdminCategoryOption,
    type AdminProductFormPayload,
} from "../../services/adminProductService";
import ImageUploadField from "./ImageUploadField";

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
        image_url: z.string().trim().optional(),
        description: z.string().trim().optional(),
        shortDescription: z.string().trim().optional(),
        detailDescription: z.string().trim().optional(),
        ingredients: z.string().trim().optional(),
        usage_instructions: z.string().trim().optional(),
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

/** Kết quả form: thông tin sản phẩm và số tồn kho cần cộng/trừ (chỉ dùng khi sửa; 0 là không đổi). */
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

export default function ProductForm({
    open,
    mode,
    initialValue,
    onClose,
    onSubmit,
}: ProductFormProps) {
    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState("");

    // Gợi ý thương hiệu và cây danh mục; tải lại mỗi lần mở form để thấy cả giá trị vừa được tạo.
    const optionsQuery = useQuery({
        queryKey: ["admin-product-options"],
        queryFn: adminProductService.getOptions,
        enabled: open,
    });

    const {
        register,
        handleSubmit,
        formState: { errors },
        reset,
        watch,
        setValue,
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
            image_url: "",
            description: "",
            shortDescription: "",
            detailDescription: "",
            ingredients: "",
            usage_instructions: "",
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
            image_url: initialValue?.image_url || initialValue?.imageUrl || "",
            description: initialValue?.description || "",
            shortDescription: initialValue?.shortDescription || "",
            detailDescription: initialValue?.detailDescription || "",
            ingredients: initialValue?.ingredients || "",
            usage_instructions: initialValue?.usage_instructions || initialValue?.usageInstructions || "",
            isActive: initialValue?.isActive ?? true,
        });
    }, [initialValue, open, reset]);

    if (!open) return null;

    const currentImage = watch("image_url");
    const isEdit = mode === "edit";
    const currentStock = Number(initialValue?.stock || 0);
    const options = optionsQuery.data;
    const level1Options = options?.categories ?? [];
    const level2Options = childrenOf(level1Options, watch("category_level_1"));
    const level3Options = childrenOf(level2Options, watch("category_level_2"));
    const level4Options = childrenOf(level3Options, watch("category_level_3"));

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2B1B24]/35 p-4">
            <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-[#FFD4E1] bg-white p-6 shadow-[0_25px_60px_rgba(43,27,36,0.22)]">
                <h3 className="text-2xl font-semibold text-[#2B1B24]">
                    {mode === "create" ? "Thêm sản phẩm" : "Chỉnh sửa sản phẩm"}
                </h3>
                <p className="mt-1 text-sm text-[#7A6A70]">
                    Điền đầy đủ thông tin để cập nhật sản phẩm.
                </p>

                <form
                    className="mt-5 grid gap-4"
                    onSubmit={handleSubmit(async (values) => {
                        try {
                            setSubmitting(true);
                            setSubmitError("");
                            const normalizedOriginalPrice =
                                values.original_price === "" ||
                                values.original_price === null ||
                                values.original_price === undefined
                                    ? null
                                    : Number(values.original_price);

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
                                sale_price: Number(values.sale_price),
                                original_price: normalizedOriginalPrice,
                                // Khi sửa không gửi `stock`: PATCH /:id ghi đè số tuyệt đối, có thể xoá mất phần
                                // đơn vừa giữ hàng. Tồn kho khi sửa đổi bằng số cộng/trừ (stockDelta).
                                ...(isEdit ? {} : { stock: Number(values.stock || 0) }),
                                image_url: values.image_url || "",
                                description: values.description || "",
                                shortDescription: values.shortDescription || "",
                                detailDescription: values.detailDescription || "",
                                ingredients: values.ingredients || "",
                                usage_instructions: values.usage_instructions || "",
                                isActive: values.isActive,
                            };
                            await onSubmit({
                                payload,
                                stockDelta: isEdit ? Number(values.stockDelta || 0) : 0,
                            });
                            onClose();
                        } catch (requestError) {
                            setSubmitError(
                                requestError instanceof Error
                                    ? requestError.message
                                    : "Không lưu được sản phẩm.",
                            );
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
                        {/* Ô nhập kèm danh sách gợi ý từ GET /admin/products/options: chọn giá trị có sẵn hoặc gõ tên
                            mới (backend tự tạo thương hiệu, danh mục chưa có). */}
                        <Field label="Thương hiệu" error={errors.brand?.message}>
                            <input
                                {...register("brand")}
                                list="product-form-brands"
                                autoComplete="off"
                                className={inputClass}
                                placeholder="Chọn hoặc nhập thương hiệu mới"
                            />
                            <OptionList
                                id="product-form-brands"
                                values={options?.brands ?? []}
                            />
                        </Field>
                        <Field label="Danh mục cấp 1" error={errors.category_level_1?.message}>
                            <input
                                {...register("category_level_1")}
                                list="product-form-category-1"
                                autoComplete="off"
                                className={inputClass}
                                placeholder="Chọn hoặc nhập danh mục"
                            />
                            <OptionList
                                id="product-form-category-1"
                                values={level1Options.map((node) => node.name)}
                            />
                        </Field>
                        <Field
                            label="Danh mục cấp 2"
                            error={errors.category_level_2?.message}>
                            <input
                                {...register("category_level_2")}
                                list="product-form-category-2"
                                autoComplete="off"
                                className={inputClass}
                                placeholder="VD: Chăm Sóc Da Mặt"
                            />
                            <OptionList
                                id="product-form-category-2"
                                values={level2Options.map((node) => node.name)}
                            />
                        </Field>
                        <Field
                            label="Danh mục cấp 3"
                            error={errors.category_level_3?.message}>
                            <input
                                {...register("category_level_3")}
                                list="product-form-category-3"
                                autoComplete="off"
                                className={inputClass}
                                placeholder="Chọn hoặc nhập danh mục"
                            />
                            <OptionList
                                id="product-form-category-3"
                                values={level3Options.map((node) => node.name)}
                            />
                        </Field>
                        <Field
                            label="Loại sản phẩm (danh mục cấp 4)"
                            error={errors.category_level_4?.message}>
                            <input
                                {...register("category_level_4")}
                                list="product-form-category-4"
                                autoComplete="off"
                                className={inputClass}
                                placeholder="VD: Sữa Rửa Mặt"
                            />
                            <OptionList
                                id="product-form-category-4"
                                values={level4Options.map((node) => node.name)}
                            />
                        </Field>
                        <Field label="Công dụng" error={errors.benefits?.message}>
                            <input
                                {...register("benefits")}
                                className={inputClass}
                                placeholder="VD: Làm sạch da"
                            />
                        </Field>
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
                    </div>

                    {optionsQuery.isError ? (
                        <p className="text-xs text-[#7A6A70]">
                            Không tải được danh sách gợi ý thương hiệu, danh mục; bạn vẫn có thể nhập tay.
                        </p>
                    ) : null}

                    {/* Dán URL có sẵn hoặc tải ảnh lên qua POST /media/upload; xem trước bằng <img> vì ảnh tải lên
                        do BFF phát có thể nằm ở host không khai trong next.config. */}
                    <Field label="Ảnh sản phẩm" error={errors.image_url?.message}>
                        <ImageUploadField
                            folder="products"
                            value={currentImage || ""}
                            onChange={(url) =>
                                setValue("image_url", url, {
                                    shouldDirty: true,
                                    shouldValidate: true,
                                })
                            }
                            disabled={submitting}
                            previewClassName="h-36 w-full"
                        />
                    </Field>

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

                    <div className="mt-2 flex justify-end gap-3">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={submitting}
                            className="rounded-xl border border-[#FFD4E1] px-4 py-2 text-sm font-semibold text-[#2B1B24] disabled:opacity-60">
                            {"Hủy"}
                        </button>
                        <button
                            type="submit"
                            disabled={submitting}
                            className="rounded-xl bg-[#F999B7] px-5 py-2 text-sm font-semibold text-white disabled:opacity-65">
                            {submitting ? "Đang lưu..." : "Lưu sản phẩm"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

function OptionList({ id, values }: { id: string; values: string[] }) {
    return (
        <datalist id={id}>
            {values.map((value) => (
                <option key={value} value={value} />
            ))}
        </datalist>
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
