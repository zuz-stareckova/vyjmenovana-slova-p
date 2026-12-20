/* ==========================================================================
   PIRÁTSKÁ VÝPRAVA ZA POKLADEM – Hlavní hra (4. třída) + Lehčí verze (3. třída)
   ========================================================================== */

const GOOGLE_SHEET_URL =
  "https://script.google.com/macros/s/AKfycbwBwg2CtPxFq96PVshc6WKBbjFENt6ezbLDys1ENKrdLiVdunr5YVYDbZRTkGBXigHnFA/exec";

const stationCodes = { 1: "7", 2: "2", 3: "9", 4: "5", 5: "3" };
const FINAL_CODE = "72953";

const state = {
  playerName: "Plavčík",
  classCode: "",
  mode: "standard", // 'standard' | 'easy'
  completed: { 1: false, 2: false, 3: false, 4: false, 5: false },
  currentStation: 0,
  currentHint:
    "Klikni na některý z 5 přístavů na mapě ostrova. Za každý splněný úkol získáš číslici kódu k truhle pokladů!",
  hasAttemptedCurrent: false,
  soundOn: false,
  startTime: null,
  mistakes: 0,
  mistakesByStation: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  mistakeDetails: [],
  hintsUsed: 0,
  hintsByStation: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
};

function getModeLabel(mode) {
  return mode === "easy" ? "3. třída (Lehčí)" : "4. třída (Plná)";
}

/* === POČÍTADLO PŘEHRÁNÍ === */
function loadTotalPlays() {
  if (!GOOGLE_SHEET_URL) return;
  fetch(`${GOOGLE_SHEET_URL}?action=stats`)
    .then((r) => r.json())
    .then((data) => {
      const el = document.getElementById("hub-total-plays");
      if (el && data && data.ok) {
        el.textContent = `⚓ Celkem plaveb: ${data.totalPlays}`;
      }
    })
    .catch(() => {});
}

function trackGamePlay(modeName) {
  const storageKey = "pirati_p_play_count";
  const currentCount = Number(localStorage.getItem(storageKey) || "0") + 1;
  localStorage.setItem(storageKey, String(currentCount));

  if (!GOOGLE_SHEET_URL) return;
  fetch(GOOGLE_SHEET_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      event: "start_game",
      date: new Date().toISOString(),
      name: state.playerName,
      code: state.classCode,
      modeLabel: getModeLabel(modeName),
    }),
  }).catch(() => {});
}

