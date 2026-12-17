"use client";

import Link from "next/link";
import type { Order } from "@/types/order";

interface OrderConfirmationViewProps {
  order: Order | null;
  reason?: "invalid" | "not-configured" | "unauthorized";
}

function formatPKR(amount: number) {
  return `PKR ${amount.toLocaleString("en-PK")}`;
}

export function OrderConfirmationView({ order, reason = "not-configured" }: Readonly<OrderConfirmationViewProps>) {
  if (!order) {
    const messages = {
      invalid: "This order link is invalid or incomplete.",
      unauthorized: "This order is private and unavailable to unauthorized visitors.",
      "not-configured": "Order confirmation is not connected yet. No order was created or confirmed.",
    };

    return (
      <section className="mx-auto max-w-2xl rounded-xl border border-sage-light bg-cream px-6 py-12 text-center">
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">Order Status</p>
        <h1 className="mt-3 text-3xl font-bold text-forest">Order Confirmation Unavailable</h1>
        <p className="mt-4 text-sm leading-7 text-muted">{messages[reason]}</p>
        <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href="/shop" className="inline-flex h-12 items-center justify-center rounded-lg bg-forest px-6 text-sm font-bold text-white">Continue Shopping</Link>
          <Link href="/" className="inline-flex h-12 items-center justify-center rounded-lg border border-forest px-6 text-sm font-bold text-forest">Return to Homepage</Link>
          <Link href="/contact" className="inline-flex h-12 items-center justify-center rounded-lg border border-sage px-6 text-sm font-bold text-forest">Contact Support</Link>
        </div>
      </section>
    );
  }

  return (
    <div>
      <header className="rounded-xl bg-cream px-5 py-10 text-center sm:px-8">
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">Order Confirmed</p>
        <h1 className="mt-3 text-4xl font-bold text-forest">Thank You for Your Order!</h1>
        <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-muted">The server has confirmed this order. Your order details are shown below.</p>
        <p className="mx-auto mt-3 max-w-xl text-sm font-semibold leading-7 text-forest">Thank you for your order. Our team will contact you to confirm your order before dispatch.</p>
      </header>

      <section className="mt-8 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div>
          <div className="grid gap-4 rounded-xl border border-sage-light bg-white p-5 sm:grid-cols-2">
            <div><p className="text-xs font-bold uppercase text-muted">Order Number</p><p className="mt-1 font-bold text-forest">{order.orderNumber}</p></div>
            <div><p className="text-xs font-bold uppercase text-muted">Order Date</p><time className="mt-1 block font-semibold text-charcoal" dateTime={order.createdAt}>{order.createdAt}</time></div>
            <div><p className="text-xs font-bold uppercase text-muted">Order Status</p><p className="mt-1 font-semibold capitalize text-charcoal">{order.status}</p></div>
            {order.customerName ? <div><p className="text-xs font-bold uppercase text-muted">Customer</p><p className="mt-1 font-semibold text-charcoal">{order.customerName}</p></div> : null}
            {order.paymentStatus ? <div><p className="text-xs font-bold uppercase text-muted">Payment Status</p><p className="mt-1 font-semibold capitalize text-charcoal">{order.paymentStatus.replace("-", " ")}</p></div> : null}
          </div>

          <div className="mt-6 grid gap-4">
            {order.lines.map((line) => (
              <article key={`${line.productId}-${line.productSlug}`} className="flex gap-4 rounded-xl border border-sage-light bg-white p-4">
                <div className="h-20 w-20 shrink-0 rounded-lg bg-cream" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-charcoal">{line.name}</p>
                  <p className="mt-1 text-xs text-muted">Quantity: {line.quantity}</p>
                  <p className="mt-2 text-sm text-muted">Unit: {formatPKR(line.unitPrice)}</p>
                  <p className="mt-1 font-bold text-forest">Subtotal: {formatPKR(line.subtotal)}</p>
                </div>
              </article>
            ))}
          </div>
        </div>

        <aside className="h-fit rounded-xl border border-sage-light bg-cream p-5">
          <h2 className="text-xl font-bold text-forest">Delivery Address</h2>
          <address className="mt-4 not-italic text-sm leading-7 text-muted">
            {order.deliveryAddress.buildingNumber ? <p>{order.deliveryAddress.buildingNumber}</p> : null}
            <p>{order.deliveryAddress.streetAddress}</p>
            <p>{order.deliveryAddress.area}, {order.deliveryAddress.city}</p>
            <p>{order.deliveryAddress.province}</p>
            {order.deliveryAddress.deliveryInstructions ? <p className="mt-3">Instructions: {order.deliveryAddress.deliveryInstructions}</p> : null}
          </address>

          <div className="mt-5 border-t border-sage-light pt-4">
            <div className="flex justify-between text-sm"><span>Subtotal</span><strong>{formatPKR(order.subtotal)}</strong></div>
            {order.discount > 0 ? <div className="mt-2 flex justify-between text-sm text-forest"><span>Discount</span><strong>-{formatPKR(order.discount)}</strong></div> : null}
            {order.deliveryCharge !== undefined ? <div className="flex justify-between text-sm"><span>Delivery</span><strong>{formatPKR(order.deliveryCharge)}</strong></div> : null}
            <div className="mt-3 flex justify-between text-lg"><span className="font-semibold">Total</span><strong className="text-forest">{formatPKR(order.total)}</strong></div>
            <p className="mt-1 text-xs text-muted">{order.currency}</p>
            <p className="mt-3 text-sm"><span className="text-muted">Payment Method:</span> <strong>Cash on Delivery (COD)</strong></p>
            <p className="mt-1 text-sm"><span className="text-muted">Payment Status:</span> <strong>{order.paymentStatus}</strong></p>
          </div>

          <div className="mt-5 grid gap-2">
            <Link href="/shop" className="inline-flex h-11 items-center justify-center rounded-lg bg-forest text-sm font-bold text-white">Continue Shopping</Link>
            <Link href="/" className="inline-flex h-11 items-center justify-center rounded-lg border border-forest text-sm font-bold text-forest">Return to Homepage</Link>
            <Link href="/contact" className="inline-flex h-11 items-center justify-center rounded-lg border border-sage text-sm font-bold text-forest">Contact Support</Link>
            <button type="button" onClick={() => window.print()} className="h-11 rounded-lg border border-sage text-sm font-bold text-forest">Print Order Details</button>
          </div>
        </aside>
      </section>
    </div>
  );
}
