import { describe, expect, it } from 'vitest';
import { layoutFormation, type FormationMember } from '../formation';
import { createSpatialGrid } from '../grid';

describe('layoutFormation', () => {
    const frontMembers = Array.from({ length: 7 }, (): FormationMember => ({ radius: 0.5, line: 'front' }));
    const backMembers = Array.from({ length: 5 }, (): FormationMember => ({ radius: 0.3, line: 'back' }));
    const members = [...frontMembers, ...backMembers];
    const { slots, halfWidth, depth } = layoutFormation(members, 4, 8);

    it('keeps every row inside the width and centred', () => {
        expect(halfWidth).toBeLessThanOrEqual(4);

        for (const [index, slot] of slots.entries()) {
            expect(Math.abs(slot.x) + members[index]!.radius).toBeLessThanOrEqual(halfWidth + 1e-9);
        }
    });

    it('puts the front line ahead of the back line', () => {
        const front = slots.slice(0, 7).map((slot) => slot.z);
        const back = slots.slice(7).map((slot) => slot.z);

        expect(Math.min(...front)).toBeGreaterThan(Math.max(...back));
        expect(depth).toBeGreaterThan(0);
    });

    it('keeps every front unit in the first row', () => {
        const front = slots.slice(0, 7);
        const back = slots.slice(7);
        const frontAllInFirstRow = front.every((slot) => slot.frontRow);
        const backAnyInFirstRow = back.some((slot) => slot.frontRow);

        expect(frontAllInFirstRow).toBe(true);
        expect(backAnyInFirstRow).toBe(false);
    });

    it('holds front units that do not fit the first row in reserve behind the back line', () => {
        const crowded = layoutFormation(members, 4, 4).slots;
        const reserve = crowded.slice(0, 7).filter((slot) => !slot.frontRow);
        const back = crowded.slice(7);

        expect(reserve).toHaveLength(4);

        const reserveZs = reserve.map((slot) => slot.z);
        const backZs = back.map((slot) => slot.z);

        expect(Math.max(...reserveZs)).toBeLessThan(Math.min(...backZs));
    });

    it('puts the rear line behind every other row, reserve included', () => {
        const rearMember: FormationMember = { radius: 0.8, line: 'rear' };
        const withRear = [rearMember, ...members];
        const crowded = layoutFormation(withRear, 4, 4).slots;
        const rearZ = crowded[0]!.z;
        const otherZs = crowded.slice(1).map((slot) => slot.z);

        expect(rearZ).toBeLessThan(Math.min(...otherZs));
        expect(crowded[0]!.frontRow).toBe(false);
    });

    it('does not overlap members', () => {
        for (const [index, slot] of slots.entries()) {
            for (let other = index + 1; other < slots.length; other++) {
                const gap = Math.hypot(slot.x - slots[other]!.x, slot.z - slots[other]!.z);

                expect(gap).toBeGreaterThanOrEqual(members[index]!.radius + members[other]!.radius);
            }
        }
    });
});

describe('createGrid', () => {
    it('returns everything within the radius and skips far items', () => {
        const near = { x: 1, z: 1 };
        const edge = { x: 2.9, z: 1 };
        const far = { x: -5, z: 12 };
        const grid = createSpatialGrid<{ x: number; z: number }>();
        grid.rebuild([near, edge, far]);

        const found = grid.findNear(1, 1, 2, []);

        expect(found).toContain(near);
        expect(found).toContain(edge);
        expect(found).not.toContain(far);
    });

    it('forgets items from the previous build', () => {
        const grid = createSpatialGrid<{ x: number; z: number }>();
        grid.rebuild([{ x: 0, z: 0 }]);

        grid.rebuild([]);
        const found = grid.findNear(0, 0, 3, []);

        expect(found).toHaveLength(0);
    });
});
