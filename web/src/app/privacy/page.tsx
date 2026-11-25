import { LegalPage, contactLine } from "@/components/legal-page";

export const metadata = { title: "Privacy policy · Intellitask" };

// Plain-language draft. Review it (ideally with legal advice) before inviting real customers.
export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy" updated="25 November 2026">
      <p>
        Intellitask helps teams turn briefs, meetings and notes into owned, trackable work. This page explains what we collect, why, and the choices
        you have.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>
          <b>Account details:</b> your name and email address. If you sign in with Google, we receive your name, email address and profile picture
          from Google. We don&apos;t receive your Google password or access to your other Google data.
        </li>
        <li>
          <b>Work you add:</b> workspaces, projects, tasks, comments, and the sources you upload or paste (documents, notes, transcripts).
        </li>
        <li>
          <b>Activity:</b> a history of changes to work (for example who completed or reassigned a task), so teams can see how work moved.
        </li>
        <li>
          <b>Basic technical data:</b> sign-in session cookies and standard server logs needed to keep the service running and secure.
        </li>
      </ul>

      <h2>How we use it</h2>
      <ul>
        <li>To run the service: show your work to the people you share it with, send the notifications and emails you choose, and keep your account secure.</li>
        <li>
          To generate plans, proposed changes and answers. When you ask Intellitask to do this, the relevant sources and project data are sent to our AI
          provider (Anthropic) for processing. Every AI result is a draft that a person reviews.
        </li>
        <li>We don&apos;t sell your data, use it for advertising, or use it to rank or score individual people.</li>
      </ul>

      <h2>Who can see your work</h2>
      <p>
        Work is visible only to members of your workspace and project, according to their role. Workspace owners and admins manage who has access.
      </p>

      <h2>Service providers</h2>
      <p>We rely on a small number of providers to run Intellitask, each processing data only on our behalf:</p>
      <ul>
        <li>Supabase: database, file storage and sign-in (hosted in the EU, Ireland).</li>
        <li>Vercel: application hosting.</li>
        <li>Anthropic: AI processing of sources and questions you submit.</li>
        <li>Resend: delivery of invitation and notification emails.</li>
        <li>Google: optional sign-in.</li>
      </ul>

      <h2>Keeping and deleting data</h2>
      <p>
        We keep your data while your account or workspace is active. You can delete comments you wrote, and workspace owners can ask us to delete a
        workspace and its content. To delete your account or get a copy of your data, {contactLine()}.
      </p>

      <h2>Your choices</h2>
      <ul>
        <li>Choose which notifications you get by email in Notifications → Email settings.</li>
        <li>Ask us to access, correct, export or delete your personal data.</li>
      </ul>

      <h2>Changes</h2>
      <p>If we change this policy in a meaningful way, we&apos;ll update the date above and tell workspace owners.</p>

      <h2>Contact</h2>
      <p>For privacy questions, {contactLine()}.</p>
    </LegalPage>
  );
}
