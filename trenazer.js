/* ==========================================================================
   PIRÁTSKÝ TRENAŽÉR – Vyjmenovaná slova po P
   (Stejná mapa jako hlavní hra + 5 sad úkolů v každém stanovišti)
   ========================================================================== */
const GOOGLE_SHEET_URL =
  "https://script.google.com/macros/s/AKfycbwBwg2CtPxFq96PVshc6WKBbjFENt6ezbLDys1ENKrdLiVdunr5YVYDbZRTkGBXigHnFA/exec";

const trainerState = {
  playerName: "Plavčík",
  classCode: "",
  level: "standard", // "easy" (3. třída) | "standard" (4. třída)
  discipline: "cannons",
  setIdx: 0, // 0..4 (Sada 1..5)
  completed: {},
  tasks: [],
  idx: 0,
  correct: 0,
  streak: 0,
  bestStreak: 0,
  answered: false,
  soundOn: false,
  mistakeDetails: [],
  resultsSent: false,
};

/* === ZVUKY === */
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playTone(freq, type = "sine", duration = 0.16) {
  if (!trainerState.soundOn) return;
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
  playTone(523.25, "triangle", 0.13);
  setTimeout(() => playTone(659.25, "triangle", 0.13), 110);
  setTimeout(() => playTone(783.99, "triangle", 0.22), 220);
}

function playError() {
  playTone(210, "sawtooth", 0.24);
}

function toggleSound() {
  trainerState.soundOn = !trainerState.soundOn;
  const btn = document.getElementById("btn-sound");
  if (btn) btn.textContent = trainerState.soundOn ? "🔊" : "🔇";
}

function recordTrainerMistake(task) {
  let label = "";
  if (task.type === "cannons" || task.type === "ciphers") {
    label = task.correct;
  } else if (task.type === "barrels") {
    label = task.word;
  } else if (task.type === "voyage") {
    label = task.bad;
  } else if (task.type === "logbook") {
    label = task.fix.replace(/[.,!?]/g, "");
  }
  if (label && !trainerState.mistakeDetails.includes(label)) {
    trainerState.mistakeDetails.push(label);
  }
}

