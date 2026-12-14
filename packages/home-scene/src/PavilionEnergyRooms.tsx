import { useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { getRoom } from './data';
import type { PavilionRoomAllocation } from './scene/pavilionEnergyFlow';
import { useAutomaticRoomScroll } from './useAutomaticRoomScroll';

interface Props { rooms: PavilionRoomAllocation[]; reducedMotion: boolean; formatPower: (kw: number) => string }

/** Keep one accessible room list, native manual scrolling and an explicit automatic-playback pause. */
export function PavilionEnergyRooms({ rooms, reducedMotion, formatPower }: Props) {
  const track = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const available = useAutomaticRoomScroll(track, content, paused, reducedMotion);
  const Icon = paused ? Play : Pause;
  return <div className="pavilion-energy-room-strip">
    <div ref={track} className="pavilion-energy-destinations" tabIndex={0} role="region" aria-label="Room energy use. Scroll horizontally for every room.">
      <div ref={content} className="pavilion-energy-room-items">
        {rooms.length ? rooms.map((room) => <span className="pavilion-energy-destination" key={room.roomId}>
          <span>{getRoom(room.roomId).name}</span><strong>{formatPower(room.kw)}</strong>
          {room.waitingCount > 0 && <small>{room.waitingCount} waiting</small>}
        </span>) : <span className="pavilion-energy-idle">No active household demand</span>}
      </div>
    </div>
    {available && <button type="button" className="pavilion-energy-scroll-toggle" aria-label={paused ? 'Resume automatic room scrolling' : 'Pause automatic room scrolling'}
      aria-pressed={paused} onClick={() => setPaused((value) => !value)}><Icon size={15} aria-hidden="true" /></button>}
  </div>;
}
