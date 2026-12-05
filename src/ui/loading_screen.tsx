import './loading_screen.css';
import { createSignal } from 'solid-js';
import { mountUi } from './mount_ui';

export type LoadPhase = 'models' | 'animations' | 'shaders';

const PHASE_LABELS: { [Key in Exclude<LoadPhase, 'models'>]: string } = {
    animations: 'Baking animations',
    shaders: 'Compiling shaders',
};

export function mountLoadingScreen(root: HTMLElement) {
    const [phase, setPhase] = createSignal<LoadPhase>('models');
    const [loaded, setLoaded] = createSignal(0);
    const [total, setTotal] = createSignal(0);
    const [finished, setFinished] = createSignal(false);

    function onFadeEnd(event: TransitionEvent) {
        if (finished() && event.target === event.currentTarget) {
            unmount();
        }
    }

    function label() {
        const current = phase();

        return current === 'models' ? `Loading models ${loaded()} / ${total()}` : PHASE_LABELS[current];
    }

    const unmount = mountUi(root, () => (
        <div class="overlay loading" classList={{ 'loading-done': finished() }} onTransitionEnd={onFadeEnd}>
            <div class="loading-label" role="status">
                {label()}
            </div>
            <div class="loading-bar" classList={{ 'loading-bar-busy': phase() !== 'models' }}>
                <div class="bar-fill" style={{ '--progress': total() > 0 ? loaded() / total() : 0 }} />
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