/* === BANKA ÚLOH: 5 STANOVIŠŤ × 5 SAD PO 6 ÚKOLECH === */
const BANK = {
  cannons: [
    // Sada 1
    {
      level: "easy",
      sentence: "Na slunném palouku se vyhříval beznohý ještěr ___.",
      options: ["slepýš", "slepíš"],
      correct: "slepýš",
      explain: "„slepýš“ (zvíře) je vyjmenované slovo po P → tvrdé Ý.",
    },
    {
      level: "easy",
      sentence: "Když roztrženou mapu opatrně ___, můžeme vyplout.",
      options: ["slepýš", "slepíš"],
      correct: "slepíš",
      explain: "„slepíš“ (od slepit) není vyjmenované slovo → měkké Í.",
    },
    {
      level: "easy",
      sentence: "Na květině ulpěl jemný žlutý květový ___.",
      options: ["pyl", "pil"],
      correct: "pyl",
      explain: "„pyl“ je vyjmenované slovo po P → tvrdé Y.",
    },
    {
      level: "easy",
      sentence: "Po dlouhé hlídce měl plavčík žízeň, a tak ___ vodu.",
      options: ["pyl", "pil"],
      correct: "pil",
      explain: "„pil“ (od pít) není vyjmenované slovo → měkké I.",
    },
    {
      level: "easy",
      sentence: "V podpalubí ležel těžký plátěný ___ plný zlaťáků.",
      options: ["pytel", "pitel"],
      correct: "pytel",
      explain: "„pytel“ je vyjmenované slovo po P → tvrdé Y.",
    },
    {
      level: "easy",
      sentence: "Kapitán byl na svou rychlou plachetnici velice ___.",
      options: ["pyšný", "píšný"],
      correct: "pyšný",
      explain: "„pyšný“ (od PÝCHA) → tvrdé Y.",
    },
    // Sada 2
    {
      level: "easy",
      sentence: "Pilné včely létají z květu na květ, aby mohly stromy ___.",
      options: ["opylovat", "opilovat"],
      correct: "opylovat",
      explain: "„opylovat“ (od PYL) → tvrdé Y.",
    },
    {
      level: "easy",
      sentence: "Kovář musel ostrý okraj kotvy pečlivě ___ pilníkem.",
      options: ["opylovat", "opilovat"],
      correct: "opilovat",
      explain: "„opilovat“ (pilníkem) → měkké I.",
    },
    {
      level: "easy",
      sentence: "Zrádný pirát musel za své činy spravedlivě ___.",
      options: ["pykat", "píkat"],
      correct: "pykat",
      explain: "„pykat“ (nést trest) → tvrdé Y.",
    },
    {
      level: "easy",
      sentence: "Děti hrály na schovávanou a Honzík šel ___.",
      options: ["pykat", "píkat"],
      correct: "píkat",
      explain: "„píkat“ (počítat při hře) → měkké Í.",
    },
    {
      level: "easy",
      sentence: "Au, ten ostrý trn kaktusu nepříjemně ___!",
      options: ["pýchá", "píchá"],
      correct: "píchá",
      explain: "„píchá“ (bodá) → měkké Í.",
    },
    {
      level: "easy",
      sentence: "Z papouškova křídla vypadlo barevné ___.",
      options: ["pýrko", "pírko"],
      correct: "pírko",
      explain: "„pírko“ (od peří) → měkké Í.",
    },
    // Sada 3
    {
      level: "easy",
      sentence: "Na pobřeží ostrova rostl odolný plevelný ___.",
      options: ["pýr", "pír"],
      correct: "pýr",
      explain: "„pýr“ (plevel) → tvrdé Ý.",
    },
    {
      level: "easy",
      sentence: "Na břehu hlasitě štěbetala malá žlutá ___.",
      options: ["pýpata", "pípata"],
      correct: "pípata",
      explain: "„pípata“ (od pípat) → měkké Í.",
    },
    {
      level: "easy",
      sentence: "Jelen je lesní ___ s tvrdými kopyty.",
      options: ["sudokopytník", "sudokopitník"],
      correct: "sudokopytník",
      explain: "Souvisí s KOPYTO → tvrdé Y.",
    },
    {
      level: "standard",
      sentence: "Když pirát ztratil rovnováhu, o kámen ___.",
      options: ["klopýtl", "klopítl"],
      correct: "klopýtl",
      explain: "„klopýtat“ → tvrdé Ý.",
    },
    {
      level: "standard",
      sentence: "Po mořské hladině se ___ zlaté sluneční paprsky.",
      options: ["třpytily", "třpitily"],
      correct: "třpytily",
      explain: "„třpytit se“ → tvrdé Y.",
    },
    {
      level: "standard",
      sentence: "V noci z jeskyně vyletěl velký černý ___.",
      options: ["netopýr", "netopír"],
      correct: "netopýr",
      explain: "„netopýr“ → tvrdé Ý.",
    },
    // Sada 4
    {
      level: "standard",
      sentence: "V Austrálii žije vzácný savec ___.",
      options: ["ptakopysk", "ptakopisk"],
      correct: "ptakopysk",
      explain: "Souvisí s PYSK → tvrdé Y.",
    },
    {
      level: "standard",
      sentence: "Tesař vzal do ruky ostrou ___ a přeřezal prkno.",
      options: ["pylu", "pilu"],
      correct: "pilu",
      explain: "Nástroj „pila“ → měkké I.",
    },
    {
      level: "standard",
      sentence: "Na břehu se táhl bílý jemný ___.",
      options: ["pýsek", "písek"],
      correct: "písek",
      explain: "„písek“ není vyjmenované slovo → měkké Í.",
    },
    {
      level: "standard",
      sentence: "Plavčík se musel dlouho ___ své svědomí.",
      options: ["zpytovat", "zpitovat"],
      correct: "zpytovat",
      explain: "„zpytovat“ → tvrdé Y.",
    },
    {
      level: "standard",
      sentence: "Počasí na širém moři bylo úplně ___.",
      options: ["nevyzpytatelné", "nevyzpitatelné"],
      correct: "nevyzpytatelné",
      explain: "Souvisí se ZPYTOVAT → tvrdé Y.",
    },
    {
      level: "standard",
      sentence: "Lesem se potají plížil nebezpečný ___.",
      options: ["pytlák", "pitlák"],
      correct: "pytlák",
      explain: "Příbuzné k PYTEL → tvrdé Y.",
    },
    // Sada 5
    {
      level: "standard",
      sentence: "Na hladině se vlnila modrá ___.",
      options: ["třpytka", "třpitka"],
      correct: "třpytka",
      explain: "Příbuzné k TŘPYTIT SE → tvrdé Y.",
    },
    {
      level: "standard",
      sentence: "Kůň v přístavu zadupal tvrdým ___.",
      options: ["kopytem", "kopitem"],
      correct: "kopytem",
      explain: "„kopyto“ → tvrdé Y.",
    },
    {
      level: "standard",
      sentence: "Stará ___ předchází pád.",
      options: ["pýcha", "pícha"],
      correct: "pýcha",
      explain: "První vyjmenované slovo po P → tvrdé Ý.",
    },
    {
      level: "standard",
      sentence: "Námořníci si zpívali veselou ___.",
      options: ["pýseň", "píseň"],
      correct: "píseň",
      explain: "„píseň“ → měkké Í.",
    },
    {
      level: "standard",
      sentence: "Z malého pytle se vysypaly ___.",
      options: ["pytlíky", "pitlíky"],
      correct: "pytlíky",
      explain: "Příbuzné k PYTEL → tvrdé Y.",
    },
    {
      level: "standard",
      sentence: "Ten žák pracuje vždy velice ___.",
      options: ["pylně", "pilně"],
      correct: "pilně",
      explain: "„pilně“ (píle) → měkké I.",
    },
  ],

  barrels: [
    // Sada 1
    {
      level: "easy",
      word: "pyšný",
      options: ["PÝCHA", "PYTEL", "NETOPÝR", "🌊 Přes palubu"],
      correct: "PÝCHA",
      explain: "„pyšný“ souvisí se slovem PÝCHA.",
    },
    {
      level: "easy",
      word: "pytlík",
      options: ["PÝCHA", "PYTEL", "KOPYTO", "🌊 Přes palubu"],
      correct: "PYTEL",
      explain: "„pytlík“ je malý pytel → PYTEL.",
    },
    {
      level: "easy",
      word: "netopýří",
      options: ["NETOPÝR", "SLEPÝŠ", "PYL", "🌊 Přes palubu"],
      correct: "NETOPÝR",
      explain: "„netopýří“ souvisí s NETOPÝR.",
    },
    {
      level: "easy",
      word: "slepýšek",
      options: ["SLEPÝŠ", "PYTEL", "PYSK", "🌊 Přes palubu"],
      correct: "SLEPÝŠ",
      explain: "„slepýšek“ je malý slepýš → SLEPÝŠ.",
    },
    {
      level: "easy",
      word: "písek",
      options: ["PÝCHA", "PYL", "KOPYTO", "🌊 Přes palubu"],
      correct: "🌊 Přes palubu",
      explain: "Chyták! „písek“ má měkké Í.",
    },
    {
      level: "easy",
      word: "pírko",
      options: ["PÝR", "SLEPÝŠ", "PYTEL", "🌊 Přes palubu"],
      correct: "🌊 Přes palubu",
      explain: "Chyták! „pírko“ (peří) má měkké Í.",
    },
    // Sada 2
    {
      level: "easy",
      word: "opylovat",
      options: ["PYL", "KOPYTO", "PYSK", "🌊 Přes palubu"],
      correct: "PYL",
      explain: "„opylovat“ (přenášet pyl) → PYL.",
    },
    {
      level: "easy",
      word: "kopýtko",
      options: ["KOPYTO", "KLOPÝTAT", "PÝCHA", "🌊 Přes palubu"],
      correct: "KOPYTO",
      explain: "„kopýtko“ je malé kopyto → KOPYTO.",
    },
    {
      level: "easy",
      word: "ptakopysk",
      options: ["PYSK", "NETOPÝR", "PYTEL", "🌊 Přes palubu"],
      correct: "PYSK",
      explain: "„ptakopysk“ souvisí se slovem PYSK.",
    },
    {
      level: "easy",
      word: "pytlák",
      options: ["PYTEL", "PYL", "SLEPÝŠ", "🌊 Přes palubu"],
      correct: "PYTEL",
      explain: "„pytlák“ souvisí se slovem PYTEL.",
    },
    {
      level: "easy",
      word: "pilník",
      options: ["PYL", "KOPYTO", "PÝR", "🌊 Přes palubu"],
      correct: "🌊 Přes palubu",
      explain: "Chyták! „pilník“ má měkké I.",
    },
    {
      level: "easy",
      word: "pít",
      options: ["PYL", "PYTEL", "PÝCHA", "🌊 Přes palubu"],
      correct: "🌊 Přes palubu",
      explain: "Chyták! Sloveso „pít“ má měkké Í.",
    },
    // Sada 3
    {
      level: "standard",
      word: "přepych",
      options: ["PÝCHA", "TŘPYTIT SE", "ZPYTOVAT", "🌊 Přes palubu"],
      correct: "PÝCHA",
      explain: "„přepych“ je příbuzné k PÝCHA.",
    },
    {
      level: "standard",
      word: "sudokopytník",
      options: ["KOPYTO", "PYSK", "NETOPÝR", "🌊 Přes palubu"],
      correct: "KOPYTO",
      explain: "„sudokopytník“ souvisí s KOPYTO.",
    },
    {
      level: "standard",
      word: "klopýtnutí",
      options: ["KLOPÝTAT", "ZPYTOVAT", "PYL", "🌊 Přes palubu"],
      correct: "KLOPÝTAT",
      explain: "„klopýtnutí“ → KLOPÝTAT.",
    },
    {
      level: "standard",
      word: "třpytivý",
      options: ["TŘPYTIT SE", "PÝCHA", "PYTEL", "🌊 Přes palubu"],
      correct: "TŘPYTIT SE",
      explain: "„třpytivý“ → TŘPYTIT SE.",
    },
    {
      level: "standard",
      word: "píchat",
      options: ["PÝCHA", "PÝR", "SLEPÝŠ", "🌊 Přes palubu"],
      correct: "🌊 Přes palubu",
      explain: "Chyták! „píchat“ (bodat) má měkké Í.",
    },
    {
      level: "standard",
      word: "píseň",
      options: ["PYTEL", "NETOPÝR", "KOPYTO", "🌊 Přes palubu"],
      correct: "🌊 Přes palubu",
      explain: "Chyták! „píseň“ má měkké Í.",
    },
    // Sada 4
    {
      level: "standard",
      word: "nevyzpytatelný",
      options: ["ZPYTOVAT", "TŘPYTIT SE", "KLOPÝTAT", "🌊 Přes palubu"],
      correct: "ZPYTOVAT",
      explain: "„nevyzpytatelný“ → ZPYTOVAT.",
    },
    {
      level: "standard",
      word: "pyskatý",
      options: ["PYSK", "SLEPÝŠ", "PYL", "🌊 Přes palubu"],
      correct: "PYSK",
      explain: "„pyskatý“ souvisí s PYSK.",
    },
    {
      level: "standard",
      word: "pylový",
      options: ["PYL", "PÝR", "KOPYTO", "🌊 Přes palubu"],
      correct: "PYL",
      explain: "„pylový“ souvisí s PYL.",
    },
    {
      level: "standard",
      word: "neklopýtej",
      options: ["KLOPÝTAT", "PYSK", "PYTEL", "🌊 Přes palubu"],
      correct: "KLOPÝTAT",
      explain: "„neklopýtej“ → KLOPÝTAT.",
    },
    {
      level: "standard",
      word: "pískat",
      options: ["PYSK", "PYTEL", "NETOPÝR", "🌊 Přes palubu"],
      correct: "🌊 Přes palubu",
      explain: "Chyták! „pískat“ má měkké Í.",
    },
    {
      level: "standard",
      word: "slepíš",
      options: ["SLEPÝŠ", "PYL", "PÝCHA", "🌊 Přes palubu"],
      correct: "🌊 Přes palubu",
      explain: "Chyták! „slepíš“ (slepit) má měkké Í.",
    },
    // Sada 5
    {
      level: "standard",
      word: "třpytka",
      options: ["TŘPYTIT SE", "PYL", "KOPYTO", "🌊 Přes palubu"],
      correct: "TŘPYTIT SE",
      explain: "„třpytka“ → TŘPYTIT SE.",
    },
    {
      level: "standard",
      word: "zpytování",
      options: ["ZPYTOVAT", "PÝCHA", "PYSK", "🌊 Přes palubu"],
      correct: "ZPYTOVAT",
      explain: "„zpytování“ → ZPYTOVAT.",
    },
    {
      level: "standard",
      word: "pytel",
      options: ["PYTEL", "SLEPÝŠ", "KLOPÝTAT", "🌊 Přes palubu"],
      correct: "PYTEL",
      explain: "„pytel“ → PYTEL.",
    },
    {
      level: "standard",
      word: "netopýrek",
      options: ["NETOPÝR", "KOPYTO", "PYL", "🌊 Přes palubu"],
      correct: "NETOPÝR",
      explain: "„netopýrek“ → NETOPÝR.",
    },
    {
      level: "standard",
      word: "pila",
      options: ["PYL", "PÝR", "PYTEL", "🌊 Přes palubu"],
      correct: "🌊 Přes palubu",
      explain: "Chyták! Nástroj „pila“ má měkké I.",
    },
    {
      level: "standard",
      word: "pilný",
      options: ["PYL", "PÝCHA", "ZPYTOVAT", "🌊 Přes palubu"],
      correct: "🌊 Přes palubu",
      explain: "Chyták! „pilný“ má měkké I.",
    },
  ],

  voyage: [
    // Sada 1
    {
      level: "easy",
      good: "Na hladině zátoky se třpytila ranní záře.",
      bad: "Zlaté mince se třpitily na dně truhly.",
      explain: "„třpytit se“ → tvrdé Y.",
    },
    {
      level: "easy",
      good: "Na pobřeží se táhl jemný bílý písek.",
      bad: "Vlny vyvrhly bednu na pýsek.",
      explain: "„písek“ → měkké Í.",
    },
    {
      level: "easy",
      good: "Z jeskyně vyletěl černý netopýr.",
      bad: "Pod stropem spal zavěšený netopír.",
      explain: "„netopýr“ → tvrdé Ý.",
    },
    {
      level: "easy",
      good: "Námořníci si zpívali veselou píseň.",
      bad: "Papoušek opakoval pirátskou pýseň.",
      explain: "„píseň“ → měkké Í.",
    },
    {
      level: "easy",
      good: "Kůň hlasitě zadupal tvrdým kopytem.",
      bad: "Zvíře zanechalo otisk svého kopita.",
      explain: "„kopyto“ → tvrdé Y.",
    },
    {
      level: "easy",
      good: "Z křídla racka spadlo bílé pírko.",
      bad: "Kapitán měl za kloboukem dlouhé pýrko.",
      explain: "„pírko“ → měkké Í.",
    },
    // Sada 2
    {
      level: "easy",
      good: "Plavčík klopýtl o smotané lano.",
      bad: "Na kamenité stezce jsem klopítl.",
      explain: "„klopýtat“ → tvrdé Ý.",
    },
    {
      level: "easy",
      good: "Tesař vzal ostrou pilu a opravil stěžeň.",
      bad: "Piráti řezali dřevo velkou pylou.",
      explain: "Nástroj „pila“ → měkké I.",
    },
    {
      level: "easy",
      good: "V Austrálii žije podivuhodný ptakopysk.",
      bad: "Kůň natáhl měkký pisk pro jablko.",
      explain: "„pysk“ → tvrdé Y.",
    },
    {
      level: "easy",
      good: "U chatrče rostl hustý plevelný pýr.",
      bad: "Záhony zarostly vysokým pírem.",
      explain: "Plevel „pýr“ → tvrdé Ý.",
    },
    {
      level: "easy",
      good: "Včela opylovala rozkvetlé stromy.",
      bad: "Motýl opiloval květ exotické rostliny.",
      explain: "„opylovat“ (od PYL) → tvrdé Y.",
    },
    {
      level: "easy",
      good: "Kuchař vytáhl plný pytel sucharů.",
      bad: "Na zádech nesl těžký pitel zásob.",
      explain: "„pytel“ → tvrdé Y.",
    },
    // Sada 3
    {
      level: "standard",
      good: "Korzár musel dlouho zpytovat svědomí.",
      bad: "Počasí bylo zcela nevyzpitatelné.",
      explain: "„zpytovat“ → tvrdé Y.",
    },
    {
      level: "standard",
      good: "Na kameni se kroutil malý slepýš.",
      bad: "Trávou se plazil lesklý slepíš.",
      explain: "Zvíře „slepýš“ → tvrdé Ý.",
    },
    {
      level: "standard",
      good: "Pýcha předchází pád, varoval kapitán.",
      bad: "Kapitán byl tak pišný, že neposlouchal.",
      explain: "„pýcha“ a „pyšný“ → tvrdé Ý/Y.",
    },
    {
      level: "standard",
      good: "Kovář opiloval železný řetěz pilníkem.",
      bad: "Kovář opyloval železo pilníkem.",
      explain: "„opilovat“ (pilníkem) → měkké I.",
    },
    {
      level: "standard",
      good: "Papír snadno slepíš lepidlem.",
      bad: "Roztržený list papíru slepýš.",
      explain: "„slepíš“ (slepit) → měkké Í.",
    },
    {
      level: "standard",
      good: "Včelař se pyšnil čistým medem.",
      bad: "Včelař se píšnil čistým medem.",
      explain: "„pyšnit se“ (od PÝCHA) → tvrdé Y.",
    },
    // Sada 4
    {
      level: "standard",
      good: "Jelen je lesní sudokopytník.",
      bad: "Jelen je lesní sudokopitník.",
      explain: "Souvisí s KOPYTO → tvrdé Y.",
    },
    {
      level: "standard",
      good: "V přístavu se třpytila zlatá kotva.",
      bad: "Na lodi se třpitil nový zvon.",
      explain: "„třpytit se“ → tvrdé Y.",
    },
    {
      level: "standard",
      good: "Pytlák musel za své činy pykat.",
      bad: "Pitlák musel za své činy pikat.",
      explain: "„pytlák“ i „pykat“ → tvrdé Y.",
    },
    {
      level: "standard",
      good: "U vody hlasitě pípala malá pípata.",
      bad: "U vody štěbetala malá pýpata.",
      explain: "„pípat / pípata“ → měkké Í.",
    },
    {
      level: "standard",
      good: "Můj strýc žije ve velkém přepychu.",
      bad: "Bohatý kupec žil v přepichu.",
      explain: "„přepych“ (od PÝCHA) → tvrdé Y.",
    },
    {
      level: "standard",
      good: "Na hřišti jsme šli píkat za strom.",
      bad: "Při hře na schovávanou šel pykat.",
      explain: "„píkat“ (při hře) → měkké Í.",
    },
    // Sada 5
    {
      level: "standard",
      good: "Po obědě jsem vypil sklenici vody.",
      bad: "Po obědě jsem vypyl sklenici vody.",
      explain: "„vypil“ (od pít) → měkké I.",
    },
    {
      level: "standard",
      good: "Záhony vyplela od nepříjemného pýru.",
      bad: "Zahradník vytrhal všechen píru.",
      explain: "„pýr“ → tvrdé Ý.",
    },
    {
      level: "standard",
      good: "Pozor, ostrý trn růže píchá!",
      bad: "Pozor, ten kaktus nepříjemně pýchá!",
      explain: "„píchá“ (bodá) → měkké Í.",
    },
    {
      level: "standard",
      good: "Klisna zvedla pravé zadní kopyto.",
      bad: "Kůň si poranil levé kopito.",
      explain: "„kopyto“ → tvrdé Y.",
    },
    {
      level: "standard",
      good: "V noci se probudilo netopýří hejno.",
      bad: "Na půdě spala netopíří rodinka.",
      explain: "„netopýří“ → tvrdé Ý.",
    },
    {
      level: "standard",
      good: "Žák pracoval velice pilně celý rok.",
      bad: "Na palubě pracoval pylně.",
      explain: "„pilně“ → měkké I.",
    },
  ],

  logbook: [
    // Sada 1
    {
      level: "easy",
      tokens: ["U", "břehu", "se", "třpitil", "bílý", "písek."],
      errIdx: 3,
      fix: "třpytil",
      explain: "„třpytit se“ → tvrdé Y.",
    },
    {
      level: "easy",
      tokens: ["Na", "stezce", "ležel", "malý", "lesklý", "slepíš."],
      errIdx: 5,
      fix: "slepýš.",
      explain: "„slepýš“ (zvíře) → tvrdé Ý.",
    },
    {
      level: "easy",
      tokens: ["Včela", "sbírala", "žlutý", "květový", "pil."],
      errIdx: 4,
      fix: "pyl.",
      explain: "„pyl“ → tvrdé Y.",
    },
    {
      level: "easy",
      tokens: ["Kolem", "chatrče", "rostl", "vysoký", "pír."],
      errIdx: 4,
      fix: "pýr.",
      explain: "„pýr“ (plevel) → tvrdé Ý.",
    },
    {
      level: "easy",
      tokens: ["V", "jeskyni", "spal", "černý", "netopír."],
      errIdx: 4,
      fix: "netopýr.",
      explain: "„netopýr“ → tvrdé Ý.",
    },
    {
      level: "easy",
      tokens: ["Plavčík", "nesl", "těžký", "pitel", "zlata."],
      errIdx: 3,
      fix: "pytel",
      explain: "„pytel“ → tvrdé Y.",
    },
    // Sada 2
    {
      level: "easy",
      tokens: ["Na", "cestě", "jsem", "ošklivě", "klopítl."],
      errIdx: 4,
      fix: "klopýtl.",
      explain: "„klopýtat“ → tvrdé Ý.",
    },
    {
      level: "easy",
      tokens: ["Kůň", "otiskl", "do", "písku", "kopito."],
      errIdx: 4,
      fix: "kopyto.",
      explain: "„kopyto“ → tvrdé Y.",
    },
    {
      level: "easy",
      tokens: ["U", "potoka", "plaval", "vzácný", "ptakopisk."],
      errIdx: 4,
      fix: "ptakopysk.",
      explain: "„ptakopysk“ → tvrdé Y.",
    },
    {
      level: "easy",
      tokens: ["Kapitán", "byl", "na", "loď", "pišný."],
      errIdx: 4,
      fix: "pyšný.",
      explain: "„pyšný“ → tvrdé Y.",
    },
    {
      level: "easy",
      tokens: ["Zloděj", "musel", "za", "činy", "pikat."],
      errIdx: 4,
      fix: "pykat.",
      explain: "„pykat“ → tvrdé Y.",
    },
    {
      level: "easy",
      tokens: ["Na", "zemi", "ležel", "bílý", "pýsek."],
      errIdx: 4,
      fix: "písek.",
      explain: "„písek“ → měkké Í.",
    },
    // Sada 3
    {
      level: "standard",
      tokens: ["Kovář", "opyloval", "kotvu", "velkým", "pilníkem."],
      errIdx: 1,
      fix: "opiloval",
      explain: "„opilovat“ (pilníkem) → měkké I.",
    },
    {
      level: "standard",
      tokens: ["Z", "křídla", "spadlo", "malé", "pýrko."],
      errIdx: 4,
      fix: "pírko.",
      explain: "„pírko“ → měkké Í.",
    },
    {
      level: "standard",
      tokens: ["Pozor,", "ten", "ostrý", "trn", "pýchá."],
      errIdx: 4,
      fix: "píchá.",
      explain: "„píchá“ → měkké Í.",
    },
    {
      level: "standard",
      tokens: ["Tesař", "vzal", "do", "ruky", "pylu."],
      errIdx: 4,
      fix: "pilu.",
      explain: "Nástroj „pila“ → měkké I.",
    },
    {
      level: "standard",
      tokens: ["Spolužáci", "si", "zpívali", "veselou", "pýseň."],
      errIdx: 4,
      fix: "píseň.",
      explain: "„píseň“ → měkké Í.",
    },
    {
      level: "standard",
      tokens: ["Žák", "se", "učil", "velice", "pylně."],
      errIdx: 4,
      fix: "pilně.",
      explain: "„pilně“ → měkké I.",
    },
    // Sada 4
    {
      level: "standard",
      tokens: ["Korzár", "dlouho", "zpitoval", "své", "svědomí."],
      errIdx: 2,
      fix: "zpytoval",
      explain: "„zpytovat“ → tvrdé Y.",
    },
    {
      level: "standard",
      tokens: ["V", "lese", "chytili", "zlého", "pitláka."],
      errIdx: 4,
      fix: "pytláka.",
      explain: "„pytlák“ → tvrdé Y.",
    },
    {
      level: "standard",
      tokens: ["Král", "žil", "ve", "velkém", "přepichu."],
      errIdx: 4,
      fix: "přepychu.",
      explain: "„přepych“ → tvrdé Y.",
    },
    {
      level: "standard",
      tokens: ["Roztržený", "papír", "snadno", "slepýš", "lepidlem."],
      errIdx: 3,
      fix: "slepíš",
      explain: "„slepíš“ (slepit) → měkké Í.",
    },
    {
      level: "standard",
      tokens: ["Po", "práci", "jsme", "vypyli", "čerstvou", "vodu."],
      errIdx: 3,
      fix: "vypili",
      explain: "„vypili“ (od pít) → měkké I.",
    },
    {
      level: "standard",
      tokens: ["Na", "pláži", "jsme", "si", "šli", "pýskat."],
      errIdx: 5,
      fix: "pískat.",
      explain: "„pískat“ → měkké Í.",
    },
    // Sada 5
    {
      level: "standard",
      tokens: ["Počasí", "bylo", "zcela", "nevyzpitatelné."],
      errIdx: 3,
      fix: "nevyzpytatelné.",
      explain: "„nevyzpytatelné“ → tvrdé Y.",
    },
    {
      level: "standard",
      tokens: ["Jelen", "patří", "mezi", "sudokopitníky."],
      errIdx: 3,
      fix: "sudokopytníky.",
      explain: "„kopyto“ → tvrdé Y.",
    },
    {
      level: "standard",
      tokens: ["Na", "věnci", "se", "leskla", "třpitka."],
      errIdx: 4,
      fix: "třpytka.",
      explain: "„třpytit se“ → tvrdé Y.",
    },
    {
      level: "standard",
      tokens: ["Do", "vlasů", "dostala", "třpitivou", "sponku."],
      errIdx: 3,
      fix: "třpytivou",
      explain: "„třpytit se“ → tvrdé Y.",
    },
    {
      level: "standard",
      tokens: ["Na", "dvorku", "pípala", "malá", "pýpata."],
      errIdx: 4,
      fix: "pípata.",
      explain: "„pípata“ → měkké Í.",
    },
    {
      level: "standard",
      tokens: ["U", "lesa", "se", "píšnili", "novou", "lodí."],
      errIdx: 3,
      fix: "pyšnili",
      explain: "„pyšnit se“ → tvrdé Y.",
    },
  ],

  ciphers: [
    // Sada 1
    {
      level: "easy",
      question: "Noční létající savec, spí hlavou dolů v jeskyni:",
      options: ["netopýr", "netopír", "slepýš"],
      correct: "netopýr",
      explain: "„netopýr“ → tvrdé Ý.",
    },
    {
      level: "easy",
      question: "Beznohý ještěr s lesklým tělem podobný hadovi:",
      options: ["slepýš", "slepíš", "pýr"],
      correct: "slepýš",
      explain: "„slepýš“ → tvrdé Ý.",
    },
    {
      level: "easy",
      question: "Tvrdý rohovitý útvar na konci nohou koně:",
      options: ["kopyto", "kopito", "pysk"],
      correct: "kopyto",
      explain: "„kopyto“ → tvrdé Y.",
    },
    {
      level: "easy",
      question: "První vyjmenované slovo po P (namyšlenost):",
      options: ["pýcha", "pícha", "pytel"],
      correct: "pýcha",
      explain: "„pýcha“ → tvrdé Ý.",
    },
    {
      level: "easy",
      question: "Velký látkový vak na mouku nebo poklad:",
      options: ["pytel", "pitel", "pyl"],
      correct: "pytel",
      explain: "„pytel“ → tvrdé Y.",
    },
    {
      level: "easy",
      question: "Žlutý prášek na květech rostlin:",
      options: ["pyl", "pil", "pýr"],
      correct: "pyl",
      explain: "„pyl“ → tvrdé Y.",
    },
    // Sada 2
    {
      level: "easy",
      question: "Nést následky nebo trest za zlý čin:",
      options: ["pykat", "píkat", "klopýtat"],
      correct: "pykat",
      explain: "„pykat“ → tvrdé Y.",
    },
    {
      level: "easy",
      question: "Zakopnout při chůzi o kámen nebo kořen:",
      options: ["klopýtat", "klopítat", "zpytovat"],
      correct: "klopýtat",
      explain: "„klopýtat“ → tvrdé Ý.",
    },
    {
      level: "easy",
      question: "Odolný vytrvalý plevel na zahradě:",
      options: ["pýr", "pír", "písek"],
      correct: "pýr",
      explain: "„pýr“ → tvrdé Ý.",
    },
    {
      level: "easy",
      question: "Lesknout se a házet odlesky na slunci:",
      options: ["třpytit se", "třpitit se", "pykat"],
      correct: "třpytit se",
      explain: "„třpytit se“ → tvrdé Y.",
    },
    {
      level: "easy",
      question: "Část úst savců (např. u koně nebo psa):",
      options: ["pysk", "pisk", "pýr"],
      correct: "pysk",
      explain: "„pysk“ → tvrdé Y.",
    },
    {
      level: "easy",
      question: "Zkoumat nebo prověřovat své svědomí:",
      options: ["zpytovat", "zpitovat", "opylovat"],
      correct: "zpytovat",
      explain: "„zpytovat“ → tvrdé Y.",
    },
    // Sada 3
    {
      level: "standard",
      question: "Australský savec se zobákem podobným kachně:",
      options: ["ptakopysk", "ptakopisk", "netopýr"],
      correct: "ptakopysk",
      explain: "„ptakopysk“ (od PYSK) → tvrdé Y.",
    },
    {
      level: "standard",
      question: "Člověk, který tajně a bez povolení loví zvěř:",
      options: ["pytlák", "pitlák", "pyšný"],
      correct: "pytlák",
      explain: "„pytlák“ (od PYTEL) → tvrdé Y.",
    },
    {
      level: "standard",
      question: "Přídavné jméno od slova pýcha:",
      options: ["pyšný", "píšný", "pilný"],
      correct: "pyšný",
      explain: "„pyšný“ → tvrdé Y.",
    },
    {
      level: "standard",
      question: "Lesní zvíře se sudým počtem kopyt (např. jelen):",
      options: ["sudokopytník", "sudokopitník", "slepýš"],
      correct: "sudokopytník",
      explain: "„sudokopytník“ → tvrdé Y.",
    },
    {
      level: "standard",
      question: "Přenášet květový pyl (práce včel):",
      options: ["opylovat", "opilovat", "píkat"],
      correct: "opylovat",
      explain: "„opylovat“ → tvrdé Y.",
    },
    {
      level: "standard",
      question: "Upravovat kov ostrým pilníkem:",
      options: ["opilovat", "opylovat", "pykat"],
      correct: "opilovat",
      explain: "„opilovat“ → měkké I.",
    },
    // Sada 4
    {
      level: "standard",
      question: "Nádoba nebo nástroj na řezání dřeva:",
      options: ["pila", "pyla", "pytel"],
      correct: "pila",
      explain: "„pila“ → měkké I.",
    },
    {
      level: "standard",
      question: "Malé lehké pero vypadlé z ptačího křídla:",
      options: ["pírko", "pýrko", "pýr"],
      correct: "pírko",
      explain: "„pírko“ → měkké Í.",
    },
    {
      level: "standard",
      question: "Jemný sypký materiál na pláži nebo na pískovišti:",
      options: ["písek", "pýsek", "pyl"],
      correct: "písek",
      explain: "„písek“ → měkké Í.",
    },
    {
      level: "standard",
      question: "Melodie se slovy, kterou si zpíváme:",
      options: ["píseň", "pýseň", "pýcha"],
      correct: "píseň",
      explain: "„píseň“ → měkké Í.",
    },
    {
      level: "standard",
      question: "Počítat při hře na schovávanou:",
      options: ["píkat", "pykat", "klopýtat"],
      correct: "píkat",
      explain: "„píkat“ → měkké Í.",
    },
    {
      level: "standard",
      question: "Bodat něčím ostrým (jehlou nebo trnem):",
      options: ["píchat", "pýchat", "pýr"],
      correct: "píchat",
      explain: "„píchat“ → měkké Í.",
    },
    // Sada 5
    {
      level: "standard",
      question: "Malý pytel (třeba na přezůvky nebo koření):",
      options: ["pytlík", "pitlík", "písek"],
      correct: "pytlík",
      explain: "„pytlík“ → tvrdé Y.",
    },
    {
      level: "standard",
      question: "Velký luxus, bohatství a nádhera:",
      options: ["přepych", "přepich", "pyl"],
      correct: "přepych",
      explain: "„přepych“ (od PÝCHA) → tvrdé Y.",
    },
    {
      level: "standard",
      question: "Takový, který se nedá předvídat ani odhadnout:",
      options: ["nevyzpytatelný", "nevyzpitatelný", "pilný"],
      correct: "nevyzpytatelný",
      explain: "„nevyzpytatelný“ → tvrdé Y.",
    },
    {
      level: "standard",
      question: "Drobná lesklá ozdoba (třeba na šatech):",
      options: ["třpytka", "třpitka", "pírko"],
      correct: "třpytka",
      explain: "„třpytka“ → tvrdé Y.",
    },
    {
      level: "standard",
      question: "Zdědit nebo opravit lepidlem (např. mapu):",
      options: ["slepíš", "slepýš", "pýcha"],
      correct: "slepíš",
      explain: "„slepíš“ → měkké Í.",
    },
    {
      level: "standard",
      question: "Pečlivý, pracovitý, usilovný:",
      options: ["pilný", "pylný", "pyšný"],
      correct: "pilný",
      explain: "„pilný“ → měkké I.",
    },
  ],
};

