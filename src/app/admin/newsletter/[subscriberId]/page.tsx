import { AdminNewsletterDetail } from "@/components/admin/admin-newsletter-detail";

export default async function AdminNewsletterDetailPage({ params }: { params: Promise<{ subscriberId: string }> }) {
  const { subscriberId } = await params;
  return <AdminNewsletterDetail subscriberId={subscriberId} />;
}
