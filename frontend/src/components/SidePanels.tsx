'use client';
import type { MasterAnalysis } from '@/lib/types';
import { dirLabel } from '@/lib/labels';
import { Info } from './Info';

function Card({ title, accent = 'text-accent', hint, children }: {
  title: string; accent?: string; hint?: string; children: React.ReactNode;
}) {
  return (
    <div className="glass p-4">
      <div className={`text-xs uppercase tracking-[0.25em] mb-2 flex items-center ${accent}`}>
        {title}{hint && <Info text={hint} />}
      </div>
      {children}
    </div>
  );
}

const DANGER_LABEL: Record<string, string> = { low: 'NISKA', medium: 'SREDNJA', high: 'VISOKA' };

export function SidePanels({ data }: { data: MasterAnalysis }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      <Card title="Aktivnost kitova" accent="text-gold" hint="Velike transakcije ('kitovi'). Pokazuje da li veliki igrači kupuju ili prodaju.">
        <div className="flex justify-between items-end mb-2">
          <div className="text-2xl font-bold text-gold">{data.whale.score.toFixed(0)}/100</div>
          <div className="text-[10px] text-neutral">zadnjih 10 svijeća</div>
        </div>
        <ul className="text-[11px] text-white/70 space-y-1 max-h-28 overflow-y-auto">
          {data.whale.events.length ? data.whale.events.map((e, i) => <li key={i}>• {e}</li>) :
            <li className="text-neutral">Nema uočenih poteza kitova</li>}
        </ul>
      </Card>

      <Card title="Pametni novac / Likvidnost" hint="Mjesta gdje ima puno naloga; tu cijena često 'lovi' stopove prije nego nastavi.">
        <div className="text-sm">
          {data.liquidity.sweepDetected ?
            <span className="text-gold">⚡ Otkriveno čišćenje likvidnosti</span> :
            <span className="text-neutral">Nema nedavnog čišćenja</span>}
        </div>
        <div className="grid grid-cols-2 gap-3 mt-2 text-xs">
          <div>
            <div className="text-[10px] uppercase text-neutral">Likvidnost (kupnja)</div>
            <div className="font-mono text-bull">${data.liquidity.nearestBuyLiq}</div>
          </div>
          <div>
            <div className="text-[10px] uppercase text-neutral">Likvidnost (prodaja)</div>
            <div className="font-mono text-bear">${data.liquidity.nearestSellLiq}</div>
          </div>
        </div>
      </Card>

      <Card title="Manipulacija tržištem" accent="text-bear" hint="Znakovi vještačkog guranja cijene (npr. lov na stopove, pump/dump).">
        <div className="text-2xl font-bold text-bear">{data.manipulation.score}/100</div>
        <ul className="text-[11px] text-white/70 space-y-1 mt-2 max-h-28 overflow-y-auto">
          {data.manipulation.flags.length ? data.manipulation.flags.map((e, i) => <li key={i}>• {e}</li>) :
            <li className="text-neutral">Nema tragova manipulacije</li>}
        </ul>
      </Card>

      <Card title="Zona opasnosti" hint="Ukupna procjena rizika trenutno (kombinuje manipulaciju, iscrpljenost i sl.)." accent={
        data.danger.level === 'high' ? 'text-bear' : data.danger.level === 'medium' ? 'text-gold' : 'text-bull'
      }>
        <div className="text-2xl font-bold uppercase">{DANGER_LABEL[data.danger.level] ?? data.danger.level}</div>
        <ul className="text-[11px] text-white/70 mt-2 space-y-1 max-h-28 overflow-y-auto">
          {data.danger.messages.length ? data.danger.messages.map((e, i) => <li key={i}>⚠ {e}</li>) :
            <li className="text-neutral">Sve čisto</li>}
        </ul>
      </Card>

      <Card title="Vjerovatnoća preokreta" accent="text-accent" hint="Procjena šanse da se trenutni smjer okrene.">
        <div className="text-2xl font-bold text-accent">{data.reversal.probability}%</div>
        <ul className="text-[11px] text-white/70 mt-2 space-y-1">
          {data.reversal.reasons.length ? data.reversal.reasons.map((e, i) => <li key={i}>• {e}</li>) :
            <li className="text-neutral">Dominira nastavak trenda</li>}
        </ul>
      </Card>

      <Card title="Trgovina visoke vjerovatnoće" accent="text-bull" hint="Najbolja prilika kada se više vremenskih okvira slaže u istom smjeru.">
        {data.highProbabilityTrade ? (
          <div className="text-xs space-y-1">
            <div className="text-lg font-bold">
              <span className={data.highProbabilityTrade.direction === 'bullish' ? 'text-bull' : 'text-bear'}>
                {dirLabel(data.highProbabilityTrade.direction)}
              </span>{' '}
              na {data.highProbabilityTrade.tf.toUpperCase()} · {data.highProbabilityTrade.confidence}%
            </div>
            <div>Ulaz: <span className="font-mono">{data.highProbabilityTrade.entry.low} – {data.highProbabilityTrade.entry.high}</span></div>
            <div>SL: <span className="font-mono text-bear">${data.highProbabilityTrade.stopLoss}</span></div>
            <div>TP-ovi: <span className="font-mono text-bull">{data.highProbabilityTrade.takeProfit.join(' · ')}</span></div>
            <div>R/R: <span className="font-mono text-gold">1:{data.highProbabilityTrade.riskReward}</span></div>
          </div>
        ) : <div className="text-neutral text-sm">Trenutno nema dostupne trgovine visoke sigurnosti.</div>}
      </Card>
    </div>
  );
}
