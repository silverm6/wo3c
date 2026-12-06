import { FIELD_HALF_WIDTH, FIELD_END_Z, SPAWN_Z } from '../rulebook/rules';

interface Point {
    x: number;
    z: number;
}

const CELL_SIZE = 2;
const MARGIN = 4;
const COLS = Math.ceil((2 * FIELD_HALF_WIDTH + 2 * MARGIN) / CELL_SIZE);
const ROWS = Math.ceil((SPAWN_Z - FIELD_END_Z + 2 * MARGIN) / CELL_SIZE);

// Buckets items into 2-unit square cells covering the field plus a 4-unit margin; anything outside lands in the edge
// cells.
export function createSpatialGrid<T extends Point>() {
    const cells: T[][] = Array.from({ length: COLS * ROWS }, () => []);

    function rebuild(items: T[]) {
        for (const cell of cells) {
            cell.length = 0;
        }

        for (const item of items) {
            cells[rowAt(item.z) * COLS + columnAt(item.x)]!.push(item);
        }
    }

    // Returns everything in the cells that overlap the square around the point, so callers still check the real
    // distance.
    function findNear(x: number, z: number, radius: number, results: T[]) {
        results.length = 0;

        const lastColumn = columnAt(x + radius);
        const lastRow = rowAt(z + radius);
        for (let cellZ = rowAt(z - radius); cellZ <= lastRow; cellZ++) {
            for (let cellX = columnAt(x - radius); cellX <= lastColumn; cellX++) {
                results.push(...cells[cellZ * COLS + cellX]!);
            }
        }

        return results;
    }

    return { rebuild, findNear };
}

function columnAt(x: number) {
    const minX = -FIELD_HALF_WIDTH - MARGIN;

    return Math.min(COLS - 1, Math.max(0, Math.floor((x - minX) / CELL_SIZE)));
}

function rowAt(z: number) {
    const minZ = FIELD_END_Z - MARGIN;

    return Math.min(ROWS - 1, Math.max(0, Math.floor((z - minZ) / CELL_SIZE)));
}
