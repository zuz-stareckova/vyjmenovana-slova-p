/* ==========================================================================
   PIRÁTSKÁ VÝPRAVA ZA POKLADEM – Herní logika (Vyjmenovaná slova po P)
   ========================================================================== */

const GOOGLE_SHEET_URL = "";
const VALID_ACCESS_CODES = ["LES2026", "MYTINA3", "SKOLA", "PIRAT26"];

/* === KÓDY STANOVIŠŤ === */
const stationCodes = { 1: "7", 2: "2", 3: "9", 4: "5", 5: "3" };
const FINAL_CODE = "72953";

/* === STAV HRY === */
const state = {
  playerName: "Plavčík",
  classCode: "",
  mode: "standard",
  completed: { 1: false, 2: false, 3: false, 4: false, 5: false },
  currentStation: 0,
  currentHint:
    "Klikni na některý z 5 přístavů na mapě ostrova. Za každý splněný úkol získáš číslici kódu k truhle pokladů!",
  soundOn: false,
  mistakes: 0,
  mistakeDetails: [],
};

/* === POČÍTADLO PŘEHRÁNÍ === */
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
      event: "start_game_pirati_p",
      date: new Date().toISOString(),
      name: state.playerName,
      classCode: state.classCode,
      mode: modeName,
      localPlayNumber: currentCount,
    }),
  }).catch(() => {});
}

/* === ZVUKOVÉ EFEKTY (Web Audio API) === */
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

function recordMistake(stationName, detail) {
  state.mistakes++;
  const entry = `${stationName}: ${detail}`;
  if (!state.mistakeDetails.includes(entry)) {
    state.mistakeDetails.push(entry);
  }
}

/* === PŘIHLÁŠENÍ KÓDEM A VÝBĚR HRY === */
function verifyCodeAndOpenHub() {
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

  if (
    VALID_ACCESS_CODES.length > 0 &&
    !VALID_ACCESS_CODES.includes(codeInput)
  ) {
    if (errEl) {
      errEl.textContent =
        "Tento přístupový kód není platný. Zkontroluj překlepy.";
      errEl.classList.remove("hidden");
    }
    return;
  }

  if (errEl) errEl.classList.add("hidden");

  state.playerName = nameInput || "Plavčík";
  state.classCode = codeInput;

  sessionStorage.setItem(
    "pirati_p_auth",
    JSON.stringify({
      playerName: state.playerName,
      classCode: state.classCode,
    }),
  );

  openHubScreen();
}

function openHubScreen() {
  document.getElementById("screen-login").classList.add("hidden");
  document.getElementById("screen-map").classList.add("hidden");
  document.getElementById("screen-station").classList.add("hidden");
  document.getElementById("screen-victory").classList.add("hidden");
  document.getElementById("top-bar").classList.add("hidden");

  const guideWidget = document.getElementById("guide-widget");
  if (guideWidget) guideWidget.classList.add("hidden");

  const hubBtn = document.getElementById("hub-floating-btn");
  if (hubBtn) hubBtn.classList.add("hidden");

  const hubBadge = document.getElementById("hub-user-badge");
  if (hubBadge) {
    hubBadge.textContent = `⚓ ${state.playerName} • Kód: ${state.classCode}`;
  }

  document.getElementById("screen-hub").classList.remove("hidden");
}

function logoutToLogin() {
  sessionStorage.removeItem("pirati_p_auth");
  document.getElementById("screen-hub").classList.add("hidden");
  document.getElementById("screen-login").classList.remove("hidden");
}

