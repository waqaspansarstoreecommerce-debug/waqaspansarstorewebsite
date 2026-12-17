import { AdminCancellationDetail } from "@/components/admin/admin-cancellation-detail";

export default async function AdminCancellationDetailPage({
  params,
}: {
  params: Promise<{ requestId: string }>;
}) {
  const { requestId } = await params;
  return <AdminCancellationDetail requestId={requestId} />;
}
