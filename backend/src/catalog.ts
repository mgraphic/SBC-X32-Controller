import type { CatalogEntry } from '../../shared/models.js';

const groups: [string, string, number][] = [
    ['channel', 'ch', 32],
    ['bus', 'bus', 16],
    ['aux', 'auxin', 8],
    ['matrix', 'mtx', 6],
];

export const catalog: CatalogEntry[] = [
    ...groups.flatMap(([type, path, count]) =>
        Array.from({ length: count }, (_, i) => {
            const n = String(i + 1).padStart(2, '0');

            return {
                id: `${type}-${n}`,
                address: `/${path}/${n}`,
                label: `${type} ${n}`,
            };
        }),
    ),
    { id: 'main-st', address: '/main/st', label: 'Main LR' },
    { id: 'main-m', address: '/main/m', label: 'Main Mono' },
];
