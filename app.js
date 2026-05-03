const scene = document.querySelector("#scene");
const helicopter = document.querySelector("#helicopter");
const ladder = document.querySelector("#ladder");
const peopleLayer = document.querySelector("#people");
const modal = document.querySelector("#nameModal");
const form = document.querySelector("#nameForm");
const nameInput = document.querySelector("#nameInput");
const guessText = document.querySelector("#guessText");
const statusText = document.querySelector("#statusText");
const helicopterAudio = document.querySelector("#helicopterAudio");

const femaleNames = new Set([
  "ayse", "fatma", "emine", "zeynep", "elif", "derya", "selin", "seda",
  "gizem", "eda", "melis", "merve", "esra", "naz", "nazan", "yasemin", "leyla",
  "defne", "ece", "irem", "ipek", "deniz", "elifnaz", "lina", "maya", "ada",
  "sophia", "emma", "olivia", "ava", "mia", "isabella", "amelia", "charlotte",
  "harper", "evelyn", "luna", "ella", "grace", "zoe", "alice", "clara"
]);

const maleNames = new Set([
  "mehmet", "ahmet", "mustafa", "ali", "hasan", "huseyin", "ibrahim",
  "murat", "emre", "burak", "kerem", "kaan", "arda", "mert", "efe", "deniz",
  "yusuf", "omer", "enes", "baran", "can", "berk", "tolga", "onur",
  "liam", "noah", "oliver", "elijah", "james", "william", "benjamin", "lucas",
  "henry", "alexander", "mason", "ethan", "daniel", "jack", "leo", "michael"
]);

const personBlueprints = [
  { x: 18, y: 55, gender: "female", shirt: "#ff315d" },
  { x: 28, y: 72, gender: "male", shirt: "#00a7ff" },
  { x: 36, y: 42, gender: "female", shirt: "#ff8a00" },
  { x: 45, y: 76, gender: "male", shirt: "#854cff" },
  { x: 55, y: 52, gender: "female", shirt: "#ff2ccc" },
  { x: 64, y: 73, gender: "male", shirt: "#0aa8a8" },
  { x: 74, y: 44, gender: "female", shirt: "#ffcf25" },
  { x: 82, y: 64, gender: "male", shirt: "#2e54ff" },
  { x: 24, y: 34, gender: "male", shirt: "#00c760" },
  { x: 69, y: 29, gender: "female", shirt: "#f03a8d" },
  { x: 51, y: 86, gender: "male", shirt: "#fb5148" },
  { x: 13, y: 76, gender: "female", shirt: "#18c978" }
];

let phase = "idle";
let passengerOnBoard = false;
let people = [];

function createPeople() {
  people = personBlueprints.map((person, index) => {
    const element = document.createElement("div");
    element.className = "person";
    element.dataset.gender = person.gender;
    element.dataset.index = String(index);
    element.style.left = `${person.x}%`;
    element.style.top = `${person.y}%`;
    element.style.setProperty("--shirt", person.shirt);
    element.innerHTML = '<span class="head"></span><span class="body"></span><span class="legs"></span>';
    peopleLayer.append(element);
    return { ...person, element, rescued: false };
  });
}

function normalizeName(name) {
  return name
    .trim()
    .toLocaleLowerCase("tr-TR")
    .replace(/\u0131/g, "i")
    .replace(/\u00fc/g, "u")
    .replace(/\u00f6/g, "o")
    .replace(/\u015f/g, "s")
    .replace(/\u00e7/g, "c")
    .replace(/\u011f/g, "g");
}

function guessGender(name) {
  const normalized = normalizeName(name);

  if (femaleNames.has(normalized)) return "female";
  if (maleNames.has(normalized)) return "male";

  const lastLetter = normalized.slice(-1);
  if (["a", "e", "i", "u"].includes(lastLetter)) return "female";
  if (["n", "r", "t", "k", "m", "l", "s", "h", "d", "p", "c"].includes(lastLetter)) return "male";

  return "male";
}

function setStatus(text) {
  statusText.textContent = text;
}

async function playHelicopterSound() {
  helicopterAudio.volume = 0.78;
  try {
    await helicopterAudio.play();
  } catch {
    setStatus("Sound is ready. Keep going.");
  }
}

