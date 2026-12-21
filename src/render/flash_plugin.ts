import type { Material } from '@babylonjs/core/Materials/material';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';

export const FLASH_KIND = 'flash';

const PLUGIN_NAME = 'UnitFlash';
const PLUGIN_PRIORITY = 200;

export function ensureFlashPlugin(material: Material) {
    return material.pluginManager?.getPlugin(PLUGIN_NAME) ?? new FlashPlugin(material);
}

// Makes units flash when hit. All units of a type are drawn together with one shared material, so the material itself
// can't be tinted for just one of them. Instead, every unit passes its own flash color and strength to the graphics
// card, and this adds the shader code that mixes that color into the unit's pixels. Strength 0 leaves it unchanged.
// It is a class because Babylon only lets you add code to its shaders by extending MaterialPluginBase.
class FlashPlugin extends MaterialPluginBase {
    constructor(material: Material) {
        super(material, PLUGIN_NAME, PLUGIN_PRIORITY, undefined, true, true);
    }

    override getClassName() {
        return PLUGIN_NAME;
    }

    override getAttributes(attributes: string[]) {
        attributes.push(FLASH_KIND);
    }

    override getCustomCode(shaderType: string): { [pointName: string]: string } {
        if (shaderType === 'vertex') {
            return {
                CUSTOM_VERTEX_DEFINITIONS: `attribute vec4 ${FLASH_KIND}; varying vec4 vFlash;`,
                CUSTOM_VERTEX_MAIN_BEGIN: `vFlash = ${FLASH_KIND};`,
            };
        }

        return {
            CUSTOM_FRAGMENT_DEFINITIONS: 'varying vec4 vFlash;',
            CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR: 'finalColor.rgb = mix(finalColor.rgb, vFlash.rgb, vFlash.a);',
        };
    }
}
