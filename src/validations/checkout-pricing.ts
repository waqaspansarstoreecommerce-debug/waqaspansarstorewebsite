export function calculateDeliveryCharge(
  subtotalAfterDiscount: number,
  deliveryCharge: number,
  freeShippingMinimum: number | null,
): number {
  const charge = Number.isFinite(deliveryCharge) && deliveryCharge >= 0 ? deliveryCharge : 0;
  const freeMinimum = typeof freeShippingMinimum === "number" &&
    Number.isFinite(freeShippingMinimum) &&
    freeShippingMinimum >= 0
    ? freeShippingMinimum
    : null;

  if (freeMinimum !== null && Number.isFinite(subtotalAfterDiscount) && subtotalAfterDiscount >= freeMinimum) {
    return 0;
  }

  return Math.round(charge * 100) / 100;
}

export function calculatePayableTotal(subtotal: number, discount: number, deliveryCharge: number): number {
  const safeSubtotal = Number.isFinite(subtotal) && subtotal >= 0 ? subtotal : 0;
  const safeDiscount = Number.isFinite(discount) && discount >= 0 ? Math.min(discount, safeSubtotal) : 0;
  const safeDeliveryCharge = Number.isFinite(deliveryCharge) && deliveryCharge >= 0 ? deliveryCharge : 0;

  return Math.round((safeSubtotal - safeDiscount + safeDeliveryCharge) * 100) / 100;
}