function getElapsedFormatted() {
  if (!state.startTime) return "0:00";
  const totalSec = Math.max(
    0,
    Math.floor((Date.now() - state.startTime) / 1000),
  );
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/* === ZVUKY === */
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
function playTone(freq, type = "sine", duration = 0.18) {
  if (!state.soundOn) return;
  if (audioCtx.state === "suspended") audioCtx.resume();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(
    0.001,
    audioCtx.currentTime + duration,
  );
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}
function playSuccess() {
  playTone(523.25, "triangle", 0.14);
  setTimeout(() => playTone(659.25, "triangle", 0.14), 120);
  setTimeout(() => playTone(783.99, "triangle", 0.25), 240);
}
function playError() {
  playTone(190, "sawtooth", 0.25);
}
function toggleSound() {
  state.soundOn = !state.soundOn;
  const btn = document.getElementById("btn-sound");
  if (btn) btn.textContent = state.soundOn ? "🔊" : "🔇";
}

function recordMistake(stationId, stationName, detail) {
  state.mistakes++;
  if (stationId >= 1 && stationId <= 5) {
    state.mistakesByStation[stationId] =
      (state.mistakesByStation[stationId] || 0) + 1;
  }
  const entry = `${stationName}: ${detail}`;
  if (!state.mistakeDetails.includes(entry)) state.mistakeDetails.push(entry);
}

/* === PŘIHLÁŠENÍ KÓDEM === */
async function verifyCodeAndOpenHub() {
  const nameInput = document.getElementById("player-name").value.trim();
  const codeInput = document
    .getElementById("class-code")
    .value.trim()
    .toUpperCase();
  const errEl = document.getElementById("login-error");

  if (!codeInput) {
    if (errEl) {
      errEl.textContent = "Zadej prosím přístupový kód od paní učitelky.";
      errEl.classList.remove("hidden");
    }
    return;
  }

  if (errEl) {
    errEl.textContent = "Ověřuji kód na lodi...";
    errEl.classList.remove("hidden");
  }

  try {
    const res = await fetch(
      `${GOOGLE_SHEET_URL}?action=check&code=${encodeURIComponent(codeInput)}`,
    );
    const data = await res.json();

    if (!data.valid) {
      if (errEl) {
        errEl.textContent =
          data.message || "Neplatný přístupový kód. Zkontroluj překlepy.";
        errEl.classList.remove("hidden");
      }
      return;
    }

    if (errEl) errEl.classList.add("hidden");
    state.playerName = nameInput || data.name || "Plavčík";
    state.classCode = codeInput;

    sessionStorage.setItem(
      "pirati_p_auth",
      JSON.stringify({
        playerName: state.playerName,
        classCode: state.classCode,
      }),
    );

    openHubScreen();
  } catch (err) {
    if (errEl) {
      errEl.textContent =
        "Nepodařilo se spojit se serverem pro ověření kódu. Zkus to prosím znovu.";
      errEl.classList.remove("hidden");
    }
  }
}

function openHubScreen() {
  document.getElementById("screen-login").classList.add("hidden");
  document.getElementById("screen-map").classList.add("hidden");
  document.getElementById("screen-station").classList.add("hidden");
  document.getElementById("screen-victory").classList.add("hidden");
  document.getElementById("top-bar").classList.add("hidden");
  document.getElementById("guide-widget")?.classList.add("hidden");
  document.getElementById("hub-floating-btn")?.classList.add("hidden");

  const hubBadge = document.getElementById("hub-user-badge");
  if (hubBadge)
    hubBadge.textContent = `⚓ ${state.playerName} • Kód: ${state.classCode}`;

  document.getElementById("screen-hub").classList.remove("hidden");
  loadTotalPlays();
}

function logoutToLogin() {
  sessionStorage.removeItem("pirati_p_auth");
  document.getElementById("screen-hub").classList.add("hidden");
  document.getElementById("screen-login").classList.remove("hidden");
}

function resetGameProgress() {
  state.completed = { 1: false, 2: false, 3: false, 4: false, 5: false };
  state.currentStation = 0;
  state.startTime = Date.now();
  state.mistakes = 0;
  state.mistakesByStation = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  state.mistakeDetails = [];
  state.hintsUsed = 0;
  state.hintsByStation = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

  for (let i = 1; i <= 5; i++) {
    const pin = document.getElementById(`pin-${i}`);
    if (pin) {
      pin.classList.remove("done");
      pin.querySelector(".pin-check")?.classList.add("hidden");
    }
    const digitEl = document.getElementById(`digit-${i}`);
    if (digitEl) {
      digitEl.textContent = "?";
      digitEl.classList.remove("unlocked");
    }
  }
  const chestPin = document.getElementById("pin-chest");
  if (chestPin) {
    chestPin.classList.add("locked");
    chestPin.classList.remove("ready");
  }
}

function launchEscapeGame(mode = "standard") {
  state.mode = mode;
  resetGameProgress();
  trackGamePlay(mode);

  const badge = document.getElementById("player-badge");
  if (badge) {
    badge.textContent = `${state.playerName} (${mode === "easy" ? "3. tř." : "4. tř."})`;
  }
  const soundBtn = document.getElementById("btn-sound");
  if (soundBtn) soundBtn.textContent = state.soundOn ? "🔊" : "🔇";

  document.getElementById("screen-hub").classList.add("hidden");
  document.getElementById("top-bar").classList.remove("hidden");
  document.getElementById("hub-floating-btn")?.classList.remove("hidden");

  showMap();
  playSuccess();
}

function confirmLeaveGame() {
  document.getElementById("modal-leave-game")?.classList.remove("hidden");
}
function closeLeaveModal() {
  document.getElementById("modal-leave-game")?.classList.add("hidden");
}
function goToHubNow() {
  closeLeaveModal();
  resetGameProgress();
  openHubScreen();
}

/* === MAPA A STANOVIŠTĚ === */
function showMap() {
  state.currentStation = 0;
  state.hasAttemptedCurrent = true;
  state.currentHint =
    "Klikni na některý z 5 přístavů na mapě ostrova. Za každý splněný úkol se ti nahoře odemkne jedna číslice kódu k truhle pokladů!";
  document.getElementById("screen-station").classList.add("hidden");
  document.getElementById("screen-victory").classList.add("hidden");
  document.getElementById("screen-map").classList.remove("hidden");
  document.getElementById("guide-widget")?.classList.remove("hidden");
  document.getElementById("guide-bubble")?.classList.add("hidden");
  document.getElementById("btn-back-map")?.classList.add("invisible-slot");

  let count = 0;
  for (let i = 1; i <= 5; i++) {
    const pin = document.getElementById(`pin-${i}`);
    const digitEl = document.getElementById(`digit-${i}`);
    if (state.completed[i]) {
      count++;
      if (pin) {
        pin.classList.add("done");
        pin.querySelector(".pin-check")?.classList.remove("hidden");
      }
      if (digitEl) {
        digitEl.textContent = stationCodes[i];
        digitEl.classList.add("unlocked");
      }
    }
  }

  const chestPin = document.getElementById("pin-chest");
  const chestLabel = document.getElementById("chest-label");
  if (count === 5) {
    chestPin?.classList.remove("locked");
    chestPin?.classList.add("ready");
    if (chestLabel) chestLabel.textContent = "🔓 Odemknout poklad! (5/5)";
    state.currentHint =
      "Kráá! Máš všech 5 číslic kódu (7-2-9-5-3). Klikni na truhlu pokladů a odemkni ji!";
  } else {
    if (chestLabel) chestLabel.textContent = `🔒 Truhla pokladů (${count}/5)`;
  }
}

function completeStation(id) {
  state.completed[id] = true;
  const digitEl = document.getElementById(`digit-${id}`);
  if (digitEl) {
    digitEl.textContent = stationCodes[id];
    digitEl.classList.add("unlocked");
  }
  playSuccess();

  const box = document.getElementById("station-feedback");
  if (!box) return;
  box.innerHTML = `
    <div>🎉 Skvělá trefa! Získal jsi číslici <strong>${stationCodes[id]}</strong> do kódu k truhle pokladů!</div>
    <button class="btn-primary" style="margin-top: 10px;" onclick="showMap()">Zpět na mapu ostrova ⛵</button>
  `;
  box.className = "feedback-box ok";
  box.classList.remove("hidden");
}

function showFeedback(text, isOk) {
  const box = document.getElementById("station-feedback");
  if (!box) return;
  box.textContent = text;
  box.className = "feedback-box " + (isOk ? "ok" : "err");
  box.classList.remove("hidden");
}

const stationConfigs = {
  1: {
    title: "1. Pirátská děla v přístavu",
    desc: "Namiř pirátské dělo a tref plachtu se slovem, které správně patří do věty!",
    bg: "images/stanoviste-1.jpg",
  },
  2: {
    title: "2. Lodní podpalubí se sudy",
    desc: "Roztřiď zásoby ze sudů! Přetáhni kartičky do správných lodních sudů nebo je hoď přes palubu.",
    bg: "images/stanoviste-2.jpg",
  },
  3: {
    title: "3. Plavba úžinou nebezpečných útesů",
    desc: "Kormidluj loď správným směrem! Vyber pravopisně bezchybnou větu a vyhni se útesům.",
    bg: "images/stanoviste-3.jpg",
  },
  4: {
    title: "4. Lodní deník kapitána Pyska",
    desc: "Najdi všechny pravopisné chyby v lodním deníku, klikni na ně a oprav je!",
    bg: "images/stanoviste-4.jpg",
  },
  5: {
    title: "5. Pirátské přesmyčky z láhve",
    desc: "Klikáním na písmena poskládej správně vyjmenované nebo příbuzné slovo po P!",
    bg: "images/stanoviste-5.jpg",
  },
};

function openStation(id) {
  const guideWidget = document.getElementById("guide-widget");
  if (guideWidget) {
    if (id === 2) guideWidget.classList.add("hidden");
    else guideWidget.classList.remove("hidden");
  }
  document.getElementById("guide-bubble")?.classList.add("hidden");
  document.getElementById("btn-back-map")?.classList.remove("invisible-slot");

  state.currentStation = id;
  state.hasAttemptedCurrent = false;
  const cfg = stationConfigs[id];
  if (!cfg) return;

  document.getElementById("screen-map").classList.add("hidden");
  document.getElementById("screen-station").classList.remove("hidden");
  document.getElementById("station-feedback").classList.add("hidden");
  document.getElementById("station-title").textContent = cfg.title;
  document.getElementById("station-desc").textContent = cfg.desc;
  document.getElementById("station-bg").style.backgroundImage =
    `url('${cfg.bg}')`;

  const body = document.getElementById("station-body");
  body.innerHTML = "";
  if (id === 1) renderCannon(body);
  if (id === 2) renderBarrels(body);
  if (id === 3) renderVoyage(body);
  if (id === 4) renderLogbook(body);
  if (id === 5) renderCiphers(body);
}

/* === 1. PIRÁTSKÁ DĚLA (8 lehčí / 15 plná) === */
function renderCannon(container) {
  const allQuestions = [
    {
      sentence: "Na slunném palouku se vyhříval beznohý ještěr ___.",
      options: ["slepýš", "slepíš"],
      correct: "slepýš",
      hint: "„Slepýš“ (beznohý ještěr podobný hadovi) je vyjmenované slovo po P → tvrdé Ý.",
    },
    {
      sentence: "Když roztrženou mapu opatrně ___, můžeme vyplout.",
      options: ["slepýš", "slepíš"],
      correct: "slepíš",
      hint: "„Slepíš“ (od slovesa slepit) není vyjmenované slovo po P → měkké Í.",
    },
    {
      sentence: "Pilné včely létají z květu na květ, aby mohly stromy ___.",
      options: ["opylovat", "opilovat"],
      correct: "opylovat",
      hint: "„Opylovat“ (přenášet květový pyl) souvisí se slovem PYL → tvrdé Y.",
    },
    {
      sentence: "Kovář musel ostrý okraj kotvy pečlivě ___ pilníkem.",
      options: ["opylovat", "opilovat"],
      correct: "opilovat",
      hint: "„Opilovat“ (upravit pilníkem) není vyjmenované slovo → měkké I.",
    },
    {
      sentence: "Na květině ulpěl jemný žlutý květový ___.",
      options: ["pyl", "pil"],
      correct: "pyl",
      hint: "„Pyl“ je vyjmenované slovo po P → tvrdé Y.",
    },
    {
      sentence: "Po dlouhé hlídce měl plavčík žízeň, a tak ___ čerstvou vodu.",
      options: ["pyl", "pil"],
      correct: "pil",
      hint: "„Pil“ (od slovesa pít) není vyjmenované slovo po P → měkké I.",
    },
    {
      sentence: "V podpalubí ležel těžký plátěný ___ plný zlaťáků.",
      options: ["pytel", "pitel"],
      correct: "pytel",
      hint: "„Pytel“ je vyjmenované slovo po P → tvrdé Y.",
    },
    {
      sentence: "Zrádný pirát musel za své činy spravedlivě ___.",
      options: ["pykat", "píkat"],
      correct: "pykat",
      hint: "„Pykat“ (nést trest za chybu) je vyjmenované slovo po P → tvrdé Y.",
    },
    {
      sentence:
        "Děti hrály v přístavu na schovávanou a Honzík šel ___ ke stěžni.",
      options: ["pykat", "píkat"],
      correct: "píkat",
      hint: "„Píkat“ (počítat při hře na schovávanou) se píše s měkkým Í.",
    },
    {
      sentence: "Kapitán byl na svou rychlou plachetnici velice ___.",
      options: ["pyšný", "píšný"],
      correct: "pyšný",
      hint: "„Pyšný“ (od slova PÝCHA) je vyjmenované slovo po P → tvrdé Y.",
    },
    {
      sentence: "Au, ten ostrý trn kaktusu opravdu nepříjemně ___!",
      options: ["pýchá", "píchá"],
      correct: "píchá",
      hint: "„Píchá“ (bodá jako jehla) není vyjmenované slovo → měkké Í.",
    },
    {
      sentence: "Na pobřeží ostrova rostl odolný a plevelný ___.",
      options: ["pýr", "pír"],
      correct: "pýr",
      hint: "„Pýr“ (vytrvalý plevel) je vyjmenované slovo po P → tvrdé Ý.",
    },
    {
      sentence: "Z papouškova křídla vypadlo jedno barevné ___.",
      options: ["pýrko", "pírko"],
      correct: "pírko",
      hint: "„Pírko“ (od peří) není vyjmenované slovo po P → měkké Í.",
    },
    {
      sentence: "Na břehu hlasitě štěbetala malá žlutá ___.",
      options: ["pýpata", "pípata"],
      correct: "pípata",
      hint: "„Pípata“ (od pípat) nejsou vyjmenované slovo → měkké Í.",
    },
    {
      sentence: "Jelen je lesní ___ s tvrdými kopyty.",
      options: ["sudokopytník", "sudokopitník"],
      correct: "sudokopytník",
      hint: "„Sudokopytník“ souvisí s vyjmenovaným slovem KOPYTO → tvrdé Y.",
    },
  ];
  const questions =
    state.mode === "easy" ? allQuestions.slice(0, 8) : allQuestions;
  let idx = 0;
  let answered = false;

  function draw() {
    const q = questions[idx];
    state.currentHint = q.hint;
    state.hasAttemptedCurrent = false; // papoušek poradí až po pokusu
    answered = false;

    container.innerHTML = `
      <div class="cannon-arena">
        <div class="cannon-sentence-card">
          <div class="step-counter">Výstřel ${idx + 1} z ${questions.length}</div>
          <div id="cannon-sentence-text">${q.sentence}</div>
        </div>
        <div class="targets-row">
          ${q.options
            .map(
              (opt) => `
            <button class="ship-target-btn" data-val="${opt}">
              <span class="target-sail">⛵</span>
              <span class="target-word">${opt}</span>
              <span class="target-sub">💥 Vystřelit na plachtu</span>
            </button>`,
            )
            .join("")}
        </div>
        <div class="cannon-deck" id="cannon-deck-status">💣 Pirátské dělo nabito • Vyber správný cíl!</div>
        <div id="cannon-next-wrap" style="text-align:center; margin-top: 12px;" class="hidden"></div>
      </div>`;

    container.querySelectorAll(".ship-target-btn").forEach((btn) => {
      btn.onclick = () => {
        if (answered) return;

        if (btn.dataset.val === q.correct) {
          answered = true;
          playSuccess();

          // Doplní správné slovo přímo do věty a zvýrazní ho
          const filledSentence = q.sentence.replace(
            "___",
            `<span class="cannon-filled-word">${q.correct}</span>`,
          );
          const textEl = document.getElementById("cannon-sentence-text");
          if (textEl) textEl.innerHTML = filledSentence;

          // Zvýrazní správnou plachtu a zablokuje obě tlačítka
          container.querySelectorAll(".ship-target-btn").forEach((b) => {
            b.disabled = true;
            if (b.dataset.val === q.correct) b.classList.add("ans-correct");
          });

          const deckEl = document.getElementById("cannon-deck-status");
          if (deckEl)
            deckEl.textContent = "🎯 Přímý zásah! Přečti si celou větu:";

          showFeedback(`✅ Správně! ${q.hint}`, true);

          if (idx + 1 < questions.length) {
            const nextWrap = document.getElementById("cannon-next-wrap");
            if (nextWrap) {
              nextWrap.classList.remove("hidden");
              nextWrap.innerHTML = `<button class="btn-primary" id="btn-cannon-next">Další výstřel (${idx + 2}/${questions.length}) ➡</button>`;
              document.getElementById("btn-cannon-next").onclick = () => {
                idx++;
                document
                  .getElementById("station-feedback")
                  ?.classList.add("hidden");
                draw();
              };
            }
          } else {
            completeStation(1);
          }
        } else {
          state.hasAttemptedCurrent = true;
          recordMistake(
            1,
            "1. Pirátská děla",
            `ve větě „${q.sentence}“ patří slovo „${q.correct}“`,
          );
          playError();
          btn.classList.add("ans-wrong");
          setTimeout(() => btn.classList.remove("ans-wrong"), 500);
          showFeedback(
            "Dělová koule minula cíl! Zkus druhou plachtu (nebo klikni na papouška Pepu).",
            false,
          );
        }
      };
    });
  }
  draw();
}

/* === 2. LODNÍ PODPALUBÍ (lehčí: 10 kartiček / 5 sudů / 2 chytáky) === */
function renderBarrels(container) {
  const easyRounds = [
    {
      title: "Lehčí verze: 5 sudů + 2 chytáky přes palubu",
      chests: [
        { id: "PYSCHA", title: "1. PÝCHA", items: [] },
        { id: "PYTEL", title: "2. PYTEL", items: [] },
        { id: "NETOPYR", title: "3. NETOPÝR", items: [] },
        { id: "SLEPYS", title: "4. SLEPÝŠ", items: [] },
        { id: "KOPYTO", title: "5. KOPYTO", items: [] },
      ],
      words: [
        { text: "pyšný", target: "PYSCHA" },
        { text: "přepych", target: "PYSCHA" },
        { text: "pytlík", target: "PYTEL" },
        { text: "pytlák", target: "PYTEL" },
        { text: "netopýří", target: "NETOPYR" },
        { text: "slepýšek", target: "SLEPYS" },
        { text: "kopýtko", target: "KOPYTO" },
        { text: "sudokopytník", target: "KOPYTO" },
        { text: "písek", target: "TRAP" },
        { text: "pírko", target: "TRAP" },
      ],
    },
  ];
  const standardRounds = [
    {
      title: "1. část: První pětice vyjmenovaných slov po P",
      chests: [
        { id: "PYSCHA", title: "1. PÝCHA", items: [] },
        { id: "PYTEL", title: "2. PYTEL", items: [] },
        { id: "PYSK", title: "3. PYSK", items: [] },
        { id: "NETOPYR", title: "4. NETOPÝR", items: [] },
        { id: "SLEPYS", title: "5. SLEPÝŠ", items: [] },
      ],
      words: [
        { text: "pyšný", target: "PYSCHA" },
        { text: "přepych", target: "PYSCHA" },
        { text: "pytlík", target: "PYTEL" },
        { text: "pytlák", target: "PYTEL" },
        { text: "ptakopysk", target: "PYSK" },
        { text: "pyskatý", target: "PYSK" },
        { text: "netopýří", target: "NETOPYR" },
        { text: "netopýrek", target: "NETOPYR" },
        { text: "slepýší", target: "SLEPYS" },
        { text: "slepýšek", target: "SLEPYS" },
        { text: "píchat", target: "TRAP" },
        { text: "pískat", target: "TRAP" },
        { text: "slepíš", target: "TRAP" },
        { text: "pírko", target: "TRAP" },
      ],
    },
    {
      title: "2. část: Druhá pětice slov po P",
      chests: [
        { id: "PYL", title: "1. PYL", items: [] },
        { id: "KOPYTO", title: "2. KOPYTO", items: [] },
        { id: "KLOPYTAT", title: "3. KLOPÝTAT", items: [] },
        { id: "TRPYTIT", title: "4. TŘPYTIT SE", items: [] },
        { id: "ZPYTOVAT", title: "5. ZPYTOVAT", items: [] },
      ],
      words: [
        { text: "opylovat", target: "PYL" },
        { text: "pylový", target: "PYL" },
        { text: "kopýtko", target: "KOPYTO" },
        { text: "sudokopytník", target: "KOPYTO" },
        { text: "klopýtnutí", target: "KLOPYTAT" },
        { text: "neklopýtej", target: "KLOPYTAT" },
        { text: "třpytivý", target: "TRPYTIT" },
        { text: "třpytka", target: "TRPYTIT" },
        { text: "zpytování", target: "ZPYTOVAT" },
        { text: "nevyzpytatelný", target: "ZPYTOVAT" },
        { text: "pilník", target: "TRAP" },
        { text: "pít", target: "TRAP" },
        { text: "písek", target: "TRAP" },
        { text: "píseň", target: "TRAP" },
      ],
    },
  ];
  const rounds = state.mode === "easy" ? easyRounds : standardRounds;
  rounds.forEach((r) => r.words.sort(() => Math.random() - 0.5));

  let roundIdx = 0;
  let trapItems = [];
  let selectedWordIdx = null;

  function handlePlace(wordIdx, targetId) {
    const r = rounds[roundIdx];
    const word = r.words[wordIdx];
    if (!word || word.done) return;

    if (word.target === targetId) {
      word.done = true;
      selectedWordIdx = null;
      if (targetId === "TRAP") trapItems.push(word.text);
      else r.chests.find((c) => c.id === targetId)?.items.push(word.text);
      playSuccess();

      if (r.words.every((w) => w.done)) {
        roundIdx++;
        if (roundIdx < rounds.length) {
          trapItems = [];
          draw();
          showFeedback(
            "Skvěle! První pětice sudů je plná. Teď druhá pětice slov po P!",
            true,
          );
        } else {
          container.innerHTML = `<div class="cannon-sentence-card" style="margin-bottom:0;"><div class="step-counter">Hotovo: ${rounds.length}/${rounds.length}</div><div>Výborně! Roztřídil jsi všechny zásoby!</div></div>`;
          completeStation(2);
        }
      } else {
        draw();
        showFeedback(
          `✅ Správně! Kartička „${word.text}“ je na svém místě.`,
          true,
        );
      }
    } else {
      recordMistake(
        2,
        "2. Lodní podpalubí",
        `slovo „${word.text}“ nepatří do zvoleného sudu`,
      );
      playError();
      showFeedback(
        word.target === "TRAP"
          ? `❌ Špatně! „${word.text}“ je chyták – hoď ho přes palubu!`
          : `❌ Špatně! Slovo „${word.text}“ do tohoto sudu nepatří.`,
        false,
      );
    }
  }

  function draw() {
    const r = rounds[roundIdx];
    const remaining = r.words.filter((w) => !w.done).length;
    container.innerHTML = `
      <div style="text-align:center; margin-bottom:8px;">
        <span class="step-counter">Náklad ${roundIdx + 1}/${rounds.length} (${r.title}) • Zbývá: ${remaining}</span>
      </div>
      <div class="drag-words-pool">
        ${r.words.map((w, i) => (w.done ? "" : `<div class="drag-card ${selectedWordIdx === i ? "selected-card" : ""}" draggable="true" data-i="${i}">🪙 ${w.text}</div>`)).join("")}
      </div>
      <div class="five-chests-row">
        ${r.chests.map((c) => `<div class="chest-dropzone chest-mini" data-target="${c.id}"><div class="chest-emoji-icon">🛢️</div><h4>${c.title}</h4><div class="chest-items">${c.items.map((t) => `<span class="sorted-badge">${t}</span>`).join("")}</div></div>`).join("")}
      </div>
      <div class="chest-dropzone trap-zone" data-target="TRAP">
        <div class="trap-header">🌊 <strong>Přes palubu (nepříbuzná slova)</strong> – sem odlož chytáky s měkkým I/Í</div>
        <div class="chest-items">${trapItems.map((t) => `<span class="trap-badge">${t}</span>`).join("")}</div>
      </div>`;

    container.querySelectorAll(".drag-card").forEach((card) => {
      const idx = Number(card.dataset.i);
      card.addEventListener("click", () => {
        selectedWordIdx = selectedWordIdx === idx ? null : idx;
        draw();
      });
      card.addEventListener("dragstart", (e) => {
        e.dataTransfer.setData("text/plain", String(idx));
        card.classList.add("dragging");
      });
      card.addEventListener("dragend", () => card.classList.remove("dragging"));
      let activeTouch = false;
      card.addEventListener(
        "touchstart",
        () => {
          activeTouch = true;
          card.classList.add("dragging");
        },
        { passive: true },
      );
      card.addEventListener("touchend", (e) => {
        if (!activeTouch) return;
        activeTouch = false;
        card.classList.remove("dragging");
        const touch = e.changedTouches[0];
        const zone = document
          .elementFromPoint(touch.clientX, touch.clientY)
          ?.closest(".chest-dropzone");
        if (zone) handlePlace(idx, zone.dataset.target);
      });
    });

    container.querySelectorAll(".chest-dropzone").forEach((zone) => {
      zone.addEventListener("click", () => {
        if (selectedWordIdx !== null)
          handlePlace(selectedWordIdx, zone.dataset.target);
      });
      zone.addEventListener("dragover", (e) => {
        e.preventDefault();
        zone.classList.add("drag-over");
      });
      zone.addEventListener("dragleave", () =>
        zone.classList.remove("drag-over"),
      );
      zone.addEventListener("drop", (e) => {
        e.preventDefault();
        zone.classList.remove("drag-over");
        handlePlace(
          Number(e.dataTransfer.getData("text/plain")),
          zone.dataset.target,
        );
      });
    });
  }
  draw();
}

/* === 3. PLAVBA ÚŽINOU ÚTESŮ (8 lehčí / 15 plná) === */
function renderVoyage(container) {
  const fullPathCoords = [
    [0, 1],
    [1, 1],
    [1, 2],
    [1, 3],
    [1, 4],
    [2, 4],
    [3, 4],
    [3, 3],
    [3, 2],
    [3, 1],
    [4, 1],
    [5, 1],
    [5, 2],
    [5, 3],
    [6, 3],
    [7, 3],
  ];
  const easyPathCoords = [
    [0, 1],
    [1, 1],
    [1, 2],
    [2, 2],
    [3, 2],
    [4, 2],
    [5, 2],
    [6, 2],
    [7, 2],
  ];
  const allSteps = [
    {
      prompt: "1. Kormidluj! Vyber pravopisně správnou větu:",
      good: {
        label: "Na hladině zátoky se třpytila ranní sluneční záře.",
        hint: "„třpytila“ (TŘPYTIT SE) → tvrdé Y.",
      },
      bad: {
        label: "Zlaté mince se třpitily na dně truhly.",
        hint: "Chyba! „třpytit se“ je vyjmenované slovo po P → tvrdé Y.",
      },
    },
    {
      prompt: "2. Která věta je napsaná bez chyby?",
      good: {
        label: "Na pobřeží ostrova se táhl jemný bílý písek.",
        hint: "„písek“ není vyjmenované slovo po P → měkké Í.",
      },
      bad: {
        label: "Vlny vyvrhly na pýsek starou dřevěnou bednu.",
        hint: "Chyba! „písek“ není vyjmenované slovo → měkké Í.",
      },
    },
    {
      prompt: "3. Kudy vede bezpečný průplav dál?",
      good: {
        label: "Z temné skalní jeskyně vyletěl černý netopýr.",
        hint: "„netopýr“ je vyjmenované slovo po P → tvrdé Ý.",
      },
      bad: {
        label: "Pod stropem podpalubí spal zavěšený netopír.",
        hint: "Chyba! „netopýr“ je vyjmenované slovo po P → tvrdé Ý.",
      },
    },
    {
      prompt: "4. Pozor na útesy! Která věta je správně?",
      good: {
        label: "Námořníci si při práci na palubě zpívali veselou píseň.",
        hint: "„zpívali“ a „píseň“ mají měkké Í.",
      },
      bad: {
        label: "Papoušek opakoval známou pirátskou pýseň.",
        hint: "Chyba! „píseň“ není vyjmenované slovo → měkké Í.",
      },
    },
    {
      prompt: "5. Vyber správný kurz na dalším rozcestí:",
      good: {
        label: "Kůň v přístavu hlasitě zadupal tvrdým kopytem.",
        hint: "„kopytem“ (KOPYTO) → tvrdé Y.",
      },
      bad: {
        label: "Zvíře zanechalo v písku otisk svého kopita.",
        hint: "Chyba! „kopyto“ je vyjmenované slovo po P → tvrdé Y.",
      },
    },
    {
      prompt: "6. Dávej pozor na i/y. Která věta platí?",
      good: {
        label: "Z křídla racka spadlo na palubu malé bílé pírko.",
        hint: "„pírko“ (od peří) není vyjmenované slovo → měkké Í.",
      },
      bad: {
        label: "Kapitán měl za kloboukem dlouhé pýrko.",
        hint: "Chyba! „pírko“ není vyjmenované slovo → měkké Í.",
      },
    },
    {
      prompt: "7. Který maják ukazuje správnou větu?",
      good: {
        label: "Plavčík nesl těžkou bednu a klopýtl o smotané lano.",
        hint: "„klopýtl“ (KLOPÝTAT) → tvrdé Ý.",
      },
      bad: {
        label: "Na kamenité stezce jsem nešťastně klopítl.",
        hint: "Chyba! „klopýtat“ je vyjmenované slovo po P → tvrdé Ý.",
      },
    },
    {
      prompt: "8. Vyber správnou větu:",
      good: {
        label: "Tesař vzal do ruky ostrou pilu a opravil stěžeň.",
        hint: "Nástroj „pila“ není vyjmenované slovo po P → měkké I.",
      },
      bad: {
        label: "Piráti přeřezali dřevěnou závoru velkou pylou.",
        hint: "Chyba! Nástroj „pila“ není vyjmenované slovo → měkké I.",
      },
    },
    {
      prompt: "9. Která věta je bez pravopisné chyby?",
      good: {
        label: "V daleké Austrálii žije podivuhodný ptakopysk.",
        hint: "„ptakopysk“ souvisí se slovem PYSK → tvrdé Y.",
      },
      bad: {
        label: "Kůň natáhl měkký pisk pro jablko.",
        hint: "Chyba! „pysk“ je vyjmenované slovo po P → tvrdé Y.",
      },
    },
    {
      prompt: "10. Kudy povede další míle plavby?",
      good: {
        label: "U staré chatrče na ostrově rostl hustý plevelný pýr.",
        hint: "„pýr“ je vyjmenované slovo po P → tvrdé Ý.",
      },
      bad: {
        label: "Záhony kolem přístavu zarostly vysokým pírem.",
        hint: "Chyba! Plevel „pýr“ je vyjmenované slovo po P → tvrdé Ý.",
      },
    },
    {
      prompt: "11. Pozor na chytáky! Která věta je správně?",
      good: {
        label: "Včela opylovala rozkvetlé stromy na pobřeží.",
        hint: "„opylovala“ (od PYL) má tvrdé Y.",
      },
      bad: {
        label: "Motýl opiloval květ exotické rostliny.",
        hint: "Chyba! Od slova PYL píšeme „opylovat“ s tvrdým Y.",
      },
    },
    {
      prompt: "12. Vyber správnou větu na námořní bóji:",
      good: {
        label: "Zajatý korzár musel dlouho zpytovat své svědomí.",
        hint: "„zpytovat“ je vyjmenované slovo po P → tvrdé Y.",
      },
      bad: {
        label: "Počasí na širém moři bylo zcela nevyzpitatelné.",
        hint: "Chyba! „zpytovat“ je vyjmenované slovo po P → tvrdé Y.",
      },
    },
    {
      prompt: "13. Která věta je správně?",
      good: {
        label: "Na vyhřátém kameni u stezky se kroutil malý slepýš.",
        hint: "„slepýš“ je vyjmenované slovo po P → tvrdé Ý.",
      },
      bad: {
        label: "Vysokou trávou se tiše plazil lesklý slepíš.",
        hint: "Chyba! Zvíře „slepýš“ je vyjmenované slovo po P → tvrdé Ý.",
      },
    },
    {
      prompt: "14. Předposlední útes! Otevři správnou větu:",
      good: {
        label: "Kuchař vytáhl ze spižírny plný pytel sucharů.",
        hint: "„pytel“ je vyjmenované slovo po P → tvrdé Y.",
      },
      bad: {
        label: "Na zádech nesl těžký pitel zásob.",
        hint: "Chyba! „pytel“ je vyjmenované slovo po P → tvrdé Y.",
      },
    },
    {
      prompt: "15. Poslední míle! Která věta je bez chyby?",
      good: {
        label: "Pýcha předchází pád, varoval starý kormidelník.",
        hint: "„Pýcha“ je první vyjmenované slovo po P → tvrdé Ý.",
      },
      bad: {
        label: "Kapitán byl tak pišný, že neposlouchal rady posádky.",
        hint: "Chyba! „pyšný“ souvisí se slovem PÝCHA → tvrdé Y.",
      },
    },
  ];
  const isEasy = state.mode === "easy";
  const pathCoords = isEasy ? easyPathCoords : fullPathCoords;
  const steps = isEasy ? allSteps.slice(0, 8) : allSteps;
  let stepIdx = 0;
  let hasOctopus = false;
  let swapOrder = false;

  function renderSvgSea(currentStep, showOctopus) {
    const cols = 8,
      rows = 6,
      cell = 44,
      pad = 12;
    const w = cols * cell + pad * 2,
      h = rows * cell + pad * 2;
    const isPath = (c, r) =>
      pathCoords.some(([pc, pr]) => pc === c && pr === r);
    const isVisited = (c, r) =>
      pathCoords
        .slice(0, currentStep + 1)
        .some(([pc, pr]) => pc === c && pr === r);
    const fullPoints = pathCoords
      .map(
        ([c, r]) => `${pad + c * cell + cell / 2},${pad + r * cell + cell / 2}`,
      )
      .join(" ");
    const visitedPoints = pathCoords
      .slice(0, currentStep + 1)
      .map(
        ([c, r]) => `${pad + c * cell + cell / 2},${pad + r * cell + cell / 2}`,
      )
      .join(" ");

    let cellsSvg = "";
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = pad + c * cell,
          y = pad + r * cell;
        if (!isPath(c, r)) {
          cellsSvg += `<rect x="${x + 2}" y="${y + 2}" width="${cell - 4}" height="${cell - 4}" rx="8" fill="#1e3a5f" stroke="#0f172a" stroke-width="1.5" opacity="0.92" />${(r * 7 + c * 3) % 3 === 0 ? `<text x="${x + cell / 2}" y="${y + cell / 2 + 5}" text-anchor="middle" font-size="15" opacity="0.82">🪨</text>` : ""}`;
        } else {
          const v = isVisited(c, r);
          cellsSvg += `<rect x="${x + 4}" y="${y + 4}" width="${cell - 8}" height="${cell - 8}" rx="10" fill="${v ? "rgba(254,243,199,0.96)" : "rgba(224,242,254,0.85)"}" stroke="${v ? "#f59e0b" : "#38bdf8"}" stroke-width="${v ? "2.5" : "1.5"}" />`;
        }
      }
    }
    const sc = pathCoords[0],
      gc = pathCoords[pathCoords.length - 1],
      cc = pathCoords[Math.min(currentStep, pathCoords.length - 1)];
    return `
      <svg viewBox="0 0 ${w} ${h}" class="maze-svg-board">
        <rect x="3" y="3" width="${w - 6}" height="${h - 6}" rx="16" fill="#0c4a6e" stroke="#f59e0b" stroke-width="3.5" />
        ${cellsSvg}
        <polyline points="${fullPoints}" fill="none" stroke="rgba(253,230,138,0.45)" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" />
        <polyline points="${visitedPoints}" fill="none" stroke="#f59e0b" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />
        <text x="${pad + sc[0] * cell + cell / 2}" y="${pad + sc[1] * cell + 12}" text-anchor="middle" font-size="8" font-weight="800" fill="#0c4a6e">START</text>
        <g transform="translate(${pad + gc[0] * cell + cell / 2}, ${pad + gc[1] * cell + cell / 2})"><circle r="15" fill="#fef08a" /><text y="6" text-anchor="middle" font-size="17">🏝️</text></g>
        <g transform="translate(${pad + cc[0] * cell + cell / 2}, ${pad + cc[1] * cell + cell / 2})"><circle r="16" fill="${showOctopus ? "#fee2e2" : "#fffbeb"}" stroke="${showOctopus ? "#dc2626" : "#d97706"}" stroke-width="2.5" /><text y="6" text-anchor="middle" font-size="17">${showOctopus ? "🐙" : "⛵"}</text></g>
      </svg>`;
  }

  function choose(isGood) {
    const s = steps[stepIdx];
    if (isGood) {
      hasOctopus = false;
      document.getElementById("station-feedback").classList.add("hidden");
      playSuccess();
      stepIdx++;
      swapOrder = Math.random() > 0.5;
      if (stepIdx >= steps.length) {
        container.innerHTML = `<div class="maze-layout">${renderSvgSea(steps.length, false)}<div class="maze-controls-card"><div class="step-counter">Přístav dosažen! ${steps.length}/${steps.length} mil</div><p class="maze-prompt">⛵ Pirátská loď bezpečně proplula!</p></div></div>`;
        completeStation(3);
      } else draw();
    } else {
      state.hasAttemptedCurrent = true;
      recordMistake(3, "3. Úžina útesů", s.bad.hint);
      playError();
      hasOctopus = true;
      if (stepIdx > 0) stepIdx--;
      swapOrder = Math.random() > 0.5;
      draw();
      showFeedback(
        `${s.bad.hint} Chobotnice zatlačila loď o útes zpět!`,
        false,
      );
    }
  }

  function draw() {
    const s = steps[stepIdx];
    state.currentHint = s.good.hint;
    state.hasAttemptedCurrent = false;
    const btnGood = `<button class="maze-sign-btn" onclick="window._voyagePick(true)">🧭 ${s.good.label}</button>`;
    const btnBad = `<button class="maze-sign-btn" onclick="window._voyagePick(false)">🧭 ${s.bad.label}</button>`;
    container.innerHTML = `<div class="maze-layout">${renderSvgSea(stepIdx, hasOctopus)}<div class="maze-controls-card"><div class="step-counter">Míle ${stepIdx + 1} z ${steps.length}</div><p class="maze-prompt">${s.prompt}</p><div class="maze-signs-col">${swapOrder ? btnBad + btnGood : btnGood + btnBad}</div></div></div>`;
  }
  window._voyagePick = choose;
  draw();
}