function resetGameProgress() {
  state.completed = { 1: false, 2: false, 3: false, 4: false, 5: false };
  state.currentStation = 0;
  state.mistakes = 0;
  state.mistakeDetails = [];

  for (let i = 1; i <= 5; i++) {
    const pin = document.getElementById(`pin-${i}`);
    if (pin) {
      pin.classList.remove("done");
      const chk = pin.querySelector(".pin-check");
      if (chk) chk.classList.add("hidden");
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
    badge.textContent = `${state.playerName} (${state.classCode})`;
  }

  const soundBtn = document.getElementById("btn-sound");
  if (soundBtn) {
    soundBtn.textContent = state.soundOn ? "🔊" : "🔇";
  }

  document.getElementById("screen-hub").classList.add("hidden");
  document.getElementById("top-bar").classList.remove("hidden");

  const hubBtn = document.getElementById("hub-floating-btn");
  if (hubBtn) hubBtn.classList.remove("hidden");

  showMap();
  playSuccess();
}

/* === OPUŠTĚNÍ ROZEHRANÉ HRY ZPĚT NA VÝBĚR === */
function confirmLeaveGame() {
  const modal = document.getElementById("modal-leave-game");
  if (modal) modal.classList.remove("hidden");
}

function closeLeaveModal() {
  const modal = document.getElementById("modal-leave-game");
  if (modal) modal.classList.add("hidden");
}

function goToHubNow() {
  closeLeaveModal();
  resetGameProgress();
  openHubScreen();
}

/* === NAVIGACE MEZI OBRAZOVKAMI === */
function showMap() {
  state.currentStation = 0;
  state.currentHint =
    "Klikni na některý z 5 přístavů na mapě ostrova. Za každý splněný úkol se ti nahoře odemkne jedna číslice kódu k truhle pokladů!";
  document.getElementById("screen-station").classList.add("hidden");
  document.getElementById("screen-victory").classList.add("hidden");
  document.getElementById("screen-map").classList.remove("hidden");

  const backBtn = document.getElementById("btn-back-map");
  const guideWidget = document.getElementById("guide-widget");
  if (guideWidget) guideWidget.classList.remove("hidden");

  const bubble = document.getElementById("guide-bubble");
  if (bubble) bubble.classList.add("hidden");
  if (backBtn) backBtn.classList.add("invisible-slot");

  let count = 0;
  for (let i = 1; i <= 5; i++) {
    const pin = document.getElementById(`pin-${i}`);
    const digitEl = document.getElementById(`digit-${i}`);
    if (state.completed[i]) {
      count++;
      if (pin) {
        pin.classList.add("done");
        const chk = pin.querySelector(".pin-check");
        if (chk) chk.classList.remove("hidden");
      }
      if (digitEl) {
        digitEl.textContent = stationCodes[i];
        digitEl.classList.add("unlocked");
      }
    }
  }

  const chestPin = document.getElementById("pin-chest");
  const chestLabel = document.getElementById("chest-label");
  const hintEl = document.getElementById("guide-hint");

  if (count === 5) {
    if (chestPin) {
      chestPin.classList.remove("locked");
      chestPin.classList.add("ready");
    }
    if (chestLabel) chestLabel.textContent = "🔓 Odemknout poklad! (5/5)";
    if (hintEl)
      hintEl.textContent =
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
  if (box) {
    box.innerHTML = `
      <div>🎉 Skvělá trefa! Získal jsi číslici <strong>${stationCodes[id]}</strong> do kódu k truhle pokladů!</div>
      <button class="btn-primary" style="margin-top: 12px;" onclick="showMap()">Zpět na mapu ostrova ⛵</button>
    `;
    box.className = "feedback-box ok";
    box.classList.remove("hidden");
  }
}

function showFeedback(text, isOk) {
  const box = document.getElementById("station-feedback");
  if (!box) return;
  box.textContent = text;
  box.className = "feedback-box " + (isOk ? "ok" : "err");
  box.classList.remove("hidden");
}

/* === OTEVŘENÍ JEDNOTLIVÝCH STANOVIŠŤ (KAŽDÉ S VLASTNÍM ATMOSFÉRICKÝM POZADÍM) === */
const stationConfigs = {
  1: {
    title: "1. Pirátská děla v přístavu",
    desc: "Namiř pirátské dělo a tref plachtu se slovem, které správně patří do věty!",
    bg: "linear-gradient(160deg, #0c4a6e 0%, #0369a1 55%, #075985 100%)",
  },
  2: {
    title: "2. Lodní podpalubí se sudy",
    desc: "Roztřiď zásoby ze sudů! Přetáhni kartičky do správných lodních sudů nebo je hoď přes palubu.",
    bg: "linear-gradient(160deg, #451a03 0%, #78350f 55%, #3b1704 100%)",
  },
  3: {
    title: "3. Plavba úžinou nebezpečných útesů",
    desc: "Kormidluj loď správným směrem! Vyber pravopisně bezchybnou větu a vyhni se útesům.",
    bg: "linear-gradient(160deg, #064e3b 0%, #0f766e 55%, #115e59 100%)",
  },
  4: {
    title: "4. Lodní deník kapitána Pýchače",
    desc: "V každém zápisu v lodním deníku jsou 4 pravopisné chyby. Klikni na ně a oprav je!",
    bg: "linear-gradient(160deg, #422006 0%, #713f12 55%, #361904 100%)",
  },
  5: {
    title: "5. Pirátské přesmyčky z láhve",
    desc: "Rozlušti zpřeházená písmena ze staré láhve a napiš správně vyjmenované nebo příbuzné slovo po P!",
    bg: "linear-gradient(160deg, #1e1b4b 0%, #312e81 55%, #1e3a8a 100%)",
  },
};

function openStation(id) {
  const backBtn = document.getElementById("btn-back-map");
  const guideWidget = document.getElementById("guide-widget");
  if (guideWidget) guideWidget.classList.remove("hidden");

  const bubble = document.getElementById("guide-bubble");
  if (bubble) bubble.classList.add("hidden");

  if (backBtn) backBtn.classList.remove("invisible-slot");
  state.currentStation = id;
  const cfg = stationConfigs[id];
  if (!cfg) return;

  document.getElementById("screen-map").classList.add("hidden");
  document.getElementById("screen-station").classList.remove("hidden");
  document.getElementById("station-feedback").classList.add("hidden");

  document.getElementById("station-title").textContent = cfg.title;
  document.getElementById("station-desc").textContent = cfg.desc;
  document.getElementById("station-bg").style.background = cfg.bg;

  const body = document.getElementById("station-body");
  body.innerHTML = "";

  if (id === 1) renderCannon(body);
  if (id === 2) renderBarrels(body);
  if (id === 3) renderVoyage(body);
  if (id === 4) renderLogbook(body);
  if (id === 5) renderCiphers(body);
}

/* === MINIHRA 1: PIRÁTSKÁ DĚLA V PŘÍSTAVU (15 VĚT – VÝZNAMOVÉ DVOJICE PO P) === */
function renderCannon(container) {
  const questions = [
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
      sentence: "Děti hrály v přístavu na schovávanou a Honzík šel ___ ke stěžni.",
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
  let idx = 0;

  function draw() {
    const q = questions[idx];
    state.currentHint = q.hint;
    container.innerHTML = `
      <div class="cannon-arena">
        <div class="cannon-sentence-card">
          <div class="step-counter">Výstřel ${idx + 1} z ${questions.length}</div>
          <div>${q.sentence}</div>
        </div>
        <div class="targets-row">
          ${q.options
            .map(
              (opt) => `
            <button class="ship-target-btn" data-val="${opt}">
              <span class="target-sail">⛵</span>
              <span class="target-word">${opt}</span>
              <span class="target-sub">💥 Vystřelit na plachtu</span>
            </button>
          `,
            )
            .join("")}
        </div>
        <div class="cannon-deck">💣 Pirátské dělo nabito • Vyber správný cíl!</div>
      </div>
    `;
    container.querySelectorAll(".ship-target-btn").forEach((btn) => {
      btn.onclick = () => {
        if (btn.dataset.val === q.correct) {
          playSuccess();
          idx++;
          if (idx < questions.length) {
            document.getElementById("station-feedback").classList.add("hidden");
            draw();
          } else {
            completeStation(1);
          }
        } else {
          recordMistake(
            "1. Pirátská děla",
            `ve větě „${q.sentence}“ patří slovo „${q.correct}“`,
          );
          playError();
          showFeedback(
            "Dělová koule minula cíl! Zkus druhou plachtu (nebo klikni na papouška Pepu vpravo dole).",
            false,
          );
        }
      };
    });
  }

  draw();
}

/* === MINIHRA 2: LODNÍ PODPALUBÍ SE SUDY + PŘES PALUBU (2 KOLA) === */
function renderBarrels(container) {
  const rounds = [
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
        { text: "pyšný", target: "PYSCHA", hint: "„pyšný“ souvisí se slovem PÝCHA → sud PÝCHA." },
        { text: "přepych", target: "PYSCHA", hint: "„přepych“ (velký luxus) patří do sudu PÝCHA." },
        { text: "pytlík", target: "PYTEL", hint: "„pytlík“ je malý pytel → sud PYTEL." },
        { text: "pytlák", target: "PYTEL", hint: "„pytlák“ souvisí se slovem pytel → sud PYTEL." },
        { text: "ptakopysk", target: "PYSK", hint: "„ptakopysk“ má pysk jako zobák → sud PYSK." },
        { text: "pyskatý", target: "PYSK", hint: "„pyskatý“ (s velkými pysky) → sud PYSK." },
        { text: "netopýří", target: "NETOPYR", hint: "„netopýří“ patří do sudu NETOPÝR." },
        { text: "netopýrek", target: "NETOPYR", hint: "„netopýrek“ je malý netopýr → sud NETOPÝR." },
        { text: "slepýší", target: "SLEPYS", hint: "„slepýší“ souvisí se slepýšem → sud SLEPÝŠ." },
        { text: "slepýšek", target: "SLEPYS", hint: "„slepýšek“ je malý slepýš → sud SLEPÝŠ." },
        { text: "píchat", target: "TRAP", hint: "Chyták! „píchat“ (měkké Í) nesouvisí s pýchou → hoď ho přes palubu!" },
        { text: "pískat", target: "TRAP", hint: "Chyták! „pískat“ (měkké Í) nesouvisí s pyskem → hoď ho přes palubu!" },
        { text: "slepíš", target: "TRAP", hint: "Chyták! „slepíš“ papír (měkké Í) nesouvisí se slepýšem → hoď ho přes palubu!" },
        { text: "pírko", target: "TRAP", hint: "Chyták! Ptačí „pírko“ (měkké Í) nepatří do žádného sudu → hoď ho přes palubu!" },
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
        { text: "opylovat", target: "PYL", hint: "„opylovat“ květy souvisí se slovem pyl → sud PYL." },
        { text: "pylový", target: "PYL", hint: "„pylový“ patří do sudu PYL." },
        { text: "kopýtko", target: "KOPYTO", hint: "„kopýtko“ je malé kopyto → sud KOPYTO." },
        { text: "sudokopytník", target: "KOPYTO", hint: "„sudokopytník“ (zvíře s kopyty) → sud KOPYTO." },
        { text: "klopýtnutí", target: "KLOPYTAT", hint: "„klopýtnutí“ patří do sudu KLOPÝTAT." },
        { text: "neklopýtej", target: "KLOPYTAT", hint: "„neklopýtej“ souvisí se slovem klopýtat → sud KLOPÝTAT." },
        { text: "třpytivý", target: "TRPYTIT", hint: "„třpytivý“ (lesklý) patří do sudu TŘPYTIT SE." },
        { text: "třpytka", target: "TRPYTIT", hint: "„třpytka“ se třpytí → sud TŘPYTIT SE." },
        { text: "zpytování", target: "ZPYTOVAT", hint: "„zpytování“ patří do sudu ZPYTOVAT." },
        { text: "nevyzpytatelný", target: "ZPYTOVAT", hint: "„nevyzpytatelný“ souvisí se slovem zpytovat → sud ZPYTOVAT." },
        { text: "pilník", target: "TRAP", hint: "Chyták! „pilník“ (měkké I) nesouvisí s pylem → hoď ho přes palubu!" },
        { text: "pít", target: "TRAP", hint: "Chyták! „pít“ vodu (měkké Í) není vyjmenované slovo → hoď ho přes palubu!" },
        { text: "písek", target: "TRAP", hint: "Chyták! „písek“ (měkké Í) nepatří do žádného sudu → hoď ho přes palubu!" },
        { text: "píseň", target: "TRAP", hint: "Chyták! „píseň“ (měkké Í) není vyjmenované slovo po P → hoď ho přes palubu!" },
      ],
    },
  ];

  rounds.forEach((r) => r.words.sort(() => Math.random() - 0.5));

  let roundIdx = 0;
  let trapItems = [];
  let selectedWordIdx = null;

  function updateHint() {
    const r = rounds[roundIdx];
    const nextWord = r.words.find((w) => !w.done);
    if (nextWord) {
      state.currentHint = `Kartička „${nextWord.text}“: ${nextWord.hint}`;
    }
  }

  function handlePlace(wordIdx, targetId) {
    const r = rounds[roundIdx];
    const word = r.words[wordIdx];
    if (!word || word.done) return;

    if (word.target === targetId) {
      word.done = true;
      selectedWordIdx = null;
      if (targetId === "TRAP") {
        trapItems.push(word.text);
      } else {
        const chest = r.chests.find((c) => c.id === targetId);
        if (chest) chest.items.push(word.text);
      }
      document.getElementById("station-feedback").classList.add("hidden");
      playSuccess();

      if (r.words.every((w) => w.done)) {
        roundIdx++;
        if (roundIdx < rounds.length) {
          trapItems = [];
          draw();
          showFeedback(
            "Skvěle! První pětice sudů je naplněná. Teď druhá pětice slov po P!",
            true,
          );
        } else {
          drawFinished();
          completeStation(2);
        }
      } else {
        draw();
      }
    } else {
      recordMistake(
        "2. Lodní podpalubí",
        `slovo „${word.text}“ nepatří do zvoleného sudu`,
      );
      playError();
      if (word.target === "TRAP") {
        showFeedback(
          `Pozor! Slovo „${word.text}“ je chyták a nepatří do žádného sudu. Hoď ho přes palubu do moře!`,
          false,
        );
      } else {
        showFeedback(
          `Slovo „${word.text}“ do tohoto sudu nepatří! Zkus jiný sud.`,
          false,
        );
      }
    }
  }

  function drawFinished() {
    container.innerHTML = `
      <div class="cannon-sentence-card" style="margin-bottom: 0;">
        <div class="step-counter">Hotovo: 2 / 2 náklady sudů</div>
        <div>Výborně! Roztřídil jsi všechny zásoby v podpalubí bez jediné chyby!</div>
      </div>
    `;
  }

  function draw() {
    const r = rounds[roundIdx];
    updateHint();
    const remaining = r.words.filter((w) => !w.done).length;

    container.innerHTML = `
      <div style="text-align: center; margin-bottom: 8px;">
        <span class="step-counter">Náklad ${roundIdx + 1} / ${rounds.length} (${r.title}) • Zbývá kartiček: ${remaining}</span>
      </div>

      <div class="drag-words-pool" id="words-pool">
        ${r.words
          .map((w, i) =>
            w.done
              ? ""
              : `
          <div class="drag-card ${selectedWordIdx === i ? "selected-card" : ""}" draggable="true" data-i="${i}">
            🪙 ${w.text}
          </div>
        `,
          )
          .join("")}
      </div>

      <div class="five-chests-row">
        ${r.chests
          .map(
            (c) => `
          <div class="chest-dropzone chest-mini" data-target="${c.id}">
            <div class="chest-emoji-icon">🛢️</div>
            <h4>${c.title}</h4>
            <div class="chest-items">
              ${c.items.map((t) => `<span class="sorted-badge">${t}</span>`).join("")}
            </div>
          </div>
        `,
          )
          .join("")}
      </div>

      <div class="chest-dropzone trap-zone" data-target="TRAP">
        <div class="trap-header">🌊 <strong>Přes palubu (nepříbuzná slova)</strong> – sem odlož chytáky s měkkým I/Í</div>
        <div class="chest-items">
          ${trapItems.map((t) => `<span class="trap-badge">${t}</span>`).join("")}
        </div>
      </div>
    `;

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
        const targetEl = document.elementFromPoint(
          touch.clientX,
          touch.clientY,
        );
        const zone = targetEl ? targetEl.closest(".chest-dropzone") : null;
        if (zone) handlePlace(idx, zone.dataset.target);
      });
    });

    container.querySelectorAll(".chest-dropzone").forEach((zone) => {
      zone.addEventListener("click", () => {
        if (selectedWordIdx !== null) {
          handlePlace(selectedWordIdx, zone.dataset.target);
        }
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
        const idx = Number(e.dataTransfer.getData("text/plain"));
        handlePlace(idx, zone.dataset.target);
      });
    });
  }

  draw();
}

