import * as React from "react";
import Link from "next/link";
import { Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./button";

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center rounded-3xl border border-dashed border-zinc-200 bg-zinc-50/50 px-6 py-12",
        className
      )}
    >
      {icon && (
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-sm border border-zinc-100 text-zinc-700">
          {icon}
        </div>
      )}
      <h3 className="text-base font-semibold text-zinc-900">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-zinc-500">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function LoadingSkeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-2xl bg-zinc-200/70", className)} />;
}

export function FeatureLock({
  featureName,
  requiredPlans,
}: {
  featureName: string;
  requiredPlans: string;
}) {
  return (
    <div className="rounded-3xl border border-zinc-200 bg-zinc-50 p-6 text-center max-w-md mx-auto">
      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-900 text-white">
        <Lock className="h-5 w-5" />
      </div>
      <p className="text-xs font-bold tracking-wider uppercase text-zinc-500">
        FITUR {featureName.toUpperCase()} 🔒
      </p>
      <h3 className="mt-1 text-base font-semibold text-zinc-900">
        Fitur Terkunci pada Paket Saat Ini
      </h3>
      <p className="mt-1.5 text-sm text-zinc-600">
        Fitur ini tersedia pada paket {requiredPlans}.
      </p>
      <Link href="/mitra/langganan" className="inline-block mt-4">
        <Button size="sm">Upgrade Paket</Button>
      </Link>
    </div>
  );
}
