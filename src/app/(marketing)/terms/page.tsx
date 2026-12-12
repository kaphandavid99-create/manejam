import type { Metadata } from "next";
import { LegalPage, type LegalSection } from "@/components/marketing/legal-page";

export const metadata: Metadata = { title: "Terms of Service" };

const sections: LegalSection[] = [
  {
    id: "agreement",
    title: "Agreement to these terms",
    paragraphs: [
      "These Terms of Service (\"Terms\") govern your access to and use of Manejam, a platform that helps schools, businesses and organizations manage people, records, payments and operations. By creating an account or using the service, you agree to these Terms.",
      "If you use Manejam on behalf of an organization, you confirm that you are authorized to accept these Terms for that organization, and \"you\" refers to that organization.",
    ],
  },
  {
    id: "accounts",
    title: "Accounts and eligibility",
    paragraphs: [
      "You must provide accurate information when creating an account and keep your credentials confidential. You are responsible for all activity that happens under your account.",
      "You must be at least 18 years old, or the age of majority in your jurisdiction, to create an account. Organizations using Manejam for students or minors are responsible for obtaining any consents required by applicable law.",
    ],
  },
  {
    id: "subscriptions",
    title: "Subscriptions and billing",
    paragraphs: [
      "Manejam is offered on paid subscription plans. Fees, billing cycles and included features are described on the pricing page and may change with reasonable notice.",
      "Payments are processed through third-party providers, including mobile money services. You authorize us and our payment providers to charge your chosen payment method for subscription fees and any applicable taxes.",
      "Except where required by law, fees already paid are non-refundable. We may suspend access for unpaid balances after reasonable notice.",
    ],
  },
  {
    id: "acceptable-use",
    title: "Acceptable use",
    paragraphs: ["You agree not to:"],
    items: [
      "Use the service for anything unlawful, fraudulent or harmful.",
      "Upload content you do not have the right to use, or that infringes others' rights.",
      "Attempt to probe, disrupt or gain unauthorized access to the service or other users' data.",
      "Resell access to the service or share credentials in a way that circumvents plan limits.",
      "Use the service to send spam, harassment or malicious content.",
    ],
  },
  {
    id: "your-data",
    title: "Your data",
    paragraphs: [
      "You retain ownership of the data you enter into Manejam. You grant us a limited license to host, process and display that data solely to provide the service.",
      "You are responsible for the accuracy and legality of the data you submit, including student, customer and employee records. Back up critical records regularly.",
    ],
  },
  {
    id: "ip",
    title: "Intellectual property",
    paragraphs: [
      "Manejam, including its software, design, branding and documentation, is owned by us and protected by intellectual property laws. These Terms do not grant you any rights to our trademarks or technology beyond the right to use the service as intended.",
    ],
  },
  {
    id: "availability",
    title: "Service availability",
    paragraphs: [
      "We work to keep Manejam available and reliable, but the service is provided \"as is\" and \"as available\". We may perform maintenance, update features, or discontinue parts of the service with reasonable notice where practical.",
    ],
  },
  {
    id: "liability",
    title: "Disclaimers and liability",
    paragraphs: [
      "To the maximum extent permitted by law, Manejam is provided without warranties of any kind, express or implied, including merchantability, fitness for a particular purpose and non-infringement.",
      "We are not liable for indirect, incidental or consequential damages, or for losses arising from data you submit, third-party services (such as payment providers), or misuse of the service. Our total liability is limited to the fees you paid in the twelve months before the claim.",
    ],
  },
  {
    id: "termination",
    title: "Suspension and termination",
    paragraphs: [
      "You may stop using Manejam at any time. We may suspend or terminate access if you breach these Terms, fail to pay, or if continued provision would create risk or legal exposure.",
      "On termination, your right to use the service ends. We may retain data as described in our Privacy Policy and for legal or accounting purposes.",
    ],
  },
  {
    id: "changes",
    title: "Changes to these terms",
    paragraphs: [
      "We may update these Terms from time to time. If changes are material, we will notify you through the service or by email before they take effect. Continued use after the effective date means you accept the updated Terms.",
    ],
  },
  {
    id: "contact",
    title: "Contact",
    paragraphs: [
      "Questions about these Terms can be sent through the Help center in your dashboard.",
    ],
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      eyebrow="Legal"
      title="Terms of Service"
      intro="The agreement between you and Manejam that governs your use of the platform. Please read it carefully — it covers accounts, billing, acceptable use and your data."
      sections={sections}
      updatedAt="December 7, 2026"
    />
  );
}
