import { MealsHistory } from "@/components/meals/meals-history";

export default function MealsHistoryPage() {
  return (
    <main className="flex flex-1 flex-col gap-6 px-4 pt-5 pb-6">
      <h1 className="text-2xl font-semibold tracking-tight">Historial</h1>
      <MealsHistory />
    </main>
  );
}
