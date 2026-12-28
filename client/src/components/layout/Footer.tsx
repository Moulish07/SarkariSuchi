import { Link } from 'react-router-dom';
import { BrandLogo } from './BrandLogo';

const FOOTER_LINKS = {
  opportunities: [
    { to: '/jobs', label: 'Latest Jobs' },
    { to: '/admit-cards', label: 'Admit Cards' },
    { to: '/results', label: 'Results' },
    { to: '/answer-keys', label: 'Answer Keys' },
    { to: '/exam-calendar', label: 'Exam Calendar' },
  ],
  company: [
    { to: '/about', label: 'About Us' },
    { to: '/contact', label: 'Contact' },
    { to: '/privacy', label: 'Privacy Policy' },
    { to: '/disclaimer', label: 'Disclaimer' },
    { to: '/terms', label: 'Terms and Conditions' },
  ],
  categories: [
    { to: '/jobs?category=upsc', label: 'UPSC' },
    { to: '/jobs?category=ssc', label: 'SSC' },
    { to: '/jobs?category=railway', label: 'Railway (RRB)' },
    { to: '/jobs?category=banking', label: 'Banking (IBPS / SBI)' },
    { to: '/jobs?category=defence', label: 'Defence & Police' },
  ],
};

export function Footer() {
  return (
    <footer className="mt-16 border-t-4 border-saffron bg-navy text-white">
      <div className="mx-auto max-w-editorial px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="min-w-0 md:col-span-4">
            <BrandLogo inverted />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/80">
              Your structured index to Indian government examinations, recruitment notifications,
              deadlines, admit cards, and official results.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3 text-xs text-white/75">
              <a
                href="https://twitter.com"
                target="_blank"
                rel="noopener noreferrer"
                className="rounded border border-white/20 px-2.5 py-1 transition-colors hover:border-saffron hover:text-white"
              >
                X / Twitter
              </a>
              <a
                href="https://t.me"
                target="_blank"
                rel="noopener noreferrer"
                className="rounded border border-white/20 px-2.5 py-1 transition-colors hover:border-saffron hover:text-white"
              >
                Telegram
              </a>
              <a
                href="https://www.youtube.com"
                target="_blank"
                rel="noopener noreferrer"
                className="rounded border border-white/20 px-2.5 py-1 transition-colors hover:border-saffron hover:text-white"
              >
                YouTube
              </a>
            </div>
          </div>

          <div className="grid min-w-0 grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-8">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-saffron">
                Portal
              </h3>
              <ul className="mt-3 space-y-2 text-sm">
                {FOOTER_LINKS.opportunities.map((link) => (
                  <li key={link.to}>
                    <Link to={link.to} className="text-white/80 transition-colors hover:text-white">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-saffron">
                Key Sectors
              </h3>
              <ul className="mt-3 space-y-2 text-sm">
                {FOOTER_LINKS.categories.map((link) => (
                  <li key={link.to}>
                    <Link to={link.to} className="text-white/80 transition-colors hover:text-white">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="col-span-2 sm:col-span-1">
              <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-saffron">
                Information
              </h3>
              <ul className="mt-3 space-y-2 text-sm">
                {FOOTER_LINKS.company.map((link) => (
                  <li key={link.to}>
                    <Link to={link.to} className="text-white/80 transition-colors hover:text-white">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-10 border-t border-white/15 pt-6 text-xs leading-relaxed text-white/70">
          <p>
            <strong className="font-semibold text-white/90">Disclaimer:</strong> SarkariSuchi is an
            independent informational platform and is not affiliated with any government ministry,
            commission, or recruitment board. Applicants must verify eligibility criteria, fees,
            dates, and instructions directly against the official recruitment notification PDF
            before applying.
          </p>
          <p className="mt-3 tabular-nums">
            © {new Date().getFullYear()} SarkariSuchi. All timestamps and deadlines displayed in
            Indian Standard Time (IST).
          </p>
        </div>
      </div>
    </footer>
  );
}
