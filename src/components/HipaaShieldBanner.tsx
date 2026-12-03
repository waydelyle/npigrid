import type { ReactNode } from "react";
import { Check, ShieldCheck } from "lucide-react";

interface HipaaShieldBannerProps {
  toolLabel: string;
  compact?: boolean;
  /** Render the headline as a section heading when the seal anchors a policy page. */
  headingLevel?: "h2" | "p";
  /** Replaces the default one-sentence explanation. */
  children?: ReactNode;
}

const ATTESTATIONS = [
  "Zero server upload",
  "Zero PHI stored",
  "Verifiable in DevTools → Network",
] as const;

export function HipaaShieldBanner({
  toolLabel,
  compact = false,
  headingLevel = "p",
  children,
}: HipaaShieldBannerProps) {
  const Heading = headingLevel;

  return (
    <div
      className="flex overflow-hidden rounded-xl border border-teal-700/35 bg-white shadow-xs"
      role="note"
      aria-label="HIPAA-safe local browser processing notice"
    >
      {/* Seal column */}
      <div className="flex w-12 shrink-0 items-start justify-center bg-teal-700 pt-3.5 text-white sm:w-14">
        <ShieldCheck className="h-6 w-6" strokeWidth={2.25} aria-hidden="true" />
      </div>

      <div className="min-w-0 flex-1">
        <div className={compact ? "px-4 py-3" : "px-4 py-3.5 sm:px-5"}>
          <span className="block font-mono text-[11px] font-semibold tracking-[0.09em] uppercase text-teal-800">
            HIPAA-Safe · Local-Only Processing
          </span>
          <Heading className="mt-1 text-[15px] leading-snug font-extrabold tracking-tight text-slate-950 sm:text-base">
            100% Local Browser Processing · Zero PHI Leaves Your Device
          </Heading>
          <div className="mt-1.5 max-w-4xl text-[13px] leading-relaxed text-slate-600 sm:text-sm">
            {children ?? (
              <p>
                {toolLabel}{" "}
                runs strictly inside your browser&apos;s local memory. Zero EDI
                files, claim records, or Protected Health Information (PHI) are ever
                transmitted to or stored on NPIGrid servers.
              </p>
            )}
          </div>
        </div>

        <ul className="flex flex-wrap gap-x-5 gap-y-1 border-t border-teal-700/15 bg-teal-50/60 px-4 py-2 font-mono text-[11px] font-semibold tracking-wide uppercase text-teal-900 sm:px-5">
          {ATTESTATIONS.map((item) => (
            <li key={item} className="inline-flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-teal-700" strokeWidth={3} aria-hidden="true" />
              {item}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
