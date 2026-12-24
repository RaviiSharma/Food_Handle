import Link from "next/link";
import { RESTAURANT } from "@/lib/constants";
import Icon from "./Icon";

interface BrandMarkProps {
  href?: string;
}

export default function BrandMark({ href = "/menu" }: BrandMarkProps) {
  return (
    <Link href={href} className="brand">
      <span className="brand-mark" aria-hidden="true">
        <Icon name="utensils" size={18} />
      </span>
      <span>{RESTAURANT.name}</span>
    </Link>
  );
}
