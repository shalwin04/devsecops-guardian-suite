import { clsx } from "clsx";
import {
  Shield,
  Lock,
  DollarSign,
  Zap,
  Calendar,
  TrendingUp,
  TrendingDown,
  type LucideIcon,
} from "lucide-react";

interface StatsCardProps {
  title: string;
  value: string | number;
  change?: number;
  icon: "shield" | "lock" | "dollar" | "zap" | "calendar" | "trending";
  color?: "blue" | "green" | "red" | "yellow" | "purple";
}

const iconMap: Record<string, LucideIcon> = {
  shield: Shield,
  lock: Lock,
  dollar: DollarSign,
  zap: Zap,
  calendar: Calendar,
  trending: TrendingUp,
};

const colorClasses = {
  blue: "bg-blue-50 text-blue-600",
  green: "bg-green-50 text-green-600",
  red: "bg-red-50 text-red-600",
  yellow: "bg-yellow-50 text-yellow-600",
  purple: "bg-purple-50 text-purple-600",
};

export function StatsCard({
  title,
  value,
  change,
  icon,
  color = "blue",
}: StatsCardProps) {
  const Icon = iconMap[icon];

  return (
    <div className="card">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-500">{title}</p>
          <p className="text-2xl font-bold mt-1">{value}</p>
          {change !== undefined && (
            <div className="flex items-center mt-2 text-sm">
              {change >= 0 ? (
                <TrendingUp className="w-4 h-4 text-green-500 mr-1" />
              ) : (
                <TrendingDown className="w-4 h-4 text-red-500 mr-1" />
              )}
              <span className={change >= 0 ? "text-green-600" : "text-red-600"}>
                {Math.abs(change)}%
              </span>
              <span className="text-gray-400 ml-1">vs last month</span>
            </div>
          )}
        </div>
        <div className={clsx("p-3 rounded-lg", colorClasses[color])}>
          <Icon className="w-6 h-6" />
        </div>
      </div>
    </div>
  );
}
