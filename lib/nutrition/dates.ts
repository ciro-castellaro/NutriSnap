// Los días se calculan en la zona horaria del dispositivo.

export function startOfDay(date: Date, offsetDays = 0): Date {
  // Se suma por calendario: con cambio de hora un día dura 23 o 25 horas.
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + offsetDays);
}

/** Día calendario del dispositivo, como "YYYY-MM-DD" (ordenable como texto). */
export function getDayKey(date: Date, offsetDays = 0): string {
  const day = startOfDay(date, offsetDays);
  const year = String(day.getFullYear()).padStart(4, "0");
  const month = String(day.getMonth() + 1).padStart(2, "0");
  const dayOfMonth = String(day.getDate()).padStart(2, "0");
  return `${year}-${month}-${dayOfMonth}`;
}

/** Rango semiabierto del día que contiene a `date`: [start, end). */
export function getDayRange(date: Date): { start: Date; end: Date } {
  return { start: startOfDay(date), end: startOfDay(date, 1) };
}

/** Fecha para mostrar, como "Miércoles 30 de diciembre". */
export function formatFullDate(date: Date): string {
  const weekday = date.toLocaleDateString("es-AR", { weekday: "long" });
  const day = date.toLocaleDateString("es-AR", { day: "numeric", month: "long" });
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)} ${day}`;
}
