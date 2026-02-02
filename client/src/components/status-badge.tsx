import { Badge } from "@/components/ui/badge";
import { CheckCircle, Clock, XCircle, AlertCircle, PlayCircle, PauseCircle } from "lucide-react";

type StatusType = "pending_verification" | "approved" | "rejected" | "active" | "closed" | "draft" | "pending_service" | "completed" | "inactive";

const statusConfig: Record<StatusType, { label: string; variant: "default" | "secondary" | "destructive" | "outline"; icon: typeof CheckCircle }> = {
  pending_verification: {
    label: "Pending Verification",
    variant: "secondary",
    icon: Clock,
  },
  approved: {
    label: "Verified",
    variant: "default",
    icon: CheckCircle,
  },
  rejected: {
    label: "Rejected",
    variant: "destructive",
    icon: XCircle,
  },
  active: {
    label: "Active",
    variant: "default",
    icon: CheckCircle,
  },
  pending_service: {
    label: "In Progress",
    variant: "secondary",
    icon: PlayCircle,
  },
  completed: {
    label: "Completed",
    variant: "default",
    icon: CheckCircle,
  },
  inactive: {
    label: "Inactive",
    variant: "outline",
    icon: PauseCircle,
  },
  closed: {
    label: "Closed",
    variant: "secondary",
    icon: AlertCircle,
  },
  draft: {
    label: "Draft",
    variant: "outline",
    icon: Clock,
  },
};

export function StatusBadge({ status, size = "default" }: { status: StatusType; size?: "default" | "sm" }) {
  const config = statusConfig[status] || statusConfig.pending_verification;
  const Icon = config.icon;

  return (
    <Badge 
      variant={config.variant} 
      className={`gap-1 ${size === "sm" ? "text-xs px-2 py-0.5" : ""}`}
      data-testid={`badge-status-${status}`}
    >
      <Icon className={size === "sm" ? "h-3 w-3" : "h-3.5 w-3.5"} />
      {config.label}
    </Badge>
  );
}