const DISCIPLINE_META = {
  cannons: {
    title: "1. Pirátská děla (i/y ve větách)",
    bg: "images/stanoviste-1.jpg",
  },
  barrels: {
    title: "2. Lodní podpalubí (třídění slov)",
    bg: "images/stanoviste-2.jpg",
  },
  voyage: {
    title: "3. Úžina útesů (správná věta)",
    bg: "images/stanoviste-3.jpg",
  },
  logbook: {
    title: "4. Kapitánův deník (lovec chyb)",
    bg: "images/stanoviste-4.jpg",
  },
  ciphers: {
    title: "5. Šifry z láhve (hádanky)",
    bg: "images/stanoviste-5.jpg",
  },
  mix: {
    title: "🎲 Velký pirátský mix (všech 5 stanovišť)",
    bg: "images/mapa-ostrova.jpg",
  },
};

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function setTrainerLevel(lvl) {
  trainerState.level = lvl;
  document
    .getElementById("lvl-easy")
    ?.classList.toggle("active", lvl === "easy");
  document
    .getElementById("lvl-standard")
    ?.classList.toggle("active", lvl === "standard");
}

function showTrainerMenu() {
  document.getElementById("trainer-screen").classList.add("hidden");
  document.getElementById("btn-back-menu").classList.add("hidden");
  document.getElementById("trainer-menu").classList.remove("hidden");
}

