"use client";

import { useState } from "react";
import { GoalsSettings } from "@/components/nutrition/goals-settings";
import { AiKeysSection } from "@/components/settings/ai-keys-section";
import { CustomFoodsSection } from "@/components/settings/custom-foods-section";
import { DataSection } from "@/components/settings/data-section";
import { FoodSources } from "@/components/settings/food-sources";

export function SettingsSections() {
  // Al importar, la key nueva hace que cada sección vuelva a leer sus datos.
  const [goalsRevision, setGoalsRevision] = useState(0);
  const [customFoodsRevision, setCustomFoodsRevision] = useState(0);

  return (
    <>
      <GoalsSettings key={`goals-${goalsRevision}`} />
      <AiKeysSection />
      <DataSection
        onGoalsReplaced={() => setGoalsRevision((revision) => revision + 1)}
        onCustomFoodsAdded={() => setCustomFoodsRevision((revision) => revision + 1)}
      />
      {/* Después de las demás porque crece al cargar: así no mueve las secciones a las que se llega por link. */}
      <CustomFoodsSection key={`foods-${customFoodsRevision}`} />
      <FoodSources />
    </>
  );
}
