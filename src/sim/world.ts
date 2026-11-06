export const MAX_UNITS = 4096;

/**
 * Game state for every unit, stored as one typed array per field ("structure of arrays").
 * Unit `i` is the i-th entry of each array; live units occupy indices 0..count-1.
 * No Babylon imports: this only updates numbers, and rendering reads them.
 */
export function createWorld(max = MAX_UNITS) {
  let count = 0;
  const type = new Uint16Array(max);
  const team = new Uint8Array(max);
  const x = new Float32Array(max);
  const z = new Float32Array(max);
  const prevX = new Float32Array(max);
  const prevZ = new Float32Array(max);
  const vx = new Float32Array(max);
  const vz = new Float32Array(max);
  const hp = new Float32Array(max);
  const fields = [type, team, x, z, prevX, prevZ, vx, vz, hp];

  const spawn = (unitType: number, unitTeam: number, px: number, pz: number, health: number): number => {
    if (count >= max) return -1;
    const i = count++;
    type[i] = unitType;
    team[i] = unitTeam;
    x[i] = prevX[i] = px;
    z[i] = prevZ[i] = pz;
    vx[i] = vz[i] = 0;
    hp[i] = health;
    return i;
  };

  /** Removes unit `i` by moving the last unit into its slot, so indices are not stable. */
  const remove = (i: number): void => {
    const last = --count;
    if (i === last) return;
    for (const arr of fields) arr[i] = arr[last]!;
  };

  const tick = (dt: number): void => {
    for (let i = 0; i < count; i++) {
      prevX[i] = x[i]!;
      prevZ[i] = z[i]!;
      x[i] = x[i]! + vx[i]! * dt;
      z[i] = z[i]! + vz[i]! * dt;
    }
  };

  return {
    get count() {
      return count;
    },
    type,
    team,
    x,
    z,
    prevX,
    prevZ,
    vx,
    vz,
    hp,
    spawn,
    remove,
    tick,
  };
}

export type World = ReturnType<typeof createWorld>;
