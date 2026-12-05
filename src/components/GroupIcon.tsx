import {
  Box,
  Cloud,
  Compass,
  Folder,
  Globe,
  GraduationCap,
  Layers,
  MessageSquare,
  Palette,
  Radio,
  Sparkles,
  Wrench,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { Icon } from '@iconify/react';
import { CompassIcon } from './ChromeIcons';

const LUCIDE_MAP: Record<string, LucideIcon> = {
  zap: Zap,
  cloud: Cloud,
  compass: Compass,
  'message-square': MessageSquare,
  wrench: Wrench,
  box: Box,
  'graduation-cap': GraduationCap,
  palette: Palette,
  layers: Layers,
  sparkles: Sparkles,
  radio: Radio,
  globe: Globe,
  folder: Folder,
};

interface GroupIconProps {
  name?: string | null;
  size?: number;
  active?: boolean;
  hovered?: boolean;
  reducedMotion?: boolean;
  className?: string;
}

export function GroupIcon({
  name,
  size = 13.5,
  active = false,
  hovered = false,
  reducedMotion = false,
  className = '',
}: GroupIconProps) {
  if (name === 'all') {
    return (
      <CompassIcon
        size={size}
        active={active}
        hovered={hovered}
        reducedMotion={reducedMotion}
        className={className}
      />
    );
  }

  if (!name) {
    return (
      <Folder
        size={size}
        strokeWidth={1.6}
        className={`transition-transform duration-200 ${hovered && !reducedMotion ? '-translate-y-px' : ''} ${className}`}
        aria-hidden="true"
      />
    );
  }

  if (name.includes(':')) {
    return (
      <Icon
        icon={name}
        width={size}
        height={size}
        className={className}
        aria-hidden="true"
      />
    );
  }

  const LucideComp = LUCIDE_MAP[name.toLowerCase()] ?? Folder;
  return (
    <LucideComp
      size={size}
      strokeWidth={1.6}
      className={`transition-transform duration-200 ${
        hovered && !reducedMotion ? 'scale-[1.08] -rotate-6' : ''
      } ${className}`}
      aria-hidden="true"
    />
  );
}
