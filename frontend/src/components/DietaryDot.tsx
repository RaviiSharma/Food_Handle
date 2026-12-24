import type { DietaryType } from "@/lib/format";

interface DietaryDotProps {
  type: DietaryType;
  className?: string;
}

const LABELS: Record<DietaryType, string> = {
  veg: "Vegetarian",
  nonveg: "Non-vegetarian",
  egg: "Contains egg",
};

export default function DietaryDot({ type, className = "" }: DietaryDotProps) {
  return (
    <span
      className={`diet-dot diet-dot-${type}${className ? ` ${className}` : ""}`}
      role="img"
      aria-label={LABELS[type]}
      title={LABELS[type]}
    />
  );
}
