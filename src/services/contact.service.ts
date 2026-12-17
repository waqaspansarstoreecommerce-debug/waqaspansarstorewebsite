import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { getFirebaseAdminApp } from "@/lib/firebase/admin";
import type { ContactSubmission } from "@/types/contact";

export const contactService = Object.freeze({
  submit: async (input: ContactSubmission) => {
    const firestore = getFirestore(getFirebaseAdminApp());

    const document = await firestore.collection("contactMessages").add({
      fullName: input.fullName,
      email: input.email,
      phone: input.phone,
      subject: input.subject,
      message: input.message,
      status: "new",
      emailDeliveryRequested: false,
      submittedAt: Timestamp.now(),
    });

    return { id: document.id };
  },
});