/* === 4. LODNÍ DENÍK (lehčí: 2×3 chyby, plná: 3×4 chyby) === */
function renderLogbook(container) {
  const isEasy = state.mode === "easy";
  const targetErrors = isEasy ? 3 : 4;
  const letters = isEasy
    ? [
        {
          title: "1. zápis: Přistání v zátoce",
          hint: "Pozor! Slova „písek“ a „pírko“ jsou správně. Najdi 3 chyby.",
          tokens: [
            { t: "Zakotvili", err: false },
            { t: "jsme,", err: false },
            { t: "kde", err: false },
            { t: "se", err: false },
            { t: "třpitil", err: true, fix: "třpytil" },
            { t: "písek.", err: false },
            { t: "Na", err: false },
            { t: "cestě", err: false },
            { t: "ležel", err: false },
            { t: "slepíš", err: true, fix: "slepýš" },
            { t: "a", err: false },
            { t: "malé", err: false },
            { t: "pírko.", err: false },
            { t: "Včela", err: false },
            { t: "sbírala", err: false },
            { t: "žlutý", err: false },
            { t: "pil.", err: true, fix: "pyl." },
          ],
        },
        {
          title: "2. zápis: Jeskyně netopýrů",
          hint: "Slova „pískat“ a „pilu“ jsou správně. Najdi 3 chyby.",
          tokens: [
            { t: "Uvnitř", err: false },
            { t: "visel", err: false },
            { t: "velký", err: false },
            { t: "netopír.", err: true, fix: "netopýr." },
            { t: "Plavčík", err: false },
            { t: "začal", err: false },
            { t: "pískat,", err: false },
            { t: "ale", err: false },
            { t: "klopítl", err: true, fix: "klopýtl" },
            { t: "o", err: false },
            { t: "těžký", err: false },
            { t: "pitel.", err: true, fix: "pytel." },
            { t: "Pak", err: false },
            { t: "vzal", err: false },
            { t: "pilu.", err: false },
          ],
        },
      ]
    : [
        {
          title: "1. zápis: Přistání v Pirátské zátoce",
          hint: "Slova „písek“, „pírko“ a „píchá“ jsou správně. Najdi 4 chyby.",
          tokens: [
            { t: "Zakotvili", err: false },
            { t: "jsme", err: false },
            { t: "u", err: false },
            { t: "břehu,", err: false },
            { t: "kde", err: false },
            { t: "se", err: false },
            { t: "třpitil", err: true, fix: "třpytil" },
            { t: "jemný", err: false },
            { t: "písek.", err: false },
            { t: "Na", err: false },
            { t: "stezce", err: false },
            { t: "ležel", err: false },
            { t: "lesklý", err: false },
            { t: "slepíš", err: true, fix: "slepýš" },
            { t: "a", err: false },
            { t: "barevné", err: false },
            { t: "pírko.", err: false },
            { t: "Včela", err: false },
            { t: "sbírala", err: false },
            { t: "žlutý", err: false },
            { t: "pil,", err: true, fix: "pyl," },
            { t: "zatímco", err: false },
            { t: "kaktus", err: false },
            { t: "píchá,", err: false },
            { t: "protože", err: false },
            { t: "kolem", err: false },
            { t: "roste", err: false },
            { t: "pír.", err: true, fix: "pýr." },
          ],
        },
        {
          title: "2. zápis: Průzkum Jeskyně netopýrů",
          hint: "Slova „pískat“, „pilu“ a „pilně“ jsou správně. Najdi 4 chyby.",
          tokens: [
            { t: "Uvnitř", err: false },
            { t: "jeskyně", err: false },
            { t: "visel", err: false },
            { t: "velký", err: false },
            { t: "netopír.", err: true, fix: "netopýr." },
            { t: "Plavčík", err: false },
            { t: "začal", err: false },
            { t: "tiše", err: false },
            { t: "pískat,", err: false },
            { t: "ale", err: false },
            { t: "klopítl", err: true, fix: "klopýtl" },
            { t: "o", err: false },
            { t: "těžký", err: false },
            { t: "pitel", err: true, fix: "pytel" },
            { t: "se", err: false },
            { t: "zlatem.", err: false },
            { t: "Odložil", err: false },
            { t: "pilu", err: false },
            { t: "a", err: false },
            { t: "pilně", err: false },
            { t: "zpitoval", err: true, fix: "zpytoval" },
            { t: "mapu", err: false },
            { t: "ostrova.", err: false },
          ],
        },
        {
          title: "3. zápis: Výprava do vnitrozemí ostrova",
          hint: "Slova „pít“, „píseň“ a „pípata“ jsou správně. Najdi 4 chyby.",
          tokens: [
            { t: "K", err: false },
            { t: "prameni", err: false },
            { t: "přišel", err: false },
            { t: "pít", err: false },
            { t: "kůň", err: false },
            { t: "a", err: false },
            { t: "otiskl", err: false },
            { t: "do", err: false },
            { t: "hlíny", err: false },
            { t: "kopito.", err: true, fix: "kopyto." },
            { t: "U", err: false },
            { t: "potoka", err: false },
            { t: "plaval", err: false },
            { t: "ptakopisk", err: true, fix: "ptakopysk" },
            { t: "a", err: false },
            { t: "štěbetala", err: false },
            { t: "malá", err: false },
            { t: "pípata.", err: false },
            { t: "Kapitán", err: false },
            { t: "zpíval", err: false },
            { t: "píseň,", err: false },
            { t: "byl", err: false },
            { t: "pišný,", err: true, fix: "pyšný," },
            { t: "že", err: false },
            { t: "pytlák", err: false },
            { t: "musel", err: false },
            { t: "pikat.", err: true, fix: "pykat." },
          ],
        },
      ];

  let letterIdx = 0,
    selected = new Set(),
    evaluated = false;

  function draw() {
    const cur = letters[letterIdx];
    state.currentHint = cur.hint;
    const allCorrect =
      evaluated &&
      [...selected].every((i) => cur.tokens[i].err) &&
      selected.size === targetErrors;
    const wordsHtml = cur.tokens
      .map((tok, i) => {
        const isSel = selected.has(i);
        let cls = "book-word",
          text = tok.t;
        if (!evaluated) {
          if (isSel) cls += " book-word-selected";
        } else {
          if (isSel && tok.err) {
            cls += " found-error";
            text = tok.fix;
          } else if (isSel && !tok.err) cls += " book-word-wrong";
        }
        return `<span class="${cls}" onclick="window._bookToggle(${i})">${text}</span>`;
      })
      .join(" ");

    let btn = !evaluated
      ? `<button class="btn-primary" onclick="window._bookSubmit()">✉️ Zkontrolovat (${selected.size}/${targetErrors})</button>`
      : allCorrect && letterIdx < letters.length - 1
        ? `<button class="btn-primary" onclick="window._bookNext()">Další list (${letterIdx + 2}/${letters.length}) ➡</button>`
        : !allCorrect
          ? `<button class="btn-primary" onclick="window._bookRetry()">🔄 Opravit výběr</button>`
          : "";

    container.innerHTML = `<div style="text-align:center;margin-bottom:10px;"><span class="step-counter">List ${letterIdx + 1}/${letters.length}: ${cur.title} • Označeno: ${selected.size}/${targetErrors}</span></div><div class="book-page">${wordsHtml}</div><div style="text-align:center;margin-top:12px;">${btn}</div>`;
  }

  window._bookToggle = (i) => {
    if (evaluated) return;
    document.getElementById("station-feedback").classList.add("hidden");
    if (selected.has(i)) selected.delete(i);
    else if (selected.size >= targetErrors) {
      showFeedback(`Už máš označeno ${targetErrors} slov!`, false);
      return;
    } else selected.add(i);
    draw();
  };
  window._bookSubmit = () => {
    if (evaluated) return;
    if (selected.size < targetErrors) {
      showFeedback(
        `Označil jsi jen ${selected.size} z ${targetErrors} slov.`,
        false,
      );
      return;
    }
    const cur = letters[letterIdx];
    const ok = [...selected].filter((i) => cur.tokens[i].err).length;
    evaluated = true;
    if (ok === targetErrors) {
      playSuccess();
      draw();
      if (letterIdx < letters.length - 1)
        showFeedback(`Výborně! Našel jsi všechny ${targetErrors} chyby!`, true);
      else completeStation(4);
    } else {
      state.hasAttemptedCurrent = true;
      recordMistake(
        4,
        "4. Kapitánův deník",
        `v „${cur.title}“ nenalezeny všechny chyby`,
      );
      playError();
      draw();
      showFeedback(
        `Našel jsi ${ok} z ${targetErrors} chyb. Zkus to znovu!`,
        false,
      );
    }
  };
  window._bookRetry = () => {
    selected.clear();
    evaluated = false;
    document.getElementById("station-feedback").classList.add("hidden");
    draw();
  };
  window._bookNext = () => {
    letterIdx++;
    selected.clear();
    evaluated = false;
    state.hasAttemptedCurrent = false;
    document.getElementById("station-feedback").classList.add("hidden");
    draw();
  };
  draw();
}

