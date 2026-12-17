export interface CheckoutCustomer {
  fullName: string;
  email: string;
  phone: string;
  whatsapp?: string;
}

export interface CheckoutAddress {
  province: string;
  city: string;
  area: string;
  streetAddress: string;
  buildingNumber?: string;
  deliveryInstructions?: string;
}

export interface CheckoutSubmission {
  customer: CheckoutCustomer;
  address: CheckoutAddress;
  items: Array<{ productSlug: string; quantity: number }>;
  submissionId?: string;
  paymentMethod?: "cod";
}

export interface CheckoutFieldErrors {
  [fieldName: string]: string[];
}
