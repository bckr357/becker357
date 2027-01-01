function useLiveQuiz({
  grade,
  selectedTypes,
  taskVariants,
  variantChoices,
  loggedInProfile,
  showConfetti,
}) {
  const params = new URLSearchParams(location.search);
  const teacher = params.get("liveTeacher");
  const screen = teacher && params.has("screen");
  const live = reactive({
    teacher,
    screen,
    setup: false,
    game: null,
    state: null,
    score: null,
    joined: false,
    busy: false,
    error: "",
    input: "",
    saved: "",
    help: null,
    helped: false,
    sequence: "random",
    board: "top",
    anonymous: false,
    double: false,
    connected: false,
  });
  const card = ref(null);
  const types = window.MTGTaskTypes;
  const label = (t) =>
    types.definitions[t]?.quizLabel ?? types.definitions[t]?.label ?? t;
  const uid = () =>
    crypto.randomUUID?.() ||
    Date.now() + "-" + Math.random().toString(36).slice(2);
  let api,
    student,
    unsubscribe = [],
    roundSubscriptions = [],
    sessionKey,
    lastResult;
  const clear = (list) => list.splice(0).forEach((stop) => stop());
  const fail = (e) => {
    live.error = e.message || String(e);
  };
  const render = async () => {
    await nextTick();
    await window.MathJax?.startup?.promise;
    if (card.value?.isConnected)
      await window.MathJax?.typesetPromise?.([card.value])?.catch(fail);
  };
  watch(
    [
      () => live.state?.phase,
      () => live.state?.round,
      () => live.game?.showSolution,
      () => live.help,
    ],
    render,
  );
  const run = async (fn) => {
    if (live.busy || !live.connected) return;
    live.busy = true;
    live.error = "";
    try {
      await fn();
    } catch (e) {
      fail(e);
    } finally {
      live.busy = false;
    }
  };
  function connect() {
    const { claims, profile } = window.MTGPresence.getCurrentSession();
    const classId = teacher || profile?.classId;

    if (!classId || claims?.role !== (teacher ? "teacher" : "student")) return;
    if (!teacher && (!profile.active || claims.classId !== classId)) return;
    const key = classId + "/" + claims.studentId;
    if (key === sessionKey) return;
    disconnect();
    sessionKey = key;
    student = claims.studentId;
    api = window.MTGPresence.liveClass(classId);
    unsubscribe.push(api.connected((value) => (live.connected = value)));
    if (teacher) {
      unsubscribe.push(
        api.listen(
          "",
          (game) => {
            live.game = game;
            live.state = game?.state;
            live.setup = !screen && !game;
          },
          fail,
        ),
      );
    } else {
      unsubscribe.push(
        api.listen(
          "state",
          (state) => {
            if (state?.id !== live.state?.id) {
              clear(roundSubscriptions);
              live.joined = false;
              live.score = null;
              if (state && state.phase !== "ended") {
                roundSubscriptions.push(
                  api.listen(
                    "members/" + state.id + "/" + student,
                    (name) => {
                      live.joined = !!name;
                    },
                    fail,
                  ),
                );
                roundSubscriptions.push(
                  api.listen(
                    "scores/" + student,
                    (score) => {
                      live.score = score;
                      if (
                        score?.correct &&
                        score.round !== lastResult &&
                        live.state?.round === score.round
                      ) {
                        lastResult = score.round;
                        nextTick(() => {
                          if (live.joined) showConfetti(card.value);
                        });
                      }
                    },
                    fail,
                  ),
                );
              }
            }
            live.state = state;
          },
          fail,
        ),
      );
    }
  }
  function disconnect() {
    clear(unsubscribe);
    clear(roundSubscriptions);
    sessionKey = null;
    live.game = live.state = live.score = null;
    live.input = live.saved = live.error = "";
    lastResult = null;
    live.joined = live.connected = live.setup = false;
  }
  if (teacher) {
    const key = types.quizGradeKey(params.get("level"));
    grade.value = key === "grundschule" ? "GS" : Number(key?.slice(6)) || 10;
    let stopAuth;
    const init = () => {
      stopAuth = window.MTGPresence.onAuthChanged((session) => {
        if (session?.claims?.role === "teacher") {
          live.error = "";
          connect();
        } else {
          disconnect();
          live.error = "Bitte im Lehrer-Dashboard anmelden.";
        }
      });
    };
    onBeforeUnmount(() => {
      window.removeEventListener("mtg-presence-ready", init);
      stopAuth?.();
    });
    if (window.MTGPresence) init();
    else window.addEventListener("mtg-presence-ready", init, { once: true });
  } else
    watch(loggedInProfile, (profile) => (profile ? connect() : disconnect()));
  onBeforeUnmount(disconnect);
  const entry = () => "entries/" + live.state.round + "/" + student;
  watch(
    [() => live.state?.round, () => live.state?.phase, () => live.joined],
    (_, prev, cleanup) => {
      live.help = null;
      live.error = "";
      if (prev?.[0] !== live.state?.round) {
        live.input = live.saved = "";
        live.helped = false;
        live.double = false;
      }
      if (!teacher && live.joined && live.state?.phase === "open") {
        cleanup(
          api.listen(
            entry(),
            (value) => {
              if (live.input === live.saved) live.input = value?.input || "";
              live.saved = value?.input || "";
              live.helped = !!value?.helped;
            },
            fail,
          ),
        );
      }
    },
  );
  const join = () =>
    run(() =>
      api.write(
        "members/" + live.state.id + "/" + student,
        loggedInProfile.value.displayName || student,
      ),
    );
  const submit = () =>
    run(async () => {
      if (!live.input.trim() || live.state.phase !== "open") return;
      if (live.input.length > 512) throw Error("Die Antwort ist zu lang.");
      await api.write(entry() + "/input", live.input.trim());
    });
  const help = () =>
    run(async () => {
      if (live.state.phase !== "open") return;
      if (live.help) {
        live.help = null;
        return;
      }
      const round = live.state.round;
      await api.write(entry() + "/helped", true);
      const hint = await api.read("hints/" + round);
      if (live.state?.phase === "open" && round === live.state.round)
        live.help = hint;
    });
  // Each command applies to one specific revision. Firebase retries on concurrent student writes.
  async function change(fn) {
    const revision = live.state?.revision;
    const changed = await api.change((game) => {
      if (game?.state?.revision !== revision) return;
      const next = fn(game);
      if (next) next.state.revision = uid();
      return next;
    });
    if (!changed)
      throw Error("Der Quizstand hat sich geändert. Bitte erneut prüfen.");
  }
  function start() {
    return run(() => {
      const config = {
        grade: grade.value,
        types: [...selectedTypes.value],
        random: live.sequence === "random",
        variants: Object.fromEntries(
          selectedTypes.value
            .filter((t) => variantChoices[t])
            .map((t) => [t, [...taskVariants[t]]]),
        ),
        board: live.board,
        anonymous: live.anonymous,
      };
      return change((game) => {
        if (game && game.state.phase !== "ended") return;
        return {
          config,
          queue: LiveScoring.schedule(config.types, config.random),
          state: { id: uid(), phase: "waiting" },
        };
      });
    });
  }
  function open() {
    return run(async () => {
      const { config, queue } = live.game;
      const type = queue[0];
      const chosen = config.variants?.[type];
      const variant =
        chosen?.length < Object.keys(variantChoices[type] || {}).length
          ? pick(chosen)
          : undefined;
      const task = createTask(type, config.grade, { mode: "quiz", variant });
      if (task.answer == null) throw Error("Keine prüfbare Antwort erzeugt.");
      const round = uid();
      const factor = live.double ? 2 : 1;
      await change((game) => {
        if (!["waiting", "board"].includes(game.state.phase)) return;
        game.queue.shift();
        if (!game.queue.length)
          game.queue = LiveScoring.schedule(config.types, config.random);
        game.showSolution = false;
        game.task = {
          type,
          text: task.textDisplay,
          solution: task.solution,
          answer: JSON.stringify(task.answer),
        };
        game.hints = task.help ? { [round]: task.help } : null;
        Object.assign(game.state, {
          round,
          phase: "open",
          factor,
          mode: task.answer.kind || "advanced",
          choices: task.answer.choices ?? null,
          fractionPicker: task.answer.picker ?? null,
          help: !!task.help,
        });
        return game;
      });
    });
  }
  const phase = (next) =>
    change((game) => {
      game.state.phase = next;
      return game;
    });
  function evaluate() {
    return run(async () => {
      if (live.state.phase === "open") await phase("locked");
      await change((game) =>
        LiveScoring.evaluate(game, quizAutoGrading.isCorrect, quizAutoGrading.isPartial),
      );
    });
  }
  function discard() {
    if (confirm("Aufgabe ohne Wertung verwerfen?"))
      run(() =>
        change((game) => {
          delete game.entries;
          delete game.hints;
          delete game.task;
          delete game.state.round;
          game.state.phase = "board";
          return game;
        }),
      );
  }
  function end() {
    if (confirm("Quiz beenden? Eine noch offene Aufgabe wird nicht gewertet."))
      run(() =>
        change((game) => {
          delete game.entries;
          delete game.hints;
          delete game.task;
          if (["open", "locked"].includes(game.state.phase))
            delete game.state.round;
          game.state.phase = "ended";
          return game;
        }),
      );
  }
  const rows = computed(() =>
    live.game ? LiveScoring.standings(live.game) : [],
  );
  const history = computed(() =>
    Object.values(live.game?.history || {}).sort((a, b) => a.index - b.index),
  );
  const visible = computed(() =>
    !screen
      ? rows.value
      : rows.value.filter(
          (row) =>
            live.game.config.board === "all" ||
            (live.game.config.board === "top" && row.rank <= 5),
        ),
  );
  const count = computed(
    () =>
      Object.values(live.game?.entries?.[live.state?.round] || {}).filter(
        (e) => e.input,
      ).length,
  );
  function summary(item) {
    const all = Object.values(item?.details || {});
    const right = all.filter((a) => a.correct).length;
    const missing = all.filter((a) => !a.input).length;
    return (
      right +
      " richtig · " +
      (all.length - right - missing) +
      " falsch · " +
      missing +
      " offen" +
      (all.length ? " · " + Math.round((right * 100) / all.length) + " %" : "")
    );
  }
  const toggleSolution = () =>
    run(() =>
      change((game) => {
        if (game.state.phase !== "result") return;
        game.showSolution = !game.showSolution;
        return game;
      }),
    );
  const project = () =>
    window.open(
      location.pathname +
        "?liveTeacher=" +
        encodeURIComponent(teacher) +
        "&screen=1",
      "_blank",
      "noopener",
    );
  const fullscreen = () =>
    document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen();
  return {
    live,
    liveCard: card,
    liveRows: rows,
    liveVisible: visible,
    liveHistory: history,
    liveCount: count,
    liveActions: {
      toggleSolution,
      start,
      open,
      evaluate,
      board: () => run(() => phase("board")),
      end,
      discard,
      join,
      submit,
      help,
      project,
      fullscreen,
      label,
      summary,
    },
  };
}
