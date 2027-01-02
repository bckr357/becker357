const {
  createApp,
  nextTick,
  onMounted,
  onBeforeUnmount,
  ref,
  computed,
  watch,
  reactive,
} = Vue;

const builderPromptFormat = String.raw`Gib ausschließlich das verwendbare HTML-Fragment aus, ohne Markdown-Codeblock, Einleitung oder umschließende HTML-Seite.

- Verwende <p> für Absätze, <br> für einzelne Zeilenumbrüche und <strong> für Hervorhebungen. Nutze bei Bedarf eine einfache HTML-Tabelle mit <table>, <tr>, <th> und <td>.
- Für Teilaufgaben a), b), c) verwende <ol class="task-letter-list"><li>…</li><li>…</li></ol>. Setze die Buchstaben nicht zusätzlich in den Text der Listenpunkte.
- Schreibe mathematische Ausdrücke in MathJax-LaTeX. Verwende \( ... \) für Formeln im Text und \[ ... \] für abgesetzte Rechnungen. Verwende dafür keine Dollarzeichen als Trennzeichen. Beispiele: \(\frac{3}{4}\), \(2{,}5\,\mathrm{cm}\) und \(x \lt 4\).
- Verwende für Textzeichen bei Bedarf HTML-Entitäten wie &lt; und &amp;. Verzichte auf Skripte, Event-Attribute, eigene Stylesheets und externe Inhalte.`;

const builderPrompts = {
  task: {
    title: "Aufgaben-Prompt",
    target: "Aufgabe",
    instructions:
      "Erstelle aus den folgenden Anforderungen eine Schulmathematik-Aufgabe auf Deutsch. Formuliere klare Arbeitsaufträge für Schülerinnen und Schüler. Halte dich an Thema, Niveau und Umfang der Vorgaben. Wähle zusammenpassende Werte, wenn keine vorgegeben sind, und gib alle für die Bearbeitung nötigen Informationen an. Nenne Einheiten und bei Bedarf die gewünschte Rundung. Gib nur die Aufgabenstellung aus. Rechenwege und Ergebnisse gehören ins separate Lösungsfeld. Freier Platz und Karofelder werden im Customizer separat eingestellt.",
    source: "Hier stehen die Anforderungen an die neue Aufgabe.",
    tag: "anforderungen",
  },
  solution: {
    title: "Lösungs-Prompt",
    target: "Lösung",
    instructions:
      "Erstelle eine fachlich korrekte, gut nachvollziehbare Musterlösung auf Deutsch für die folgende Schulmathematik-Aufgabe. Übernimm ihre Gliederung und beantworte alle Teilaufgaben in der vorgegebenen Reihenfolge. Zeige die entscheidenden Rechenschritte und Begründungen. Halte den Lösungsweg dem Schwierigkeitsgrad angemessen. Verwende <strong> für das Ergebnis. Gib Einheiten an und beachte vorgegebene Rundungen. Benenne fehlende Angaben, falls sich etwas damit nicht eindeutig bestimmen lässt.",
    source:
      "Hier steht die zu lösende Aufgabe im ursprünglichen HTML- und MathJax-Format.",
    tag: "aufgabe",
  },
};

const builderListInsertion = (text, caret) => {
  const openLists = [];
  const letterLists = [];
  const template = document.createElement("template");
  // Keep source offsets so inserting a list item doesn't reserialize the rest of the task.
  for (const match of text.matchAll(
    /<!--[\s\S]*?-->|<\/?ol(?=[\s/>])(?:[^"'<>]|"[^"]*"|'[^']*')*>/gi,
  )) {
    const [tag] = match;
    if (tag.startsWith("<!--")) continue;
    if (!tag.startsWith("</")) {
      openLists.push(match);
      continue;
    }
    const opening = openLists.pop();
    if (!opening) continue;
    template.innerHTML = opening[0];
    if (
      template.content.firstElementChild?.classList.contains("task-letter-list")
    ) {
      letterLists.push({ start: opening.index, close: match.index });
    }
  }

  const list =
    letterLists.find(({ start, close }) => caret >= start && caret <= close) ??
    letterLists.at(-1);
  const start = list ? list.close : text.length;
  const lineBreak = start > 0 && text[start - 1] !== "\n" ? "\n" : "";
  const markup =
    lineBreak +
    (list
      ? "<li></li>\n"
      : '<ol class="task-letter-list">\n<li></li>\n<li></li>\n</ol>');
  const cursor = start + markup.indexOf("<li>") + "<li>".length;
  return { start, end: start, markup, cursorStart: cursor, cursorEnd: cursor };
};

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
      console.warn("MathJax rendering failed:", error);
    }
  }
};

const quizEnabledByPage = window.MTG_DISABLE_QUIZ !== true;

const requiredModules = [
  "MTGTaskTypes",
  "MTGStateModule",
  "MTGTaskGenerationModule",
  "MTGPresentationModeModule",
  "MTGWorksheetModeModule",
  ...(quizEnabledByPage ? ["MTGQuizModeModule"] : []),
  "MTGNavigationModule",
  "MTGSiteShellModule",
];
const missingModules = requiredModules.filter((m) => !window[m]);
if (missingModules.length > 0) {
  throw new Error(
    `MTG: Pflichtmodule fehlen – ${missingModules.join(", ")}. Prüfe die Ladereihenfolge der Skripte.`,
  );
}

// Fallback für Browser ohne automatische Höhenanpassung von Textfeldern.
const fitEditorHeight = (field) => {
  if (CSS.supports("field-sizing", "content")) return;
  field.style.height = "auto";
  field.style.height = field.scrollHeight + field.offsetHeight - field.clientHeight + "px";
};

