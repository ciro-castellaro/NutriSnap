"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { deleteMealAction } from "@/lib/nutrition/actions";

// Solo la Navigation API distingue las páginas de la app: `history.length` cuenta
// también otros sitios, y volver podría sacar al usuario de la app.
function canGoBack(): boolean {
  const { navigation } = window as { navigation?: { canGoBack: boolean } };
  return navigation?.canGoBack ?? false;
}

export function DeleteMealDialog({ mealId }: { mealId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    setDeleting(true);
    const result = await deleteMealAction(mealId);
    if (result.error) {
      toast.error(result.error);
      setDeleting(false);
      return;
    }

    toast.success("Comida eliminada");
    if (canGoBack()) router.back();
    else router.replace("/meals");
  }

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !deleting && setOpen(nextOpen)}>
      <DialogTrigger
        render={
          <Button variant="ghost" className="h-12 text-destructive hover:text-destructive">
            <Trash2 className="size-4" />
            Eliminar comida
          </Button>
        }
      />
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>¿Eliminar esta comida?</DialogTitle>
          <DialogDescription>
            Se borra de este dispositivo y no se puede recuperar.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" className="h-11" disabled={deleting} />}>
            Cancelar
          </DialogClose>
          <Button
            variant="destructive"
            className="h-11"
            onClick={handleDelete}
            disabled={deleting}
          >
            {deleting ? "Eliminando..." : "Eliminar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
