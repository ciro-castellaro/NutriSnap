"use client";

import { useState } from "react";
import { GoalsSettings } from "@/components/nutrition/goals-settings";
import { AiKeysSection } from "@/components/settings/ai-keys-section";
import { DataSection } from "@/components/settings/data-section";

export function SettingsSections() {
  // Al importar objetivos, la key nueva hace que el formulario los vuelva a leer.
  const [goalsRevision, setGoalsRevision] = useState(0);

  return (
    <>
      <GoalsSettings key={goalsRevision} />
      <AiKeysSection />
      <DataSection onGoalsReplaced={() => setGoalsRevision((revision) => revision + 1)} />
    </>
  );
}