createApp({
  directives: {
    fitContent: {
      mounted(field) {
        if (CSS.supports("field-sizing", "content")) return;
        field.sizeObserver = new ResizeObserver(() => {
          if (field.lastWidth === field.offsetWidth) return;
          field.lastWidth = field.offsetWidth;
          fitEditorHeight(field);
        });
        field.sizeObserver.observe(field);
      },
      updated: fitEditorHeight,
      unmounted(field) {
        field.sizeObserver?.disconnect();
      },
    },
  },
  components: {
    VariantPicker: {
      template: "#variant-picker",
      props: ["label", "choices", "modelValue"],
      emits: ["update:modelValue"],
      data: () => ({ expanded: false }),
      computed: {
        selected: {
          get() {
            return this.modelValue;
          },
          set(value) {
            this.$emit("update:modelValue", value);
          },
        },
      },
    },
  },
  setup() {
    const taskCatalog = window.MTGTaskTypes;
    const typeLabels = taskCatalog
      ? Object.fromEntries(
          Object.entries(taskCatalog.definitions).map(([type, definition]) => [
            type,
            definition.label,
          ]),
        )
      : {};
    const stories = window.MTGSachaufgaben.definitions;
    const state = window.MTGStateModule.createState(Vue, typeLabels);
    const variantChoices = reactive({ ...taskCatalog.variantChoices });
    const taskVariants = reactive(
      Object.fromEntries(
        Object.entries(variantChoices).map(([key, choices]) => [
          key,
          Object.keys(choices),
        ]),
      ),
    );
    const resetDeselectedVariants = (nextTypes) => {
      for (const [type, choices] of Object.entries(variantChoices)) {
        if (
          state.selectedTypes.value.includes(type) &&
          !nextTypes.includes(type)
        ) {
          taskVariants[type] = Object.keys(choices);
        }
      }
    };
    // Bei vollständiger Auswahl bleibt die ursprüngliche Zufallsverteilung aktiv.
    state.variantFilter = (type) => {
      const selected = taskVariants[type];
      if (
        selected &&
        selected.length < Object.keys(variantChoices[type]).length
      )
        return selected;
    };
    const shareLink = window.MTGShareLinkModule.createCodec(
      window.MTGShareLinkTypeRegistry,
      taskCatalog.variantBitOrder,
    );
    const initialShareConfig = shareLink.read(window.location.href);
    Object.assign(taskVariants, initialShareConfig.variants);
    function storyModeFor(types = []) {
      const modes = new Set(
        (types ?? [])
          .filter((key) => stories[key])
          .map((key) => stories[key].multi),
      );
      return modes.size > 1 ? null : modes.has(true);
    }
    const storyMulti = ref(storyModeFor(initialShareConfig.types));
    const storyEntries = computed(() =>
      visibleTypeKeys.value
        .filter((key) => stories[key])
        .map((key) => [key, stories[key]]),
    );
    const changeStoryMode = (multi) => {
      if (storyMulti.value === multi) return;
      storyMulti.value = multi;
      state.selectedTypes.value = [
        ...new Set(
          state.selectedTypes.value.map((key) => {
            const story = stories[key];
            if (!story || story.multi === multi) return key;
            if (taskVariants[key]) taskVariants[story.other] = [...taskVariants[key]];
            state.taskWeights.value[story.other] = state.taskWeights.value[key];
            return story.other;
          }),
        ),
      ];
    };
    state.taskMode.value = initialShareConfig.taskMode;
    watch(
      state.taskMode,
      (mode) => {
        for (const type of ["funktionen", "sinusfunktionen"]) {
          const available = taskCatalog.functionVariants(type, mode);
          const current = taskVariants[type];
          const all = current.length === Object.keys(variantChoices[type]).length;
          const valid = current.filter(key => Object.hasOwn(available, key));
          variantChoices[type] = available;
          taskVariants[type] = all || !valid.length ? Object.keys(available) : valid;
        }
        for (const type of ["prozentuale_veraenderung", "sach_prozent", "sach_prozent_teile"]) {
          if (mode === "calculator") {
            variantChoices[type] = taskCatalog.variantChoices[type];
            taskVariants[type] ??= Object.keys(variantChoices[type]);
          } else {
            delete variantChoices[type];
            delete taskVariants[type];
          }
        }
      },
      { immediate: true, flush: "sync" },
    );
    const isQuizEnabled =
      quizEnabledByPage &&
      typeof window.MTGQuizModeModule?.createQuizMode === "function";
    const viewTabs = isQuizEnabled
      ? state.viewTabs
      : state.viewTabs.filter((tab) => tab.key !== "quiz");
    const allTypes = taskCatalog
      ? taskCatalog.forMode(
          state.taskMode.value === "calculator" ? "calculator" : "default",
        )
      : Object.keys(typeLabels);
    const selectedGrade = ref(10);
    watch(
      selectedGrade,
      (grade) => {
        taskCatalog.updateGradeVariants(
          taskCatalog.variantChoices,
          grade,
          variantChoices,
          taskVariants,
        );
      },
      { flush: "sync" },
    );
    const collectionGrade = ref("");
    const collectionFrame = ref(null);
    const resizeCollection = (event) => {
      const frame = collectionFrame.value;
      if (!frame || event.source !== frame.contentWindow) return;
      const height = event.data?.collectionHeight;
      if (Number.isFinite(height) && height > 0)
        frame.style.height = height + "px";
    };
    const gradeOptions = ["GS", 5, 6, 7, 8, 9, 10];
    /* Dreiecks- und Körper-Baukasten deaktiviert.
    const triangleBuilder = reactive({
      right: true,
      drawing: true,
      drawingSize: 400,
      solver: "auto",
      targets: "seiten_winkel",
      detailedSolutions: state.detailedSolutions.value,
      labels: true,
      vertices: true,
      angles: true,
      rightMark: true,
      angleArcs: true,
      highlight: true,
      areaFill: false,
      helperLines: false,
    });
    const solidBuilder = reactive({
      body: "wuerfel",
      drawing: true,
      drawingSize: 420,
      representation: "schraegbild",
      target: "zufaellig",
      variant: "gemischt",
      detailedSolutions: state.detailedSolutions.value,
      labels: true,
      hiddenEdges: true,
      materialMode: "stoff",
      material: "Aluminium",
      density: 2.7,
    });
    const dynamicBuilderEntries = ref([]);
    */
    const randomSelectionConfig = ref(
      window.MTG_RANDOM_SELECTION_CONFIG ?? null,
    );
    const randomSelectionMenuOpen = ref(false);
    const randomSelectionKey = ref("GK");
    const getRandomSelectionMode = () =>
      state.currentView.value === "quiz"
        ? "quiz"
        : state.taskMode.value === "calculator"
          ? "calculator"
          : "generator";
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
    state.individualTaskTypeOrder.value =
      initialShareConfig.individualTaskTypeOrder;
    if (initialShareConfig.pages !== null) {
      state.worksheetA5Pages.value = initialShareConfig.pages;
    }
    state.worksheetGroupByType.value = initialShareConfig.worksheetGroupByType;
    state.worksheetGrading.value = initialShareConfig.worksheetGrading;
    if (
      state.taskMode.value === "calculator" &&
      initialShareConfig.pages === null
    ) {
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
      const gradeKey =
        selectedGrade.value === "GS"
          ? "grundschule"
          : `klasse${selectedGrade.value}`;
      const catalogKeys = taskCatalog
        ? taskCatalog.forGrade(
            state.taskMode.value === "calculator" ? "calculator" : "default",
            gradeKey,
          )
        : // .filter(
          // (key) =>
          // !key.endsWith("_baukasten") && key !== "koerperbaukasten",
          // )
          allTypes;
      /*
      const numericGrade =
        selectedGrade.value === "GS" ? 0 : Number(selectedGrade.value);
      const dynamicKeys =
        state.taskMode.value === "calculator"
          ? dynamicBuilderEntries.value
              .filter((entry) => {
                if (entry.group === "right") return numericGrade >= 9;
                if (entry.group === "solid") return numericGrade >= 5;
                return numericGrade >= 10;
              })
              .map((entry) => entry.key)
          : [];
      return [...catalogKeys, ...dynamicKeys];
      */
      return catalogKeys.filter(
        (key) =>
          !stories[key] ||
          storyMulti.value === null ||
          stories[key].multi === storyMulti.value,
      );
    });

    const visibleTypeEntries = computed(() => {
      /*
      const dynamicLabels = Object.fromEntries(
        dynamicBuilderEntries.value.map((entry) => [entry.key, entry.label]),
      );
      return visibleTypeKeys.value.map((key) => [
        key,
        dynamicLabels[key] ?? typeLabels[key],
      ]);
      */
      return visibleTypeKeys.value.map((key) => [key, typeLabels[key]]);
    });
    const quizVisibleTypeKeys = computed(() => {
      const gradeKey =
        selectedGrade.value === "GS"
          ? "grundschule"
          : `klasse${selectedGrade.value}`;
      return taskCatalog ? taskCatalog.forGrade("quiz", gradeKey) : [];
    });

    const quizVisibleTypeEntries = computed(() =>
      quizVisibleTypeKeys.value.map((key) => [key, typeLabels[key]]),
    );
    const activeVisibleTypeEntries = computed(() =>
      state.currentView.value === "quiz"
        ? quizVisibleTypeEntries.value
        : visibleTypeEntries.value,
    );
    const activeVisibleTypeKeys = computed(() =>
      state.currentView.value === "quiz"
        ? quizVisibleTypeKeys.value
        : visibleTypeKeys.value,
    );
    const activeVisibleTypeGroups = computed(() => {
      const groups = new Map(
        Object.entries(taskCatalog.TOPICS).map(([id, label]) => [
          id,
          { id, label, entries: [] },
        ]),
      );
      // const dynamicKeys = new Set(
      //   dynamicBuilderEntries.value.map((entry) => entry.key),
      // );
      for (const entry of activeVisibleTypeEntries.value) {
        const [key] = entry;
        // const topic = dynamicKeys.has(key)
        //   ? "geometrie"
        //   : taskCatalog.definitions[key].topic;
        if (stories[key]) continue;
        const topic = taskCatalog.definitions[key].topic;
        groups.get(topic).entries.push(entry);
      }
      return [...groups.values()].filter((group) => group.entries.length > 0);
    });
    const settingsTypeSections = computed(() => {
      const groups = activeVisibleTypeGroups.value;
      const sections = [{ id: "stories" }, { id: "topics", groups }];
      if (state.currentView.value !== "worksheet") return sections;

      const truthGroup = groups.find((group) =>
        group.entries.some(([key]) => key === "wahr_falsch"),
      );
      if (!truthGroup) return sections;

      return [
        { id: "truth", groups: [truthGroup] },
        { id: "stories" },
        { id: "topics", groups: groups.filter((group) => group !== truthGroup) },
      ];
    });

    if (initialShareConfig.types && initialShareConfig.types.length > 0) {
      const initialTypes = new Set(initialShareConfig.types);
      state.selectedTypes.value = visibleTypeKeys.value.filter((type) =>
        initialTypes.has(type),
      );
      state.quizSelectedTypes.value = quizVisibleTypeKeys.value.filter((type) =>
        initialTypes.has(type),
      );
    }

    const presentationHeaderVisible = ref(true);
    const worksheetHeaderVisible = ref(true);

    const updatePresentationHeaderVisibility = () => {
      const toolbar = document.querySelector(".presentation-view .top-bar");
      presentationHeaderVisible.value =
        !toolbar ||
        toolbar.getBoundingClientRect().top >= -toolbar.offsetHeight + 12;

      const worksheetToolbar = document.querySelector(
        ".worksheet-view .worksheet-toolbar",
      );
      worksheetHeaderVisible.value =
        !worksheetToolbar ||
        worksheetToolbar.getBoundingClientRect().top >=
          -worksheetToolbar.offsetHeight + 12;
    };

    const applyImportedShareMetadata = (metadata) => {
      if (
        metadata.taskMode === "standard" ||
        metadata.taskMode === "calculator"
      ) {
        state.taskMode.value = metadata.taskMode;
      }

      const taskCount = Number(metadata.taskCount);
      if (Number.isInteger(taskCount) && taskCount >= 1 && taskCount <= 300) {
        state.taskCount.value = taskCount;
      }

      if (
        ["ordered", "random", "random-ordered", "individual"].includes(
          metadata.arrangement,
        )
      ) {
        state.taskArrangementMode.value = metadata.arrangement;
      }
      state.individualTaskTypeOrder.value = Array.isArray(
        metadata.individualTaskTypeOrder,
      )
        ? [
            ...new Set(
              metadata.individualTaskTypeOrder.filter((type) =>
                Object.hasOwn(taskCatalog.definitions, type),
              ),
            ),
          ]
        : [];

      if ([1, 2].includes(metadata.pages)) {
        state.worksheetA5Pages.value = metadata.pages;
      }
      state.worksheetGroupByType.value = metadata.worksheetGroupByType === true;

      if ([1, 2].includes(metadata.presentationColumns)) {
        state.presentationColumns.value = metadata.presentationColumns;
      }

      if (typeof metadata.worksheetTitle === "string") {
        state.worksheetTitle.value = metadata.worksheetTitle;
      }

      const weights =
        metadata.weights && typeof metadata.weights === "object"
          ? metadata.weights
          : null;
      if (weights) {
        Object.assign(state.taskWeights.value, weights);
        state.weights.value = metadata.weightsEnabled;
      }
      if (typeof metadata.detailedSolutions === "boolean") {
        state.detailedSolutions.value = metadata.detailedSolutions;
      }
    };

    const createJsonImportHandler =
      ({ loadTasks, getVisibleKeys, setSelectedTypes, onAfterLoad }) =>
      async (source) => {
        const input = source.target;
        const file = input ? input.files?.[0] : source;
        if (!file) return false;

        try {
          const parseResult = safeJSONParse(await file.text());
          if (!parseResult.ok) {
            window.alert(
              "Fehler beim Laden der JSON-Datei. Bitte prüfe das Format.",
            );
            return false;
          }

          const data = parseResult.data;
          const loaded = loadTasks(data);
          if (!loaded) {
            window.alert("Die JSON-Datei enthält keine gültigen Aufgaben.");
            return false;
          }
          const { metadata } = data;
          if (gradeOptions.includes(metadata.grade)) selectedGrade.value = metadata.grade;
          applyImportedShareMetadata(metadata);
          if (setSelectedTypes && getVisibleKeys) {
            const typesToSelect = [...new Set(metadata.types)];
            for (const type of typesToSelect) {
              const choices = variantChoices[type];
              if (!choices) continue;
              const saved = metadata.variants?.[type];
              const variants = Array.isArray(saved) ? saved : [];
              const valid = [...new Set(variants)].filter((key) =>
                Object.hasOwn(choices, key),
              );
              taskVariants[type] = valid.length ? valid : Object.keys(choices);
            }
            if (typesToSelect.some((key) => stories[key])) {
              storyMulti.value = storyModeFor(typesToSelect);
            }
            const visibleKeys = new Set(getVisibleKeys());
            setSelectedTypes(
              typesToSelect.filter((type) => visibleKeys.has(type)),
            );
          }

          if (typeof onAfterLoad === "function") {
            await onAfterLoad(data);
          }

          await nextTick();
          syncShareUrl();
          await typesetMathJax();
          return true;
        } catch (error) {
          window.alert(
            "Fehler beim Laden der JSON-Datei. Bitte prüfe das Format.",
          );
          return false;
        } finally {
          if (input) input.value = "";
        }
      };

    watch(
      visibleTypeKeys,
      (keys) => {
        const allowed = new Set(keys);
        state.selectedTypes.value = state.selectedTypes.value.filter((type) =>
          allowed.has(type),
        );
      },
      { immediate: true },
    );

    watch(
      quizVisibleTypeKeys,
      (keys) => {
        const allowed = new Set(keys);
        state.quizSelectedTypes.value = state.quizSelectedTypes.value.filter(
          (type) => allowed.has(type),
        );
      },
      { immediate: true },
    );

    /*
    const builderKey = (group, config) => {
      const parts = [
        "dreiecksbaukasten",
        group,
        config.solver,
        config.drawing,
        config.targets,
        config.labels ? "1" : "0",
        config.vertices ? "1" : "0",
        config.angles ? "1" : "0",
        group === "right" && config.rightMark ? "1" : "0",
        config.angleArcs ? "1" : "0",
        config.highlight ? "1" : "0",
        config.areaFill ? "1" : "0",
        config.helperLines ? "1" : "0",
        config.detailedSolutions !== false ? "1" : "0",
        String(
          Number.isFinite(Number(config.drawingSize))
            ? Math.max(100, Math.min(800, Number(config.drawingSize)))
            : 400,
        ),
      ];
      return parts.join("|");
    };

    const builderLabel = (group, config) => {
      const solverLabels = {
        auto: "Automatisch",
        pythagoras: "Pythagoras",
        trigonometrie: "Trigonometrie",
        sinus: "Sinussatz",
        kosinus: "Kosinussatz",
        allgemeiner_dreieck_solver: "Allgemeiner Dreieck-Solver",
      };
      const drawingLabels = {
        zeichnung: "Zeichnung",
        skizze: "Ohne Zeichnung",
        both: "Mit/ohne Zeichnung",
      };
      const targetLabels = {
        seite: "Eine Seite",
        winkel: "Ein Winkel",
        seiten: "Seiten",
        winkel_alle: "Winkel",
        seiten_winkel: "Seiten und Winkel",
        ein_wert: "Ein Wert",
        alle: "Alle Größen",
      };
      const groupLabel =
        group === "right" ? "Rechtwinkliges Dreieck" : "Allgemeines Dreieck";
      const solutionLabel =
        config.detailedSolutions !== false
          ? "ausführliche Lösung"
          : "Kurzlösung";
      const sizeLabel =
        config.drawing === "zeichnung"
          ? `; Zeichnung ${config.drawingSize}px`
          : "";
      return `${groupLabel}: ${targetLabels[config.targets] ?? config.targets}; ${drawingLabels[config.drawing] ?? config.drawing}; ${solverLabels[config.solver] ?? config.solver}; ${solutionLabel}${sizeLabel}`;
    };

    const addUnifiedTriangleBuilderTask = () => {
      const group = triangleBuilder.right ? "right" : "general";
      const config = {
        ...triangleBuilder,
        drawing: triangleBuilder.drawing ? "zeichnung" : "skizze",
      };
      const key = builderKey(group, config);
      const existing = dynamicBuilderEntries.value.find(
        (entry) => entry.key === key,
      );
      if (!existing) {
        dynamicBuilderEntries.value.push({
          key,
          label: builderLabel(group, config),
          group,
          config,
        });
        state.taskWeights.value[key] = 1;
      }
      if (!state.selectedTypes.value.includes(key)) {
        state.selectedTypes.value.push(key);
      }
      syncShareUrl();
    };

    const solidBuilderKey = (config) =>
      [
        "koerperbaukasten",
        config.body,
        config.target,
        config.variant,
        config.drawing ? "zeichnung" : "skizze",
        config.representation,
        config.labels ? "1" : "0",
        config.hiddenEdges ? "1" : "0",
        config.materialMode,
        config.material,
        String(config.density).replace(/\|/g, ""),
        config.detailedSolutions !== false ? "1" : "0",
        String(
          Number.isFinite(Number(config.drawingSize))
            ? Math.max(100, Math.min(800, Number(config.drawingSize)))
            : 420,
        ),
        "1",
      ].join("|");

    const solidBuilderLabel = (config) => {
      const bodyLabels = {
        wuerfel: "Würfel",
        quader: "Quader",
        dreiecksprisma: "Dreiecksprisma",
        viereckprisma: "Viereckprisma",
        pyramide: "Pyramide",
        kegel: "Kegel",
        zylinder: "Zylinder",
        kugel: "Kugel",
        hohlzylinder: "Hohlzylinder",
        kegelstumpf: "Kegelstumpf",
        pyramidenstumpf: "Pyramidenstumpf",
      };
      const targetLabels = {
        zufaellig: "zufälliges Ziel",
        volumen: "Volumen",
        oberflaecheninhalt: "Oberflächeninhalt",
        volumen_oberflaecheninhalt: "Volumen und Oberflächeninhalt",
        masse: "Masse",
        alles: "Alles",
      };
      const variantLabels = {
        gemischt: "gemischte Varianten",
        standard: "Standard",
        weiterfuehrend: "weiterführend",
      };
      const drawingLabels = {
        zeichnung: "Zeichnung",
        skizze: "ohne Zeichnung",
      };
      const solutionLabel =
        config.detailedSolutions !== false
          ? "ausführliche Lösung"
          : "Kurzlösung";
      const sizeLabel = config.drawing
        ? `; Zeichnung ${config.drawingSize}px`
        : "";
      return `Körper: ${bodyLabels[config.body]}; ${targetLabels[config.target]}; ${variantLabels[config.variant]}; ${drawingLabels[config.drawing ? "zeichnung" : "skizze"]}; ${solutionLabel}${sizeLabel}`;
    };

    const addSolidBuilderTask = () => {
      const config = { ...solidBuilder };
      const key = solidBuilderKey(config);
      const existing = dynamicBuilderEntries.value.find(
        (entry) => entry.key === key,
      );
      if (!existing) {
        dynamicBuilderEntries.value.push({
          key,
          label: solidBuilderLabel(config),
          group: "solid",
          config,
        });
        state.taskWeights.value[key] = 1;
      }
      if (!state.selectedTypes.value.includes(key)) {
        state.selectedTypes.value.push(key);
      }
      syncShareUrl();
    };

    watch(selectedGrade, (grade) => {
      const numericGrade = Number(grade);
      if (numericGrade === 9) triangleBuilder.right = true;
      if (numericGrade === 10) triangleBuilder.right = false;
    });

    watch(
      () => triangleBuilder.right,
      (right) => {
        triangleBuilder.solver = "auto";
        triangleBuilder.targets = right ? "seiten_winkel" : "ein_wert";
      },
    );
    */

    const syncShareUrl = () => {
      const allowed = new Set(activeVisibleTypeKeys.value);
      const rawTypes =
        state.currentView.value === "quiz"
          ? state.quizSelectedTypes.value
          : state.selectedTypes.value;
      const types = rawTypes.filter((type) => allowed.has(type));
      const url = shareLink.write(window.location.href, {
        grade: selectedGrade.value,
        types,
        variants: Object.fromEntries(
          types.map((type) => [type, state.variantFilter(type)]),
        ),
        taskCount: state.taskCount.value,
        arrangement: state.taskArrangementMode.value,
        individualTaskTypeOrder: state.individualTaskTypeOrder.value,
        pages: state.worksheetA5Pages.value,
        worksheetGroupByType: state.worksheetGroupByType.value,
        worksheetGrading: state.worksheetGrading.value,
        presentationColumns: state.presentationColumns.value,
        worksheetTitle: state.worksheetTitle.value,
        weights: state.taskWeights.value,
        weightsEnabled: state.weights.value,
        taskMode: state.taskMode.value,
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

    const taskGeneration =
      window.MTGTaskGenerationModule.createTaskGenerationModule({
        state,
        createTask,
        selectedGrade,
      });

    const presentationMode =
      window.MTGPresentationModeModule.createPresentationMode({
        state,
        taskGeneration,
        nextTick,
        typesetMathJax,
        createJsonImportHandler,
        getVisibleTypeKeys: () => visibleTypeKeys.value,
        onTasksGenerated: syncShareUrl,
      });

    const worksheetMode = window.MTGWorksheetModeModule.createWorksheetMode({
      state,
      taskGeneration,
      nextTick,
      typesetMathJax,
      selectedGrade,
      createJsonImportHandler,
      onTasksGenerated: syncShareUrl,
    });

    const quizMode = isQuizEnabled
      ? window.MTGQuizModeModule.createQuizMode({
          state,
          taskGeneration,
          nextTick,
          typesetMathJax,
          createJsonImportHandler,
          onTasksGenerated: syncShareUrl,
          getVisibleTypeKeys: () => quizVisibleTypeKeys.value,
        })
      : {
          showQuizSolutions: ref(false),
          quizColumns: ref([]),
          exportQuizJSON: () => {},
          importQuizJSON: () => {},
          openQuizImportDialog: () => {},
          quizImportInput: ref(null),
          generateQuiz: async () => {},
          toggleQuizSolutions: async () => {},
        };

    const activeSelectedTypes = computed({
      get: () =>
        state.currentView.value === "quiz"
          ? state.quizSelectedTypes.value
          : state.selectedTypes.value,
      set: (value) => {
        if (state.currentView.value === "quiz") {
          state.quizSelectedTypes.value = value;

          const quizTypes = new Set(quizVisibleTypeKeys.value);
          const updatedSelectedTypes = state.selectedTypes.value.filter(
            (type) => !quizTypes.has(type),
          );

          for (const type of value) {
            if (!updatedSelectedTypes.includes(type)) {
              updatedSelectedTypes.push(type);
            }
          }

          state.selectedTypes.value = updatedSelectedTypes;
          return;
        }

        resetDeselectedVariants(value);
        state.selectedTypes.value = value;
      },
    });

    const activeSelectedTypesCount = computed(
      () => activeSelectedTypes.value.length,
    );

    const activeTaskWeights = computed(() =>
      state.currentView.value === "quiz"
        ? state.quizTaskWeights.value
        : state.taskWeights.value,
    );

    let blockHoverOpen = false;

    const preserveBodyFocus = () => {
      if (
        document.activeElement &&
        document.activeElement.tagName === "SELECT"
      ) {
        document.activeElement.blur();
      }
      if (document.activeElement && document.activeElement.tagName === "BODY") {
        return;
      }
      document.body.focus?.();
    };

    const closeNativeSelect = (select) => {
      select.blur();
      if (document.activeElement === select) {
        setTimeout(() => {
          select.blur();
          preserveBodyFocus();
        }, 0);
      }
    };

    const openViewDropdown = (event) => {
      if (blockHoverOpen) {
        return;
      }

      const select = event.target;
      if (typeof select.showPicker === "function") {
        select.showPicker();
        return;
      }
      select.focus();
      if (typeof select.click === "function") {
        select.click();
      }
    };

    const onModuleSelect = async (event) => {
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
    const builderDraftType = ref("");
    const builderReplaceIndex = ref(null);
    const builderImportInput = ref(null);
    const builderDraftGrade = ref(null);
    const builderAllSolutionsVisible = ref(false);
    const builderPreviewSolutionOverrides = reactive(new Map());
    const builderTaskSolutionOverrides = ref(new WeakMap());
    const builderShowPreviewSolution = computed(
      () =>
        builderPreviewSolutionOverrides.get(builderDraftGrade.value) ??
        builderAllSolutionsVisible.value,
    );
    const builderIsTaskSolutionVisible = (task) =>
      builderTaskSolutionOverrides.value.get(task) ??
      builderAllSolutionsVisible.value;
    const builderDisplayMode = ref("worksheet");
    const builderQuizMode = ref(false);
    const builderSidebarWidth = ref(420);
    const builderIsResizing = ref(false);
    let builderResizeStartX = 0;
    let builderResizeStartWidth = 0;
    const builderDragIndex = ref(null);
    const builderToolbar = ref(null);
    watch(builderToolbar, (toolbar, _, onCleanup) => {
      if (!toolbar) return;
      const view = toolbar.parentElement;
      const observer = new ResizeObserver(() => {
        view.style.setProperty("--toolbar-height", toolbar.offsetHeight + "px");
      });
      observer.observe(toolbar, { box: "border-box" });
      onCleanup(() => observer.disconnect());
    });
    let builderDragScrollFrame = 0;
    let builderDragScrollSpeed = 0;
    const builderEditingIndex = ref(null);
    const builderNewTask = ref(null);
    const builderTasks = computed(() =>
      builderNewTask.value
        ? [...state.tasks.value, builderNewTask.value]
        : state.tasks.value,
    );
    const builderActiveEditIndex = computed(() =>
      builderNewTask.value
        ? state.tasks.value.length
        : builderEditingIndex.value,
    );
    const builderEditTexts = reactive({ task: "", solution: "" });
    const builderImage = reactive({ src: "", width: 40, error: "", busy: false });
    let imageRequest = 0;
    const resetBuilderImage = (image) => {
      imageRequest++;
      Object.assign(builderImage, {
        src: image?.getAttribute("src") || "",
        width: parseInt(image?.style.width, 10) || 40,
        error: "",
        busy: false,
      });
    };
    const loadBuilderImage = (file) => {
      if (!file) return;
      const request = ++imageRequest;
      const fail = () => {
        if (request !== imageRequest) return;
        builderImage.busy = false;
        builderImage.error = "Bitte ein lesbares PNG-, JPEG-, GIF- oder WebP-Bild auswählen.";
      };
      if (!/^image\/(png|jpeg|gif|webp)$/i.test(file.type)) return fail();
      builderImage.busy = true;
      builderImage.error = "";
      const reader = new FileReader();
      reader.onerror = fail;
      reader.onload = async () => {
        const image = new Image();
        image.src = reader.result;
        try {
          await image.decode();
          if (request !== imageRequest) return;
          builderImage.src = reader.result;
          builderImage.busy = false;
        } catch {
          fail();
        }
      };
      reader.readAsDataURL(file);
    };
    const splitBuilderImage = (text) => {
      if (!text.startsWith('<div class="task-with-image">')) return { text };
      const template = document.createElement("template");
      template.innerHTML = text;
      const wrapper = template.content.firstElementChild;
      const image = wrapper.lastElementChild;
      if (wrapper.nextSibling || !image?.matches("img.task-side-image"))
        return { text };
      return { text: wrapper.firstElementChild.innerHTML, image };
    };
    const withBuilderImage = (text) => {
      if (!builderImage.src) return text;
      const image = document.createElement("img");
      image.className = "task-side-image";
      image.src = builderImage.src;
      image.alt = "Aufgabenbild";
      image.style.width = builderImage.width + "%";
      return `<div class="task-with-image"><div>${text}</div>${image.outerHTML}</div>`;
    };
    const builderEditPoints = ref(null);
    const builderEditBonus = ref(false);
    const builderPointsValid = computed(
      () =>
        builderEditPoints.value === null ||
        (Number.isFinite(builderEditPoints.value) &&
          builderEditPoints.value >= 0),
    );
    const builderPromptFeedback = ref(null);
    const builderEditSpace = reactive({
      kind: "none",
      height: "2",
      rows: 5,
      columns: 12,
    });
    const builderCanCopyPrompt = computed(() =>
      Boolean(builderEditTexts.task.trim()),
    );
    const builderSpaceHeight = computed(() => {
      const value = builderEditSpace.height.trim();
      return /^\d+(?:[.,]\d+)?$/.test(value)
        ? Number(value.replace(",", "."))
        : NaN;
    });
    const builderSpaceValid = computed(() => {
      if (builderEditSpace.kind === "blank") {
        return (
          Number.isFinite(builderSpaceHeight.value) &&
          builderSpaceHeight.value > 0
        );
      }
      if (builderEditSpace.kind === "grid") {
        return [builderEditSpace.rows, builderEditSpace.columns].every(
          (value) => Number.isInteger(value) && value >= 1 && value <= 100,
        );
      }
      return true;
    });

    const splitBuilderTaskMarkup = (markup) => {
      const template = document.createElement("template");
      template.innerHTML = markup;
      const last = template.content.lastElementChild;
      if (!last || last.nextSibling?.textContent.trim())
        return { text: markup };

      const grid = last.matches("div.task-answer-space")
        ? last.firstElementChild
        : last;
      if (
        grid?.matches("table.karo-placeholder") &&
        !grid.textContent.trim() &&
        grid.rows.length
      ) {
        const rows = grid.rows.length;
        const columns = grid.rows[0].cells.length;
        if (grid === last && last.previousSibling?.nodeName === "BR") {
          last.previousSibling.remove();
        }
        last.remove();
        return { text: template.innerHTML, kind: "grid", rows, columns };
      }

      if (last.matches("div") && !last.hasChildNodes()) {
        const size = last.classList.contains("task-answer-space")
          ? last.style.height
          : last.attributes.length === 1 && last.style.length === 1
            ? last.style.marginBottom
            : "";
        if (/^\d+(?:\.\d+)?cm$/.test(size)) {
          last.remove();
          return {
            text: template.innerHTML,
            kind: "blank",
            height: size.slice(0, -2).replace(".", ","),
          };
        }
      }
      return { text: markup };
    };

    const builderInsertEditorMarkup = (field, kind, event) => {
      const textarea = event.currentTarget
        .closest(".edit-field")
        .querySelector(".builder-edit-textarea");
      const { value, selectionStart, selectionEnd } = textarea;
      const mathStart = "\\(";
      const edit =
        kind === "list"
          ? builderListInsertion(value, selectionStart)
          : {
              start: selectionStart,
              end: selectionEnd,
              markup:
                mathStart + value.slice(selectionStart, selectionEnd) + "\\)",
              cursorStart: selectionStart + mathStart.length,
              cursorEnd: selectionEnd + mathStart.length,
            };
      textarea.setRangeText(edit.markup, edit.start, edit.end);
      builderEditTexts[field] = textarea.value;
      textarea.focus();
      textarea.setSelectionRange(edit.cursorStart, edit.cursorEnd);
    };
    const getBuilderTaskMarkup = (
      task,
      showSolution = false,
      presentation = false,
    ) => {
      if (!task) {
        return "";
      }

      const row = state.taskForSourceFormat(task);
      if (showSolution) return row.solution ?? "";
      if (presentation) return row.textDisplay || row.textPrint || "";
      return row.textPrint || row.textDisplay || "";
    };

    const builderDraftMarkup = computed(() =>
      getBuilderTaskMarkup(
        builderDraftTask.value,
        builderShowPreviewSolution.value,
      ),
    );
    const builderReplaceTargetLabel = computed(() => {
      const index = builderReplaceIndex.value;
      if (
        !Number.isInteger(index) ||
        index < 0 ||
        index >= state.tasks.value.length
      ) {
        return "";
      }

      const task = state.tasks.value[index];
      const typeKey = task?.type;
      return task.functionConfig ? "Funktionen" : task.geometry
        ? "Geometrie"
        : typeLabels[typeKey] || typeKey || "Eigene Aufgabe";
    });

    const readBuilderData = (key, fallback) => {
      try {
        return (
          JSON.parse(localStorage.getItem("mtg.builder." + key)) ?? fallback
        );
      } catch {
        return fallback;
      }
    };
    const savedSheet = readBuilderData("sheet", null);
    const panel = reactive({
      open: !window.matchMedia("(max-width: 900px)").matches,
      query: "",
      count: 1,
      selection: new Set(),
      past: [],
      future: [],
      restore: Array.isArray(savedSheet?.tasks) && savedSheet.tasks.length > 0,
      error: "",
      menu: null,
    });
    const writeBuilderData = (key, value) => {
      try {
        localStorage.setItem("mtg.builder." + key, JSON.stringify(value));
        return true;
      } catch {
        panel.error =
          "Lokales Speichern fehlgeschlagen. Bitte als JSON sichern.";
        return false;
      }
    };
    const matchesType = (label, topic) =>
      (topic + " " + label)
        .toLocaleLowerCase("de")
        .includes(panel.query.trim().toLocaleLowerCase("de"));
    const builderGroups = computed(() =>
      activeVisibleTypeGroups.value
        .map((group) => ({
          ...group,
          entries: group.entries.filter(([, label]) =>
            matchesType(label, group.label),
          ),
        }))
        .filter((group) => group.entries.length),
    );
    const builderStories = computed(() =>
      storyEntries.value.filter(([, story]) =>
        matchesType(story.label, "Sachaufgaben-Baukasten"),
      ),
    );
    const rowsForPrint = computed(() =>
      state.tasks.value.map((task) => state.taskForSourceFormat(task)),
    );
    const builderTaskPoints = computed(() =>
      rowsForPrint.value.map((row) => state.getWorksheetTaskPoints(row, 1)),
    );
    const builderTotals = computed(() => {
      let points = 0,
        bonus = 0;
      for (const [index, task] of state.tasks.value.entries()) {
        const n = builderTaskPoints.value[index];
        if (task.zusatzaufgabe) bonus += n;
        else points += n;
      }
      return (
        points.toLocaleString("de-DE") +
        (points === 1 ? " Punkt" : " Punkte") +
        (bonus ? " + " + bonus.toLocaleString("de-DE") + " Bonus" : "")
      );
    });

    // Task edits replace entries. Keep the references for undo and solution visibility.
    let replaying = false;
    watch(
      () => state.tasks.value.slice(),
      (tasks, previous) => {
        panel.selection.clear();
        panel.menu = null;
        if (state.currentView.value !== "worksheet-builder") {
          panel.past = [];
          panel.future = [];
          return;
        }
        if (!replaying) {
          panel.past.push(previous);
          if (panel.past.length > 50) panel.past.shift();
          panel.future = [];
        }
        replaying = false;
        if (writeBuilderData("sheet", { tasks, grade: selectedGrade.value })) {
          panel.restore = false;
        }
      },
    );
    const changeHistory = async (direction) => {
      if (builderActiveEditIndex.value !== null) return;
      const undo = direction === "undo";
      const from = undo ? panel.past : panel.future;
      if (direction === "restore") {
        if (!panel.restore || state.tasks.value.length) return;
        if (gradeOptions.includes(savedSheet.grade))
          selectedGrade.value = savedSheet.grade;
        // Discard the obsolete lock flag from older local drafts.
        state.tasks.value = savedSheet.tasks.map(
          ({ builderLocked, ...task }) => task,
        );
      } else {
        if (!from.length) return;
        (undo ? panel.future : panel.past).push(state.tasks.value.slice());
        replaying = true;
        state.tasks.value = from.pop();
      }
      builderReplaceIndex.value = null;
      syncTaskCountFromTasks();
      await nextTick();
      await typesetMathJax();
    };
    // Retain a section boundary when only its first exercise is deleted.
    const withoutSelected = (tasks, selection) => {
      let pending = {};
      return tasks.flatMap((task) => {
        if (task.blockTitle) pending = {};
        if (selection.has(task)) {
          for (const [key, value] of Object.entries(layoutOf(task)))
            if (value) pending[key] = value;
          return [];
        }
        if (!Object.keys(pending).length) return [task];
        const next = { ...task };
        for (const [key, value] of Object.entries(pending)) next[key] ||= value;
        pending = {};
        builderTaskSolutionOverrides.value.set(
          next,
          builderIsTaskSolutionVisible(task),
        );
        return [next];
      });
    };
    const bulkChange = async (action) => {
      if (builderActiveEditIndex.value !== null) return;
      const tasks = state.tasks.value;
      const selected = panel.selection;
      if (!selected.size) return;
      if (action === "up" || action === "down") {
        const step = action === "up" ? -1 : 1;
        const next = tasks.slice();
        for (
          let i = step === 1 ? next.length - 2 : 1;
          i >= 0 && i < next.length && i + step >= 0 && i + step < next.length;
          i -= step
        ) {
          if (selected.has(next[i]) && !selected.has(next[i + step]))
            [next[i], next[i + step]] = [next[i + step], next[i]];
        }
        if (next.every((task, index) => task === tasks[index])) return;
        state.tasks.value = next;
      } else if (action === "remove") {
        state.tasks.value = withoutSelected(tasks, selected);
      } else if (action === "copy") {
        state.tasks.value = tasks.flatMap((task) =>
          selected.has(task)
            ? [
                task,
                {
                  ...task,
                  heading: undefined,
                  blockTitle: undefined,
                  pageBreak: false,
                },
              ]
            : [task],
        );
      }
      builderReplaceIndex.value = null;
      syncTaskCountFromTasks();
      await nextTick();
      if (action === "up" || action === "down")
        panel.selection = new Set(selected);
      await typesetMathJax();
    };
    watch([selectedGrade, builderQuizMode, storyMulti], () => {
      builderDraftTask.value = null;
      builderDraftType.value = "";
    });
    watch(builderSidebarWidth, (width) => writeBuilderData("width", width));
    builderSidebarWidth.value = Math.min(
      680,
      Math.max(320, Number(readBuilderData("width", 420)) || 420),
    );
    const syncTaskCountFromTasks = () => {
      state.taskCount.value = state.tasks.value.length;
    };

    const builderTaskOptions = () =>
      builderQuizMode.value ? { mode: "quiz" } : {};

    const functions = window.MTGFunctionBuilder;
    const fnForm = ref(functions.normalize({}));
    const fnOptions = computed(() => functions.options(fnForm.value));
    const fnSelectedGoals = computed(() => {
      const selected = Object.entries(fnOptions.value.properties)
        .filter(([key]) => fnForm.value[key])
        .map(([, label]) => label);
      return selected.length > 2 || selected.join(", ").length > 32
        ? selected.length + " gewählt"
        : selected.join(", ") || "keine gewählt";
    });
    const fnResetType = () => {
      const {md, manual, second, source} = fnForm.value;
      fnForm.value = functions.normalize({md, manual, second:md==="l" && second, source, b:md==="e"?2:1});
    };
    const fnSource = () => {
      fnForm.value = functions.normalize(fnForm.value);
    };
    const fnError = ref("");
    const fnVisible = computed(() => Object.values(functions.types).some(
      ([name]) => matchesType(name, "Funktionen-Baukasten Wertetabelle Funktionsgleichung aus Graph ablesen Nullstelle Schnittpunkt Punktprobe Argument Scheitelpunkt Monotonie Symmetrie Transformation"),
    ));
    const fnGenerate = (config, reroll) => {
      const c = { ...config };
      if (reroll) {
        c.swap = Math.random() < 0.5;
        c.offPoint = Math.random() < 0.5;
      }
      if (reroll && !c.manual) {
        const pick = (values) => values[Math.floor(Math.random() * values.length)];
        c.a = pick([-2, -1, 1, 2]);
        c.b = pick([-3, -2, -1, 0, 1, 2, 3]);
        if (c.md === "l" && c.second) {
          c.m = -c.a;
          c.d = c.b + pick([-2, 0, 2]);
        }
        if (c.md === "q") {
          const r = pick([-2, -1, 0, 1, 2]), t = pick([-1, 0, 1]);
          c.b = -c.a * (r + t);
          c.c = c.a * r * t;
        }
        if (c.md === "s") c.b = pick([0.5, 1, 2]);
        if (c.md === "e") c.b = pick(c.source==="data" ? [0.5, 2] : [0.5, 1.5, 2, 3]);
        if (c.md === "p") c.n = pick(functions.powers);
        if (c.md === "z") c.a = pick([1, 2, 3, 4]);
      }
      try {
        return functions.generate(c);
      } catch (error) {
        fnError.value = error.message;
        return null;
      }
    };
    watch(fnForm, () => {
      fnError.value = "";
      if (builderDraftTask.value?.functionConfig) builderDraftTask.value = null;
    }, { deep: true, flush: "sync" });
    const fnPreview = async (reroll = true) => {
      fnError.value = "";
      builderDraftTask.value = null;
      const task = fnGenerate(fnForm.value, reroll);
      if (!task) return;
      fnForm.value = { ...task.functionConfig };
      builderDraftTask.value = task;
      builderDraftType.value = "functions";
      builderDraftGrade.value = selectedGrade.value;
      await nextTick();
      await typesetMathJax();
    };
    const fnEdit = async (index) => {
      const config = state.tasks.value[index].functionConfig;
      builderStartReplaceTask(index);
      panel.query = "";
      fnForm.value = { ...config };
      await fnPreview(false);
      const box = document.getElementById("function-builder");
      box.open = true;
      box.scrollIntoView({ block: "start" });
    };

    const geo = window.MTGGeometryBuilder;
    const geoForm = ref(geo?.defaults());
    const geoError = ref("");
    const geoDialog = ref(null);
    const geoZoom = ref(false);
    const geoEnlarge = async () => {
      geoZoom.value = true;
      await nextTick();
      geoDialog.value.showModal();
      await typesetMathJax();
    };
    const geoSetSize = (input) => {
      const size = input.valueAsNumber;
      if (Number.isFinite(size))
        geoForm.value.fontSize = Math.min(60, Math.max(6, Math.round(size)));
      input.value = geoForm.value.fontSize;
    };
    const geoLabelEvents =
      window.MTGGeometryOutput?.labelEvents(
        () => geoForm.value.offsets,
        (id, offset) => {
          if (offset) geoForm.value.offsets[id] = offset;
          else delete geoForm.value.offsets[id];
        },
        () => !!builderDraftTask.value?.geometry?.draw,
      ) ?? {};

    const geoSpec = computed(() =>
      geo.spec(geoForm.value.id, geoForm.value.gf),
    );
    const geoVisible = computed(() =>
      geo.figures.some((f) =>
        matchesType(f.name, "Geometrie-Baukasten " + f.group),
      ),
    );
    const geoSelect = (id, gf) => {
      const current = geoForm.value;
      geoForm.value = {
        ...geo.defaults(id, gf),
        mode: current.mode,
        unit: current.unit,
        round: current.round,
        draw: current.draw,
        width: current.width,
        fontSize: current.fontSize,
        labels: current.labels,
        manual: current.manual,
      };
    };
    const geoGenerate = (config, reroll) => {
      try {
        return geo.generate(config, reroll);
      } catch (error) {
        geoError.value = error.message;
        return null;
      }
    };
    const geoPreview = async (reroll = false) => {
      geoError.value = "";
      const task = geoGenerate(geoForm.value, reroll);
      if (!task) {
        builderDraftTask.value = null;
        return;
      }
      builderDraftTask.value = null;
      geoForm.value = JSON.parse(JSON.stringify(task.geometry));
      builderDraftTask.value = task;
      builderDraftType.value = "geometry";
      builderDraftGrade.value = selectedGrade.value;
      await nextTick();
      await typesetMathJax();
    };
    watch(
      geoForm,
      (form) => {
        geoError.value = "";
        const previous = builderDraftTask.value?.geometry;
        if (!previous) return;
        if (
          ["id", "gf", "given", "manual", "values"].some(
            (k) => JSON.stringify(form[k]) !== JSON.stringify(previous[k]),
          )
        ) {
          builderDraftTask.value = null;
        } else geoPreview();
      },
      { deep: true, flush: "sync" },
    );
    const geoEdit = async (index) => {
      const task = state.tasks.value[index];
      const config = task.geometry;
      if (!geoGenerate(config, false)) {
        panel.error = geoError.value;
        return;
      }
      builderStartReplaceTask(index);
      panel.query = "";
      builderDraftTask.value = null;
      geoForm.value = JSON.parse(JSON.stringify(config));
      await geoPreview();
      const box = document.getElementById("geometry-builder");
      box.open = true;
      box.scrollIntoView({ block: "start" });
    };
    const builderGenerateTaskPreview = async (type) => {
      const task = taskGeneration.generateTaskByType(
        type,
        "default",
        builderTaskOptions(),
        builderReplaceIndex.value ?? editor.insert ?? undefined,
      );
      if (!task) {
        return;
      }

      builderDraftTask.value = task;
      builderDraftType.value = type;
      builderDraftGrade.value = selectedGrade.value;

      await nextTick();
      await typesetMathJax();
    };

    const builderTogglePreviewSolution = async () => {
      builderPreviewSolutionOverrides.set(
        builderDraftGrade.value,
        !builderShowPreviewSolution.value,
      );

      await nextTick();
      await typesetMathJax();
    };

    const builderToggleTaskSolutions = async () => {
      builderAllSolutionsVisible.value = !builderAllSolutionsVisible.value;
      builderTaskSolutionOverrides.value = new WeakMap();
      builderPreviewSolutionOverrides.clear();

      await nextTick();
      await typesetMathJax();
    };

    const builderToggleTaskSolution = async (task) => {
      builderTaskSolutionOverrides.value.set(
        task,
        !builderIsTaskSolutionVisible(task),
      );

      await nextTick();
      await typesetMathJax();
    };

    const builderToggleDisplayMode = async () => {
      builderDisplayMode.value =
        builderDisplayMode.value === "presentation"
          ? "worksheet"
          : "presentation";

      await nextTick();
      await typesetMathJax();
    };

    const editor = reactive({
      insert: null,
      preview: false,
      solutions: false,
      report: null,
      query: "",
      search: false,
      match: 0,
      busy: false,
      breaks: [],
      spacers: {},
      zoom: 1,
      layout: null,
      folded: new Set(),
    });
    const blockAt = (index) => {
      const tasks = state.tasks.value;
      let end = index + 1;
      while (end < tasks.length && !tasks[end].blockTitle) end++;
      const rows = tasks.slice(index, end);
      const points = rows.reduce(
        (sum, task, offset) =>
          sum + (task.zusatzaufgabe ? 0 : builderTaskPoints.value[index + offset]),
        0,
      );
      return { rows, points: points.toLocaleString("de-DE"), end };
    };
    const layoutOf = ({ heading, blockTitle, pageBreak }) => ({
      heading,
      blockTitle,
      pageBreak,
    });
    const foldedRows = computed(() => {
      let folded = false;
      return state.tasks.value.map((task) => {
        if (task.blockTitle) folded = editor.folded.has(task);
        return folded;
      });
    });
    const toggleBlock = async (task) => {
      if (editor.folded.has(task)) editor.folded.delete(task);
      else editor.folded.add(task);
      await nextTick();
      await typesetMathJax();
    };
    const editLayout = (index, key, value) => {
      const task = state.tasks.value[index];
      if (key === "pageBreak") value = !task.pageBreak;
      else if (value === undefined) {
        editor.layout = { index, key, text: task[key] || "" };
        nextTick(() => document.getElementById("layoutText")?.select());
        return;
      } else value = value.trim();
      editor.layout = null;
      if (value === undefined || value === task[key]) return;
      const updated = { ...task, [key]: value };
      builderTaskSolutionOverrides.value.set(
        updated,
        builderIsTaskSolutionVisible(task),
      );
      state.tasks.value.splice(index, 1, updated);
    };
    const moveBlock = (index, step) => {
      const tasks = state.tasks.value.slice();
      const { end } = blockAt(index);
      let target = index - 1;
      if (step < 0) {
        if (!index) return;
        while (target > 0 && !tasks[target].blockTitle) target--;
        if (!tasks[target].blockTitle) return;
      } else {
        if (end === tasks.length) return;
        target = blockAt(end).end - (end - index);
      }
      const moved = tasks.splice(index, end - index);
      tasks.splice(target, 0, ...moved);
      state.tasks.value = tasks;
    };
    const insertBefore = (index) => {
      builderReplaceIndex.value = null;
      editor.insert = index;
      panel.open = true;
      nextTick(() => document.querySelector(".catalog-search input")?.focus());
    };
    const findings = {
      missing: "Lösung fehlt",
      text: "Identische Aufgabe",
      values: "Gleiche Zahlenkombination",
      pair: "Gleiches Zahlenpaar",
      family: "Gleiche Aufgabenfamilie",
      answer: "Gleiches Ergebnis",
    };
    const runReport = () => {
      editor.report = window
        .createWorksheetQuality()
        .report(rowsForPrint.value);
      document.getElementById("builderReport").showModal();
    };
    const jumpTo = async (index) => {
      if (foldedRows.value[index]) {
        const first = state.tasks.value
          .slice(0, index + 1)
          .findLast((t) => t.blockTitle);
        await toggleBlock(first);
      }
      document.getElementById("builderReport")?.close();
      const card = document.getElementById("builder-row-" + index);
      card?.scrollIntoView({ block: "center" });
      card?.animate(
        [
          { outline: "3px solid #287bde" },
          { outline: "3px solid transparent" },
        ],
        1600,
      );
    };
    const searchHits = computed(() => {
      const needle = editor.query.toLowerCase().trim().replace(/\s+/g, "");
      if (!needle) return [];
      const text = document.createElement("template");
      return rowsForPrint.value.flatMap((row, index) => {
        text.innerHTML = [row.textPrint || row.textDisplay, row.solution].join(
          " ",
        );
        return [
          row.heading,
          row.blockTitle,
          typeLabels[row.type],
          text.content.textContent,
        ]
          .join(" ")
          .toLowerCase()
          .replace(/\s+/g, "")
          .includes(needle)
          ? [index]
          : [];
      });
    });
    const findRow = (step = 0) => {
      const hits = searchHits.value;
      editor.match =
        step && hits.length
          ? (editor.match + step + hits.length) % hits.length
          : 0;
      if (hits.length) jumpTo(hits[editor.match]);
    };
    const showSearch = () => {
      editor.search = true;
      if (window.matchMedia("(max-width: 900px)").matches) panel.open = false;
      nextTick(() => document.getElementById("sheetSearch")?.select());
    };
    const shortcuts = (event) => {
      if (
        state.currentView.value !== "worksheet-builder" ||
        event.defaultPrevented ||
        event.altKey ||
        document.querySelector("dialog[open]")
      )
        return;
      const key = event.key.toLowerCase();
      const mod = event.ctrlKey || event.metaKey;
      if (key === "escape") {
        if (editor.preview) {
          showPreview(false);
          return;
        }
        editor.layout = null;
        editor.search = false;
        panel.menu = null;
        panel.selection.clear();
        editor.insert = null;
        builderReplaceIndex.value = null;
        if (window.matchMedia("(max-width: 900px)").matches) panel.open = false;
        return;
      }
      if (builderActiveEditIndex.value !== null || editor.preview) return;
      if (mod && key === "f") {
        event.preventDefault();
        if (event.shiftKey || !state.tasks.value.length) {
          panel.open = true;
          nextTick(() =>
            document.querySelector(".catalog-search input")?.select(),
          );
        } else showSearch();
        return;
      }
      if (
        event.target.closest?.(
          "textarea,select,[contenteditable=true],input:not([type=checkbox])",
        ) &&
        !(mod && ["s", "p"].includes(key))
      )
        return;
      const actions = {
        z: () => changeHistory(event.shiftKey ? "redo" : "undo"),
        y: () => changeHistory("redo"),
        s: () => state.tasks.value.length && exportBuilderJSON(),
        d: () => bulkChange("copy"),
        p: () => state.tasks.value.length && showPreview(true),
      };
      const action = mod
        ? Object.hasOwn(actions, key) && actions[key]
        : key === "delete" &&
          panel.selection.size &&
          (() => bulkChange("remove"));
      if (action) {
        event.preventDefault();
        if (!event.repeat) action();
      }
    };
    const goToPage = (i) => {
      const row = document.querySelector(".builder-paper").children[i];
      window.scrollBy(
        0,
        row.getBoundingClientRect().top -
          document.querySelector(".proof-bar").offsetHeight -
          24,
      );
    };
    const buildThumbnails = (paper, breaks) => {
      const rows = Array.from(paper.children);
      document.querySelectorAll(".page-thumb").forEach((thumb, page) => {
        const start = page ? breaks[page - 1] : 0;
        const copy = paper.cloneNode(false);
        copy.className =
          "thumb-sheet" +
          (paper.classList.contains("single-copy") ? " single-copy" : "");
        copy.style.width = getComputedStyle(paper).width;
        copy.style.transform = "scale(" + 96 / paper.offsetWidth + ")";
        for (const row of rows.slice(start, breaks[page] ?? rows.length)) {
          const clone = row.cloneNode(true);
          clone.classList.remove("new-page");
          clone.style.margin = "0";
          clone
            .querySelectorAll("[id]")
            .forEach((node) => node.removeAttribute("id"));
          copy.append(clone);
        }
        thumb.replaceChildren(copy);
      });
    };
    let proofRevision = 0;
    let previousScroll = 0;
    const showPreview = async (open) => {
      if (open && !editor.preview) previousScroll = window.scrollY;
      const revision = ++proofRevision;
      editor.preview = open;
      editor.busy = true;
      editor.breaks = [];
      editor.spacers = {};
      await nextTick();
      await typesetMathJax();
      await document.fonts.ready;
      if (revision !== proofRevision) return;
      if (!open) window.scrollTo(0, previousScroll);
      if (open && editor.preview) {
        window.scrollTo(0, 0);
        const paper = document.querySelector(".builder-paper");
        if (paper) {
          const height =
            parseFloat(getComputedStyle(paper).width) *
            (state.worksheetA5Pages.value === 1 ? 283 / 182 : 196 / 269);
          let used = 0;
          const breaks = [];
          for (const [index, row] of [...paper.children].entries()) {
            const h =
              row.getBoundingClientRect().height /
              (parseFloat(getComputedStyle(paper).zoom) || 1);
            if (
              index &&
              (state.tasks.value[index].pageBreak || used + h > height - 2)
            ) {
              editor.spacers[index - 1] = Math.max(0, height - used) + "px";
              breaks.push(index);
              used = 0;
            }
            used += h;
          }
          editor.spacers[paper.children.length - 1] =
            Math.max(0, height - used) + "px";
          editor.breaks = breaks;
          await nextTick();
          if (revision !== proofRevision) return;
          buildThumbnails(paper, breaks);
        }
      }
      editor.busy = false;
    };
    watch([state.worksheetA5Pages, () => editor.solutions], () => {
      if (editor.preview) showPreview(true);
    });
    watch(
      () => state.tasks.value.slice(),
      () => {
        editor.insert = null;
        editor.layout = null;
        for (const task of editor.folded)
          if (!state.tasks.value.includes(task)) editor.folded.delete(task);
        editor.match = 0;
        if (editor.preview) showPreview(!!state.tasks.value.length);
      },
    );
    const builderAppendTask = (task) => {
      if (editor.insert === null) state.tasks.value.push(task);
      else state.tasks.value.splice(editor.insert++, 0, task);
      state.showWorksheetSolutions.value = false;
      state.showSolutions.value = false;
      syncTaskCountFromTasks();
    };

    const builderAddDraftTask = async () => {
      if (!builderDraftTask.value) {
        return;
      }

      const amount = Math.max(
        1,
        Math.min(30, Math.floor(Number(panel.count) || 1)),
      );
      panel.count = amount;
      for (let i = 0; i < amount; i++) {
        const task =
          i === 0
            ? { ...builderDraftTask.value }
            : builderDraftTask.value.functionConfig
              ? fnGenerate(builderDraftTask.value.functionConfig, true)
              : builderDraftTask.value.geometry
              ? geoGenerate(builderDraftTask.value.geometry, true)
              : taskGeneration.generateTaskByType(
                  builderDraftType.value,
                  "default",
                  builderTaskOptions(),
                  editor.insert ?? undefined,
                );
        if (!task) break;
        if (builderShowPreviewSolution.value)
          builderTaskSolutionOverrides.value.set(task, true);
        builderAppendTask(task);
      }
      if (window.matchMedia("(max-width: 900px)").matches) panel.open = false;
      await nextTick();
      await typesetMathJax();
    };

    const builderRemoveTask = async (index) => {
      if (
        !Number.isInteger(index) ||
        index < 0 ||
        index >= state.tasks.value.length
      ) {
        return;
      }

      state.tasks.value = withoutSelected(
        state.tasks.value,
        new Set([state.tasks.value[index]]),
      );
      if (builderEditingIndex.value === index) {
        builderCancelInlineEdit();
      } else if (
        Number.isInteger(builderEditingIndex.value) &&
        builderEditingIndex.value > index
      ) {
        builderEditingIndex.value -= 1;
      }

      if (builderReplaceIndex.value === index) {
        builderReplaceIndex.value = null;
      } else if (
        Number.isInteger(builderReplaceIndex.value) &&
        builderReplaceIndex.value > index
      ) {
        builderReplaceIndex.value -= 1;
      }

      syncTaskCountFromTasks();

      await nextTick();
      await typesetMathJax();
    };

    const builderClearTasks = () => {
      state.tasks.value = [];
      builderReplaceIndex.value = null;
      builderCancelInlineEdit();
      builderHandleDragEnd();
      syncTaskCountFromTasks();
    };

    const taskOrderDialog = ref(null);
    const taskOrderDraft = ref([]);
    const taskOrderDragIndex = ref(null);
    const taskOrderAvailableTypes = computed(() => {
      const view = state.currentView.value;
      const selectedTypes =
        view === "worksheet-builder"
          ? []
          : view === "quiz"
            ? state.quizSelectedTypes.value
            : state.selectedTypes.value;
      const selectedSet = new Set(selectedTypes);
      return [
        ...new Set([
          ...state.tasks.value.map((task) => task.type),
          ...Object.keys(typeLabels).filter((type) => selectedSet.has(type)),
          ...selectedTypes,
        ]),
      ];
    });
    const canResortTasks = computed(() =>
      state.taskArrangementMode.value === "individual"
        ? taskOrderAvailableTypes.value.length > 0
        : state.hasGeneratedTasks.value,
    );

    const openTaskOrderDialog = () => {
      const available = new Set(taskOrderAvailableTypes.value);
      taskOrderDraft.value = [
        ...new Set([...state.individualTaskTypeOrder.value, ...available]),
      ].filter((type) => available.has(type));
      taskOrderDialog.value.showModal();
    };

    const moveTaskOrderType = (from, to) => {
      if (
        from === null ||
        from === to ||
        to < 0 ||
        to >= taskOrderDraft.value.length
      )
        return;

      const [type] = taskOrderDraft.value.splice(from, 1);
      taskOrderDraft.value.splice(to, 0, type);
    };

    const startTaskOrderDrag = (index, event) => {
      taskOrderDragIndex.value = index;
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("application/x-mtg-task-type", String(index));
    };

    const dropTaskOrderType = (index) => {
      moveTaskOrderType(taskOrderDragIndex.value, index);
      taskOrderDragIndex.value = null;
    };

    const reorderTasks = async (mode, typeOrder = Object.keys(typeLabels)) => {
      const currentTasks = state.tasks.value;
      if (currentTasks.length < 2) {
        return;
      }

      const arrange = (currentTasks) => {
        let tasks;
        if (mode === "random") {
          tasks = fisherYatesShuffle(currentTasks);
        } else {
          const groups = new Map();
          for (const task of currentTasks) {
            if (!groups.has(task.type)) groups.set(task.type, []);
            groups.get(task.type).push(task);
          }
          const orderedTypes = [
            ...new Set([
              ...typeOrder.filter((type) => groups.has(type)),
              ...groups.keys(),
            ]),
          ];
          const types =
            mode === "random-ordered"
              ? fisherYatesShuffle(orderedTypes)
              : orderedTypes;
          tasks = types.flatMap((type) => groups.get(type));
        }

        return tasks;
      };
      // Keep ordered sections intact when sorting the exercises within them.
      const sections = [];
      for (const task of currentTasks) {
        if (
          !sections.length ||
          task.blockTitle ||
          task.heading ||
          task.pageBreak
        )
          sections.push([]);
        sections.at(-1).push(task);
      }
      const replacements = new Map();
      const tasks = sections.flatMap((section) => {
        const sorted = arrange(section);
        const first = section[0];
        if (
          sorted[0] !== first &&
          (first.blockTitle || first.heading || first.pageBreak)
        ) {
          for (const task of [sorted[0], first]) {
            const updated = {
              ...task,
              ...(task === first ? layoutOf({}) : layoutOf(first)),
            };
            replacements.set(task, updated);
            builderTaskSolutionOverrides.value.set(
              updated,
              builderIsTaskSolutionVisible(task),
            );
            sorted[sorted.indexOf(task)] = updated;
          }
        }
        return sorted;
      });
      const editingTask = currentTasks[builderEditingIndex.value];
      const replacingTask = currentTasks[builderReplaceIndex.value];
      state.tasks.value = tasks;
      builderEditingIndex.value = editingTask
        ? tasks.indexOf(replacements.get(editingTask) ?? editingTask)
        : null;
      builderReplaceIndex.value = replacingTask
        ? tasks.indexOf(replacements.get(replacingTask) ?? replacingTask)
        : null;
      await nextTick();
      await typesetMathJax();
    };

    const applyTaskOrder = async () => {
      const order = taskOrderDraft.value;
      state.individualTaskTypeOrder.value = [
        ...new Set([...order, ...state.individualTaskTypeOrder.value]),
      ];
      taskOrderDialog.value.close();
      syncShareUrl();
      await reorderTasks("individual", order);
    };

    const builderResortTasks = async () => {
      const mode = state.taskArrangementMode.value;
      if (mode === "individual") {
        openTaskOrderDialog();
        return;
      }

      await reorderTasks(mode);
    };

    const builderStartReplaceTask = (index) => {
      if (
        !Number.isInteger(index) ||
        index < 0 ||
        index >= state.tasks.value.length
      ) {
        return;
      }

      editor.insert = null;
      panel.open = true;
      builderReplaceIndex.value = index;
    };

    const builderCancelReplaceTask = () => {
      builderReplaceIndex.value = null;
    };

    const keepGeometrySpace = (task, previous) => {
      const template = document.createElement("template");
      template.innerHTML = previous.textPrint;
      const space = template.content.lastElementChild;
      if (space?.matches("div.task-answer-space"))
        task.textPrint += space.outerHTML;
    };
    const builderApplyDraftReplacement = async () => {
      const index = builderReplaceIndex.value;
      if (
        !builderDraftTask.value ||
        !Number.isInteger(index) ||
        index < 0 ||
        index >= state.tasks.value.length
      ) {
        return;
      }

      const replacement = {
        ...builderDraftTask.value,
        ...(((builderDraftTask.value.geometry && state.tasks.value[index].geometry) ||
          (builderDraftTask.value.functionConfig && state.tasks.value[index].functionConfig)) && {
            punkte: state.tasks.value[index].punkte,
            zusatzaufgabe: state.tasks.value[index].zusatzaufgabe,
          }),
        ...layoutOf(state.tasks.value[index]),
      };
      if (replacement.geometry && state.tasks.value[index].geometry)
        keepGeometrySpace(replacement, state.tasks.value[index]);
      builderTaskSolutionOverrides.value.set(
        replacement,
        builderIsTaskSolutionVisible(state.tasks.value[index]),
      );
      state.tasks.value.splice(index, 1, replacement);
      if (builderEditingIndex.value === index) builderCancelInlineEdit();
      builderReplaceIndex.value = null;
      if (window.matchMedia("(max-width: 900px)").matches) panel.open = false;

      await nextTick();
      await typesetMathJax();
    };

    const builderDuplicateTask = async (index) => {
      if (
        !Number.isInteger(index) ||
        index < 0 ||
        index >= state.tasks.value.length
      ) {
        return;
      }

      const sourceTask = state.tasks.value[index];
      const duplicate = sourceTask.type
        ? taskGeneration.generateTaskByType(
            sourceTask.type,
            "default",
            builderTaskOptions(),
            index + 1,
          )
        : { ...sourceTask };
      if (!duplicate) {
        return;
      }
      if (sourceTask.zusatzaufgabe) {
        duplicate.zusatzaufgabe = true;
        duplicate.punkte = sourceTask.punkte;
      }

      Object.assign(duplicate, {
        heading: undefined,
        blockTitle: undefined,
        pageBreak: false,
      });
      builderTaskSolutionOverrides.value.set(
        duplicate,
        builderIsTaskSolutionVisible(sourceTask),
      );
      const nextTasks = [...state.tasks.value];
      nextTasks.splice(index + 1, 0, duplicate);
      state.tasks.value = nextTasks;

      if (
        Number.isInteger(builderEditingIndex.value) &&
        builderEditingIndex.value > index
      ) {
        builderEditingIndex.value += 1;
      }
      if (
        Number.isInteger(builderReplaceIndex.value) &&
        builderReplaceIndex.value > index
      ) {
        builderReplaceIndex.value += 1;
      }

      syncTaskCountFromTasks();

      await nextTick();
      await typesetMathJax();
    };

    const builderRerollTask = async (
      index,
      forcedType = null,
      variant = undefined,
    ) => {
      if (
        !Number.isInteger(index) ||
        index < 0 ||
        index >= state.tasks.value.length
      ) {
        return;
      }

      const currentTask = state.tasks.value[index];
      const currentType = forcedType || currentTask?.type;
      if (!currentType && !currentTask.geometry && !currentTask.functionConfig) {
        return;
      }

      const chosen = variant ?? currentTask.builderVariant;
      const replacement =
        currentTask.functionConfig && !forcedType
          ? fnGenerate(currentTask.functionConfig, true)
          : currentTask.geometry && !forcedType
          ? geoGenerate(currentTask.geometry, true)
          : taskGeneration.generateTaskByType(
              currentType,
              "default",
              { ...builderTaskOptions(), variant: chosen || undefined },
              index,
            );
      if (!replacement) {
        if (currentTask.geometry) panel.error = geoError.value;
        return;
      }
      Object.assign(replacement, layoutOf(currentTask), {
        builderVariant: chosen,
        punkte: currentTask.punkte,
      });
      replacement.zusatzaufgabe = currentTask.zusatzaufgabe;
      if (replacement.geometry) keepGeometrySpace(replacement, currentTask);

      builderTaskSolutionOverrides.value.set(
        replacement,
        builderIsTaskSolutionVisible(currentTask),
      );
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
      setSelectedTypes: (types) => {
        state.selectedTypes.value = types;
      },
      onAfterLoad: async () => {
        state.currentView.value = "worksheet-builder";
        state.isSettingsSidebarOpen.value = false;
        builderReplaceIndex.value = null;
        builderCancelInlineEdit();
        builderHandleDragEnd();
      },
    });

    const globalJsonImportHandlers = {
      worksheet: worksheetMode.importWorksheetJSON,
      presentation: presentationMode.importPresentationJSON,
      "worksheet-builder": importBuilderJSON,
      quiz: quizMode.importQuizJSON,
    };

    const handleGlobalJsonDragOver = (event) => {
      if (event.dataTransfer?.types?.includes("Files")) {
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
      }
    };

    const handleGlobalJsonDrop = (event) => {
      const file = event.dataTransfer?.files?.[0];
      if (!file) {
        return;
      }

      event.preventDefault();
      if (
        !file.name.toLowerCase().endsWith(".json") &&
        file.type !== "application/json"
      ) {
        return;
      }

      const importHandler =
        globalJsonImportHandlers[state.currentView.value] ||
        worksheetMode.importWorksheetJSON;
      importHandler(file);
    };

    const exportBuilderJSON = () => {
      const date = new Date().toISOString().slice(0, 10);
      taskGeneration.downloadJSONFile(
        `becker357-arbeitsblatt-${date}.json`,
        taskGeneration.getTaskExportDocument(),
      );
    };

    const builderResetPrompt = () => {
      builderPromptFeedback.value = null;
    };

    watch(() => builderEditTexts.task, builderResetPrompt);

    const builderCopyPrompt = async (field, event) => {
      if (!builderCanCopyPrompt.value) return;

      const button = event.currentTarget;
      const { title, target, instructions, source, tag } =
        builderPrompts[field];
      const prompt = [
        instructions,
        "",
        `Die Antwort wird direkt in das Feld „${target}“ des Aufgabengenerators eingefügt.`,
        builderPromptFormat,
        "",
        source,
        "<" + tag + ">",
        builderEditTexts.task.trim(),
        "</" + tag + ">",
      ].join("\n");
      const feedback = reactive({ field, status: "", text: "" });
      builderPromptFeedback.value = feedback;

      try {
        await navigator.clipboard.writeText(prompt);
      } catch {
        if (!button.isConnected || builderPromptFeedback.value !== feedback)
          return;

        feedback.text = prompt;
        await nextTick();
        const textarea = button
          .closest(".edit-field")
          ?.querySelector('textarea[name="builderPrompt"]');
        if (!textarea) return;
        textarea.focus();
        textarea.select();

        let copied = false;
        try {
          copied = document.execCommand("copy");
        } catch {
          // The selected prompt remains available for manual copying.
        }
        if (!copied) {
          feedback.status =
            "Der Browser hat den Zugriff auf die Zwischenablage verweigert. Kopiere den markierten Prompt aus dem Feld.";
          return;
        }
        feedback.text = "";
        button.focus();
      }

      if (button.isConnected && builderPromptFeedback.value === feedback) {
        feedback.status = title + " in die Zwischenablage kopiert.";
      }
    };

    let editSourcePages;
    const builderBeginInlineEdit = (index) => {
      const task = builderTasks.value[index];
      if (!task) {
        return;
      }

      editSourcePages = state.worksheetA5Pages.value;
      const row = state.taskForSourceFormat(task, editSourcePages);
      const { text, ...space } = splitBuilderTaskMarkup(
        row.textPrint || row.textDisplay || "",
      );
      builderResetPrompt();
      builderEditingIndex.value = builderNewTask.value ? null : index;
      const content = task.type ? { text } : splitBuilderImage(text);
      resetBuilderImage(content.image);
      builderEditTexts.task = content.text;
      builderEditTexts.solution = row.solution || "";
      builderEditPoints.value = task.punkte > 0 ? task.punkte : null;
      builderEditBonus.value = task.zusatzaufgabe === true;
      Object.assign(
        builderEditSpace,
        { kind: "none", height: "2", rows: 5, columns: 12 },
        space,
      );
    };

    const builderStartEmptyTask = async () => {
      if (builderActiveEditIndex.value !== null) return;

      if (window.matchMedia("(max-width: 900px)").matches) panel.open = false;
      builderNewTask.value = {
        type: "",
        textDisplay: "",
        textPrint: "",
        solution: "",
        punkte: 0,
      };
      builderBeginInlineEdit(builderActiveEditIndex.value);
      await nextTick();
      document
        .querySelector('.builder-task-item textarea[name="builderEdit-task"]')
        ?.focus();
    };

    const builderCancelInlineEdit = (render = false) => {
      if (builderNewTask.value) editor.insert = null;
      builderEditingIndex.value = null;
      builderNewTask.value = null;
      builderEditTexts.task = "";
      resetBuilderImage();
      builderEditTexts.solution = "";
      builderEditPoints.value = null;
      builderEditBonus.value = false;
      builderResetPrompt();
      if (render) nextTick(typesetMathJax);
    };

    const builderSaveInlineEdit = async () => {
      const index = builderActiveEditIndex.value;
      const task = builderTasks.value[index];
      if (
        !task ||
        !builderSpaceValid.value ||
        !builderPointsValid.value ||
        builderImage.busy ||
        (builderNewTask.value && !builderEditTexts.task.trim())
      ) {
        return;
      }

      const row = state.taskForSourceFormat(task, editSourcePages);
      const originalText = splitBuilderTaskMarkup(
        row.textPrint || row.textDisplay || "",
      ).text;
      const displayText =
        builderEditTexts.task === originalText
          ? splitBuilderTaskMarkup(row.textDisplay || originalText).text
          : builderEditTexts.task;
      let spaceMarkup = "";
      if (builderEditSpace.kind === "blank") {
        spaceMarkup = `<div class="task-answer-space" style="height: ${builderSpaceHeight.value}cm;"></div>`;
      } else if (builderEditSpace.kind === "grid") {
        spaceMarkup = `<div class="task-answer-space">${htmlUtils.karo(builderEditSpace.rows, builderEditSpace.columns)}</div>`;
      }
      const printText = withBuilderImage(builderEditTexts.task) + spaceMarkup;
      const contentChanged =
        printText !== row.textPrint ||
        builderEditTexts.solution !== row.solution;
      const updatedTask = {
        ...task,
        punkte: builderEditPoints.value ?? 0,
        zusatzaufgabe: builderEditBonus.value,
      };

      if (contentChanged) {
        updatedTask.textDisplay = withBuilderImage(displayText);
        updatedTask.textPrint = printText;
        updatedTask.solution = builderEditTexts.solution;
        delete updatedTask.worksheetCells;
        delete updatedTask.qualityData;
        delete updatedTask.builderVariant;
      }
      if (builderNewTask.value) {
        builderAppendTask(updatedTask);
      } else {
        builderTaskSolutionOverrides.value.set(
          updatedTask,
          builderIsTaskSolutionVisible(task),
        );
        state.tasks.value.splice(index, 1, updatedTask);
      }
      builderCancelInlineEdit();

      await nextTick();
      await typesetMathJax();
    };

    const builderHandleDragStart = (index, event) => {
      builderDragIndex.value = index;
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("application/x-mtg-task", String(index));
    };

    const builderStopDragScroll = () => {
      cancelAnimationFrame(builderDragScrollFrame);
      builderDragScrollFrame = 0;
    };

    const builderScrollDuringDrag = () => {
      const previousY = window.scrollY;
      window.scrollBy({ top: builderDragScrollSpeed, behavior: "instant" });
      builderDragScrollFrame =
        window.scrollY === previousY
          ? 0
          : requestAnimationFrame(builderScrollDuringDrag);
    };

    const builderHandleDragOver = (event) => {
      const toolbar = builderToolbar.value;
      if (builderDragIndex.value === null || !toolbar) return;

      const bounds = toolbar.getBoundingClientRect();
      const sheet = toolbar.parentElement.querySelector(".builder-main");
      const { left, right } = sheet.getBoundingClientRect();
      const { clientX, clientY } = event;
      const bottom = window.innerHeight;
      const edge = Math.min(72, (bottom - bounds.bottom) / 3);
      if (edge <= 0 || clientX < left || clientX >= right) {
        builderStopDragScroll();
        return;
      }

      const upper = Math.max(0, bounds.bottom + edge - clientY);
      const lower = Math.max(0, edge - (bottom - clientY));
      const strength = Math.max(-1, Math.min(1, (lower - upper) / edge));
      if (strength === 0) {
        builderStopDragScroll();
      } else {
        builderDragScrollSpeed =
          Math.sign(strength) * Math.ceil(16 * Math.abs(strength));
        if (!builderDragScrollFrame)
          builderDragScrollFrame = requestAnimationFrame(
            builderScrollDuringDrag,
          );
      }
    };

    const builderHandleDragLeave = (event) => {
      if (
        event.target === document.documentElement ||
        event.clientX <= 0 ||
        event.clientX >= window.innerWidth ||
        event.clientY <= 0 ||
        event.clientY >= window.innerHeight
      ) {
        builderStopDragScroll();
      }
    };

    const builderHandleSidebarResize = (event) => {
      if (!builderIsResizing.value) {
        return;
      }

      event.preventDefault();
      const clientX = event.type.startsWith("touch")
        ? event.touches[0].clientX
        : event.clientX;
      const delta = clientX - builderResizeStartX;
      const minWidth = 320;
      const maxWidth = Math.max(minWidth, Math.floor(window.innerWidth / 2));
      const nextWidth = Math.min(
        Math.max(builderResizeStartWidth + delta, minWidth),
        maxWidth,
      );
      builderSidebarWidth.value = nextWidth;
    };

    const builderStopSidebarResize = () => {
      if (!builderIsResizing.value) {
        return;
      }

      builderIsResizing.value = false;
      window.removeEventListener("mousemove", builderHandleSidebarResize);
      window.removeEventListener("mouseup", builderStopSidebarResize);
      window.removeEventListener("touchmove", builderHandleSidebarResize);
      window.removeEventListener("touchend", builderStopSidebarResize);
    };

    const builderStartSidebarResize = (event) => {
      builderIsResizing.value = true;
      builderResizeStartX = event.clientX;
      builderResizeStartWidth = builderSidebarWidth.value;

      window.addEventListener("mousemove", builderHandleSidebarResize);
      window.addEventListener("mouseup", builderStopSidebarResize);
      window.addEventListener("touchmove", builderHandleSidebarResize, {
        passive: false,
      });
      window.addEventListener("touchend", builderStopSidebarResize);
    };

    const builderStartSidebarResizeTouch = (event) => {
      if (!event.touches || !event.touches[0]) {
        return;
      }

      builderIsResizing.value = true;
      builderResizeStartX = event.touches[0].clientX;
      builderResizeStartWidth = builderSidebarWidth.value;

      window.addEventListener("mousemove", builderHandleSidebarResize);
      window.addEventListener("mouseup", builderStopSidebarResize);
      window.addEventListener("touchmove", builderHandleSidebarResize, {
        passive: false,
      });
      window.addEventListener("touchend", builderStopSidebarResize);
    };

    const builderHandleDrop = async (targetIndex) => {
      const sourceIndex = builderDragIndex.value;
      builderHandleDragEnd();
      if (
        !Number.isInteger(sourceIndex) ||
        !Number.isInteger(targetIndex) ||
        sourceIndex === targetIndex
      ) {
        return;
      }

      const nextTasks = [...state.tasks.value];
      const [movedTask] = nextTasks.splice(sourceIndex, 1);
      nextTasks.splice(targetIndex, 0, movedTask);
      state.tasks.value = nextTasks;

      if (builderEditingIndex.value === sourceIndex) {
        builderEditingIndex.value = targetIndex;
      } else if (Number.isInteger(builderEditingIndex.value)) {
        if (
          sourceIndex < builderEditingIndex.value &&
          targetIndex >= builderEditingIndex.value
        ) {
          builderEditingIndex.value -= 1;
        } else if (
          sourceIndex > builderEditingIndex.value &&
          targetIndex <= builderEditingIndex.value
        ) {
          builderEditingIndex.value += 1;
        }
      }

      if (builderReplaceIndex.value === sourceIndex) {
        builderReplaceIndex.value = targetIndex;
      } else if (Number.isInteger(builderReplaceIndex.value)) {
        if (
          sourceIndex < builderReplaceIndex.value &&
          targetIndex >= builderReplaceIndex.value
        ) {
          builderReplaceIndex.value -= 1;
        } else if (
          sourceIndex > builderReplaceIndex.value &&
          targetIndex <= builderReplaceIndex.value
        ) {
          builderReplaceIndex.value += 1;
        }
      }

      await nextTick();
      await typesetMathJax();
    };

    const builderHandleDragEnd = () => {
      builderDragIndex.value = null;
      builderStopDragScroll();
    };

    const navigation = window.MTGNavigationModule.createNavigationModule({
      state,
      nextTick,
      typesetMathJax,
    });

    const getActiveSelectedTypesRef = () =>
      state.currentView.value === "quiz"
        ? state.quizSelectedTypes
        : state.selectedTypes;

    const getActiveTaskWeightsRef = () =>
      state.currentView.value === "quiz"
        ? state.quizTaskWeights
        : state.taskWeights;

    const selectAllTypes = () => {
      const selectedTypesRef = getActiveSelectedTypesRef();
      const bulkTypes = activeVisibleTypeKeys.value.filter(
        (type) => !stories[type],
      );
      const selectedStoryTypes = selectedTypesRef.value.filter(
        (type) => stories[type],
      );
      const allSelected =
        bulkTypes.length + selectedStoryTypes.length ===
          selectedTypesRef.value.length &&
        bulkTypes.every((type) => selectedTypesRef.value.includes(type));

      const nextTypes = allSelected
        ? selectedStoryTypes
        : [...bulkTypes, ...selectedStoryTypes];
      if (allSelected && selectedTypesRef === state.selectedTypes)
        resetDeselectedVariants(nextTypes);
      selectedTypesRef.value = nextTypes;
    };

    const randomizeTypeSelection = () => {
      if (!window.MTGRandomSelection) {
        window.alert(
          "Die Zufallsauswahl-Konfiguration konnte nicht geladen werden.",
        );
        return false;
      }

      if (randomSelectionOptions.value.length === 0) {
        return false;
      }

      const classTypes = activeVisibleTypeKeys.value;
      const selectedTypesRef = getActiveSelectedTypesRef();
      const taskWeightsRef = getActiveTaskWeightsRef();
      const result = window.MTGRandomSelection.select({
        mode: getRandomSelectionMode(),
        grade: selectedGrade.value,
        selection: randomSelectionKey.value,
        availableTypes: classTypes,
      });
      if (!result) {
        window.alert(
          "Die Zufallsauswahl-Konfiguration konnte nicht geladen werden.",
        );
        return false;
      }
      if (state.currentView.value !== "quiz") {
        state.weights.value = true;
      }
      if (result.taskCount !== null) {
        state.taskCount.value = result.taskCount;
      }
      selectedTypesRef.value = result.selectedTypes;
      classTypes.forEach((type) => {
        taskWeightsRef.value[type] = result.weights[type] ?? 1;
      });
      return true;
    };

    const closeRandomSelectionMenu = () => {
      randomSelectionMenuOpen.value = false;
    };

    const chooseRandomSelection = (key) => {
      randomSelectionKey.value = key;
      closeRandomSelectionMenu();
      randomizeTypeSelection();
    };

    const toggleRandomSelectionMenu = () => {
      const options = randomSelectionOptions.value;
      if (options.length === 0) {
        closeRandomSelectionMenu();
        return;
      }
      if (options.length === 1) {
        chooseRandomSelection(options[0].key);
        return;
      }
      if (randomSelectionMenuOpen.value) {
        closeRandomSelectionMenu();
        return;
      }
      if (!options.some((option) => option.key === randomSelectionKey.value)) {
        randomSelectionKey.value = options[0].key;
      }
      randomSelectionMenuOpen.value = true;
    };

    const handleDocumentClick = (event) => {
      if (!event.target.closest(".random-selection-menu")) {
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
      if (state.currentView.value === "worksheet") {
        await worksheetMode.generateWorksheet();
        return;
      }

      if (state.currentView.value === "worksheet-builder") {
        await nextTick();
        await typesetMathJax();
        return;
      }

      if (state.currentView.value === "presentation") {
        await presentationMode.generateAll();
        return;
      }

      if (state.currentView.value === "quiz") {
        await quizMode.generateQuiz();
      }
    };

    const getShareableView = (view) => (view === "quiz" ? "worksheet" : view);
    const viewToHash = {
      presentation: "p",
      "worksheet-builder": "b",
      quiz: "q",
    };
    const hashToView = {
      p: "presentation",
      b: "worksheet-builder",
      q: "worksheet",
      presentation: "presentation",
      "worksheet-builder": "worksheet-builder",
      quiz: "worksheet",
      worksheet: "worksheet",
      home: "worksheet",
    };

    const getViewFromUrl = () => {
      const url = new URL(window.location.href);
      const queryView = url.searchParams.get("view");
      const hashView = url.hash.replace(/^#/, "");
      const candidate = queryView || hashView;
      const mapped = hashToView[candidate];
      if (!mapped) return "worksheet";
      return mapped;
    };

    const initializeViewFromUrl = async () => {
      const initialView = getViewFromUrl();
      if (initialView !== "worksheet" && initialView !== "home") {
        suppressHistorySync = true;
        try {
          await navigation.switchView(initialView);
          await generateFromSharedUrl(initialView);
        } finally {
          suppressHistorySync = false;
        }
        return;
      }

      await navigation.switchView("worksheet");
      await generateFromSharedUrl("worksheet");
    };

    const generateFromSharedUrl = async (view) => {
      if (state.selectedTypes.value.length === 0) {
        return;
      }

      if (view === "worksheet") {
        await worksheetMode.generateWorksheet();
        return;
      }

      if (view === "presentation") {
        await presentationMode.generateAll();
      }
    };

    const syncUrlWithView = (view) => {
      if (suppressHistorySync) {
        return;
      }

      const url = new URL(window.location.href);
      if (
        ["http:", "https:"].includes(url.protocol) &&
        url.pathname.endsWith("/index.html")
      ) {
        url.pathname = url.pathname.slice(0, -"index.html".length);
      }

      const hash = viewToHash[view];
      url.searchParams.delete("view");

      if (hash) {
        url.hash = hash;
      } else {
        url.hash = "";
      }

      const nextUrl = `${url.pathname}${url.search}${url.hash}`;
      const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;

      if (nextUrl === currentUrl) {
        return;
      }

      window.history.pushState({}, "", url);
    };

    let suppressHistorySync = true;

    watch(
      () => state.currentView.value,
      async (view) => {
        if (taskOrderDialog.value?.open) taskOrderDialog.value.close();
        syncUrlWithView(view);
        document.body.dataset.view = view;

        if (isQuizEnabled && view === "quiz") {
          if (
            state.quizSelectedTypes.value.length === 0 &&
            state.selectedTypes.value.length > 0
          ) {
            state.quizSelectedTypes.value = state.selectedTypes.value.filter(
              (type) => quizVisibleTypeKeys.value.includes(type),
            );
          }
        }

        if (view !== "worksheet-builder") {
          editor.preview = false;
          editor.insert = null;
          editor.search = false;
          builderReplaceIndex.value = null;
          builderCancelInlineEdit();
          builderHandleDragEnd();
        }

        await nextTick();
        await typesetMathJax();
      },
      { immediate: true },
    );

    watch([state.worksheetA5Pages, state.worksheetGroupByType], async () => {
      syncShareUrl();
      if (
        state.currentView.value !== "worksheet-builder" &&
        !state.hasGeneratedTasks.value
      ) {
        return;
      }

      await nextTick();
      await typesetMathJax();
    });

    watch(state.worksheetGrading, syncShareUrl);
    watch(() => state.taskArrangementMode.value, syncShareUrl);
    watch(taskVariants, syncShareUrl);

    const onWorksheetArrangementChange = async (event) => {
      const mode = event.target.value;
      if (mode !== "individual") {
        await reorderTasks(mode);
      }
    };

    watch(
      () => state.worksheetTitle.value,
      () => {
        syncShareUrl();
      },
    );

    watch(
      () => state.presentationColumns.value,
      async () => {
        syncShareUrl();
        if (
          state.currentView.value !== "presentation" ||
          !state.hasGeneratedTasks.value
        ) {
          return;
        }

        await nextTick();
        await typesetMathJax();
      },
    );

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
      if (
        !config ||
        typeof config !== "object" ||
        (!config.generator && !config.default)
      ) {
        throw new Error(
          "MTG: Zufallsauswahl-Konfiguration fehlt oder ist ungültig.",
        );
      }
      randomSelectionConfig.value = config;
    };

    const printWorksheet = () => {
      window.print();
    };

    onMounted(async () => {
      window.addEventListener("keydown", shortcuts);
      window.addEventListener("message", resizeCollection);
      await loadRandomSelectionConfig();
      await initializeViewFromUrl();
      suppressHistorySync = false;
      syncUrlWithView(state.currentView.value);
      updatePresentationHeaderVisibility();
      window.addEventListener("popstate", applyViewFromUrl);
      window.addEventListener("dragover", handleGlobalJsonDragOver);
      window.addEventListener("dragenter", builderHandleDragOver);
      window.addEventListener("dragover", builderHandleDragOver);
      window.addEventListener("dragleave", builderHandleDragLeave);
      window.addEventListener("drop", handleGlobalJsonDrop);
      window.addEventListener("scroll", updatePresentationHeaderVisibility, {
        passive: true,
      });
      window.addEventListener("resize", updatePresentationHeaderVisibility);
      document.addEventListener("click", handleDocumentClick);
    });

    onBeforeUnmount(() => {
      window.removeEventListener("keydown", shortcuts);
      window.removeEventListener("message", resizeCollection);
      window.removeEventListener("popstate", applyViewFromUrl);
      window.removeEventListener("dragover", handleGlobalJsonDragOver);
      window.removeEventListener("dragenter", builderHandleDragOver);
      window.removeEventListener("dragover", builderHandleDragOver);
      window.removeEventListener("dragleave", builderHandleDragLeave);
      builderHandleDragEnd();
      window.removeEventListener("drop", handleGlobalJsonDrop);
      window.removeEventListener("scroll", updatePresentationHeaderVisibility);
      window.removeEventListener("resize", updatePresentationHeaderVisibility);
      document.removeEventListener("click", handleDocumentClick);
    });

    return {
      ...state,
      presentationHeaderVisible,
      worksheetHeaderVisible,
      viewTabs,
      collectionGrade,
      collectionFrame,
      selectedGrade,
      gradeOptions,
      visibleTypeEntries,
      activeVisibleTypeKeys,
      settingsTypeSections,
      storyEntries,
      storyMulti,
      changeStoryMode,
      variantChoices,
      taskVariants,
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
      // triangleBuilder,
      // solidBuilder,
      // solidMaterials: MTGSolidSolver.stoffe,
      // dynamicBuilderEntries,
      // addUnifiedTriangleBuilderTask,
      // addSolidBuilderTask,
      generateRandomWorksheet,
      refreshCurrentView,
      openViewDropdown,
      onModuleSelect,
      geo,
      functions, fnForm, fnOptions, fnSelectedGoals, fnResetType, fnSource, fnVisible, fnPreview, fnEdit, fnError,
      geoForm,
      geoSpec,
      geoVisible,
      geoSelect,
      geoError,
      geoPreview,
      geoEdit,
      geoDialog,
      geoZoom,
      geoEnlarge,
      geoLabelEvents,
      geoSetSize,
      builderDraftTask,
      builderDraftType,
      builderDraftMarkup,
      builderReplaceIndex,
      builderReplaceTargetLabel,
      builderShowPreviewSolution,
      builderIsTaskSolutionVisible,
      builderAllSolutionsVisible,
      builderToolbar,
      builderDisplayMode,
      builderQuizMode,
      builderDragIndex,
      builderActiveEditIndex,
      builderNewTask,
      builderTasks,
      builderEditTexts,
      builderImage,
      loadBuilderImage,
      resetBuilderImage,
      builderPrompts,
      builderPromptFeedback,
      builderCanCopyPrompt,
      builderCopyPrompt,
      builderEditSpace,
      builderEditPoints,
      builderEditBonus,
      builderPointsValid,
      builderSpaceValid,
      builderInsertEditorMarkup,
      getBuilderTaskMarkup,
      builderGenerateTaskPreview,
      builderTogglePreviewSolution,
      builderToggleTaskSolutions,
      builderToggleTaskSolution,
      builderToggleDisplayMode,
      builderAddDraftTask,
      builderStartEmptyTask,
      builderRemoveTask,
      builderClearTasks,
      builderResortTasks,
      canResortTasks,
      onWorksheetArrangementChange,
      taskOrderDialog,
      taskOrderDraft,
      taskOrderDragIndex,
      moveTaskOrderType,
      startTaskOrderDrag,
      dropTaskOrderType,
      applyTaskOrder,
      builderStartReplaceTask,
      builderCancelReplaceTask,
      builderApplyDraftReplacement,
      editor,
      blockAt,
      moveBlock,
      editLayout,
      foldedRows,
      toggleBlock,
      goToPage,
      insertBefore,
      findings,
      runReport,
      jumpTo,
      searchHits,
      findRow,
      showPreview,
      rowsForPrint,
      panel,
      builderGroups,
      builderStories,
      builderTaskPoints,
      builderTotals,
      changeHistory,
      bulkChange,
      builderDuplicateTask,
      builderRerollTask,
      builderBeginInlineEdit,
      builderCancelInlineEdit,
      builderSaveInlineEdit,
      builderHandleDragStart,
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
      togglePresentationFullWindow:
        presentationMode.togglePresentationFullWindow,
      exportJSON: presentationMode.exportJSON,
      openPresentationImportDialog:
        presentationMode.openPresentationImportDialog,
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
      typeLabels,
    };
  },
}).mount("#app");
