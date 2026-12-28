import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DocumentHead } from '@/components/seo/DocumentHead';

function InfoLayout({
  title,
  subtitle,
  canonicalPath,
  lastUpdated,
  children,
}: {
  title: string;
  subtitle: string;
  canonicalPath: string;
  lastUpdated?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-12">
      <DocumentHead title={`${title} — SarkariSuchi`} description={subtitle} canonicalPath={canonicalPath} />
      <Link to="/" className="inline-flex items-center gap-1 text-xs font-medium text-ink-secondary hover:text-navy">
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Back to Home
      </Link>
      <article className="mt-4 rounded border border-line bg-surface p-6 shadow-subtle sm:p-9">
        <header className="border-b border-line pb-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-saffron-dark">
            SarkariSuchi
          </p>
          <h1 className="font-editorial mt-1 text-3xl font-bold text-navy">{title}</h1>
          <p className="mt-2 text-sm text-ink-secondary">{subtitle}</p>
          {lastUpdated ? (
            <p className="mt-2 text-xs text-ink-secondary">Last updated: {lastUpdated}</p>
          ) : null}
        </header>
        <div className="mt-6 space-y-4 text-sm leading-relaxed text-ink-subtle">{children}</div>
      </article>
    </div>
  );
}

export function AboutPage() {
  return (
    <InfoLayout
      title="About Us"
      subtitle="Helping Indian students and job aspirants navigate public-sector recruitment with clarity and verified official sources."
      canonicalPath="/about"
    >
      <p>
        <strong className="text-ink">SarkariSuchi</strong> is an independent Indian government
        examination and recruitment information portal. We bring together central and state job
        notifications, approaching deadlines, admit cards, answer keys, and results in one clean,
        easy-to-read place.
      </p>
      <p>
        Our coverage spans major recruiting bodies including UPSC, SSC, Railway Recruitment Boards
        (RRB), IBPS, SBI, State Public Service Commissions, State Police Recruitment Boards, Defence
        services, Teaching boards, and Public Sector Undertakings (PSUs).
      </p>

      <h2 className="font-editorial pt-2 text-xl font-bold text-navy">Our Editorial Standards</h2>
      <ul className="list-disc space-y-1.5 pl-5">
        <li>Every published notification links back to its official government source.</li>
        <li>Listings are reviewed by our editorial team before going live.</li>
        <li>All dates and closing deadlines are displayed consistently in Indian Standard Time (IST).</li>
        <li>Duplicate and expired notices are tracked and clearly marked so you never waste time.</li>
      </ul>

      <p>
        SarkariSuchi is completely independent of any government ministry or recruitment board and
        never charges fees for job applications.
      </p>
    </InfoLayout>
  );
}

export function ContactPage() {
  const contactEmail = import.meta.env.VITE_CONTACT_EMAIL?.trim() || '';
  const correctionsEmail = import.meta.env.VITE_CONTACT_CORRECTIONS_EMAIL?.trim() || '';
  const contactHours = import.meta.env.VITE_CONTACT_HOURS?.trim() || '';
  const hasAnyConfig = Boolean(contactEmail || correctionsEmail || contactHours);

  return (
    <InfoLayout
      title="Contact"
      subtitle="Reach our editorial team for notification corrections, broken links, or general feedback."
      canonicalPath="/contact"
    >
      <p>
        Found an outdated closing date, a broken official PDF link, or a detail that needs
        updating? Help us keep SarkariSuchi accurate by sharing the advertisement number or page
        link along with the official government notice URL.
      </p>

      {hasAnyConfig ? (
        <dl className="grid gap-4 rounded border border-line bg-canvas p-5 text-sm sm:grid-cols-2">
          {contactEmail ? (
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-secondary">
                General Inquiries
              </dt>
              <dd className="mt-1 font-medium text-navy">
                <a href={`mailto:${contactEmail}`} className="underline decoration-line-strong hover:decoration-navy">
                  {contactEmail}
                </a>
              </dd>
            </div>
          ) : null}
          {correctionsEmail ? (
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-secondary">
                Notification Corrections
              </dt>
              <dd className="mt-1 font-medium text-navy">
                <a href={`mailto:${correctionsEmail}`} className="underline decoration-line-strong hover:decoration-navy">
                  {correctionsEmail}
                </a>
              </dd>
            </div>
          ) : null}
          {contactHours ? (
            <div className="sm:col-span-2">
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-secondary">
                Editorial Desk Hours
              </dt>
              <dd className="mt-1 text-ink">{contactHours}</dd>
            </div>
          ) : null}
        </dl>
      ) : (
        <div className="rounded border border-line bg-canvas p-5 text-sm text-ink-subtle">
          <p className="font-semibold text-navy">Contact details coming soon</p>
          <p className="mt-1">
            Our dedicated editorial inbox and support hours are being finalized and will be
            published here shortly.
          </p>
        </div>
      )}

      <p className="text-xs text-ink-secondary">
        Please note: SarkariSuchi cannot answer queries regarding individual exam applications,
        admit card downloads, fee payments, or results. For application-specific help, contact the
        recruiting organization directly through its official website.
      </p>
    </InfoLayout>
  );
}

