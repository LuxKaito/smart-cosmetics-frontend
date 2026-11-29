import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { canOptimizeImage } from "../../lib/images";

interface CategoryIconItem {
    label: string;
    image?: string;
    highlight?: boolean;
    href?: string;
}

interface CategoryIconsProps {
    items: Array<CategoryIconItem | string>;
    /**
     * `circles` (mặc định): ô tự chọn theo lượt bán, ảnh sản phẩm trong vòng tròn.
     * `tiles`: ô admin chọn ở Cài đặt, thẻ trắng với icon PNG đã có sẵn vòng tròn hồng (không vẽ thêm nền phía sau).
     */
    variant?: "circles" | "tiles";
}

/** Máy tính: tối đa 8 thẻ một hàng; ít hơn thì các thẻ chia đều bề ngang (có giới hạn bề rộng mỗi thẻ). */
const TILES_PER_ROW = 8;

const toItem = (item: CategoryIconItem | string): CategoryIconItem => (typeof item === "string" ? { label: item } : item);

function CategoryTiles({ items }: { items: CategoryIconItem[] }) {
    const style = { "--category-tile-columns": Math.min(items.length, TILES_PER_ROW) } as CSSProperties;
    return (
        <ul className="category-tile-row" style={style}>
            {items.map((item, index) => {
                // Ảnh chỉ trang trí (alt=""): tên truy cập của thẻ là nhãn bên dưới.
                const content = (
                    <>
                        {item.image ? (
                            <Image
                                className="category-tile-icon"
                                src={item.image}
                                alt=""
                                width={96}
                                height={96}
                                sizes="96px"
                                unoptimized={!canOptimizeImage(item.image)}
                            />
                        ) : (
                            <span className="category-tile-icon category-tile-icon--empty" aria-hidden="true">
                                ✦
                            </span>
                        )}
                        <span className="category-tile-label">{item.label}</span>
                    </>
                );
                return (
                    <li key={`${item.href ?? item.label}-${index}`} className="category-tile-item">
                        {item.href ? (
                            <Link className="category-tile" href={item.href} data-motion-card>
                                {content}
                            </Link>
                        ) : (
                            <div className="category-tile">{content}</div>
                        )}
                    </li>
                );
            })}
        </ul>
    );
}

export default function CategoryIcons({ items, variant = "circles" }: CategoryIconsProps) {
    return (
        <section className={`category-icons-section${variant === "tiles" ? " category-icons-section--tiles" : ""}`}>
            <div className="section-head beauty-section-head">
                <div>
                    <h2>Danh mục nổi bật</h2>
                </div>
            </div>
            {variant === "tiles" ? (
                <CategoryTiles items={items.map(toItem)} />
            ) : (
                <div className="category-icon-row">
                    {items.map((item, index) => {
                        const iconItem = toItem(item);

                        const content = (
                            <>
                                <div className="icon-circle">
                                    {iconItem.image ? (
                                        <Image
                                            src={iconItem.image}
                                            alt=""
                                            width={86}
                                            height={86}
                                            sizes="86px"
                                            unoptimized={!canOptimizeImage(iconItem.image)}
                                        />
                                    ) : (
                                        <span>✦</span>
                                    )}
                                </div>
                                <p className={iconItem.highlight ? "is-highlight" : ""}>{iconItem.label}</p>
                            </>
                        );

                        return iconItem.href ? (
                            <Link key={`${iconItem.label}-${index}`} className="category-icon-card" href={iconItem.href}>
                                {content}
                            </Link>
                        ) : (
                            <article key={`${iconItem.label}-${index}`} className="category-icon-card">
                                {content}
                            </article>
                        );
                    })}
                </div>
            )}
        </section>
    );
}
