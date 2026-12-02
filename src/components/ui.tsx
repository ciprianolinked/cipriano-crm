import { stageOf } from "@/lib/domain";

export function PageHeader({
  chip,
  title,
  description,
  actions,
}: {
  chip?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line/50 pb-4">
      <div>
        {chip && (
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.24em] text-signal">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-armed" />
            {chip}
          </div>
        )}
        <h1 className="mt-2 font-display text-[clamp(1.6rem,3vw,2.2rem)] font-semibold leading-tight text-white">
          {title}
        </h1>
        {description && (
          <p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-steel">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function SectionHeader({
  chip,
  chipColor,
  title,
  aside,
}: {
  chip?: string;
  chipColor?: string;
  title: string;
  aside?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div>
        {chip && (
          <div
            className="label-mono"
            style={chipColor ? { color: chipColor } : undefined}
          >
            {chip}
          </div>
        )}
        <h2 className="font-display text-[15px] font-semibold text-white">{title}</h2>
      </div>
      {aside}
    </div>
  );
}

export function Kpi({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: string;
  hint: string;
  tone?: "default" | "signal" | "alarm" | "armed" | "amber";
}) {
  const color =
    tone === "signal"
      ? "text-signal"
      : tone === "alarm"
        ? "text-alarm"
        : tone === "armed"
          ? "text-armed"
          : tone === "amber"
            ? "text-amber"
            : "text-white";
  return (
    <div className="card p-3">
      <div className="label-mono">{label}</div>
      <div className={`mt-1 font-display text-[clamp(1rem,1.6vw,1.35rem)] font-bold leading-tight ${color}`}>
        {value}
      </div>
      <div className="mt-0.5 text-[10.5px] leading-snug text-steel">{hint}</div>
    </div>
  );
}

export function StageChip({ stage }: { stage: string }) {
  const s = stageOf(stage);
  return (
    <span className="chip" style={{ borderColor: `${s.color}66`, color: s.color }}>
      {s.short}
    </span>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="card-flat flex flex-col items-center justify-center gap-2 px-6 py-14 text-center">
      <div className="font-display text-[15px] font-semibold text-silver">{title}</div>
      {description && <p className="max-w-md text-[12px] leading-relaxed text-steel">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
