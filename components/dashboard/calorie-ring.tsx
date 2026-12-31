import { cn } from "@/lib/utils";

const RADIUS = 52;
const STROKE = 11;

interface CalorieRingProps {
  consumed: number;
  goal: number;
}

function formatNumber(value: number): string {
  return value.toLocaleString("es-AR");
}

/** Porcentaje de la vuelta, sobre 100. */
function toArc(value: number, goal: number): number {
  return Math.min(100, (value / goal) * 100);
}

export function CalorieRing({ consumed, goal }: CalorieRingProps) {
  const remaining = goal - consumed;
  const amount = formatNumber(Math.abs(remaining));
  const isOver = remaining < 0;

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative size-48">
        <svg
          viewBox="0 0 120 120"
          role="img"
          aria-label={`Calorías: ${Math.round((consumed / goal) * 100)}% del objetivo`}
          className="size-full -rotate-90"
        >
          <circle cx="60" cy="60" r={RADIUS} fill="none" strokeWidth={STROKE} className="stroke-muted" />
          <Arc percent={toArc(consumed, goal)} className="stroke-primary" />
          {isOver && (
            <>
              {/* El borde separa lo excedido del resto de la vuelta. */}
              <Arc percent={toArc(-remaining, goal)} width={STROKE + 5} className="stroke-card" />
              <Arc percent={toArc(-remaining, goal)} className="stroke-warning" />
            </>
          )}
        </svg>

        <p className="absolute inset-0 flex flex-col items-center justify-center text-sm text-muted-foreground">
          {remaining === 0 ? (
            <>
              <span className="text-2xl font-semibold tracking-tight text-foreground">Objetivo</span>
              <span>cumplido</span>
            </>
          ) : (
            <>
              <span>{isOver ? "Te pasaste por" : "Te quedan"}</span>{" "}
              <span
                className={cn(
                  "font-semibold tracking-tight tabular-nums",
                  amount.length > 5 ? "text-2xl" : "text-[2.75rem] leading-12",
                  isOver ? "text-warning" : "text-foreground"
                )}
              >
                {amount}
              </span>{" "}
              <span>kcal</span>
            </>
          )}
        </p>
      </div>

      <p className="text-center text-sm text-muted-foreground">
        Consumiste{" "}
        <span className="font-semibold text-foreground tabular-nums">{formatNumber(consumed)}</span>{" "}
        de <span className="tabular-nums">{formatNumber(goal)} kcal</span>
      </p>
    </div>
  );
}

interface ArcProps {
  percent: number;
  width?: number;
  className: string;
}

function Arc({ percent, width = STROKE, className }: ArcProps) {
  // Con la punta redondeada, un arco vacío se vería como un punto.
  if (percent <= 0) return null;

  return (
    <circle
      cx="60"
      cy="60"
      r={RADIUS}
      fill="none"
      pathLength={100}
      strokeWidth={width}
      strokeLinecap="round"
      strokeDasharray={`${percent} 100`}
      className={cn("animate-ring-fill transition-[stroke-dasharray] duration-500", className)}
    />
  );
}
