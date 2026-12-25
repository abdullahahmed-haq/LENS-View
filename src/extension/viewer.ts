import { mountViewer } from '../viewer/mount';

const scope = globalThis as typeof globalThis & { lensMountViewer?: typeof mountViewer };
scope.lensMountViewer = mountViewer;
