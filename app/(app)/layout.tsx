import { BottomNav } from "@/components/layout/bottom-nav";
import { TopBar } from "@/components/layout/top-bar";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col pb-[calc(var(--bottom-nav-height)+1.25rem)]">
      <TopBar />
      {children}
      <BottomNav />
    </div>
  );
}
