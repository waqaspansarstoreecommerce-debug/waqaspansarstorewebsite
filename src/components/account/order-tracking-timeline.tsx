import type { OrderStatus, OrderTrackingEvent } from "@/types/order";

const timelineStatuses: Array<{ status: OrderStatus; label: string }> = [
  { status: "pending", label: "Pending" },
  { status: "confirmed", label: "Confirmed" },
  { status: "processing", label: "Processing" },
  { status: "shipped", label: "Shipped" },
  { status: "out-for-delivery", label: "Out for Delivery" },
  { status: "delivered", label: "Delivered" },
];

export function OrderTrackingTimeline({
  currentStatus,
  events,
}: Readonly<{ currentStatus: OrderStatus | null; events: OrderTrackingEvent[] }>) {
  if (currentStatus === "cancelled") {
    return (
      <div className="rounded-xl border border-sage-light bg-cream p-6">
        <p className="text-sm font-bold capitalize text-[var(--brand-danger)]">{currentStatus}</p>
        <p className="mt-2 text-sm leading-7 text-muted">This order is cancelled or has a failed status according to the saved order record.</p>
      </div>
    );
  }

  if (events.length === 0) {
    return (
      <div className="rounded-xl border border-sage-light bg-cream px-6 py-10 text-center">
        <p className="text-sm leading-7 text-muted">No tracking updates are available for this order yet.</p>
      </div>
    );
  }

  const currentIndex = currentStatus
    ? timelineStatuses.findIndex((item) => item.status === currentStatus)
    : -1;

  return (
    <ol className="grid gap-0">
      {timelineStatuses.map((step, index) => {
        const reached = currentIndex >= index;
        const savedEvent = events.find((event) => event.status === step.status);

        return (
          <li key={step.status} className="grid grid-cols-[36px_1fr] gap-3">
            <div className="flex flex-col items-center">
              <span className={`grid h-8 w-8 place-items-center rounded-full border text-xs font-bold ${reached ? "border-forest bg-forest text-white" : "border-sage bg-white text-muted"}`} aria-hidden="true">
                {reached ? "✓" : index + 1}
              </span>
              {index < timelineStatuses.length - 1 ? <span className={`h-16 w-px ${reached ? "bg-forest" : "bg-sage-light"}`} /> : null}
            </div>
            <div className="pb-7">
              <p className="font-bold text-charcoal">{step.label}</p>
              {savedEvent ? (
                <>
                  <p className="mt-1 text-sm leading-6 text-muted">{savedEvent.description}</p>
                  {savedEvent.timestamp ? <time className="mt-1 block text-xs text-muted" dateTime={savedEvent.timestamp}>{savedEvent.timestamp}</time> : null}
                </>
              ) : (
                <p className="mt-1 text-xs text-muted">No saved update</p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