function fadeAudio(targetVolume, duration = 1800, pauseWhenDone = false) {
  const startVolume = helicopterAudio.volume;
  const startTime = performance.now();

  function frame(now) {
    const progress = Math.min((now - startTime) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    helicopterAudio.volume = startVolume + (targetVolume - startVolume) * eased;

    if (progress < 1) {
      requestAnimationFrame(frame);
      return;
    }

    helicopterAudio.volume = targetVolume;
    if (pauseWhenDone) {
      helicopterAudio.pause();
      helicopterAudio.currentTime = 0;
    }
  }

  requestAnimationFrame(frame);
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function openModal() {
  modal.classList.add("open");
  guessText.textContent = "Press Enter to send one passenger up the ladder.";
  nameInput.value = "";
  window.setTimeout(() => nameInput.focus(), 80);
}

function closeModal() {
  modal.classList.remove("open");
  nameInput.blur();
}

async function callHelicopter() {
  if (phase !== "idle") return;

  phase = "incoming";
  setStatus("Helicopter incoming...");
  await playHelicopterSound();

  helicopter.classList.add("incoming");
  await wait(3200);

  helicopter.classList.remove("incoming");
  helicopter.classList.add("hovering");
  ladder.classList.add("deployed");
  phase = "waiting";
  setStatus("The rope ladder is down. Type a name.");
  await wait(520);
  openModal();
}

function choosePassenger(gender) {
  const candidates = people.filter((person) => person.gender === gender && !person.rescued);
  if (!candidates.length) return null;

  const ladderRect = ladder.getBoundingClientRect();
  const ladderX = ladderRect.left + ladderRect.width / 2;

  return candidates
    .map((person) => {
      const rect = person.element.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      return { person, distance: Math.abs(x - ladderX) };
    })
    .sort((a, b) => a.distance - b.distance)[0].person;
}

function animateTransform(element, keyframes, options) {
  const animation = element.animate(keyframes, options);
  return animation.finished;
}

async function movePassenger(person) {
  const element = person.element;
  const personRect = element.getBoundingClientRect();
  const ladderRect = ladder.getBoundingClientRect();
  const heliRect = helicopter.getBoundingClientRect();

  const startX = personRect.left + personRect.width / 2;
  const startY = personRect.top + personRect.height / 2;
  const ladderX = ladderRect.left + ladderRect.width / 2;
  const ladderBaseY = ladderRect.bottom - personRect.height * 0.38;
  const doorY = heliRect.top + heliRect.height * 0.58;
  const climbX = ladderX - startX;
  const climbY = doorY - startY;
  const walkX = ladderX - startX;
  const walkY = ladderBaseY - startY;

  element.classList.add("walking");
  await animateTransform(
    element,
    [
      { transform: "translate(-50%, -50%) translate(0, 0) scale(1)" },
      { transform: `translate(-50%, -50%) translate(${walkX}px, ${walkY}px) scale(1.04)` }
    ],
    { duration: 1350, easing: "cubic-bezier(.2,.8,.18,1)", fill: "forwards" }
  );

  element.classList.remove("walking");
  element.classList.add("climbing");
  await animateTransform(
    element,
    [
      { transform: `translate(-50%, -50%) translate(${walkX}px, ${walkY}px) scale(1.04)` },
      { transform: `translate(-50%, -50%) translate(${climbX}px, ${climbY}px) scale(0.58)` }
    ],
    { duration: 1500, easing: "cubic-bezier(.35,0,.25,1)", fill: "forwards" }
  );

  element.classList.remove("climbing");
  element.classList.add("rescued");
  person.rescued = true;
}

async function leaveIsland() {
  ladder.classList.remove("deployed");
  ladder.classList.add("retracting");
  setStatus("Passenger on board. Leaving the island...");
  await wait(700);

  helicopter.classList.remove("hovering");
  helicopter.classList.add("leaving");
  fadeAudio(0, 3300, true);

  await wait(4000);
  phase = "complete";
  setStatus("Rescue complete. Only one passenger escaped.");
}

async function boardPassenger(name) {
  if (phase !== "waiting" || passengerOnBoard) return;

  const gender = guessGender(name);
  const passenger = choosePassenger(gender);
  if (!passenger) {
    guessText.textContent = "No matching passenger is available.";
    return;
  }

  passengerOnBoard = true;
  phase = "boarding";
  closeModal();
  setStatus(`${name.trim()} was guessed as ${gender}. Boarding now...`);
  await movePassenger(passenger);
  await leaveIsland();
}

scene.addEventListener("click", callHelicopter);

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = nameInput.value.trim();
  if (!name) {
    guessText.textContent = "Please type a name first.";
    return;
  }

  boardPassenger(name);
});

window.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && phase === "waiting") {
    nameInput.focus();
  }
});

createPeople();
