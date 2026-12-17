import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateDeliveryCharge, calculatePayableTotal } from "../src/validations/checkout-pricing.ts";
import { calculateCouponDiscount } from "../src/validations/coupon-pricing.ts";
import { validateCheckout } from "../src/validations/checkout.ts";

test("delivery charges respect configured fees and free-shipping thresholds", () => {
  assert.equal(calculateDeliveryCharge(499, 125.5, 500), 125.5);
  assert.equal(calculateDeliveryCharge(500, 125.5, 500), 0);
  assert.equal(calculateDeliveryCharge(10, -5, null), 0);
  assert.equal(calculateDeliveryCharge(10, 125, Number.NaN), 125);
});

test("payable totals use subtotal minus capped discount plus delivery", () => {
  assert.equal(calculatePayableTotal(1000, 100, 125), 1025);
  assert.equal(calculatePayableTotal(100, 150, 25), 25);
  assert.equal(calculatePayableTotal(Number.NaN, 10, Number.NaN), 0);
});

test("coupon discounts are capped by eligible subtotal and configured maximum", () => {
  assert.equal(calculateCouponDiscount({
    discountType: "percentage",
    discountValue: 25,
    maximumDiscountAmount: 50,
  }, 400), 50);
  assert.equal(calculateCouponDiscount({
    discountType: "fixed",
    discountValue: 500,
    maximumDiscountAmount: null,
  }, 300), 300);
});

test("checkout rejects duplicate products to keep stock validation consistent", () => {
  const result = validateCheckout(
    { fullName: "Test Customer", email: "", phone: "03001234567" },
    { province: "Sindh", city: "Karachi", area: "Landhi", streetAddress: "Test Street 12" },
    [
      { productSlug: "herbal-oil", quantity: 1 },
      { productSlug: "herbal-oil", quantity: 2 },
    ],
  );
  assert.equal(result.success, false);
  assert.match(result.fields?.items?.[0] ?? "", /each product only once/);
});
