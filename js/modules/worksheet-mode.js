window.MTGWorksheetModeModule = {
    createWorksheetMode({ state, taskGeneration, nextTick, typesetMathJax, selectedGrade, createJsonImportHandler, onTasksGenerated }) {
        const getVisibleTypeKeys = () => {
            const gradeKey = selectedGrade?.value === 'GS'
                ? 'grundschule'
                : `klasse${selectedGrade?.value}`;
            const mode = state.taskMode.value === 'calculator' ? 'calculator' : 'default';
            return window.MTGTaskTypes.forGrade(mode, gradeKey);
        };

        const toggleWorksheetSolutions = async () => {
            state.showWorksheetSolutions.value = !state.showWorksheetSolutions.value;
            await nextTick();
            await typesetMathJax();
        };

        const toggleWorksheetLayoutMode = async () => {
            state.worksheetLayoutMode.value = state.worksheetLayoutMode.value === 'presentation'
                ? 'worksheet'
                : 'presentation';
            await nextTick();
            await typesetMathJax();
        };

        const generateWorksheet = async () => {
            if (!taskGeneration.buildTasks()) {
                return;
            }

            state.currentView.value = 'worksheet';
            state.isSettingsSidebarOpen.value = false;
            if (typeof onTasksGenerated === 'function') {
                onTasksGenerated();
            }

            await nextTick();
            await typesetMathJax();
        };

        const exportWorksheetJSON = () => {
            const date = new Date().toISOString().slice(0, 10);
            taskGeneration.downloadJSONFile(
                `becker357-arbeitsblatt-${date}.json`,
                taskGeneration.getTaskExportDocument(),
                { syncDocumentLocation: true }
            );
        };

        const worksheetImportInput = Vue.ref(null);

        const openWorksheetImportDialog = () =>
            taskGeneration.openJSONDocument(worksheetImportInput.value, importWorksheetJSON);

        const importWorksheetJSON = createJsonImportHandler({
            loadTasks: taskGeneration.loadTasksFromJSON,
            getVisibleKeys: getVisibleTypeKeys,
            setSelectedTypes: types => {
                if (state.taskCounts?.value) {
                    const allowed = new Set(getVisibleTypeKeys());
                    const selected = new Set(types.filter(type => allowed.has(type)));
                    Object.keys(state.taskCounts.value).forEach(type => {
                        if (allowed.has(type)) {
                            state.taskCounts.value[type] = selected.has(type) ? 1 : 0;
                        }
                    });
                }
                state.selectedTypes.value = types;
            },
            onAfterLoad: async () => {
                state.currentView.value = 'worksheet';
                state.isSettingsSidebarOpen.value = false;
                state.showWorksheetSolutions.value = false;
            }
        });

        return {
            toggleWorksheetSolutions,
            toggleWorksheetLayoutMode,
            generateWorksheet,
            exportWorksheetJSON,
            importWorksheetJSON,
            openWorksheetImportDialog,
            worksheetImportInput
        };
    }
};
