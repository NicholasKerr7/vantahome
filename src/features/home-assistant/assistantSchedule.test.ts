import type { ConciergeRoutine } from '../../../shared/home-concierge/contract';
import type { Routine } from '../../store/routineModel';
import { nextRoutineDates, sameTimeTarget, scheduleLabel } from './assistantSchedule';

const draft: ConciergeRoutine = { name: 'Morning', explanation: 'Wake up gently.', hour: 2, minute: 30, days: [0],
  actions: [{ deviceId: 'one', values: { isOn: true } }] };

test('describes property time and skips a missing spring-forward wall minute', () => {
  expect(scheduleLabel(draft, false)).toBe('Sun · 2:30 AM');
  expect(scheduleLabel({ ...draft, days: [6, 0] }, true)).toBe('Weekends · 02:30');
  expect(scheduleLabel({ ...draft, days: [1, 2, 3, 4, 5], hour: 12 }, false)).toBe('Weekdays · 12:30 PM');
  const now = Date.parse('2026-03-07T13:00:00Z');
  expect(nextRoutineDates(draft, 'America/New_York', now)).toEqual(['Sun, Mar 15', 'Sun, Mar 22']);
  expect(nextRoutineDates(draft, 'America/Jamaica', now)).toEqual(['Sun, Mar 8', 'Sun, Mar 15']);
  expect(nextRoutineDates(draft, null, now)).toEqual([]);
});

test('warns only about enabled simulation routines in scope that overlap this weekday and time', () => {
  const saved: Routine = { id: 'routine', name: 'Weekend', source: { kind: 'flow', id: '1' }, enabled: true, simulationOnly: true,
    triggers: [{ type: 'time', hour: 2, minute: 30 }], conditions: [{ type: 'day', days: ['Sun', 'Sat'] }],
    actions: [{ type: 'toggle', deviceId: 'one', on: false }] };
  expect(sameTimeTarget(draft, [saved])).toBe(true);
  expect(sameTimeTarget({ ...draft, days: [1] }, [saved])).toBe(false);
  expect(sameTimeTarget(draft, [{ ...saved, enabled: false }])).toBe(false);
  expect(sameTimeTarget(draft, [{ ...saved, actions: [...saved.actions, { type: 'toggle', deviceId: 'hidden', on: true }] }])).toBe(false);
});
