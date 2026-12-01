import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { Document, NodeIO, type Material, type Node, type TypedArray } from '@gltf-transform/core';
import MdlxModel from 'mdx-m3-viewer/dist/cjs/parsers/mdlx/model';
import type { Animation } from 'mdx-m3-viewer/dist/cjs/parsers/mdlx/animations';
import type GenericObject from 'mdx-m3-viewer/dist/cjs/parsers/mdlx/genericobject';
import type Layer from 'mdx-m3-viewer/dist/cjs/parsers/mdlx/layer';
import { decodeBlp } from './blp';
import { openMpq } from './mpq';

type BaseClip = 'stand' | 'walk' | 'death';

interface UnitSource {
    model: string;
    clips?: Partial<Record<BaseClip, string>>;
    attacks?: string[];
}

const DEFAULT_INSTALL = 'C:/Games/Warcraft III';
const ARCHIVES = ['War3Patch.mpq', 'War3xlocal.mpq', 'War3x.mpq', 'War3.mpq'];
const OUTPUT = 'assets/units';
const TEAM_COLOR = '#b01a1a';
const WORLD_SCALE = 0.01;
const Z_UP_TO_Y_UP: [number, number, number, number] = [-Math.SQRT1_2, 0, 0, Math.SQRT1_2];
const SAMPLE_MS = 1000 / 30;
const HIDDEN_ALPHA = 0.5;
const MAX_INFLUENCES = 4;
const MASK_CUTOFF = 0.75;
const NO_INTERPOLATION = 0;
const LINEAR = 1;
const HERMITE = 2;
const FILTER_TRANSPARENT = 1;
const FILTER_BLEND = 2;
const FILTER_ADDITIVE = 3;
const LAYER_UNSHADED = 1;
const LAYER_TWO_SIDED = 16;
const TEAM_COLOR_TEXTURE = 1;
const NO_PARENT = -1;

const UNITS: Record<string, UnitSource> = {
    skeleton: { model: 'Units/Undead/Skeleton/Skeleton.mdx' },
    skeleton_archer: { model: 'Units/Creeps/SkeletonArcher/SkeletonArcher.mdx' },
    crypt_fiend: { model: 'Units/Undead/CryptFiend/CryptFiend.mdx' },
    gargoyle: { model: 'Units/Undead/Gargoyle/Gargoyle.mdx' },
    troll_headhunter: { model: 'Units/Orc/HeadHunter/HeadHunter.mdx', attacks: ['Attack Range'] },
    kodo_beast: { model: 'Units/Orc/KotoBeast/KotoBeast.mdx', clips: { stand: 'oldStand' } },
    wyvern_rider: { model: 'Units/Orc/WyvernRider/WyvernRider.mdx' },
    gnoll: { model: 'Units/Creeps/Gnoll/Gnoll.mdx' },
    murloc: { model: 'Units/Creeps/Murloc/Murloc.mdx' },
    centaur: { model: 'Units/Creeps/Centaur/Centaur.mdx' },
    ogre: { model: 'Units/Creeps/Ogre/Ogre.mdx' },
    satyr: { model: 'Units/Creeps/Satyr/Satyr.mdx' },
    spider: { model: 'Units/Creeps/Spider/Spider.mdx' },
    felhound: { model: 'Units/Demon/Felhound/Felhound.mdx' },
    infernal: { model: 'Units/Demon/Infernal/Infernal.mdx' },
    doom_guard: { model: 'Units/Demon/DoomGuard/DoomGuard.mdx' },
    rock_golem: { model: 'Units/Creeps/RockGolem/RockGolem.mdx' },
    naga_myrmidon: { model: 'Units/Naga/NagaMyrmidon/NagaMyrmidon.mdx' },
};

const Model = (MdlxModel as unknown as { default?: typeof MdlxModel }).default ?? MdlxModel;
type MdxModel = InstanceType<typeof Model>;
type Vector = number[];

const install = process.argv[2] ?? DEFAULT_INSTALL;
const only = process.argv.slice(3);
const archives = ARCHIVES.map((name) => openMpq(join(install, name)));
const io = new NodeIO();
mkdirSync(OUTPUT, { recursive: true });

function extract(name: string) {
    const path = name.replaceAll('/', '\\');
    const found = archives.map((archive) => archive.extract(path)).find((data) => data !== undefined);
    if (!found) {
        throw new Error(`Not found: ${name}`);
    }

    return found;
}

