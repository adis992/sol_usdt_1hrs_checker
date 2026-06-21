'use client';

export function Header({ symbol, price, change24h }: { symbol: string; price: number; change24h?: number }) {
  const up = (change24h ?? 0) >= 0;
  return (
    <header className="flex items-center justify-between mb-5">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-accent to-bull flex items-center justify-center font-bold text-black/80">
          AI
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-[0.3em] text-neutral">Institucionalni terminal</div>
          <div className="text-lg font-bold">{symbol} · AI Analitika</div>
        </div>
      </div>
      <div className="text-right">
        <div className="text-[10px] uppercase tracking-[0.3em] text-neutral">Cijena uživo</div>
        <div className="text-2xl font-mono">${price.toFixed(3)}</div>
        {change24h != null && (
          <div className={`text-xs font-mono ${up ? 'text-bull' : 'text-bear'}`}>
            {up ? '▲' : '▼'} {change24h.toFixed(2)}% (24h)
          </div>
        )}
      </div>
    </header>
  );
}
