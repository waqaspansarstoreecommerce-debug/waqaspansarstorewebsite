import { AdminMessageDetail } from "@/components/admin/admin-message-detail";

export default async function AdminMessageDetailPage({ params }: { params: Promise<{ messageId: string }> }) {
  const { messageId } = await params;
  return <AdminMessageDetail messageId={messageId} />;
}
