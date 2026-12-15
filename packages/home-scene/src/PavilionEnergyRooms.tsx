import { useRef } from 'react';
import { getRoom } from './data';
import type { PavilionRoomAllocation } from './scene/pavilionEnergyFlow';
import { useAutomaticRoomScroll } from './useAutomaticRoomScroll';

interface Props { rooms: PavilionRoomAllocation[]; reducedMotion: boolean; formatPower: (kw: number) => string }

/** Keep one accessible room list with automatic travel and native manual scrolling. */
export function PavilionEnergyRooms({ rooms, reducedMotion, formatPower }: Props) {
  const track = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  useAutomaticRoomScroll(track, content, reducedMotion);
  return <div className="pavilion-energy-room-strip">
    <div ref={track} className="pavilion-energy-destinations" tabIndex={0} role="region" aria-label="Room energy use. Scroll horizontally for every room.">
      <div ref={content} className="pavilion-energy-room-items">
        {rooms.length ? rooms.map((room) => <span className="pavilion-energy-destination" key={room.roomId}>
          <span>{getRoom(room.roomId).name}</span><strong>{formatPower(room.kw)}</strong>
          {room.waitingCount > 0 && <small>{room.waitingCount} waiting</small>}
        </span>) : <span className="pavilion-energy-idle">No active household demand</span>}
      </div>
    </div>
  </div>;
}