function buildTaskPool(discipline, setIdx) {
  const mapTyped = (type, list) => list.map((item) => ({ ...item, type }));

  if (discipline === "mix") {
    const all = [
      ...mapTyped("cannons", BANK.cannons),
      ...mapTyped("barrels", BANK.barrels),
      ...mapTyped("voyage", BANK.voyage),
      ...mapTyped("logbook", BANK.logbook),
      ...mapTyped("ciphers", BANK.ciphers),
    ];
    const filtered =
      trainerState.level === "easy"
        ? all.filter((i) => i.level === "easy")
        : all;
    return shuffle(filtered).slice(0, 10);
  }

  const list = mapTyped(discipline, BANK[discipline] || []);
  const start = setIdx * 6;
  const slice = list.slice(start, start + 6);
  return shuffle(slice.length ? slice : list.slice(0, 6));
}

function renderSetSelector(discipline) {
  const el = document.getElementById("set-selector");
  if (!el) return;
  if (discipline === "mix") {
    el.innerHTML = "";
    return;
  }
  el.innerHTML = [0, 1, 2, 3, 4]
    .map(
      (i) => `
      <button
        type="button"
        class="set-pill-btn ${trainerState.setIdx === i ? "active" : ""}"
        onclick="startDiscipline('${discipline}', ${i})"
      >
        Sada ${i + 1}
      </button>`,
    )
    .join("");
}

