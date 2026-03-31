(() => {
  const form = document.getElementById("checkin-form");
  const resetBtn = document.getElementById("reset-btn");
  const plan = document.getElementById("plan");
  const planSubtitle = document.getElementById("plan-subtitle");
  const safetyBlock = document.getElementById("safety-block");

  const breathInstructions = document.getElementById("breath-instructions");
  const phaseText = document.getElementById("phase-text");
  const orb = document.getElementById("orb");
  const elapsedEl = document.getElementById("elapsed");
  const progressEl = document.getElementById("progress");

  const startBtn = document.getElementById("start-btn");
  const pauseBtn = document.getElementById("pause-btn");
  const resetBreathBtn = document.getElementById("reset-breath-btn");

  const tinyActionsIntro = document.getElementById("tiny-actions-intro");
  const tinyActionsList = document.getElementById("tiny-actions");

  const regionSelect = document.getElementById("region-select");
  const countrySelect = document.getElementById("country-select");

  const extraSubtitle = document.getElementById("extra-subtitle");
  const extraLoopText = document.getElementById("extra-loop-text");
  const extraMiniSteps = document.getElementById("extra-mini-steps");
  const extraFunGoal = document.getElementById("extra-fun-goal");
  const extraAfterText = document.getElementById("extra-after-text");

  const errorEl = document.getElementById("form-error");

  const state = {
    answers: null,
    breath: null,
  };

  const SINGLE_KEYS = [
    "anxiety",
    "panic",
    "mood",
    "energy",
    "safety",
    "next",
    "body",
    "breathfeel",
    "loop",
    "moodmix",
    "barrier",
    "fun",
    "after",
  ];
  const MULTI_KEYS = ["doable"];

  const LOCATION_CONFIG = {
    na: {
      label: "North America",
      countries: [
        { code: "us", name: "United States", emergency: "911" },
        { code: "ca", name: "Canada", emergency: "911" },
      ],
    },
    eu: {
      label: "Europe",
      countries: [
        { code: "gb", name: "United Kingdom", emergency: "999" },
        { code: "ie", name: "Ireland", emergency: "112" },
        { code: "de", name: "Germany", emergency: "112" },
        { code: "fr", name: "France", emergency: "112" },
        { code: "es", name: "Spain", emergency: "112" },
        { code: "it", name: "Italy", emergency: "112" },
        { code: "nl", name: "Netherlands", emergency: "112" },
        { code: "se", name: "Sweden", emergency: "112" },
        { code: "no", name: "Norway", emergency: "112" },
        { code: "ch", name: "Switzerland", emergency: "112" },
      ],
    },
    oce: {
      label: "Oceania",
      countries: [
        { code: "au", name: "Australia", emergency: "000" },
        { code: "nz", name: "New Zealand", emergency: "111" },
      ],
    },
    asia: {
      label: "Asia",
      countries: [{ code: "in", name: "India", emergency: "112" }],
    },
    af: {
      label: "Africa",
      countries: [
        { code: "ke", name: "Kenya", emergency: "999" },
        { code: "za", name: "South Africa", emergency: "112" },
      ],
    },
    other: {
      label: "Other / Not sure",
      countries: [],
    },
  };

  function flattenLocationCountries() {
    const out = {};
    for (const regionKey of Object.keys(LOCATION_CONFIG)) {
      const region = LOCATION_CONFIG[regionKey];
      for (const c of region.countries) out[c.code] = c;
    }
    return out;
  }

  const LOCATION_BY_COUNTRY_CODE = flattenLocationCountries();

  function sanitizeTelNumber(tel) {
    // Keep tel numbers safe for `tel:` by stripping unexpected characters.
    return String(tel).replace(/[^0-9+]/g, "");
  }

  function sanitizeUrl(url) {
    return String(url).replaceAll('"', "").replaceAll("'", "");
  }

  function getFinderUrl(countryCode) {
    if (!countryCode) return "https://findahelpline.com/";
    return `https://findahelpline.com/${countryCode}`;
  }

  function getEmergencyNumber(countryCode) {
    const c = LOCATION_BY_COUNTRY_CODE[countryCode];
    return c ? c.emergency : null;
  }

  function populateCountrySelect(regionKey) {
    if (!countrySelect) return;
    countrySelect.innerHTML = `<option value="">Select a country</option>`;

    if (!regionKey || !LOCATION_CONFIG[regionKey]) {
      countrySelect.disabled = true;
      return;
    }

    const countries = LOCATION_CONFIG[regionKey].countries || [];
    if (!countries.length) {
      countrySelect.disabled = false;
      countrySelect.innerHTML = `<option value="">Not sure / use finder without country</option>`;
      return;
    }

    countrySelect.disabled = false;
    for (const c of countries) {
      const opt = document.createElement("option");
      opt.value = c.code;
      opt.textContent = c.name;
      countrySelect.appendChild(opt);
    }
  }

  // Initialize the region/country dropdowns (optional UI).
  if (regionSelect) {
    populateCountrySelect(regionSelect.value);
    regionSelect.addEventListener("change", () => {
      populateCountrySelect(regionSelect.value);
    });
  }

  function formatSeconds(totalSeconds) {
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  }

  function setChoicePressed(container, q, v) {
    const all = container.querySelectorAll(`[data-q="${q}"]`);
    for (const btn of all) {
      const isPressed = btn.getAttribute("data-v") === String(v);
      btn.setAttribute("aria-pressed", isPressed ? "true" : "false");
      btn.classList.toggle("pressed", isPressed);
    }
  }

  function getSelectedValue(q) {
    const btn = document.querySelector(`.choice[data-q="${q}"][aria-pressed="true"]`);
    if (!btn) return null;
    return Number(btn.getAttribute("data-v"));
  }

  function getSelectedValues(q) {
    const btns = document.querySelectorAll(`.choice[data-q="${q}"][aria-pressed="true"]`);
    const vals = [];
    for (const btn of btns) vals.push(Number(btn.getAttribute("data-v")));
    return vals;
  }

  function ensureAriaPressed() {
    // Initialize all buttons to aria-pressed="false"
    const buttons = document.querySelectorAll(".choice[data-q]");
    for (const btn of buttons) {
      btn.setAttribute("aria-pressed", "false");
      btn.classList.remove("pressed");
    }
  }

  function validateAnswers(answers) {
    for (const q of SINGLE_KEYS) {
      if (!Number.isFinite(answers[q])) return false;
    }
    // Doable: 1-2 picks.
    if (!Array.isArray(answers.doable)) return false;
    if (answers.doable.length < 1 || answers.doable.length > 2) return false;
    return true;
  }

  function choiceLabelFromValue(map, v) {
    if (v == null) return "";
    return map[v] ?? "";
  }

  function buildExtraRoutineCard(answers) {
    const bodyV = answers.body;
    const breathfeelV = answers.breathfeel;
    const loopV = answers.loop;
    const moodmixV = answers.moodmix;
    const doableVs = answers.doable;
    const barrierV = answers.barrier;
    const funV = answers.fun;
    const afterV = answers.after;

    const bodyLine = choiceLabelFromValue(
      {
        1: "racing heart",
        2: "shaky/trembling",
        3: "nausea/gut drop",
        4: "tense muscles/headache",
        5: "mental thoughts only",
      },
      bodyV
    );

    const breathLine = choiceLabelFromValue(
      {
        1: "shallow breathing",
        2: "fast breathing",
        3: "stuck breathing",
        4: "normal-ish breathing",
      },
      breathfeelV
    );

    const loopLine = choiceLabelFromValue(
      {
        1: "“what if something bad happens?”",
        2: "self-criticism/guilt",
        3: "hopeless “what’s the point?”",
        4: "overwhelm / too many thoughts",
        5: "other / not sure",
      },
      loopV
    );

    const moodLine = choiceLabelFromValue(
      {
        1: "anxious",
        2: "sad/depressed",
        3: "both anxious + sad",
      },
      moodmixV
    );

    extraSubtitle.textContent = `Made for a hard moment: ${bodyLine} + ${breathLine} (${moodLine}).`;

    // Hopeless thoughts helper.
    if (loopV === 3) {
      extraLoopText.innerHTML = `The “hopeless” thought says <strong>“What’s the point?”</strong>.<br/>Try this instead: <strong>“This is a heavy thought, not a fact. I can take one small supportive step: ____.”</strong>`;
    } else if (loopV === 1) {
      extraLoopText.innerHTML = `Your loop is <strong>“What if something bad happens?”</strong>.<br/>Try this: <strong>“Right now is scary, but I don’t have to solve the future. I can do one small calm step: ____.”</strong>`;
    } else if (loopV === 2) {
      extraLoopText.innerHTML = `Your loop is <strong>self-criticism/guilt</strong>.<br/>Try this: <strong>“I’m not a machine. I can be kind to myself and do one tiny supportive action: ____.”</strong>`;
    } else if (loopV === 4) {
      extraLoopText.innerHTML = `Your loop is <strong>overwhelm</strong>.<br/>Try this: <strong>“Too many thoughts. I’ll shrink it down to one next breath and one next step: ____.”</strong>`;
    } else {
      extraLoopText.innerHTML = `Your loop is <strong>hard to pin down</strong>.<br/>Try this: <strong>“This is a tough moment. I can do one tiny caring thing for myself: ____.”</strong>`;
    }

    const doableStepMap = {
      1: "Sit or stand. Roll shoulders once. Then gently stretch your neck side-to-side (10 seconds each).",
      2: "Sip water (3 small sips) and swallow slowly.",
      3: "Change the scene: dim lights or open a window for 30 seconds.",
      4: "Face splash or quick shower (20-30 seconds). If that’s too much, just splash your face for 10 seconds.",
      5: "Put on calm music (or reduce noise) and stay still for 2 minutes.",
      6: "Write 1 sentence: “Right now I feel ____. I need ____.” Keep it short (just one line).",
    };

    const barrierSuffix = {
      1: "Low energy mode: do a 10-second version if needed.",
      2: "Low focus mode: set a 60-second timer and stop when it ends.",
      3: "Not alone mode: keep it quiet (body-based step + soft breath).",
      4: "Restless mode: add a tiny wiggle/walk for 30 seconds between breaths.",
      5: "No special barrier: just pick the easiest option and go.",
    };

    extraMiniSteps.innerHTML = "";
    const chosenSteps = doableVs.length ? doableVs : [1];
    for (const dv of chosenSteps) {
      const li = document.createElement("li");
      const base = doableStepMap[dv] || "Do one tiny step.";
      const suffix = barrierSuffix[barrierV] ? ` ${barrierSuffix[barrierV]}` : "";
      li.textContent = base + suffix;
      extraMiniSteps.appendChild(li);
    }

    // Fun goal
    if (funV === 1) {
      extraFunGoal.textContent = "Super simple mission: just finish the next 3 full exhales (no perfection).";
    } else if (funV === 2) {
      extraFunGoal.textContent = "Game mode: each full exhale = 1 point. Aim for 20 points.";
    } else {
      extraFunGoal.textContent =
        "Story mode: imagine each exhale is turning the volume down on worries. Keep going until the timer ends.";
    }

    // After preference
    if (afterV === 1) {
      extraAfterText.textContent = "After: take one slow breath and notice 1 body thing that feels slightly softer.";
    } else if (afterV === 2) {
      extraAfterText.textContent =
        "After: give yourself one kind sentence (example: “This is hard, and I’m taking care of myself anyway.”)";
    } else if (afterV === 3) {
      extraAfterText.textContent = "After: pick one tiny 2-minute task (water, tidying one surface, or preparing your next step).";
    } else {
      extraAfterText.textContent = "After: focus on intensity only. Did the spike reduce even a little? If yes, that counts.";
    }
  }

  function buildPlan(answers) {
    // Safety first.
    const atRisk = answers.safety === 2;
    const intrusive = answers.safety === 1;

    // Breathing style:
    // exhale is longer when panic/anxiety is higher or breathing feels "stuck".
    let inhaleSec = 4;
    let exhaleSec = 6;

    if (answers.panic >= 2 || answers.anxiety >= 2) exhaleSec = 7;
    if (answers.anxiety === 3) exhaleSec = 8;

    // Extra questions tuning:
    // - stuck breathing: smaller inhale + longer exhale
    // - racing heart: longer exhale helps "cool down" the body
    if (answers.breathfeel === 3) {
      inhaleSec = Math.min(inhaleSec, 3);
      exhaleSec = Math.max(exhaleSec, 8);
    }
    if (answers.breathfeel === 1) {
      inhaleSec = Math.min(inhaleSec, 3);
      exhaleSec = Math.max(exhaleSec, 7);
    }
    if (answers.breathfeel === 2) {
      inhaleSec = Math.min(inhaleSec, 4);
      exhaleSec = Math.max(exhaleSec, 8);
    }
    if (answers.body === 1) exhaleSec = Math.max(exhaleSec, 8);
    if (answers.body === 4) exhaleSec = Math.max(exhaleSec, 7);

    // Total breathing time: aim for 8 minutes, leaving ~2 minutes for tiny actions.
    const totalBreathingSec = 8 * 60;

    const locationCountryCode = answers.countryCode || "";
    const finderUrl = getFinderUrl(locationCountryCode);
    const emergencyNumber = getEmergencyNumber(locationCountryCode);

    const safetyText = atRisk
      ? `You said you feel at risk right now. This moment matters. If you are in immediate danger, call emergency services now. If you can, reach out to someone you trust.`
      : intrusive
        ? `You selected “not sure / intrusive thoughts.” If these thoughts feel intense or you might feel unsafe, seek immediate support from someone nearby or a crisis line.`
        : "";

    const subtitle = atRisk
      ? "Safety + calming, one step at a time."
      : answers.mood >= 2
        ? "Gentle reset for a heavy day."
        : answers.anxiety >= 2 || answers.panic >= 2
          ? "Lower the spike: slow breaths + tiny grounding."
          : "A quick tune-up for your nervous system.";

    // Breathing instructions text.
    let breathText = `Do ${inhaleSec}s in (gently), then ${exhaleSec}s out (slow). Keep it gentle. Your only job is to follow the cues.`;
    if (answers.breathfeel === 3) {
      breathText = `No deep breaths needed. Try a "sip inhale" (~${inhaleSec}s), then a long exhale (~${exhaleSec}s). Let the exhale do the calming.`;
    }
    if (answers.body === 1) {
      breathText += " On the exhale, imagine you're slowly cooling down a hot drink.";
    }
    breathInstructions.textContent = breathText;

    // Tiny actions suggestions based on mood/energy.
    const actions = [];
    if (answers.energy === 3 || answers.energy === 1) {
      actions.push("Drink a few sips of water (or any non-caffeinated drink).");
      actions.push("Stretch for 20-30 seconds: shoulders + neck, slowly.");
    } else if (answers.energy === 2) {
      actions.push("Dim the lights for 2 minutes and soften your posture.");
      actions.push("Take 5 slow breaths, then stop (no pressure to “fix” everything).");
    } else {
      actions.push("Grab one small win: tidy one item or prep your next step.");
      actions.push("Do 10 slow heel raises or a short stand-and-roll stretch.");
    }

    if (answers.mood >= 2) {
      actions.push("Kind thought (30 seconds): “This is hard, and I’m still here.”");
    } else {
      actions.push("Confidence cue: “One calm breath is progress.”");
    }

    // If panic is frequent, make grounding action slightly more emphasized.
    if (answers.panic >= 2) {
      actions.push("If you feel a spike: look around and name 3 things you can see.");
    }

    // Render UI.
    planSubtitle.textContent = subtitle;

    if (safetyText) {
      safetyBlock.classList.remove("hidden");

      const finderHtml = `<a class="ghost" href="${sanitizeUrl(
        finderUrl
      )}" target="_blank" rel="noreferrer noopener">Find a crisis line</a>`;

      const callHtml =
        atRisk && emergencyNumber
          ? `<a class="primary" href="tel:${sanitizeTelNumber(
            emergencyNumber
          )}">Call emergency services (${escapeHtml(String(emergencyNumber))})</a>`
          : "";

      const actionsHtml = `<div class="callout-actions">${callHtml}${finderHtml}</div>`;

      safetyBlock.innerHTML = `<strong>Safety note</strong><div style="height:8px"></div><div class="muted">${escapeHtml(
        safetyText
      )}</div>${actionsHtml}
<div class="muted" style="margin-top:10px;font-size:12px;line-height:1.45">
  Choose your region/country so the crisis-line link points to the right place. Nothing is saved—refresh clears everything.
</div>`;
    } else {
      safetyBlock.classList.add("hidden");
      safetyBlock.textContent = "";
    }

    tinyActionsIntro.textContent = "Choose 1-2 and you’re done.";
    tinyActionsList.innerHTML = "";
    for (const a of actions.slice(0, 4)) {
      const li = document.createElement("li");
      li.textContent = a;
      tinyActionsList.appendChild(li);
    }

    buildExtraRoutineCard(answers);

    state.breath = {
      inhaleSec,
      exhaleSec,
      totalBreathingSec,
      phase: "idle",
      startAtMs: 0,
      elapsedBeforePauseSec: 0,
      lastTickMs: 0,
      intervalId: null,
      cycleIndex: 0,
    };

    // Prepare breathing UI state.
    phaseText.textContent = "Press start";
    orb.style.transform = "scale(0.85)";
    elapsedEl.textContent = formatSeconds(0);
    progressEl.style.width = "0%";
    startBtn.disabled = false;
    pauseBtn.disabled = true;
    resetBreathBtn.disabled = true;
  }

  function escapeHtml(str) {
    // Minimal escaping for our static safety strings.
    return String(str)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function setBreathPhase(phase) {
    state.breath.phase = phase;
    if (phase === "inhale") {
      phaseText.textContent = "Inhale (slowly)";
      orb.style.transform = "scale(1.06)";
    } else if (phase === "exhale") {
      phaseText.textContent = "Exhale (longer)";
      orb.style.transform = "scale(0.92)";
    } else {
      phaseText.textContent = "Press start";
      orb.style.transform = "scale(0.85)";
    }
  }

  function tickBreathing() {
    const b = state.breath;
    if (!b || !b.intervalId) return;

    const now = Date.now();
    const elapsedSec = b.elapsedBeforePauseSec + (now - b.startAtMs) / 1000;
    const clampedElapsedSec = Math.max(0, Math.min(elapsedSec, b.totalBreathingSec));
    elapsedEl.textContent = formatSeconds(Math.floor(clampedElapsedSec));

    const pct = (clampedElapsedSec / b.totalBreathingSec) * 100;
    progressEl.style.width = `${Math.min(100, pct)}%`;

    if (clampedElapsedSec >= b.totalBreathingSec) {
      // Finish.
      stopBreathing();
      phaseText.textContent = "Nice work. Breathe normally now.";
      orb.style.transform = "scale(1.02)";
      pauseBtn.disabled = true;
      resetBreathBtn.disabled = false;
      return;
    }

    // Determine phase based on cycle timing.
    const cycleSec = b.inhaleSec + b.exhaleSec;
    const inCycle = clampedElapsedSec % cycleSec;
    if (inCycle < b.inhaleSec) {
      setBreathPhase("inhale");
    } else {
      setBreathPhase("exhale");
    }
  }

  function startBreathing() {
    const b = state.breath;
    if (!b) return;
    if (b.intervalId) return;

    b.phase = "running";
    b.startAtMs = Date.now();
    b.lastTickMs = b.startAtMs;
    b.intervalId = setInterval(tickBreathing, 250);

    startBtn.disabled = true;
    pauseBtn.disabled = false;
    resetBreathBtn.disabled = false;

    tickBreathing();
  }

  function pauseBreathing() {
    const b = state.breath;
    if (!b || !b.intervalId) return;

    const now = Date.now();
    const elapsedSec = b.elapsedBeforePauseSec + (now - b.startAtMs) / 1000;
    b.elapsedBeforePauseSec = Math.max(0, elapsedSec);

    stopBreathing(false);
    pauseBtn.disabled = true;
    startBtn.disabled = false;
  }

  function stopBreathing(final = true) {
    const b = state.breath;
    if (!b) return;
    if (b.intervalId) {
      clearInterval(b.intervalId);
      b.intervalId = null;
    }
    if (final) {
      // Keep elapsedBeforePauseSec for UI, but don't force it.
    }
  }

  function resetBreathingUI() {
    stopBreathing(false);
    const b = state.breath;
    if (!b) return;

    b.elapsedBeforePauseSec = 0;
    b.startAtMs = 0;
    b.phase = "idle";
    phaseText.textContent = "Press start";
    orb.style.transform = "scale(0.85)";
    elapsedEl.textContent = formatSeconds(0);
    progressEl.style.width = "0%";

    startBtn.disabled = false;
    pauseBtn.disabled = true;
    resetBreathBtn.disabled = true;
  }

  // Wire up choice buttons.
  ensureAriaPressed();
  document.querySelectorAll(".choice[data-q]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const q = btn.getAttribute("data-q");
      const v = btn.getAttribute("data-v");

      const multiGroup = btn.closest('[data-multi="true"]');
      if (multiGroup && q === "doable") {
        const currentlyPressed = btn.getAttribute("aria-pressed") === "true";
        if (currentlyPressed) {
          btn.setAttribute("aria-pressed", "false");
          btn.classList.remove("pressed");
          errorEl.textContent = "";
          return;
        }

        const selectedCount = multiGroup.querySelectorAll(
          `.choice[data-q="${q}"][aria-pressed="true"]`
        ).length;
        if (selectedCount >= 2) {
          errorEl.textContent = "For #11, please select up to 2 options.";
          return;
        }

        btn.setAttribute("aria-pressed", "true");
        btn.classList.add("pressed");
        errorEl.textContent = "";
        return;
      }

      const container = btn.closest(".field") || document;
      setChoicePressed(container, q, v);
      errorEl.textContent = "";
    });
  });

  // Support keyboard selection (optional but simple).
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      form.requestSubmit?.();
    }
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    errorEl.textContent = "";

    const answers = {
      anxiety: getSelectedValue("anxiety"),
      panic: getSelectedValue("panic"),
      mood: getSelectedValue("mood"),
      energy: getSelectedValue("energy"),
      safety: getSelectedValue("safety"),
      next: getSelectedValue("next"),
      body: getSelectedValue("body"),
      breathfeel: getSelectedValue("breathfeel"),
      loop: getSelectedValue("loop"),
      moodmix: getSelectedValue("moodmix"),
      doable: getSelectedValues("doable"),
      barrier: getSelectedValue("barrier"),
      fun: getSelectedValue("fun"),
      after: getSelectedValue("after"),
      locationRegion: regionSelect ? regionSelect.value : "",
      countryCode: countrySelect ? countrySelect.value : "",
    };

    if (!validateAnswers(answers)) {
      errorEl.textContent = "Please answer all questions (and pick 1-2 for #11).";
      return;
    }

    state.answers = answers;
    buildPlan(answers);
    plan.classList.remove("hidden");
    plan.classList.add("show");
    // Scroll into view for convenience.
    plan.scrollIntoView({ behavior: "smooth", block: "start" });

    // Start with breathing paused (user hits start when ready).
    resetBreathingUI();
  });

  resetBtn.addEventListener("click", () => {
    errorEl.textContent = "";
    state.answers = null;
    plan.classList.add("hidden");

    // Clear aria-pressed
    document.querySelectorAll(".choice[data-q]").forEach((btn) => {
      btn.setAttribute("aria-pressed", "false");
      btn.classList.remove("pressed");
    });

    // Reset breathing UI too.
    resetBreathingUI();
    safetyBlock.classList.add("hidden");
    safetyBlock.textContent = "";
    tinyActionsList.innerHTML = "";
    extraSubtitle.textContent = "";
    extraLoopText.textContent = "";
    extraMiniSteps.innerHTML = "";
    extraFunGoal.textContent = "";
    extraAfterText.textContent = "";
    phaseText.textContent = "Press start";

    if (regionSelect) {
      regionSelect.value = "";
    }
    populateCountrySelect(regionSelect ? regionSelect.value : "");
  });

  startBtn.addEventListener("click", startBreathing);
  pauseBtn.addEventListener("click", pauseBreathing);
  resetBreathBtn.addEventListener("click", resetBreathingUI);
})();

