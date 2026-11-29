// Lỗi BOOKING_ROOMS_IN_USE của PUT /admin/settings: admin bớt phòng tư vấn khi các phòng cuối danh sách còn lịch chưa
// diễn ra. `details` = { rooms, conflicts: [{ seat, count, firstStartsAt }] }; ghế n là phòng thứ n đã lưu.
// Không import gì để chạy được bằng `node --test`.

export const BOOKING_ROOMS_IN_USE = "BOOKING_ROOMS_IN_USE";

interface RoomConflict {
    seat: number;
    count: number;
    firstStartsAt: string;
}

const isConflict = (value: unknown): value is RoomConflict => {
    const item = value as Partial<RoomConflict> | null;
    return (
        Boolean(item) &&
        Number.isInteger(item?.seat) &&
        Number.isInteger(item?.count) &&
        typeof item?.firstStartsAt === "string"
    );
};

/** "09:00 02/12/2026" từ chuỗi ISO giờ Việt Nam (+07:00) mà booking trả; chuỗi lạ thì giữ nguyên. */
const vnStamp = (iso: string) => {
    const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2})/.exec(iso);
    return match ? `${match[4]} ${match[3]}/${match[2]}/${match[1]}` : iso;
};

/** Mỗi phòng sắp bỏ còn lịch một dòng; `savedRooms` là danh sách phòng ĐANG LƯU (trước khi sửa). */
export const roomsInUseMessages = (details: Record<string, unknown>, savedRooms: string[]): string[] => {
    const conflicts = Array.isArray(details.conflicts) ? details.conflicts.filter(isConflict) : [];
    return conflicts.map((item) => {
        const name = savedRooms[item.seat - 1] || `Phòng ${item.seat}`;
        return `${name}: ${item.count} lịch hẹn sắp tới (sớm nhất ${vnStamp(item.firstStartsAt)}).`;
    });
};