function normalized(name: string) {
    return name.toLowerCase().replaceAll(/[\s-]/g, '');
}

function pickSequences(model: MdxModel, source: UnitSource) {
    const named = model.sequences.map((sequence) => ({ sequence, key: normalized(sequence.name) }));
    const byName = (name: string) => model.sequences.find((sequence) => sequence.name.trim() === name)!;
    const first = (clip: BaseClip, pattern: RegExp) => {
        const override = source.clips?.[clip];
        return override ? byName(override) : named.find(({ key }) => pattern.test(key))?.sequence;
    };
    const attacks = source.attacks
        ? source.attacks.map(byName)
        : named.filter(({ key }) => /^attack\d*$/.test(key)).map(({ sequence }) => sequence);
    const picked = [
        { name: 'Stand', sequence: first('stand', /^stand\d*$/) },
        { name: 'Walk', sequence: first('walk', /^walk\d*$/) },
        { name: 'Death', sequence: first('death', /^death$/) },
        ...attacks.map((sequence, index) => ({ name: `Attack ${index + 1}`, sequence })),
    ];

    return picked
        .filter((entry) => entry.sequence !== undefined)
        .map(({ name, sequence }) => ({ name, sequence: sequence! }));
}

function hermite(a: number, b: number, c: number, d: number, t: number) {
    const squared = t * t;
    return (
        a * (2 * squared * t - 3 * squared + 1) +
        b * (squared * t - 2 * squared + t) +
        c * (squared * t - squared) +
        d * (-2 * squared * t + 3 * squared)
    );
}

function bezier(a: number, b: number, c: number, d: number, t: number) {
    const inverse = 1 - t;
    return a * inverse ** 3 + b * 3 * t * inverse ** 2 + c * 3 * t * t * inverse + d * t ** 3;
}

function slerp(a: Vector, b: Vector, t: number) {
    let cosine = a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]! + a[3]! * b[3]!;
    const sign = cosine < 0 ? -1 : 1;
    cosine *= sign;
    let from = 1 - t;
    let to = t * sign;
    if (cosine < 0.9999) {
        const angle = Math.acos(cosine);
        const sine = Math.sin(angle);
        from = Math.sin((1 - t) * angle) / sine;
        to = (Math.sin(t * angle) / sine) * sign;
    }

    return a.map((value, index) => value * from + b[index]! * to);
}

function squad(a: Vector, outTangent: Vector, inTangent: Vector, b: Vector, t: number) {
    return slerp(slerp(a, b, t), slerp(outTangent, inTangent, t), 2 * t * (1 - t));
}

function interpolate(animation: Animation, rotation: boolean, from: number, to: number, t: number) {
    const a = [...animation.values[from]!];
    const b = [...animation.values[to]!];
    const type = animation.interpolationType as number;
    if (type === NO_INTERPOLATION) {
        return a;
    }

    if (rotation) {
        return type === LINEAR
            ? slerp(a, b, t)
            : squad(a, [...animation.outTans[from]!], [...animation.inTans[to]!], b, t);
    }

    const outTangent = animation.outTans[from];
    const inTangent = animation.inTans[to];
    return a.map((value, index) => {
        if (type === LINEAR) {
            return value + (b[index]! - value) * t;
        }

        const curve = type === HERMITE ? hermite : bezier;
        return curve(value, outTangent![index]!, inTangent![index]!, b[index]!, t);
    });
}

function sampleTrack(
    model: MdxModel,
    animation: Animation | undefined,
    fallback: Vector,
    interval: ArrayLike<number>,
    time: number,
) {
    if (!animation) {
        return fallback;
    }

    const rotation = animation.name === 'KGRT';
    let start = interval[0]!;
    let end = interval[1]!;
    let frame = start + time;
    if (animation.globalSequenceId >= 0) {
        start = 0;
        end = model.globalSequences[animation.globalSequenceId] ?? 0;
        frame = end > 0 ? time % end : 0;
    }

    const keys: number[] = [];
    animation.frames.forEach((key, index) => {
        if (key >= start && key <= end) {
            keys.push(index);
        }
    });
    if (keys.length === 0) {
        return fallback;
    }

    const frames = keys.map((index) => animation.frames[index]!);
    const last = keys.length - 1;
    if (keys.length === 1 || frame <= frames[0]! || frame >= frames[last]!) {
        return [...animation.values[keys[frame >= frames[last]! ? last : 0]!]!];
    }

    let segment = 0;
    while (frames[segment + 1]! <= frame) {
        segment++;
    }
    const t = (frame - frames[segment]!) / (frames[segment + 1]! - frames[segment]!);

    return interpolate(animation, rotation, keys[segment]!, keys[segment + 1]!, t);
}

