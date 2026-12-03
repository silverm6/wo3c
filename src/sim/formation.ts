import { FORMATION_GAP } from '../rulebook/rules';

export interface FormationMember {
    radius: number;
    front: boolean;
}

export interface Slot {
    x: number;
    z: number;
    firstRow: boolean;
}

type Group = 'front' | 'back' | 'reserve';

interface Row {
    group: Group;
    members: number[];
    width: number;
    depth: number;
}

export function layoutFormation(members: FormationMember[], maxWidth: number, frontWidth: number) {
    const rows: Row[] = [];
    const back: number[] = [];
    const reserve: number[] = [];

    function widthWith(row: Row, index: number) {
        return row.width + FORMATION_GAP + members[index]!.radius * 2;
    }

    function addTo(row: Row, index: number) {
        row.width = widthWith(row, index);
        row.depth = Math.max(row.depth, members[index]!.radius * 2);
        row.members.push(index);
    }

    function startRow(group: Group) {
        const row: Row = { group, members: [], width: -FORMATION_GAP, depth: 0 };
        rows.push(row);

        return row;
    }

    function fill(indexes: number[], group: Group) {
        for (const index of indexes) {
            let row = rows.at(-1);
            if (!row || row.group !== group || widthWith(row, index) > maxWidth) {
                row = startRow(group);
            }
            addTo(row, index);
        }
    }

    members.forEach((member, index) => {
        if (!member.front) {
            back.push(index);
            return;
        }

        const row = rows[0] ?? startRow('front');
        if (row.members.length === 0 || widthWith(row, index) <= frontWidth) {
            addTo(row, index);
        } else {
            reserve.push(index);
        }
    });
    fill(back, 'back');
    fill(reserve, 'reserve');

    const slots: Slot[] = Array.from({ length: members.length }, () => ({ x: 0, z: 0, firstRow: false }));
    let halfWidth = 0;
    let edge = 0;

    for (const row of rows) {
        const z = edge - row.depth / 2;
        let left = -row.width / 2;

        for (const index of row.members) {
            const radius = members[index]!.radius;
            slots[index] = { x: left + radius, z, firstRow: row === rows[0] };
            left += radius * 2 + FORMATION_GAP;
        }

        halfWidth = Math.max(halfWidth, row.width / 2);
        edge -= row.depth + FORMATION_GAP;
    }

    return { slots, halfWidth, depth: -edge };
}
