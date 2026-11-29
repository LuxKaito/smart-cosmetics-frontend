/** @type {import('next').NextConfig} */
const nextConfig = {
    reactStrictMode: true,
    output: "standalone",
    // Route tiếng Việt cũ chuyển vĩnh viễn (308) sang route tiếng Anh: link đã chia sẻ, email đã gửi và kết quả tìm kiếm
    // vẫn mở được. Next.js tự giữ nguyên query (?service=&date=&time=…); slug bài viết giữ nguyên.
    async redirects() {
        return [
            { source: "/dat-lich", destination: "/appointments/new", permanent: true },
            { source: "/tin-tuc-luxberry", destination: "/news", permanent: true },
            { source: "/tin-tuc-luxberry/:slug", destination: "/news/:slug", permanent: true },
            { source: "/review-my-pham", destination: "/reviews", permanent: true },
            { source: "/review-my-pham/:slug", destination: "/reviews/:slug", permanent: true },
            { source: "/he-thong-cua-hang", destination: "/stores", permanent: true },
            { source: "/chinh-sach-doi-tra", destination: "/policies/returns", permanent: true },
        ];
    },
    images: {
        // Host ảnh sản phẩm lấy từ dữ liệu nạp sẵn (smart-cosmetics-chatbot/data/seed) và bài viết tĩnh.
        // Tệp do BFF phát (/api/v1/files/...) được hiển thị bằng <img> thường vì bộ tối ưu ảnh
        // chạy trong container không gọi được localhost:3300; mẫu localhost dưới đây dùng khi chạy trên máy.
        remotePatterns: [
            {
                protocol: "http",
                hostname: "localhost",
                port: "3300",
                pathname: "/**",
            },
            {
                protocol: "http",
                hostname: "127.0.0.1",
                port: "3300",
                pathname: "/**",
            },
            {
                protocol: "https",
                hostname: "cdn.hstatic.net",
                pathname: "/**",
            },
            {
                protocol: "https",
                hostname: "product.hstatic.net",
                pathname: "/**",
            },
            {
                protocol: "https",
                hostname: "lamthaocosmetics.vn",
                pathname: "/**",
            },
            {
                protocol: "https",
                hostname: "media.hcdn.vn",
                pathname: "/**",
            },
            {
                protocol: "https",
                hostname: "i.pravatar.cc",
                pathname: "/**",
            },
        ],
    },
};

export default nextConfig;
