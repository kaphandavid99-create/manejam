import type { Metadata } from "next";
import { LegalPage, type LegalSection } from "@/components/marketing/legal-page";

export const metadata: Metadata = { title: "Privacy Policy" };

const sections: LegalSection[] = [
  {
    id: "overview",
    title: "Overview",
    paragraphs: [
      "This Privacy Policy explains what information Manejam collects, how we use it, and the choices you have. Manejam is designed for schools, businesses and organizations to manage their operations — much of the data in the platform belongs to you and your organization, and we act as a processor for that data on your behalf.",
    ],
  },
  {
    id: "data-we-collect",
    title: "Information we collect",
    items: [
      "Account information: your name, email address and organization details when you sign up.",
      "Usage data: pages visited, features used, device and browser information, collected through standard analytics and server logs.",
      "Payment information: billing details are handled by our payment providers; we receive transaction status and receipts, not full card or mobile money credentials.",
      "Content you submit: records, files, student or customer data, and messages you enter into the platform.",
      "Communications: messages you send us through support channels.",
    ],
  },
  {
    id: "how-we-use",
    title: "How we use information",
    items: [
      "To provide, operate and maintain the service.",
      "To process payments and manage subscriptions.",
      "To send transactional emails (receipts, password resets, invitations) and service notifications.",
      "To secure the platform, prevent fraud and abuse, and debug issues.",
      "To improve features and understand how the product is used, using aggregated or anonymized data where possible.",
    ],
  },
  {
    id: "sharing",
    title: "How we share information",
    paragraphs: [
      "We do not sell your personal information. We share data only as needed to run the service:",
    ],
    items: [
      "Payment providers (such as mobile money services) to complete transactions you initiate.",
      "Infrastructure and service providers that host, store or deliver the service under contract (for example cloud storage and email delivery services).",
      "Authorities when required by law, or to protect the rights and safety of Manejam, our users or the public.",
      "Business transfers, if Manejam is involved in a merger or acquisition, with notice to affected users.",
    ],
  },
  {
    id: "your-data",
    title: "Data you control",
    paragraphs: [
      "Organization administrators control the records stored in their workspace, including who can access them through role-based permissions. You can export or delete workspace data from the settings area where those features are available.",
      "If you are an individual whose data appears in a Manejam workspace (for example as a student or customer record), please contact that organization directly — they are the data controller for that information.",
    ],
  },
  {
    id: "cookies",
    title: "Cookies and tracking",
    paragraphs: [
      "We use cookies and similar technologies to keep you signed in, remember preferences, and understand how the service is used. You can control cookies through your browser settings, though some features may not work without them.",
    ],
  },
  {
    id: "security",
    title: "Security",
    paragraphs: [
      "We use industry-standard safeguards including encrypted connections, hashed credentials and access controls. No system is perfectly secure, so please use strong passwords and keep your account credentials private.",
    ],
  },
  {
    id: "retention",
    title: "Data retention",
    paragraphs: [
      "We keep your information for as long as your account is active or as needed to provide the service. After an account is closed, we may retain certain data for legal, accounting or legitimate business purposes, after which it is deleted or anonymized.",
    ],
  },
  {
    id: "your-rights",
    title: "Your rights",
    paragraphs: [
      "Depending on your jurisdiction, you may have rights to access, correct, export or delete your personal information. Organization administrators can manage workspace data directly; individual users can contact us through the Help center to exercise their rights.",
    ],
  },
  {
    id: "children",
    title: "Children's privacy",
    paragraphs: [
      "Manejam is a business tool, not directed at children. Student records are entered by schools and other organizations, which are responsible for complying with applicable laws on minors' data.",
    ],
  },
  {
    id: "changes",
    title: "Changes to this policy",
    paragraphs: [
      "We may update this Privacy Policy from time to time. Material changes will be communicated through the service or by email. The \"Last updated\" date at the top reflects the current version.",
    ],
  },
  {
    id: "contact",
    title: "Contact",
    paragraphs: [
      "For privacy questions or requests, reach out through the Help center in your dashboard.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      eyebrow="Legal"
      title="Privacy Policy"
      intro="How Manejam collects, uses and protects your information — including the data your organization stores in the platform."
      sections={sections}
      updatedAt="December 7, 2026"
    />
  );
}
