"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function AdminSessionFallback() {
    const router = useRouter();

    // Phiên có thể vừa được AuthHydrator làm mới sau lần kiểm tra phía server.
    useEffect(() => {
        router.refresh();
    }, [router]);

    return (
        <main className="mx-auto max-w-5xl px-4 py-8">
            <h1 className="text-xl font-semibold">Đang xác minh quyền truy cập</h1>
            <button type="button" className="mt-3 font-semibold text-[#B14063] underline" onClick={() => router.refresh()}>
                Thử lại
            </button>
        </main>
    );
}