function startDiscipline(discipline, setIdx = 0) {
  trainerState.discipline = discipline;
  trainerState.setIdx = setIdx;
  trainerState.tasks = buildTaskPool(discipline, setIdx);
  trainerState.idx = 0;
  trainerState.correct = 0;
  trainerState.streak = 0;
  trainerState.bestStreak = 0;
  trainerState.answered = false;
  trainerState.mistakeDetails = [];
  trainerState.resultsSent = false;

  const meta = DISCIPLINE_META[discipline] || DISCIPLINE_META.cannons;

  document.getElementById("trainer-menu").classList.add("hidden");
  document.getElementById("btn-back-menu").classList.remove("hidden");
  document.getElementById("trainer-screen").classList.remove("hidden");

  const bgEl = document.getElementById("trainer-station-bg");
  if (bgEl) bgEl.style.backgroundImage = `url('${meta.bg}')`;

  document.getElementById("arena-title").textContent = meta.title;
  document.getElementById("arena-level-tag").textContent =
    trainerState.level === "easy" ? "⛵ 3. třída" : "🏴‍☠️ 4. třída";

  renderSetSelector(discipline);
  renderCurrentTask();

  if (GOOGLE_SHEET_URL) {
    const lvlLabel = trainerState.level === "easy" ? "3. třída" : "4. třída";
    const setLabel = discipline === "mix" ? "" : ` – Sada ${setIdx + 1}`;
    fetch(GOOGLE_SHEET_URL, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        event: "start_game",
        code: trainerState.classCode || "Volná hra",
        name: trainerState.playerName,
        modeLabel: `Trenažér – ${meta.title}${setLabel} (${lvlLabel})`,
      }),
    }).catch(() => {});
  }
}

