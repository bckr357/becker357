window.MTG_RANDOM_SELECTION_CONFIG = {
    generator: {
        "Grundlagen-Kontrolle": {
            active: true,
            default: {
                taskCount: 13,
                targetTypeCount: 13,
                atMostOnePickChance: 0.1,
                requiredTypes: [
                    'einheiten',
                    'prozentrechnung',
                    'zehnerpotenzen_multiplizieren_dividieren',
                    'dreiecke_zeichnen',
                    'natuerliche_zahlen_addieren_subtrahieren',
                    'natuerliche_zahlen_multiplizieren_dividieren'
                ],
                excludedGroups: [],
                exactOneGroups: [
                    [
                        'ganze_zahlen_addieren_subtrahieren',
                        'ganze_zahlen_multiplizieren_dividieren'
                    ],
                    [
                        'dezimalbrueche_addieren_subtrahieren',
                        'dezimalbrueche_multiplizieren_dividieren'
                    ],
                    [
                        'schriftliche_addition_subtraktion',
                        'schriftliche_multiplikation_division'
                    ]
                ],
                atMostOneGroups: [
                    [
                        'additionstabellen',
                        'subtraktionstabellen',
                        'multiplikationstabellen'
                    ]
                ],
                defaultWeight: 1,
                weights: {
                    einheiten: 2,
                    schriftliche_addition_subtraktion: 0,
                    schriftliche_multiplikation_division: 0,
                    additionstabellen: 0,
                    subtraktionstabellen: 0,
                    multiplikationstabellen: 0,
                    termtabellen: 0,
                    dreiecke_zeichnen: 0
                }
            },
            grades: {
                '5': {},
                '6': {},
                '7': {},
                '8': {},
                '9': {},
                '10': {}
            }
        }, 
        "Warm-Up": {
            active: false,
            default: {
                taskCount: 7,
                targetTypeCount: 5,
                atMostOnePickChance: 0.1,
                requiredTypes: [
                    'einheiten'
                ],
                excludedGroups: [],
                exactOneGroups: [
                    [
                        'anteile',
                        'proportionalitaet',
                        'prozentrechnung'
                    ],
                    [
                        'natuerliche_zahlen_addieren_subtrahieren',
                        'natuerliche_zahlen_multiplizieren_dividieren'
                    ],
                    [
                        'ganze_zahlen_addieren_subtrahieren',
                        'ganze_zahlen_multiplizieren_dividieren'
                    ],
                    [
                        'dezimalbrueche_addieren_subtrahieren',
                        'dezimalbrueche_multiplizieren_dividieren'
                    ]
                ],
                atMostOneGroups: [
                ],
                defaultWeight: 1,
                weights: {
                }
            },
            grades: {
                '5': {},
                '6': {},
                '7': {},
                '8': {},
                '9': {},
                '10': {}
            }
        }
    },
    calculator: {
        default: {
            taskCount: 17,
            targetTypeCount: 16,
            atMostOnePickChance: 0.1,
            requiredTypes: [
                'einheiten',
                'prozentrechnung',
                'zehnerpotenzen_multiplizieren_dividieren',
                'dreiecke_zeichnen',
                'termtabellen',
                'natuerliche_zahlen_addieren_subtrahieren',
                'natuerliche_zahlen_multiplizieren_dividieren'
            ],
            excludedGroups: [],
            exactOneGroups: [
                [
                    'ganze_zahlen_addieren_subtrahieren',
                    'ganze_zahlen_multiplizieren_dividieren'
                ],
                [
                    'dezimalbrueche_addieren_subtrahieren',
                    'dezimalbrueche_multiplizieren_dividieren'
                ],
                [
                    'schriftliche_addition_subtraktion',
                    'schriftliche_multiplikation_division'
                ]
            ],
            atMostOneGroups: [
                [
                    'additionstabellen',
                    'subtraktionstabellen',
                    'multiplikationstabellen'
                ]
            ],
            defaultWeight: 1,
            weights: {
                einheiten: 2,
                schriftliche_addition_subtraktion: 0,
                schriftliche_multiplikation_division: 0,
                additionstabellen: 0,
                subtraktionstabellen: 0,
                multiplikationstabellen: 0,
                termtabellen: 0,
                dreiecke_zeichnenruenz: 0
            }
        },
        grades: {
            '5': {},
            '6': {},
            '7': {},
            '8': {},
            '9': {},
            '10': {}
        }
    },
    quiz: {
        default: {
            targetTypeCount: 7,
            atMostOnePickChance: 0.1,
            requiredTypes: [],
            excludedGroups: [],
            exactOneGroups: [],
            atMostOneGroups: [],
            defaultWeight: 1,
            weights: {}
        },
        grades: {
            '5': {},
            '6': {},
            '7': {},
            '8': {},
            '9': {},
            '10': {}
        }
    }
};

