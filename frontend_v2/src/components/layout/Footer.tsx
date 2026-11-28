"use client";

import Link from "next/link";
import { useShopInfo } from "../../hooks/useShopInfo";

export default function Footer() {
    // Địa chỉ, hotline, email lấy từ GET /shop (client component vì Footer nằm trong cả trang client lẫn server);
    // đang tải hoặc API lỗi thì ẩn các dòng liên hệ, không hiện số cũ.
    const { data: shopInfo } = useShopInfo();
    const shop = shopInfo?.shop;

    return (
        <footer className="site-footer">
            <div className="container footer-grid">
                <section>
                    <h3>LuxBerry Beauty</h3>
                    <p>
                        Mỹ phẩm chính hãng, tư vấn theo tình trạng da và giao
                        nhanh toàn quốc.
                    </p>
                    {shop?.address ? <p>{shop.address}</p> : null}
                    {shop?.hotline ? <p>Hotline: {shop.hotline}</p> : null}
                    {shop?.email ? <p>Email: {shop.email}</p> : null}
                </section>

                <section>
                    <h3>Chăm sóc khách hàng</h3>
                    <ul>
                        <li>
                            <Link href="/chinh-sach-doi-tra">
                                Chính sách đổi trả
                            </Link>
                        </li>
                        <li>
                            <Link href="/he-thong-cua-hang">
                                Hệ thống cửa hàng
                            </Link>
                        </li>
                        <li>
                            <Link href="/products">Sản phẩm LuxBerry</Link>
                        </li>
                    </ul>
                </section>

                <section>
                    <h3>Góc làm đẹp</h3>
                    <ul>
                        <li>
                            <Link href="/review-my-pham">GÓC LÀM ĐẸP LUXBERRY</Link>
                        </li>
                        <li>
                            <Link href="/skin">Phân tích da</Link>
                        </li>
                        <li>
                            <Link href="/tin-tuc-luxberry">
                                Tin tức LuxBerry
                            </Link>
                        </li>
                        <li>
                            <Link href="/account/orders">Đơn hàng của tôi</Link>
                        </li>
                    </ul>
                </section>

                <section>
                    <h3>Nhận tin ưu đãi</h3>
                    <p>
                        Cập nhật routine mới, voucher và sản phẩm phù hợp với
                        bạn.
                    </p>
                    <div className="newsletter">
                        <input type="email" placeholder="Nhập địa chỉ email" />
                        <button type="button">Đăng ký</button>
                    </div>
                </section>
            </div>
            <p className="copyright container">
                © 2026 LuxBerry Beauty. All rights reserved.
            </p>
        </footer>
    );
}
