window.MTGStateModule = {
  createState(Vue, typeLabels) {
    const { ref, computed } = Vue;

    const tasks = ref([]);
    const showSolutions = ref(false);
    const currentView = ref("worksheet");
    const isSettingsSidebarOpen = ref(false);
    const showWorksheetSolutions = ref(false);
    const worksheetLayoutMode = ref("worksheet");
    const isDarkMode = ref(window.MTGSiteTheme.isDark());
    window.MTGSiteTheme.onChange((dark) => {
      isDarkMode.value = dark;
    });
    const selectedTypes = ref([]);
    const taskWeights = ref(
      Object.fromEntries(Object.keys(typeLabels).map((type) => [type, 1])),
    );
    const taskCount = ref(20);
    const taskArrangementMode = ref("ordered");
    const individualTaskTypeOrder = ref([]);
    const presentationColumns = ref(2);
    const presentationFullWindow = ref(false);
    const worksheetTitle = ref("");
    const worksheetGrading = ref("none");
    const showWorksheetGrading = computed(
      () =>
        !showWorksheetSolutions.value &&
        ["header", "both"].includes(worksheetGrading.value),
    );
    const showWorksheetPoints = computed(
      () =>
        !showWorksheetSolutions.value &&
        ["points", "both"].includes(worksheetGrading.value),
    );
    const gtNumber = ref(1);
    const worksheetA5Pages = ref(2);
    const worksheetGroupByType = ref(false);
    const weights = ref(false);
    const detailedSolutions = ref(true);
    const quizSelectedTypes = ref([]);
    const quizTaskWeights = ref(
      Object.fromEntries(Object.keys(typeLabels).map((type) => [type, 1])),
    );
    const quizNumber = ref("1");
    const taskMode = ref("standard");

    const numberTasks = (taskList) => {
      const bonusCount = taskList.filter((task) => task.zusatzaufgabe).length;
      let regularNumber = 0;
      let bonusNumber = 0;
      return taskList.map((task) => {
        if (!task.zusatzaufgabe) return ++regularNumber;
        if (bonusCount === 1) return "Z";
        const index = String(++bonusNumber).replace(
          /\d/g,
          (digit) => "₀₁₂₃₄₅₆₇₈₉"[digit],
        );
        return "Z" + index;
      });
    };
    const taskNumbers = computed(() => numberTasks(tasks.value));

    const taskForSourceFormat = (task, pages = worksheetA5Pages.value) => {
      if (!task.worksheetCells) return task;
      const columnCount = task.worksheetCells.length;
      const { a4PairTypes, renderWorksheetRow } = window.MTGTaskGenerationModule;
      const useAllColumns =
        pages === 1 && (columnCount === 3 || a4PairTypes.has(task.type));
      const visibleCells = task.worksheetCells.slice(
        0,
        useAllColumns ? columnCount : columnCount - 1,
      );
      return {
        ...task,
        visibleCells,
        ...renderWorksheetRow(visibleCells, columnCount === 2),
      };
    };
    const visibleTasks = computed(() =>
      tasks.value.map((task) => taskForSourceFormat(task)),
    );

    const rowWiseFirstColumnTasks = computed(() =>
      visibleTasks.value.filter((_, index) => index % 2 === 0),
    );
    const rowWiseSecondColumnTasks = computed(() =>
      visibleTasks.value.filter((_, index) => index % 2 === 1),
    );
    const presentationTaskColumns = computed(() => {
      if (presentationColumns.value === 1) {
        return [
          visibleTasks.value.map((task, index) => ({
            task,
            number: taskNumbers.value[index],
          })),
        ];
      }

      return [
        rowWiseFirstColumnTasks.value.map((task, index) => ({
          task,
          number: taskNumbers.value[index * 2],
        })),
        rowWiseSecondColumnTasks.value.map((task, index) => ({
          task,
          number: taskNumbers.value[index * 2 + 1],
        })),
      ];
    });

    const getWorksheetTaskPoints = (task, defaultPoints = 0) => {
      const points = task.punkte > 0 ? task.punkte : defaultPoints;
      if (task.visibleCells?.length > 1) {
        return (points || 1) * task.visibleCells.length;
      }
      return points;
    };

    const worksheetGroups = computed(() => {
      const membership = [];
      const entries = [];
      const regularGroups = new Map();
      const bonusGroups = new Map();
      for (const task of visibleTasks.value) {
        if (!worksheetGroupByType.value || !task.type) {
          membership.push({ group: entries.length });
          entries.push({ task });
          continue;
        }

        const groups = task.zusatzaufgabe ? bonusGroups : regularGroups;
        let entry = groups.get(task.type);
        if (!entry) {
          entry = {
            task,
            title: typeLabels[task.type] ?? task.type,
            group: entries.length,
            subtasks: [],
          };
          groups.set(task.type, entry);
          entries.push(entry);
        }
        membership.push({ group: entry.group, part: entry.subtasks.length });
        entry.subtasks.push(task);
      }

      const numbers = numberTasks(entries.map((entry) => entry.task));
      return { entries, numbers, membership };
    });

    const builderNumbers = computed(() => {
      if (!worksheetGroupByType.value) return taskNumbers.value;
      const { entries, numbers, membership } = worksheetGroups.value;
      return membership.map(({ group, part }) => {
        if (!(entries[group].subtasks?.length > 1)) return numbers[group];
        let letters = "";
        for (let n = part + 1; n > 0; n = Math.floor((n - 1) / 26)) {
          letters = String.fromCharCode(97 + (n - 1) % 26) + letters;
        }
        return numbers[group] + letters;
      });
    });

    const worksheetTaskColumns = computed(() => {
      const { entries, numbers } = worksheetGroups.value;
      const left = entries.map((entry, index) => {
        const number = numbers[index];
        if (entry.subtasks?.length > 1) {
          const total = entry.subtasks.reduce(
            (sum, task) => sum + getWorksheetTaskPoints(task, 1),
            0,
          );
          return { ...entry, number, points: Number(total.toPrecision(15)) };
        }
        return {
          task: entry.task,
          number,
          points: getWorksheetTaskPoints(entry.task),
        };
      });
      return { left, right: worksheetA5Pages.value === 2 ? left : [] };
    });
    const hasGeneratedTasks = computed(() => tasks.value.length > 0);
    const hasSelectedTypes = computed(() => {
      if (currentView.value === "quiz") {
        return quizSelectedTypes.value.length > 0;
      }

      return selectedTypes.value.length > 0;
    });
    const viewTabs = [
      { key: "worksheet", label: "Arbeitsblatt" },
      { key: "presentation", label: "Präsentation" },
      { key: "worksheet-builder", label: "Customizer" },
      // { key: "quiz", label: "Quiz generieren" },
    ];

    return {
      tasks,
      showSolutions,
      currentView,
      isSettingsSidebarOpen,
      showWorksheetSolutions,
      worksheetLayoutMode,
      isDarkMode,
      selectedTypes,
      taskWeights,
      taskCount,
      taskArrangementMode,
      individualTaskTypeOrder,
      presentationColumns,
      presentationFullWindow,
      worksheetTitle,
      worksheetGrading,
      showWorksheetGrading,
      showWorksheetPoints,
      gtNumber,
      worksheetA5Pages,
      taskForSourceFormat,
      getWorksheetTaskPoints,
      worksheetGroupByType,
      weights,
      detailedSolutions,
      quizSelectedTypes,
      quizTaskWeights,
      quizNumber,
      taskMode,
      taskNumbers,
      builderNumbers,
      rowWiseFirstColumnTasks,
      rowWiseSecondColumnTasks,
      presentationTaskColumns,
      worksheetTaskColumns,
      hasGeneratedTasks,
      hasSelectedTypes,
      viewTabs,
    };
  },
};
