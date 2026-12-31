"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { PhotoCaptureStep } from "@/components/meals/photo-capture-step";
import { MissingKeyStep } from "@/components/meals/missing-key-step";
import { AnalyzingStep } from "@/components/meals/analyzing-step";
import { AnalysisFailedStep, type AnalysisFailure } from "@/components/meals/analysis-failed-step";
import { ReviewStep } from "@/components/meals/review-step";
import { analyzeFood } from "@/lib/ai/analyze-food";
import { readAiKeys, useAiKeys } from "@/lib/ai/keys";
import { AnalyzeFoodError, type AnalysisRetry } from "@/lib/ai/types";
import { compressImage } from "@/lib/images/compress-image";
import { fileToBase64 } from "@/lib/images/file-to-base64";
import { generateId, inferMealType } from "@/lib/nutrition/calculations";
import { saveMealAction } from "@/lib/nutrition/actions";
import { normalizeFood, toMealFoodInput } from "@/lib/nutrition/food-values";
import type { FoodItem, MealType } from "@/types/nutrition";

type Step = "capture" | "analyzing" | "failed" | "review";
type Photo = { file: File; url: string };

function toAnalysisFailure(error: unknown): AnalysisFailure {
  if (error instanceof AnalyzeFoodError) {
    return { title: error.title, message: error.message, fixInSettings: error.fixInSettings };
  }
  return {
    title: "No pudimos analizar la foto",
    message: error instanceof Error ? error.message : "Probá de nuevo o usá otra foto.",
    fixInSettings: false,
  };
}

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
  const [retry, setRetry] = useState<AnalysisRetry | null>(null);
  const [failure, setFailure] = useState<AnalysisFailure | null>(null);
  const analysisRef = useRef<AbortController | null>(null);
  const [source, setSource] = useState<"photo" | "manual">(startsManual ? "manual" : "photo");
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [mealType, setMealType] = useState<MealType>(() => inferMealType());
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    return () => {
      if (photo) URL.revokeObjectURL(photo.url);
    };
  }, [photo]);

  // Al salir de la página no queda ningún pedido ni reintento andando.
  useEffect(() => () => analysisRef.current?.abort(), []);

  function handlePhotoSelected(file: File) {
    setPhoto({ file, url: URL.createObjectURL(file) });
    void analyzePhoto(file);
  }

  function handleCancelAnalysis() {
    analysisRef.current?.abort();
    setStep("capture");
  }

  function handleManualEntry() {
    analysisRef.current?.abort();
    setSource("manual");
    setFoods([]);
    setStep("review");
  }

  async function analyzePhoto(file: File) {
    analysisRef.current?.abort();
    const controller = new AbortController();
    const { signal } = controller;
    analysisRef.current = controller;
    setRetry(null);
    setStep("analyzing");

    try {
      const image = await compressImage(file);
      const base64 = await fileToBase64(image);
      const analysis = await analyzeFood({ base64, mimeType: image.type }, readAiKeys(), {
        signal,
        onRetry: setRetry,
      });
      if (signal.aborted) return;
      setFoods(analysis.foods.map((food) => normalizeFood({ ...food, id: generateId() })));
      setSource("photo");
      setStep("review");
    } catch (error) {
      // Cancelado: la pantalla ya es otra.
      if (signal.aborted) return;
      setFailure(toAnalysisFailure(error));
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
    return (
      <AnalyzingStep
        imageUrl={photo.url}
        retry={retry}
        onCancel={handleCancelAnalysis}
        onManualEntry={handleManualEntry}
      />
    );
  }

  if (step === "failed" && photo && failure) {
    return (
      <AnalysisFailedStep
        imageUrl={photo.url}
        failure={failure}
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
