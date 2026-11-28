import { CheckCircle2, Clock3, Truck, XCircle } from "lucide-react";
import {
    getOrderTimeline,
    type OrderTimelineStep,
    type TimelineOrder,
    type TimelineViewer,
} from "./orderStatus";

const formatDateTime = (value?: string) =>
    value
        ? new Intl.DateTimeFormat("vi-VN", {
              dateStyle: "medium",
              timeStyle: "short",
          }).format(new Date(value))
        : "";

function StepIcon({ step }: { step: OrderTimelineStep }) {
    const className = "h-6 w-6";
    if (step.state === "failed") return <XCircle className={className} aria-hidden="true" />;
    if (step.status === "SHIPPING") return <Truck className={className} aria-hidden="true" />;
    if (step.state === "current") return <Clock3 className={className} aria-hidden="true" />;
    return <CheckCircle2 className={className} aria-hidden="true" />;
}

// Lịch sử trạng thái thật của đơn (statusHistory từ backend), không suy đoán các bước chưa xảy ra.
export default function OrderStatusTimeline({
    order,
    viewer = "customer",
    title = "Theo dõi đơn hàng",
}: {
    order: TimelineOrder;
    viewer?: TimelineViewer;
    title?: string;
}) {
    const steps = getOrderTimeline(order, viewer);

    return (
        <section>
            <h2 className="text-lg font-bold">{title}</h2>
            <ol className="mt-5">
                {steps.map((step, index) => {
                    const isLast = index === steps.length - 1;
                    const tone = step.state === "failed" ? "text-rose-600" : "text-[#F06C96]";
                    const meta = [formatDateTime(step.at), step.actor].filter(Boolean).join(" · ");
                    return (
                        <li key={step.key} className="relative flex gap-3 pb-5 last:pb-0">
                            {!isLast ? (
                                <span
                                    className="absolute left-3 top-7 h-[calc(100%-1.75rem)] w-px bg-[#FFD4E1]"
                                    aria-hidden="true"
                                />
                            ) : null}
                            <span className={`relative z-10 bg-white ${tone}`}>
                                <StepIcon step={step} />
                            </span>
                            <div className="min-w-0">
                                <p className="text-sm font-semibold text-[#2B1B24]">
                                    {step.label}
                                    {step.state === "current" ? (
                                        <span className="ml-2 text-xs font-medium text-[#7A6A70]">(hiện tại)</span>
                                    ) : null}
                                </p>
                                {meta ? <p className="mt-0.5 text-xs text-[#7A6A70]">{meta}</p> : null}
                                {step.reason ? (
                                    <p className="mt-1 text-sm text-[#5F5056]">
                                        {step.status === "CANCELLED" ? "Lý do" : "Ghi chú"}: {step.reason}
                                    </p>
                                ) : null}
                            </div>
                        </li>
                    );
                })}
            </ol>
        </section>
    );
}
