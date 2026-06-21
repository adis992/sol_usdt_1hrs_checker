'use client';
import type { TFAnalysis } from '@/lib/types';
import { dirLabel } from '@/lib/labels';
import { Info } from './Info';

function Stat({ label, value, color = 'text-white', hint }: {
  label: string; value: string | number; color?: string; hint?: string;
}) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wider text-neutral flex items-center">
        {label}{hint && <Info text={hint} />}
      </div>
      <div className={`text-sm font-mono ${color}`}>{value}</div>
    </div>
  );
}

function Bar({ pct, color }: { pct: number; color: string }) {
  return (
    <div className="h-2 bg-white/5 rounded overflow-hidden">
      <div className="h-full" style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

export function SignalPanel({ tf }: { tf: TFAnalysis }) {
  const dirColor = tf.direction === 'bullish' ? '#00e599' : tf.direction === 'bearish' ? '#ff3b6b' : '#8aa0b8';
  return (
    <div className="glass p-5 space-y-4">
      <div className="flex justify-between items-start">
        <div>
          <div className="text-xs uppercase tracking-[0.25em] text-neutral">Signal · {tf.tf.toUpperCase()}</div>
          <div className="text-3xl font-bold mt-1" style={{ color: dirColor }}>
            {dirLabel(tf.direction)}
          </div>
        </div>
        <div className="text-right">
          <div className="text-[10px] uppercase tracking-wider text-neutral">Cijena</div>
          <div className="text-2xl font-mono text-white">${tf.price.toFixed(3)}</div>
        </div>
      </div>

      {tf.direction === 'neutral' && (
        <div className="text-[11px] text-neutral bg-white/5 rounded px-2 py-1.5">
          Nema jasnog signala u ovom okviru – plan trgovine ispod je samo orijentacioni.
        </div>
      )}

      <div>
        <div className="flex justify-between text-[10px] uppercase tracking-wider text-neutral mb-1">
          <span>Rast {tf.bullishProb}%</span><span>Pad {tf.bearishProb}%</span>
        </div>
        <div className="h-2 bg-white/5 rounded overflow-hidden flex">
          <div className="h-full bg-bull" style={{ width: `${tf.bullishProb}%` }} />
          <div className="h-full bg-bear" style={{ width: `${tf.bearishProb}%` }} />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Stat label="Trend" value={`${tf.trendStrength}/100`} hint="Koliko je trend jak. 0 = nema trenda, 100 = vrlo snažan trend." />
        <Stat label="Momentum" value={`${tf.momentumScore}/100`} hint="Zamah cijene. Iznad 50 = raste, ispod 50 = pada." />
        <Stat label="Volatilnost" value={`${tf.volatilityScore}/100`} hint="Koliko cijena divlja. Veće = veće oscilacije i veći rizik." />
        <Stat label="Iscrpljenost" value={`${tf.exhaustion}/100`} color={tf.exhaustion > 70 ? 'text-bear' : 'text-white'} hint="Koliko je potez 'umoran'. Visoko = potez bi mogao stati ili se okrenuti." />
        <Stat label="Vjer. preokreta" value={`${tf.reversalProb}%`} hint="Vjerovatnoća da se smjer okrene (npr. iz rasta u pad)." />
        <Stat label="Vjer. nastavka" value={`${tf.continuationProb}%`} hint="Vjerovatnoća da se trenutni smjer nastavi. Zbir s preokretom je ~100%." />
      </div>

      <div>
        <div className="text-[10px] uppercase tracking-wider text-neutral mb-1 flex items-center">
          Pritisak tržišta<Info text="Odnos kupaca i prodavača u zadnjih 20 svijeća. Više kupaca = pritisak naviše." />
        </div>
        <div className="flex h-3 rounded overflow-hidden">
          <div className="bg-bull" style={{ width: `${tf.marketPressure.buyers}%` }} />
          <div className="bg-bear" style={{ width: `${tf.marketPressure.sellers}%` }} />
        </div>
        <div className="flex justify-between text-[10px] mt-1 text-neutral">
          <span className="text-bull">Kupci {tf.marketPressure.buyers}%</span>
          <span className="text-bear">Prodavači {tf.marketPressure.sellers}%</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 pt-3 border-t border-border">
        <Stat label="Ulaz" value={`${tf.entry.low} – ${tf.entry.high}`} color="text-accent" hint="Predloženi raspon cijene za ulazak u trgovinu." />
        <Stat label="Stop loss" value={`$${tf.stopLoss}`} color="text-bear" hint="Cijena na kojoj izlaziš s gubitkom da zaštitiš kapital." />
        <Stat label="TP1 / TP2 / TP3" value={tf.takeProfit.map((t) => `$${t}`).join(' · ')} color="text-bull" hint="Ciljevi za izlazak s profitom (TP1 prvi, TP3 zadnji)." />
        <Stat label="Rizik / Nagrada" value={`1 : ${tf.riskReward}`} color="text-gold" hint="1:3 znači da rizikuješ 1 da bi zaradio 3. Veće je bolje (1:2 ili više)." />
        <Stat label="Nivo proboja" value={`$${tf.breakoutLevel.toFixed(3)}`} hint="Cijena koja, ako se probije, potvrđuje smjer kretanja." />
        <Stat label="Očekivani raspon" value={`${tf.expectedRange.low} – ${tf.expectedRange.high}`} hint="Raspon u kojem se cijena vjerovatno kreće u narednom periodu." />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t border-border">
        <div>
          <div className="text-[10px] uppercase tracking-wider text-bull mb-1 flex items-center">
            Potvrđuje ({tf.confirming.length})<Info text="Indikatori koji podržavaju trenutni smjer." />
          </div>
          <div className="flex flex-wrap gap-1">
            {tf.confirming.map((c) => (
              <span key={c} className="text-[10px] px-2 py-0.5 rounded bg-bull/10 text-bull border border-bull/30">{c}</span>
            ))}
            {!tf.confirming.length && <span className="text-[10px] text-neutral">nema</span>}
          </div>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-wider text-bear mb-1 flex items-center">
            Poništava ({tf.invalidating.length})<Info text="Indikatori koji se protive trenutnom smjeru." />
          </div>
          <div className="flex flex-wrap gap-1">
            {tf.invalidating.map((c) => (
              <span key={c} className="text-[10px] px-2 py-0.5 rounded bg-bear/10 text-bear border border-bear/30">{c}</span>
            ))}
            {!tf.invalidating.length && <span className="text-[10px] text-neutral">nema</span>}
          </div>
        </div>
      </div>
    </div>
  );
}