window.MTGRandomSelection = {
    normalizeMode(mode) {
        return mode === 'calculator' || mode === 'quiz' || mode === 'generator'
            ? mode
            : 'generator';
    },

    isMultiSelection(modeConfig) {
        return !modeConfig
            || typeof modeConfig !== 'object'
            || !modeConfig.default
            || typeof modeConfig.default !== 'object';
    },

    list(mode) {
        const root = window.MTG_RANDOM_SELECTION_CONFIG;
        if (!root || typeof root !== 'object') {
            return [];
        }

        const modeConfig = root[this.normalizeMode(mode)];
        if (!modeConfig || typeof modeConfig !== 'object') {
            return [];
        }

        if (!this.isMultiSelection(modeConfig)) {
            return [{ key: 'default', label: 'Standard' }];
        }

        return Object.entries(modeConfig)
            .filter(([, entry]) => entry && typeof entry === 'object' && entry.active !== false)
            .map(([key, entry]) => ({
                key,
                label: typeof entry.label === 'string' && entry.label.trim() ? entry.label : key
            }));
    },

    resolve(mode, grade, selection) {
        const root = window.MTG_RANDOM_SELECTION_CONFIG;
        if (!root || typeof root !== 'object') {
            return null;
        }

        const modeConfig = root[this.normalizeMode(mode)];
        if (!modeConfig || typeof modeConfig !== 'object') {
            return null;
        }

        let selectionConfig;
        if (this.isMultiSelection(modeConfig)) {
            const options = this.list(mode);
            const key = (options.find(option => option.key === selection) ?? options[0])?.key;
            if (key === undefined) {
                return null;
            }
            selectionConfig = modeConfig[key];
            if (selectionConfig && !selectionConfig.default) {
                selectionConfig = {
                    default: selectionConfig,
                    grades: root.grades ?? {}
                };
            }
        } else {
            selectionConfig = modeConfig;
        }

        if (!selectionConfig?.default || typeof selectionConfig.default !== 'object') {
            return null;
        }

        const gradeConfig = selectionConfig.grades?.[String(grade)] ?? {};
        return {
            ...selectionConfig.default,
            ...gradeConfig,
            requiredTypes: gradeConfig.requiredTypes ?? selectionConfig.default.requiredTypes ?? [],
            excludedGroups: gradeConfig.excludedGroups ?? selectionConfig.default.excludedGroups ?? [],
            exactOneGroups: gradeConfig.exactOneGroups ?? selectionConfig.default.exactOneGroups ?? [],
            atMostOneGroups: gradeConfig.atMostOneGroups ?? selectionConfig.default.atMostOneGroups ?? [],
            weights: {
                ...(selectionConfig.default.weights ?? {}),
                ...(gradeConfig.weights ?? {})
            }
        };
    },

    select({ mode, grade, selection, availableTypes, taskCount }) {
        const config = this.resolve(mode, grade, selection);
        const classTypes = [...new Set((availableTypes ?? []).filter(type => typeof type === 'string'))];
        if (!config) {
            return null;
        }

        const excludedTypes = new Set((config.excludedGroups ?? []).flat());
        const selectableTypes = classTypes.filter(type => !excludedTypes.has(type));
        const available = new Set(selectableTypes);
        const targetTypeCount = Math.min(
            Math.max(0, Math.floor(Number(config.targetTypeCount) || 0)),
            selectableTypes.length
        );
        const selected = new Set();

        const pickOneFrom = keys => {
            const candidates = keys.filter(type => available.has(type));
            return candidates.length === 0
                ? []
                : [candidates[Math.floor(Math.random() * candidates.length)]];
        };

        const pickAtMostOneFrom = keys => {
            const candidates = keys.filter(type => available.has(type));
            const chance = Number(config.atMostOnePickChance);
            if (candidates.length === 0 || Math.random() >= (Number.isFinite(chance) ? chance : 0.5)) {
                return [];
            }
            return [candidates[Math.floor(Math.random() * candidates.length)]];
        };

        for (const type of config.requiredTypes ?? []) {
            if (available.has(type)) {
                selected.add(type);
            }
        }
        for (const group of config.exactOneGroups ?? []) {
            for (const type of pickOneFrom(group)) {
                selected.add(type);
            }
        }
        for (const group of config.atMostOneGroups ?? []) {
            for (const type of pickAtMostOneFrom(group)) {
                selected.add(type);
            }
        }

        const restrictedGroupTypes = new Set([
            ...(config.exactOneGroups ?? []).flat(),
            ...(config.atMostOneGroups ?? []).flat()
        ]);
        const isConflictingWithGroup = type => (
            (config.exactOneGroups ?? []).some(group =>
                group.includes(type) && group.some(member => selected.has(member) && member !== type)
            ) ||
            (config.atMostOneGroups ?? []).some(group =>
                group.includes(type) && group.some(member => selected.has(member) && member !== type)
            )
        );

        const addableTypes = selectableTypes.filter(type =>
            !selected.has(type) &&
            !isConflictingWithGroup(type) &&
            !restrictedGroupTypes.has(type)
        );
        for (let i = addableTypes.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [addableTypes[i], addableTypes[j]] = [addableTypes[j], addableTypes[i]];
        }
        while (selected.size < targetTypeCount && addableTypes.length > 0) {
            selected.add(addableTypes.shift());
        }

        if (selected.size < targetTypeCount) {
            const backupPool = selectableTypes.filter(type =>
                !selected.has(type) && !restrictedGroupTypes.has(type)
            );
            for (let i = backupPool.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [backupPool[i], backupPool[j]] = [backupPool[j], backupPool[i]];
            }
            for (const type of backupPool) {
                if (selected.size >= targetTypeCount) {
                    break;
                }
                selected.add(type);
            }
        }

        const weights = {};
        for (const type of classTypes) {
            const configuredWeight = Number(config.weights[type]);
            const defaultWeight = Number(config.defaultWeight);
            weights[type] = Math.max(0, Math.floor(
                Number.isFinite(configuredWeight)
                    ? configuredWeight
                    : (Number.isFinite(defaultWeight) ? defaultWeight : 1)
            ));
        }

        const configuredTaskCount = Number(taskCount ?? config.taskCount);
        return {
            selectedTypes: classTypes.filter(type => selected.has(type)),
            weights,
            taskCount: Number.isFinite(configuredTaskCount)
                ? Math.min(200, Math.max(1, Math.floor(configuredTaskCount)))
                : null
        };
    }
};
