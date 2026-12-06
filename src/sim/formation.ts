import { FORMATION_GAP } from '../rulebook/rules';
import type { FormationLine } from '../rulebook/squad';

export interface FormationMember {
    radius: number;
    line: FormationLine;
}

interface Slot {
    x: number;
    z: number;
    frontRow: boolean;
}

interface Row {
    group: RowGroup;
    members: number[];
    width: number;
    depth: number;
}

type RowGroup = 'front' | 'back' | 'reserve' | 'rear';

// Front-line members go into one front row while it stays within maxFrontRowWidth; the ones that don't fit become
// reserve. Then back-line, reserve and rear members fill rows of up to maxWidth, each group starting a new row. Rows
// are centered on x = 0 and stacked backward from z = 0, each as deep as its biggest member, with FORMATION_GAP between
// members and between rows. Only the first row counts as the front row.
export function layoutFormation(members: FormationMember[], maxWidth: number, maxFrontRowWidth: number) {
    const rows: Row[] = [];
    const back: number[] = [];
    const reserve: number[] = [];
    const rear: number[] = [];

    function rowWidthWith(row: Row, index: number) {
        return row.width + FORMATION_GAP + members[index]!.radius * 2;
    }

    function addToRow(row: Row, index: number) {
        row.width = rowWidthWith(row, index);
        row.depth = Math.max(row.depth, members[index]!.radius * 2);
        row.members.push(index);
    }

    function startRow(group: RowGroup) {
        const row: Row = { group, members: [], width: -FORMATION_GAP, depth: 0 };
        rows.push(row);

        return row;
    }

    function fillRows(indexes: number[], group: RowGroup) {
        for (const index of indexes) {
            let row = rows.at(-1);
            if (!row || row.group !== group || rowWidthWith(row, index) > maxWidth) {
                row = startRow(group);
            }
            addToRow(row, index);
        }
    }

    members.forEach((member, index) => {
        if (member.line === 'back') {
            back.push(index);
            return;
        }
        if (member.line === 'rear') {
            rear.push(index);
            return;
        }

        const row = rows[0] ?? startRow('front');
        if (row.members.length === 0 || rowWidthWith(row, index) <= maxFrontRowWidth) {
            addToRow(row, index);
        } else {
            reserve.push(index);
        }
    });

    fillRows(back, 'back');
    fillRows(reserve, 'reserve');
    fillRows(rear, 'rear');

    const slots: Slot[] = Array.from({ length: members.length }, () => ({ x: 0, z: 0, frontRow: false }));
    let halfWidth = 0;
    let nextRowEdgeZ = 0;

    for (const row of rows) {
        const z = nextRowEdgeZ - row.depth / 2;
        let cursorX = -row.width / 2;

        for (const index of row.members) {
            const radius = members[index]!.radius;
            slots[index] = { x: cursorX + radius, z, frontRow: row === rows[0] };
            cursorX += radius * 2 + FORMATION_GAP;
        }

        halfWidth = Math.max(halfWidth, row.width / 2);
        nextRowEdgeZ -= row.depth + FORMATION_GAP;
    }

    return { slots, halfWidth, depth: -nextRowEdgeZ };
}
