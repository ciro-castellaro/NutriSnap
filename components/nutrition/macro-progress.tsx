import { Progress } from "@/components/ui/progress";
import { progressPercent } from "@/lib/nutrition/calculations";

interface MacroProgressProps {
  label: string;
  /** Clase de fondo con el color del macro. */
  color: string;
  current: number;
  target: number;
}

export function MacroProgress({ label, color, current, target }: MacroProgressProps) {
  const consumed = Math.round(current).toLocaleString("es-AR");
  const goal = target.toLocaleString("es-AR");

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <Progress
        value={progressPercent(current, target)}
        indicatorClassName={color}
        aria-label={label}
        getAriaValueText={() => `${consumed} de ${goal} g`}
      />
      <span className="text-xs text-muted-foreground tabular-nums">
        <span className="text-base font-semibold text-foreground">{consumed}</span> / {goal} g
      </span>
    </div>
  );
}
