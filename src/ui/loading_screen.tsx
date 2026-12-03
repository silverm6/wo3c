import './loading_screen.css';
import { createSignal, type Accessor } from 'solid-js';
import { mountUi } from './mount_ui';

export type LoadPhase = 'models' | 'animations' | 'shaders';

const PHASE_LABELS: { [Key in Exclude<LoadPhase, 'models'>]: string } = {
    animations: 'Baking animations',
    shaders: 'Compiling shaders',
};

interface LoadingProgress {
    phase: Accessor<LoadPhase>;
    loaded: Accessor<number>;
    total: Accessor<number>;
}

interface LoadingScreenProps {
    phase: LoadPhase;
    loaded: number;
    total: number;
    finished: boolean;
    onFadedOut: () => void;
}

function LoadingScreen(props: LoadingScreenProps) {
    function onFadeEnd(event: TransitionEvent) {
        if (props.finished && event.target === event.currentTarget) {
            props.onFadedOut();
        }
    }

    return (
        <div class="overlay loading" classList={{ 'loading-done': props.finished }} onTransitionEnd={onFadeEnd}>
            <div class="loading-label" role="status">
                {props.phase === 'models'
                    ? `Loading models ${props.loaded} / ${props.total}`
                    : PHASE_LABELS[props.phase]}
            </div>
            <div class="loading-bar">
                <div class="bar-fill" style={{ '--progress': props.total > 0 ? props.loaded / props.total : 0 }} />
            </div>
        </div>
    );
}

export function mountLoadingScreen(root: HTMLElement, progress: LoadingProgress) {
    const [finished, setDone] = createSignal(false);
    const unmount = mountUi(root, () => (
        <LoadingScreen
            phase={progress.phase()}
            loaded={progress.loaded()}
            total={progress.total()}
            finished={finished()}
            onFadedOut={() => unmount()}
        />
    ));

    return () => setDone(true);
}
