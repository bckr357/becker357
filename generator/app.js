const { createApp, nextTick, onMounted, onBeforeUnmount, ref, computed, watch, reactive } = Vue;

/* TODO / Roadmap
 - Winkel fixen
 - neue cases einbauen und validieren
 - Druck-Modus
 - Brüche ordnen
 - Zahl zwischen Brüchen
 - Gewichtung bei den Aufgaben angeben (gewicht bedeutet, dass die Aufgabe so behandelt wird, als wäre sie mehrfach angeklickt worden)
 - Bruch zwischen zwei Brüchen
 - Zeichnungen von Körpern
 - Kongruenzsätze
 - Grafik-Modus
 - Bild für Geradenkreuzung oder IWS einbinden
 - Nutzereingabe mit Kontrolle ermöglichen
 - Nutzereingaben an Nutzer-Code binden
 - Berechnungen an Körpern etc. auf einer Website (excel sheet ersetzen)
 - Aufgaben mit Hilfsmitteln einbauen (z. B. Berechnungen an Flächen und Körpern, Funktionen)
 - Funktionen (Fktswert, Arguemnt, Punktprobe, fehlende Koordninaten berechnen, Wertetaeblle, Graoh zeichnen, Nullstellen usw.)
 - Kombinatorik
 - Rechenaufgaben mit verschiedenen Einheiten
 - Formel umstellen
 - Punkte pro Aufgabe (auch in der Lösung oder beim interaktiven Modus)
*/

const typesetMathJax = async () => {
    if (window.MathJax?.typesetPromise) {
        try {
            await window.MathJax.typesetPromise();
        } catch (error) {
            console.warn('MathJax rendering failed:', error);
        }
    }
};

const quizEnabledByPage = window.MTG_DISABLE_QUIZ !== true;

const requiredModules = [
    'MTGTaskTypes',
    'MTGStateModule',
    'MTGTaskGenerationModule',
    'MTGPresentationModeModule',
    'MTGWorksheetModeModule',
    ...(quizEnabledByPage ? ['MTGQuizModeModule'] : []),
    'MTGNavigationModule',
    'MTGSiteShellModule'
];
const missingModules = requiredModules.filter(m => !window[m]);
if (missingModules.length > 0) {
    throw new Error(`MTG: Pflichtmodule fehlen – ${missingModules.join(', ')}. Prüfe die Ladereihenfolge der Skripte.`);
}