export function PrivacyPage() {
  return (
    <InfoLayout
      title="Privacy Policy"
      subtitle="A clear overview of the information SarkariSuchi collects, how it is used, and how we protect it."
      canonicalPath="/privacy"
      lastUpdated="December 2026"
    >
      <h2 className="font-editorial text-xl font-bold text-navy">Information We Collect</h2>
      <p>
        You can browse job notifications, admit cards, results, answer keys, and the examination
        calendar without creating an account. If you choose to register, we collect your name, email
        address, optional preferred state, and any jobs, examinations, or deadline reminders you
        choose to save.
      </p>

      <h2 className="font-editorial pt-2 text-xl font-bold text-navy">How We Use Your Information</h2>
      <ul className="list-disc space-y-1.5 pl-5">
        <li>To sign you in and keep your saved jobs, exams, and reminders organized.</li>
        <li>To send password-reset instructions when you request access recovery.</li>
        <li>To maintain the security, reliability, and performance of the website.</li>
      </ul>
      <p>We do not sell your personal information to third parties.</p>

      <h2 className="font-editorial pt-2 text-xl font-bold text-navy">Cookies &amp; Security</h2>
      <p>
        We use a secure, essential session cookie solely to keep registered users signed in.
        Passwords are protected with strong cryptographic hashing and are never stored in readable
        form. Signing out or resetting your password immediately ends your active session.
      </p>

      <h2 className="font-editorial pt-2 text-xl font-bold text-navy">External Websites &amp; Advertising</h2>
      <p>
        Recruitment listings link out to official government portals, which operate under their own
        privacy policies. If SarkariSuchi introduces sponsored placements or advertising partners in
        the future, those placements will be clearly labelled and this policy will be updated in
        advance.
      </p>
    </InfoLayout>
  );
}

export function DisclaimerPage() {
  return (
    <InfoLayout
      title="Disclaimer"
      subtitle="Important notice regarding government affiliation, accuracy, and safe application practices."
      canonicalPath="/disclaimer"
      lastUpdated="December 2026"
    >
      <p>
        <strong className="text-ink">SarkariSuchi</strong> is an independent informational platform.
        We are <strong>not</strong> affiliated with, endorsed by, or operated by any ministry,
        department, commission, PSU, or recruitment board of the Government of India or any State
        Government.
      </p>

      <h2 className="font-editorial pt-2 text-xl font-bold text-navy">Verify Official Notifications</h2>
      <p>
        While we take care to keep summaries of dates, vacancies, fees, age limits, and eligibility
        criteria accurate and up to date, recruiting authorities may revise rules or issue
        corrigenda at any time. Always read the complete <strong>official notification PDF</strong>{' '}
        before submitting an application.
      </p>

      <h2 className="font-editorial pt-2 text-xl font-bold text-navy">Application Safety</h2>
      <p>
        Submit applications and examination fees exclusively on official government portals (such as{' '}
        <code>.gov.in</code>, <code>.nic.in</code>, or the recruiting board&apos;s verified domain).
        SarkariSuchi never accepts job applications or examination fees and never promises selection
        or placement.
      </p>
    </InfoLayout>
  );
}

export function TermsPage() {
  return (
    <InfoLayout
      title="Terms and Conditions"
      subtitle="Guidelines and conditions for accessing and using SarkariSuchi."
      canonicalPath="/terms"
      lastUpdated="December 2026"
    >
      <h2 className="font-editorial text-xl font-bold text-navy">Informational Purpose</h2>
      <p>
        SarkariSuchi provides recruitment summaries, examination schedules, and direct links to
        official portals for personal, informational, and non-commercial use. Information on this
        website does not constitute legal or official government advice.
      </p>

      <h2 className="font-editorial pt-2 text-xl font-bold text-navy">User Accounts &amp; Acceptable Use</h2>
      <p>
        You are responsible for keeping your account credentials confidential. Automated data
        harvesting, disruptive traffic, impersonation, or attempts to gain unauthorized access to
        the platform or other users&apos; accounts are strictly prohibited. We may suspend accounts
        that violate these terms.
      </p>

      <h2 className="font-editorial pt-2 text-xl font-bold text-navy">Third-Party Links &amp; Trademarks</h2>
      <p>
        SarkariSuchi links to external government websites for your convenience, but we do not
        control their content or availability. All examination names, logos, and official
        organization titles belong to their respective government bodies and commissions.
      </p>

      <h2 className="font-editorial pt-2 text-xl font-bold text-navy">Updates to These Terms</h2>
      <p>
        We may revise these terms as new features are added to SarkariSuchi. Continued use of the
        platform after updates constitutes acceptance of the revised terms.
      </p>
    </InfoLayout>
  );
}
