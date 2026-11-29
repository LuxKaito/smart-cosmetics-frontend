// Chạy: node --test src/components/admin/settings/roomsInUse.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { roomsInUseMessages } from "./roomsInUse.ts";

test("liệt kê phòng sắp bỏ còn lịch: tên phòng đã lưu, số lịch, giờ sớm nhất theo giờ Việt Nam", () => {
    const details = {
        rooms: 1,
        conflicts: [
            { seat: 2, count: 3, firstStartsAt: "2026-12-02T09:00:00+07:00" },
            { seat: 3, count: 1, firstStartsAt: "2026-12-05T14:30:00+07:00" },
        ],
    };
    assert.deepEqual(roomsInUseMessages(details, ["Phòng A", "Phòng B"]), [
        "Phòng B: 3 lịch hẹn sắp tới (sớm nhất 09:00 02/12/2026).",
        "Phòng 3: 1 lịch hẹn sắp tới (sớm nhất 14:30 05/12/2026).",
    ]);
});

test("chi tiết sai dạng: mảng rỗng", () => {
    assert.deepEqual(roomsInUseMessages({}, []), []);
    assert.deepEqual(roomsInUseMessages({ conflicts: [{ seat: "x" }] }, []), []);
});
