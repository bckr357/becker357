// ============================================================
// QUIZ-AUTO-SINGLE: Vue 3 App für den Endlosmodus (Einzelfragen)
// mit Streaks und Musterlösung
// ============================================================

const {
  createApp,
  ref,
  reactive,
  computed,
  watch,
  nextTick,
  onMounted,
  onBeforeUnmount,
} = Vue;

// The existing grading, history and live submissions all use a fraction string.
const FractionPicker = {
  props: ["spec", "modelValue", "disabled", "selection"],
  emits: ["update:modelValue", "update:selection"],
  setup(props, { emit }) {
    const marked = ref(new Set(props.selection ?? []));
    const count = computed(() => marked.value.size);
    const first = (size) => new Set(Array.from({ length: size }, (_, i) => i));
    watch(
      () => props.modelValue,
      (raw) => {
        const size = Number(raw?.split("/")[0] || 0);
        if (
          size !== count.value &&
          Number.isInteger(size) &&
          size >= 0 &&
          size <= props.spec.den
        )
          marked.value = first(size);
      },
      { immediate: true },
    );
    const graphic = computed(() =>
      MTGBruchlabor.render(
        { num: count.value, den: props.spec.den },
        {
          model: props.spec.model,
          marked: marked.value,
          template: true,
          endpoints: false,
        },
      ),
    );
    function update(next) {
      if (props.disabled) return;
      marked.value = next;
      emit("update:selection", [...next]);
      emit(
        "update:modelValue",
        next.size ? next.size + "/" + props.spec.den : "",
      );
    }
    function choose(event) {
      const part = event.target.dataset.part;
      if (part === undefined) return;
      const index = Number(part);
      if (props.spec.model === "strecke") {
        update(first(count.value === index + 1 ? index : index + 1));
      } else {
        const next = new Set(marked.value);
        if (!next.delete(index)) next.add(index);
        update(next);
      }
    }
    function adjust(step) {
      const next = new Set(marked.value);
      if (step < 0) next.delete([...next].at(-1));
      else {
        let index = 0;
        while (next.has(index)) index++;
        if (index < props.spec.den) next.add(index);
      }
      update(next);
    }
    return { count, graphic, choose, adjust };
  },
  template: `
    <div class="fraction-picker" :aria-disabled="disabled">
      <div v-html="graphic" @click="choose"></div>
      <div>
        <button type="button" class="btn" aria-label="Ein Teil weniger"
          @click="adjust(-1)" :disabled="disabled || !count">−</button>
        <span aria-live="polite">{{ count }} von {{ spec.den }} markiert</span>
        <button type="button" class="btn" aria-label="Ein Teil mehr"
          @click="adjust(1)" :disabled="disabled || count === spec.den">+</button>
      </div>
    </div>`,
};

