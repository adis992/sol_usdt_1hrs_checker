// Bosanski prijevodi smjera kretanja (samo za prikaz; podaci ostaju isti).
export const DIR_LABEL: Record<string, string> = {
  bullish: 'RAST',
  bearish: 'PAD',
  neutral: 'NEUTRALNO',
};

export const dirLabel = (d: string): string => DIR_LABEL[d] ?? d.toUpperCase();
