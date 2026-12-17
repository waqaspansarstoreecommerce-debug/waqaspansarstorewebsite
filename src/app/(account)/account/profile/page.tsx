import type { Metadata } from "next";
import { ProfileForm } from "@/components/account/profile-form";

export const metadata: Metadata = {
  title: "Profile Settings",
  description: "Manage your WAQAS PANSAR STORE customer profile.",
};

export default function ProfilePage() {
  return (
    <div>
      <p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">Account</p>
      <h1 className="mt-2 text-3xl font-bold text-forest">Profile Settings</h1>
      <p className="mt-3 mb-6 text-sm text-muted">Manage your permitted customer profile details.</p>
      <ProfileForm />
    </div>
  );
}
