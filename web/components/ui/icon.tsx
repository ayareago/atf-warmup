import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";

// Hugeicons free set, stroke rounded (MIT). Same icons as the Figma "Icon/..." components.
export function Icon({
  icon,
  size = 20,
  strokeWidth = 1.5,
  className,
}: {
  icon: IconSvgElement;
  size?: number;
  strokeWidth?: number;
  className?: string;
}) {
  return (
    <HugeiconsIcon
      icon={icon}
      size={size}
      strokeWidth={strokeWidth}
      color="currentColor"
      className={className}
      aria-hidden="true"
    />
  );
}
