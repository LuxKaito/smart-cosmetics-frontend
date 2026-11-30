import type { ReactNode } from "react";
import ProtectedPage from "../../components/auth/ProtectedPage";

export default function CheckoutLayout({ children }: { children: ReactNode }) {
    return <ProtectedPage reason="checkout">{children}</ProtectedPage>;
}