function trackOf(object: { animations: Animation[] }, name: string) {
    return object.animations.find((animation) => animation.name === name);
}

function sampleTimes(interval: ArrayLike<number>, tracks: Animation[]) {
    const duration = interval[1]! - interval[0]!;
    const times = new Set<number>();
    for (let time = 0; time < duration; time += SAMPLE_MS) {
        times.add(Math.round(time));
    }
    times.add(duration);
    for (const track of tracks) {
        if (track.globalSequenceId >= 0) {
            continue;
        }
        for (const key of track.frames) {
            if (key >= interval[0]! && key <= interval[1]!) {
                times.add(key - interval[0]!);
            }
        }
    }

    return [...times].toSorted((a, b) => a - b);
}

function allObjects(model: MdxModel) {
    const objects: GenericObject[] = [
        ...model.bones,
        ...model.lights,
        ...model.helpers,
        ...model.attachments,
        ...model.particleEmitters,
        ...model.particleEmitters2,
        ...model.ribbonEmitters,
        ...model.eventObjects,
        ...model.collisionShapes,
    ];
    const byId = new Map(objects.map((object) => [object.objectId, object]));
    const kept = new Set<GenericObject>();
    for (const object of [...model.bones, ...model.helpers, ...model.attachments]) {
        let current: GenericObject | undefined = object;
        while (current && !kept.has(current)) {
            kept.add(current);
            current = current.parentId === NO_PARENT ? undefined : byId.get(current.parentId);
        }
    }

    return [...kept].toSorted((a, b) => a.objectId - b.objectId);
}

function mainLayer(layers: Layer[], model: MdxModel) {
    return layers.find((layer) => model.textures[layer.textureId]?.replaceableId === 0);
}

