// Chạy: node --test src/lib/skin/annotations.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { countByGroup, groupOf, lesionEllipse, outlinePoints, photoAnnotations } from "./annotations.ts";

const det = (kind, box = [0.1, 0.1, 0.2, 0.2]) => ({ kind, box, score: 0.5, region: "forehead" });
const mark = (kind) => ({ kind, outline: [[0.1, 0.1], [0.2, 0.1], [0.2, 0.2]], area: 0.001, strength: 3 });

const analysis = {
    photos: ["front", "left", "close-1"],
    detections: [det("papule"), det("open_comedo"), det("atrophic_scar"), det("unknown_kind")],
    measures: {
        marks: { front: [mark("red"), mark("dark")], "close-1": [mark("red")] },
        wrinkles: { density: { forehead: 0.01 }, lines: [[[0.4, 0.2], [0.5, 0.21]], [[0.1, 0.1]]] },
        sides: { left: { detections: [det("nodule")] } },
        closeups: [{ detections: [det("pustule"), det("hypertrophic_scar")] }],
    },
};

test("mỗi ảnh lấy đúng nguồn: ảnh thẳng, ảnh nghiêng, ảnh cận da; loại lạ bị bỏ", () => {
    const front = photoAnnotations(analysis, "front");
    assert.equal(front.lesions.length, 3);
    assert.equal(front.marks.length, 2);
    assert.deepEqual(photoAnnotations(analysis, "left").lesions.map((d) => d.kind), ["nodule"]);
    assert.deepEqual(photoAnnotations(analysis, "left").marks, []);
    const close = photoAnnotations(analysis, "close-1");
    assert.deepEqual(close.lesions.map((d) => d.kind), ["pustule", "hypertrophic_scar"]);
    assert.equal(close.marks.length, 1);
    assert.deepEqual(photoAnnotations({ photos: ["front"] }, "front"), { lesions: [], marks: [], wrinkles: [] });
});

test("đếm theo 4 nhóm của báo cáo cộng hai loại vết thâm", () => {
    assert.deepEqual(countByGroup(photoAnnotations(analysis, "front")),
        { comedo: 1, inflamed: 1, nodule: 0, scar: 1, acne: 0, wrinkle: 1, red: 1, dark: 1 });
    assert.deepEqual(photoAnnotations(analysis, "left").wrinkles, []);                       // nếp nhăn chỉ đo trên ảnh thẳng
    assert.equal(groupOf("pustule").id, "inflamed");
    assert.equal(groupOf("red").reference, true);
    assert.equal(outlinePoints([[0.1, 0.2], [0.3, 0.4]]), "0.1,0.2 0.3,0.4");
});


test("vùng da theo ảnh và số nốt mụn theo vùng không tính sẹo", async () => {
    const { acneByRegion, centroid, photoRegions } = await import("./annotations.ts");
    const poly = [[0.2, 0.1], [0.4, 0.1], [0.4, 0.3], [0.2, 0.3]];
    const a = { photos: ["front", "left", "close-1"], regions: { forehead: poly }, measures: { sides: { left: { regions: { left_cheek: poly } } } } };
    assert.deepEqual(Object.keys(photoRegions(a, "front")), ["forehead"]);
    assert.deepEqual(Object.keys(photoRegions(a, "left")), ["left_cheek"]);
    assert.deepEqual(photoRegions(a, "close-1"), {});
    const lesions = [det("papule"), det("open_comedo"), det("atrophic_scar"), { ...det("pustule"), region: "chin" }, { ...det("papule"), region: "closeup" }];
    assert.deepEqual(acneByRegion(lesions), { forehead: 2, chin: 1 });
    assert.deepEqual(centroid(poly).map((v) => Math.round(v * 100) / 100), [0.3, 0.2]);
});


test("thẻ Đỏ da tô hai má / mũi theo kết luận; thẻ Dầu / khô tô vùng chữ T và vùng má theo nhận định", async () => {
    const { zoneTints } = await import("./annotations.ts");
    const result = {
        concerns: [{ id: "redness", label: "Đỏ da", level: "nhiều", where: ["hai má"] }],
        zones: { T: { label: "dầu" }, U: { label: "khô" } },
    };
    assert.deepEqual(Object.keys(zoneTints(result, "redness")).sort(), ["left_cheek", "right_cheek"]);
    const oil = zoneTints(result, "oil");
    assert.deepEqual(Object.keys(oil).sort(), ["chin", "forehead", "left_cheek", "nose", "right_cheek"]);
    assert.equal(oil.forehead.label, "Dầu");
    assert.equal(oil.left_cheek.label, "Khô");
    assert.deepEqual(zoneTints(result, "acne"), {});
    assert.deepEqual(zoneTints({ concerns: [] }, "redness"), {});
});

test("nhóm sẹo ghi rõ là ước tính", () => {
    assert.equal(groupOf("atrophic_scar").label, "Sẹo (lõm, lồi) — ước tính");
});

test("vòng khoanh ôm theo từng chiều của khung, không phóng theo cạnh dài", () => {
    const wide = lesionEllipse([0.1, 0.4, 0.3, 0.42], 1);           // khung dẹt (rãnh, nếp)
    assert.ok(Math.abs(wide.rx - 0.12) < 1e-9);
    assert.ok(wide.ry < 0.03);
    const tiny = lesionEllipse([0.5, 0.5, 0.501, 0.501], 0.75);   // nốt rất nhỏ vẫn có cỡ tối thiểu
    assert.ok(Math.abs(tiny.rx - 0.012) < 1e-9 && Math.abs(tiny.ry - 0.012 * 0.75) < 1e-9);
});
