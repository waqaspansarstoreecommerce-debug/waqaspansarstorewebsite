import type { CheckoutAddress, CheckoutCustomer, CheckoutSubmission } from "@/types/checkout";

export interface CheckoutValidationResult {
  success: boolean;
  fields?: Record<string, string[]>;
  value?: CheckoutSubmission;
}

const PAKISTANI_PHONE = /^(?:\+92|0092|0)3(?:[0-9]{9}|[0-9-]{9,12})$/;

export function validatePakistaniPhone(value: string): boolean {
  const normalized = value.replace(/[\s()-]/g, "");
  return PAKISTANI_PHONE.test(normalized);
}

export function validateCheckout(
  customer: CheckoutCustomer,
  address: CheckoutAddress,
  items: CheckoutSubmission["items"],
  submissionId?: string,
): CheckoutValidationResult {
  const fields: Record<string, string[]> = {};

  const fullName = customer.fullName.trim();
  const email = customer.email.trim().toLowerCase();
  const phone = customer.phone.trim();
  const whatsapp = customer.whatsapp?.trim() ?? "";

  if (fullName.length < 2) fields.fullName = ["Full name is required."];
  if (fullName.length > 100) fields.fullName = ["Full name is too long."];

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    fields.email = ["Enter a valid email address."];
  }

  if (!phone) fields.phone = ["Phone number is required."];
  else if (!validatePakistaniPhone(phone)) fields.phone = ["Enter a valid Pakistani mobile number."];

  if (whatsapp && !validatePakistaniPhone(whatsapp)) {
    fields.whatsapp = ["Enter a valid Pakistani WhatsApp number."];
  }

  if (!address.province.trim()) fields.province = ["Province is required."];
  if (!address.city.trim()) fields.city = ["City is required."];
  if (!address.area.trim()) fields.area = ["Area or locality is required."];
  if (address.streetAddress.trim().length < 5) {
    fields.streetAddress = ["Street address is required."];
  }

  if (items.length === 0) fields.items = ["Your cart is empty."];
  if (submissionId !== undefined && !/^[A-Za-z0-9_-]{16,128}$/.test(submissionId)) {
    fields.submissionId = ["Invalid checkout submission identifier."];
  }

  const productSlugs = new Set<string>();
  for (const item of items) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.productSlug)) fields.items = ["One or more cart items are invalid."];
    if (productSlugs.has(item.productSlug)) fields.items = ["Cart items must contain each product only once."];
    productSlugs.add(item.productSlug);
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) {
      fields.items = ["Cart quantities must be whole numbers between 1 and 99."];
    }
  }

  if (Object.keys(fields).length > 0) return { success: false, fields };

  return {
    success: true,
    value: {
      customer: { fullName, email, phone, ...(whatsapp ? { whatsapp } : {}) },
      address: {
        province: address.province.trim(),
        city: address.city.trim(),
        area: address.area.trim(),
        streetAddress: address.streetAddress.trim(),
        buildingNumber: address.buildingNumber?.trim(),
        deliveryInstructions: address.deliveryInstructions?.trim(),
      },
      items,
    },
  };
}
