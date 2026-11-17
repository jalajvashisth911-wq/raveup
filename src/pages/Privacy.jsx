import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { LEGAL } from "@/lib/legal";
import SafeAreaPage from "@/components/SafeAreaPage";

const SECTIONS = [
  {
    title: "1. Who we are",
    body: [
      `RAVEUP ("RAVEUP", "we", "our", "us") is a social app for discovering electronic music events and finding people to go with. This Privacy Policy explains what personal information the app collects, why, who it is shared with, how long it is kept and what you can ask us to do with it.`,
      `Responsible organization: ${LEGAL.organization}, ${LEGAL.address}. Privacy and support contact: ${LEGAL.contactEmail}.`,
      "This policy applies to the RAVEUP web app and any installed version of it.",
    ],
  },
  {
    title: "2. Information you give us",
    bullets: [
      "Account details: your email address, and the first name we take from it. Your password is handled by our authentication provider and is never visible to us.",
      "Age: your date of birth, collected once to confirm you meet the 19+ door policy. We store the date so the check is not repeated on every device.",
      "Optional profile details: display name, bio, country, province, city, favourite genres, and the character avatar you pick.",
      "Optional contact number, if you choose to provide one.",
      "Content you create: crews (name, description, vibe), join requests, crew chat messages and images, map pins you drop for your crew, reports you file, and appeals you submit.",
      "Photos: a profile picture you upload. Pictures are stored privately and are only shown to other users if you switch visibility on.",
    ],
  },
  {
    title: "3. Information created as you use the app",
    bullets: [
      "Your crews and memberships, including which events they are for.",
      "Event activity: RSVPs, interested counts, events you open, and ticket-link clicks. Interested counts are stored as one record per account per event, so one person is never counted twice.",
      "Location, only while you are sharing it: when you turn on buddy location sharing inside a crew, your device's coordinates are stored with your crew so those members can see you on the map. Sharing stops when you turn it off or leave the crew.",
      "Safety records: reports and blocks involving you, moderation actions taken on your account, and any appeal you submit.",
      "Basic activity records used for admin reporting (for example, that an account signed in on a given day, or opened an event). These hold an account id, an action and an event id — not the contents of your messages.",
    ],
  },
  {
    title: "4. Location data",
    body: [
      "Location sharing is off until you enable it, and it is limited to the crew you enable it in. Your position is used to draw you on your crew's map and to power compass navigation between crew members. It is not used to build a history of where you have been, and it is not sold or shared outside your crew.",
      "Some map screens can also estimate distances from a position that never leaves your device.",
    ],
  },
  {
    title: "5. Why we use your information",
    bullets: [
      "To create and secure your account, and to confirm you meet the 19+ requirement.",
      "To run crews, chat, maps and compass features you ask for.",
      "To moderate conduct: review reports, apply warnings or suspensions, and handle appeals.",
      "To show relevant events and counts, and to keep event information accurate.",
      "To respond to support and privacy requests and to keep the service working and secure.",
      "To meet legal obligations and enforce our Terms and Conditions.",
    ],
    after: [
      "We rely on your consent for optional features (location sharing, profile photo visibility, optional profile fields), and on the reasonable purposes described above for operating the service you have signed up for. You can withdraw consent for an optional feature at any time by turning it off, and for everything else by deleting your account.",
    ],
  },
  {
    title: "6. Cookies and storage on your device",
    body: [
      "RAVEUP does not set advertising or tracking cookies, and it does not run third-party analytics or advertising scripts.",
      "The app does keep a small amount of information in your browser's local storage: whether you accepted the Terms on this device, the email and date of birth you typed before an account existed, the last known crew positions so a map can still open offline, map pins queued while offline, and the name of the last account used on the device. This stays on your device and is cleared when you clear your browser data.",
      "Your sign-in session is managed by our authentication provider so you stay logged in.",
    ],
  },
  {
    title: "7. Who your information is shared with",
    bullets: [
      "Other users: your name, character avatar, your profile photo only if you have made it visible, your crew membership, and your live position only while you are sharing it inside a crew. Crew chats are visible to the members of that crew. Reports are not shown to the person reported.",
      "Our hosting and platform provider, which runs the app's servers, database, authentication and private file storage on our behalf.",
      "Event and ticketing sources, such as Ticketmaster, whose event listings and artwork RAVEUP displays. When you tap a ticket or event link you leave RAVEUP and the third party's own privacy policy applies.",
      "Map services used to draw maps (Mapbox and OpenStreetMap tiles).",
      "Authorities or other parties where we are legally required to disclose, or where disclosure is necessary to address a serious safety threat.",
    ],
    after: [
      "We do not sell your personal information, and we do not share it for advertising.",
      "Some of these providers may process or store information outside Canada, including in the United States. Where that happens, the information is still handled under this policy and under our agreements with those providers.",
    ],
  },
  {
    title: "8. How long we keep it",
    bullets: [
      "Crews, their chats, pins and shared positions: removed after the event ends by an automatic cleanup, and immediately for a crew you leave or that is disbanded.",
      "Shared location: deleted when you stop sharing or leave the crew.",
      "Account details, profile details, RSVPs and event activity: kept while your account exists.",
      `Safety records (reports you filed or that were filed about you, moderation actions and appeals): kept for ${LEGAL.safetyRetentionMonths} months after your account is deleted, then purged. They are kept so repeat abuse and open safety matters can still be handled.`,
      "Backups and technical logs may hold copies for a limited period until they are overwritten in the ordinary course.",
    ],
  },
  {
    title: "9. Deleting your account",
    body: [
      "You can delete your account yourself from your Profile, under Delete Account. Deletion removes your crews and memberships, your chat messages and images, profile picture, map pins, shared positions, RSVPs, interested records, friend requests, blocks and activity records, and then removes your account and login.",
      `The only thing kept is the safety records listed above, for ${LEGAL.safetyRetentionMonths} months. Nothing else is retained once deletion completes.`,
      `If you cannot sign in and want your account deleted, or you believe something was left behind, write to ${LEGAL.contactEmail} from the address on the account and we will handle it.`,
    ],
  },
  {
    title: "10. Your rights",
    body: ["You can ask us to:"],
    bullets: [
      "tell you what personal information we hold about you, and give you a copy;",
      "correct information that is wrong or out of date;",
      "delete your account and the information in it;",
      "withdraw consent for an optional feature, or for any use that relies on consent.",
    ],
    after: [
      `Send requests to ${LEGAL.contactEmail}. We may need to confirm the request comes from the account owner. We aim to respond within 30 days.`,
      "If you are not satisfied with our response, you can raise the matter with the Office of the Privacy Commissioner of Canada.",
    ],
  },
  {
    title: "11. Security",
    body: [
      "Access to crews, chats, positions and reports is enforced by the server on every request, not only by hiding screens. Profile photos and chat images are kept in private storage. Payment card details are never handled by RAVEUP: ticket purchases happen on the seller's own site.",
      "No service can promise perfect security. Please choose a strong, unique password and be careful what you share in crew chats.",
    ],
  },
  {
    title: "12. Age",
    body: [
      "RAVEUP is for people who are 19 or older. We ask for your date of birth before your account can be used, and we do not knowingly collect information from anyone under 19. If you believe a minor has created an account, contact us and we will remove it.",
    ],
  },
  {
    title: "13. Changes to this policy",
    body: [
      "When this policy changes we publish the new version with its effective date and, where the change is significant, ask you to accept it again before you continue using the app. The version you accepted is stored on your account.",
    ],
  },
  {
    title: "14. Contact",
    body: [
      `${LEGAL.organization}, ${LEGAL.address}. Email: ${LEGAL.contactEmail}.`,
      "Write to us for any privacy question, access or deletion request, or complaint about how your information has been handled.",
    ],
  },
];

export default function Privacy() {
  return (
    <SafeAreaPage className="px-4">
    <div className="py-8 max-w-2xl mx-auto">
      <Link to="/" className="inline-flex items-center gap-1 text-sm text-primary mb-4">
        <ArrowLeft className="w-4 h-4" />
        Back
      </Link>

      <h1 className="font-heading text-2xl font-bold">RAVEUP — Privacy Policy</h1>
      <p className="text-xs text-muted-foreground mt-1">Effective date: {LEGAL.privacyEffective}</p>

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
        Read this together with the{" "}
        <Link to="/terms" className="text-primary font-medium hover:underline">
          Terms and Conditions
        </Link>
        . Questions about your data:{" "}
        <a href={`mailto:${LEGAL.contactEmail}`} className="text-primary font-medium hover:underline">
          {LEGAL.contactEmail}
        </a>
        .
      </p>
    </div>
    </SafeAreaPage>
  );
}