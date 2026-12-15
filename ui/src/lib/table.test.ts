import { describe, expect, it } from "vitest";
import { type Body, glide, isMoving, restOf, speedOf, spill } from "./table";

const room = { left: 0, top: 0, right: 1000, bottom: 800 };
const still: Body = { x: 500, y: 400, vx: 0, vy: 0, r: 0, vr: 0 };

/** A fixed "random", turning through its values. */
const fixed = (...values: number[]) => {
  let i = 0;
  return () => values[i++ % values.length];
};

describe("the photos thrown on the table", () => {
  it("take the hand's speed from its last moves only", () => {
    const moves = [
      { x: 0, y: 0, at: 0 },
      { x: 100, y: 0, at: 900 },
      { x: 160, y: 40, at: 960 },
      { x: 200, y: 60, at: 1000 },
    ];
    expect(speedOf(moves, 1000)).toEqual({ x: 1, y: 0.5 });
    expect(speedOf(moves.slice(0, 1), 1000)).toEqual({ x: 0, y: 0 });
  });

  it("burst around where the pile lands, carried by its speed", () => {
    const from = { x: 300, y: 200 };
    const bodies = spill(4, from, { x: 2, y: 0 }, fixed(0.5, 0.5, 0.5, 0.5, 0.5, 0.5));
    expect(bodies).toHaveLength(4);
    for (const b of bodies) {
      expect(b.x).toBe(300);
      expect(b.y).toBe(200);
      // Half the pile's speed, plus their own away from it: the way it goes.
      expect(b.vx).toBeLessThan(1);
      expect(b.vx).toBeGreaterThan(-1);
    }
    const moving = spill(1, from, { x: 2, y: 0 }, fixed(0, 0, 0.5, 0.5, 0.5, 0.5))[0];
    expect(moving.vx).toBeGreaterThan(1);
  });

  it("slow down until they lie still", () => {
    let b: Body = { ...still, vx: 1, vy: -0.5, vr: 0.2 };
    const start = b.x;
    for (let i = 0; i < 200; i++) b = glide(b, 16, room);
    expect(b.x).toBeGreaterThan(start);
    expect(isMoving(b)).toBe(false);
    expect(b).toMatchObject({ vx: 0, vy: 0, vr: 0 });
  });

  it("bounce off the window's edges, losing speed", () => {
    const b = glide({ ...still, x: 990, vx: 1 }, 16, room);
    expect(b.x).toBe(room.right);
    expect(b.vx).toBeLessThan(0);
    expect(Math.abs(b.vx)).toBeLessThan(1);

    const up = glide({ ...still, y: 5, vy: -1 }, 16, room);
    expect(up.y).toBe(room.top);
    expect(up.vy).toBeGreaterThan(0);
  });

  it("are simply where they end, with less motion", () => {
    const end = restOf({ ...still, vx: 1.5, vy: 1.5 }, room);
    expect(isMoving(end)).toBe(false);
    expect(end.x).toBeLessThanOrEqual(room.right);
    expect(end.y).toBeLessThanOrEqual(room.bottom);
    expect(end.x).toBeGreaterThan(still.x);
  });
});
