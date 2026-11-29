// Chạy: node --test src/lib/variantSelection.test.mjs (Node 22.18+ tự bỏ kiểu của file .ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { isVariantBuyable, isVariantSellable, pickSelectedVariantId, shownVariants } from "./variantSelection.ts";

const v = (id, overrides = {}) => ({
    variant_id: id,
    variant_title: `V${id}`,
    sale_price: 100000,
    stock_quantity: 5,
    available: true,
    is_sellable: true,
    ...overrides,
});

test("isVariantSellable / isVariantBuyable: tắt Đang bán hoặc giá 0 là không bán; mua được = bán được và còn hàng", () => {
    assert.equal(isVariantSellable(v("1")), true);
    assert.equal(isVariantSellable(v("1", { is_sellable: false })), false);
    assert.equal(isVariantSellable(v("1", { sale_price: 0 })), false);
    // Backend cũ chưa gửi is_sellable: xét theo giá.
    assert.equal(isVariantSellable({ variant_id: "1", sale_price: 1000 }), true);
    assert.equal(isVariantBuyable(v("1", { stock_quantity: 0, available: false })), false);
    assert.equal(isVariantBuyable(v("1", { is_sellable: false, available: false, stock_quantity: 55 })), false);
    assert.equal(isVariantBuyable(v("1")), true);
});

test("pickSelectedVariantId: ?variant hợp lệ trước tiên (kể cả biến thể hết hàng); biến thể không bán không được chọn", () => {
    const product = { default_variant_id: "10", variants: [v("10"), v("9", { is_sellable: false }), v("11", { stock_quantity: 0, available: false })] };
    assert.equal(pickSelectedVariantId(product, "11"), "11");
    assert.equal(pickSelectedVariantId(product, ["10", "9"]), "10");
    // Giá của hàng tặng / tester không bao giờ là giá hiện ra: ?variant= của biến thể không bán bị bỏ qua.
    assert.equal(pickSelectedVariantId(product, "9"), "10");
});

test("pickSelectedVariantId: mặc định nếu còn bán và còn hàng; không thì biến thể bán được còn hàng đầu tiên theo id số", () => {
    // SP001357: mặc định 13144 là quà tặng không bán.
    const gift = {
        default_variant_id: "13144",
        variants: [
            v("13144", { is_sellable: false, available: false, stock_quantity: 0 }),
            v("13150", { stock_quantity: 0, available: false }),
            v("13145"),
            v("9999"),
        ],
    };
    assert.equal(pickSelectedVariantId(gift, undefined), "9999");
    assert.equal(pickSelectedVariantId(gift, "khong-co"), "9999");
    assert.equal(pickSelectedVariantId({ ...gift, variants: gift.variants.slice(0, 3) }, ""), "13145");
    assert.equal(pickSelectedVariantId({ default_variant_id: "10", variants: [v("10"), v("11")] }, undefined), "10");
});

test("pickSelectedVariantId: không biến thể nào mua được thì biến thể bán được đầu tiên, rồi mới mặc định / biến thể đầu", () => {
    const giftDefault = {
        default_variant_id: "13144",
        variants: [v("13144", { is_sellable: false, available: false, stock_quantity: 13 }), v("13145", { available: false, stock_quantity: 0 })],
    };
    assert.equal(pickSelectedVariantId(giftDefault, undefined), "13145");
    const soldOut = { default_variant_id: "10", variants: [v("10", { available: false, stock_quantity: 0 }), v("11", { available: false, stock_quantity: 0 })] };
    assert.equal(pickSelectedVariantId(soldOut, undefined), "10");
    assert.equal(pickSelectedVariantId({ default_variant_id: "99", variants: [v("11", { available: false, stock_quantity: 0 })] }, undefined), "11");
    assert.equal(pickSelectedVariantId({ variants: [] }, undefined), null);
});

test("shownVariants: ẩn biến thể không bán đã hết hàng; biến thể không bán còn hàng vẫn hiện (chip Không bán); luôn giữ biến thể đang chọn", () => {
    const variants = [
        v("1"),
        v("2", { stock_quantity: 0, available: false }),
        v("3", { is_sellable: false, available: false, stock_quantity: 0 }),
        v("4", { is_sellable: false, available: false, stock_quantity: 55 }),
    ];
    assert.deepEqual(shownVariants(variants, "1").map((item) => item.variant_id), ["1", "2", "4"]);
    assert.deepEqual(shownVariants(variants, "3").map((item) => item.variant_id), ["1", "2", "3", "4"]);
});

test("priceSourceVariantId: mua được đầu tiên theo id, rồi bán được đầu tiên, rồi biến thể đầu (như backend); không có thì null", async () => {
    const { priceSourceVariantId } = await import("./variantSelection.ts");
    assert.equal(
        priceSourceVariantId({ variants: [v("13144", { is_sellable: false }), v("13150", { stock_quantity: 0, available: false }), v("13145")] }),
        "13145",
    );
    // SP002029: "1 Ống" 26.000đ hết hàng, "60 Ống" 1.530.000đ còn hàng: nguồn giá là biến thể còn hàng.
    const sp002029 = [v("14884", { sale_price: 26000, stock_quantity: 0, available: false }), v("14885", { sale_price: 1530000, stock_quantity: 2 })];
    assert.equal(priceSourceVariantId({ variants: sp002029 }), "14885");
    assert.equal(priceSourceVariantId({ default_variant_id: "14885", variants: sp002029 }), "14885");
    // Hết hàng cả: biến thể bán được đầu tiên.
    assert.equal(priceSourceVariantId({ variants: [v("3", { stock_quantity: 0, available: false }), v("2", { sale_price: 0 }), v("4", { stock_quantity: 0, available: false })] }), "3");
    assert.equal(priceSourceVariantId({ variants: [v("2", { is_sellable: false })] }), "2");
    assert.equal(priceSourceVariantId({}), null);
});

test("pickSelectedVariantId: không có ?variant thì chọn đúng default_variant_id backend gửi (biến thể làm nguồn giá)", async () => {
    const { priceSourceVariantId } = await import("./variantSelection.ts");
    const product = {
        default_variant_id: "14885",
        variants: [v("14884", { sale_price: 26000, stock_quantity: 0, available: false }), v("14885", { sale_price: 1530000, stock_quantity: 2 })],
    };
    assert.equal(pickSelectedVariantId(product, undefined), "14885");
    assert.equal(pickSelectedVariantId(product, undefined), priceSourceVariantId(product));
    // Khách mở đúng biến thể hết hàng bằng ?variant= thì vẫn giữ lựa chọn đó.
    assert.equal(pickSelectedVariantId(product, "14884"), "14884");
});

test("nameWithVariant: \"Tên · Phân loại\"; bỏ phân loại trống hoặc tên giữ chỗ \"Mặc định\"", async () => {
    const { nameWithVariant } = await import("./variantSelection.ts");
    assert.equal(nameWithVariant("Sữa chống nắng", "15ml"), "Sữa chống nắng · 15ml");
    assert.equal(nameWithVariant("Sữa chống nắng", "Mặc định"), "Sữa chống nắng");
    assert.equal(nameWithVariant("Sữa chống nắng", null), "Sữa chống nắng");
    assert.equal(nameWithVariant("Sữa chống nắng", "  "), "Sữa chống nắng");
});