/* === 5. PIRÁTSKÉ PŘESMYČKY (8 lehčí / 10 plná, automatické zamíchání) === */
function renderCiphers(container) {
  const allPuzzles = [
    {
      scrambled: ["R", "Ý", "P", "O", "T", "E", "N"],
      clue: "Noční létající savec, který spí zavěšený hlavou dolů v jeskyni.",
      answer: "netopýr",
      hint: "Začíná na NETO- a končí na -PÝR.",
      explain: "Výborně! „netopýr“ → tvrdé Ý.",
    },
    {
      scrambled: ["Š", "Ý", "P", "E", "L", "S"],
      clue: "Beznohý ještěr s lesklým tělem.",
      answer: "slepýš",
      hint: "Začíná na SLE- a končí na -PÝŠ.",
      explain: "Skvěle! „slepýš“ → tvrdé Ý.",
    },
    {
      scrambled: ["O", "T", "Y", "P", "O", "K"],
      clue: "Tvrdý rohovitý útvar na konci nohou koně.",
      answer: "kopyto",
      hint: "Začíná na KO- a má tvrdé Y.",
      explain: "Přesně tak! „kopyto“ → tvrdé Y.",
    },
    {
      scrambled: ["A", "H", "C", "Ý", "P"],
      clue: "První vyjmenované slovo po P (namyšlenost).",
      answer: "pýcha",
      hint: "Začíná na PÝ- a končí na -CHA.",
      explain: "Paráda! „pýcha“ → tvrdé Ý.",
    },
    {
      scrambled: ["L", "E", "T", "Y", "P"],
      clue: "Velký látkový vak na mouku nebo poklad.",
      answer: "pytel",
      hint: "Začíná na PY-.",
      explain: "Správně! „pytel“ → tvrdé Y.",
    },
    {
      scrambled: ["K", "S", "Y", "P", "O", "K", "A", "T", "P"],
      clue: "Australský savec se zobákem podobným kachnímu.",
      answer: "ptakopysk",
      hint: "ptako- + PYSK.",
      explain: "Výborně! „ptakopysk“ → tvrdé Y.",
    },
    {
      scrambled: ["T", "A", "T", "Ý", "P", "O", "L", "K"],
      clue: "Zakopnout při chůzi o kámen.",
      answer: "klopýtat",
      hint: "Začíná na KLO-.",
      explain: "Skvěle! „klopýtat“ → tvrdé Ý.",
    },
    {
      scrambled: ["T", "A", "K", "Y", "P"],
      clue: "Nést trest za nějaký zlý čin.",
      answer: "pykat",
      hint: "Začíná na PY- a končí na -KAT.",
      explain: "Přesně tak! „pykat“ → tvrdé Y.",
    },
    {
      scrambled: ["K", "Á", "L", "T", "Y", "P"],
      clue: "Člověk, který tajně loví v lese zvěř.",
      answer: "pytlák",
      hint: "Příbuzné k PYTEL.",
      explain: "Paráda! „pytlák“ → tvrdé Y.",
    },
    {
      scrambled: ["Ý", "N", "Š", "Y", "P"],
      clue: "Přídavné jméno od slova pýcha.",
      answer: "pyšný",
      hint: "Začíná na PY-.",
      explain: "Výborně! „pyšný“ → tvrdé Y.",
    },
  ];
  const puzzles = (
    state.mode === "easy" ? allPuzzles.slice(0, 8) : allPuzzles
  ).map((p) => {
    const rev = [...p.answer.toUpperCase()].reverse().join("");
    let s = [...p.scrambled];
    do {
      s.sort(() => Math.random() - 0.5);
    } while (s.join("").toLowerCase() === p.answer || s.join("") === rev);
    return { ...p, scrambled: s };
  });

  let idx = 0,
    solved = false,
    picked = [];

  function draw() {
    const p = puzzles[idx];
    state.currentHint = `Nápověda k ${idx + 1}. šifře: ${p.hint}`;
    container.innerHTML = `
      <div class="cipher-arena"><div class="cipher-card">
        <div class="step-counter">Šifra z láhve ${idx + 1} z ${puzzles.length}</div>
        <p class="cipher-clue">🍾 Vzkaz v láhvi: <strong>${p.clue}</strong></p>
        <div class="cipher-answer-slots">${p.scrambled.map((_, pos) => (pos < picked.length ? `<span class="answer-slot filled" onclick="window._cipherRemove(${pos})">${p.scrambled[picked[pos]]}</span>` : `<span class="answer-slot"></span>`)).join("")}</div>
        <div class="scrambled-tiles">${p.scrambled.map((ch, i) => `<button type="button" class="letter-tile ${picked.includes(i) ? "used" : ""}" ${picked.includes(i) ? "disabled" : ""} onclick="window._cipherPick(${i})">${ch}</button>`).join("")}</div>
        ${
          solved
            ? `<div class="cipher-solved-box"><div>✅ <strong>${p.answer.toUpperCase()}</strong> – ${p.explain}</div>${idx < puzzles.length - 1 ? `<button class="btn-primary" style="margin-top:10px;" onclick="window._cipherNext()">Další láhev (${idx + 2}/${puzzles.length}) ➡</button>` : ""}</div>`
            : `<div style="display:flex;gap:10px;justify-content:center;"><button class="btn-wood" onclick="window._cipherClear()">↺ Vymazat</button><button class="btn-primary" onclick="window._cipherCheck()">Ověřit šifru 🗝️</button></div>`
        }
      </div></div>`;
  }

  window._cipherPick = (i) => {
    if (!solved && !picked.includes(i)) {
      document.getElementById("station-feedback").classList.add("hidden");
      picked.push(i);
      playTone(440, "sine", 0.08);
      draw();
    }
  };
  window._cipherRemove = (pos) => {
    if (!solved && pos < picked.length) {
      picked.splice(pos, 1);
      playTone(320, "sine", 0.07);
      draw();
    }
  };
  window._cipherClear = () => {
    if (!solved) {
      picked = [];
      document.getElementById("station-feedback").classList.add("hidden");
      draw();
    }
  };
  window._cipherCheck = () => {
    if (solved) return;
    const p = puzzles[idx];
    if (picked.length < p.scrambled.length) {
      showFeedback("Použij všechna písmenka!", false);
      return;
    }
    const val = picked
      .map((i) => p.scrambled[i])
      .join("")
      .toLowerCase();
    if (val === p.answer) {
      solved = true;
      document.getElementById("station-feedback").classList.add("hidden");
      playSuccess();
      draw();
      if (idx === puzzles.length - 1) completeStation(5);
    } else {
      state.hasAttemptedCurrent = true;
      recordMistake(
        5,
        "5. Šifry z láhve",
        `složeno „${val}“ místo „${p.answer}“`,
      );
      playError();
      showFeedback(
        `Slovo „${val.toUpperCase()}“ ještě nesedí. Zkus to znovu!`,
        false,
      );
    }
  };
  window._cipherNext = () => {
    idx++;
    solved = false;
    picked = [];
    state.hasAttemptedCurrent = false;
    document.getElementById("station-feedback").classList.add("hidden");
    draw();
  };
  draw();
}

