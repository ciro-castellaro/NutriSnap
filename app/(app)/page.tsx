import { RegisterMealButton } from "@/components/dashboard/register-meal-button";
import { TodayView } from "@/components/dashboard/today-view";

export default function DashboardPage() {
  return (
    <main className="flex flex-1 flex-col gap-6 px-4 pt-6">
      <TodayView />
      <RegisterMealButton />
    </main>
  );
}
