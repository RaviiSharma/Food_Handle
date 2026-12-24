import Link from "next/link";
import { RESTAURANT } from "@/lib/constants";
import BrandMark from "./BrandMark";
import Icon from "./Icon";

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
              <Icon name="check" size={15} /> Live order queue & status updates
            </li>
            <li>
              <Icon name="check" size={15} /> Menu & category management
            </li>
            <li>
              <Icon name="check" size={15} /> GST billing & table QR codes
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
            <Icon name="arrowLeft" size={15} />
            {backLabel}
          </Link>
        </section>
      </div>
      <span className="visually-hidden">{RESTAURANT.name} Admin</span>
    </main>
  );
}
