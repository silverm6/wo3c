import { FIELD_HALF_WIDTH, FIELD_END_Z, SPAWN_Z } from '../rulebook/rules';

const CELL = 2;
const MARGIN = 4;
const MIN_X = -FIELD_HALF_WIDTH - MARGIN;
const MIN_Z = FIELD_END_Z - MARGIN;
const COLS = Math.ceil((2 * FIELD_HALF_WIDTH + 2 * MARGIN) / CELL);
const ROWS = Math.ceil((SPAWN_Z - FIELD_END_Z + 2 * MARGIN) / CELL);

interface Point {
    x: number;
    z: number;
}

export function createGrid<T extends Point>() {
    const cells: T[][] = Array.from({ length: COLS * ROWS }, () => []);

    function build(items: T[]) {
        for (const cell of cells) {
            cell.length = 0;
        }
        for (const item of items) {
            cells[row(item.z) * COLS + column(item.x)]!.push(item);
        }
    }

    function query(x: number, z: number, radius: number, out: T[]) {
        out.length = 0;
        const lastColumn = column(x + radius);
        const lastRow = row(z + radius);
        for (let cz = row(z - radius); cz <= lastRow; cz++) {
            for (let cx = column(x - radius); cx <= lastColumn; cx++) {
                out.push(...cells[cz * COLS + cx]!);
            }
        }
        return out;
    }

    return { build, query };
}

export type Grid<T extends Point> = ReturnType<typeof createGrid<T>>;

function column(x: number) {
    return Math.min(COLS - 1, Math.max(0, Math.floor((x - MIN_X) / CELL)));
}

function row(z: number) {
    return Math.min(ROWS - 1, Math.max(0, Math.floor((z - MIN_Z) / CELL)));
}