function updateStatsBar() {
  const total = trainerState.tasks.length;
  const currentNum = Math.min(trainerState.idx + 1, total);
  document.getElementById("stat-progress").textContent =
    `Úkol ${currentNum} / ${total}`;
  document.getElementById("stat-correct").textContent =
    `✅ Správně: ${trainerState.correct}`;
  document.getElementById("stat-streak").textContent =
    `🔥 Série: ${trainerState.streak}`;
}

function renderCurrentTask() {
  trainerState.answered = false;
  updateStatsBar();

  document.getElementById("arena-feedback").classList.add("hidden");
  document.getElementById("arena-next-wrap").classList.add("hidden");

  const task = trainerState.tasks[trainerState.idx];
  const content = document.getElementById("arena-content");

  if (task.type === "cannons") {
    content.innerHTML = `
      <div class="cannon-sentence-card" style="margin-bottom: 14px;">
        <div class="step-counter">Doplň správné slovo do věty</div>
        <div>${task.sentence}</div>
      </div>
      <div class="targets-row">
        ${task.options
          .map(
            (opt) => `
          <button class="ship-target-btn" data-opt="${opt}" onclick="handleChoice(this, '${opt}')">
            <span class="target-sail">⛵</span>
            <span class="target-word">${opt}</span>
            <span class="target-sub">Vybrat</span>
          </button>`,
          )
          .join("")}
      </div>`;
  } else if (task.type === "barrels") {
    const opts = shuffle(task.options);
    content.innerHTML = `
      <div class="cannon-sentence-card" style="margin-bottom: 14px;">
        <div class="step-counter">Kam patří toto slovo?</div>
        <div style="font-size: 1.7rem; color: #78350f;">🪙 ${task.word}</div>
      </div>
      <div class="trainer-options-grid">
        ${opts
          .map(
            (opt) => `
          <button class="trainer-choice-btn" data-opt="${opt}" onclick="handleChoice(this, '${opt}')">
            ${opt === "🌊 Přes palubu" ? opt : "🛢️ " + opt}
          </button>`,
          )
          .join("")}
      </div>`;
  } else if (task.type === "voyage") {
    const pair = shuffle([
      { text: task.good, ok: true },
      { text: task.bad, ok: false },
    ]);
    content.innerHTML = `
      <div class="cannon-sentence-card" style="margin-bottom: 14px;">
        <div class="step-counter">Která věta je napsaná pravopisně správně?</div>
      </div>
      <div class="maze-signs-col">
        ${pair
          .map(
            (item) => `
          <button class="maze-sign-btn" data-ok="${item.ok}" onclick="handleSentenceChoice(this, ${item.ok})">
            🧭 ${item.text}
          </button>`,
          )
          .join("")}
      </div>`;
  } else if (task.type === "logbook") {
    content.innerHTML = `
      <div class="cannon-sentence-card" style="margin-bottom: 14px;">
        <div class="step-counter">Klikni na 1 chybně napsané slovo ve větě</div>
      </div>
      <div class="book-page" style="text-align: center; font-size: 1.4rem;">
        ${task.tokens
          .map(
            (tok, i) => `
          <span class="book-word" id="spot-tok-${i}" onclick="handleSpotClick(${i})">${tok}</span>`,
          )
          .join(" ")}
      </div>`;
  } else if (task.type === "ciphers") {
    const opts = shuffle(task.options);
    content.innerHTML = `
      <div class="cannon-sentence-card" style="margin-bottom: 14px;">
        <div class="step-counter">Pirátská hádanka</div>
        <div style="font-size: 1.2rem;">${task.question}</div>
      </div>
      <div class="trainer-options-grid">
        ${opts
          .map(
            (opt) => `
          <button class="trainer-choice-btn" data-opt="${opt}" onclick="handleChoice(this, '${opt}')">
            🍾 ${opt}
          </button>`,
          )
          .join("")}
      </div>`;
  }
}

