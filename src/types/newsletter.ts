export type NewsletterStatus = "subscribed" | "unsubscribed";

export interface NewsletterSubscriber {
  id: string;
  email: string;
  emailLowercase: string;
  subscribedAt: string;
  status: NewsletterStatus;
  consent: {
    accepted: true;
    text: string;
    acceptedAt: string;
  };
}

export interface NewsletterSubscriptionInput {
  email: string;
  consent: boolean;
}
