import type { ReactNode } from "react";
import ProtectedPage from "../../../components/auth/ProtectedPage";

export default function AppointmentDetailLayout({ children }: { children: ReactNode }) {
    return <ProtectedPage reason="appointmentHistory">{children}</ProtectedPage>;
}
