import { MealsHistory } from "@/components/meals/meals-history";

export default function MealsHistoryPage() {
  return (
    <main className="flex flex-1 flex-col gap-6 px-4 pt-6">
      <h1 className="text-xl font-semibold">Historial</h1>
      <MealsHistory />
    </main>
  );
}
