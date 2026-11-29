// Bảng biến thể của form sản phẩm quản trị: phần thuần (dòng, kiểm tra, payload) ở `productVariantRows.ts`; ở đây thêm
// đổi mã lỗi lưu sản phẩm thành thông báo tiếng Việt. Hợp đồng: plan backend `2026-11-29-bien-the-san-pham.md`.
import { getApiErrorInfo, getErrorMessage } from "../../../lib/errors";
import { stockChangedMessage } from "./productVariantRows";

export * from "./productVariantRows";

/**
 * Lỗi lưu sản phẩm → thông báo tiếng Việt. `variantId`: biến thể không xoá được (VARIANT_IN_USE) để form thêm lại dòng
 * đó vào bảng, hoặc biến thể có tồn kho vừa đổi (VARIANT_STOCK_CHANGED, kèm `current`) để form nạp lại dòng đó.
 */
export function mapProductSaveError(
    error: unknown,
    titleOf?: (variantId: string) => string | undefined,
): { message: string; variantId?: string; current?: number } {
    const { code, details } = getApiErrorInfo(error);
    const variantId =
        details.variantId !== undefined && details.variantId !== null ? String(details.variantId) : undefined;
    const title =
        (variantId && titleOf?.(variantId)) ||
        (typeof details.title === "string" ? details.title : "") ||
        (typeof details.variantTitle === "string" ? details.variantTitle : "");
    switch (code) {
        case "VARIANT_STOCK_CHANGED": {
            const current = Number(details.current);
            if (!Number.isFinite(current)) {
                return { message: getErrorMessage(error, "Tồn kho của phân loại vừa thay đổi. Hãy tải lại trang rồi sửa.") };
            }
            return { message: stockChangedMessage(title, current), variantId, current };
        }
        case "VARIANT_IN_USE":
            return {
                message: `Không xoá được phân loại ${title ? `"${title}" ` : ""}vì đang có đơn hàng giữ hàng hoặc chương trình flash sale dùng nó. Phân loại đã được thêm lại vào bảng; muốn ngừng bán thì tắt "Đang bán" hoặc đặt tồn kho về 0.`,
                variantId,
            };
        case "VARIANT_REQUIRED":
            return { message: "Sản phẩm phải còn ít nhất một phân loại. Hãy thêm lại một phân loại rồi lưu." };
        case "VARIANT_INVALID":
            return {
                message: `Phân loại ${title ? `"${title}" ` : ""}không thuộc sản phẩm này (có thể vừa bị xoá ở nơi khác). Hãy tải lại trang rồi sửa lại.`,
            };
        case "PRODUCT_SLUG_EXISTS":
            return { message: "Đường dẫn (slug) này đã được dùng cho sản phẩm khác. Hãy đổi slug." };
        default:
            return { message: getErrorMessage(error, "Không lưu được sản phẩm.") };
    }
}
