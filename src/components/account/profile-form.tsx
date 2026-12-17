"use client";

import { useEffect, useState, type FormEvent } from "react";
import { updateProfile } from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { useAuth } from "@/context/auth-context";
import { firestore } from "@/lib/firebase/firebase";

export function ProfileForm() {
  const { user } = useAuth();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!user) return;

    queueMicrotask(async () => {
      try {
        const snapshot = await getDoc(doc(firestore, "customers", user.uid));
        if (snapshot.exists()) {
          const data = snapshot.data();
          setFullName(typeof data.fullName === "string" ? data.fullName : user.displayName || "");
          setPhone(typeof data.phone === "string" ? data.phone : "");
          setWhatsapp(typeof data.whatsapp === "string" ? data.whatsapp : "");
        } else {
          setFullName(user.displayName || "");
        }
      } catch {
        setMessage("Profile information could not be loaded.");
      } finally {
        setLoadingProfile(false);
      }
    });
  }, [user]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;

    if (fullName.trim().length < 2) {
      setStatus("error");
      setMessage("Full name is required.");
      return;
    }

    setStatus("loading");
    setMessage("");

    try {
      await updateProfile(user, { displayName: fullName.trim() });
      await setDoc(
        doc(firestore, "customers", user.uid),
        {
          uid: user.uid,
          fullName: fullName.trim(),
          email: user.email,
          phone: phone.trim() || null,
          whatsapp: whatsapp.trim() || null,
          role: "customer",
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );

      setStatus("success");
      setMessage("Profile updated successfully.");
    } catch {
      setStatus("error");
      setMessage("Unable to update profile. Please try again.");
    }
  }

  if (loadingProfile) return <p className="text-sm text-muted" role="status">Loading profile...</p>;

  const inputClass = "h-12 w-full rounded-lg border border-sage bg-white px-4 text-sm";

  return (
    <form onSubmit={handleSubmit} noValidate className="rounded-xl border border-sage-light bg-white p-5 sm:p-7">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="profile-name" className="mb-2 block text-sm font-semibold">Full Name *</label>
          <input id="profile-name" value={fullName} onChange={(event) => setFullName(event.target.value)} className={inputClass} />
        </div>
        <div>
          <label htmlFor="profile-email" className="mb-2 block text-sm font-semibold">Email Address</label>
          <input id="profile-email" value={user?.email || ""} readOnly className={`${inputClass} bg-cream`} />
        </div>
        <div>
          <label htmlFor="profile-phone" className="mb-2 block text-sm font-semibold">Phone Number</label>
          <input id="profile-phone" value={phone} onChange={(event) => setPhone(event.target.value)} className={inputClass} />
        </div>
        <div>
          <label htmlFor="profile-whatsapp" className="mb-2 block text-sm font-semibold">WhatsApp Number <span className="text-muted">(optional)</span></label>
          <input id="profile-whatsapp" value={whatsapp} onChange={(event) => setWhatsapp(event.target.value)} className={inputClass} />
        </div>
      </div>

      <button type="submit" disabled={status === "loading"} className="mt-5 h-12 rounded-lg bg-forest px-6 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60">
        {status === "loading" ? "Saving..." : "Save Profile"}
      </button>
      <p role="status" aria-live="polite" className={`mt-4 text-sm font-semibold ${status === "error" ? "text-[var(--brand-danger)]" : "text-forest"}`}>{message}</p>
    </form>
  );
}
