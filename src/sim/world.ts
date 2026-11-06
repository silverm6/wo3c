export const MAX_UNITS = 4096;

export class World {
  count = 0;
  readonly type = new Uint16Array(MAX_UNITS);
  readonly team = new Uint8Array(MAX_UNITS);
  readonly x = new Float32Array(MAX_UNITS);
  readonly z = new Float32Array(MAX_UNITS);
  readonly prevX = new Float32Array(MAX_UNITS);
  readonly prevZ = new Float32Array(MAX_UNITS);
  readonly vx = new Float32Array(MAX_UNITS);
  readonly vz = new Float32Array(MAX_UNITS);
  readonly hp = new Float32Array(MAX_UNITS);

  spawn(type: number, team: number, x: number, z: number, hp: number): number {
    if (this.count >= MAX_UNITS) return -1;
    const i = this.count++;
    this.type[i] = type;
    this.team[i] = team;
    this.x[i] = this.prevX[i] = x;
    this.z[i] = this.prevZ[i] = z;
    this.vx[i] = this.vz[i] = 0;
    this.hp[i] = hp;
    return i;
  }

  remove(i: number): void {
    const last = --this.count;
    if (i === last) return;
    for (const arr of [this.type, this.team, this.x, this.z, this.prevX, this.prevZ, this.vx, this.vz, this.hp]) {
      arr[i] = arr[last]!;
    }
  }

  tick(dt: number): void {
    for (let i = 0; i < this.count; i++) {
      this.prevX[i] = this.x[i]!;
      this.prevZ[i] = this.z[i]!;
      this.x[i] = this.x[i]! + this.vx[i]! * dt;
      this.z[i] = this.z[i]! + this.vz[i]! * dt;
    }
  }
}
