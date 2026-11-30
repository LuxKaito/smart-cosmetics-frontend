import type { ReactNode } from "react";
import ProtectedPage from "../../components/auth/ProtectedPage";

export default function AccountRootLayout({ children }: { children: ReactNode }) {
    return <ProtectedPage reason="account">{children}</ProtectedPage>;
}
