import { AppLogo } from "@/components/app-logo";

export function TopBar() {
  return (
    <header className="sticky top-0 z-30 border-b bg-background px-4 pt-[env(safe-area-inset-top)]">
      <div className="flex h-13 items-center gap-2.5">
        <AppLogo size={30} />
        <span className="text-base font-semibold tracking-tight">NutriSnap</span>
      </div>
    </header>
  );
}
