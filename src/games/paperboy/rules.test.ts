import { describe, expect, it } from 'vitest';
import { advance, collide, deliver, newRun, ROUTE_LENGTH } from './rules';

describe('a delivery run', () => {
  it('awards deliveries and finishes at the end of the route', () => {
    const run = newRun();
    deliver(run);
    advance(run, ROUTE_LENGTH + 100);
    expect(run).toEqual({ distance: ROUTE_LENGTH, score: 100, lives: 3, outcome: 'won' });
    deliver(run);
    expect(run.score).toBe(100);
  });

  it('ends after the last collision and a new run resets everything', () => {
    const run = newRun();
    deliver(run);
    collide(run);
    collide(run);
    collide(run);
    collide(run);
    expect(run).toMatchObject({ lives: 0, outcome: 'lost' });
    expect(newRun()).toEqual({ distance: 0, score: 0, lives: 3, outcome: 'playing' });
  });

  it('does not advance an ended run or move backwards', () => {
    const run = newRun();
    advance(run, -50);
    expect(run.distance).toBe(0);
    collide(run);
    collide(run);
    collide(run);
    advance(run, 100);
    expect(run.distance).toBe(0);
  });
});
