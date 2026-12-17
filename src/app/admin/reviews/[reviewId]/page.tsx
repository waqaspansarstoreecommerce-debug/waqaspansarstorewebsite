import { AdminReviewDetail } from "@/components/admin/admin-review-detail";

export default async function AdminReviewDetailPage({ params }: { params: Promise<{ reviewId: string }> }) {
  const { reviewId } = await params;
  return <AdminReviewDetail reviewId={reviewId} />;
}
