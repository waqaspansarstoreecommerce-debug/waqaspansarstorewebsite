export interface AdminDashboardLowStockProduct {
  id: string;
  name: string;
  sku: string | null;
  stockQuantity: number;
  lowStockThreshold: number;
}

export interface AdminDashboardRecentOrder {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  total: number | null;
  createdAt: string | null;
}

export interface AdminDashboardActivity {
  id: string;
  type: string;
  productName: string | null;
  quantityDifference: number | null;
  reason: string | null;
  timestamp: string | null;
}

export interface AdminDashboardData {
  totalProducts: number;
  totalOrders: number;
  totalCustomers: number;
  pendingOrders: number;
  lowStockProductCount: number;
  lowStockProducts: AdminDashboardLowStockProduct[];
  recentOrders: AdminDashboardRecentOrder[];
  recentActivity: AdminDashboardActivity[];
}
