import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { ADMIN_NAVIGATION } from "../src/components/admin/admin-navigation.ts";
import { confirmMediaAssetDeletion } from "../src/lib/media-confirmation.ts";
import { getCodCollectionRejection, createCodPaymentCollectionAuditEvent } from "../src/validations/cod-payment.ts";
import { validateCategoryInput } from "../src/validations/category.ts";
import { validateCoupon } from "../src/validations/coupon.ts";
import { validateProductInput } from "../src/validations/product.ts";

test("COD collection rejects every ineligible state and permits only delivered COD orders", () => {
  const deliveredCodOrder = { paymentMethod: "cod", status: "delivered", paymentStatus: "pending" };

  assert.equal(getCodCollectionRejection(deliveredCodOrder, true, false), null);
  assert.equal(getCodCollectionRejection(deliveredCodOrder, false, false), "cash-not-confirmed");
  assert.equal(getCodCollectionRejection({ ...deliveredCodOrder, paymentMethod: "card" }, true, false), "invalid-payment-method");
  assert.equal(getCodCollectionRejection({ ...deliveredCodOrder, status: "cancelled" }, true, false), "cancelled-order");
  assert.equal(getCodCollectionRejection({ ...deliveredCodOrder, status: "processing" }, true, false), "order-not-delivered");
  assert.equal(getCodCollectionRejection({ ...deliveredCodOrder, paymentStatus: "paid" }, true, false), "already-paid");
  assert.equal(getCodCollectionRejection({ ...deliveredCodOrder, paymentStatus: undefined }, true, false), "invalid-payment-status");
  assert.equal(getCodCollectionRejection(deliveredCodOrder, true, true), "already-paid");
});

test("COD collection audit event records admin, order, timestamp, and payment method", () => {
  const timestamp = new Date("2030-01-01T00:00:00.000Z");
  assert.deepEqual(createCodPaymentCollectionAuditEvent({
    orderId: "order-test",
    adminId: "admin-test",
    timestamp,
    amount: 125,
  }), {
    orderId: "order-test",
    eventType: "cod-cash-collected",
    paymentMethod: "cod",
    status: "paid",
    amount: 125,
    adminId: "admin-test",
    timestamp,
  });
});

test("product validation rejects missing required fields and invalid price or stock values", () => {
  const invalid = validateProductInput({
    name: "",
    slug: "Bad Slug",
    sku: "",
    categoryId: "",
    regularPrice: 100,
    salePrice: 110,
    inventoryTracked: true,
    stockQuantity: -1,
    lowStockThreshold: 1.5,
    status: "draft",
  });
  assert.equal(invalid.success, false);
  for (const field of ["name", "slug", "sku", "categoryId", "salePrice", "stockQuantity", "lowStockThreshold"]) {
    assert.ok(invalid.fields?.[field], `expected validation error for ${field}`);
  }
  const missingPrice = validateProductInput({
    name: "Herbal Oil",
    slug: "herbal-oil",
    sku: "HO-001",
    categoryId: "category-test",
    status: "draft",
  });
  assert.ok(missingPrice.fields?.regularPrice);
});

test("product validation accepts valid create/edit values", () => {
  const valid = validateProductInput({
    name: "Herbal Oil",
    slug: "herbal-oil",
    sku: "HO-001",
    categoryId: "category-test",
    regularPrice: 100,
    salePrice: 85,
    stockQuantity: 4,
    inventoryTracked: true,
    lowStockThreshold: 1,
    status: "draft",
    variants: [{ name: "Small", price: 50 }],
  });
  assert.equal(valid.success, true);
});

test("category validation requires name and slug and rejects invalid display order", () => {
  const invalid = validateCategoryInput({ name: "", slug: "Not Valid", status: "active", displayOrder: -1 });
  assert.equal(invalid.success, false);
  assert.ok(invalid.fields?.name);
  assert.ok(invalid.fields?.slug);
  assert.ok(invalid.fields?.displayOrder);

  assert.equal(validateCategoryInput({
    name: "Herbal Care",
    slug: "herbal-care",
    status: "active",
    displayOrder: 0,
  }).success, true);
});

test("coupon validation enforces discounts, limits, and date order", () => {
  const validCoupon = {
    code: "SAVE15",
    discountType: "percentage",
    discountValue: 15,
    minimumOrderAmount: 0,
    maximumDiscountAmount: 500,
    startDate: "2030-01-01T00:00",
    expiryDate: "2030-02-01T00:00",
    usageLimit: 10,
    perCustomerUsageLimit: 1,
    status: "draft",
    applicableProductIds: [],
    applicableCategoryIds: [],
  };
  assert.equal(validateCoupon(validCoupon).success, true);
  assert.ok(validateCoupon({ ...validCoupon, discountValue: 101 }).fields.discountValue);
  assert.ok(validateCoupon({ ...validCoupon, expiryDate: validCoupon.startDate }).fields.expiryDate);
  assert.ok(validateCoupon({ ...validCoupon, usageLimit: 1.5 }).fields.usageLimit);
});

test("campaign indexes cover unfiltered and combined status/type ordering queries", () => {
  const config = JSON.parse(readFileSync("firestore.indexes.json", "utf8"));
  const campaignIndexes = config.indexes.filter((index) => index.collectionGroup === "promotionalCampaigns");
  const signatures = campaignIndexes.map((index) => index.fields.map((field) => `${field.fieldPath}:${field.order}`).join(","));
  const bannerSignatures = config.indexes
    .filter((index) => index.collectionGroup === "promotionalBanners")
    .map((index) => index.fields.map((field) => `${field.fieldPath}:${field.order}`).join(","));

  assert.ok(signatures.includes("priority:DESCENDING,createdAt:DESCENDING"));
  assert.ok(signatures.includes("status:ASCENDING,campaignType:ASCENDING,priority:DESCENDING,createdAt:DESCENDING"));
  assert.equal(new Set(signatures).size, signatures.length);
  assert.ok(bannerSignatures.includes("status:ASCENDING,displayOrder:ASCENDING,createdAt:DESCENDING"));
  assert.ok(bannerSignatures.includes("displayOrder:ASCENDING,createdAt:DESCENDING,__name__:DESCENDING"));
});

test("Products, Categories, and Orders navigation points to enabled pages", () => {
  for (const href of ["/admin/products", "/admin/categories", "/admin/orders"]) {
    assert.equal(ADMIN_NAVIGATION.find((item) => item.href === href)?.implemented, true);
  }
});

test("media deletion cancellation makes no request and confirmation includes the asset name", async () => {
  let deleteCalls = 0;
  let confirmationMessage = "";
  const cancelled = await confirmMediaAssetDeletion(
    "asset.jpg",
    (message) => { confirmationMessage = message; return false; },
    async () => { deleteCalls += 1; },
  );
  assert.equal(cancelled, false);
  assert.equal(confirmationMessage, "Delete asset.jpg?");
  assert.equal(deleteCalls, 0);

  const confirmed = await confirmMediaAssetDeletion(
    "asset.jpg",
    () => true,
    async () => { deleteCalls += 1; },
  );
  assert.equal(confirmed, true);
  assert.equal(deleteCalls, 1);
});
