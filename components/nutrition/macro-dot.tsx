import { cn } from "@/lib/utils";

export function MacroDot({ color }: { color: string }) {
  return <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full", color)} />;
}
