export function PageHeader({ title, sub }: { title: string; sub?: string }) {
  return (
    <header className="mb-6 md:mb-8">
      <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{title}</h1>
      {sub && <p className="mt-1 text-sm text-ink/60 md:text-base">{sub}</p>}
    </header>
  );
}
