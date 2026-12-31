/** TACO permite reproducir sus datos citando la fuente: la cita no se puede sacar. */
export function FoodSources() {
  return (
    <section className="flex flex-col gap-1 text-xs text-muted-foreground">
      <h2 className="font-medium">Fuentes de los alimentos</h2>
      <p>U.S. Department of Agriculture, Agricultural Research Service. FoodData Central.</p>
      <p lang="pt-BR">
        Tabela brasileira de composição de alimentos (TACO) / NEPA – UNICAMP. 4. ed. rev. e ampl.
        Campinas: NEPA-UNICAMP, 2011.
      </p>
    </section>
  );
}