function finishTaskStep(isOk, explanation) {
  trainerState.answered = true;
  const fb = document.getElementById("arena-feedback");

  if (isOk) {
    trainerState.correct++;
    trainerState.streak++;
    if (trainerState.streak > trainerState.bestStreak)
      trainerState.bestStreak = trainerState.streak;
    playSuccess();
    fb.textContent = `✅ Správně! ${explanation}`;
    fb.className = "feedback-box ok";
  } else {
    trainerState.streak = 0;
    recordTrainerMistake(trainerState.tasks[trainerState.idx]);
    playError();
    fb.textContent = `❌ Tentokrát to nevyšlo. ${explanation}`;
    fb.className = "feedback-box err";
  }

  fb.classList.remove("hidden");
  updateStatsBar();
  document.getElementById("arena-next-wrap").classList.remove("hidden");
}

function handleChoice(btnEl, picked) {
  if (trainerState.answered) return;
  const task = trainerState.tasks[trainerState.idx];
  const isOk = picked === task.correct;

  document
    .querySelectorAll("#arena-content button")
    .forEach((b) => (b.disabled = true));
  if (isOk) {
    btnEl.classList.add("ans-correct");
  } else {
    btnEl.classList.add("ans-wrong");
    document.querySelectorAll("#arena-content button").forEach((b) => {
      if (b.dataset.opt === task.correct) b.classList.add("ans-correct");
    });
  }
  finishTaskStep(isOk, task.explain);
}

