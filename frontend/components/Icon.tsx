// One name-based icon set (lucide, the shadcn/ui default) so screens refer to icons by meaning.
import {
  ArrowLeft,
  BarChart3,
  Briefcase,
  CalendarDays,
  Check,
  ChevronRight,
  CircleHelp,
  Clock,
  Download,
  FileText,
  Home,
  IndianRupee,
  MapPin,
  Menu,
  Mic,
  MoreHorizontal,
  Pencil,
  Printer,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";

const ICONS = {
  home: Home,
  work: Briefcase,
  dues: BarChart3,
  profile: User,
  settings: Settings,
  help: CircleHelp,
  report: FileText,
  mic: Mic,
  menu: Menu,
  close: X,
  chevron: ChevronRight,
  back: ArrowLeft,
  calendar: CalendarDays,
  clock: Clock,
  rupee: IndianRupee,
  pin: MapPin,
  trash: Trash2,
  edit: Pencil,
  download: Download,
  print: Printer,
  search: Search,
  check: Check,
  user: User,
  spark: Sparkles,
  shield: ShieldCheck,
  more: MoreHorizontal,
  wallet: Wallet,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof ICONS;

export function Icon({ name, className = "size-5" }: { name: IconName; className?: string }) {
  const C = ICONS[name];
  return <C className={`shrink-0 ${className}`} aria-hidden />;
}
