import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { LEGAL } from "@/lib/legal";
import SafeAreaPage from "@/components/SafeAreaPage";

const SECTIONS = [
  {
    title: "1. Acceptance of Terms",
    body: [
      "Welcome to RaveUp (\u201cRaveUp,\u201d \u201cwe,\u201d \u201cour\u201d or \u201cus\u201d). RaveUp helps users discover electronic music events, find rave companions, join event crews, communicate with other users and access event-related information.",
      "By creating an account or using RaveUp, you agree to these Terms and Conditions. If you do not agree, do not use the service.",
    ],
  },
  {
    title: "2. Eligibility and Accounts",
    body: [
      "You must meet the minimum age requirements displayed for the app and comply with applicable laws and event age restrictions.",
      "You agree to provide accurate registration information, keep your login credentials secure and maintain only accounts permitted by our policies. You are responsible for activity conducted through your account, subject to applicable law.",
      "Do not impersonate others, create fraudulent accounts, misrepresent your identity or attempt to access another user's account.",
      "All information you provide to RaveUp, including your email address, name, date of birth, profile details and any event or map information you submit, must be true, accurate, complete and lawful. Supplying false, stolen or illegal information is a breach of these Terms and may result in suspension or permanent termination of your account.",
    ],
  },
  {
    title: "3. Event Information",
    body: [
      "RaveUp displays events sourced from event providers, venues, organizers, promoters and manually submitted listings.",
      "We aim to provide accurate event names, dates, locations, descriptions, maps and ticket links, but event details can change. Users should confirm important information with the organizer or official ticket seller before attending.",
      "RaveUp may correct, update, remove or expire listings, including after an event has ended.",
      "Unless explicitly stated otherwise, RaveUp is a discovery and social platform, not the event organizer, venue operator or ticket seller.",
    ],
  },
  {
    title: "4. Tickets and External Links",
    body: [
      "Ticket purchases may take place through third-party websites, including official ticket sellers.",
      "When you follow an external ticket link, the third party's terms, privacy policy, payment procedures, refund policies and customer support arrangements apply to that transaction.",
      "RaveUp does not guarantee ticket availability, event admission, ticket validity, pricing or refunds for purchases made through third parties.",
      "Some event listings may be sponsored or use affiliate links. Where applicable, RaveUp may receive payment or commission when users click a link or complete an eligible purchase. Such arrangements do not guarantee that an event is suitable for every user.",
    ],
  },
  {
    title: "5. Paid Event Listings and Promotions",
    body: [
      "RaveUp may accept payment from promoters, organizers or venues to publish, feature or promote event listings.",
      "Payment terms, promotional placement, duration, deliverables and any agreed refund or cancellation conditions should be confirmed separately in writing.",
      "Payment does not guarantee ticket sales, attendance, engagement or any particular commercial result.",
      "RaveUp may reject, suspend or remove misleading, unlawful, unsafe or unauthorized listings. Promoters must have the necessary rights and permissions to submit event details, posters, photographs, logos and maps.",
    ],
  },
  {
    title: "6. User Conduct",
    body: ["You agree not to:"],
    bullets: [
      "Harass, threaten, stalk, intimidate or discriminate against another person.",
      "Send unwanted, abusive, fraudulent or deceptive messages.",
      "Share another person's private information, images or location without appropriate permission.",
      "Impersonate another user or organizer.",
      "Upload illegal, harmful, hateful, sexually exploitative or infringing content.",
      "Use RaveUp to arrange unlawful activity or evade event security.",
      "Attempt to bypass account restrictions, reporting systems or security controls.",
      "Use bots, scrape data or disrupt the platform without authorization.",
    ],
    after: ["You must respect other users' boundaries, consent and personal safety."],
  },
  {
    title: "7. Crews, Chat and User Content",
    body: [
      "Users may create or join event crews, participate in chats and submit profile images or other content.",
      "You remain responsible for content you submit and must have the rights and permissions necessary to share it.",
      "You grant RaveUp a non-exclusive, worldwide, royalty-free licence to host, store, reproduce and display your submitted content as reasonably necessary to operate, maintain and promote the service, subject to our Privacy Policy and applicable law.",
      "You must not upload content that violates another person's rights or these Terms.",
      "RaveUp may remove content, restrict features or suspend accounts when reasonably necessary to enforce these Terms, protect users or comply with law.",
    ],
  },
  {
    title: "8. Reporting, Blocking and Moderation",
    body: [
      "Users may report inappropriate content or conduct and block other users through available app features.",
      "RaveUp may investigate reports and take proportionate action, including removing content, restricting crew access, suspending accounts or terminating accounts for serious or repeated violations.",
      "Reports will be assessed based on available information. We do not guarantee that every dispute can be independently verified or resolved.",
      "Do not submit knowingly false or malicious reports.",
    ],
  },
  {
    title: "9. Location Sharing and Personal Safety",
    body: [
      "Location sharing is optional and must be enabled through the relevant app permission or feature.",
      "Before sharing your location, check who can see it and what information is being shared. Disable sharing when you no longer want others to access your location.",
      "Do not use RaveUp to track, threaten or approach someone without their consent.",
      "RaveUp cannot guarantee another user's identity, intentions, behaviour or location accuracy. Meeting people through the app involves risks. Consider meeting in public places, informing someone you trust of your plans and arranging your own transportation.",
      "For emergencies, contact local emergency services.",
    ],
  },
  {
    title: "10. Event Maps and Directions",
    body: [
      "Maps, venue layouts, pins, entrances, facilities and directions are provided for informational purposes. Some maps may be incomplete, outdated or unavailable.",
      "Do not assume that a displayed indoor map is official or that every venue feature is verified unless expressly identified as such.",
      "Follow the venue's instructions, posted signs, staff directions and emergency procedures. Never enter restricted areas or rely solely on an app map during an emergency.",
    ],
  },
  {
    title: "11. Event Changes and Cancellations",
    body: [
      "Organizers and venues control their events and may change event times, locations, lineups, entry requirements or cancellation arrangements.",
      "RaveUp may update or remove affected listings but is not responsible for decisions made by independent organizers or venues.",
      "Ticket refunds, exchanges and cancellation remedies are subject to the applicable seller's policies and legal obligations. Nothing in these Terms removes rights that cannot legally be excluded.",
    ],
  },
  {
    title: "12. Privacy and Data",
    body: [
      "RaveUp handles personal information according to its separate Privacy Policy.",
      "Depending on the features you use, information may include account details, profile content, messages, reports, event activity and location-sharing information.",
      "We will explain relevant data practices, purposes, sharing, retention and available privacy choices in the Privacy Policy. Do not submit sensitive personal information in public profiles or crew chats unless you understand the risks.",
    ],
  },
  {
    title: "13. Intellectual Property",
    body: [
      "RaveUp and its original branding, design, software and materials are protected by applicable intellectual property laws.",
      "You may not copy, modify, distribute or commercially exploit RaveUp's protected materials without permission.",
      "Third-party event posters, logos, photographs, venue plans and other materials remain subject to their owners' rights. Their appearance in a listing does not necessarily mean RaveUp owns or endorses them.",
    ],
  },
  {
    title: "14. Suspension and Termination",
    body: [
      "You may stop using RaveUp and request account deletion through the available account controls or support contact.",
      "RaveUp may restrict or terminate access for violations of these Terms, security concerns, fraudulent activity, legal requirements or conduct that threatens users or the platform.",
      "Where appropriate and legally permitted, we may provide notice or an opportunity to address a violation.",
      "Account termination does not automatically remove information that must be retained lawfully or that remains necessary for legitimate operational, security or legal purposes.",
    ],
  },
  {
    title: "15. Service Availability",
    body: [
      "We may update, suspend or discontinue features to maintain or improve RaveUp.",
      "We do not guarantee uninterrupted availability, error-free operation, uninterrupted chat services, complete event coverage or the availability of any specific map or integration.",
      "Nothing in these Terms excludes liability where exclusion is prohibited by applicable law.",
    ],
  },
  {
    title: "16. Disclaimers and Liability",
    body: [
      "To the extent permitted by applicable law, RaveUp is provided on an \u201cas available\u201d basis.",
      "RaveUp is not responsible for the independent actions of users, promoters, venues or ticket sellers, or for event changes and third-party services outside our control.",
      "Nothing in these Terms excludes or limits liability, consumer rights or remedies that cannot lawfully be excluded or limited. Any other permitted limitation of liability must be interpreted only to the extent allowed by applicable law.",
    ],
  },
  {
    title: "17. Changes to These Terms",
    body: [
      "We may revise these Terms as RaveUp develops. We will publish the updated version with its effective date and provide additional notice where required.",
      "Where legally required, we will request renewed acceptance before users continue using affected features.",
    ],
  },
  {
    title: "18. Governing Law",
    body: [
      "These Terms are governed by the laws applicable in Ontario and the applicable federal laws of Canada, subject to mandatory consumer protection and other legal rights.",
      "Any dispute will be handled by a court or other body with lawful jurisdiction.",
    ],
  },
];

