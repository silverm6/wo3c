import type { JSX } from 'solid-js';
import { render } from 'solid-js/web';

export function mountUi(parent: HTMLElement, view: () => JSX.Element) {
    const container = document.createElement('div');
    parent.append(container);
    const unmount = render(view, container);

    return () => {
        unmount();
        container.remove();
    };
}
