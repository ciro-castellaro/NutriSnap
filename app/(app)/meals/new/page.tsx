"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { PhotoCaptureStep } from "@/components/meals/photo-capture-step";
import { MissingKeyStep } from "@/components/meals/missing-key-step";
import { AnalyzingStep } from "@/components/meals/analyzing-step";
import { AnalysisFailedStep } from "@/components/meals/analysis-failed-step";
import { ReviewStep } from "@/components/meals/review-step";
import { analyzeFood } from "@/lib/ai/analyze-food";
import { readAiKeys, useAiKeys } from "@/lib/ai/keys";
import { compressImage } from "@/lib/images/compress-image";
import { fileToBase64 } from "@/lib/images/file-to-base64";
import { generateId, inferMealType } from "@/lib/nutrition/calculations";
import { saveMealAction } from "@/lib/nutrition/actions";
import { normalizeFood, toMealFoodInput } from "@/lib/nutrition/food-values";
import type { FoodItem, MealType } from "@/types/nutrition";

type Step = "capture" | "analyzing" | "failed" | "review";
type Photo = { file: File; url: string };

export default function NewMealPage() {
  return (
    <Suspense>
      <NewMeal />
    </Suspense>
  );
}

function NewMeal() {
  const router = useRouter();
  // Permite entrar directo a la carga a mano, sin pasar por la foto.
  const startsManual = useSearchParams().get("manual") === "1";
  const keys = useAiKeys();
  const [step, setStep] = useState<Step>(startsManual ? "review" : "capture");
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [analysisError, setAnalysisError] = useState("");
  const [source, setSource] = useState<"photo" | "manual">(startsManual ? "manual" : "photo");
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [mealType, setMealType] = useState<MealType>(() => inferMealType());
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    return () => {
      if (photo) URL.revokeObjectURL(photo.url);
    };
  }, [photo]);

  function handlePhotoSelected(file: File) {
    setPhoto({ file, url: URL.createObjectURL(file) });
    void analyzePhoto(file);
  }

  function handleManualEntry() {
    setSource("manual");
    setFoods([]);
    setStep("review");
  }

  async function analyzePhoto(file: File) {
    setStep("analyzing");

    try {
      const image = await compressImage(file);
      const analysis = await analyzeFood(
        { base64: await fileToBase64(image), mimeType: image.type },
        readAiKeys()
      );
      setFoods(analysis.foods.map((food) => normalizeFood({ ...food, id: generateId() })));
      setSource("photo");
      setStep("review");
    } catch (error) {
      setAnalysisError(
        error instanceof Error ? error.message : "No pudimos analizar la imagen."
      );
      setStep("failed");
    }
  }

  async function handleSave() {
    setSaving(true);
    try {
      const result = await saveMealAction({ mealType, foods: foods.map(toMealFoodInput) });
      if (result.error) {
        toast.error(result.error);
        setSaving(false);
        return;
      }
      // Sigue en "guardando" hasta salir, para no registrar la comida dos veces.
      toast.success("Comida guardada");
      router.push("/");
    } catch {
      toast.error("No pudimos guardar la comida. Probá de nuevo.");
      setSaving(false);
    }
  }

  if (step === "capture") {
    // Hasta hidratar no se sabe si hay claves: mejor nada que mostrar el paso equivocado.
    if (!keys) return null;
    if (Object.keys(keys).length === 0) {
      return <MissingKeyStep onManualEntry={handleManualEntry} />;
    }
    return (
      <PhotoCaptureStep onPhotoSelected={handlePhotoSelected} onManualEntry={handleManualEntry} />
    );
  }

  if (step === "analyzing" && photo) {
    return <AnalyzingStep imageUrl={photo.url} />;
  }

  if (step === "failed" && photo) {
    return (
      <AnalysisFailedStep
        imageUrl={photo.url}
        message={analysisError}
        onRetry={() => void analyzePhoto(photo.file)}
        onManualEntry={handleManualEntry}
        onChangePhoto={() => setStep("capture")}
      />
    );
  }

  return (
    <ReviewStep
      source={source}
      foods={foods}
      mealType={mealType}
      onFoodsChange={setFoods}
      onMealTypeChange={setMealType}
      onSave={handleSave}
      saving={saving}
    />
  );
}
