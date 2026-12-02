// Chạy: node --test src/lib/chatbot/chatProduct.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { toShopProduct } from "./chatProduct.ts";

test("thẻ chatbot thành Product của cửa hàng: giá bán, giá gạch, đánh giá, đã bán, thương hiệu, slug", () => {
    const product = toShopProduct({
        product_id: "SP0123",
        name: "Serum Bí Đao Cocoon",
        brand: "Cocoon",
        volume: "70ml",
        price: 245000,
        original_price: 295000,
        rating: 4.8,
        sold_count: 1520,
        in_stock: true,
        image_url: "https://cdn.example/a.jpg",
        product_url: "/products/serum-bi-dao-cocoon",
    });
    assert.equal(product._id, "SP0123");
    assert.equal(product.slug, "serum-bi-dao-cocoon");
    assert.equal(product.sale_price, 245000);
    assert.equal(product.original_price, 295000);
    assert.equal(product.soldCount, 1520);
    assert.equal(product.brand, "Cocoon");
    assert.equal(product.stock, undefined);
    assert.equal(product.price_min, undefined);
});

test("nhiều phân loại khác giá: khoảng giá theo phân loại còn bán; hết hàng thì tồn kho 0", () => {
    const product = toShopProduct({
        name: "Sữa tắm",
        price: 3000,
        in_stock: false,
        product_url: "/products/SP9",
        variants: [
            { title: "9ml", price: 3000, available: false },
            { title: "250ml", price: 120000, available: true },
            { title: "500ml", price: 210000, available: true },
        ],
    });
    assert.deepEqual([product.price_min, product.price_max], [120000, 210000]);
    assert.equal(product.stock, 0);
    assert.equal(product.slug, "SP9");
    assert.equal(toShopProduct({ name: "x", variants: [{ price: 5, available: true }, { price: 5 }] }).price_min, undefined);
});