const app = createApp({
  components: {
    "fraction-picker": FractionPicker,
    "math-key-input": window.MathKeyInputComponent,
  },
  setup() {
    const grade = ref(10);
    const selectedTypes = ref([]);
    const catalog = window.MTGTaskTypes;
    const variantChoices = reactive({ ...catalog.quizVariantChoices });
    let activeAssignment = null;
    const taskVariants = reactive(
      Object.fromEntries(
        Object.entries(variantChoices).map(([type, choices]) => [
          type,
          Object.keys(choices),
        ]),
      ),
    );
    watch(grade, (level) => {
      catalog.updateGradeVariants(
        catalog.quizVariantChoices, level, variantChoices, taskVariants,
      );
    }, { flush: "sync" });
    const expandedVariants = reactive({});
    const resetTaskVariants = (type) => {
      if (variantChoices[type])
        taskVariants[type] = Object.keys(variantChoices[type]);
      expandedVariants[type] = false;
    };
    watch(
      selectedTypes,
      (types, previousTypes) => {
        for (const type of previousTypes) {
          if (!types.includes(type)) expandedVariants[type] = false;
        }
      },
      { flush: "sync" },
    );
    const shareLink = window.MTGShareLinkModule.createCodec(
      window.MTGShareLinkTypeRegistry,
    );
    const quizTypeLabels = Object.fromEntries(
      Object.entries(window.MTGTaskTypes.definitions).map(
        ([key, definition]) => [key, definition.quizLabel ?? definition.label],
      ),
    );
    const initialShareConfig = shareLink.read(window.location.href);
    if (initialShareConfig.grade !== null) {
      grade.value = initialShareConfig.grade;
    }
    const quizStarted = ref(false);
    const isDarkMode = ref(window.MTGSiteTheme.isDark());
    window.MTGSiteTheme.onChange((dark) => {
      isDarkMode.value = dark;
    });
    const toggleDarkMode = window.MTGSiteTheme.toggle;
    const showResultOverview = ref(false);
    const resultOverview = ref(null);
    const studentName = ref("");
    const accessMode = ref("free");
    const studentCode = ref("");
    const studentCodeInput = ref(null);
    const loginError = ref("");
    const loggedInProfile = ref(null);
    const studentTasks = ref([]);
    const studentPracticeStats = ref([]);
    const completionModal = ref(null);
    let loggingOut = false;
    let studentDashboardUnsubscribe = null;
    let studentPracticeUnsubscribe = null;

    const urlParams = new URLSearchParams(window.location.search);
    const showProgressView = ref(urlParams.get("view") === "progress");
    const directTaskType = urlParams.get("taskType");
    const directGrade = urlParams.get("grade");
    if (urlParams.get("mode") === "student") {
      accessMode.value = "student";
    }
    if (directTaskType) {
      grade.value = directGrade
        ? directGrade === "GS"
          ? "GS"
          : Number(directGrade)
        : grade.value;
    }

    // Aktuelle Einzelfrage
    const currentTask = ref(null);
    const taskHistory = ref([]);
    const currentTaskIndex = ref(0);
    const taskCounter = ref(0);
    const taskInputRef = ref(null);
    const taskCardRef = ref(null);
    const taskHelpOpen = ref(false);
    const worksheetImportInput = ref(null);

    const currentTaskHasHelp = computed(
      () =>
        !!window.MTGTaskTypes.definitions[currentTask.value?.type]?.hasHelp &&
        !!currentTask.value?.help,
    );
    const currentTaskHelp = computed(() => currentTask.value?.help ?? null);
    const toggleTaskHelp = async () => {
      if (currentTaskHasHelp.value) {
        taskHelpOpen.value = !taskHelpOpen.value;
        if (
          taskHelpOpen.value &&
          currentTaskHelp.value?.text?.includes("\\(")
        ) {
          await nextTick();
          await typesetMathJax();
        }
      }
    };
    watch(currentTask, () => {
      taskHelpOpen.value = false;
    });

    // Laufende Statistiken
    const stats = reactive({
      correct: 0,
      totalChecked: 0,
      streak: 0,
      bestStreak: 0,
    });

    // Verfügbare Typen je nach Stufe: alle für die Klasse definierten Aufgabentypen anzeigen
    const availableTypes = computed(() => {
      const gradeKey = window.MTGTaskTypes.quizGradeKey(grade.value);
      return window.MTGTaskTypes.forGrade("quiz", gradeKey);
    });
    const availableTypeGroups = computed(() =>
      Object.entries(catalog.TOPICS)
        .map(([id, label]) => ({
          id,
          label,
          types: availableTypes.value.filter(
            (type) => catalog.definitions[type].topic === id,
          ),
        }))
        .filter((group) => group.types.length > 0),
    );

    if (initialShareConfig.types && initialShareConfig.types.length > 0) {
      const allowed = new Set(availableTypes.value);
      selectedTypes.value = initialShareConfig.types.filter((type) =>
        allowed.has(type),
      );
      for (const type of selectedTypes.value) {
        const saved = initialShareConfig.variants?.[type];
        const valid = saved?.filter((id) => Object.hasOwn(variantChoices[type] ?? {}, id));
        if (valid?.length) taskVariants[type] = valid;
      }
    }
    if (directTaskType) {
      const allowed = new Set(availableTypes.value);
      if (allowed.has(directTaskType)) {
        selectedTypes.value = [directTaskType];
        const variant = urlParams.get("variant");
        if (
          variant &&
          Object.hasOwn(variantChoices[directTaskType] ?? {}, variant)
        ) {
          taskVariants[directTaskType] = [variant];
          expandedVariants[directTaskType] = true;
        }
      }
    }

    const stripHtml = (value = "") =>
      String(value)
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<[^>]*>/g, "")
        .replace(/&nbsp;/gi, " ")
        .replace(/&amp;/gi, "&")
        .replace(/&lt;/gi, "<")
        .replace(/&gt;/gi, ">")
        .replace(/&quot;/gi, '"')
        .replace(/&#039;/gi, "'")
        .replace(/\s+/g, " ")
        .trim();

    const buildResultOverview = () => {
      const checkedTasks = taskHistory.value.filter((task) => !!task.checked);
      const tasks = checkedTasks.map((task, index) => ({
        taskNumber: index + 1,
        type: task.type,
        typeLabel: quizTypeLabels?.[task.type] || task.type,
        prompt: stripHtml(task.textDisplay),
        promptHtml: task.textDisplay || "",
        userInput: task.userInput || "",
        status: task.checked
          ? task.correct
            ? "richtig"
            : "falsch"
          : "nicht geprüft",
        correct: !!task.correct,
        solution: stripHtml(task.solution || ""),
        solutionHtml: task.solution || "",
      }));
      const currentStudentName = (studentName.value || "").trim();
      const totalChecked = checkedTasks.length;
      const correctCount = checkedTasks.filter((task) => task.correct).length;

      return {
        studentName: currentStudentName,
        quizName: currentStudentName,
        grade: grade.value,
        date: new Date().toLocaleDateString("de-DE"),
        selectedTypes: [...selectedTypes.value],
        totalTasks: tasks.length,
        totalChecked,
        correct: correctCount,
        incorrect: Math.max(totalChecked - correctCount, 0),
        successRate:
          totalChecked === 0
            ? 0
            : Math.round((correctCount / totalChecked) * 100),
        bestStreak: stats.bestStreak,
        tasks,
      };
    };

    const selectRandomTypes = () => {
      const result = window.MTGRandomSelection?.select({
        mode: "quiz",
        grade,
        availableTypes: availableTypes.value,
      });
      selectedTypes.value = result?.selectedTypes ?? [];
      if (selectedTypes.value.length === 0) {
        selectedTypes.value = [...availableTypes.value];
      }
    };

    const selectAllTypes = () => {
      selectedTypes.value = [...availableTypes.value];
    };

    const clearTypes = () => {
      Object.keys(variantChoices).forEach(resetTaskVariants);
      selectedTypes.value = [];
    };

    const onGradeChange = () => {
      const allowed = new Set(availableTypes.value);
      selectedTypes.value = selectedTypes.value.filter((type) =>
        allowed.has(type),
      );
    };

    const openWorksheetImportDialog = () => {
      worksheetImportInput.value?.click();
    };

    const importWorksheetJSON = (event) => {
      const file = event.target.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const parseResult = safeJSONParse(ev.target?.result || "");
          if (!parseResult.ok) {
            window.alert(
              "Fehler beim Laden der JSON-Datei. Bitte prüfe das Format.",
            );
            return;
          }

          const data = parseResult.data;
          const importedGrade = data?.metadata?.grade;
          if (["GS", 5, 6, 7, 8, 9, 10].includes(importedGrade)) {
            grade.value = importedGrade;
          }
          const rawTasks =
            Array.isArray(data?.tasks) && Array.isArray(data.metadata?.types)
              ? data.tasks
              : [];
          const importedTypes = [
            ...new Set(
              rawTasks
                .filter((item) => item && typeof item === "object")
                .map((item) => item.aufgabentyp)
                .filter((type) => typeof type === "string" && type),
            ),
          ];
          const allowedTypes = new Set(availableTypes.value);
          const selected = importedTypes.filter((type) =>
            allowedTypes.has(type),
          );

          selectedTypes.value = selected;
          if (selected.length === 0) {
            window.alert(
              "Die JSON-Datei enthält keine für Quiz-Auto verfügbaren Aufgabentypen in der aktuellen Klassenstufe.",
            );
          }
        } catch (error) {
          console.error(
            "Quiz-Auto: JSON-Datei konnte nicht verarbeitet werden.",
            error,
          );
          window.alert(
            "Fehler beim Laden der JSON-Datei. Bitte prüfe das Format.",
          );
        } finally {
          event.target.value = "";
        }
      };
      reader.onerror = () => {
        window.alert("Die JSON-Datei konnte nicht gelesen werden.");
        event.target.value = "";
      };
      reader.readAsText(file);
    };

    const syncShareUrl = () => {
      if (urlParams.has("liveTeacher")) return;
      const allowed = new Set(availableTypes.value);
      const types = selectedTypes.value.filter((type) => allowed.has(type));
      const url = shareLink.write(window.location.href, {
        grade: grade.value,
        types,
        variants: Object.fromEntries(
          types.filter((type) => taskVariants[type]?.length < Object.keys(variantChoices[type] ?? {}).length)
            .map((type) => [type, taskVariants[type]]),
        ),
      });
      const nextUrl = `${url.pathname}${url.search}${url.hash}`;
      const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (nextUrl !== currentUrl) {
        try {
          window.history.replaceState({}, "", url);
        } catch (e) {
          // Ignore on restrictive file:// environments
        }
      }
    };

    watch([grade, selectedTypes, taskVariants], syncShareUrl, { deep: true });

    const typesetMathJax = async () => {
      const waitForMathJax = async (maxAttempts = 30) => {
        for (let attempt = 0; attempt < maxAttempts; attempt++) {
          if (window.MathJax?.typesetPromise) return true;
          await new Promise((resolve) => setTimeout(resolve, 150));
        }
        return !!window.MathJax?.typesetPromise;
      };

      if (await waitForMathJax()) {
        try {
          await window.MathJax.typesetPromise();
        } catch (error) {
          console.warn("MathJax rendering failed:", error);
          try {
            window.MathJax.typeset();
          } catch (fallbackError) {
            console.warn("MathJax fallback rendering failed:", fallbackError);
          }
        }
      }
    };

    const renderMathInSummary = async () => {
      await nextTick();
      await new Promise((resolve) => setTimeout(resolve, 0));
      await typesetMathJax();
    };

    let round = [];
    const savingGroup = ref(false);
    const generateSingleTask = (sessionTask) => {
      const remaining = sessionTask?.parts?.filter((p) => p.percent < 100);
      const types = remaining?.map((p) => p.taskType) ?? selectedTypes.value;
      if (!types.length) return null;
      round = round.filter((type) => types.includes(type));
      if (!round.length) {
        round = [...types];
        for (let i = round.length - 1; i > 0; i--) {
          const j = randInt(0, i);
          [round[i], round[j]] = [round[j], round[i]];
        }
      }
      const type = round[round.length - 1];
      const assignment =
        remaining?.find((p) => p.taskType === type) ?? sessionTask;
      const selected = assignment ? assignment.variants : taskVariants[type];
      const hasVariantFilter =
        !!selected?.length &&
        selected.length < Object.keys(variantChoices[type] ?? {}).length;
      const variant = hasVariantFilter ? pick(selected) : undefined;
      let generated;
      try {
        generated = createTask(type, grade.value, { mode: "quiz", variant });
      } catch (error) {
        console.error(`Aufgabe konnte nicht erzeugt werden (${type}).`, error);
        loginError.value =
          "Diese Aufgabe konnte gerade nicht erzeugt werden. Bitte wähle einen anderen Aufgabentyp.";
        return null;
      }
      if (!generated) return null;
      round.pop();

      return reactive({
        resultId:
          crypto.randomUUID?.() ||
          `${Date.now()}_${Math.random().toString(36).slice(2)}`,
        type,
        hasVariantFilter,
        startedAssignmentId: assignment?.assignmentId ?? null,
        textDisplay: generated.textDisplay,
        solution: generated.solution,
        answer: generated.answer,
        helpDisabled: !!assignment?.helpDisabled,
        help: assignment?.helpDisabled ? null : (generated.help ?? null),
        userInput: "",
        checked: false,
        correct: false,
      });
    };

    const mobileQuiz = () =>
      window.matchMedia(
        "(max-width: 680px), (pointer: coarse) and (max-height: 500px)",
      ).matches;
    const focusCurrentInput = async () => {
      await nextTick();
      if (mobileQuiz()) {
        taskCardRef.value
          ?.closest("section")
          ?.scrollIntoView({ block: "start" });
        return;
      }
      if (currentTask.value?.answer?.kind === "choice")
        taskInputRef.value?.focus?.();
      else taskInputRef.value?.focusInput?.();
    };

    const showConfetti = (target = taskCardRef.value) => {
      if (!target) return;

      const container = document.createElement("div");
      container.className = "quiz-single-confetti";
      container.setAttribute("aria-hidden", "true");

      for (let index = 0; index < 70; index++) {
        const piece = document.createElement("span");
        piece.className = "quiz-single-confetti-piece";
        const size = Math.random() * 9 + 6;
        piece.style.width = `${size}px`;
        piece.style.height = `${size}px`;
        piece.style.left = `${Math.random() * 100}%`;
        piece.style.backgroundColor = `hsl(${Math.floor(Math.random() * 360)}, 85%, 60%)`;
        piece.style.animationDuration = `${Math.random() * 1.2 + 0.8}s`;
        container.appendChild(piece);
      }

      target.appendChild(container);
      window.setTimeout(() => container.remove(), 2000);
    };

    const startQuiz = async (assignment = null) => {
      if (selectedTypes.value.length === 0) return;

      showResultOverview.value = false;
      resultOverview.value = null;
      loginError.value = "";

      if (accessMode.value === "student") {
        const session = window.MTGPresence?.getCurrentSession();
        if (!session?.claims?.studentId) {
          loginError.value =
            "Bitte zuerst mit deinem persönlichen Code anmelden.";
          return;
        }
        studentName.value = loggedInProfile.value?.displayName || "Schüler";
      } else {
        studentName.value = "";
      }

      round = [];
      completionModal.value = null;
      const firstTask = generateSingleTask(assignment);
      if (!firstTask) return;

      activeAssignment = assignment;
      resetCurrentStats();
      quizStarted.value = true;
      taskHistory.value = [firstTask];
      currentTaskIndex.value = 0;
      taskCounter.value = 1;
      currentTask.value = firstTask;
      if (window.MTGPresence?.getCurrentSession()?.claims?.studentId) {
        window.MTGPresence.recordActivity(
          currentTask.value.type,
          taskCounter.value,
        );
      }

      await nextTick();
      await typesetMathJax();
      await focusCurrentInput();
    };

    const checkCurrentTask = async () => {
      if (!currentTask.value || currentTask.value.checked) return;

      const task = currentTask.value;
      task.checked = true;
      task.correct = quizAutoGrading.isCorrect(task.answer, task.userInput);
      task.partial = !task.correct && quizAutoGrading.isPartial(task.answer, task.userInput);

      stats.totalChecked++;
      if (task.correct) {
        stats.correct++;
        stats.streak++;
        stats.bestStreak = Math.max(stats.bestStreak, stats.streak);
        showConfetti();
      } else {
        stats.streak = 0;
      }

      // Rückmeldung und Lösung unabhängig von der Netzwerkdauer anzeigen.
      const feedbackReady = nextTick(() => {
        if (currentTask.value !== task) return;
        if (mobileQuiz()) {
          taskCardRef.value
            ?.querySelector(".quiz-single-feedback")
            ?.scrollIntoView({ block: "center" });
        }
        return typesetMathJax();
      });

      if (window.MTGPresence?.getCurrentSession()?.claims?.studentId) {
        try {
          const group = activeAssignment?.parts ? activeAssignment : null;
          savingGroup.value = !!group;
          const result = await window.MTGPresence.recordResult(
            task.type,
            task.correct,
            task.resultId,
            null,
            accessMode.value,
            grade.value,
            task.hasVariantFilter,
            task.startedAssignmentId,
            task.helpDisabled,
          );
          if (
            group &&
            group === activeAssignment &&
            result?.completedAssignment
          ) {
            const part = group.parts.find(
              (p) => p.assignmentId === task.startedAssignmentId,
            );
            if (part) part.percent = 100;
            if (group.parts.every((p) => p.percent >= 100))
              completionModal.value = {
                group: true,
                taskLabel: "Sammelauftrag",
              };
          } else if (!group && result?.completedAssignment) {
            completionModal.value = {
              taskType: result.completedAssignment.taskType,
              taskLabel:
                quizTypeLabels[result.completedAssignment.taskType] ||
                result.completedAssignment.taskType,
              target: result.completedAssignment.target,
            };
          }
        } catch (error) {
          console.error(error);
          loginError.value =
            error.message || "Fortschritt konnte nicht gespeichert werden.";
        } finally {
          savingGroup.value = false;
        }
      }

      await feedbackReady;
    };

    const goToPreviousTask = async () => {
      if (currentTaskIndex.value <= 0) return;

      currentTaskIndex.value -= 1;
      currentTask.value = taskHistory.value[currentTaskIndex.value];
      taskCounter.value = currentTaskIndex.value + 1;
      if (window.MTGPresence?.getCurrentSession()?.claims?.studentId) {
        window.MTGPresence.recordActivity(
          currentTask.value.type,
          taskCounter.value,
        );
      }

      await nextTick();
      await typesetMathJax();
      await focusCurrentInput();
    };

    const goToNextTask = async () => {
      if (!currentTask.value) return;
      if (currentTaskIndex.value >= taskHistory.value.length - 1) return;

      currentTaskIndex.value += 1;
      currentTask.value = taskHistory.value[currentTaskIndex.value];
      taskCounter.value = currentTaskIndex.value + 1;
      if (window.MTGPresence?.getCurrentSession()?.claims?.studentId) {
        window.MTGPresence.recordActivity(
          currentTask.value.type,
          taskCounter.value,
        );
      }

      await nextTick();
      await typesetMathJax();
      await focusCurrentInput();
    };

    const nextTask = async () => {
      if (!currentTask.value) return;
      if (!currentTask.value.checked) {
        const lastIndex = taskHistory.value.length - 1;
        if (lastIndex >= 0 && currentTaskIndex.value !== lastIndex) {
          currentTaskIndex.value = lastIndex;
          currentTask.value = taskHistory.value[lastIndex];
          taskCounter.value = lastIndex + 1;
        }
        return;
      }

      if (savingGroup.value) return;
      if (activeAssignment?.parts?.every((p) => p.percent >= 100)) {
        openTasksFromCompletionModal();
        return;
      }
      const nextGeneratedTask = generateSingleTask(activeAssignment);
      if (!nextGeneratedTask) return;

      taskHistory.value.push(nextGeneratedTask);
      currentTaskIndex.value = taskHistory.value.length - 1;
      currentTask.value = nextGeneratedTask;
      taskCounter.value = taskHistory.value.length;
      if (window.MTGPresence?.getCurrentSession()?.claims?.studentId) {
        window.MTGPresence.recordActivity(
          currentTask.value.type,
          taskCounter.value,
        );
      }

      await nextTick();
      await typesetMathJax();
      await focusCurrentInput();
    };

    const liveQuiz = useLiveQuiz({
      grade,
      selectedTypes,
      taskVariants,
      variantChoices,
      loggedInProfile,
      showConfetti,
    });
    const handleGlobalKeydown = async (event) => {
      if (liveQuiz.live.joined || liveQuiz.live.teacher) return;
      if (
        event.key !== "Enter" ||
        event.defaultPrevented ||
        event.repeat ||
        event.isComposing
      )
        return;
      if (!currentTask.value || !currentTask.value.checked) return;
      if (
        document.activeElement &&
        ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)
      ) {
        return;
      }
      event.preventDefault();
      await nextTask();
    };

    const handleGlobalJsonDragOver = (event) => {
      if (event.dataTransfer?.types?.includes("Files")) {
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
      }
    };

    const handleGlobalJsonDrop = (event) => {
      const file = event.dataTransfer?.files?.[0];
      if (!file) return;

      event.preventDefault();
      if (
        !file.name.toLowerCase().endsWith(".json") &&
        file.type !== "application/json"
      ) {
        return;
      }

      importWorksheetJSON({ target: { files: [file] } });
    };

    const formatDate = (value) =>
      new Date(value).toLocaleString("de-DE", {
        dateStyle: "short",
        timeStyle: "short",
      });
    const formatTaskDate = (value) =>
      new Date(value).toLocaleDateString("de-DE");

    const subscribeToStudentProgress = async () => {
      if (!window.MTGPresence) return;
      const session = window.MTGPresence.getCurrentSession();
      if (session?.claims?.role !== "student") return;

      studentDashboardUnsubscribe?.();
      studentPracticeUnsubscribe?.();
      studentDashboardUnsubscribe = null;
      studentPracticeUnsubscribe = null;

      try {
        studentTasks.value = await window.MTGPresence.getStudentDashboard();
        const rawStats = await window.MTGPresence.getStudentPracticeStats();
        studentPracticeStats.value = Object.entries(rawStats).map(
          ([taskType, values]) => ({
            taskType,
            attempted: values.attempted || 0,
            correct: values.correct || 0,
            successPercent:
              values.successPercent ??
              (values.attempted
                ? Math.round(((values.correct || 0) / values.attempted) * 100)
                : 0),
          }),
        );
      } catch (error) {
        console.error("Schülerfortschritt konnte nicht geladen werden.", error);
        loginError.value =
          error.message || "Lernfortschritt konnte nicht geladen werden.";
      }

      studentDashboardUnsubscribe = window.MTGPresence.onStudentDashboard?.(
        (tasks) => {
          studentTasks.value = tasks;
        },
      );
      studentPracticeUnsubscribe = window.MTGPresence.onStudentPracticeStats?.(
        (values) => {
          studentPracticeStats.value = Object.entries(values).map(
            ([taskType, stat]) => ({
              taskType,
              attempted: stat.attempted || 0,
              correct: stat.correct || 0,
              successPercent:
                stat.successPercent ??
                (stat.attempted
                  ? Math.round(((stat.correct || 0) / stat.attempted) * 100)
                  : 0),
            }),
          );
        },
      );
    };

    const clearStudentProgress = () => {
      studentDashboardUnsubscribe?.();
      studentPracticeUnsubscribe?.();
      studentDashboardUnsubscribe = null;
      studentPracticeUnsubscribe = null;
      studentTasks.value = [];
      studentPracticeStats.value = [];
    };

    const openStudentProgress = () => {
      showProgressView.value = true;
    };

    const closeStudentProgress = () => {
      showProgressView.value = false;
    };

    const toggleStudentView = () => {
      showProgressView.value = !showProgressView.value;
    };

    const openStudentTasksFromResult = () => {
      showResultOverview.value = false;
      quizStarted.value = false;
      resultOverview.value = null;
      openStudentProgress();
    };

    const closeCompletionModal = () => {
      completionModal.value = null;
    };

    const openTasksFromCompletionModal = () => {
      closeCompletionModal();
      openStudentTasksFromResult();
    };

    const practiceStudentTask = async (assignment) => {
      if (!assignment.canPractice) return;
      const types = (assignment.parts ?? [assignment]).map((p) => p.taskType);
      types.forEach((type) => resetTaskVariants(type));
      showProgressView.value = false;
      const studentGrade = loggedInProfile.value?.grade;
      if (studentGrade !== undefined && studentGrade !== null) {
        grade.value = quizGradeValue(studentGrade);
      }
      selectedTypes.value = types.filter((type) =>
        availableTypes.value.includes(type),
      );
      if (selectedTypes.value.length > 0) {
        await startQuiz(assignment);
      }
    };

    const quizGradeValue = (profileGrade) =>
      window.MTGTaskTypes.quizGradeKey(profileGrade) === "grundschule"
        ? "GS"
        : Number(profileGrade);

    const applyAuthSession = (session) => {
      if (loggingOut) return;
      if (session?.claims?.role === "student") {
        accessMode.value = "student";
        loggedInProfile.value = session.profile;
        studentName.value = session.profile?.displayName || "Schüler";
        if (session.profile?.grade)
          grade.value = quizGradeValue(session.profile.grade);
        subscribeToStudentProgress();
      } else {
        accessMode.value = "free";
        loggedInProfile.value = null;
        studentName.value = "";
        clearStudentProgress();
      }
    };

    const restorePresenceAuth = async () => {
      if (!window.MTGPresence) return;
      applyAuthSession(window.MTGPresence.getCurrentSession());
      const restoredSession = await window.MTGPresence.authReady;
      applyAuthSession(restoredSession);
      window.MTGPresence.onAuthChanged?.(applyAuthSession);
      window.setTimeout(() => {
        applyAuthSession(window.MTGPresence.getCurrentSession());
      }, 500);
    };

    const activateStudentLogin = async () => {
      accessMode.value = "student";
      await nextTick();
      studentCodeInput.value?.focus();
      studentCodeInput.value?.select();
    };

    onMounted(() => {
      if (isDarkMode.value)
        document.documentElement.setAttribute("data-theme", "dark");
      window.addEventListener("keydown", handleGlobalKeydown);
      window.addEventListener("dragover", handleGlobalJsonDragOver);
      window.addEventListener("drop", handleGlobalJsonDrop);
      restorePresenceAuth();
      window.addEventListener("mtg-presence-ready", restorePresenceAuth, {
        once: true,
      });
      if (accessMode.value === "student") {
        activateStudentLogin();
      }
    });

    onBeforeUnmount(() => {
      window.removeEventListener("keydown", handleGlobalKeydown);
      window.removeEventListener("dragover", handleGlobalJsonDragOver);
      window.removeEventListener("drop", handleGlobalJsonDrop);
      window.removeEventListener("mtg-presence-ready", restorePresenceAuth);
      clearStudentProgress();
      if (accessMode.value === "student" && window.MTGPresence) {
        window.MTGPresence.leavePresence();
      }
    });

    const resetCurrentStats = () => {
      stats.correct = 0;
      stats.totalChecked = 0;
      stats.streak = 0;
      stats.bestStreak = 0;
    };

    const loginStudent = async () => {
      loginError.value = "";
      if (!window.MTGPresence) {
        loginError.value = "Firebase konnte nicht geladen werden.";
        return;
      }
      try {
        const session = await window.MTGPresence.loginWithCode(
          studentCode.value,
        );
        accessMode.value = "student";
        loggedInProfile.value = session.profile;
        studentName.value = session.profile?.displayName || "Schüler";
        if (session.profile?.grade)
          grade.value = quizGradeValue(session.profile.grade);
        studentCode.value = "";
        await subscribeToStudentProgress();
      } catch (error) {
        loginError.value = error.message || "Anmeldung fehlgeschlagen.";
      }
    };

    const logoutStudent = async () => {
      loggingOut = true;
      accessMode.value = "free";
      loggedInProfile.value = null;
      studentName.value = "";
      showProgressView.value = false;
      clearStudentProgress();
      try {
        await window.MTGPresence?.logout();
      } catch (error) {
        console.error("Schüler konnte nicht abgemeldet werden.", error);
        loginError.value = error.message || "Abmeldung fehlgeschlagen.";
      } finally {
        accessMode.value = "free";
        loggedInProfile.value = null;
        studentName.value = "";
        loggingOut = false;
      }
    };

    const exitQuiz = async () => {
      const snapshot = buildResultOverview();
      resultOverview.value = snapshot;
      showResultOverview.value = true;
      quizStarted.value = false;
      taskHistory.value = [];
      currentTaskIndex.value = 0;
      taskCounter.value = 0;
      currentTask.value = null;
      await renderMathInSummary();
      if (mobileQuiz()) window.scrollTo(0, 0);
    };

    const returnToSetup = () => {
      showResultOverview.value = false;
      quizStarted.value = false;
      resultOverview.value = null;
      taskHistory.value = [];
      currentTaskIndex.value = 0;
      taskCounter.value = 0;
      currentTask.value = null;
      resetCurrentStats();
      if (mobileQuiz()) window.scrollTo(0, 0);
    };

    const sanitizeFileNamePart = (value = "") => {
      const normalized = (value == null ? "" : String(value))
        .trim()
        .replace(/[\\/:*?"<>|]+/g, "")
        .replace(/\s+/g, " ")
        .replace(/^\.+/, "")
        .slice(0, 40);
      return normalized || "Schueler";
    };

    const isValidStudentNameWithClass = (value = "") => {
      const normalized = String(value || "")
        .replace(/\s+/g, "")
        .toLowerCase();
      if (!normalized) return false;
      if (!/[a-z]{2,}/.test(normalized)) return false;
      return /(?:[5-9]|10)[a-c]/.test(normalized);
    };

    const AUTH_SECRET = "PythagorasThalesLaplace";

    const encryptJsonAesGcm = async (jsonString, password) => {
      const enc = new TextEncoder();
      const keyHash = await crypto.subtle.digest(
        "SHA-256",
        enc.encode(password),
      );
      const cryptoKey = await crypto.subtle.importKey(
        "raw",
        keyHash,
        { name: "AES-GCM" },
        false,
        ["encrypt"],
      );
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const encryptedBuffer = await crypto.subtle.encrypt(
        { name: "AES-GCM", iv },
        cryptoKey,
        enc.encode(jsonString),
      );
      const combined = new Uint8Array(iv.length + encryptedBuffer.byteLength);
      combined.set(iv, 0);
      combined.set(new Uint8Array(encryptedBuffer), iv.length);

      let binary = "";
      const chunkSize = 0x8000;
      for (let i = 0; i < combined.length; i += chunkSize) {
        binary += String.fromCharCode.apply(
          null,
          combined.subarray(i, i + chunkSize),
        );
      }
      return btoa(binary);
    };

    const saveResultOverview = async () => {
      try {
        let enteredStudentName = "";
        while (true) {
          enteredStudentName = window.prompt(
            "Gib für die richtige Zuordnung der Datei deinen Namen und deine Klasse ein:",
            studentName.value || "",
          );
          if (enteredStudentName === null) return;
          const trimmedName = enteredStudentName.trim();
          if (isValidStudentNameWithClass(trimmedName)) {
            studentName.value = trimmedName;
            break;
          }
          alert(
            'Gib einen gültigen Namen mit Klassenangabe ein, z. B. "Bernd 8b".',
          );
        }
        const data = resultOverview.value || buildResultOverview();
        const resolvedStudentName =
          studentName.value || data.studentName || "Schüler";
        const exportRows = data.tasks.map((task) => ({
          taskNumber: task.taskNumber,
          typeLabel: task.typeLabel,
          prompt: task.prompt,
          promptHtml: task.promptHtml || task.prompt || "",
          userInput: task.userInput,
          correct: !!task.correct,
          solution: task.solution,
          solutionHtml: task.solutionHtml || task.solution || "",
        }));

        const payload = {
          quizName: data.quizName,
          studentName: resolvedStudentName,
          grade: data.grade,
          date: data.date,
          selectedTypes: data.selectedTypes,
          totalTasks: data.totalTasks,
          totalChecked: data.totalChecked,
          correct: data.correct,
          incorrect: data.incorrect,
          successRate: data.successRate,
          bestStreak: data.bestStreak,
          tasks: exportRows,
        };

        const plainJson = JSON.stringify(payload, null, 2);
        const encryptedAuthor = await encryptJsonAesGcm(plainJson, AUTH_SECRET);
        const safePlainJson = plainJson.replace(/<\/script/gi, "<\\/script");

        const safeName = sanitizeFileNamePart(
          resolvedStudentName || data.studentName || "Schueler",
        );
        const exportDate = new Date().toISOString().slice(0, 10);
        const exportFileName = `Mathe-Training_${exportDate}_${safeName}.html`;

        const html = `<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="author" content="${encryptedAuthor}">
  <title>Ergebnisübersicht</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Reddit+Sans:ital,wght@0,300..900;1,300..900&display=swap">
  <script>
    window.MathJax = {
      tex: {
        inlineMath: [['\\\\(', '\\\\)']],
        displayMath: [['\\\\[', '\\\\]']]
      },
      chtml: { mtextInheritFont: true, matchFontHeight: false, scale: 1 },
      output: { font: 'mathjax-stix2' }
    };
  </script>
  <script defer src="https://cdn.jsdelivr.net/npm/mathjax@4/tex-mml-chtml.js"></script>
  <style>
    body { font-family: 'Reddit Sans', system-ui, -apple-system, sans-serif; background: #f8fafc; color: #0f172a; margin: 0; padding: 32px; }
    .wrap { max-width: 1100px; margin: 0 auto; background: #fff; border: 1px solid #e2e8f0; border-radius: 18px; box-shadow: 0 12px 32px rgba(15,23,42,0.05); padding: 28px; }
    h1 { margin-top: 0; color: #0f172a; }
    .meta {
      display: flex;
      flex-wrap: nowrap;
      gap: 12px;
      margin: 20px 0;
      overflow-x: auto;
      padding-bottom: 6px;
    }
    .meta-item {
      flex: 1 1 160px;
      min-width: 140px;
      background: #f1f5f9;
      border-radius: 12px;
      padding: 10px 12px;
      white-space: nowrap;
    }
    .label { display: block; color: #475569; font-size: 0.72rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; }
    .value { font-size: 1rem; font-weight: 700; margin-top: 5px; line-height: 1.2; }
    table { width: 100%; border-collapse: collapse; margin-top: 18px; }
    th, td { border: 1px solid #e2e8f0; padding: 10px 12px; text-align: center; vertical-align: top; }
    th { background: #f8fafc; text-align: center; }
    .result-cell { font-weight: 700; text-align: center; }
    .result-cell--correct { color: #15803d; }
    .result-cell--incorrect { color: #b91c1c; }
    .number-line-svg { width: 50%; height: auto; display: block; margin: 0 auto; }
    @media (max-width: 700px) { body { padding: 16px; } .wrap { padding: 18px; } table { font-size: 0.85rem; } }
  </style>
</head>
<body>
  <div class="wrap">
    <h1>Ergebnisübersicht</h1>
    <div id="result-meta" class="meta">
      <!-- Wird beim Öffnen zur Laufzeit aus dem Klartext-JSON generiert -->
    </div>

    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Typ</th>
          <th>Aufgabe</th>
          <th>Antwort</th>
          <th>R/F</th>
          <th>Lösung</th>
        </tr>
      </thead>
      <tbody id="result-rows">
        <!-- Wird beim Öffnen zur Laufzeit aus dem Klartext-JSON generiert -->
      </tbody>
    </table>
  </div>

  <script type="application/json" id="quiz-result-data">
${safePlainJson}
  </script>

  <script>
    (function () {
      function escapeHtml(text) {
        if (!text) return '';
        return String(text)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#039;');
      }

      function renderOverview() {
        var dataElement = document.getElementById('quiz-result-data');
        if (!dataElement) return;

        var payload;
        try {
          payload = JSON.parse(dataElement.textContent || '{}');
        } catch (e) {
          console.error('Ungültiges Datenformat im Dokument:', e);
          return;
        }

        var metaEl = document.getElementById('result-meta');
        if (metaEl) {
          var studentName = payload.studentName || payload.quizName || 'Schüler';
          var grade = payload.grade !== undefined ? payload.grade : '–';
          var date = payload.date || '–';
          var correct = payload.correct != null ? payload.correct : 0;
          var totalChecked = payload.totalChecked != null ? payload.totalChecked : 0;
          var successRate = payload.successRate != null ? payload.successRate : (totalChecked > 0 ? Math.round((correct / totalChecked) * 100) : 0);
          var bestStreak = payload.bestStreak != null ? payload.bestStreak : 0;

          metaEl.innerHTML = [
            '<div class="meta-item"><span class="label">Name / Klasse</span><div class="value">' + escapeHtml(studentName) + '</div></div>',
            '<div class="meta-item"><span class="label">Stufe</span><div class="value">' + escapeHtml(grade) + '</div></div>',
            '<div class="meta-item"><span class="label">Datum</span><div class="value">' + escapeHtml(date) + '</div></div>',
            '<div class="meta-item"><span class="label">Ergebnis</span><div class="value">' + correct + '/' + totalChecked + ' richtig</div></div>',
            '<div class="meta-item"><span class="label">Quote</span><div class="value">' + successRate + '%</div></div>',
            '<div class="meta-item"><span class="label">Bestserie</span><div class="value">' + bestStreak + '</div></div>'
          ].join('');
        }

        var rowsEl = document.getElementById('result-rows');
        if (rowsEl && Array.isArray(payload.tasks)) {
          var rowsHtml = payload.tasks.map(function (task) {
            var num = task.taskNumber != null ? task.taskNumber : '';
            var type = escapeHtml(task.typeLabel || task.type || '');
            var prompt = task.promptHtml || escapeHtml(task.prompt || '');
            var answer = task.userInput ? escapeHtml(task.userInput) : '–';
            var isCorrect = !!task.correct;
            var resClass = isCorrect ? 'result-cell--correct' : 'result-cell--incorrect';
            var resText = isCorrect ? 'R' : 'F';
            var solution = task.solutionHtml || escapeHtml(task.solution || '–');

            return '<tr>' +
              '<td>' + num + '</td>' +
              '<td>' + type + '</td>' +
              '<td>' + prompt + '</td>' +
              '<td>' + answer + '</td>' +
              '<td class="result-cell ' + resClass + '">' + resText + '</td>' +
              '<td>' + solution + '</td>' +
            '</tr>';
          }).join('');

          rowsEl.innerHTML = rowsHtml;
        }
      }

      function waitForMathJax() {
        return new Promise(function (resolve) {
          var startedAt = Date.now();

          function check() {
            if (window.MathJax && typeof window.MathJax.typesetPromise === 'function') {
              if (window.MathJax.startup && window.MathJax.startup.promise && typeof window.MathJax.startup.promise.then === 'function') {
                window.MathJax.startup.promise.then(resolve, resolve);
                return;
              }
              resolve();
              return;
            }

            if (Date.now() - startedAt > 5000) {
              resolve();
              return;
            }

            setTimeout(check, 50);
          }

          check();
        });
      }

      async function renderMath() {
        await waitForMathJax();
        if (!window.MathJax || typeof window.MathJax.typesetPromise !== 'function') {
          return;
        }
        try {
          await window.MathJax.typesetPromise();
        } catch (error) {
          try {
            window.MathJax.typeset();
          } catch (fallbackError) {
            console.warn('MathJax export render failed:', fallbackError);
          }
        }
      }

      async function init() {
        renderOverview();
        await renderMath();
      }

      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
      } else {
        init();
      }
    })();
  </script>
</body>
</html>`;

        const blob = new Blob([html], { type: "text/html;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = exportFileName;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
      } catch (error) {
        console.error("Ergebnis konnte nicht exportiert werden:", error);
        alert("Das Ergebnis konnte nicht gespeichert werden.");
      }
    };

    const successRate = computed(() => {
      if (stats.totalChecked === 0) return 0;
      return Math.round((stats.correct / stats.totalChecked) * 100);
    });

    return {
      ...liveQuiz,
      grade,
      selectedTypes,
      variantChoices,
      taskVariants,
      expandedVariants,
      resetTaskVariants,
      quizStarted,
      isDarkMode,
      toggleDarkMode,
      currentTask,
      taskHistory,
      currentTaskIndex,
      taskCounter,
      taskInputRef,
      taskCardRef,
      taskHelpOpen,
      currentTaskHasHelp,
      currentTaskHelp,
      toggleTaskHelp,
      worksheetImportInput,
      stats,
      availableTypeGroups,
      typeLabels: quizTypeLabels,
      successRate,
      accessMode,
      studentCode,
      studentCodeInput,
      loginError,
      loggedInProfile,
      showProgressView,
      studentTasks,
      studentPracticeStats,
      completionModal,
      formatDate,
      formatTaskDate,
      activateStudentLogin,
      loginStudent,
      logoutStudent,
      openStudentProgress,
      closeStudentProgress,
      toggleStudentView,
      openStudentTasksFromResult,
      closeCompletionModal,
      openTasksFromCompletionModal,
      savingGroup,
      practiceStudentTask,
      selectRandomTypes,
      selectAllTypes,
      clearTypes,
      onGradeChange,
      openWorksheetImportDialog,
      importWorksheetJSON,
      startQuiz,
      checkCurrentTask,
      goToPreviousTask,
      goToNextTask,
      nextTask,
      resetCurrentStats,
      exitQuiz,
      returnToSetup,
      showResultOverview,
      resultOverview,
      // saveResultOverview
    };
  },
});

app.component("math-key-input", window.MathKeyInputComponent);
app.mount("#app");