/* === MINIHRA 3: PLAVBA ÚŽINOU ÚTESŮ (15 KROKŮ, CHOBOTNICE + KROK ZPĚT) === */
function renderVoyage(container) {
  const pathCoords = [
    [0, 0],
    [1, 0],
    [2, 0],
    [3, 0],
    [4, 0],
    [4, 1],
    [3, 1],
    [2, 1],
    [1, 1],
    [0, 1],
    [0, 2],
    [1, 2],
    [2, 2],
    [3, 2],
    [4, 2],
    [4, 3],
  ];

  const steps = [
    {
      prompt: "1. Kormidluj! Vyber pravopisně správnou větu:",
      good: { label: "Na hladině zátoky se třpytila ranní sluneční záře.", hint: "„třpytila“ (TŘPYTIT SE) → tvrdé Y." },
      bad: { label: "Zlaté mince se třpitily na dně truhly.", hint: "Chyba! „třpytit se“ je vyjmenované slovo po P → tvrdé Y." },
    },
    {
      prompt: "2. Která věta je napsaná bez chyby?",
      good: { label: "Na pobřeží ostrova se táhl jemný bílý písek.", hint: "„písek“ není vyjmenované slovo po P → měkké Í." },
      bad: { label: "Vlny vyvrhly na pýsek starou dřevěnou bednu.", hint: "Chyba! Slovo „písek“ není vyjmenované slovo → měkké Í." },
    },
    {
      prompt: "3. Kudy vede bezpečný průplav dál?",
      good: { label: "Z temné skalní jeskyně vyletěl černý netopýr.", hint: "„netopýr“ je vyjmenované slovo po P → tvrdé Ý." },
      bad: { label: "Pod stropem podpalubí spal zavěšený netopír.", hint: "Chyba! „netopýr“ je vyjmenované slovo po P → tvrdé Ý." },
    },
    {
      prompt: "4. Pozor na útesy! Která věta je správně?",
      good: { label: "Námořníci si při práci na palubě zpívali veselou píseň.", hint: "„zpívali“ a „píseň“ mají měkké Í." },
      bad: { label: "Papoušek opakoval známou pirátskou pýseň.", hint: "Chyba! Slovo „píseň“ není vyjmenované slovo → měkké Í." },
    },
    {
      prompt: "5. Vyber správný kurz na dalším rozcestí:",
      good: { label: "Kůň v přístavu hlasitě zadupal tvrdým kopytem.", hint: "„kopytem“ (KOPYTO) → tvrdé Y." },
      bad: { label: "Zvíře zanechalo v písku otisk svého kopita.", hint: "Chyba! „kopyto“ je vyjmenované slovo po P → tvrdé Y." },
    },
    {
      prompt: "6. Dávej pozor na i/y. Která věta platí?",
      good: { label: "Z křídla racka spadlo na palubu malé bílé pírko.", hint: "„pírko“ (od peří) není vyjmenované slovo → měkké Í." },
      bad: { label: "Kapitán měl za kloboukem dlouhé pýrko.", hint: "Chyba! Slovo „pírko“ není vyjmenované slovo po P → měkké Í." },
    },
    {
      prompt: "7. Který maják ukazuje správnou větu?",
      good: { label: "Plavčík nesl těžkou bednu a klopýtl o smotané lano.", hint: "„klopýtl“ (KLOPÝTAT) → tvrdé Ý." },
      bad: { label: "Na kamenité stezce jsem nešťastně klopítl.", hint: "Chyba! „klopýtat“ je vyjmenované slovo po P → tvrdé Ý." },
    },
    {
      prompt: "8. Jsi v polovině plavby! Vyber správnou větu:",
      good: { label: "Tesař vzal do ruky ostrou pilu a opravil stěžeň.", hint: "Nástroj „pila“ není vyjmenované slovo po P → měkké I." },
      bad: { label: "Piráti přeřezali dřevěnou závoru velkou pylou.", hint: "Chyba! Nástroj „pila“ není vyjmenované slovo → měkké I." },
    },
    {
      prompt: "9. Která věta je bez pravopisné chyby?",
      good: { label: "V daleké Austrálii žije podivuhodný ptakopysk.", hint: "„ptakopysk“ souvisí se slovem PYSK → tvrdé Y." },
      bad: { label: "Kůň natáhl měkký pisk pro jablko.", hint: "Chyba! „pysk“ je vyjmenované slovo po P → tvrdé Y." },
    },
    {
      prompt: "10. Kudy povede další míle plavby?",
      good: { label: "U staré chatrče na ostrově rostl hustý plevelný pýr.", hint: "„pýr“ je vyjmenované slovo po P → tvrdé Ý." },
      bad: { label: "Záhony kolem přístavu zarostly vysokým pírem.", hint: "Chyba! Plevel „pýr“ je vyjmenované slovo po P → tvrdé Ý." },
    },
    {
      prompt: "11. Pozor na chytáky! Která věta je správně?",
      good: { label: "Včela opylovala rozkvetlé stromy na pobřeží.", hint: "„opylovala“ (od PYL) má tvrdé Y." },
      bad: { label: "Motýl opiloval květ exotické rostliny.", hint: "Chyba! Od slova PYL píšeme „opylovat“ s tvrdým Y." },
    },
    {
      prompt: "12. Vyber správnou větu na námořní bóji:",
      good: { label: "Zajatý korzár musel dlouho zpytovat své svědomí.", hint: "„zpytovat“ je vyjmenované slovo po P → tvrdé Y." },
      bad: { label: "Počasí na širém moři bylo zcela nevyzpitatelné.", hint: "Chyba! Slovo „zpytovat“ je vyjmenované slovo po P → tvrdé Y." },
    },
    {
      prompt: "13. Zbývají poslední tři míle! Která věta je správně?",
      good: { label: "Na vyhřátém kameni u stezky se kroutil malý slepýš.", hint: "„slepýš“ je vyjmenované slovo po P → tvrdé Ý." },
      bad: { label: "Vysokou trávou se tiše plazil lesklý slepíš.", hint: "Chyba! Zvíře „slepýš“ je vyjmenované slovo po P → tvrdé Ý." },
    },
    {
      prompt: "14. Předposlední útes! Otevři správnou větu:",
      good: { label: "Kuchař vytáhl ze spižírny plný pytel sucharů.", hint: "„pytel“ je vyjmenované slovo po P → tvrdé Y." },
      bad: { label: "Na zádech nesl těžký pitel zásob.", hint: "Chyba! „pytel“ je vyjmenované slovo po P → tvrdé Y." },
    },
    {
      prompt: "15. Poslední míle do přístavu! Která věta je bez chyby?",
      good: { label: "Pýcha předchází pád, varoval starý kormidelník.", hint: "„Pýcha“ je hned první vyjmenované slovo po P → tvrdé Ý." },
      bad: { label: "Kapitán byl tak pišný, že neposlouchal rady posádky.", hint: "Chyba! „pyšný“ souvisí se slovem PÝCHA → tvrdé Y." },
    },
  ];

  let stepIdx = 0;
  let hasOctopus = false;
  let swapOrder = false;

  function renderSvgSea(currentStep, showOctopus) {
    const cols = 5;
    const rows = 4;
    const cell = 58;
    const pad = 14;
    const w = cols * cell + pad * 2;
    const h = rows * cell + pad * 2;

    const isPath = (c, r) =>
      pathCoords.some(([pc, pr]) => pc === c && pr === r);
    const isVisited = (c, r) =>
      pathCoords
        .slice(0, currentStep + 1)
        .some(([pc, pr]) => pc === c && pr === r);

    let cellsSvg = "";
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = pad + c * cell;
        const y = pad + r * cell;
        if (!isPath(c, r)) {
          cellsSvg += `
            <rect x="${x + 2}" y="${y + 2}" width="${cell - 4}" height="${cell - 4}" rx="10"
                  fill="url(#reefGrad)" stroke="#0f172a" stroke-width="2" />
            <text x="${x + cell / 2}" y="${y + cell / 2 + 6}" text-anchor="middle" font-size="18">🪨</text>
          `;
        } else {
          const visited = isVisited(c, r);
          cellsSvg += `
            <rect x="${x + 2}" y="${y + 2}" width="${cell - 4}" height="${cell - 4}" rx="10"
                  fill="${visited ? "rgba(254, 243, 199, 0.96)" : "rgba(224, 242, 254, 0.85)"}"
                  stroke="${visited ? "#f59e0b" : "#38bdf8"}" stroke-width="${visited ? "2.5" : "1.5"}" />
          `;
        }
      }
    }

    const goalCoord = pathCoords[pathCoords.length - 1];
    const goalX = pad + goalCoord[0] * cell + cell / 2;
    const goalY = pad + goalCoord[1] * cell + cell / 2;

    const curCoord = pathCoords[currentStep];
    const playerX = pad + curCoord[0] * cell + cell / 2;
    const playerY = pad + curCoord[1] * cell + cell / 2;

    return `
      <svg viewBox="0 0 ${w} ${h}" class="maze-svg-board" aria-label="Plavba úžinou útesů">
        <defs>
          <linearGradient id="reefGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#334155" />
            <stop offset="100%" stop-color="#1e293b" />
          </linearGradient>
          <filter id="softShadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="2" stdDeviation="2.5" flood-color="#000" flood-opacity="0.35"/>
          </filter>
        </defs>

        <rect x="3" y="3" width="${w - 6}" height="${h - 6}" rx="18"
              fill="#0c4a6e" stroke="#f59e0b" stroke-width="4" />

        ${cellsSvg}

        <text x="${pad + cell / 2}" y="${pad + 13}" text-anchor="middle" font-size="9" font-weight="800" fill="#0c4a6e">START</text>

        <g transform="translate(${goalX}, ${goalY})">
          <circle r="19" fill="#fef08a" opacity="0.95" />
          <text y="7" text-anchor="middle" font-size="22">🏝️</text>
        </g>

        <g transform="translate(${playerX}, ${playerY})" filter="url(#softShadow)">
          <circle r="20" fill="${showOctopus ? "#fee2e2" : "#fffbeb"}" stroke="${showOctopus ? "#dc2626" : "#d97706"}" stroke-width="3" />
          <text y="7" text-anchor="middle" font-size="22">${showOctopus ? "🐙" : "⛵"}</text>
        </g>
      </svg>
    `;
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
        container.innerHTML = `
          <div class="maze-layout">
            ${renderSvgSea(steps.length, false)}
            <div class="maze-controls-card">
              <div class="step-counter">Přístav dosažen! ${steps.length} / ${steps.length} mil</div>
              <p class="maze-prompt">⛵ Pirátská loď bezpečně proplula celou úžinou útesů!</p>
            </div>
          </div>
        `;
        completeStation(3);
      } else {
        draw();
      }
    } else {
      recordMistake("3. Úžina útesů", s.bad.hint);
      playError();
      hasOctopus = true;
      if (stepIdx > 0) {
        stepIdx--;
      }
      swapOrder = Math.random() > 0.5;
      draw();
      showFeedback(`${s.bad.hint} Chobotnice zatlačila loď o útes zpět!`, false);
    }
  }

  function draw() {
    const s = steps[stepIdx];
    state.currentHint = s.good.hint;

    const btnGood = `<button class="maze-sign-btn" onclick="window._voyagePick(true)">🧭 ${s.good.label}</button>`;
    const btnBad = `<button class="maze-sign-btn" onclick="window._voyagePick(false)">🧭 ${s.bad.label}</button>`;

    container.innerHTML = `
      <div class="maze-layout">
        ${renderSvgSea(stepIdx, hasOctopus)}

        <div class="maze-controls-card">
          <div class="step-counter">Míle ${stepIdx + 1} z ${steps.length}</div>
          <p class="maze-prompt">${s.prompt}</p>
          <div class="maze-signs-col">
            ${swapOrder ? btnBad + btnGood : btnGood + btnBad}
          </div>
        </div>
      </div>
    `;
  }

  window._voyagePick = choose;
  draw();
}

