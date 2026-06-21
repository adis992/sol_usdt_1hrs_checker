'use client';

/**
 * Mali "i" znak koji na prelazak mišem (hover) prikazuje objašnjenje na bosanskom.
 * Pomaže korisniku da razumije šta koja metrika znači (npr. R/R, Iscrpljenost...).
 */
export function Info({ text }: { text: string }) {
  return (
    <span
      title={text}
      aria-label={text}
      className="ml-1 inline-flex items-center justify-center w-3.5 h-3.5 rounded-full border border-neutral/40 text-[8px] leading-none text-neutral cursor-help align-middle select-none"
    >
      i
    </span>
  );
}