async function convert(id: string, source: UnitSource) {
    const model = new Model();
    model.load(new Uint8Array(extract(source.model)).buffer);

    const document = new Document();
    const buffer = document.createBuffer();
    const scene = document.createScene(id);
    const root = document.createNode(id).setScale([WORLD_SCALE, WORLD_SCALE, WORLD_SCALE]).setRotation(Z_UP_TO_Y_UP);
    scene.addChild(root);

    function accessor(type: 'SCALAR' | 'VEC3' | 'VEC4' | 'VEC2' | 'MAT4', array: TypedArray) {
        return document.createAccessor().setType(type).setArray(array).setBuffer(buffer);
    }

    const objects = allObjects(model);
    const pivot = (object: GenericObject) => [...(model.pivotPoints[object.objectId] ?? [0, 0, 0])];
    const nodes = new Map<number, Node>();
    const parents = new Map<number, GenericObject>();
    for (const object of objects) {
        nodes.set(object.objectId, document.createNode(object.name));
    }
    for (const object of objects) {
        const parent = objects.find((candidate) => candidate.objectId === object.parentId);
        const node = nodes.get(object.objectId)!;
        const parentPivot = parent ? pivot(parent) : [0, 0, 0];
        node.setTranslation(
            pivot(object).map((value, index) => value - parentPivot[index]!) as [number, number, number],
        );
        if (parent) {
            parents.set(object.objectId, parent);
            nodes.get(parent.objectId)!.addChild(node);
        } else {
            root.addChild(node);
        }
    }

    const skin = document.createSkin(id).setSkeleton(root);
    const jointIndex = new Map<number, number>();
    const inverseBinds = new Float32Array(objects.length * 16);
    objects.forEach((object, index) => {
        skin.addJoint(nodes.get(object.objectId)!);
        jointIndex.set(object.objectId, index);
        const [x, y, z] = pivot(object);
        inverseBinds.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -x!, -y!, -z!, 1], index * 16);
    });
    skin.setInverseBindMatrices(accessor('MAT4', inverseBinds));

    const textures = new Map<string, Awaited<ReturnType<typeof textureOf>>>();
    async function textureOf(path: string, teamColored: boolean) {
        const image = await decodeBlp(extract(path));
        const png = await (teamColored ? image.flatten({ background: TEAM_COLOR }) : image).png().toBuffer();
        return document.createTexture(path).setImage(new Uint8Array(png)).setMimeType('image/png');
    }

    const materials = new Map<number, Material | undefined>();
    async function materialOf(materialId: number) {
        if (materials.has(materialId)) {
            return materials.get(materialId);
        }

        const layers = model.materials[materialId]?.layers ?? [];
        const layer = mainLayer(layers, model);
        const first = layers[0];
        const glow =
            !layer ||
            ((layer.flags as number) & LAYER_UNSHADED) !== 0 ||
            (first !== undefined && (first.filterMode as number) >= FILTER_ADDITIVE);
        if (glow) {
            materials.set(materialId, undefined);
            return undefined;
        }

        const teamColored = layers.some(
            (candidate) => model.textures[candidate.textureId]?.replaceableId === TEAM_COLOR_TEXTURE,
        );
        const path = model.textures[layer.textureId]!.path;
        const key = `${path}:${teamColored}`;
        if (!textures.has(key)) {
            textures.set(key, await textureOf(path, teamColored));
        }

        const mode = layer.filterMode as number;
        const cutout = !teamColored && (mode === FILTER_TRANSPARENT || mode === FILTER_BLEND);
        const material = document
            .createMaterial(`mat${materialId}`)
            .setBaseColorTexture(textures.get(key)!)
            .setMetallicFactor(0)
            .setRoughnessFactor(1)
            .setAlphaMode(cutout ? 'MASK' : 'OPAQUE')
            .setAlphaCutoff(MASK_CUTOFF)
            .setDoubleSided(((layer.flags as number) & LAYER_TWO_SIDED) !== 0);
        materials.set(materialId, material);
        return material;
    }

    const meshNodes: { node: Node; geosetId: number; materialId: number }[] = [];
    for (const [geosetId, geoset] of model.geosets.entries()) {
        const material = await materialOf(geoset.materialId);
        if (!material) {
            continue;
        }

        const count = geoset.vertices.length / 3;
        const offsets: number[] = [];
        let offset = 0;
        for (const size of geoset.matrixGroups) {
            offsets.push(offset);
            offset += size;
        }

        const joints = new Uint16Array(count * MAX_INFLUENCES);
        const weights = new Float32Array(count * MAX_INFLUENCES);
        for (let vertex = 0; vertex < count; vertex++) {
            const group = geoset.vertexGroups[vertex]!;
            const size = Math.min(MAX_INFLUENCES, geoset.matrixGroups[group]!);
            for (let influence = 0; influence < size; influence++) {
                const bone = geoset.matrixIndices[offsets[group]! + influence]!;
                joints[vertex * MAX_INFLUENCES + influence] = jointIndex.get(bone) ?? 0;
                weights[vertex * MAX_INFLUENCES + influence] = 1 / size;
            }
        }

        const center = [0, 1, 2].map((axis) => {
            let total = 0;
            for (let vertex = 0; vertex < count; vertex++) {
                total += geoset.vertices[vertex * 3 + axis]!;
            }
            return total / count;
        });
        const collapse = new Float32Array(geoset.vertices.length);
        for (let index = 0; index < collapse.length; index++) {
            collapse[index] = center[index % 3]! - geoset.vertices[index]!;
        }

        const target = document.createPrimitiveTarget().setAttribute('POSITION', accessor('VEC3', collapse));
        const primitive = document
            .createPrimitive()
            .setAttribute('POSITION', accessor('VEC3', new Float32Array(geoset.vertices)))
            .setAttribute('NORMAL', accessor('VEC3', new Float32Array(geoset.normals)))
            .setAttribute('TEXCOORD_0', accessor('VEC2', new Float32Array(geoset.uvSets[0]!)))
            .setAttribute('JOINTS_0', accessor('VEC4', joints))
            .setAttribute('WEIGHTS_0', accessor('VEC4', weights))
            .setIndices(accessor('SCALAR', new Uint16Array(geoset.faces)))
            .setMaterial(material)
            .addTarget(target);
        const mesh = document.createMesh(`geoset${geosetId}`).addPrimitive(primitive).setWeights([0]);
        const node = document.createNode(`geoset${geosetId}`).setMesh(mesh).setSkin(skin);
        root.addChild(node);
        meshNodes.push({ node, geosetId, materialId: geoset.materialId });
    }

    const sequences = pickSequences(model, source);
    for (const { name, sequence } of sequences) {
        const animation = document.createAnimation(name);
        const interval = sequence.interval;

        function channel(
            node: Node,
            path: 'translation' | 'rotation' | 'scale' | 'weights',
            times: number[],
            values: Vector[],
            step: boolean,
        ) {
            const input = accessor('SCALAR', new Float32Array(times.map((time) => time / 1000)));
            const output = accessor(
                path === 'rotation' ? 'VEC4' : path === 'weights' ? 'SCALAR' : 'VEC3',
                new Float32Array(values.flat()),
            );
            const sampler = document
                .createAnimationSampler()
                .setInput(input)
                .setOutput(output)
                .setInterpolation(step ? 'STEP' : 'LINEAR');
            animation
                .addSampler(sampler)
                .addChannel(
                    document.createAnimationChannel().setTargetNode(node).setTargetPath(path).setSampler(sampler),
                );
        }

        for (const object of objects) {
            const node = nodes.get(object.objectId)!;
            const base = node.getTranslation();
            const tracks = [
                { path: 'translation' as const, track: trackOf(object, 'KGTR'), fallback: [0, 0, 0] },
                { path: 'rotation' as const, track: trackOf(object, 'KGRT'), fallback: [0, 0, 0, 1] },
                { path: 'scale' as const, track: trackOf(object, 'KGSC'), fallback: [1, 1, 1] },
            ];
            for (const { path, track, fallback } of tracks) {
                if (!track) {
                    continue;
                }

                const times = sampleTimes(interval, [track]);
                let previous: Vector | undefined;
                const values = times.map((time) => {
                    let value = sampleTrack(model, track, fallback, interval, time);
                    if (path === 'translation') {
                        value = value.map((component, index) => component + base[index]!);
                    }
                    if (path === 'rotation' && previous) {
                        const dot = value.reduce((total, component, index) => total + component * previous![index]!, 0);
                        if (dot < 0) {
                            value = value.map((component) => -component);
                        }
                    }
                    previous = value;
                    return value;
                });
                const constant = values.every((value) =>
                    value.every((component, index) => component === values[0]![index]),
                );
                if (constant) {
                    channel(node, path, [0], [values[0]!], true);
                } else {
                    channel(node, path, times, values, false);
                }
            }
        }

        for (const { node, geosetId, materialId } of meshNodes) {
            const geosetAnimation = model.geosetAnimations.find((candidate) => candidate.geosetId === geosetId);
            const layer = mainLayer(model.materials[materialId]?.layers ?? [], model);
            const geosetAlpha = geosetAnimation ? trackOf(geosetAnimation, 'KGAO') : undefined;
            const layerAlpha = layer ? trackOf(layer, 'KMTA') : undefined;
            const tracks = [geosetAlpha, layerAlpha].filter((track) => track !== undefined);
            const times = sampleTimes(interval, tracks);
            const values = times.map((time) => {
                const alpha =
                    sampleTrack(model, geosetAlpha, [geosetAnimation?.alpha ?? 1], interval, time)[0]! *
                    sampleTrack(model, layerAlpha, [layer?.alpha ?? 1], interval, time)[0]!;
                return [alpha < HIDDEN_ALPHA ? 1 : 0];
            });
            const kept = values
                .map((_, index) => index)
                .filter((index) => index === 0 || values[index]![0] !== values[index - 1]![0]);
            channel(
                node,
                'weights',
                kept.map((index) => times[index]!),
                kept.map((index) => values[index]!),
                true,
            );
        }
    }

    await io.write(join(OUTPUT, `${id}.glb`), document);
    const clips = sequences.map(({ name, sequence }) => `${name} <- ${sequence.name.trim()}`).join(', ');
    console.log(`${id}: ${meshNodes.length}/${model.geosets.length} geosets, ${objects.length} nodes; ${clips}`);
}

for (const [id, source] of Object.entries(UNITS)) {
    if (only.length === 0 || only.includes(id)) {
        await convert(id, source);
    }
}

for (const archive of archives) {
    archive.close();
}
