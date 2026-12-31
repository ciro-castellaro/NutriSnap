import { GoalsSettings } from "@/components/nutrition/goals-settings";
import { AiKeysSection } from "@/components/settings/ai-keys-section";

export default function SettingsPage() {
  return (
    <main className="flex flex-1 flex-col gap-6 px-4 pt-6">
      <div>
        <h1 className="text-xl font-semibold">Objetivos diarios</h1>
        <p className="text-sm text-muted-foreground">
          Configurá tus metas de calorías y macronutrientes.
        </p>
      </div>

      <GoalsSettings />

      <AiKeysSection />
    </main>
  );
}