/* === MINIHRA 4: LODNÍ DENÍK KAPITÁNA PÝCHAČE (3 HLÁŠENÍ, OZNAČ 4 CHYBY) === */
function renderLogbook(container) {
  const letters = [
    {
      title: "1. zápis: Přistání v Pirátské zátoce",
      hint: "Pozor na chytáky! Slova „písek“, „pírko“ a „píchá“ jsou napsaná správně. Najdi 4 chyby ve vyjmenovaných slovech po P.",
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
      hint: "Nenech se nachytat! Slova „pískat“, „pilu“ a „pilně“ mají měkké i/í správně. Hledej 4 chyby v ostatních slovech po P.",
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
      hint: "Pozor na chytáky! Slova „pít“, „píseň“ a „pípata“ jsou správně. Najdi 4 chyby ve vyjmenovaných a příbuzných slovech po P.",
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

  let letterIdx = 0;
  let selected = new Set();
  let evaluated = false;

  function toggleWord(idx) {
    if (evaluated) return;
    document.getElementById("station-feedback").classList.add("hidden");

    if (selected.has(idx)) {
      selected.delete(idx);
    } else {
      if (selected.size >= 4) {
        showFeedback(
          "Už máš označená 4 slova! Pokud chceš vybrat jiné, nejprve jedno z nich odklikni.",
          false,
        );
        return;
      }
      selected.add(idx);
    }
    draw();
  }

  function submitLetter() {
    if (evaluated) return;
    if (selected.size < 4) {
      showFeedback(
        `Označil jsi zatím jen ${selected.size} ze 4 slov. Najdi všechna 4 chybná slova!`,
        false,
      );
      return;
    }

    const cur = letters[letterIdx];
    let correctCount = 0;
    selected.forEach((idx) => {
      if (cur.tokens[idx].err) correctCount++;
    });

    if (correctCount === 4) {
      evaluated = true;
      playSuccess();
      draw();
      if (letterIdx < letters.length - 1) {
        showFeedback(
          "Výborně! Našel a opravil jsi všechny 4 chyby v lodním deníku!",
          true,
        );
      } else {
        completeStation(4);
      }
    } else {
      recordMistake(
        "4. Kapitánův deník",
        `v textu „${cur.title}“ se nepodařilo napoprvé označit všechny 4 chyby`,
      );
      playError();
      evaluated = true;
      draw();
      showFeedback(
        `Správně jsi našel ${correctCount} ze 4 chyb (červeně jsou označené omyly). Zkus zápis opravit znovu!`,
        false,
      );
    }
  }

  function retryLetter() {
    selected.clear();
    evaluated = false;
    document.getElementById("station-feedback").classList.add("hidden");
    draw();
  }

  function nextLetter() {
    letterIdx++;
    selected.clear();
    evaluated = false;
    document.getElementById("station-feedback").classList.add("hidden");
    draw();
  }

  function draw() {
    const cur = letters[letterIdx];
    state.currentHint = cur.hint;

    const allCorrect =
      evaluated &&
      [...selected].every((idx) => cur.tokens[idx].err) &&
      selected.size === 4;

    const wordsHtml = cur.tokens
      .map((tok, idx) => {
        const isSel = selected.has(idx);
        let cls = "book-word";
        let displayText = tok.t;

        if (!evaluated) {
          if (isSel) cls += " book-word-selected";
        } else {
          if (isSel && tok.err) {
            cls += " found-error";
            displayText = tok.fix;
          } else if (isSel && !tok.err) {
            cls += " book-word-wrong";
          }
        }

        return `<span class="${cls}" onclick="window._bookToggle(${idx})">${displayText}</span>`;
      })
      .join(" ");

    let actionBtnHtml = "";
    if (!evaluated) {
      actionBtnHtml = `
        <button class="btn-primary" onclick="window._bookSubmit()">
          ✉️ Zkontrolovat zápis v deníku (${selected.size}/4)
        </button>
      `;
    } else if (allCorrect && letterIdx < letters.length - 1) {
      actionBtnHtml = `
        <button class="btn-primary" onclick="window._bookNext()">
          Další list deníku (${letterIdx + 2}/${letters.length}) ➡
        </button>
      `;
    } else if (!allCorrect) {
      actionBtnHtml = `
        <button class="btn-primary" onclick="window._bookRetry()">
          🔄 Opravit výběr v tomto zápisu
        </button>
      `;
    }

    container.innerHTML = `
      <div style="text-align: center; margin-bottom: 10px;">
        <span class="step-counter">List ${letterIdx + 1} z ${letters.length}: ${cur.title} • Označeno: ${selected.size} / 4 slov</span>
      </div>

      <div class="book-page">
        ${wordsHtml}
      </div>

      <div style="text-align: center; margin-top: 14px;">
        ${actionBtnHtml}
      </div>
    `;
  }

  window._bookToggle = toggleWord;
  window._bookSubmit = submitLetter;
  window._bookRetry = retryLetter;
  window._bookNext = nextLetter;
  draw();
}

/* === NOVÁ MINIHRA 5: PIRÁTSKÉ PŘESMYČKY Z LÁHVE (10 ŠIFER PO P) === */
function renderCiphers(container) {
  const puzzles = [
    {
      scrambled: ["R", "Ý", "P", "O", "T", "E", "N"],
      clue: "Noční létající savec, který spí zavěšený hlavou dolů v jeskyni.",
      answer: "netopýr",
      hint: "Začíná na NETO- a končí na -PÝR (vyjmenované slovo po P s tvrdým Ý).",
      explain: "Výborně! „netopýr“ je vyjmenované slovo po P → píšeme tvrdé Ý.",
    },
    {
      scrambled: ["Š", "Ý", "P", "E", "L", "S"],
      clue: "Beznohý ještěr s lesklým tělem, kterého si lidé často pletou s hadem.",
      answer: "slepýš",
      hint: "Začíná na SLE- a končí na -PÝŠ (vyjmenované slovo po P s tvrdým Ý).",
      explain: "Skvěle! „slepýš“ je vyjmenované slovo po P → píšeme tvrdé Ý.",
    },
    {
      scrambled: ["O", "T", "Y", "P", "O", "K"],
      clue: "Tvrdý rohovitý útvar na konci nohou koně, jelena nebo prasete.",
      answer: "kopyto",
      hint: "Slovo má 6 písmen, začíná na KO- a je v něm tvrdé Y.",
      explain: "Přesně tak! „kopyto“ je vyjmenované slovo po P → píšeme tvrdé Y.",
    },
    {
      scrambled: ["A", "H", "C", "Ý", "P"],
      clue: "První vyjmenované slovo po P, které označuje namyšlenost a domýšlivost.",
      answer: "pýcha",
      hint: "Má 5 písmen, začíná na PÝ- a končí na -CHA.",
      explain: "Paráda! „pýcha“ stojí hned na začátku vyjmenovaných slov po P → tvrdé Ý.",
    },
    {
      scrambled: ["L", "E", "T", "Y", "P"],
      clue: "Velký látkový nebo papírový vak, ve kterém se přenáší mouka nebo poklad.",
      answer: "pytel",
      hint: "Má 5 písmen, začíná na PY- a souvisí se slovem „pytlík“.",
      explain: "Správně! „pytel“ je vyjmenované slovo po P → píšeme tvrdé Y.",
    },
    {
      scrambled: ["K", "S", "Y", "P", "O", "K", "A", "T", "P"],
      clue: "Podivuhodný australský savec se zobákem podobným kachnímu.",
      answer: "ptakopysk",
      hint: "Složené slovo: ptako- + vyjmenované slovo PYSK.",
      explain: "Výborně! „ptakopysk“ je příbuzné k vyjmenovanému slovu PYSK → tvrdé Y.",
    },
    {
      scrambled: ["T", "A", "T", "Ý", "P", "O", "L", "K"],
      clue: "Sloveso, které znamená zakopnout při chůzi o kámen nebo kořen.",
      answer: "klopýtat",
      hint: "Začíná na KLO- a má v sobě tvrdé Ý (vyjmenované slovo po P).",
      explain: "Skvěle! „klopýtat“ je vyjmenované slovo po P → píšeme tvrdé Ý.",
    },
    {
      scrambled: ["T", "A", "K", "Y", "P"],
      clue: "Sloveso, které znamená nést následky nebo trest za nějaký zlý čin.",
      answer: "pykat",
      hint: "Má 5 písmen, začíná na PY- a končí na -KAT.",
      explain: "Přesně tak! „pykat“ je vyjmenované slovo po P → píšeme tvrdé Y.",
    },
    {
      scrambled: ["K", "Á", "L", "T", "Y", "P"],
      clue: "Člověk, který tajně a bez povolení loví v lese zvěř (nosil ji v pytli).",
      answer: "pytlák",
      hint: "Slovo příbuzné k vyjmenovanému slovu PYTEL (začíná na PY-).",
      explain: "Paráda! „pytlák“ je slovo příbuzné ke slovu PYTEL → tvrdé Y.",
    },
    {
      scrambled: ["Ý", "N", "Š", "Y", "P"],
      clue: "Přídavné jméno odvozené od prvního vyjmenovaného slova po P (pýcha).",
      answer: "pyšný",
      hint: "Má 5 písmen, začíná na PY- a končí na -ŠNÝ.",
      explain: "Výborně! „pyšný“ je slovo příbuzné ke slovu PÝCHA → tvrdé Y.",
    },
  ];

  let idx = 0;
  let solved = false;

  function checkAnswer() {
    if (solved) return;
    const inp = document.getElementById("cipher-user-input");
    if (!inp) return;
    const val = inp.value.trim().toLowerCase();
    const p = puzzles[idx];

    if (!val) {
      showFeedback("Napiš nejprve vyluštěné slovo do okénka!", false);
      return;
    }

    if (val === p.answer) {
      solved = true;
      document.getElementById("station-feedback").classList.add("hidden");
      playSuccess();
      draw();
      if (idx === puzzles.length - 1) {
        completeStation(5);
      }
    } else {
      recordMistake(
        "5. Šifry z láhve",
        `u přesmyčky „${p.scrambled.join("")}“ zadáno „${val}“ místo „${p.answer}“`,
      );
      playError();
      showFeedback(
        `To ještě není přesně ono (zkontroluj i/y nebo pořadí písmen). Klikni na papouška Pepu pro nápovědu!`,
        false,
      );
    }
  }

  function nextPuzzle() {
    idx++;
    solved = false;
    document.getElementById("station-feedback").classList.add("hidden");
    draw();
  }

  function draw() {
    const p = puzzles[idx];
    state.currentHint = `Nápověda k ${idx + 1}. šifře: ${p.hint}`;

    container.innerHTML = `
      <div class="cipher-arena">
        <div class="cipher-card">
          <div class="step-counter">Šifra z láhve ${idx + 1} z ${puzzles.length}</div>
          <p class="cipher-clue">🍾 Vzkaz v láhvi: <strong>${p.clue}</strong></p>

          <div class="scrambled-tiles">
            ${p.scrambled.map((ch) => `<span class="letter-tile">${ch}</span>`).join("")}
          </div>

          ${
            solved
              ? `
            <div class="cipher-solved-box">
              <div>✅ <strong>${p.answer.toUpperCase()}</strong> – ${p.explain}</div>
              ${
                idx < puzzles.length - 1
                  ? `<button class="btn-primary" style="margin-top: 12px;" onclick="window._cipherNext()">Další láhev (${idx + 2}/${puzzles.length}) ➡</button>`
                  : ""
              }
            </div>
          `
              : `
            <div class="cipher-input-row">
              <input
                type="text"
                id="cipher-user-input"
                class="cipher-input"
                placeholder="Napiš vyluštěné slovo..."
                autocomplete="off"
              />
              <button class="btn-primary" onclick="window._cipherCheck()">
                Ověřit šifru 🗝️
              </button>
            </div>
          `
          }
        </div>
      </div>
    `;

    const inp = document.getElementById("cipher-user-input");
    if (inp) {
      setTimeout(() => inp.focus(), 60);
      inp.addEventListener("keydown", (e) => {
        if (e.key === "Enter") checkAnswer();
      });
    }
  }

  window._cipherCheck = checkAnswer;
  window._cipherNext = nextPuzzle;
  draw();
}

/* === FINÁLNÍ TRUHLA SE ZÁMKEM === */
function openChestModal() {
  const errEl = document.getElementById("chest-error");
  const inputEl = document.getElementById("final-code-input");
  const modalEl = document.getElementById("modal-chest");

  if (errEl) errEl.classList.add("hidden");
  if (inputEl) {
    inputEl.value = "";
    setTimeout(() => inputEl.focus(), 100);
  }
  if (modalEl) modalEl.classList.remove("hidden");
}

function closeChestModal() {
  document.getElementById("modal-chest").classList.add("hidden");
}

function checkChestCode() {
  const val = document.getElementById("final-code-input").value.trim();
  if (val === FINAL_CODE) {
    closeChestModal();
    showVictory();
  } else {
    state.mistakes++;
    playError();
    document.getElementById("chest-error").classList.remove("hidden");
  }
}

document
  .getElementById("final-code-input")
  ?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") checkChestCode();
  });

