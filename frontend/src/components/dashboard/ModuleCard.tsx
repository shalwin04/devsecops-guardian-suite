import { clsx } from "clsx";
import { Shield, Lock, DollarSign, Zap, Calendar, ChevronRight } from "lucide-react";
import type { ModuleName, ModuleResult } from "../../types";
import { ScoreBadge } from "../common/ScoreBadge";

interface ModuleCardProps {
  module: ModuleName;
  result?: ModuleResult;
  onClick?: () => void;
}

const moduleConfig: Record<
  ModuleName,
  {
    displayName: string;
    icon: typeof Shield;
    color: string;
    bgColor: string;
  }
> = {
  compliance: {
    displayName: "Compliance",
    icon: Shield,
    color: "text-blue-600",
    bgColor: "bg-blue-50",
  },
  security: {
    displayName: "Security",
    icon: Lock,
    color: "text-red-600",
    bgColor: "bg-red-50",
  },
  cost: {
    displayName: "Cost",
    icon: DollarSign,
    color: "text-green-600",
    bgColor: "bg-green-50",
  },
  performance: {
    displayName: "Performance",
    icon: Zap,
    color: "text-yellow-600",
    bgColor: "bg-yellow-50",
  },
  planning: {
    displayName: "Planning",
    icon: Calendar,
    color: "text-purple-600",
    bgColor: "bg-purple-50",
  },
};

export function ModuleCard({ module, result, onClick }: ModuleCardProps) {
  const config = moduleConfig[module];
  const Icon = config.icon;

  return (
    <div
      className={clsx(
        "card cursor-pointer hover:shadow-md transition-shadow",
        onClick && "hover:border-guardian-300"
      )}
      onClick={onClick}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className={clsx("p-2 rounded-lg", config.bgColor)}>
            <Icon className={clsx("w-5 h-5", config.color)} />
          </div>
          <div>
            <h3 className="font-medium">{config.displayName}</h3>
            {result && (
              <p className="text-sm text-gray-500">
                {result.findings.length} findings
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3">
          {result ? (
            <ScoreBadge score={result.score} />
          ) : (
            <span className="text-sm text-gray-400">No data</span>
          )}
          {onClick && <ChevronRight className="w-4 h-4 text-gray-400" />}
        </div>
      </div>

      {result && result.findings.length > 0 && (
        <div className="mt-4 pt-4 border-t border-gray-100">
          <div className="flex gap-4 text-sm">
            <span className="text-red-600">
              {result.findings.filter((f) => f.severity === "critical").length} critical
            </span>
            <span className="text-orange-600">
              {result.findings.filter((f) => f.severity === "high").length} high
            </span>
            <span className="text-yellow-600">
              {result.findings.filter((f) => f.severity === "medium").length} medium
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
