import { TodayView } from "@/components/dashboard/today-view";

export default function DashboardPage() {
  return (
    <main className="flex flex-1 flex-col gap-4 px-4 pt-5">
      <TodayView />
    </main>
  );
}