/* === VÍTĚZSTVÍ A ODESLÁNÍ VÝSLEDKŮ === */
function sendResultsToGoogleSheet() {
  if (!GOOGLE_SHEET_URL) return;
  fetch(GOOGLE_SHEET_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      event: "finish_game_pirati_p",
      date: new Date().toISOString(),
      name: state.playerName,
      classCode: state.classCode || "Volná hra",
      mode: state.mode,
      mistakesCount: state.mistakes,
      mistakes: state.mistakeDetails.join(" | "),
    }),
  }).catch(() => {});
}

function showVictory() {
  const guideWidget = document.getElementById("guide-widget");
  if (guideWidget) guideWidget.classList.add("hidden");
  const hubBtn = document.getElementById("hub-floating-btn");
  if (hubBtn) hubBtn.classList.add("hidden");
  document.getElementById("screen-map").classList.add("hidden");
  document.getElementById("top-bar").classList.add("hidden");
  document.getElementById("screen-victory").classList.remove("hidden");
  document.getElementById("diploma-name").textContent = state.playerName;
  document.getElementById("diploma-stats").textContent =
    state.mistakes === 0
      ? "🌟 Perfektní plavba bez jediné chyby!"
      : `Celkem opravených zádrhelů během plavby: ${state.mistakes}`;
  playSuccess();
  sendResultsToGoogleSheet();
}

function toggleGuideHint() {
  const bubble = document.getElementById("guide-bubble");
  const hintEl = document.getElementById("guide-hint");
  if (!bubble) return;
  if (hintEl && state && state.currentHint) {
    hintEl.textContent = state.currentHint;
  }
  bubble.classList.toggle("hidden");
}

/* === ZAVŘENÍ BUBLINY PRŮVODCE KLIKNUTÍM MIMO === */
document.addEventListener("click", (e) => {
  const widget = document.getElementById("guide-widget");
  const bubble = document.getElementById("guide-bubble");
  if (!widget || !bubble || bubble.classList.contains("hidden")) return;

  if (!widget.contains(e.target)) {
    bubble.classList.add("hidden");
  }
});

/* === OBNOVENÍ PŘÍSTUPU PŘI OBNOVENÍ STRÁNKY === */
window.addEventListener("DOMContentLoaded", () => {
  const saved = sessionStorage.getItem("pirati_p_auth");
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (parsed && parsed.classCode) {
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
