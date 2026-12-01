// Chạy: node --test src/components/admin/product/galleryList.test.mjs (Node 22.18+ tự bỏ kiểu của file .ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import {
    MAX_GALLERY_IMAGES,
    addImages,
    galleryChanged,
    initialGallery,
    makePrimary,
    moveImage,
    removeImage,
    toGalleryPayload,
} from "./galleryList.ts";

const A = "https://cdn.example/a.png";
const B = "https://cdn.example/b.png";
const C = "https://cdn.example/c.png";

test("initialGallery: bộ ảnh của sản phẩm (bỏ trống, bỏ trùng); không có thì ảnh đại diện cũ", () => {
    assert.deepEqual(initialGallery({ images: [A, "", B, A], image_url: C }), [A, B]);
    assert.deepEqual(initialGallery({ images: [], image_url: C }), [C]);
    assert.deepEqual(initialGallery({ imageUrl: C }), [C]);
    assert.deepEqual(initialGallery(null), []);
});

test("addImages: thêm vào cuối, bỏ trùng và khoảng trắng", () => {
    const result = addImages([A], [` ${B} `, A, "", B]);
    assert.deepEqual(result.list, [A, B]);
    assert.equal(result.duplicates, 2);
    assert.equal(result.overLimit, 0);
});

test(`addImages: chặn quá ${MAX_GALLERY_IMAGES} ảnh`, () => {
    const full = Array.from({ length: MAX_GALLERY_IMAGES - 1 }, (_, index) => `https://cdn.example/${index}.png`);
    const result = addImages(full, [A, B, C]);
    assert.equal(result.list.length, MAX_GALLERY_IMAGES);
    assert.equal(result.list.at(-1), A);
    assert.equal(result.overLimit, 2);
});

test("removeImage: xoá theo vị trí; xoá ảnh đầu thì ảnh kế tiếp thành ảnh đại diện", () => {
    assert.deepEqual(removeImage([A, B, C], 0), [B, C]);
    assert.deepEqual(removeImage([A, B, C], 2), [A, B]);
    assert.deepEqual(removeImage([A], 5), [A]);
});

test("moveImage: lên / xuống, ở biên thì không đổi", () => {
    assert.deepEqual(moveImage([A, B, C], 1, -1), [B, A, C]);
    assert.deepEqual(moveImage([A, B, C], 1, 1), [A, C, B]);
    assert.deepEqual(moveImage([A, B, C], 0, -1), [A, B, C]);
    assert.deepEqual(moveImage([A, B, C], 2, 1), [A, B, C]);
});

test("makePrimary: đưa ảnh lên đầu, giữ thứ tự các ảnh còn lại", () => {
    assert.deepEqual(makePrimary([A, B, C], 2), [C, A, B]);
    assert.deepEqual(makePrimary([A, B, C], 0), [A, B, C]);
});

test("galleryChanged: so cả thứ tự", () => {
    assert.equal(galleryChanged([A, B], [A, B]), false);
    assert.equal(galleryChanged([A, B], [B, A]), true);
    assert.equal(galleryChanged([A, B], [A]), true);
    assert.equal(galleryChanged([], []), false);
});

test("toGalleryPayload: cả bộ theo thứ tự, image_url = ảnh đầu", () => {
    assert.deepEqual(toGalleryPayload([B, A]), { images: [B, A], image_url: B });
    assert.deepEqual(toGalleryPayload([]), { images: [], image_url: "" });
});
