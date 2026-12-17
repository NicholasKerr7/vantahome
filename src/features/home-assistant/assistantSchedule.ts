import type { ConciergeRoutine } from '../../../shared/home-concierge/contract';
import { readRoutineClock } from '../../services/routineClock';
import type { Routine } from '../../store/routineModel';
import type { Weekday } from '../../store/useHomeStore';

const days: readonly Weekday[] = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Describe the exact wall-clock schedule in the user's preferred display format. */
export function scheduleLabel(routine: ConciergeRoutine, use24Hour: boolean): string {
  const { hour, minute } = routine;
  const selected = days.filter((_, day) => routine.days.includes(day));
  const period = selected.length === 7 ? 'Daily' : selected.join() === 'Sun,Sat' ? 'Weekends'
    : selected.join() === 'Mon,Tue,Wed,Thu,Fri' ? 'Weekdays' : selected.join(', ');
  return `${period} · ${formatRoutineTime(hour, minute, use24Hour)}`;
}

/** Keep the proposed time and the editable review on the same property clock. */
export function formatRoutineTime(hour: number, minute: number, use24Hour: boolean): string {
  const hours = use24Hour ? String(hour).padStart(2, '0') : String(hour % 12 || 12);
  const suffix = use24Hour ? '' : hour < 12 ? ' AM' : ' PM';
  return `${hours}:${String(minute).padStart(2, '0')}${suffix}`;
}

/** Compute a sample of the next two matching property dates. Never substitute the phone's clock zone. */
export function nextRoutineDates(routine: ConciergeRoutine, timeZone: string | null, now: number): string[] {
  const clock = readRoutineClock(new Date(now), timeZone);
  if (!timeZone || !clock) return [];
  const offset = routine.hour * 60 + routine.minute - clock.hour * 60 - clock.minute;
  const weekday = days.indexOf(clock.day);
  const result: string[] = [];
  const formatter = new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'short', month: 'short', day: 'numeric' });
  for (let day = offset > 0 ? 0 : 1; day <= 21 && result.length < 2; day++) {
    const target = (weekday + day) % 7;
    if (!routine.days.includes(target)) continue;
    // A daylight-saving change can shift a UTC estimate. Correct the offset, then reject a skipped wall minute.
    const estimate = new Date(now + (day * 1440 + offset) * 60_000);
    const observed = readRoutineClock(estimate, timeZone);
    if (!observed) continue;
    let adjustment = (routine.hour - observed.hour) * 60 + routine.minute - observed.minute;
    if (adjustment > 720) adjustment -= 1440;
    if (adjustment < -720) adjustment += 1440;
    const instant = new Date(estimate.getTime() + adjustment * 60_000);
    const actual = readRoutineClock(instant, timeZone);
    if (actual?.day === days[target] && actual.hour === routine.hour && actual.minute === routine.minute) {
      result.push(formatter.format(instant));
    }
  }
  return result;
}

/** Flag overlapping simple schedules without surfacing names, other rooms, or conditional routines. */
export function sameTimeTarget(draft: ConciergeRoutine, saved: Routine[]): boolean {
  const targets = new Set(draft.actions.map(action => action.deviceId));
  return saved.some(routine => routine.enabled && routine.simulationOnly
    && routine.triggers.length === 1 && routine.triggers[0].type === 'time'
    && routine.triggers[0].hour === draft.hour && routine.triggers[0].minute === draft.minute
    && routine.conditions.every(condition => condition.type === 'day')
    && draft.days.some(day => routine.conditions.every(condition => condition.type === 'day' && condition.days.includes(days[day])))
    && routine.actions.length > 0 && routine.actions.every(action => 'deviceId' in action && targets.has(action.deviceId)));
}