// The full Terms and Conditions, readable before signing up and from inside the
// app. It is the same text the acceptance gate points to.
export default function Terms() {
  return (
    <SafeAreaPage className="px-4">
    <div className="py-8 max-w-2xl mx-auto">
      <Link to="/" className="inline-flex items-center gap-1 text-sm text-primary mb-4">
        <ArrowLeft className="w-4 h-4" />
        Back
      </Link>

      <h1 className="font-heading text-2xl font-bold">RAVEUP — Terms and Conditions</h1>
      <p className="text-xs text-muted-foreground mt-1">Effective date: 21 October 2026</p>
      <p className="text-sm text-muted-foreground mt-3">
        These Terms apply together with the{" "}
        <Link to="/privacy" className="text-primary font-medium hover:underline">
          Privacy Policy
        </Link>
        , which explains what personal information RAVEUP collects and how it is handled.
      </p>

      <div className="mt-6 space-y-6">
        {SECTIONS.map((section) => (
          <section key={section.title}>
            <h2 className="font-heading text-base font-bold mb-2">{section.title}</h2>
            {section.body?.map((paragraph) => (
              <p key={paragraph} className="text-sm text-muted-foreground leading-relaxed mb-2">
                {paragraph}
              </p>
            ))}
            {section.bullets && (
              <ul className="mb-2 space-y-1.5">
                {section.bullets.map((item) => (
                  <li key={item} className="text-sm text-muted-foreground leading-relaxed flex gap-2">
                    <span className="text-primary">•</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            )}
            {section.after?.map((paragraph) => (
              <p key={paragraph} className="text-sm text-muted-foreground leading-relaxed mb-2">
                {paragraph}
              </p>
            ))}
          </section>
        ))}
      </div>

      <p className="text-sm text-foreground leading-relaxed mt-6 pt-4 border-t border-border/50">
        By creating an account or using RaveUp, you acknowledge that you have read and agree to these Terms
        and Conditions.
      </p>

      <p className="text-sm text-muted-foreground leading-relaxed mt-3">
        {LEGAL.organization}, {LEGAL.address}. Questions, requests and complaints:{" "}
        <a href={`mailto:${LEGAL.contactEmail}`} className="text-primary font-medium hover:underline">
          {LEGAL.contactEmail}
        </a>
        .
      </p>
    </div>
    </SafeAreaPage>
  );
}