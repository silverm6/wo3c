import './loading_screen.css';
import { createSignal } from 'solid-js';
import { mountUi } from './mount_ui';

export type LoadPhase = 'models' | 'animations' | 'shaders' | 'graphicsReset';

export function mountLoadingScreen(root: HTMLElement, startPhase: LoadPhase = 'models') {
    const phaseLabels: { [Key in Exclude<LoadPhase, 'models'>]: string } = {
        animations: 'Baking animations',
        shaders: 'Compiling shaders',
        graphicsReset: 'Restoring graphics',
    };

    const [phase, setPhase] = createSignal(startPhase);
    const [loaded, setLoaded] = createSignal(0);
    const [total, setTotal] = createSignal(0);
    const [filled, setFilled] = createSignal(startPhase !== 'models');
    const [finished, setFinished] = createSignal(false);

    function onFadeEnd(event: TransitionEvent) {
        if (finished() && event.target === event.currentTarget) {
            unmount();
        }
    }

    function label() {
        const current = phase();

        return current === 'models' ? `Loading models ${loaded()} / ${total()}` : phaseLabels[current];
    }

    function onFillEnd(event: TransitionEvent) {
        if (event.propertyName === 'width' && progress() === 1) {
            setFilled(true);
        }
    }

    function progress() {
        if (phase() !== 'models') {
            return 1;
        }

        return total() > 0 ? loaded() / total() : 0;
    }

    const unmount = mountUi(root, () => (
        <div class="overlay loading" classList={{ 'loading-done': finished() }} onTransitionEnd={onFadeEnd}>
            <div class="loading-label" role="status">
                {label()}
            </div>
            <div class="loading-bar" classList={{ 'loading-bar-busy': filled() }}>
                <div class="bar-fill" style={{ '--progress': progress() }} onTransitionEnd={onFillEnd} />
            </div>
        </div>
    ));

    return {
        setPhase,
        setProgress(loadedCount: number, totalCount: number) {
            setLoaded(loadedCount);
            setTotal(totalCount);
        },
        finish: () => setFinished(true),
    };
}
