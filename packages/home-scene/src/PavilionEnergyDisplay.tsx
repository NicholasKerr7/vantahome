import { ArrowDownLeft, ArrowUpRight, BatteryCharging, ChevronRight, Sun, UtilityPole, Zap } from 'lucide-react';
import { getRoom } from './data';
import type { PavilionEnergyFlow } from './scene/pavilionEnergyFlow';
import './pavilion-energy.css';

const SOURCES = [
  { id: 'solar', deviceId: 'utility-solar', label: 'Solar', Icon: Sun },
  { id: 'battery', deviceId: 'utility-battery', label: 'Storage', Icon: BatteryCharging },
  { id: 'grid', deviceId: 'utility-energy', label: 'JPS', Icon: UtilityPole },
  { id: 'generator', deviceId: 'utility-generator', label: 'Backup', Icon: Zap },
] as const;

interface Props {
  flow: PavilionEnergyFlow | null;
  unavailableReason: string;
  onInspect: (id: string) => void;
}

/** Preserve small sensor and lighting loads instead of rounding them to zero kilowatts. */
export function formatPavilionPower(kw: number | undefined): string {
  if (kw === undefined || !Number.isFinite(kw)) return '—';
  return kw > 0 && kw < 1 ? `${Math.round(kw * 1000)} W` : `${kw.toFixed(2)} kW`;
}

/** Read the same allocations as the physical cable display without changing device state. */
export function PavilionEnergyDisplay({ flow, unavailableReason, onInspect }: Props) {
  const rooms = flow?.rooms.filter((room) => room.requestedKw > 0) ?? [];
  return <div className="pavilion-energy-region"><section className="pavilion-energy-display" aria-label="Energy pavilion simulated power routing" data-flow-state={flow ? 'active' : 'paused'}>
    <div className="pavilion-energy-heading">
      <div><span className="pavilion-energy-kicker">POWER ROUTING <span>· SIMULATION</span></span>
        <strong>{flow ? <>{formatPavilionPower(flow.homeKw)} <small>to your home</small></> : 'Your energy, connected'}</strong>
      </div>
      <button type="button" className="pavilion-energy-inspect" aria-label="Inspect energy flow" onClick={() => onInspect('utility-energy')}><ChevronRight size={18} aria-hidden="true" /></button>
    </div>
    {flow ? <>
      <div className="pavilion-energy-sources" role="group" aria-label="Simulated source readings">
        {SOURCES.map(({ id, deviceId, label, Icon }) => {
          const source = flow.sources.find((entry) => entry.id === id);
          const active = source?.active === true;
          const charging = source?.direction === 'from-bus';
          const direction = active ? charging ? 'Charging' : 'Supplying' : 'Idle';
          return <button key={id} type="button" className={`pavilion-energy-source pavilion-source-${id}`} data-active={active}
            aria-label={`${label}: ${formatPavilionPower(source?.kw)}, ${direction}. Open controls.`} onClick={() => onInspect(deviceId)}>
            <span><Icon size={12} aria-hidden="true" />{label}</span>
            <strong>{formatPavilionPower(source?.kw)}{active ? charging ? <ArrowDownLeft size={12} aria-hidden="true" /> : <ArrowUpRight size={12} aria-hidden="true" /> : null}</strong>
          </button>;
        })}
      </div>
      <div className="pavilion-energy-destinations" tabIndex={0} role="region" aria-label="Room energy use. Scroll horizontally for every room.">
        {rooms.length ? rooms.map((room) => <span className="pavilion-energy-destination" key={room.roomId}>
          <span>{getRoom(room.roomId).name}</span><strong>{formatPavilionPower(room.kw)}</strong>
          {room.waitingCount > 0 && <small>{room.waitingCount} waiting</small>}
        </span>) : <span className="pavilion-energy-idle">No active household demand</span>}
      </div>
      {flow.unservedKw > 0.000001 && <p className="pavilion-energy-waiting">{formatPavilionPower(flow.unservedKw)} of requested demand is waiting for supply.</p>}
    </> : <p className="pavilion-energy-unavailable">{unavailableReason}</p>}
  </section></div>;
}
