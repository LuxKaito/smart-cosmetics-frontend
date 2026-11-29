"use client";

import { Zap } from "lucide-react";
import FlashDeals from "../ui/FlashDeals";
import FlashCountdown from "./FlashCountdown";
import FlashSaleCard from "./FlashSaleCard";
import { flashSaleTargetIso } from "../../hooks/useFlashSale";
import type { CurrentFlashSale } from "../../types/flashSale";

interface FlashSaleSectionProps {
    sale: CurrentFlashSale;
    /** Đợt sắp mở đã tới giờ bắt đầu, đang chờ API trả trạng thái ACTIVE. */
    opening?: boolean;
    /** Đồng hồ chạm 0: nơi gọi tải lại `/flash-sales/current`. */
    onExpire: () => void;
}

/** Khối Flash Sale trang chủ: dùng lại băng chuyền FlashDeals (nút trái / phải, cuộn ngang), thẻ riêng có suất thật. */
export default function FlashSaleSection({ sale, opening = false, onExpire }: FlashSaleSectionProps) {
    const upcoming = sale.status === "UPCOMING";
    const label = upcoming ? (opening ? "Đang mở bán" : "Bắt đầu sau") : "Kết thúc sau";

    return (
        <FlashDeals
            deals={sale.items}
            title="Flash Sale"
            className={`is-flash-sale${upcoming ? " is-upcoming" : ""}`}
            viewAllHref={null}
            titleIcon={<Zap className="flash-sale-title-icon" aria-hidden="true" />}
            headerAside={
                <div className="flash-sale-header-aside">
                    {sale.name && sale.name.toLowerCase() !== "flash sale" ? (
                        <p className="flash-sale-name">{sale.name}</p>
                    ) : null}
                    <FlashCountdown
                        targetIso={flashSaleTargetIso(sale)}
                        label={label}
                        kind={upcoming ? "start" : "end"}
                        onExpire={onExpire}
                    />
                </div>
            }
            renderItem={(item) => <FlashSaleCard item={item} upcoming={upcoming} startsAt={sale.starts_at} />}
        />
    );
}
