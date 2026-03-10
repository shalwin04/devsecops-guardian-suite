import { clsx } from "clsx";
import type { Status } from "../../types";

interface ScoreBadgeProps {
  score: number;
  status?: Status;
  size?: "sm" | "md" | "lg";
}

export function ScoreBadge({ score, status, size = "md" }: ScoreBadgeProps) {
  const resolvedStatus = status || getStatusFromScore(score);

  const sizeClasses = {
    sm: "text-xs px-2 py-0.5",
    md: "text-sm px-3 py-1",
    lg: "text-base px-4 py-2",
  };

  const statusClasses = {
    passed: "bg-green-100 text-green-800",
    warning: "bg-yellow-100 text-yellow-800",
    blocked: "bg-red-100 text-red-800",
  };

  return (
    <span
      className={clsx(
        "inline-flex items-center rounded-full font-medium",
        sizeClasses[size],
        statusClasses[resolvedStatus]
      )}
    >
      {score}/100
    </span>
  );
}

function getStatusFromScore(score: number): Status {
  if (score >= 90) return "passed";
  if (score >= 70) return "warning";
  return "blocked";
}