function handleSentenceChoice(btnEl, isOk) {
  if (trainerState.answered) return;
  const task = trainerState.tasks[trainerState.idx];

  document
    .querySelectorAll("#arena-content button")
    .forEach((b) => (b.disabled = true));
  if (isOk) {
    btnEl.style.background = "#bbf7d0";
    btnEl.style.borderColor = "#16a34a";
  } else {
    btnEl.style.background = "#fee2e2";
    btnEl.style.borderColor = "#dc2626";
    document.querySelectorAll("#arena-content button").forEach((b) => {
      if (b.dataset.ok === "true") {
        b.style.background = "#bbf7d0";
        b.style.borderColor = "#16a34a";
      }
    });
  }
  finishTaskStep(isOk, task.explain);
}

function handleSpotClick(clickedIdx) {
  if (trainerState.answered) return;
  const task = trainerState.tasks[trainerState.idx];
  const isOk = clickedIdx === task.errIdx;

  const rightEl = document.getElementById(`spot-tok-${task.errIdx}`);
  if (rightEl) {
    rightEl.classList.add("found-error");
    rightEl.textContent = task.fix;
  }
  if (!isOk) {
    const wrongEl = document.getElementById(`spot-tok-${clickedIdx}`);
    if (wrongEl) wrongEl.classList.add("book-word-wrong");
  }
  finishTaskStep(isOk, task.explain);
}

function nextTrainerTask() {
  trainerState.idx++;
  if (trainerState.idx >= trainerState.tasks.length) {
    showTrainerSummary();
  } else {
    renderCurrentTask();
  }
}

function updateStarsBar() {
  const keys = ["cannons", "barrels", "voyage", "logbook", "ciphers"];
  let earned = 0;
  keys.forEach((key) => {
    const el = document.getElementById(`star-${key}`);
    if (!el) return;
    if (trainerState.completed[key]) {
      earned++;
      el.textContent = "⭐";
      el.classList.add("unlocked");
    } else {
      el.textContent = "☆";
      el.classList.remove("unlocked");
    }
  });
  return earned;
}

function showTrainerSummary() {
  const total = trainerState.tasks.length;
  const pct = Math.round((trainerState.correct / total) * 100);
  document.getElementById("arena-feedback").classList.add("hidden");
  document.getElementById("arena-next-wrap").classList.add("hidden");

  let earnedNewStar = false;
  if (pct >= 60 && trainerState.discipline !== "mix") {
    if (!trainerState.completed[trainerState.discipline]) earnedNewStar = true;
    trainerState.completed[trainerState.discipline] = true;
    const pin = document.getElementById(`tpin-${trainerState.discipline}`);
    if (pin) {
      pin.classList.add("done");
      pin.querySelector(".pin-check")?.classList.remove("hidden");
    }
  }

  if (GOOGLE_SHEET_URL && !trainerState.resultsSent) {
    trainerState.resultsSent = true;
    const mistakesCount = total - trainerState.correct;
    const stationNumMap = {
      cannons: 1,
      barrels: 2,
      voyage: 3,
      logbook: 4,
      ciphers: 5,
    };
    const stNum = stationNumMap[trainerState.discipline];
    const mBySt = stNum ? { [stNum]: mistakesCount } : {};
    const lvlLabel = trainerState.level === "easy" ? "3. třída" : "4. třída";
    const discTitle =
      DISCIPLINE_META[trainerState.discipline]?.title || "Trenažér";
    const mistakesText = trainerState.mistakeDetails.length
      ? ` | chyby: ${trainerState.mistakeDetails.join(", ")}`
      : "";

    fetch(GOOGLE_SHEET_URL, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        code: trainerState.classCode || "Volná hra",
        name: trainerState.playerName,
        timeFormatted: "Trenažér",
        totalMistakes: mistakesCount,
        mistakesByStation: mBySt,
        mistakeDetails: `${discTitle} – Sada ${trainerState.setIdx + 1} (${trainerState.correct}/${total})${mistakesText}`,
        hintsSummary: "0×",
        modeLabel: `Trenažér (${lvlLabel})`,
      }),
    }).catch(() => {});
  }

  const totalStars = updateStarsBar();
  const nextSet = (trainerState.setIdx + 1) % 5;

  let medal = "🌟";
  let msg = "Skvělá práce! Vyjmenovaná slova po P máš v malíčku!";
  if (pct < 60) {
    medal = "⛵";
    msg =
      "Dobrý začátek! Získej alespoň 60 %, ať se ti rozsvítí zlatá hvězdička ⭐.";
  } else if (totalStars === 5) {
    medal = "🏆";
    msg =
      "NEUVĚŘITELNÉ! Nasbíral jsi všech 5 zlatých hvězdiček ze všech přístavů!";
  } else if (earnedNewStar) {
    medal = "⭐";
    msg = `Paráda! Získáváš zlatou hvězdičku za tento přístav (máš už ${totalStars} z 5)!`;
  } else if (pct < 90) {
    medal = "🏅";
    msg = "Moc pěkný výsledek! Zkus další sadu, ať to máš bez jediné chyby.";
  }

  playSuccess();

  document.getElementById("arena-content").innerHTML = `
    <div style="text-align: center; padding: 16px 8px;">
      <div style="font-size: 3.4rem; margin-bottom: 8px;">${medal}</div>
      <h2>${totalStars === 5 ? "Mistr ostrova Netopýrů!" : "Trénink dokončen!"}</h2>
      <p class="intro-story" style="margin: 10px 0 16px;">${msg}</p>
      <div class="score-pills" style="justify-content: center; margin-bottom: 20px;">
        <span class="pill-stat ok">✅ Úspěšnost: ${trainerState.correct} / ${total} (${pct} %)</span>
        <span class="pill-stat">🔥 Nejdelší série: ${trainerState.bestStreak}</span>
        <span class="pill-stat">⭐ Hvězdičky: ${totalStars} / 5</span>
      </div>
      <div style="display: flex; gap: 12px; justify-content: center; flex-wrap: wrap;">
        ${
          trainerState.discipline !== "mix"
            ? `<button class="btn-primary" onclick="startDiscipline('${trainerState.discipline}', ${nextSet})">➡ Další sada (Sada ${nextSet + 1})</button>`
            : ""
        }
        <button class="btn-wood" onclick="startDiscipline('${trainerState.discipline}', ${trainerState.setIdx})">
          🔄 Zkusit znovu
        </button>
        <button class="btn-wood" onclick="showTrainerMenu()">
          🗺️ Zpět na mapu trenažéru
        </button>
      </div>
    </div>`;
}

/* === NAČTENÍ JMÉNA Z PŘIHLÁŠENÍ === */
window.addEventListener("DOMContentLoaded", () => {
  const saved = sessionStorage.getItem("pirati_p_auth");
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (parsed && parsed.playerName) {
        trainerState.playerName = parsed.playerName;
        trainerState.classCode = parsed.classCode || "";
      }
    } catch (_) {}
  }

  const badge = document.getElementById("player-badge");
  if (badge) {
    badge.textContent = trainerState.classCode
      ? `${trainerState.playerName} (${trainerState.classCode})`
      : trainerState.playerName;
  }
});
