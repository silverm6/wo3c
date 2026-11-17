import './loading_screen.css';
import { createSignal, type Accessor } from 'solid-js';
import { mountUi } from '@/ui/mount_ui';

interface LoadingProgress {
    loaded: Accessor<number>;
    total: Accessor<number>;
}

interface LoadingScreenProps {
    loaded: number;
    total: number;
    done: boolean;
    onGone: () => void;
}

function LoadingScreen(props: LoadingScreenProps) {
    const compiling = () => props.total > 0 && props.loaded >= props.total;

    function onFadeEnd(event: TransitionEvent) {
        if (props.done && event.target === event.currentTarget) {
            props.onGone();
        }
    }

    return (
        <div class="overlay loading" classList={{ 'loading-done': props.done }} onTransitionEnd={onFadeEnd}>
            <div class="loading-label" role="status">
                {compiling() ? 'Compiling shaders' : `Loading models ${props.loaded} / ${props.total}`}
            </div>
            <div class="loading-bar" classList={{ 'loading-bar-busy': compiling() }}>
                <div class="bar-fill" style={{ '--progress': props.total > 0 ? props.loaded / props.total : 0 }} />
            </div>
        </div>
    );
}

export function mountLoadingScreen(root: HTMLElement, progress: LoadingProgress) {
    const [done, setDone] = createSignal(false);
    const unmount = mountUi(root, () => (
        <LoadingScreen loaded={progress.loaded()} total={progress.total()} done={done()} onGone={() => unmount()} />
    ));

    return () => setDone(true);
}
