import { ShieldCheck } from "lucide-react";

interface HipaaShieldBannerProps {
  toolLabel: string;
  compact?: boolean;
}

export function HipaaShieldBanner({ toolLabel, compact = false }: HipaaShieldBannerProps) {
  return (
    <div
      className={`rounded-xl border border-teal-200/90 bg-teal-50/70 text-teal-950 ${
        compact ? "px-3.5 py-2.5" : "px-4 py-3.5"
      }`}
      role="status"
      aria-label="HIPAA-safe local browser processing notice"
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-700 text-white shadow-xs">
          <ShieldCheck className="h-4.5 w-4.5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold tracking-wider uppercase text-teal-900">
              100% Local Browser Processing · HIPAA-Safe
            </span>
            <span className="inline-flex items-center rounded-full bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-teal-800 ring-1 ring-teal-200">
              ZERO SERVER UPLOAD
            </span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-teal-900/90 sm:text-sm">
            {toolLabel} runs strictly inside your browser&apos;s local memory. Zero EDI files,
            claim records, or Protected Health Information (PHI) are ever transmitted to or
            stored on NPIGrid servers.
          </p>
        </div>
      </div>
    </div>
  );
}
