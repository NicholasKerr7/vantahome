import { useState } from 'react';
import { readEnergyProvenance } from './energyProvenance';
import type { EnergyRuntime } from './energySimulation';
import { ENERGY_ORIGIN_VIEWS, formatOriginDuration, formatOriginEnergy, formatSolarShare, originAccountingRows, originRingSegments, type EnergyOriginView } from './energyOriginPresentation';
import './energy-origin.css';

interface Props { runtime?: EnergyRuntime | null; canView: boolean; paused: boolean; pauseReason?: string }

/** Inspect delivered energy and stored origins without advancing or changing the simulation. */
export function EnergyOriginPanel({ runtime, canView, paused, pauseReason }: Props) {
  const [view, setView] = useState<EnergyOriginView>('home');
  if (!canView || !runtime) return <section className="energy-origin-panel energy-origin-empty" aria-label="Energy source tracking">
    <span className="energy-origin-kicker">ENERGY ORIGINS</span><h3>Every source, accounted for</h3>
    <p>{canView ? 'Start energy simulation in Power flow to track the home’s solar share and the origin of stored energy.' : 'Whole-home energy access is required to view source history.'}</p>
    <small>99% annual solar goal · Simulation first</small>
  </section>;
  const summary = readEnergyProvenance(runtime);
  const battery = view === 'battery';
  const segments = originRingSegments(summary, battery);
  const total = battery ? summary.batteryKwh : summary.totalDeliveredKwh;
  const inactive = paused || !runtime.enabled;
  return <section className="energy-origin-panel" aria-label="Energy source tracking" data-view={view}>
    <div className="energy-origin-hero">
      <div className="energy-origin-orbit" aria-hidden="true"><svg viewBox="0 0 100 100" focusable="false">
        <circle cx="50" cy="50" r="45" className="energy-origin-outer" />
        <circle cx="50" cy="50" r="37" className="energy-origin-track" />
        {segments.map((segment) => <circle key={segment.id} cx="50" cy="50" r="37" pathLength="100" fill="none" stroke={segment.color}
          strokeWidth="5" strokeDasharray={`${segment.length} ${100 - segment.length}`} strokeDashoffset={-segment.offset} transform="rotate(-90 50 50)" />)}
        <path d="M44 53 49 43 54 49 59 40 M42 60H60" className="energy-origin-mark" />
      </svg></div>
      <div className="energy-origin-headline"><span className="energy-origin-kicker">{battery ? 'BATTERY ORIGIN' : 'SOLAR TO HOME'}</span>
        <strong>{battery ? formatOriginEnergy(summary.batteryKwh) : formatSolarShare(summary.solarPercent)}</strong>
        <span>{battery ? 'Known sources + opening charge' : '99% annual goal · Simulated share'}</span>
        <small>{`${inactive ? 'Tracking paused · ' : ''}${formatOriginDuration(summary.trackedSeconds)}`}</small>
      </div>
    </div>
    <div className="energy-origin-tabs" role="group" aria-label="Source ledger view">
      {ENERGY_ORIGIN_VIEWS.map((tab) => <button key={tab.id} type="button" aria-pressed={view === tab.id} onClick={() => setView(tab.id)}>{tab.label}</button>)}
    </div>
    {view === 'accounting' ? <div className="energy-origin-ledger" aria-label="Tracked energy accounting">
      {originAccountingRows(summary).map((row) => <div className="energy-origin-account" key={row.label}><span>{row.label}</span><strong>{row.value}</strong></div>)}
      <p className="energy-origin-method">Imports include battery charging. Losses are not modeled.</p>
    </div> : <div className="energy-origin-ledger" aria-label={battery ? 'Stored energy by original source' : 'Home energy by original source'}>
      {summary.sourceRows.map((row) => {
        const value = battery ? row.storedKwh : row.deliveredKwh;
        return <div className="energy-origin-source" data-source={row.id} key={row.id}>
          <span className="energy-origin-dot" aria-hidden="true" /><div><strong>{row.label}</strong><small>{battery
            ? total > 0 ? `${Math.floor(value / total * 1000) / 10}% of stored energy` : 'No stored energy'
            : `${formatOriginEnergy(row.directKwh)} direct · ${formatOriginEnergy(row.batteryDeliveredKwh)} via battery`}</small></div>
          <b>{formatOriginEnergy(value)}</b>
        </div>;
      })}
    </div>}
    {summary.unservedKwh > 0 && <p className="energy-origin-warning">{formatOriginEnergy(summary.unservedKwh)} unserved · Solar share covers supplied energy only.</p>}
    <p className="energy-origin-note">{inactive && paused ? pauseReason : view === 'battery'
      ? 'Battery sources use a proportional mix. Opening charge remains unknown.'
      : view === 'accounting' ? 'Since tracking began · No annual projection or measured equipment data.'
        : summary.hasTrackedEnergy ? 'Unknown origin stays in the total. This sample does not prove annual performance.' : 'No energy delivered yet. Existing charge is unknown, never assumed solar.'}</p>
  </section>;
}
