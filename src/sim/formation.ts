import { FORMATION_GAP } from '@/rulebook/rules';

export interface FormationMember {
    radius: number;
    front: boolean;
}

export interface Slot {
    x: number;
    z: number;
}

interface Row {
    front: boolean;
    members: number[];
    width: number;
    depth: number;
}

export function layoutFormation(members: FormationMember[], maxWidth: number) {
    const rows: Row[] = [];

    members.forEach((member, index) => {
        const size = member.radius * 2;
        let row = rows.at(-1);
        if (!row || row.front !== member.front || row.width + FORMATION_GAP + size > maxWidth) {
            row = { front: member.front, members: [], width: -FORMATION_GAP, depth: 0 };
            rows.push(row);
        }
        row.width += FORMATION_GAP + size;
        row.depth = Math.max(row.depth, size);
        row.members.push(index);
    });

    const slots: Slot[] = Array.from({ length: members.length }, () => ({ x: 0, z: 0 }));
    let halfWidth = 0;
    let edge = 0;

    for (const row of rows) {
        const z = edge - row.depth / 2;
        let left = -row.width / 2;

        for (const index of row.members) {
            const radius = members[index]!.radius;
            slots[index] = { x: left + radius, z };
            left += radius * 2 + FORMATION_GAP;
        }

        halfWidth = Math.max(halfWidth, row.width / 2);
        edge -= row.depth + FORMATION_GAP;
    }

    return { slots, halfWidth, depth: -edge };
}
