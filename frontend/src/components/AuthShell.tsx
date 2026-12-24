import Link from "next/link";
import { RESTAURANT } from "@/lib/constants";
import BrandMark from "./BrandMark";

interface AuthShellProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  asideHeading: string;
  asideText: string;
  backHref: string;
  backLabel: string;
  notice?: React.ReactNode;
  children: React.ReactNode;
}

export default function AuthShell({
  eyebrow,
  title,
  subtitle,
  asideHeading,
  asideText,
  backHref,
  backLabel,
  notice,
  children,
}: AuthShellProps) {
  return (
    <main className="auth-page">
      <div className="auth-shell">
        <section className="auth-aside" aria-label="About G.VEG Admin">
          <BrandMark href="/menu" />
          <div>
            <h2>{asideHeading}</h2>
            <p>{asideText}</p>
          </div>
          <ul className="auth-features">
            <li>
              <span aria-hidden="true">✓</span> Live order queue & status updates
            </li>
            <li>
              <span aria-hidden="true">✓</span> Menu & category management
            </li>
            <li>
              <span aria-hidden="true">✓</span> GST billing & table QR codes
            </li>
          </ul>
        </section>

        <section className="auth-panel">
          <div>
            <span className="eyebrow">{eyebrow}</span>
            <h1>{title}</h1>
            <p className="auth-panel-sub">{subtitle}</p>
          </div>

          {notice}
          {children}

          <Link href={backHref} className="auth-back">
            {backLabel}
          </Link>
        </section>
      </div>
      <span className="visually-hidden">{RESTAURANT.name} Admin</span>
    </main>
  );
}
