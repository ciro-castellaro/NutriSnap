import { SettingsSections } from "@/components/settings/settings-sections";

export default function SettingsPage() {
  return (
    <main className="flex flex-1 flex-col gap-6 px-4 pt-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Objetivos diarios</h1>
        <p className="text-sm text-muted-foreground">
          Configurá tus metas de calorías y macronutrientes.
        </p>
      </div>

      <SettingsSections />
    </main>
  );
}
