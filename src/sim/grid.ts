import { FIELD_HALF_WIDTH, FIELD_END_Z, SPAWN_Z } from '../rulebook/rules';

const CELL_SIZE = 2;
const MARGIN = 4;
const MIN_X = -FIELD_HALF_WIDTH - MARGIN;
const MIN_Z = FIELD_END_Z - MARGIN;
const COLS = Math.ceil((2 * FIELD_HALF_WIDTH + 2 * MARGIN) / CELL_SIZE);
const ROWS = Math.ceil((SPAWN_Z - FIELD_END_Z + 2 * MARGIN) / CELL_SIZE);

interface Point {
    x: number;
    z: number;
}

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

export type SpatialGrid<T extends Point> = ReturnType<typeof createSpatialGrid<T>>;

function columnAt(x: number) {
    return Math.min(COLS - 1, Math.max(0, Math.floor((x - MIN_X) / CELL_SIZE)));
}

function rowAt(z: number) {
    return Math.min(ROWS - 1, Math.max(0, Math.floor((z - MIN_Z) / CELL_SIZE)));
}