/* === TRUHLA A ODESLÁNÍ VÝSLEDKŮ === */
function openChestModal() {
  document.getElementById("chest-error")?.classList.add("hidden");
  const input = document.getElementById("final-code-input");
  if (input) {
    input.value = "";
    setTimeout(() => input.focus(), 100);
  }
  document.getElementById("modal-chest")?.classList.remove("hidden");
}
function closeChestModal() {
  document.getElementById("modal-chest")?.classList.add("hidden");
}
function checkChestCode() {
  if (document.getElementById("final-code-input").value.trim() === FINAL_CODE) {
    closeChestModal();
    showVictory();
  } else {
    state.mistakes++;
    playError();
    document.getElementById("chest-error")?.classList.remove("hidden");
  }
}
document
  .getElementById("final-code-input")
  ?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") checkChestCode();
  });

function sendResultsToGoogleSheet() {
  const parts = [];
  for (let i = 1; i <= 5; i++)
    if (state.hintsByStation[i] > 0)
      parts.push(`S${i}:${state.hintsByStation[i]}×`);
  fetch(GOOGLE_SHEET_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      event: "finish_game",
      date: new Date().toISOString(),
      code: state.classCode || "Volná hra",
      name: state.playerName,
      timeFormatted: getElapsedFormatted(),
      totalMistakes: state.mistakes,
      mistakesByStation: state.mistakesByStation,
      mistakeDetails: state.mistakeDetails.length
        ? state.mistakeDetails.join(" | ")
        : "Bez chyb",
      hintsSummary:
        state.hintsUsed > 0
          ? `${state.hintsUsed}× (${parts.join(", ")})`
          : "0×",
      modeLabel: getModeLabel(state.mode),
    }),
  }).catch(() => {});
}

