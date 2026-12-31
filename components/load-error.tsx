import { Button } from "@/components/ui/button";

interface LoadErrorProps {
  message: string;
  onRetry?: () => void;
}

export function LoadError({ message, onRetry }: LoadErrorProps) {
  return (
    <div className="flex flex-col items-center gap-4 py-8">
      <p role="alert" className="text-center text-sm text-muted-foreground">
        {message}
      </p>
      {onRetry && (
        <Button variant="outline" size="lg" onClick={onRetry}>
          Reintentar
        </Button>
      )}
    </div>
  );
}
