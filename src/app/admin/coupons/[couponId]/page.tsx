import { AdminCouponForm } from "@/components/admin/admin-coupon-form";

export default async function AdminCouponDetailPage({ params }: { params: Promise<{ couponId: string }> }) {
  const { couponId } = await params;
  return <AdminCouponForm couponId={couponId} />;
}