function showVictory() {
  document.getElementById("guide-widget")?.classList.add("hidden");
  document.getElementById("hub-floating-btn")?.classList.add("hidden");
  document.getElementById("screen-map").classList.add("hidden");
  document.getElementById("top-bar").classList.add("hidden");
  document.getElementById("screen-victory").classList.remove("hidden");
  document.getElementById("diploma-name").textContent = state.playerName;
  document.getElementById("diploma-stats").textContent =
    state.mistakes === 0
      ? `🌟 Perfektní plavba bez jediné chyby! (Čas: ${getElapsedFormatted()}, nápovědy: ${state.hintsUsed}×)`
      : `Čas: ${getElapsedFormatted()} • Opravených zádrhelů: ${state.mistakes} • Nápovědy: ${state.hintsUsed}×`;
  playSuccess();
  sendResultsToGoogleSheet();
}

function toggleGuideHint() {
  const bubble = document.getElementById("guide-bubble");
  const hintEl = document.getElementById("guide-hint");
  if (!bubble) return;
  const isOpening = bubble.classList.contains("hidden");
  if (hintEl) {
    if (state.currentStation > 0 && !state.hasAttemptedCurrent) {
      hintEl.textContent =
        "Nejdřív zkus odpovědět sám, odvážný plavčíku! Když se ti to nepovede, rád ti poradím.";
    } else if (state.currentHint) {
      hintEl.textContent = state.currentHint;
      if (isOpening && state.currentStation >= 1 && state.currentStation <= 5) {
        state.hintsUsed++;
        state.hintsByStation[state.currentStation] =
          (state.hintsByStation[state.currentStation] || 0) + 1;
      }
    }
  }
  bubble.classList.toggle("hidden");
}

document.addEventListener("click", (e) => {
  const widget = document.getElementById("guide-widget");
  const bubble = document.getElementById("guide-bubble");
  if (
    widget &&
    bubble &&
    !bubble.classList.contains("hidden") &&
    !widget.contains(e.target)
  ) {
    bubble.classList.add("hidden");
  }
});

window.addEventListener("DOMContentLoaded", () => {
  const saved = sessionStorage.getItem("pirati_p_auth");
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (parsed?.classCode) {
        state.playerName = parsed.playerName || "Plavčík";
        state.classCode = parsed.classCode;
        openHubScreen();
      }
    } catch (_) {}
  }
  document.getElementById("class-code")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") verifyCodeAndOpenHub();
  });
});
