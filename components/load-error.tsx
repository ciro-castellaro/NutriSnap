export function LoadError({ message }: { message: string }) {
  return (
    <p role="alert" className="py-8 text-center text-sm text-muted-foreground">
      {message}
    </p>
  );
}
