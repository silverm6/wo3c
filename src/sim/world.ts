export const MAX_UNITS = 4096;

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

  function spawn(unitType: number, unitTeam: number, px: number, pz: number, health: number) {
    if (count >= max) {
      return -1;
    }

    const i = count++;
    type[i] = unitType;
    team[i] = unitTeam;
    x[i] = prevX[i] = px;
    z[i] = prevZ[i] = pz;
    vx[i] = vz[i] = 0;
    hp[i] = health;

    return i;
  }

  function remove(i: number) {
    const last = --count;
    if (i === last) {
      return;
    }
    for (const arr of fields) arr[i] = arr[last]!;
  }

  function clear() {
    count = 0;
  }

  function tick(dt: number) {
    for (let i = 0; i < count; i++) {
      prevX[i] = x[i]!;
      prevZ[i] = z[i]!;
      x[i] = x[i]! + vx[i]! * dt;
      z[i] = z[i]! + vz[i]! * dt;
    }
  }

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
    clear,
    tick,
  };
}

export type World = ReturnType<typeof createWorld>;
