export type OrderStatus =
  | "pending"
  | "confirmed"
  | "processing"
  | "shipped"
  | "out-for-delivery"
  | "delivered"
  | "cancelled";

export type PaymentStatus = "pending" | "paid";
export type PaymentMethod = "cod";

export interface OrderLine {
  productId: string;
  productSlug: string;
  name: string;
  image?: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface OrderAddress {
  province: string;
  city: string;
  area: string;
  streetAddress: string;
  buildingNumber?: string;
  deliveryInstructions?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  createdAt: string;
  lines: OrderLine[];
  deliveryAddress: OrderAddress;
  subtotal: number;
  discount: number;
  deliveryCharge: number;
  total: number;
  currency: "PKR";
}

export interface OrderTrackingEvent {
  eventId: string;
  orderId: string;
  status: OrderStatus;
  description: string;
  timestamp: string;
  updatedBy: string;
}
