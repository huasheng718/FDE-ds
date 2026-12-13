import { describe, expect, it } from 'vitest';
import { getTimeOfDayPhase, resolveSceneLighting } from '../src/components/stage/stageGeometry';
import { KANBAN_COLUMNS } from '../src/components/taskKanbanModel';
const at = (hour: number, minute = 0) => new Date(2026, 11, 13, hour, minute);
describe('scene lighting compatibility exports', () => {
  it('preserves time boundaries', () => {
    expect([at(4, 59), at(5), at(8), at(17), at(19)].map(getTimeOfDayPhase)).toEqual(['night', 'dawn', 'day', 'dusk', 'night']);
  });
  it('disables time effects while preserving selected ambient theme', () => {
    const result = resolveSceneLighting('critical', false, at(23));
    expect(result.phase).toBe('night');
    expect(result.lighting).toMatchObject({ swatchColor: '#DC2626', isDarkScene: false, trackGlowOpacity: 0, sunLengthScale: 1 });
  });
  it('retains the original done-column ring styling', () => {
    expect(KANBAN_COLUMNS.find(column => column.status === 'done')?.dropRingClass).toBe('border-emerald-500 bg-emerald-50/75 ring-2 ring-emerald-500/30');
  });
});
