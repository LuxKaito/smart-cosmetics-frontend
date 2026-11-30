import type { ReactNode } from "react";
import ProtectedPage from "../../components/auth/ProtectedPage";

export default function FavoritesLayout({ children }: { children: ReactNode }) {
    return <ProtectedPage reason="favorites">{children}</ProtectedPage>;
}