createApp({
    setup() {
        const taskCatalog = window.MTGTaskTypes;
        const typeLabels = taskCatalog ? Object.fromEntries(
            Object.entries(taskCatalog.definitions).map(([type, definition]) => [type, definition.label])
        ) : {};
        const state = window.MTGStateModule.createState(Vue, typeLabels);
        const shareLink = window.MTGShareLinkModule.createCodec(window.MTGShareLinkTypeRegistry);
        const initialShareConfig = shareLink.read(window.location.href);
        state.taskMode.value = initialShareConfig.taskMode;
        const isQuizEnabled = quizEnabledByPage && typeof window.MTGQuizModeModule?.createQuizMode === 'function';
        const viewTabs = state.taskMode.value === 'calculator'
            ? state.viewTabs.filter(tab => tab.key !== 'quiz')
            : (isQuizEnabled
                ? state.viewTabs
                : state.viewTabs.filter(tab => tab.key !== 'quiz'));
        const allTypes = taskCatalog ? taskCatalog.forMode(state.taskMode.value === 'calculator' ? 'calculator' : 'default') : Object.keys(typeLabels);
        const selectedGrade = ref(10);
        const gradeOptions = ['GS', 5, 6, 7, 8, 9, 10];
        const triangleBuilder = reactive({
            right: true,
            drawing: true,
            drawingSize: 400,
            solver: 'auto',
            targets: 'seiten_winkel',
            detailedSolutions: state.detailedSolutions.value,
            labels: true,
            vertices: true,
            angles: true,
            rightMark: true,
            angleArcs: true,
            highlight: true,
            areaFill: false,
            helperLines: false
        });
        const solidBuilder = reactive({
            body: 'wuerfel',
            drawing: true,
            drawingSize: 420,
            representation: 'schraegbild',
            target: 'zufaellig',
            variant: 'gemischt',
            detailedSolutions: state.detailedSolutions.value,
            labels: true,
            hiddenEdges: true,
            standardGeometry: true,
            materialMode: 'stoff',
            material: 'Aluminium',
            density: 2.7
        });
        const dynamicBuilderEntries = ref([]);
        const randomSelectionConfig = ref(window.MTG_RANDOM_SELECTION_CONFIG ?? null);
        const randomSelectionMenuOpen = ref(false);
        const randomSelectionKey = ref('GK');
        const getRandomSelectionMode = () => state.currentView.value === 'quiz'
            ? 'quiz'
            : (state.taskMode.value === 'calculator' ? 'calculator' : 'generator');
        const randomSelectionOptions = computed(() => {
            if (!window.MTGRandomSelection) {
                return [];
            }
            return window.MTGRandomSelection.list(getRandomSelectionMode());
        });
        if (initialShareConfig.grade !== null) {
            selectedGrade.value = initialShareConfig.grade;
        }
        if (initialShareConfig.taskCount !== null) {
            state.taskCount.value = initialShareConfig.taskCount;
        }
        if (initialShareConfig.arrangement !== null) {
            state.taskArrangementMode.value = initialShareConfig.arrangement;
        }
        if (initialShareConfig.pages !== null) {
            state.worksheetA5Pages.value = initialShareConfig.pages;
        }
        if (state.taskMode.value === 'calculator' && initialShareConfig.pages === null) {
            state.worksheetA5Pages.value = 1;
        }
        if (initialShareConfig.presentationColumns !== null) {
            state.presentationColumns.value = initialShareConfig.presentationColumns;
        }
        if (initialShareConfig.worksheetTitle !== null) {
            state.worksheetTitle.value = initialShareConfig.worksheetTitle;
        }
        if (initialShareConfig.weights) {
            Object.assign(state.taskWeights.value, initialShareConfig.weights);
            state.weights.value = true;
        }

        const visibleTypeKeys = computed(() => {
            const gradeKey = selectedGrade.value === 'GS' ? 'grundschule' : `klasse${selectedGrade.value}`;
            const catalogKeys = taskCatalog
                ? taskCatalog.forGrade(state.taskMode.value === 'calculator' ? 'calculator' : 'default', gradeKey)
                    .filter(key => !key.endsWith('_baukasten') && key !== 'koerperbaukasten')
                : allTypes;
            const numericGrade = selectedGrade.value === 'GS' ? 0 : Number(selectedGrade.value);
            const dynamicKeys = state.taskMode.value === 'calculator'
                ? dynamicBuilderEntries.value
                    .filter(entry => {
                        if (entry.group === 'right') return numericGrade >= 9;
                        if (entry.group === 'solid') return numericGrade >= 5;
                        return numericGrade >= 10;
                    })
                    .map(entry => entry.key)
                : [];
            return [...catalogKeys, ...dynamicKeys];
        });

        const visibleTypeEntries = computed(() => {
            const dynamicLabels = Object.fromEntries(dynamicBuilderEntries.value.map(entry => [entry.key, entry.label]));
            return visibleTypeKeys.value.map(key => [key, dynamicLabels[key] ?? typeLabels[key]]);
        });
        const quizVisibleTypeKeys = computed(() => {
            const gradeKey = selectedGrade.value === 'GS' ? 'grundschule' : `klasse${selectedGrade.value}`;
            if (state.taskMode.value === 'calculator') {
                return [];
            }
            return taskCatalog ? taskCatalog.forGrade('quiz', gradeKey) : [];
        });

        const quizVisibleTypeEntries = computed(() => quizVisibleTypeKeys.value.map(key => [key, typeLabels[key]]));
        const activeVisibleTypeEntries = computed(() => state.currentView.value === 'quiz' ? quizVisibleTypeEntries.value : visibleTypeEntries.value);
        const activeVisibleTypeKeys = computed(() => state.currentView.value === 'quiz' ? quizVisibleTypeKeys.value : visibleTypeKeys.value);

        if (initialShareConfig.types && initialShareConfig.types.length > 0) {
            const initialTypes = new Set(initialShareConfig.types);
            state.selectedTypes.value = visibleTypeKeys.value.filter(type => initialTypes.has(type));
            state.quizSelectedTypes.value = quizVisibleTypeKeys.value.filter(type => initialTypes.has(type));
        }
 
        const parseRawTaskArray = data => Array.isArray(data)
            ? data
            : Array.isArray(data.tasks)
                ? data.tasks
                : [];

        const extractImportedTypes = rawTasks => [...new Set(rawTasks
            .map(item => item.aufgabentyp || item.type || '')
            .filter(type => typeof type === 'string' && type))];

        const presentationHeaderVisible = ref(true);
        const worksheetHeaderVisible = ref(true);

        const updatePresentationHeaderVisibility = () => {
            const toolbar = document.querySelector('.presentation-view .top-bar');
            presentationHeaderVisible.value = !toolbar
                || toolbar.getBoundingClientRect().top >= -toolbar.offsetHeight + 12;

            const worksheetToolbar = document.querySelector('.worksheet-view .worksheet-toolbar');
            worksheetHeaderVisible.value = !worksheetToolbar
                || worksheetToolbar.getBoundingClientRect().top >= -worksheetToolbar.offsetHeight + 12;
        };

        const getImportedGrade = data => {
            if (!data || Array.isArray(data) || typeof data !== 'object') {
                return null;
            }

            const metadata = data.metadata && typeof data.metadata === 'object'
                ? data.metadata
                : {};
            const rawGrade = metadata.grade ?? data.grade ?? data.klasse ?? data.class;
            if (rawGrade === 'GS' || rawGrade === 'grundschule') {
                return 'GS';
            }

            const numericGrade = Number(rawGrade);
            return gradeOptions.includes(numericGrade) ? numericGrade : null;
        };

        const getImportMetadata = data => data && !Array.isArray(data) && data.metadata && typeof data.metadata === 'object'
            ? data.metadata
            : {};

        const applyImportedShareMetadata = data => {
            const metadata = getImportMetadata(data);
            if (metadata.taskMode === 'standard' || metadata.taskMode === 'calculator') {
                state.taskMode.value = metadata.taskMode;
            }

            const taskCount = Number(metadata.taskCount);
            if (Number.isInteger(taskCount) && taskCount >= 1 && taskCount <= 300) {
                state.taskCount.value = taskCount;
            }

            if (['ordered', 'random', 'random-ordered'].includes(metadata.arrangement)) {
                state.taskArrangementMode.value = metadata.arrangement;
            }

            if ([1, 2].includes(metadata.pages)) {
                state.worksheetA5Pages.value = metadata.pages;
            }

            if ([1, 2].includes(metadata.presentationColumns)) {
                state.presentationColumns.value = metadata.presentationColumns;
            }

            if (typeof metadata.worksheetTitle === 'string') {
                state.worksheetTitle.value = metadata.worksheetTitle;
            }

            const weights = metadata.weights && typeof metadata.weights === 'object'
                ? metadata.weights
                : data && typeof data.weights === 'object' ? data.weights : null;
            if (weights) {
                Object.assign(state.taskWeights.value, weights);
                state.weights.value = metadata.weightsEnabled !== undefined
                    ? metadata.weightsEnabled !== false
                    : data.weightsEnabled !== false;
            }
            if (typeof metadata.detailedSolutions === 'boolean') {
                state.detailedSolutions.value = metadata.detailedSolutions;
            } else if (typeof data?.detailedSolutions === 'boolean') {
                state.detailedSolutions.value = data.detailedSolutions;
            }
        };

        const createJsonImportHandler = ({ loadTasks, getVisibleKeys, setSelectedTypes, onAfterLoad }) => async event => {
            const file = event.target.files?.[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = async ev => {
                try {
                    const parseResult = safeJSONParse(ev.target.result);
                    if (!parseResult.ok) {
                        window.alert('Fehler beim Laden der JSON-Datei. Bitte prüfe das Format.');
                        return;
                    }

                    const data = parseResult.data;
                    const importedGrade = getImportedGrade(data);
                    if (importedGrade !== null) {
                        selectedGrade.value = importedGrade;
                    }
                    applyImportedShareMetadata(data);
                    const loaded = loadTasks(data);
                    if (!loaded) {
                        window.alert('Die JSON-Datei enthält keine gültigen Aufgaben.');
                        return;
                    }
                    applyImportedShareMetadata(data);

                    const metadata = getImportMetadata(data);
                    if (setSelectedTypes && getVisibleKeys) {
                        const rawTasks = parseRawTaskArray(data);
                        const importedTypes = extractImportedTypes(rawTasks);
                        const visibleKeys = new Set(getVisibleKeys());
                        const metadataTypes = Array.isArray(metadata.types)
                            ? metadata.types.filter(type => typeof type === 'string')
                            : [];
                        const typesToSelect = metadataTypes.length > 0
                            ? metadataTypes
                            : importedTypes;
                        setSelectedTypes(typesToSelect.filter(type => visibleKeys.has(type)));
                    }

                    if (typeof onAfterLoad === 'function') {
                        await onAfterLoad(data);
                    }

                    await nextTick();
                    syncShareUrl();
                    await typesetMathJax();
                } catch (error) {
                    window.alert('Fehler beim Laden der JSON-Datei. Bitte prüfe das Format.');
                } finally {
                    if (event.target) {
                        event.target.value = '';
                    }
                }
            };

            reader.readAsText(file);
        };

        watch(visibleTypeKeys, keys => {
            const allowed = new Set(keys);
            state.selectedTypes.value = state.selectedTypes.value.filter(type => allowed.has(type));
        }, { immediate: true });

        watch(quizVisibleTypeKeys, keys => {
            const allowed = new Set(keys);
            state.quizSelectedTypes.value = state.quizSelectedTypes.value.filter(type => allowed.has(type));
        }, { immediate: true });

        const builderKey = (group, config) => {
            const parts = [
                'dreiecksbaukasten',
                group,
                config.solver,
                config.drawing,
                config.targets,
                config.labels ? '1' : '0',
                config.vertices ? '1' : '0',
                config.angles ? '1' : '0',
                group === 'right' && config.rightMark ? '1' : '0',
                config.angleArcs ? '1' : '0',
                config.highlight ? '1' : '0',
                config.areaFill ? '1' : '0',
                config.helperLines ? '1' : '0',
                config.detailedSolutions !== false ? '1' : '0',
                String(Number.isFinite(Number(config.drawingSize)) ? Math.max(100, Math.min(800, Number(config.drawingSize))) : 400)
            ];
            return parts.join('|');
        };

        const builderLabel = (group, config) => {
            const solverLabels = {
                auto: 'Automatisch',
                pythagoras: 'Pythagoras',
                trigonometrie: 'Trigonometrie',
                sinus: 'Sinussatz',
                kosinus: 'Kosinussatz',
                allgemeiner_dreieck_solver: 'Allgemeiner Dreieck-Solver'
            };
            const drawingLabels = { zeichnung: 'Zeichnung', skizze: 'Ohne Zeichnung', both: 'Mit/ohne Zeichnung' };
            const targetLabels = {
                seite: 'Eine Seite',
                winkel: 'Ein Winkel',
                seiten: 'Seiten',
                winkel_alle: 'Winkel',
                seiten_winkel: 'Seiten und Winkel',
                ein_wert: 'Ein Wert',
                alle: 'Alle Größen'
            };
            const groupLabel = group === 'right' ? 'Rechtwinkliges Dreieck' : 'Allgemeines Dreieck';
            const solutionLabel = config.detailedSolutions !== false ? 'ausführliche Lösung' : 'Kurzlösung';
            const sizeLabel = config.drawing === 'zeichnung' ? `; Zeichnung ${config.drawingSize}px` : '';
            return `${groupLabel}: ${targetLabels[config.targets] ?? config.targets}; ${drawingLabels[config.drawing] ?? config.drawing}; ${solverLabels[config.solver] ?? config.solver}; ${solutionLabel}${sizeLabel}`;
        };

        const addUnifiedTriangleBuilderTask = () => {
            const group = triangleBuilder.right ? 'right' : 'general';
            const config = {
                ...triangleBuilder,
                drawing: triangleBuilder.drawing ? 'zeichnung' : 'skizze'
            };
            const key = builderKey(group, config);
            const existing = dynamicBuilderEntries.value.find(entry => entry.key === key);
            if (!existing) {
                dynamicBuilderEntries.value.push({
                    key,
                    label: builderLabel(group, config),
                    group,
                    config
                });
                state.taskWeights.value[key] = 1;
            }
            if (!state.selectedTypes.value.includes(key)) {
                state.selectedTypes.value.push(key);
            }
            syncShareUrl();
        };

        const solidBuilderKey = (config) => [
            'koerperbaukasten',
            config.body,
            config.target,
            config.variant,
            config.drawing ? 'zeichnung' : 'skizze',
            config.representation,
            config.labels ? '1' : '0',
            config.hiddenEdges ? '1' : '0',
            config.materialMode,
            config.material,
            String(config.density).replace(/\|/g, ''),
            config.detailedSolutions !== false ? '1' : '0',
            String(Number.isFinite(Number(config.drawingSize)) ? Math.max(100, Math.min(800, Number(config.drawingSize))) : 420),
            config.standardGeometry !== false ? '1' : '0'
        ].join('|');

        const solidBuilderLabel = (config) => {
            const bodyLabels = {
                wuerfel: 'Würfel', quader: 'Quader', dreiecksprisma: 'Dreiecksprisma',
                viereckprisma: 'Viereckprisma', pyramide: 'Pyramide', kegel: 'Kegel',
                zylinder: 'Zylinder', kugel: 'Kugel', hohlzylinder: 'Hohlzylinder',
                kegelstumpf: 'Kegelstumpf', pyramidenstumpf: 'Pyramidenstumpf'
            };
            const targetLabels = {
                zufaellig: 'zufälliges Ziel',
                volumen: 'Volumen',
                oberflaecheninhalt: 'Oberflächeninhalt',
                volumen_oberflaecheninhalt: 'Volumen und Oberflächeninhalt',
                masse: 'Masse',
                alles: 'Alles'
            };
            const variantLabels = { gemischt: 'gemischte Varianten', standard: 'Standard', weiterfuehrend: 'weiterführend' };
            const drawingLabels = { zeichnung: 'Zeichnung', skizze: 'ohne Zeichnung' };
            const solutionLabel = config.detailedSolutions !== false ? 'ausführliche Lösung' : 'Kurzlösung';
            const sizeLabel = config.drawing ? `; Zeichnung ${config.drawingSize}px` : '';
            const geometryLabel = config.drawing ? `; Standardgeometrie ${config.standardGeometry !== false ? 'an' : 'aus'}` : '';
            return `Körper: ${bodyLabels[config.body]}; ${targetLabels[config.target]}; ${variantLabels[config.variant]}; ${drawingLabels[config.drawing ? 'zeichnung' : 'skizze']}; ${solutionLabel}${sizeLabel}${geometryLabel}`;
        };

        const addSolidBuilderTask = () => {
            const config = { ...solidBuilder };
            const key = solidBuilderKey(config);
            const existing = dynamicBuilderEntries.value.find(entry => entry.key === key);
            if (!existing) {
                dynamicBuilderEntries.value.push({
                    key,
                    label: solidBuilderLabel(config),
                    group: 'solid',
                    config
                });
                state.taskWeights.value[key] = 1;
            }
            if (!state.selectedTypes.value.includes(key)) {
                state.selectedTypes.value.push(key);
            }
            syncShareUrl();
        };

        watch(selectedGrade, grade => {
            const numericGrade = Number(grade);
            if (numericGrade === 9) triangleBuilder.right = true;
            if (numericGrade === 10) triangleBuilder.right = false;
        });

        watch(() => triangleBuilder.right, right => {
            triangleBuilder.solver = 'auto';
            triangleBuilder.targets = right ? 'seiten_winkel' : 'ein_wert';
        });

        const syncShareUrl = () => {
            const allowed = new Set(activeVisibleTypeKeys.value);
            const rawTypes = state.currentView.value === 'quiz'
                ? state.quizSelectedTypes.value
                : state.selectedTypes.value;
            const types = rawTypes.filter(type => allowed.has(type));
            const url = shareLink.write(window.location.href, {
                grade: selectedGrade.value,
                types,
                taskCount: state.taskCount.value,
                arrangement: state.taskArrangementMode.value,
                pages: state.worksheetA5Pages.value,
                presentationColumns: state.presentationColumns.value,
                worksheetTitle: state.worksheetTitle.value,
                weights: state.taskWeights.value,
                weightsEnabled: state.weights.value,
                taskMode: state.taskMode.value
            });
            const nextUrl = `${url.pathname}${url.search}${url.hash}`;
            const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
            if (nextUrl !== currentUrl) {
                try {
                    window.history.replaceState({}, '', url);
                } catch (e) {
                    // Ignore on restrictive file:// environments
                }
            }
        };

        const taskGeneration = window.MTGTaskGenerationModule.createTaskGenerationModule({
            state,
            createTask,
            selectedGrade
        });

        const presentationMode = window.MTGPresentationModeModule.createPresentationMode({
            state,
            taskGeneration,
            nextTick,
            typesetMathJax,
            createJsonImportHandler,
            getVisibleTypeKeys: () => visibleTypeKeys.value,
            onTasksGenerated: syncShareUrl
        });

        const worksheetMode = window.MTGWorksheetModeModule.createWorksheetMode({
            state,
            taskGeneration,
            nextTick,
            typesetMathJax,
            selectedGrade,
            createJsonImportHandler,
            onTasksGenerated: syncShareUrl
        });

        const quizMode = isQuizEnabled
            ? window.MTGQuizModeModule.createQuizMode({
                state,
                taskGeneration,
                nextTick,
                typesetMathJax,
                createJsonImportHandler,
                onTasksGenerated: syncShareUrl,
                getVisibleTypeKeys: () => quizVisibleTypeKeys.value
            })
            : {
                showQuizSolutions: ref(false),
                quizColumns: ref([]),
                exportQuizJSON: () => {},
                importQuizJSON: () => {},
                openQuizImportDialog: () => {},
                quizImportInput: ref(null),
                generateQuiz: async () => {},
                toggleQuizSolutions: async () => {}
            };

        const activeSelectedTypes = computed({
            get: () => state.currentView.value === 'quiz'
                ? state.quizSelectedTypes.value
                : state.selectedTypes.value,
            set: value => {
                if (state.currentView.value === 'quiz') {
                    state.quizSelectedTypes.value = value;

                    const quizTypes = new Set(quizVisibleTypeKeys.value);
                    const updatedSelectedTypes = state.selectedTypes.value.filter(type => !quizTypes.has(type));

                    for (const type of value) {
                        if (!updatedSelectedTypes.includes(type)) {
                            updatedSelectedTypes.push(type);
                        }
                    }

                    state.selectedTypes.value = updatedSelectedTypes;
                    return;
                }

                state.selectedTypes.value = value;
            }
        });

        const activeSelectedTypesCount = computed(() => activeSelectedTypes.value.length);

        const activeTaskWeights = computed(() => state.currentView.value === 'quiz'
            ? state.quizTaskWeights.value
            : state.taskWeights.value);

        let blockHoverOpen = false;

        const preserveBodyFocus = () => {
            if (document.activeElement && document.activeElement.tagName === 'SELECT') {
                document.activeElement.blur();
            }
            if (document.activeElement && document.activeElement.tagName === 'BODY') {
                return;
            }
            document.body.focus?.();
        };

        const closeNativeSelect = select => {
            select.blur();
            if (document.activeElement === select) {
                setTimeout(() => {
                    select.blur();
                    preserveBodyFocus();
                }, 0);
            }
        };

        const openViewDropdown = event => {
            if (blockHoverOpen) {
                return;
            }

            const select = event.target;
            if (typeof select.showPicker === 'function') {
                select.showPicker();
                return;
            }
            select.focus();
            if (typeof select.click === 'function') {
                select.click();
            }
        };

        const onModuleSelect = async event => {
            const select = event.target;
            const value = select.value;
            blockHoverOpen = true;
            closeNativeSelect(select);
            await navigation.switchView(value);
            closeNativeSelect(select);
            setTimeout(() => {
                blockHoverOpen = false;
            }, 200);
        };

        const builderDraftTask = ref(null);
        const builderDraftType = ref('');
        const builderReplaceIndex = ref(null);
        const builderImportInput = ref(null);
        const builderShowPreviewSolution = ref(false);
        const builderShowTaskSolutions = ref(false);
        const builderDisplayMode = ref('worksheet');
        const builderQuizMode = ref(false);
        const builderSidebarWidth = ref(585);
        const builderIsResizing = ref(false);
        let builderResizeStartX = 0;
        let builderResizeStartWidth = 0;
        const builderDragIndex = ref(null);
        const builderEditingIndex = ref(null);
        const builderEditTaskText = ref('');
        const builderEditSolutionText = ref('');
        const getBuilderTaskMarkup = (task, showSolution = false) => {
            if (!task) {
                return '';
            }

            if (showSolution) {
                return task.solution ?? '';
            }

            return task.textPrint || task.textDisplay || '';
        };

        const builderDraftMarkup = computed(() => getBuilderTaskMarkup(builderDraftTask.value, builderShowPreviewSolution.value));
        const builderReplaceTargetLabel = computed(() => {
            const index = builderReplaceIndex.value;
            if (!Number.isInteger(index) || index < 0 || index >= state.tasks.value.length) {
                return '';
            }

            const task = state.tasks.value[index];
            const typeKey = task?.type;
            return typeLabels[typeKey] ?? typeKey ?? '';
        });

        const builderTaskTypeStats = computed(() => {
            const counts = Object.fromEntries(Object.keys(typeLabels).map(type => [type, 0]));
            state.tasks.value.forEach(task => {
                if (task && typeof task.type === 'string') {
                    counts[task.type] = (counts[task.type] ?? 0) + 1;
                }
            });
            return Object.entries(typeLabels).map(([type, label]) => ({ type, label, count: counts[type] ?? 0 }));
        });

        const builderTaskTypeRows = computed(() => {
            const rows = [];
            const stats = builderTaskTypeStats.value;
            for (let i = 0; i < stats.length; i += 2) {
                rows.push({
                    left: stats[i],
                    right: stats[i + 1] || { type: '', label: '', count: 0 }
                });
            }
            return rows;
        });

        const syncTaskCountFromTasks = () => {
            state.taskCount.value = state.tasks.value.length;
        };

        const builderTaskOptions = () => builderQuizMode.value ? { mode: 'quiz' } : {};

        const builderGenerateTaskPreview = async type => {
            const task = taskGeneration.generateTaskByType(type, 'default', builderTaskOptions());
            if (!task) {
                return;
            }

            builderDraftTask.value = task;
            builderDraftType.value = type;
            builderShowPreviewSolution.value = false;

            await nextTick();
            await typesetMathJax();
        };

        const builderTogglePreviewSolution = async () => {
            builderShowPreviewSolution.value = !builderShowPreviewSolution.value;

            await nextTick();
            await typesetMathJax();
        };

        const builderToggleTaskSolutions = async () => {
            builderShowTaskSolutions.value = !builderShowTaskSolutions.value;

            await nextTick();
            await typesetMathJax();
        };

        const builderToggleDisplayMode = async () => {
            builderDisplayMode.value = builderDisplayMode.value === 'presentation'
                ? 'worksheet'
                : 'presentation';

            await nextTick();
            await typesetMathJax();
        };

        const builderAddDraftTask = async () => {
            if (!builderDraftTask.value) {
                return;
            }

            state.tasks.value.push({ ...builderDraftTask.value });
            state.showWorksheetSolutions.value = false;
            state.showSolutions.value = false;
            syncTaskCountFromTasks();

            await nextTick();
            await typesetMathJax();
        };

        const builderRemoveTask = async index => {
            if (!Number.isInteger(index) || index < 0 || index >= state.tasks.value.length) {
                return;
            }

            state.tasks.value.splice(index, 1);

            if (builderReplaceIndex.value === index) {
                builderReplaceIndex.value = null;
            } else if (Number.isInteger(builderReplaceIndex.value) && builderReplaceIndex.value > index) {
                builderReplaceIndex.value -= 1;
            }

            syncTaskCountFromTasks();

            await nextTick();
            await typesetMathJax();
        };

        const builderClearTasks = () => {
            state.tasks.value = [];
            builderReplaceIndex.value = null;
            builderEditingIndex.value = null;
            builderDragIndex.value = null;
            syncTaskCountFromTasks();
        };

        const builderResortTasks = async () => {
            const tasks = [...state.tasks.value];
            if (tasks.length < 2) {
                return;
            }

            const mode = state.taskArrangementMode.value;

            if (mode === 'random') {
                for (let i = tasks.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [tasks[i], tasks[j]] = [tasks[j], tasks[i]];
                }
            } else if (mode === 'ordered' || mode === 'random-ordered') {
                const labelOrder = Object.keys(typeLabels);
                const groups = {};
                for (const task of tasks) {
                    const key = task.type || '__unknown';
                    if (!groups[key]) groups[key] = [];
                    groups[key].push(task);
                }
                const orderedKeys = [
                    ...labelOrder.filter(k => groups[k]),
                    ...Object.keys(groups).filter(k => !labelOrder.includes(k))
                ];
                if (mode === 'random-ordered') {
                    for (let i = orderedKeys.length - 1; i > 0; i--) {
                        const j = Math.floor(Math.random() * (i + 1));
                        [orderedKeys[i], orderedKeys[j]] = [orderedKeys[j], orderedKeys[i]];
                    }
                }
                state.tasks.value = orderedKeys.flatMap(k => groups[k]);
                builderReplaceIndex.value = null;
                builderEditingIndex.value = null;
                syncTaskCountFromTasks();
                await nextTick();
                await typesetMathJax();
                return;
            }

            state.tasks.value = tasks;
            builderReplaceIndex.value = null;
            builderEditingIndex.value = null;
            syncTaskCountFromTasks();

            await nextTick();
            await typesetMathJax();
        };

        const builderStartReplaceTask = index => {
            if (!Number.isInteger(index) || index < 0 || index >= state.tasks.value.length) {
                return;
            }

            builderReplaceIndex.value = index;
        };

        const builderCancelReplaceTask = () => {
            builderReplaceIndex.value = null;
        };

        const builderApplyDraftReplacement = async () => {
            const index = builderReplaceIndex.value;
            if (!builderDraftTask.value || !Number.isInteger(index) || index < 0 || index >= state.tasks.value.length) {
                return;
            }

            state.tasks.value.splice(index, 1, { ...builderDraftTask.value });
            builderReplaceIndex.value = null;

            await nextTick();
            await typesetMathJax();
        };

        const builderDuplicateTask = async index => {
            if (!Number.isInteger(index) || index < 0 || index >= state.tasks.value.length) {
                return;
            }

            const sourceTask = state.tasks.value[index];
            const duplicate = taskGeneration.generateTaskByType(sourceTask.type, 'default', builderTaskOptions());
            if (!duplicate) {
                return;
            }

            const nextTasks = [...state.tasks.value];
            nextTasks.splice(index + 1, 0, duplicate);
            state.tasks.value = nextTasks;

            if (Number.isInteger(builderEditingIndex.value) && builderEditingIndex.value > index) {
                builderEditingIndex.value += 1;
            }
            if (Number.isInteger(builderReplaceIndex.value) && builderReplaceIndex.value > index) {
                builderReplaceIndex.value += 1;
            }

            syncTaskCountFromTasks();

            await nextTick();
            await typesetMathJax();
        };

        const builderRerollTask = async (index, forcedType = null) => {
            if (!Number.isInteger(index) || index < 0 || index >= state.tasks.value.length) {
                return;
            }

            const currentType = forcedType || state.tasks.value[index]?.type;
            if (!currentType) {
                return;
            }

            const replacement = taskGeneration.generateTaskByType(currentType, 'default', builderTaskOptions());
            if (!replacement) {
                return;
            }

            state.tasks.value.splice(index, 1, replacement);

            await nextTick();
            await typesetMathJax();
        };

        const openBuilderImportDialog = () => {
            builderImportInput.value?.click();
        };

        const importBuilderJSON = createJsonImportHandler({
            loadTasks: taskGeneration.loadTasksFromJSON,
            getVisibleKeys: () => visibleTypeKeys.value,
            setSelectedTypes: types => {
                state.selectedTypes.value = types;
            },
            onAfterLoad: async () => {
                state.currentView.value = 'worksheet-builder';
                state.isSettingsSidebarOpen.value = false;
                builderReplaceIndex.value = null;
            }
        });

        const globalJsonImportHandlers = {
            worksheet: worksheetMode.importWorksheetJSON,
            presentation: presentationMode.importPresentationJSON,
            'worksheet-builder': importBuilderJSON,
            quiz: quizMode.importQuizJSON
        };

        const handleGlobalJsonDragOver = event => {
            if (event.dataTransfer?.types?.includes('Files')) {
                event.preventDefault();
                event.dataTransfer.dropEffect = 'copy';
            }
        };

        const handleGlobalJsonDrop = event => {
            const file = event.dataTransfer?.files?.[0];
            if (!file) {
                return;
            }

            event.preventDefault();
            if (!file.name.toLowerCase().endsWith('.json') && file.type !== 'application/json') {
                return;
            }

            const importHandler = globalJsonImportHandlers[state.currentView.value]
                || worksheetMode.importWorksheetJSON;
            importHandler({ target: { files: [file] } });
        };

        const exportBuilderJSON = () => {
            const date = new Date().toISOString().slice(0, 10);
            taskGeneration.downloadJSONFile(
                `becker357-arbeitsblatt-${date}.json`,
                taskGeneration.getTaskExportDocument()
            );
        };

        const builderBeginInlineEdit = index => {
            if (!Number.isInteger(index) || index < 0 || index >= state.tasks.value.length) {
                return;
            }

            const task = state.tasks.value[index];
            builderEditingIndex.value = index;
            builderEditTaskText.value = task.textPrint || task.textDisplay || '';
            builderEditSolutionText.value = task.solution || '';
        };

        const builderCancelInlineEdit = () => {
            builderEditingIndex.value = null;
            builderEditTaskText.value = '';
            builderEditSolutionText.value = '';
        };

        const builderSaveInlineEdit = async () => {
            const index = builderEditingIndex.value;
            if (!Number.isInteger(index) || index < 0 || index >= state.tasks.value.length) {
                return;
            }

            const updatedTask = {
                ...state.tasks.value[index],
                textDisplay: builderEditTaskText.value,
                textPrint: builderEditTaskText.value,
                solution: builderEditSolutionText.value
            };

            state.tasks.value.splice(index, 1, updatedTask);
            builderCancelInlineEdit();

            await nextTick();
            await typesetMathJax();
        };

        const builderHandleDragStart = index => {
            builderDragIndex.value = index;
        };

        const builderHandleDragOver = event => {
            event.preventDefault();
        };

        const builderHandleSidebarResize = event => {
            if (!builderIsResizing.value) {
                return;
            }

            event.preventDefault();
            const clientX = event.type.startsWith('touch')
                ? event.touches[0].clientX
                : event.clientX;
            const delta = clientX - builderResizeStartX;
            const minWidth = 500;
            const maxWidth = Math.max(minWidth, Math.floor(window.innerWidth / 2));
            const nextWidth = Math.min(Math.max(builderResizeStartWidth + delta, minWidth), maxWidth);
            builderSidebarWidth.value = nextWidth;
        };

        const builderStopSidebarResize = () => {
            if (!builderIsResizing.value) {
                return;
            }

            builderIsResizing.value = false;
            window.removeEventListener('mousemove', builderHandleSidebarResize);
            window.removeEventListener('mouseup', builderStopSidebarResize);
            window.removeEventListener('touchmove', builderHandleSidebarResize);
            window.removeEventListener('touchend', builderStopSidebarResize);
        };

        const builderStartSidebarResize = event => {
            builderIsResizing.value = true;
            builderResizeStartX = event.clientX;
            builderResizeStartWidth = builderSidebarWidth.value;

            window.addEventListener('mousemove', builderHandleSidebarResize);
            window.addEventListener('mouseup', builderStopSidebarResize);
            window.addEventListener('touchmove', builderHandleSidebarResize, { passive: false });
            window.addEventListener('touchend', builderStopSidebarResize);
        };

        const builderStartSidebarResizeTouch = event => {
            if (!event.touches || !event.touches[0]) {
                return;
            }

            builderIsResizing.value = true;
            builderResizeStartX = event.touches[0].clientX;
            builderResizeStartWidth = builderSidebarWidth.value;

            window.addEventListener('mousemove', builderHandleSidebarResize);
            window.addEventListener('mouseup', builderStopSidebarResize);
            window.addEventListener('touchmove', builderHandleSidebarResize, { passive: false });
            window.addEventListener('touchend', builderStopSidebarResize);
        };

        const builderHandleDrop = async targetIndex => {
            const sourceIndex = builderDragIndex.value;
            if (!Number.isInteger(sourceIndex) || !Number.isInteger(targetIndex) || sourceIndex === targetIndex) {
                builderDragIndex.value = null;
                return;
            }

            const nextTasks = [...state.tasks.value];
            const [movedTask] = nextTasks.splice(sourceIndex, 1);
            nextTasks.splice(targetIndex, 0, movedTask);
            state.tasks.value = nextTasks;

            if (builderEditingIndex.value === sourceIndex) {
                builderEditingIndex.value = targetIndex;
            } else if (Number.isInteger(builderEditingIndex.value)) {
                if (sourceIndex < builderEditingIndex.value && targetIndex >= builderEditingIndex.value) {
                    builderEditingIndex.value -= 1;
                } else if (sourceIndex > builderEditingIndex.value && targetIndex <= builderEditingIndex.value) {
                    builderEditingIndex.value += 1;
                }
            }

            if (builderReplaceIndex.value === sourceIndex) {
                builderReplaceIndex.value = targetIndex;
            } else if (Number.isInteger(builderReplaceIndex.value)) {
                if (sourceIndex < builderReplaceIndex.value && targetIndex >= builderReplaceIndex.value) {
                    builderReplaceIndex.value -= 1;
                } else if (sourceIndex > builderReplaceIndex.value && targetIndex <= builderReplaceIndex.value) {
                    builderReplaceIndex.value += 1;
                }
            }

            builderDragIndex.value = null;

            await nextTick();
            await typesetMathJax();
        };

        const builderHandleDragEnd = () => {
            builderDragIndex.value = null;
        };

        const navigation = window.MTGNavigationModule.createNavigationModule({
            state,
            nextTick,
            typesetMathJax
        });

        const getActiveSelectedTypesRef = () => state.currentView.value === 'quiz'
            ? state.quizSelectedTypes
            : state.selectedTypes;

        const getActiveTaskWeightsRef = () => state.currentView.value === 'quiz'
            ? state.quizTaskWeights
            : state.taskWeights;

        const selectAllTypes = () => {
            const selectedTypesRef = getActiveSelectedTypesRef();
            const allSelected = activeVisibleTypeKeys.value.length === selectedTypesRef.value.length &&
                               activeVisibleTypeKeys.value.every(type => selectedTypesRef.value.includes(type));
            
            if (allSelected) {
                selectedTypesRef.value = [];
            } else {
                selectedTypesRef.value = [...activeVisibleTypeKeys.value];
            }
        };

        const randomizeTypeSelection = () => {
            if (!window.MTGRandomSelection) {
                window.alert('Die Zufallsauswahl-Konfiguration konnte nicht geladen werden.');
                return false;
            }

            if (state.currentView.value !== 'quiz') {
                state.weights.value = true;
            }

            const classTypes = activeVisibleTypeKeys.value;
            const selectedTypesRef = getActiveSelectedTypesRef();
            const taskWeightsRef = getActiveTaskWeightsRef();
            const result = window.MTGRandomSelection.select({
                mode: getRandomSelectionMode(),
                grade: selectedGrade.value,
                selection: randomSelectionKey.value,
                availableTypes: classTypes
            });
            if (!result) {
                window.alert('Die Zufallsauswahl-Konfiguration konnte nicht geladen werden.');
                return false;
            }
            if (result.taskCount !== null) {
                state.taskCount.value = result.taskCount;
            }
            selectedTypesRef.value = result.selectedTypes;
            classTypes.forEach(type => {
                taskWeightsRef.value[type] = result.weights[type] ?? 1;
            });
            return true;
        };

        const closeRandomSelectionMenu = () => {
            randomSelectionMenuOpen.value = false;
        };

        const toggleRandomSelectionMenu = () => {
            if (randomSelectionMenuOpen.value) {
                closeRandomSelectionMenu();
                return;
            }
            const options = randomSelectionOptions.value;
            if (!options.some(option => option.key === randomSelectionKey.value)) {
                randomSelectionKey.value = options[0]?.key ?? 'GK';
            }
            randomSelectionMenuOpen.value = true;
        };

        const chooseRandomSelection = key => {
            randomSelectionKey.value = key;
            closeRandomSelectionMenu();
            randomizeTypeSelection();
        };

        const handleDocumentClick = event => {
            if (!event.target.closest('.random-selection-menu')) {
                closeRandomSelectionMenu();
            }
        };

        const generateRandomWorksheet = async () => {
            if (!randomizeTypeSelection()) {
                return;
            }
            await worksheetMode.generateWorksheet();
        };

        const generateRandomPresentation = async () => {
            if (!randomizeTypeSelection()) {
                return;
            }
            await presentationMode.generateAll();
        };

        const selectAllQuizTypes = () => {
            if (!isQuizEnabled) {
                return;
            }
            state.quizSelectedTypes.value = [...quizVisibleTypeKeys.value];
        };

        const refreshCurrentView = async () => {
            if (state.currentView.value === 'worksheet') {
                await worksheetMode.generateWorksheet();
                return;
            }

            if (state.currentView.value === 'worksheet-builder') {
                await nextTick();
                await typesetMathJax();
                return;
            }

            if (state.currentView.value === 'presentation') {
                await presentationMode.generateAll();
                return;
            }

            if (state.currentView.value === 'quiz') {
                await quizMode.generateQuiz();
            }
        };

        const getShareableView = view => view === 'quiz' ? 'worksheet' : view;
        const viewToHash = { presentation: 'p', 'worksheet-builder': 'b', quiz: 'q' };
        const hashToView = { p: 'presentation', b: 'worksheet-builder', q: 'worksheet', presentation: 'presentation', 'worksheet-builder': 'worksheet-builder', quiz: 'worksheet', worksheet: 'worksheet', home: 'worksheet' };

        const getViewFromUrl = () => {
            const url = new URL(window.location.href);
            const queryView = url.searchParams.get('view');
            const hashView = url.hash.replace(/^#/, '');
            const candidate = queryView || hashView;
            const mapped = hashToView[candidate];
            if (!mapped) return 'worksheet';
            return mapped;
        };

        const initializeViewFromUrl = async () => {
            const initialView = getViewFromUrl();
            if (initialView !== 'worksheet' && initialView !== 'home') {
                suppressHistorySync = true;
                try {
                    await navigation.switchView(initialView);
                    await generateFromSharedUrl(initialView);
                } finally {
                    suppressHistorySync = false;
                }
                return;
            }

            await navigation.switchView('worksheet');
            await generateFromSharedUrl('worksheet');
        };

        const generateFromSharedUrl = async view => {
            if (state.selectedTypes.value.length === 0) {
                return;
            }

            if (view === 'worksheet') {
                await worksheetMode.generateWorksheet();
                return;
            }

            if (view === 'presentation') {
                await presentationMode.generateAll();
            }
        };

        const syncUrlWithView = view => {
            if (suppressHistorySync) {
                return;
            }

            const url = new URL(window.location.href);
            if (['http:', 'https:'].includes(url.protocol) && url.pathname.endsWith('/index.html')) {
                url.pathname = url.pathname.slice(0, -'index.html'.length);
            }

            const hash = viewToHash[view];
            url.searchParams.delete('view');

            if (hash) {
                url.hash = hash;
            } else {
                url.hash = '';
            }

            const nextUrl = `${url.pathname}${url.search}${url.hash}`;
            const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;

            if (nextUrl === currentUrl) {
                return;
            }

            window.history.pushState({}, '', url);
        };

        let suppressHistorySync = true;

        watch(() => state.currentView.value, async view => {
            syncUrlWithView(view);
            document.body.dataset.view = view;

            if (isQuizEnabled && view === 'quiz') {
                if (state.quizSelectedTypes.value.length === 0 && state.selectedTypes.value.length > 0) {
                    state.quizSelectedTypes.value = state.selectedTypes.value
                        .filter(type => quizVisibleTypeKeys.value.includes(type));
                }
            }

            if (view !== 'worksheet-builder') {
                builderReplaceIndex.value = null;
                builderEditingIndex.value = null;
                builderDragIndex.value = null;
            }

            await nextTick();
            await typesetMathJax();
        }, { immediate: true });

        watch(() => state.worksheetA5Pages.value, async () => {
            syncShareUrl();
            if (state.currentView.value !== 'worksheet' || !state.hasGeneratedTasks.value) {
                return;
            }

            await nextTick();
            await typesetMathJax();
        });

        watch(() => state.taskArrangementMode.value, async () => {
            syncShareUrl();
            if (state.currentView.value === 'worksheet' && state.hasGeneratedTasks.value) {
                await worksheetMode.generateWorksheet();
            }
        });

        watch(() => state.worksheetTitle.value, () => {
            syncShareUrl();
        });

        watch(() => state.presentationColumns.value, async () => {
            syncShareUrl();
            if (state.currentView.value !== 'presentation' || !state.hasGeneratedTasks.value) {
                return;
            }

            await nextTick();
            await typesetMathJax();
        });

        const applyViewFromUrl = async () => {
            const urlView = getViewFromUrl();

            if (urlView === state.currentView.value) {
                return;
            }

            suppressHistorySync = true;
            try {
                await navigation.switchView(urlView);
            } finally {
                suppressHistorySync = false;
            }
        };

        const loadRandomSelectionConfig = async () => {
            const config = window.MTG_RANDOM_SELECTION_CONFIG;
            if (!config || typeof config !== 'object' || (!config.generator && !config.default)) {
                throw new Error('MTG: Zufallsauswahl-Konfiguration fehlt oder ist ungültig.');
            }
            randomSelectionConfig.value = config;
        };

        const printWorksheet = () => {
            window.print();
        };

        onMounted(async () => {
            await loadRandomSelectionConfig();
            await initializeViewFromUrl();
            suppressHistorySync = false;
            syncUrlWithView(state.currentView.value);
            updatePresentationHeaderVisibility();
            window.addEventListener('popstate', applyViewFromUrl);
            window.addEventListener('dragover', handleGlobalJsonDragOver);
            window.addEventListener('drop', handleGlobalJsonDrop);
            window.addEventListener('scroll', updatePresentationHeaderVisibility, { passive: true });
            window.addEventListener('resize', updatePresentationHeaderVisibility);
            document.addEventListener('click', handleDocumentClick);
        });

        onBeforeUnmount(() => {
            window.removeEventListener('popstate', applyViewFromUrl);
            window.removeEventListener('dragover', handleGlobalJsonDragOver);
            window.removeEventListener('drop', handleGlobalJsonDrop);
            window.removeEventListener('scroll', updatePresentationHeaderVisibility);
            window.removeEventListener('resize', updatePresentationHeaderVisibility);
            document.removeEventListener('click', handleDocumentClick);
        });

        return {
            ...state,
            presentationHeaderVisible,
            worksheetHeaderVisible,
            viewTabs,
            selectedGrade,
            gradeOptions,
            visibleTypeEntries,
            activeVisibleTypeKeys,
            activeVisibleTypeEntries,
            activeSelectedTypes,
            activeTaskWeights,
            activeSelectedTypesCount,
            selectAllTypes,
            randomizeTypeSelection,
            randomSelectionMenuOpen,
            randomSelectionKey,
            randomSelectionOptions,
            toggleRandomSelectionMenu,
            closeRandomSelectionMenu,
            chooseRandomSelection,
            selectAllQuizTypes,
            triangleBuilder,
            solidBuilder,
            solidMaterials: MTGSolidSolver.stoffe,
            dynamicBuilderEntries,
            addUnifiedTriangleBuilderTask,
            addSolidBuilderTask,
            generateRandomWorksheet,
            refreshCurrentView,
            openViewDropdown,
            onModuleSelect,
            builderDraftTask,
            builderDraftType,
            builderDraftMarkup,
            builderReplaceIndex,
            builderReplaceTargetLabel,
            builderShowPreviewSolution,
            builderShowTaskSolutions,
            builderDisplayMode,
            builderQuizMode,
            builderDragIndex,
            builderEditingIndex,
            builderEditTaskText,
            builderEditSolutionText,
            getBuilderTaskMarkup,
            builderGenerateTaskPreview,
            builderTogglePreviewSolution,
            builderToggleTaskSolutions,
            builderToggleDisplayMode,
            builderAddDraftTask,
            builderRemoveTask,
            builderClearTasks,
            builderResortTasks,
            builderStartReplaceTask,
            builderCancelReplaceTask,
            builderApplyDraftReplacement,
            builderTaskTypeStats,
            builderTaskTypeRows,
            builderDuplicateTask,
            builderRerollTask,
            builderBeginInlineEdit,
            builderCancelInlineEdit,
            builderSaveInlineEdit,
            builderHandleDragStart,
            builderHandleDragOver,
            builderHandleDrop,
            builderHandleDragEnd,
            builderSidebarWidth,
            builderStartSidebarResize,
            builderStartSidebarResizeTouch,
            openBuilderImportDialog,
            importBuilderJSON,
            exportBuilderJSON,
            builderImportInput,
            openSettingsSidebar: navigation.openSettingsSidebar,
            closeSettingsSidebar: navigation.closeSettingsSidebar,
            toggleSettingsSidebar: navigation.toggleSettingsSidebar,
            goHome: navigation.goHome,
            switchView: navigation.switchView,
            generateAll: presentationMode.generateAll,
            generateRandomPresentation,
            toggleSolutions: presentationMode.toggleSolutions,
            toggleDarkMode: presentationMode.toggleDarkMode,
            togglePresentationFullWindow: presentationMode.togglePresentationFullWindow,
            exportJSON: presentationMode.exportJSON,
            openPresentationImportDialog: presentationMode.openPresentationImportDialog,
            importPresentationJSON: presentationMode.importPresentationJSON,
            presentationImportInput: presentationMode.presentationImportInput,
            exportHTML: presentationMode.exportHTML,
            generateWorksheet: worksheetMode.generateWorksheet,
            toggleWorksheetSolutions: worksheetMode.toggleWorksheetSolutions,
            toggleWorksheetLayoutMode: worksheetMode.toggleWorksheetLayoutMode,
            exportWorksheetJSON: worksheetMode.exportWorksheetJSON,
            printWorksheet,
            importWorksheetJSON: worksheetMode.importWorksheetJSON,
            openWorksheetImportDialog: worksheetMode.openWorksheetImportDialog,
            worksheetImportInput: worksheetMode.worksheetImportInput,
            showQuizSolutions: quizMode.showQuizSolutions,
            quizColumns: quizMode.quizColumns,
            quizNumber: state.quizNumber,
            exportQuizJSON: quizMode.exportQuizJSON,
            importQuizJSON: quizMode.importQuizJSON,
            openQuizImportDialog: quizMode.openQuizImportDialog,
            quizImportInput: quizMode.quizImportInput,
            generateQuiz: quizMode.generateQuiz,
            toggleQuizSolutions: quizMode.toggleQuizSolutions,
            typeLabels
        };
    }
}).mount('#app');
