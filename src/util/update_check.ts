interface PublishedVersion {
    buildId?: string;
}

const RELOADED_FOR_KEY = 'three-crowns.reloaded-for-build';

export function createUpdateCheck() {
    let controller = new AbortController();

    function start() {
        controller.abort();
        controller = new AbortController();

        return reloadIfOutdated(controller.signal);
    }

    function cancel() {
        controller.abort();
    }

    return { start, cancel };
}

async function reloadIfOutdated(signal: AbortSignal) {
    const runningBuild = import.meta.env.BUILD_ID;
    if (runningBuild === undefined) {
        return;
    }

    const publishedBuild = await fetchPublishedBuild(signal);
    if (signal.aborted || publishedBuild === undefined || publishedBuild === runningBuild) {
        return;
    }

    if (sessionStorage.getItem(RELOADED_FOR_KEY) === publishedBuild) {
        return;
    }

    sessionStorage.setItem(RELOADED_FOR_KEY, publishedBuild);
    location.reload();
}

async function fetchPublishedBuild(signal: AbortSignal) {
    try {
        const response = await fetch(`${import.meta.env.BASE_URL}version.json`, { cache: 'no-store', signal });
        if (!response.ok) {
            return undefined;
        }

        const version = (await response.json()) as PublishedVersion;

        return version.buildId;
    } catch {
        return undefined;
    }
}
