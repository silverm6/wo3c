import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { AFTERNOON, blendDaylight, copyDaylight, type Daylight } from '../../render/lighting';
import { BOSS_INTERVAL } from '../../rulebook/difficulty';
import { clamp01, smoothstep } from '../../util/math';

const DUSK: Daylight = {
    sunColor: new Color3(1, 0.5, 0.28),
    sunIntensity: 2,
    sunDirection: new Vector3(-0.7, -0.28, 0.55),
    ambientColor: new Color3(0.6, 0.45, 0.62),
    ambientGroundColor: new Color3(0.22, 0.1, 0.08),
    ambientIntensity: 0.5,
    shadowOpacity: 1,
};

const NIGHT: Daylight = {
    sunColor: new Color3(0.5, 0.62, 1),
    sunIntensity: 1.15,
    sunDirection: new Vector3(-0.7, -0.6, 0.55),
    ambientColor: new Color3(0.4, 0.46, 0.75),
    ambientGroundColor: new Color3(0.1, 0.1, 0.18),
    ambientIntensity: 0.7,
    shadowOpacity: 0.55,
};

const PHASES = [AFTERNOON, DUSK, NIGHT];
const LAST_PHASE = PHASES.length - 1;
const TRANSITION_SECONDS = 20;

export function createTimeOfDay() {
    const daylight = copyDaylight(AFTERNOON);

    function daylightAt(runTime: number) {
        const phase = Math.min(LAST_PHASE, Math.floor(runTime / BOSS_INTERVAL));
        const from = PHASES[Math.max(0, phase - 1)]!;
        const to = PHASES[phase]!;

        const sincePhaseStart = runTime - phase * BOSS_INTERVAL;
        const progress = clamp01(sincePhaseStart / TRANSITION_SECONDS);
        const blend = smoothstep(progress);

        blendDaylight(from, to, blend, daylight);

        return daylight;
    }

    return { daylightAt };
}
