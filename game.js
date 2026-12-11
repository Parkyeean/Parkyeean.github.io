const player = document.querySelector(".player");
const classroom = document.querySelector(".classroom");
const outdoors = document.querySelector(".outdoors");
const lunchBirds = outdoors.querySelectorAll(".lunch-bird");
const lunchScene = document.querySelector(".lunch-scene");
const lunchDialogue = lunchScene.querySelector(".lunch-dialogue");
const lunchTable = lunchScene.querySelector(".lunch-table");
const friendHeartsHud = document.querySelector(".hearts");
const flyingFriendHeart = document.querySelector(".friend-heart-lost");
let friendHearts = 5;
let hp = 70; // 시작 HP
let money = 20000;
const flashTimers = new WeakMap();
function flashHud(element) {
  clearTimeout(flashTimers.get(element));
  element.classList.add("changed");
  flashTimers.set(element, setTimeout(() => element.classList.remove("changed"), 2200));
}
const hpStatus = document.querySelector(".hp-status");
const hpCells = Array.from({ length: 10 }, () => {
  const cell = document.createElement("span");
  hpStatus.querySelector(".hp-fill").append(cell);
  return cell;
});

function renderHp() {
  hpStatus.setAttribute("aria-label", "HP " + hp);
  hpCells.forEach((cell, index) => cell.classList.toggle("filled", index < Math.round(hp / 10)));
  const digits = Array.from(String(hp), digit => {
    const image = new Image();
    image.alt = "";
    image.src = "assets/hud-digit-" + digit + ".png";
    return image;
  });
  hpStatus.querySelector(".hp-value").replaceChildren(...digits);
}
renderHp();

// ───────────────────────── 경제 · HP · 하트 · 섭취량 ─────────────────────────
// 음식 수치. 당류(g)·나트륨(mg)·포화지방(g)·팜유(1=팜 계열 기름 사용)
const foodStats = {
  "컵라면":       { price: 1200, hp: 30, sugar: 4,  sodium: 1550, satFat: 6,   palm: 1 },
  "짜파게티":     { price: 1500, hp: 38, sugar: 7,  sodium: 1000, satFat: 9,   palm: 1 },
  "불닭볶음면":   { price: 1500, hp: 40, sugar: 7,  sodium: 1280, satFat: 9,   palm: 1 },
  "핫바":         { price: 1200, hp: 22, sugar: 4,  sodium: 550,  satFat: 3,   palm: 0 },
  "편의점빵":     { price: 1500, hp: 25, sugar: 11, sodium: 280,  satFat: 12,  palm: 1 },
  "과자":         { price: 1000, hp: 15, sugar: 9,  sodium: 260,  satFat: 5,   palm: 1 },
  "초코송이":     { price: 1000, hp: 15, sugar: 16, sodium: 50,   satFat: 6,   palm: 1 },
  "편의점 떡볶이": { price: 2500, hp: 35, sugar: 17, sodium: 1350, satFat: 1,   palm: 0 },
  "삼각김밥":     { price: 1200, hp: 24, sugar: 3,  sodium: 600,  satFat: 2,   palm: 0 },
  "딸기 샌드위치": { price: 1800, hp: 26, sugar: 18, sodium: 350,  satFat: 8,   palm: 0 },
  "햄버거":       { price: 4500, hp: 50, sugar: 12, sodium: 900,  satFat: 7,   palm: 0 },
  "편의점커피":   { price: 1500, hp: 15, sugar: 25, sodium: 150,  satFat: 3,   palm: 0 },
  "카페라떼":     { price: 2000, hp: 18, sugar: 30, sodium: 200,  satFat: 5,   palm: 0 },
  "에너지드링크": { price: 1800, hp: 30, sugar: 39, sodium: 280,  satFat: 0,   palm: 0 },
  "반숙란":       { price: 3000, hp: 8,  sugar: 0,  sodium: 130,  satFat: 3,   palm: 0 },
  "바나나":       { price: 2000, hp: 5,  sugar: 14, sodium: 1,    satFat: 0.1, palm: 0 },
  "녹차":         { price: 2500, hp: 2,  sugar: 0,  sodium: 50,   satFat: 0,   palm: 0 },
  "급식":         { price: 0,    hp: 45, sugar: 8,  sodium: 1100, satFat: 5,   palm: 0 },
  // ↓ PC방 메뉴
  "치킨마요덮밥": { price: 6500, hp: 45, sugar: 7,  sodium: 950,  satFat: 5,   palm: 0 },
  "제육덮밥":     { price: 7000, hp: 45, sugar: 11, sodium: 1150, satFat: 6,   palm: 0 },
  "김치볶음밥":   { price: 6000, hp: 40, sugar: 5,  sodium: 1100, satFat: 4,   palm: 0 },
  "불고기덮밥":   { price: 7000, hp: 42, sugar: 14, sodium: 950,  satFat: 5,   palm: 0 },
  "비빔면":       { price: 4500, hp: 36, sugar: 13, sodium: 1200, satFat: 7,   palm: 1 },
  "봉지라면":     { price: 4000, hp: 38, sugar: 5,  sodium: 1750, satFat: 8,   palm: 1 },
};
const healthyFoods = ["반숙란", "바나나", "녹차"];

// 활동별 HP 변화
const hpRules = {
  lessonQuarter: { study: -14, phone: -3, game: -2 }, // 수업 15분(한 칸)마다 (기본 소모 6 포함)
  quiz: -35, sleepyClass: -12, reportClass: -16,
  homeStudy: -22, homeGame: 3, dance: 3, night: -25,
};
const soloLunchHeartCost = 2;
const dailyLimits = { sugar: 100, sodium: 2000, satFat: 15 }; // 1일 영양성분 기준치
const intake = { sugar: 0, sodium: 0, satFat: 0, palm: 0, foods: [] };
let gameOver = false;

function changeHp(amount, quiet = false) {
  if (gameOver) return;
  const next = Math.max(0, Math.min(100, hp + amount));
  if (next === hp) return;
  hp = next;
  renderHp();
  if (!quiet) flashHud(hpStatus);
  if (hp <= 0) showGameOver();
}
function gainHp(amount) { changeHp(amount); }

// 소지금: wallet-base 위에 hud-digit-0~9 이미지를 6px 간격으로 놓는다 (초기 20000과 같은 자간)
function renderMoney(flash = true) {
  const counter = document.querySelector(".money-value");
  const wallet = document.querySelector(".money");
  counter.hidden = false;
  counter.replaceChildren(...Array.from(String(Math.max(0, money)), digit => {
    const image = new Image();
    image.alt = "";
    image.src = "assets/hud-digit-" + digit + ".png";
    return image;
  }));
  wallet.src = "assets/wallet-base.png";
  wallet.alt = "소지금 " + money + "원";
  if (!flash) return;
  flashHud(wallet);
  flashHud(counter);
}

// 음식을 사서 먹는다. 돈이 모자라면 false.
function consumeFood(name, free = false) {
  const food = foodStats[name];
  if (!food || (!free && food.price > money)) return false;
  if (food.price && !free) {
    money -= food.price;
    renderMoney();
  }
  intake.sugar += food.sugar;
  intake.sodium += food.sodium;
  intake.satFat += food.satFat;
  intake.palm += food.palm;
  intake.foods.push(name);
  changeHp(food.hp);
  return true;
}

function canAfford(name) { return (foodStats[name]?.price ?? Infinity) <= money; }

function markAffordable(buttons) {
  let any = false;
  buttons.forEach(button => {
    const food = foodStats[button.dataset.food || button.getAttribute("aria-label")];
    if (!food) return;
    const ok = food.price <= money;
    any ||= ok;
    button.disabled = !ok;
    button.classList.toggle("unaffordable", !ok);
    button.dataset.price = food.price.toLocaleString() + "원";
  });
  return any;
}

function gainFriendHeart() {
  if (friendHearts >= 5) return;
  friendHearts += 1;
  const art = friendHearts >= 5 ? "assets/hearts.png" : "assets/friend-hearts-" + friendHearts + ".png";
  friendHeartsHud.style.setProperty("--flash-art", friendHearts >= 5 ? "url(assets/hearts.png)" : "url(assets/friend-hearts-" + friendHearts + "-flash31.png)");
  flashHud(friendHeartsHud);
  friendHeartsHud.src = art;
  friendHeartsHud.alt = "분홍 하트 1개, 빨간 하트 " + friendHearts + "개";
}

const intakeReport = document.querySelector(".intake-report");
// 섭취 리포트: 템플릿(327×180) 위에 아이콘 개수 + 숫자를 그림
const reportArt = {};
["template","salt","sugar","fat","oil"].forEach(k => { reportArt[k] = new Image(); reportArt[k].src = "assets/report-" + k + ".png"; });
const reportDigits = Array.from({ length: 10 }, (_, n) => { const im = new Image(); im.src = "assets/hud-digit-" + n + ".png"; return im; });
// 아이콘 1개 단위 (예: 나트륨 2000mg = 소금 1개)
const reportRows = [
  { key: "sodium", icon: "salt",  per: 2000, step: 11, bottom: 65,  base: 62,  unitLeft: 300 },
  { key: "sugar",  icon: "sugar", per: 50,   step: 10, bottom: 89,  base: 88,  unitLeft: 312 },
  { key: "satFat", icon: "fat",   per: 10,   step: 12, bottom: 114, base: 112, unitLeft: 312 },
  { key: "palm",   icon: "oil",   per: 2,    step: 10, bottom: 138, base: 137, unitLeft: 285 },
];
async function drawIntakeReport(canvas) {
  await Promise.all([...Object.values(reportArt), ...reportDigits].map(im => im.decode().catch(() => {})));
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, 327, 180);
  ctx.drawImage(reportArt.template, 0, 0);
  reportRows.forEach(row => {
    const value = Math.round(intake[row.key]);
    const icon = reportArt[row.icon];
    const maxCount = Math.floor((262 - 151 - icon.width) / row.step) + 1;
    const count = Math.min(maxCount, Math.ceil(value / row.per));
    for (let i = 0; i < count; i++) ctx.drawImage(icon, 151 + i * row.step, row.bottom - icon.height + 1);
    const text = String(value);
    let x = row.unitLeft - 4 - (text.length * 7 - 1);
    for (const ch of text) { ctx.drawImage(reportDigits[+ch], x, row.base - 6); x += 7; }
  });
}
function showIntakeReport(title, onDone) {
  const card = intakeReport.querySelector(".intake-card");
  card.replaceChildren();
  const canvas = document.createElement("canvas");
  canvas.width = 327; canvas.height = 180;
  canvas.className = "intake-canvas";
  canvas.setAttribute("aria-label", title);
  card.append(canvas);
  drawIntakeReport(canvas);
  const ok = document.createElement("button");
  ok.type = "button";
  ok.className = "intake-ok";
  ok.textContent = onDone ? "확인" : "다시 하기";
  ok.onclick = () => {
    if (!onDone) return location.reload();
    intakeReport.hidden = true;
    onDone();
  };
  if (onDone) card.append(ok); // 마지막 보고서는 버튼 없이 끝
  intakeReport.hidden = false;
  if (onDone) ok.focus();
}

renderMoney(false);

function showGameOver() {
  if (gameOver) return;
  gameOver = true;
  scene = "game-over";
  held.clear();
  const over = document.querySelector(".game-over");
  over.hidden = false;
  window.setTimeout(() => {
    over.hidden = true;
    showIntakeReport("GAME OVER · 배가 고파서 쓰러졌다…", null);
  }, 1800);
}

let dayOneGreeted = false;
let soloLunchTrip = false;
const lunchFriendBurgers = lunchScene.querySelectorAll(".lunch-friend-burger");
const friendBiteFrames = [[0, 2, 3, 4, 5, 5], [0, 0, 1, 1, 3, 5]];
const lunchRoomBurger = lunchScene.querySelector(".lunch-room-burger");
const lunchBurger = lunchScene.querySelector(".lunch-burger");
const cafeteria = document.querySelector(".cafeteria-scene");
const cafeteriaTray = cafeteria.querySelector(".cafeteria-tray");
const cafeteriaIntro = cafeteria.querySelector(".cafeteria-intro");
const cafeteriaEat = cafeteria.querySelector(".cafeteria-eat");
let cafeteriaPhase;
const lunchEat = lunchScene.querySelector(".lunch-eat");
const pcInvite = lunchScene.querySelector(".pc-invite");
const pcYes = pcInvite.querySelector(".pc-yes");
const pcScene = document.querySelector(".pc-scene");
const pcPlayer = pcScene.querySelector(".pc-player");
const pcShadow = pcScene.querySelector(".pc-shadow");
const homeScene = document.querySelector(".home-scene");
const homeStudyLine = homeScene.querySelector(".home-study");
const homeStudyDesk = homeScene.querySelector(".home-study-desk");
const homeSleep = homeScene.querySelector(".home-sleep");
const nightDissolve = document.querySelector(".night-dissolve");
const nightZZ = document.querySelector(".night-zz");
const nightContext = nightDissolve.getContext("2d");
const nightPixels = nightContext.createImageData(nightDissolve.width, nightDissolve.height);
const nightTileOffsets = new Float32Array(nightDissolve.width * nightDissolve.height);
const nightDissolveMs = 1450;
let nightStartedAt;
const homeIntro = homeScene.querySelector(".home-intro");
const homeQuestion = homeScene.querySelector(".home-question");
const homeRest = homeScene.querySelector(".home-rest");
const homePlayYes = homeRest.querySelector(".home-play-yes");
const homePlayNo = homeRest.querySelector(".home-play-no");
const homeYes = homeQuestion.querySelector(".home-yes");
const homeNo = homeQuestion.querySelector(".home-no");
const pcEndBubbles = pcScene.querySelectorAll(".pc-end-blue, .pc-end-agree, .pc-end-green");
const pcArrival = pcScene.querySelector(".pc-arrival");
const pcMenuScene = document.querySelector(".pc-menu-scene");
const pcOptions = pcMenuScene.querySelectorAll(".pc-food");
const pcLoadScene = document.querySelector(".pc-load-scene");
const pcLoadInstructions = pcLoadScene.querySelector(".pc-load-instructions");
const pcLoadBubbles = pcLoadScene.querySelectorAll(".pc-friend-blue, .pc-friend-green");
let pcX = 35;
let pcY = 101;
const finalLunchBite = 5;
let lunchBites = 0;
let birdX = 982;
let birdDirection = -1;
let alternateBirdPath = false;
const morning = document.querySelector(".morning");
const originalMorning = morning.getAttribute("src");
const dayTwoMorningDialogue = document.querySelector(".day2-tired");
let dayTwoGreetingShown = false;
const clock = document.querySelector(".clock");
const hand = document.querySelector(".hand");
const morningDuration = 4 * 60_000;
const morningStartHour = 8;
const morningHours = 4;
const secondPeriodStartMinute = 190;
const lunchMinute = 280; // 2교시 끝 12:40

let gameStartedAt = performance.now();
const screenWidth = 960;
const roomWidth = 1131;
const visibleRoomWidth = 368;
const playerStart = 129;
const formerGreetingEnd = 282 + visibleRoomWidth / 2;
const greetingEnd = (playerStart + formerGreetingEnd) / 2;
const idle = player.src;
const walkNumbers = [50, 49, 50, 51];
const walk = ['assets/player-side.png', 'assets/player-step-1.png', 'assets/player-side.png', 'assets/player-step-2.png'].map((path, index) => {
  const image = new Image(index % 2 ? 27 : 24, 66);
  image.src = path;
  return image;
});
const held = new Set();
const directions = { ArrowLeft: -1, ArrowRight: 1 };
let center = playerStart;
let hallwayVelocity = 0;
let lastTime;
let movingTime = 0;
let current = idle;

window.addEventListener("keydown", (event) => {
  if (scene === "dance" && event.key in danceKeys) {
    event.preventDefault();
    if (!event.repeat && danceExpectedKey) {
      const now = performance.now();
      finishDanceBeat(event.key === danceExpectedKey && now - danceBeatAt < danceBeatMs, now);
    }
    return;
  }
  const verticalPCMove = scene === "pc" && (event.key === "ArrowUp" || event.key === "ArrowDown");
  if (!(event.key in directions) && !verticalPCMove) return;
  event.preventDefault();
  held.add(event.key);
});
const foodPalettes = [
  [254,255,259,"IT’S REALLY GOOD."],
  [261,263,260,"THIS IS SO DELICIOUS!"],
  [248,250,271,"IT’S GOOD!"],
  [242,235,243,"THIS IS INSANELY GOOD!"],
];
const paletteUses = [0,0,0,0];
function chooseFoodPalette(name) {
  // 배경: 0 노랑, 1 빨강, 2 크림, 3 핑크
  const spicy = ["불닭볶음면", "편의점 떡볶이", "컵라면", "비빔면", "김치볶음밥", "제육덮밥"];
  const eligible = spicy.includes(name) ? [1] : healthyFoods.includes(name) ? [2] : [0,3];
  const minimum = Math.min(...eligible.map(index => paletteUses[index]));
  const choices = eligible.filter(index => paletteUses[index] === minimum);
  const index = choices[Math.floor(Math.random() * choices.length)];
  paletteUses[index]++;
  return foodPalettes[index];
}

let mealResultHook = null; // EAT 4번 후 결과 글자가 뜰 때 실행 (HP·돈 반영)
function startFoodReaction(root, food, finish) {
root.replaceChildren(document.querySelector("#eat-template").content.cloneNode(true));
const panel = root.querySelector(".panel");
const name = food.alt;
panel.setAttribute("aria-label", name + " 먹기");
const [gradient,firstFlower,message,caption] = chooseFoodPalette(name);
const art = id => schoolAssets["reaction-" + id];
panel.querySelector(".background").src = art(244).src;
panel.querySelector(".gradient-source").src = art(gradient).src;
panel.querySelector(".eat img").src = art(246).src;
panel.querySelector(".face").src = art(247).src;
panel.querySelector(".face").dataset.finishSrc = art(241).src;
panel.querySelector(".snack").src = food.src;
panel.querySelector(".snack").alt = name;
panel.querySelectorAll(".flowers img").forEach((flower,i) => { flower.src = art(firstFlower+i).src; });
panel.style.setProperty("--spin", gradient === 242 ? ".65s" : "1.2s");
const snack = panel.querySelector(".snack");
const eat = panel.querySelector(".eat");
const result = panel.querySelector(".result");
const flowers = panel.querySelector(".flowers");
const wave = panel.querySelector(".wave");
result.src = art(message).src;
result.alt = caption;
result.style.width = art(message).width / 320 * 100 + "%";
result.style.right = "45%";
result.style.left = "auto";
result.style.top = (message === 259 ? 50 : message === 271 ? 49 : 47) / 111 * 100 + "%";
eat.focus({preventScroll:true});
const healthy = healthyFoods.includes(name);
let bites = 0;
async function revealGradient() {
  const source = panel.querySelector(".gradient-source");
  await source.decode();
  const ctx = wave.getContext("2d");
  const buffer = document.createElement("canvas");
  buffer.width = wave.width;
  buffer.height = wave.height;
  const starts = new Float32Array(buffer.width * buffer.height);
  const edgeSpread = 17;
  for (let i = 0; i < starts.length; i++) {
const x = i % buffer.width;
starts[i] = x + Math.random() * edgeSpread;
  }
  const frame = ctx.createImageData(buffer.width, buffer.height);
  const mask = buffer.getContext("2d");
  const face = panel.querySelector(".face");
  const bounds = wave.getBoundingClientRect();
  const head = face.getBoundingClientRect();
  const x = Math.floor((head.left + head.width / 2 - bounds.left) / bounds.width * wave.width);
  const y = Math.floor((head.top + head.height / 2 - bounds.top) / bounds.height * wave.height);
  const faceThreshold = starts[y * wave.width + x];
  const start = performance.now();
  await new Promise(resolve => {
function step(now) {
  const progress = Math.min(1, (now - start) / 900);
  const edge = progress * (buffer.width + edgeSpread);
  for (let i = 0; i < starts.length; i++) {
    const alpha = i * 4 + 3;
    frame.data[alpha] = edge >= starts[i] ? 255 : 0;
  }
  mask.putImageData(frame, 0, 0);
  ctx.globalCompositeOperation = "source-over";
  ctx.drawImage(source, 0, 0);
  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(buffer, 0, 0);
  if (flowers.children[0].hidden && edge >= faceThreshold) {
    if (!healthy) face.src = face.dataset.finishSrc; // 건강식은 입이 안 나옴
    flowers.children[0].hidden = false;
  }
  if (progress < 1) requestAnimationFrame(step);
  else resolve();
}
requestAnimationFrame(step);
  });
}

// Each cropped copy shares the original image bounds so the four pieces meet exactly.
const pieces = ["0 0 50% 50%", "0 50% 50% 0", "50% 0 0 50%", "50% 50% 0 0"].map(insets => {
  const piece = snack.cloneNode();
  piece.alt = "";
  piece.style.clipPath = `inset(${insets})`;
  snack.before(piece);
  return piece;
});
snack.hidden = true;

eat.addEventListener("click", async () => {
  if (eat.disabled || bites >= 4) return;
  eat.disabled = true;
  const piece = pieces[bites++];
  await piece.animate([{opacity: 1}, {opacity: 0}], {duration: 240, fill: "forwards"}).finished;
  piece.hidden = true;
  if (bites === 1) {
await revealGradient();
  } else {
await new Promise(resolve => setTimeout(resolve, 300));
if (!healthy) flowers.children[bites - 1].hidden = false; // 건강식은 꽃 1개로 끝
  }
  if (bites === 4) {
eat.hidden = true;
await new Promise(resolve => setTimeout(resolve, 300));
panel.dataset.done = "";
result.hidden = false;
if (mealResultHook) { const hook = mealResultHook; mealResultHook = null; hook(); }
setTimeout(finish, 1900);
  } else {
eat.disabled = false;
  }
});

}

const shop = document.querySelector(".shop");
const shopBackground = shop.querySelector(".shop-background");
const shopFriends = shop.querySelectorAll(".shop-friend");
const foodComment = shop.querySelector(".food-comment");
const foodDecision = shop.querySelector(".food-decision");
const keepFood = foodDecision.querySelector(".food-keep");
const changeFood = foodDecision.querySelector(".food-change");
let pendingHealthyFood = null;
let decisionTimer = null;
const friendShopPositions = [[111, 201], [153, 205]];
const browseRoutes = [
  [[111,201], [151,178], [169,157], [136,174], [111,201]],
  [[153,205], [197,195], [243,172], [200,190], [153,205]],
];
const browseDuration = 2700;
let browsingStartedAt = null;
const commentPairs = [
  [[198, "엥 진짜 그거 먹게…?"], [199, "차라리 나랑 같이 초코빵 먹자."]],
  [[200, "음 맛없을 거 같아."], [201, "그냥 나랑 라면 사서 나눠먹자."]],
  [[202, "갑자기 건강식… 웃긴데."], [203, "최악의 선택!"]],
];
let commentsHeard = 0;
let commentPair = commentPairs[0];
const shopSign = shop.querySelector(".shop-sign");
const shopDialogue = shop.querySelector(".shop-dialogue");
const shopStaff = shop.querySelector(".shop-staff");
const shopPlayer = shop.querySelector(".shop-player");
const products = shop.querySelector(".products");
const productMenus = products.querySelectorAll(".product-menu");
const eating = shop.querySelector(".eating");
const mealRoot = eating.attachShadow({mode:"open"});
const hallFriends = document.querySelectorAll(".hall-friend");
const hallWalk = [[58, 59, 60, 61], [65, 66, 67, 68]];
const dayLabel = document.querySelector(".day");
const schoolAssets = {
  "chat-274": {"src": "assets/chat-274.png", "width": 49, "height": 18},
  "chat-174": {"src": "assets/chat-174.png", "width": 105, "height": 18},
  "chat-175": {"src": "assets/chat-175.png", "width": 51, "height": 18},
  "chat-188": {"src": "assets/chat-188.png", "width": 191, "height": 43},
  "chat-177": {"src": "assets/chat-177.png", "width": 51, "height": 18},
  "chat-176": {"src": "assets/chat-176.png", "width": 89, "height": 18},
  "chat-172": {"src": "assets/chat-172.png", "width": 84, "height": 18},
  "chat-167": {"src": "assets/chat-167.png", "width": 12, "height": 12},
  "chat-171": {"src": "assets/chat-171.png", "width": 105, "height": 18},
  "chat-182": {"src": "assets/chat-182.png", "width": 191, "height": 43},
  "chat-169": {"src": "assets/chat-167.png", "width": 12, "height": 12},
  "chat-168": {"src": "assets/chat-168.png", "width": 12, "height": 12},
  "chat-183": {"src": "assets/chat-183.png", "width": 191, "height": 43},
  "chat-181": {"src": "assets/chat-181.png", "width": 106, "height": 24},
  "chat-180": {"src": "assets/chat-180.png", "width": 88, "height": 18},
  "chat-184": {"src": "assets/chat-184.png", "width": 238, "height": 35},
  "chat-185": {"src": "assets/chat-185.png", "width": 191, "height": 43},
  "chat-187": {"src": "assets/chat-187.png", "width": 166, "height": 43},
  "chat-178": {"src": "assets/chat-178.png", "width": 191, "height": 43},
  "chat-179": {"src": "assets/chat-179.png", "width": 64, "height": 19},
  "chat-186": {"src": "assets/chat-186.png", "width": 191, "height": 43},
  "37": {"src": "assets/student-01.png", "width": 32, "height": 92},
  "38": {"src": "assets/student-02.png", "width": 32, "height": 112},
  "39": {"src": "assets/student-03.png", "width": 32, "height": 108},
  "40": {"src": "assets/student-04.png", "width": 32, "height": 112},
  "41": {"src": "assets/student-05.png", "width": 32, "height": 104},
  "42": {"src": "assets/student-06.png", "width": 40, "height": 104},
  "43": {"src": "assets/student-07.png", "width": 32, "height": 104},
  "44": {"src": "assets/student-08.png", "width": 32, "height": 108},
  "45": {"src": "assets/student-09.png", "width": 32, "height": 108},
  "46": {"src": "assets/student-10.png", "width": 32, "height": 108},
  "48": {"src": "assets/player-front.png", "width": 32, "height": 88},
  "49": {"src": "assets/player-step-1.png", "width": 36, "height": 88},
  "50": {"src": "assets/player-side.png", "width": 32, "height": 88},
  "51": {"src": "assets/player-step-2.png", "width": 36, "height": 88},
  "69": {"src": "assets/staff-day-1.png", "width": 32, "height": 96},
  "70": {"src": "assets/staff-day-2.png", "width": 32, "height": 96},
  "71": {"src": "assets/staff-day-3.png", "width": 32, "height": 96},
  "4": {"src": "assets/remember-activity.png", "width": 193, "height": 46},
  "5": {"src": "assets/remember-reels.png", "width": 193, "height": 46},
  "6": {"src": "assets/lunch-invite.png", "width": 193, "height": 46},
  "24": {"src": "assets/clock.png", "width": 21, "height": 21},
  "25": {"src": "assets/clock-hand.png", "width": 1, "height": 9},
  "85": {"src": "assets/shop-entrance.png", "width": 127, "height": 71},
  "86": {"src": "assets/shop-counter.png", "width": 36, "height": 25},
  "87": {"src": "assets/shop-sign.png", "width": 74, "height": 18},
  "88": {"src": "assets/shop-interior.png", "width": 127, "height": 71},
  "89": {"src": "assets/shop-dialogue.png", "width": 193, "height": 41},
  "100": {"src": "assets/most-efficient.png", "width": 125, "height": 29},
  "102": {"src": "assets/product-pointer.png", "width": 19, "height": 16},
  "116": {"src": "assets/eat-button.png", "width": 28, "height": 17},
  "120": {"src": "assets/heart-gradient.png", "width": 320, "height": 180},
  "121": {"src": "assets/heart-small.png", "width": 13, "height": 11},
  "122": {"src": "assets/heart-medium.png", "width": 27, "height": 22},
  "123": {"src": "assets/heart-large.png", "width": 40, "height": 34},
  "125": {"src": "assets/lesson-text.png", "width": 321, "height": 102},
  "126": {"src": "assets/seat-student-1.png", "width": 8, "height": 11},
  "127": {"src": "assets/seat-student-2.png", "width": 8, "height": 12},
  "128": {"src": "assets/seat-student-3.png", "width": 8, "height": 13},
  "129": {"src": "assets/seat-student-4.png", "width": 8, "height": 12},
  "130": {"src": "assets/seat-student-5.png", "width": 8, "height": 11},
  "131": {"src": "assets/seat-student-6.png", "width": 8, "height": 10},
  "133": {"src": "assets/podium.png", "width": 11, "height": 13},
  "135": {"src": "assets/lesson-notice.png", "width": 139, "height": 29},
  "136": {"src": "assets/lesson-backdrop.png", "width": 128, "height": 72},
  "137": {"src": "assets/speech-square.png", "width": 1, "height": 1},
  "138": {"src": "assets/bored-thought.png", "width": 139, "height": 29},
  "139": {"src": "assets/thought-box.png", "width": 139, "height": 29},
  "140": {"src": "assets/phone-thought.png", "width": 68, "height": 29},
  "141": {"src": "assets/rainbow-clock.png", "width": 21, "height": 21},
  "142": {"src": "assets/lesson-black.png", "width": 128, "height": 72},
  "143": {"src": "assets/phone-frame.png", "width": 59, "height": 131},
  "166": {"src": "assets/return-to-study.png", "width": 140, "height": 34},
  "168": {"src": "assets/study-desk.png", "width": 223, "height": 133},
  "170": {"src": "assets/study-book.png", "width": 153, "height": 102},
  "171": {"src": "assets/study-pencil.png", "width": 5, "height": 40},
  "172": {"src": "assets/resume-study.png", "width": 139, "height": 34},
  "173": {"src": "assets/play-game.png", "width": 139, "height": 34},
  "174": {"src": "assets/platform-short.png", "width": 20, "height": 23},
  "186": {"src": "assets/platform-medium.png", "width": 42, "height": 23},
  "176": {"src": "assets/platform-long.png", "width": 119, "height": 23},
  "177": {"src": "assets/platform-initial.png", "width": 71, "height": 23},
  "179": {"src": "assets/jump-background.png", "width": 216, "height": 96},
  "180": {"src": "assets/jump-start.png", "width": 216, "height": 96},
  "183": {"src": "assets/jumper-standing.png", "width": 14, "height": 18},
  "184": {"src": "assets/jumper-standing.png", "width": 14, "height": 18},
  "187": {"src": "assets/finish-class-label.png", "width": 36, "height": 16},
  "188": {"src": "assets/finish-label.png", "width": 36, "height": 16},
  "189": {"src": "assets/finish-text.png", "width": 45, "height": 13},
  "191": {"src": "assets/break-invite.png", "width": 139, "height": 29},
  "192": {"src": "assets/break-seated-1.png", "width": 10, "height": 5},
  "193": {"src": "assets/break-seated-2.png", "width": 11, "height": 6},
  "194": {"src": "assets/break-seated-1.png", "width": 10, "height": 5},
  "196": {"src": "assets/study-book-2.png", "width": 154, "height": 102},
  "197": {"src": "assets/study-book-3.png", "width": 154, "height": 103},
  "198": {"src": "assets/friend-food-comment-198.png", "width": 123, "height": 27},
  "199": {"src": "assets/friend-food-comment-199.png", "width": 162, "height": 22},
  "200": {"src": "assets/friend-food-comment-200.png", "width": 105, "height": 22},
  "201": {"src": "assets/friend-food-comment-201.png", "width": 166, "height": 22},
  "202": {"src": "assets/friend-food-comment-202.png", "width": 135, "height": 22},
  "203": {"src": "assets/friend-food-comment-203.png", "width": 86, "height": 27},
  "206": {"src": "assets/friend-shop-intro.png", "width": 193, "height": 41},
  "207": {"src": "assets/friend-shop-choices.png", "width": 193, "height": 44},
  "208": {"src": "assets/friend-blue-with-food.png", "width": 7, "height": 24},
  "209": {"src": "assets/friend-green-with-food.png", "width": 8, "height": 24},
  "222": {"src": "assets/lesson-text-2.png", "width": 323, "height": 102},
  "223": {"src": "assets/food-decision.png", "width": 178, "height": 41},
  "228": {"src": "assets/lunch-notice.png", "width": 139, "height": 29},
  "229": {"src": "assets/jump-hold-instruction.png", "width": 116, "height": 18},
  "94": {"src": "assets/bread.png", "width": 49, "height": 52},
  "96": {"src": "assets/top-pick-ramen.png", "width": 76, "height": 76},
  "97": {"src": "assets/top-pick.png", "width": 125, "height": 29},
  "119": {"src": "assets/ramen.png", "width": 55, "height": 55},
  "124": {"src": "assets/snack.png", "width": 37, "height": 48},
  "103": {"src": "assets/eggs.png", "width": 59, "height": 59},
  "143 (2)": {"src": "assets/reel-143-photo.png", "width": 38, "height": 62},
  "144": {"src": "assets/reel-144.png", "width": 44, "height": 76},
  "145": {"src": "assets/reel-145.png", "width": 52, "height": 67},
  "146": {"src": "assets/reel-146.png", "width": 52, "height": 86},
  "147": {"src": "assets/reel-147.png", "width": 44, "height": 77},
  "149": {"src": "assets/reel-149.png", "width": 44, "height": 62},
  "150": {"src": "assets/reel-150.png", "width": 47, "height": 84},
  "151": {"src": "assets/reel-151.png", "width": 51, "height": 90},
  "152": {"src": "assets/reel-152.png", "width": 42, "height": 75},
  "153": {"src": "assets/reel-153.png", "width": 44, "height": 80},
  "154": {"src": "assets/reel-154.png", "width": 45, "height": 79},
  "155": {"src": "assets/reel-155.png", "width": 44, "height": 76},
  "156": {"src": "assets/reel-156.png", "width": 44, "height": 79},
  "158": {"src": "assets/reel-158.png", "width": 44, "height": 79},
  "160": {"src": "assets/reel-160.png", "width": 47, "height": 86},
  "161": {"src": "assets/reel-161.png", "width": 42, "height": 75},
  "162": {"src": "assets/reel-162.png", "width": 43, "height": 78},
  "163": {"src": "assets/reel-163.png", "width": 46, "height": 81},
  "164": {"src": "assets/reel-164.png", "width": 47, "height": 82},
  "165": {"src": "assets/reel-165.png", "width": 46, "height": 81},
  "lunch-bird-101": {"src": "assets/lunch-bird-101.png", "width": 9, "height": 6},
  "lunch-bird-102": {"src": "assets/lunch-bird-102.png", "width": 9, "height": 6},
  "lunch-room-clean": {"src": "assets/lunch-room-clean.png", "width": 128, "height": 72},
  "lunch-dialogue": {"src": "assets/lunch-dialogue.png", "width": 193, "height": 42},
  "lunch-table": {"src": "assets/lunch-table.png", "width": 33, "height": 33},
  "lunch-bite-0": {"src": "assets/lunch-bite-0.png", "width": 19, "height": 24},
  "lunch-bite-1": {"src": "assets/lunch-bite-1.png", "width": 19, "height": 24},
  "lunch-bite-2": {"src": "assets/lunch-bite-2.png", "width": 19, "height": 24},
  "lunch-bite-3": {"src": "assets/lunch-bite-3.png", "width": 19, "height": 14},
  "lunch-bite-4": {"src": "assets/lunch-bite-4.png", "width": 19, "height": 9},
  "lunch-bite-5": {"src": "assets/lunch-bite-5.png", "width": 19, "height": 9},
  "pc-invite": {"src": "assets/pc-invite.png", "width": 193, "height": 41},
  "pc-room": {"src": "assets/pc-room.png", "width": 202, "height": 115},
  "pc-player": {"src": "assets/pc-player.png", "width": 8, "height": 22},
  "pc-shadow": {"src": "assets/pc-shadow.png", "width": 14, "height": 12},
  "pc-arrival": {"src": "assets/pc-arrival.png", "width": 59, "height": 32},
  "pc-skip": {"src": "assets/pc-skip.png", "width": 123, "height": 32},
  "pc-menu": {"src": "assets/pc-menu.png", "width": 165, "height": 135},
  "pc-loading-framed": {"src": "assets/pc-loading-framed.png", "width": 191, "height": 147},
  "dance-monitor": {"src": "assets/dance-monitor.png", "width": 191, "height": 147},
  "dance-result": {"src": "assets/dance-result.png", "width": 182, "height": 35},
  "pc-end-blue": {"src": "assets/pc-end-blue.png", "width": 97, "height": 34},
  "pc-end-agree": {"src": "assets/pc-end-agree.png", "width": 75, "height": 34},
  "pc-end-green": {"src": "assets/pc-end-green.png", "width": 55, "height": 34},
  "pc-friend-blue": {"src": "assets/pc-friend-blue.png", "width": 85, "height": 33},
  "pc-friend-green": {"src": "assets/pc-friend-green.png", "width": 73, "height": 21},
  "dance-52": {"src": "assets/dance-52.png", "width": 113, "height": 34},
  "dance-53": {"src": "assets/dance-53.png", "width": 113, "height": 34},
  "dance-54": {"src": "assets/dance-54.png", "width": 118, "height": 34},
  "dance-55": {"src": "assets/dance-55.png", "width": 90, "height": 34},
  "dance-56": {"src": "assets/dance-56.png", "width": 90, "height": 34},
  "dance-57": {"src": "assets/dance-57.png", "width": 90, "height": 34},
  "dance-58": {"src": "assets/dance-58.png", "width": 119, "height": 34},
  "dance-59": {"src": "assets/dance-59.png", "width": 33, "height": 34},
  "dance-60": {"src": "assets/dance-60.png", "width": 33, "height": 34},
  "dance-61": {"src": "assets/dance-61.png", "width": 33, "height": 34},
  "dance-62": {"src": "assets/dance-62.png", "width": 33, "height": 34},
  "dance-72": {"src": "assets/dance-72.png", "width": 188, "height": 147},
  "dance-75": {"src": "assets/dance-75.png", "width": 33, "height": 4},
  "dance-79": {"src": "assets/dance-79.png", "width": 181, "height": 50},
  "dance-59-hit": {"src": "assets/dance-59-hit.png", "width": 33, "height": 34},
  "dance-59-miss": {"src": "assets/dance-59-miss.png", "width": 33, "height": 34},
  "dance-60-hit": {"src": "assets/dance-60-hit.png", "width": 33, "height": 34},
  "dance-60-miss": {"src": "assets/dance-60-miss.png", "width": 33, "height": 34},
  "dance-61-hit": {"src": "assets/dance-61-hit.png", "width": 33, "height": 34},
  "dance-61-miss": {"src": "assets/dance-61-miss.png", "width": 33, "height": 34},
  "dance-62-hit": {"src": "assets/dance-62-hit.png", "width": 33, "height": 34},
  "dance-62-miss": {"src": "assets/dance-62-miss.png", "width": 33, "height": 34},
  "home-92": {"src": "assets/home-92.png", "width": 167, "height": 98},
  "home-93": {"src": "assets/home-93.png", "width": 193, "height": 46},
  "home-94": {"src": "assets/home-94.png", "width": 165, "height": 33},
  "home-95": {"src": "assets/home-95.png", "width": 165, "height": 33},
  "home-96": {"src": "assets/home-96.png", "width": 166, "height": 42},
  "home-97": {"src": "assets/home-97.png", "width": 271, "height": 155},
  "home-98": {"src": "assets/home-98.png", "width": 80, "height": 33},
  "night-zz": {"src": "assets/night-zz.png", "width": 150, "height": 67},
  "friend-heart-lost": {"src": "assets/friend-heart-lost.png", "width": 7, "height": 7},
  "friend-hearts-0": {"src": "assets/friend-hearts-0.png", "width": 67, "height": 17},
  "friend-hearts-1": {"src": "assets/friend-hearts-1.png", "width": 67, "height": 17},
  "friend-hearts-2": {"src": "assets/friend-hearts-2.png", "width": 67, "height": 17},
  "friend-hearts-3": {"src": "assets/friend-hearts-3.png", "width": 67, "height": 17},
  "friend-hearts-4": {"src": "assets/friend-hearts-4.png", "width": 67, "height": 17},
  "morning-day2": {"src": "assets/morning-day2.png", "width": 96, "height": 21},
  "day2-tired": {"src": "assets/day2-tired.png", "width": 193, "height": 51},
  "day2-shop-question": {"src": "assets/day2-shop-question.png", "width": 89, "height": 37},
  "drink-120": {"src": "assets/drink-120.png", "width": 23, "height": 77},
  "drink-121": {"src": "assets/drink-121.png", "width": 26, "height": 69},
  "drink-122": {"src": "assets/drink-122.png", "width": 40, "height": 65},
  "drink-123": {"src": "assets/drink-123.png", "width": 35, "height": 70},
  "teacher-day2": {"src": "assets/teacher-day2.png", "width": 40, "height": 108},
  "caffeine-127": {"src": "assets/caffeine-127.png", "width": 207, "height": 51},
  "caffeine-129": {"src": "assets/caffeine-129.png", "width": 148, "height": 37},
  "break-snack-130": {"src": "assets/break-snack-130.png", "width": 44, "height": 49},
  "break-snack-131": {"src": "assets/break-snack-131.png", "width": 64, "height": 61},
  "break-snack-132": {"src": "assets/break-snack-132.png", "width": 30, "height": 53},
  "break-snack-133": {"src": "assets/break-snack-133.png", "width": 193, "height": 40},
  "quiz-report": {"src": "assets/quiz-report.png", "width": 132, "height": 157},
  "quiz-announcement-spaced": {"src": "assets/quiz-announcement-spaced.png", "width": 210, "height": 62},
  "quiz-call-spaced": {"src": "assets/quiz-call-spaced.png", "width": 366, "height": 62},
  "quiz-153": {"src": "assets/quiz-153.png", "width": 31, "height": 24},
  "quiz-154": {"src": "assets/quiz-154.png", "width": 204, "height": 140},
  "quiz-instructions-spaced": {"src": "assets/quiz-instructions-spaced.png", "width": 468, "height": 62},
  "quiz-136": {"src": "assets/quiz-136.png", "width": 193, "height": 40},
  "quiz-137": {"src": "assets/quiz-137.png", "width": 242, "height": 143},
  "quiz-138": {"src": "assets/quiz-138.png", "width": 193, "height": 40},
  "quiz-139": {"src": "assets/quiz-139.png", "width": 7, "height": 15},
  "quiz-140": {"src": "assets/quiz-140.png", "width": 7, "height": 15},
  "quiz-141": {"src": "assets/quiz-141.png", "width": 7, "height": 15},
  "quiz-142": {"src": "assets/quiz-142.png", "width": 7, "height": 15},
  "quiz-143": {"src": "assets/quiz-143.png", "width": 7, "height": 15},
  "quiz-144": {"src": "assets/quiz-144.png", "width": 7, "height": 15},
  "quiz-145": {"src": "assets/quiz-145.png", "width": 7, "height": 15},
  "quiz-146": {"src": "assets/quiz-146.png", "width": 7, "height": 15},
  "quiz-147": {"src": "assets/quiz-147.png", "width": 7, "height": 15},
  "quiz-148": {"src": "assets/quiz-148.png", "width": 7, "height": 15},
  "quiz-150": {"src": "assets/quiz-138.png", "width": 193, "height": 40},
  "lunch-study-caption": {"src": "assets/lunch-study-caption.png", "width": 139, "height": 29},
  "lunch2-157": {"src": "assets/lunch2-157.png", "width": 241, "height": 49},
  "lunch2-158": {"src": "assets/lunch2-158.png", "width": 100, "height": 80},
  "lunch2-159": {"src": "assets/lunch2-159.png", "width": 55, "height": 55},
  "lunch2-160": {"src": "assets/lunch2-160.png", "width": 79, "height": 79},
  "lunch2-161": {"src": "assets/lunch2-161.png", "width": 74, "height": 74},
  "lunch2-162": {"src": "assets/lunch2-162.png", "width": 102, "height": 158},
  "lunch2-163": {"src": "assets/lunch2-163.png", "width": 102, "height": 158},
  "lunch2-164": {"src": "assets/arms-new.png", "width": 138, "height": 52},
  "lunch2-165": {"src": "assets/lunch2-165.png", "width": 97, "height": 153},
  "reaction-238": {"src": "assets/reaction-238.png", "width": 11, "height": 11},
  "reaction-score-up": {"src": "assets/reaction-score-up.png", "width": 193, "height": 53},
  "reaction-272": {"src": "assets/reaction-272.png", "width": 201, "height": 22},
  "reaction-266": {"src": "assets/reaction-266.png", "width": 11, "height": 11},
  "reaction-273": {"src": "assets/reaction-273.png", "width": 149, "height": 26},
  "reaction-259": {"src": "assets/reaction-259.png", "width": 128, "height": 19},
  "reaction-265": {"src": "assets/reaction-265.png", "width": 11, "height": 11},
  "reaction-271": {"src": "assets/reaction-271.png", "width": 75, "height": 19},
  "reaction-264": {"src": "assets/reaction-264.png", "width": 11, "height": 11},
  "reaction-258": {"src": "assets/reaction-258.png", "width": 11, "height": 11},
  "reaction-260": {"src": "assets/reaction-260.png", "width": 148, "height": 19},
  "reaction-248": {"src": "assets/reaction-248.png", "width": 320, "height": 111},
  "reaction-261": {"src": "assets/reaction-261.png", "width": 320, "height": 111},
  "reaction-263": {"src": "assets/reaction-263.png", "width": 11, "height": 11},
  "reaction-253": {"src": "assets/reaction-253.png", "width": 11, "height": 11},
  "reaction-247": {"src": "assets/reaction-247.png", "width": 28, "height": 24},
  "reaction-246": {"src": "assets/reaction-246.png", "width": 40, "height": 19},
  "reaction-252": {"src": "assets/reaction-252.png", "width": 11, "height": 11},
  "reaction-244": {"src": "assets/reaction-244.png", "width": 320, "height": 111},
  "reaction-250": {"src": "assets/reaction-250.png", "width": 11, "height": 11},
  "reaction-251": {"src": "assets/reaction-251.png", "width": 11, "height": 11},
  "reaction-241": {"src": "assets/reaction-241.png", "width": 28, "height": 24},
  "reaction-255": {"src": "assets/reaction-255.png", "width": 11, "height": 11},
  "reaction-254": {"src": "assets/reaction-254.png", "width": 320, "height": 111},
  "reaction-256": {"src": "assets/reaction-256.png", "width": 11, "height": 11},
  "reaction-242": {"src": "assets/reaction-242.png", "width": 320, "height": 111},
  "reaction-243": {"src": "assets/reaction-243.png", "width": 164, "height": 19},
  "reaction-257": {"src": "assets/reaction-257.png", "width": 11, "height": 11},
  "reaction-236": {"src": "assets/reaction-236.png", "width": 11, "height": 11},
  "reaction-237": {"src": "assets/reaction-237.png", "width": 11, "height": 11},
  "reaction-235": {"src": "assets/reaction-235.png", "width": 11, "height": 11},
  "score-digits": {"src": "assets/score-digits.png", "width": 60, "height": 7},
  "jump-instruction": {"src": "assets/jump-instruction.png", "width": 84, "height": 15},
  "class-label": {"src": "assets/class-label.png", "width": 29, "height": 10},
  "55": {"src": "assets/friend-blue.png", "width": 32, "height": 96},
  "56": {"src": "assets/friend-56.png", "width": 32, "height": 96},
  "57": {"src": "assets/friend-57.png", "width": 32, "height": 96},
  "58": {"src": "assets/friend-58.png", "width": 28, "height": 96},
  "59": {"src": "assets/friend-59.png", "width": 36, "height": 96},
  "60": {"src": "assets/friend-58.png", "width": 28, "height": 96},
  "61": {"src": "assets/friend-61.png", "width": 36, "height": 96},
  "62": {"src": "assets/friend-green.png", "width": 32, "height": 92},
  "63": {"src": "assets/friend-63.png", "width": 32, "height": 92},
  "64": {"src": "assets/friend-64.png", "width": 32, "height": 92},
  "65": {"src": "assets/friend-65.png", "width": 28, "height": 96},
  "66": {"src": "assets/friend-66.png", "width": 36, "height": 96},
  "67": {"src": "assets/friend-65.png", "width": 28, "height": 96},
  "68": {"src": "assets/friend-68.png", "width": 36, "height": 96},
  "72": {"src": "assets/lesson-teacher.png", "width": 32, "height": 92},
  "76": {"src": "assets/lesson-teacher-3.png", "width": 32, "height": 100},
  "78": {"src": "assets/lesson-teacher-2.png", "width": 40, "height": 108},
  "class-label-period2": {"src": "assets/class-label-2.png", "width": 34, "height": 10},
  "135-period2": {"src": "assets/lesson-notice-2.png", "width": 139, "height": 29},
  "187-period2": {"src": "assets/finish-class-label-2.png", "width": 41, "height": 16},
  "189-period2": {"src": "assets/finish-text-2.png", "width": 45, "height": 13},
  "class-label-period3": {"src": "assets/class-label-period3.png", "width": 34, "height": 10},
  "135-period3": {"src": "assets/135-period3.png", "width": 139, "height": 29},
  "187-period3": {"src": "assets/187-period3.png", "width": 41, "height": 16},
  "189-period3": {"src": "assets/189-period3.png", "width": 45, "height": 13},
  "solo-lunch-question": {"src": "assets/solo-lunch-question.png", "width": 246, "height": 71},
  "cafeteria-1-1": {"src": "assets/cafeteria-1-1.png", "width": 151, "height": 118},
  "cafeteria-1-2": {"src": "assets/cafeteria-1-2.png", "width": 151, "height": 118},
  "cafeteria-1-3": {"src": "assets/cafeteria-1-3.png", "width": 151, "height": 118},
  "cafeteria-1-4": {"src": "assets/cafeteria-1-4.png", "width": 151, "height": 118},
  "cafeteria-2-1": {"src": "assets/cafeteria-2-1.png", "width": 151, "height": 118},
  "cafeteria-2-2": {"src": "assets/cafeteria-2-2.png", "width": 151, "height": 118},
  "cafeteria-2-3": {"src": "assets/cafeteria-2-3.png", "width": 151, "height": 118},
  "cafeteria-2-4": {"src": "assets/cafeteria-2-4.png", "width": 151, "height": 118},
  "134": {"src": "assets/lesson-classroom.png", "width": 128, "height": 72},
  "day1": {"src": "assets/day-1.png", "width": 27, "height": 13},
  "day2": {"src": "assets/day-2.png", "width": 27, "height": 13},
  "day3": {"src": "assets/day-3.png", "width": 27, "height": 13}
};
// 걷기 프레임을 미리 불러와 둔다. 안 그러면 브라우저(특히 Safari)가 새 포즈를 그리기 전에
// 이전 포즈를 새 폭으로 늘려 그려서, 걸을 때 몸이 커졌다 작아졌다 하는 것처럼 보인다.
const preloadedFrames = [48, 49, 50, 51, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68].map(id => {
  const image = new Image();
  image.src = schoolAssets[id].src;
  image.decode?.().catch(() => {});
  return image;
});
const staffOutfits = [69, 70, 71];
const studentAssets = [37, 38, 39, 40, 41, 42, 43, 44, 45, 46];
const shopWidth = 381;
const shopEntrance = 65;
const shopWalkEnd = shopWidth - 14;
const shopTransition = shopEntrance + (shopWalkEnd - shopEntrance) / 4;
let day = 1;
let scene = "classroom";
let breakShopVisit = false;
let shopPosition = shopEntrance;


function placeShopPerson(image, number, x, feet, scale = .75, depthSort = false) {
  const asset = schoolAssets[number];
  const width = asset.width * scale;
  if (image.getAttribute("src") !== asset.src) image.src = asset.src;
  image.style.aspectRatio = asset.width + " / " + asset.height;
  image.style.setProperty("--x", x - width / 2);
  image.style.setProperty("--y", feet - asset.height * scale);
  image.style.setProperty("--width", width);
  if (depthSort) image.style.zIndex = String(Math.round(feet));
}

function populateShop() {
  const lunchRush = breakShopVisit && classPeriod === 2;
  const customerCount = lunchRush ? 9 : (breakShopVisit || caffeineTripPlanned ? 5 : 2);
  const slots = lunchRush
    ? [[130, 143], [168, 145], [195, 157], [219, 146], [249, 155],
       [271, 169], [218, 181], [251, 194], [282, 201]]
    : [[132, 184], [182, 155], [209, 191], [233, 173], [273, 191]];
  const availableSlots = slots.slice();
  const availableStudents = studentAssets.slice();
  shop.querySelectorAll(".shop-customer").forEach((image, index) => {
    image.hidden = index >= customerCount;
    if (image.hidden) return;
    const [slot] = availableSlots.splice(Math.floor(Math.random() * availableSlots.length), 1);
    const [student] = availableStudents.splice(Math.floor(Math.random() * availableStudents.length), 1);
    placeShopPerson(image, student, ...slot, .75, true);
    image.style.setProperty("--crowd-delay", `-${Math.random() * 3}s`);
    const crowdPeriod = lunchRush ? 1.4 : 2.2;
    image.style.setProperty("--crowd-duration", `${crowdPeriod + Math.random() * 2}s`);
  });
  shopFriends.forEach((friend, index) => {
    friend.hidden = !breakShopVisit;
    if (breakShopVisit) placeShopPerson(friend, index === 0 ? 55 : 62, ...friendShopPositions[index], .75, true);
  });
  placeShopPerson(shopStaff, staffOutfits[day - 1], 75, 99);
  shopStaff.alt = `${day}일차 매점 직원`;
}

const beforeMealLines = [
  ["new-before-choice1", 53, "뭐 먹지."],
  ["new-before-choice-2", 125, "핫바 맛있어 보인다…"],
];
function showMealLine(lines) {
  const [sprite, width, caption] = lines[Math.floor(Math.random() * lines.length)];
  shopDialogue.src = "assets/" + sprite + ".png";
  shopDialogue.alt = caption;
  shopDialogue.style.setProperty("--width", width * 3);
  shopDialogue.style.setProperty("--x", (screenWidth - width * 3) / 2);
}
function enterShopScene() {
  scene = "shop";
  held.clear();
  shop.dataset.scene = scene;
  shopSign.hidden = true;
  shopDialogue.hidden = false;
  shopDialogue.style.setProperty("--x", 192);
  shopBackground.src = schoolAssets[88].src;
  placeShopPerson(shopPlayer, 48, 48, 200, .75, true);
  if (!breakShopVisit) {
    if (day === 2) {
      const dialogue = caffeineTripPlanned ? "break-snack-133" : "day2-shop-question";
      const caption = caffeineTripPlanned ? "출출하니까 같이 먹을 것도 골라야지." : "뭐 있는지 볼까?";
      showFriendShopDialogue(dialogue, caption);
      shopDialogue.style.setProperty("--x", (screenWidth - schoolAssets[dialogue].width * 3) / 2);
      window.setTimeout(showProducts, 1600);
      return;
    }
    showMealLine(beforeMealLines);
    shopInsideX = 48;
    window.setTimeout(showProducts, 3200);
    return;
  }
  if (day === 2 && classPeriod === 2) {
    showFriendShopDialogue(206, "뭐 먹을지 둘러보고 오자.");
    window.setTimeout(showProducts, 1600);
    return;
  }
  commentsHeard = 0;
  commentPair = commentPairs[Math.floor(Math.random() * commentPairs.length)];
  placeShopPerson(shopPlayer, 48, 66, 201, .75, true);
  showFriendShopDialogue(206, "뭐 먹을지 둘러보고 오자.");
  browsingStartedAt = performance.now();
  window.setTimeout(() => {
    browsingStartedAt = null;
    shopFriends.forEach((friend, index) => placeShopPerson(friend, 208 + index, ...friendShopPositions[index], 3, true));
    shopFriends.forEach((friend) => friend.style.setProperty("--facing", 1));
    showFriendShopDialogue(207, "나는 라면. 나는 초코빵. 너는?");
    window.setTimeout(showProducts, 2200);
  }, browseDuration);
}

function renderFriendBrowsing(now) {
  if (browsingStartedAt === null) return;
  const elapsed = Math.max(0, now - browsingStartedAt);
  shopFriends.forEach((friend, index) => {
    const route = browseRoutes[index];
    const progress = Math.max(0, Math.min(3.999, (elapsed - index * 140) / (browseDuration - index * 140) * 4));
    const segment = Math.floor(progress);
    const fraction = progress - segment;
    const [left, top] = route[segment];
    const [right, bottom] = route[segment + 1];
    const frame = hallWalk[index][Math.floor(elapsed / (index ? 135 : 110)) % 4];
    placeShopPerson(friend, frame, left + (right - left) * fraction, top + (bottom - top) * fraction, .75, true);
    friend.style.setProperty("--facing", right > left ? 1 : -1);
  });
}

function showFriendShopDialogue(number, text) {
  const asset = schoolAssets[number];
  shopDialogue.src = asset.src;
  shopDialogue.alt = text;
  shopDialogue.style.setProperty("--width", asset.width * 3);
}

function startShopApproach() {
  scene = "approach";
  shopPosition = shopEntrance;
  shop.dataset.scene = scene;
  classroom.hidden = true;
  hallFriends.forEach((friend) => { friend.hidden = true; });
  player.hidden = true;
  morning.hidden = true;
  dayTwoMorningDialogue.hidden = true;
  shop.hidden = false;
  document.querySelector(".day1-greeting").hidden = true;
  shopSign.hidden = false;
  shopBackground.src = schoolAssets[85].src;
  populateShop();
  placeShopPerson(shopPlayer, 48, shopPosition, 200, .75, true);
}

const breakHallStart = 16;

function startBreakHallway(solo = false) {
  scene = "classroom";
  center = solo ? 944 : breakHallStart;
  classroom.style.setProperty("--room-left", "0%");
  classroom.style.setProperty("--room-right", 100 * (roomWidth - visibleRoomWidth) / roomWidth + "%");
  hallwayVelocity = 0;
  movingTime = 0;
  held.clear();
  morning.hidden = true;
  dayTwoMorningDialogue.hidden = true;
  classroom.hidden = false;
  player.hidden = false;
  shop.hidden = true;
  if (solo) hallFriends.forEach((friend) => { friend.hidden = true; });
  else renderHallFriends(center, 0, 0);
}

function renderHallFriends(playerCenter, roomLeft, direction) {
  const groupCenter = Math.max(roomLeft + 60, Math.min(roomLeft + visibleRoomWidth - 60, playerCenter));
  hallFriends.forEach((friend, index) => {
    const frame = direction ? hallWalk[index][(Math.floor(movingTime / (index ? 123 : 96)) + index) % 4] : (index === 0 ? 55 : 62);
    const strideOffset = Math.sin(playerCenter / (index ? 37 : 29) + index * 1.6);
    const spread = Math.max(0, Math.min(1, (playerCenter - breakHallStart) / 130));
    const closeAnchor = playerCenter + (index === 0 ? 26 : 51);
    const looseAnchor = groupCenter + (index === 0 ? -36 : 53) + strideOffset * (index ? 15 : 11);
    const anchor = Math.max(roomLeft + 15, Math.min(roomLeft + visibleRoomWidth - 15,
      closeAnchor + (looseAnchor - closeAnchor) * spread));
    placeShopPerson(friend, frame, anchor, index === 0 ? 368 : 374);
    friend.style.setProperty("--facing", direction || 1);
    friend.hidden = false;
  });
}

const dailyAllowance = 5000;
function advanceDay() {
  money += dailyAllowance; // 매일 아침 용돈
  renderMoney();
  breakShopVisit = false;
  caffeineTripPlanned = false;
  soloLunchTrip = false; // 전날 혼밥 상태가 남아 아침 복도에서 오른쪽으로 못 가던 문제
  day = day === staffOutfits.length ? 1 : day + 1;
  dayLabel.src = schoolAssets["day" + day].src;
  dayLabel.alt = `${day}일차`;
  scene = "classroom";
  center = playerStart;
  hallwayVelocity = 0;
  movingTime = 0;
  gameStartedAt = performance.now();
  held.clear();
  shop.hidden = true;
  shopDialogue.hidden = true;
  products.hidden = true;
  classroom.hidden = false;
  player.hidden = false;
  morning.src = day === 2 ? schoolAssets["morning-day2"].src : originalMorning;
  morning.hidden = false;
  dayTwoGreetingShown = false;
  dayTwoMorningDialogue.hidden = true;
  if (day === 3) {
    classroom.hidden = player.hidden = morning.hidden = true;
    startLesson(1);
  }
}

function showProducts() {
  scene = "products";
  shop.dataset.scene = scene;
  shopDialogue.hidden = true;
  clearFoodDecision();
  let menu = breakShopVisit ? "day1-after" : "day1-before";
  if (day === 2) {
    if (classPeriod === 2 && breakShopVisit) menu = "day2-lunch";
    else if (caffeineTripPlanned) menu = "day2-after";
    else menu = "day2-before";
  }
  productMenus.forEach(panel => { panel.hidden = panel.dataset.menu !== menu; });
  const panel = [...productMenus].find(item => item.dataset.menu === menu);
  const affordable = markAffordable(panel.querySelectorAll(".product-choice"));
  products.querySelector(".skip-meal").hidden = affordable;
  products.hidden = false;
}

function clearFoodDecision() {
  if (decisionTimer !== null) {
    window.clearTimeout(decisionTimer);
    decisionTimer = null;
  }
  foodComment.hidden = true;
  foodDecision.hidden = true;
  pendingHealthyFood = null;
  products.inert = false;
}

function beginEating(food) {
  if (scene !== "products" || (products.inert && food !== pendingHealthyFood)) return;
  if (breakShopVisit && day !== 2 && food.getAttribute("aria-label") === "반숙란" && commentsHeard < 2) {
    const [number, text] = commentPair[commentsHeard++];
    const comment = schoolAssets[number];
    foodComment.src = comment.src;
    foodComment.alt = text;
    foodComment.style.setProperty("--width", comment.width * 3);
    pendingHealthyFood = food;
    products.inert = true;
    foodComment.hidden = false;
    foodDecision.hidden = true;
    decisionTimer = window.setTimeout(() => {
      decisionTimer = null;
      if (pendingHealthyFood !== food || scene !== "products") return;
      foodDecision.hidden = false;
      keepFood.focus();
    }, 1000);
    return;
  }
  const foodName = food.getAttribute("aria-label");
  if (!canAfford(foodName)) return;
  if (breakShopVisit && day !== 2 && foodName === "반숙란" && commentsHeard >= 2) loseFriendHeart();
  clearFoodDecision();
  mealResultHook = () => consumeFood(foodName);
  scene = "eating";
  shop.dataset.scene = scene;
  products.hidden = true;
  eating.hidden = false;
  startFoodReaction(mealRoot, {
    src: food.dataset.foodSrc,
    alt: food.getAttribute("aria-label"),
  }, () => finishShopMeal(food.getAttribute("aria-label")));

}

keepFood.addEventListener("click", () => {
  if (!foodDecision.hidden && pendingHealthyFood) beginEating(pendingHealthyFood);
});
changeFood.addEventListener("click", () => {
  const food = pendingHealthyFood;
  clearFoodDecision();
  food?.focus();
});

products.querySelector(".skip-meal").addEventListener("click", () => {
  if (scene !== "products") return;
  clearFoodDecision();
  scene = "eating";
  products.hidden = true;
  finishShopMeal(null);
});

products.querySelectorAll(".product-choice").forEach(food => {
  food.addEventListener("click", () => beginEating(food));
});

async function finishShopMeal(foodName) {
  scene = "return-from-meal";
  shop.dataset.scene = "shop";
  const room = shop.querySelector(".shop-room");
  const duration = motionPreference.matches ? 0 : 680;
  await Promise.all([
    eating.animate([{opacity: 1}, {opacity: 0}], {duration, easing: "ease-in-out", fill: "forwards"}).finished,
    room.animate([{opacity: 0}, {opacity: 1}], {duration, easing: "ease-in-out"}).finished,
  ]);
  eating.hidden = true;
  eating.getAnimations().forEach(animation => animation.cancel());
  const lines = [
    ["reaction-272", schoolAssets["reaction-272"].width, "곧 있으면 수업 시작하겠다… 얼른 가자."],
    ["new-after-choice-1", 94, "좋은 선택이었다."],
  ];
  if (healthyFoods.includes(foodName)) {
    lines.push(["new-after-choice---healthy", 133, "배가 안 차. 좀 아쉬운데…"]);
  } else if (["컵라면", "짜파게티", "불닭볶음면", "핫바", "삼각김밥", "편의점 떡볶이"].includes(foodName)) {
    lines.push(["new-after-choice---instant", 140, "먹으니까 확실히 힘이 난다."]);
  }
  showMealLine(lines);
  shopDialogue.hidden = false;
  await new Promise(resolve => window.setTimeout(resolve, 3200));
  shopDialogue.hidden = true;
  if (day === 2 && classPeriod === 2 && breakShopVisit) startLunchStudy();
  else if (caffeineTripPlanned || breakShopVisit) {
    caffeineTripPlanned = false;
    startLesson(2);
  } else startLesson();
}

let shopInsideX = 48;
// "뭐 먹지" 대사 중에도 매점 안에서 좌우로 걸을 수 있게
function moveInsideShop(direction, elapsed) {
  const next = Math.max(14, Math.min(shopWidth - 14, shopInsideX + direction * elapsed * 0.13));
  const moving = next !== shopInsideX;
  shopInsideX = next;
  const frame = moving ? walkNumbers[Math.floor(movingTime / 105) % walkNumbers.length] : 48;
  movingTime = moving ? movingTime + elapsed : 0;
  placeShopPerson(shopPlayer, frame, shopInsideX, 200, .75, true);
  shopPlayer.style.setProperty("--facing", moving ? direction : 1);
}

function updateShopApproach(direction, elapsed) {
  const next = Math.max(14, Math.min(shopWidth - 14, shopPosition + direction * elapsed * 0.13));
  const moving = next !== shopPosition;
  shopPosition = next;
  const frame = moving ? walkNumbers[Math.floor(movingTime / 105) % walkNumbers.length] : 48;
  movingTime = moving ? movingTime + elapsed : 0;
  placeShopPerson(shopPlayer, frame, shopPosition, 200, .75, true);
  shopPlayer.style.setProperty("--facing", moving ? direction : 1);
  if (shopPosition >= shopTransition) enterShopScene();
}

    const lesson = document.querySelector(".lesson");
const lessonNotice = lesson.querySelector(".lesson-notice");
const teacherSpeaking = lesson.querySelector(".teacher-speaking");
const boredThought = lesson.querySelector(".lesson-bored");
const phoneThought = lesson.querySelector(".lesson-phone");
const phoneCard = lesson.querySelector(".lesson-phone-card");
const memoryCard = lesson.querySelector(".lesson-memory-card");
const phoneCaption = lesson.querySelector(".lesson-phone-text");
const studyCard = lesson.querySelector(".lesson-study-card");
const resumeCard = lesson.querySelector(".lesson-resume-card");
const gameCard = lesson.querySelector(".lesson-game-card");
const lessonDevice = lesson.querySelector(".lesson-device");
const yesButton = lesson.querySelector(".lesson-yes");
const noButton = lesson.querySelector(".lesson-no");
const lessonText = lesson.querySelector(".lesson-text");
const lessonHand = lesson.querySelector(".lesson-hand");
const lessonClockFace = lesson.querySelector(".lesson-clock-face");
const lessonClockRainbow = lesson.querySelector(".lesson-clock-rainbow");
const lessonEnd = lesson.querySelector(".lesson-end");
const lessonBreak = lesson.querySelector(".lesson-break");
const lunchStudyCaption = lessonBreak.querySelector(".lunch-study-caption");
const caffeineQuestion = lesson.querySelector(".lesson-caffeine");
const caffeineYes = caffeineQuestion.querySelector(".caffeine-yes");
const napLine = lesson.querySelector(".lesson-nap-line");
const napStudent = lesson.querySelector(".lesson-nap-student");
let caffeineTripPlanned = false;
const soloLunchQuestion = lesson.querySelector(".solo-lunch-question");
const breakInvite = lesson.querySelector(".break-invite");
const lessonTeacher = lesson.querySelector(".lesson-teacher");
const lessonClock = lesson.querySelector(".lesson-clock");
const breakFriends = lesson.querySelectorAll(".break-friend");
const frontWalk = [[56, 55, 57, 55], [63, 62, 64, 62]];
let friendsArriveAt = 0;
const breakSeats = lesson.querySelectorAll(".lesson-student");
const lessonSkip = lesson.querySelector(".lesson-skip");
const lessonContext = lessonText.getContext("2d");
const firstTeacherText = { asset: 125, lines: [[2, 8, [4, 9, 12, 17, 25, 30, 35, 38, 44, 52, 59, 64, 71, 74, 81, 85, 88, 95, 102, 107, 110, 112, 124, 129, 133, 138, 143, 150, 153, 158, 163, 165, 173, 178, 181, 186, 188, 192, 197, 199, 204, 209, 216, 219, 221, 225, 227, 233, 238, 243, 250, 258, 266, 273, 278, 283, 288, 296, 303, 308]], [11, 8, [4, 7, 13, 17, 25, 29, 32, 36, 48, 53, 60, 62, 67, 72, 78, 83, 89, 93, 99, 103, 112, 117, 120, 125, 130, 133, 140, 145, 148, 153, 156, 161, 171, 180, 185, 191, 198, 200, 207, 212, 217, 225, 232, 234, 240, 243, 254, 257, 262, 266, 275, 278, 281, 289, 292, 301, 303, 307, 310]], [21, 8, [4, 9, 12, 19, 31, 42, 44, 49, 52, 59, 66, 71, 75, 78, 83, 90, 93, 100, 105, 108, 112, 119, 125, 129, 133, 135, 140, 145, 153, 158, 163, 165, 170, 173, 183, 186, 188, 193, 198, 205, 209, 215, 227, 232, 235, 245, 248, 255, 260, 264, 269, 271, 277, 279, 282, 291, 297, 302, 305, 309, 311, 314]], [31, 8, [4, 7, 11, 14, 21, 25, 32, 34, 41, 46, 49, 55, 61, 66, 78, 85, 90, 98, 105, 110, 115, 120, 127, 132, 137, 141, 150, 156, 161, 164, 166, 176, 180, 183, 186, 194, 198, 202, 207, 214, 221, 226, 228, 235, 240, 248, 253, 255, 259, 263, 266, 272, 279, 284, 291, 294, 300, 305]], [40, 8, [4, 9, 14, 19, 22, 28, 30, 33, 37, 42, 46, 54, 58, 61, 66, 70, 79, 86, 93, 98, 100, 103, 106, 113, 116, 120, 126, 140, 143, 148, 151, 156, 162, 173, 178, 182, 192, 197, 202, 206, 208, 219, 222, 227, 229, 232, 236, 244, 252, 257, 264, 267, 272, 280, 284, 290, 295, 299, 305, 312, 316]], [50, 8, [4, 9, 12, 19, 24, 29, 34, 36, 39, 41, 44, 48, 51, 59, 62, 73, 76, 81, 89, 91, 97, 101, 109, 112, 123, 128, 132, 140, 143, 148, 153, 161, 164, 169, 173, 177, 186, 193, 198, 201, 206, 214, 221, 226, 229, 233, 237, 240, 247, 255, 260, 263, 271, 277, 282, 287, 290, 293]], [59, 8, [5, 7, 17, 21, 26, 31, 35, 39, 44, 50, 57, 61, 65, 73, 80, 85, 87, 91, 93, 100, 105, 112, 117, 120, 123, 130, 134, 140, 145, 150, 157, 162, 165, 168, 176, 181, 184, 189, 192, 197, 207, 213, 218, 222, 227, 232, 235, 238, 245, 250, 253, 260, 265, 270, 275, 277, 279, 282, 285, 288, 291]], [69, 8, [4, 9, 12, 17, 25, 30, 35, 38, 44, 52, 59, 64, 71, 74, 81, 85, 88, 95, 102, 107, 110, 112, 124, 129, 133, 145, 148, 153, 156, 160, 165, 168, 180, 183, 189, 191, 194, 200, 202, 206, 211, 219, 221, 224, 227, 229, 236, 245, 253, 256, 261, 268, 275, 280, 285, 290, 299, 306, 311]], [79, 8, [4, 7, 13, 17, 25, 29, 32, 36, 48, 53, 60, 62, 67, 72, 78, 83, 89, 93, 99, 103, 112, 117, 120, 125, 130, 133, 140, 145, 148, 153, 156, 161, 171, 180, 185, 191, 198, 200, 207, 212, 217, 225, 232, 234, 240, 243, 254, 257, 262, 266, 275, 278, 281, 289, 292, 301, 303, 307, 310]], [88, 8, [4, 9, 12, 19, 31, 42, 44, 49, 52, 59, 66, 71, 75, 78, 83, 90, 93, 100, 105, 108, 112, 119, 125, 129, 133, 135, 140, 145, 153, 158, 163, 165, 170, 173, 183, 186, 188, 193, 198, 205, 209, 215, 227, 232, 235, 245, 248, 255, 260, 264, 269, 271, 277, 279, 282, 291, 297, 302, 305, 309, 311, 314]]], heightScale: 1 };
const secondTeacherText = { asset: 222, lines: [[1, 6, [4, 15, 26, 31, 36, 46, 53, 66, 76, 82, 91, 97, 110, 115, 121, 134, 140, 149, 155, 164, 175, 180, 186, 198, 201, 208, 218, 226, 232, 239, 246, 252, 259, 269, 277, 280, 292]], [11, 6, [5, 11, 17, 29, 41, 51, 62, 69, 75, 78, 82, 94, 100, 110, 121, 129, 135, 146, 159, 176, 186, 191, 197, 209, 214, 229, 249, 255, 261, 272, 280, 286, 298, 305, 320]], [21, 6, [10, 20, 41, 48, 54, 66, 70, 73, 80, 86, 95, 108, 117, 125, 128, 135, 142, 152, 155, 168, 176, 184, 189, 197, 203, 207, 223, 229, 241, 256, 259, 278, 289]], [30, 6, [5, 14, 31, 37, 51, 57, 69, 74, 82, 89, 95, 106, 117, 130, 135, 145, 154, 162, 168, 181, 187, 195, 200, 207, 213, 219, 225, 238, 245, 257, 263, 269, 282, 288, 297, 303, 309, 320]], [40, 5, [5, 11, 14, 18, 31, 41, 48, 64, 71, 77, 84, 96, 111, 125, 135, 141, 151, 159, 164, 170, 185, 193, 199, 203, 209, 226, 236, 255, 263, 272, 280, 286, 291, 300]], [49, 6, [6, 12, 21, 33, 38, 51, 57, 66, 72, 78, 89, 101, 106, 110, 124, 131, 139, 149, 160, 165, 172, 178, 189, 195, 203, 214, 221, 231, 241, 260, 267, 274, 279, 292, 303, 314]], [59, 6, [4, 15, 20, 27, 33, 45, 56, 63, 67, 78, 85, 91, 95, 101, 105, 116, 124, 130, 138, 146, 154, 160, 163, 167, 172, 181, 189, 197, 205, 220, 226, 234, 240, 255, 260, 270, 276, 282, 292, 312, 319]], [69, 5, [4, 9, 17, 22, 29, 34, 43, 49, 57, 69, 75, 81, 86, 99, 102, 107, 120, 130, 140, 152, 159, 164, 170, 183, 189, 196, 202, 216, 233, 242, 247, 251]], [78, 6, [4, 15, 26, 31, 36, 46, 53, 66, 76, 82, 91, 97, 110, 115, 121, 134, 140, 145, 152, 167, 177, 182, 188, 195, 203, 208, 211, 215, 223, 229, 235, 246, 255, 261, 266, 272, 280, 294]], [88, 6, [5, 11, 17, 29, 41, 51, 62, 69, 75, 78, 82, 94, 100, 110, 121, 129, 135, 146, 159, 176, 186, 191, 197, 209, 214, 229, 249, 255, 261, 272, 280, 286, 298, 305, 320]]], heightScale: 8 / 6 };
const teacherText = new Map();
for (const text of [firstTeacherText, secondTeacherText]) {
  const sheet = new Image();
  sheet.src = schoolAssets[text.asset].src;
  teacherText.set(text, sheet);
}
const classroomTeachers = [
  { sprite: 72, width: 24, clip: "0%", text: firstTeacherText },
  { sprite: 78, width: 30, clip: "12%", text: secondTeacherText },
  { sprite: 76, width: 24, clip: "8%", text: secondTeacherText },
];
let lessonLines = firstTeacherText.lines;
let lessonSheet = teacherText.get(firstTeacherText);
let lessonTextHeightScale = firstTeacherText.heightScale;
const lineHeight = 10;
const visibleLines = 10;
const noticeDuration = 1600;
const letterDuration = 30;
const lessonQuarter = 60_000;
const totalQuarters = 4;
const scrollStartsAt = lessonLines.slice(0, visibleLines)
  .reduce((count, [, , letters]) => count + letters.length, 0) * letterDuration;
const phoneAt = (scrollStartsAt + 2_000 + 1_750) / 2;
const dayTwoPhoneAt = (Math.ceil(secondTeacherText.lines
  .reduce((count, [, , letters]) => count + letters.length, 0) * .4) - 1) * letterDuration;
let classPeriod = 1;
let quartersDone = 0;
let quarterElapsed = 0;
let lastQuarterUpdate = 0;
let lessonMode = "intro";
let activity = "study";
let previousClassActivity = "study";
let hasAskedPhone = false;
let suggestedActivity = "phone";
let declinedActivity = null;
let lessonStartedAt = 0;
let lastLessonLetter = -1;
let studiedAtLunch = false;

function startLunchStudy() {
  shop.hidden = true;
  breakInvite.hidden = true;
  lessonBreak.removeAttribute("data-seated");
  lessonBreak.removeAttribute("data-walk-to-lunch");
  for (const index of [0, 1, 2, 3, 5]) breakSeats[index].hidden = true;
  lessonBreak.dataset.studying = "";
  lessonBreak.hidden = false;
  lunchStudyCaption.hidden = false;
  lesson.hidden = false;
  scene = "lunch-study";
  window.setTimeout(() => {
    studiedAtLunch = true;
    lunchStudyCaption.hidden = true;
    lessonBreak.removeAttribute("data-studying");
    lessonBreak.hidden = true;
    startLesson(3);
  }, 4000);
}

const wakeLids = lesson.querySelector(".wake-lids");
const sleepyClass = lesson.querySelector(".sleepy-class");
const lateLine = lesson.querySelector(".late-line");
const friendFaceLine = lesson.querySelector(".friend-face-line");
const mirrorQuestion = lesson.querySelector(".mirror-question");
const reportTeacherLine = lesson.querySelector(".report-teacher-line");
mirrorQuestion.addEventListener("click", event => {
  if (!event.target.closest("button") || mirrorQuestion.hidden) return;
  mirrorQuestion.hidden = true;
  if (event.target.closest(".mirror-yes")) {
    const view = lesson.querySelector(".mirror-view");
    view.hidden = false;
    window.setTimeout(() => { view.hidden = true; startLesson(2); }, 2600);
  } else startLesson(2);
});

function startLesson(period = 1) {
  if (period === 2) studiedAtLunch = false;
  wakeLids.hidden = sleepyClass.hidden = true;
  lateLine.hidden = friendFaceLine.hidden = mirrorQuestion.hidden = reportTeacherLine.hidden = true;
  hideQuiz();
  classPeriod = period;
  caffeineQuestion.hidden = true;
  napLine.hidden = true;
  napStudent.hidden = true;
  soloLunchTrip = false;
  soloLunchQuestion.hidden = true;
  lesson.dataset.day = String(day);
  lesson.dataset.period = String(period);
  breakInvite.hidden = true;
  breakShopVisit = false;
  scene = "lesson-bell";
  shop.hidden = true;
  held.clear();
  function enterClass() {
    scene = "lesson";
    if (classPeriod === 1) setDayClock(60); // 1교시 시작 9:00
    else if (classPeriod === 2) setDayClock(120); // 2교시 시작 10:00
    else if (classPeriod === 3) setDayClock(340); // 3교시 시작 13:40
    const suffix = classPeriod === 1 ? "" : "-period" + classPeriod;
    lessonNotice.src = schoolAssets["135" + suffix].src;
    lessonNotice.alt = `${classPeriod}교시 시작`;
    const clockLabelArt = schoolAssets["class-label" + suffix];
    const clockLabel = lesson.querySelector(".lesson-clock-label");
    clockLabel.src = clockLabelArt.src;
    clockLabel.style.setProperty("--width", clockLabelArt.width * 71 / 27); // 1day 글자와 같은 픽셀 크기
    clockLabel.style.setProperty("--x", 787 - (clockLabelArt.width - schoolAssets["class-label"].width) * 3);
    lessonClock.setAttribute("aria-label", `${classPeriod}교시 진행 시계`);
    const finishLabelArt = schoolAssets["187" + suffix];
    const finishLabel = lesson.querySelector(".finish-class-label");
    finishLabel.src = finishLabelArt.src;
    finishLabel.style.setProperty("--width", finishLabelArt.width * 3);
    finishLabel.style.setProperty("--x", 339 - (finishLabelArt.width - schoolAssets[187].width) * 3);
    const finishText = lesson.querySelector(".finish-text");
    const goingHome = day === 2 && classPeriod === 3;
    lesson.querySelector(".finish-home").hidden = !goingHome;
    finishText.hidden = classPeriod === 2 || goingHome;
    lesson.querySelector(".finish-card").hidden = classPeriod === 2 || goingHome;
    lesson.querySelector(".finish-lunch").hidden = classPeriod !== 2;
    finishText.src = schoolAssets["189" + suffix].src;
    finishText.alt = `${classPeriod}교시 끝`;
    lessonEnd.setAttribute("aria-label", finishText.alt);
    lesson.setAttribute("aria-label", `${classPeriod}교시 교실`);
    const caffeineOutfit = day === 2 && classPeriod === 1;
    const teacherIndex = day === 2 ? [1, 0, 2][classPeriod - 1] : classPeriod - 1;
    const teacher = classroomTeachers[teacherIndex];
    lesson.toggleAttribute("data-teacher-wide", teacher.width === 30);
    lessonTeacher.src = schoolAssets[caffeineOutfit ? "teacher-day2" : teacher.sprite].src;
    lessonTeacher.style.setProperty("--teacher-width", teacher.width);
    lessonTeacher.style.setProperty("--teacher-clip", teacher.clip);
    lessonLines = teacher.text.lines;
    lessonTextHeightScale = teacher.text.heightScale;
    lessonText.width = schoolAssets[teacher.text.asset].width;
    lessonContext.imageSmoothingEnabled = false;
    lessonSheet = teacherText.get(teacher.text);
    lessonContext.clearRect(0, 0, lessonText.width, lessonText.height);
    lessonHand.style.setProperty("--clock-angle", "0deg");
    lessonStartedAt = performance.now();
    if (day === 2 && classPeriod === 2) advanceDayClockTo(secondPeriodStartMinute);
    lastLessonLetter = -1;
    lessonText.hidden = true;
    lessonNotice.hidden = false;
    lessonSkip.hidden = false;
    teacherSpeaking.hidden = true;
    boredThought.hidden = true;
    phoneThought.hidden = true;
    lessonMode = "intro";
    quartersDone = 0;
    quarterElapsed = 0;
    activity = "study";
    suggestedActivity = classPeriod === 2 && previousClassActivity === "game" ? "game" : "phone";
    declinedActivity = null;
    setLessonActivity(null);
    lessonEnd.hidden = true;
    lessonBreak.hidden = true;
    breakInvite.hidden = true;
    lessonTeacher.hidden = false;
    lessonClock.hidden = false;
    breakSeats.forEach((student) => { student.hidden = false; });
    resetStudy();
    resetJumpGame();
    study.hidden = true;
    lesson.hidden = false;
    if (day === 3 && period === 1) {
      lessonMode = "late";
      lessonNotice.hidden = lessonSkip.hidden = true;
      wakeLids.hidden = true;
    } else if (day === 3 && period === 2) {
      lessonMode = "report-intro";
      lessonSkip.hidden = true;
      window.setTimeout(() => {
        lessonNotice.hidden = true;
        teacherSpeaking.hidden = reportTeacherLine.hidden = false;
      }, noticeDuration);
      window.setTimeout(() => {
        reportTeacherLine.hidden = teacherSpeaking.hidden = true;
        changeHp(hpRules.reportClass);
        if (gameOver) return;
        showStory(() => showIntakeReport("나의 3일 섭취 리포트", null)); // 보고서가 게임의 끝
      }, noticeDuration + 3500);
    }
  }
  if (day === 2 && period >= 2) enterClass();
  else window.setTimeout(enterClass, 720);
}

function renderLesson(now) {
  const elapsed = now - lessonStartedAt;
  if (lessonMode === "report-intro" || lessonMode === "sleep-finish") return;
  if (lessonMode === "late") {
    lessonText.hidden = false;
    teacherSpeaking.hidden = !sleepyClass.hidden;
    drawLessonSpeech(scrollStartsAt + elapsed);
    const blinkMs = 760;
    const dialogueStart = blinkMs * 3;
    const finalBlink = dialogueStart + 2500;
    const phase = elapsed < dialogueStart ? elapsed % blinkMs : elapsed - finalBlink;
    wakeLids.hidden = motionPreference.matches || phase < 290 || phase >= 470;
    lateLine.hidden = elapsed < dialogueStart || elapsed >= finalBlink + 380;
    if (elapsed >= finalBlink + 380 && sleepyClass.hidden) {
      sleepyClass.prepend(lessonText);
      sleepyClass.hidden = lessonText.hidden = false;
      teacherSpeaking.hidden = true;
    }
    if (elapsed >= finalBlink + blinkMs) {
      wakeLids.hidden = true;
      lessonStartedAt = now;
      lessonMode = "asleep";
    }
    return;
  }
  if (lessonMode === "asleep") {
    drawLessonSpeech(scrollStartsAt + 5540 + elapsed);
    const progress = Math.min(1, elapsed / 8500);
    lessonHand.style.setProperty("--clock-angle", progress * 360 + "deg");
    if (progress === 1) {
      lessonMode = "sleep-finish";
      changeHp(hpRules.sleepyClass);
      if (gameOver) return;
      finishLesson();
    }
    return;
  }
  if (day === 2 && classPeriod >= 2 && lessonMode === "intro") {
    if (elapsed >= noticeDuration) startQuiz();
    return;
  }
  if (lessonMode === "quiz") return;
  const activeTime = elapsed - (classPeriod === 1 ? noticeDuration : 0);
  lessonNotice.hidden = lessonMode === "done" || elapsed >= noticeDuration;
  const speechTime = elapsed - noticeDuration - (classPeriod === 2 ? 750 : 0);
  lessonText.hidden = lessonMode === "done" || speechTime < 0;
  const firstQuestionAt = day === 2 && classPeriod === 1 ? dayTwoPhoneAt
    : classPeriod === 2 ? phoneAt / 2 : phoneAt;
  if (lessonMode === "intro") {
    quarterElapsed = Math.min(elapsed, firstQuestionAt + (classPeriod === 1 ? noticeDuration : 0));
    if (activeTime >= firstQuestionAt) { lessonMode = "choice"; lastQuarterUpdate = now; }
  }
  advanceLessonClock(now);
  if (!lessonGame.hidden) renderJumpGame(now, lessonMode === "game");
  teacherSpeaking.hidden = lessonText.hidden;
  boredThought.hidden = classPeriod === 2 || lessonMode !== "intro" || activeTime < firstQuestionAt - 1_750;
  const showChoice = lessonMode === "choice";
  if (showChoice && phoneThought.hidden) {
    const askPhone = suggestedActivity === "phone";
    const askGame = suggestedActivity === "game";
    const repeatPhone = askPhone && hasAskedPhone;
    const remember = askGame && classPeriod === 2 && quartersDone === 0;
    if (askPhone) hasAskedPhone = true;
    phoneThought.dataset.prompt = repeatPhone ? "reels" : remember ? "memory" : suggestedActivity;
    phoneThought.setAttribute("aria-label", repeatPhone ? "릴스 조금만 보고 쉴까..?" :
      remember ? "아까 하던 게임 마저할까?" : askPhone ? "잠시 폰할까?" :
      askGame ? "게임할까?" : "다시 공부로 돌아갈까?");
    phoneCard.hidden = phoneCaption.hidden = !askPhone || repeatPhone;
    studyCard.hidden = remember || suggestedActivity !== "study" || activity !== "phone";
    resumeCard.hidden = remember || suggestedActivity !== "study" || activity === "phone";
    gameCard.hidden = remember || !askGame;
    memoryCard.hidden = !remember && !repeatPhone;
    if (!memoryCard.hidden) memoryCard.src = repeatPhone ? "assets/reels-choice.png" : schoolAssets[4].src;
  }
  phoneThought.hidden = !showChoice;
  if (lessonMode === "done") {
    lessonText.hidden = true;
    if (!lessonBreak.hidden) renderBreakFriends(now);
    return;
  }
  drawLessonSpeech(speechTime);
}

function drawLessonSpeech(speechTime) {
  if (lessonText.hidden || !lessonSheet.complete || !lessonSheet.naturalWidth) return;
  const count = 1 + Math.floor(speechTime / letterDuration);
  if (count === lastLessonLetter) return;
  lastLessonLetter = count;

  let remaining = count;
  let currentLine = 0;
  while (remaining > lessonLines[currentLine % lessonLines.length][2].length) {
    remaining -= lessonLines[currentLine % lessonLines.length][2].length;
    currentLine += 1;
  }

  const firstLine = Math.max(0, currentLine - visibleLines + 1);
  lessonContext.clearRect(0, 0, lessonText.width, lessonText.height);
  for (let line = firstLine; line <= currentLine; line += 1) {
    const [top, height, glyphEnds] = lessonLines[line % lessonLines.length];
    const width = line === currentLine ? glyphEnds[remaining - 1] : glyphEnds.at(-1);
    const displayHeight = Math.round(height * lessonTextHeightScale);
    lessonContext.drawImage(lessonSheet, 0, top, width, height,
      0, 1 + (line - firstLine) * lineHeight, width, displayHeight);
  }
}

function setLessonActivity(mode) {
  study.hidden = mode !== "study";
  lessonGame.hidden = mode !== "game";
  const onPhone = mode === "phone";
  if (lessonDevice.hidden === onPhone) {
    lessonDevice.hidden = !onPhone;
    togglePhonePixels(onPhone);
    togglePhoneReels(onPhone);
  }
  const rainbow = onPhone || mode === "game";
  lessonClockFace.hidden = rainbow;
  lessonClockRainbow.hidden = !rainbow;
}

function advanceLessonClock(now) {
  if (["choice", "study", "phone", "game"].includes(lessonMode)) {
    const lessonRates = { choice: 1, study: 1 / .8, phone: 6, game: 3 };
    quarterElapsed += Math.max(0, now - lastQuarterUpdate) * lessonRates[lessonMode];
    lastQuarterUpdate = now;
    if (quarterElapsed >= lessonQuarter) {
      changeHp(hpRules.lessonQuarter[activity] ?? hpRules.lessonQuarter.study, true); // 계속 빠지는 HP는 깜빡이지 않음
      if (gameOver) return;
      quartersDone += 1;
      quarterElapsed = 0;
      if (quartersDone === totalQuarters) {
        lessonMode = "done";
        finishLesson();
      } else {
        phoneThought.hidden = true;
        lessonMode = "choice";
        const alternatives = ["study", "phone", "game"].filter((option) => option !== activity && option !== declinedActivity);
        suggestedActivity = alternatives[Math.floor(Math.random() * alternatives.length)];
      }
    }
  }
  const angle = (quartersDone + quarterElapsed / lessonQuarter) * 90;
  lessonHand.style.setProperty("--clock-angle", angle + "deg");
}

function answerActivity(accept) {
  if (lessonMode !== "choice") return;
  declinedActivity = accept ? null : suggestedActivity;
  const nextActivity = accept ? suggestedActivity : activity;
  if (nextActivity !== activity && nextActivity === "game") resetJumpGame();
  if (day <= 2 && nextActivity === "study") studyChoices += 1;
  activity = nextActivity;
  lessonMode = activity;
  lastQuarterUpdate = performance.now();
  phoneThought.hidden = true;
  setLessonActivity(activity);
}

yesButton.addEventListener("click", () => answerActivity(true));
noButton.addEventListener("click", () => answerActivity(false));
caffeineYes.addEventListener("click", () => {
  if (caffeineQuestion.hidden) return;
  caffeineQuestion.hidden = true;
  caffeineTripPlanned = true;
  lesson.hidden = true;
  startBreakHallway(true);
  center = breakHallStart;
});

caffeineQuestion.querySelector(".caffeine-no").addEventListener("click", () => {
  if (caffeineQuestion.hidden) return;
  caffeineQuestion.hidden = true;
  napLine.hidden = false;
  breakSeats[4].hidden = true;
  napStudent.hidden = false;
  window.setTimeout(() => { napLine.hidden = true; }, 2200);
  window.setTimeout(() => startLesson(2), 5200);
});

function finishLesson() {
  caffeineQuestion.hidden = true;
  napLine.hidden = true;
  napStudent.hidden = true;
  if (classPeriod === 1) previousClassActivity = activity;
  lessonSkip.hidden = true;
  lessonNotice.hidden = true;
  phoneThought.hidden = true;
  boredThought.hidden = true;
  setLessonActivity(null);
  lessonClock.hidden = true;
  if (day === 2 && classPeriod === 2) {
    lessonTeacher.hidden = true;
  }
  if (classPeriod === 1) setDayClock(110); // 1교시 끝 9:50
  if (classPeriod === 3) setDayClock(390); // 3교시 끝 14:30
  if (classPeriod === 2) {
    setDayClock(lunchMinute); // 2교시 끝 12:40
  }
  lessonEnd.hidden = false;
  window.setTimeout(() => {
    lessonEnd.hidden = true;
    if (lessonMode === "sleep-finish") {
      sleepyClass.hidden = lessonText.hidden = true;
      lesson.prepend(lessonText);
      lessonMode = "done";
    }
    if (classPeriod === 3) {
      lesson.hidden = true;
      showHome();
      return;
    }
    if (day === 2 && classPeriod === 1) {
      lessonTeacher.hidden = true;
      caffeineQuestion.hidden = false;
      caffeineYes.focus();
      return;
    }
    const lunch = classPeriod === 2;
    if (day === 3 && classPeriod === 1 && !friendHearts) {
      startLesson(2);
      return;
    }
    if (!friendHearts) {
      if (lunch) {
        lesson.hidden = true;
        startSoloLunch();
      } else {
        startLesson(2);
      }
      return;
    }
    breakInvite.dataset.lunch = String(lunch);
    breakInvite.setAttribute("aria-label", lunch ? "오늘 급식 맛없던데 나가서 먹을까?" : "매점 갈래?");
    const dayTwoLunch = day === 2 && lunch;
    breakInvite.toggleAttribute("data-day-two-lunch", dayTwoLunch);
    if (dayTwoLunch) breakInvite.setAttribute("aria-label", "매점에서 점심 후딱 먹고 3교시 시험 준비할까?");
    breakInvite.querySelector(".break-card").src = schoolAssets[dayTwoLunch ? "lunch2-157" : lunch ? 6 : 191].src;
    lessonTeacher.hidden = true;
    const walkToLunch = lunch && day <= 2;
    const friendsStaySeated = lunch && !walkToLunch;
    lessonBreak.toggleAttribute("data-seated", friendsStaySeated);
    lessonBreak.toggleAttribute("data-walk-to-lunch", walkToLunch);
    if (!lunch) {
      for (const index of [0, 1, 2, 3, 5]) breakSeats[index].hidden = true;
    }
    friendsArriveAt = friendsStaySeated ? -Infinity : performance.now();
    renderBreakFriends(performance.now());
    lessonBreak.hidden = false;
    if (day === 3 && classPeriod === 1) {
      window.setTimeout(() => { friendFaceLine.hidden = false; }, 650);
      window.setTimeout(() => {
        friendFaceLine.hidden = true;
        mirrorQuestion.hidden = false;
      }, 3350);
    } else {
      window.setTimeout(() => { breakInvite.hidden = false; }, 650);
    }
  }, 2200);
}

lessonSkip.addEventListener("click", () => {
  if (scene !== "lesson" || lessonMode === "done") return;
  if (day === 2 && classPeriod >= 2) {
    if (quizStage === "paper") {
      window.clearTimeout(quizTimer);
      gradeQuiz();
    }
    return;
  }
  changeHp((totalQuarters - quartersDone) * (hpRules.lessonQuarter[activity] ?? hpRules.lessonQuarter.study), true);
  if (gameOver) return;
  lessonMode = "done";
  quartersDone = totalQuarters;
  quarterElapsed = 0;
  finishLesson();
});

function renderBreakFriends(now) {
  breakFriends.forEach((friend, index) => {
    const elapsed = now - friendsArriveAt - index * 85;
    const frame = elapsed >= 0 && elapsed < 550 && !motionPreference.matches
      ? frontWalk[index][Math.floor(elapsed / 105) % 4] : (index === 0 ? 55 : 62);
    const source = schoolAssets[frame].src;
    if (friend.getAttribute("src") !== source) friend.src = source;
  });
}

function followLunchFriends() {
  soloLunchQuestion.hidden = true;
  breakInvite.hidden = true;
  lesson.hidden = true;
  breakShopVisit = true;
  startBreakHallway();
}

function startSoloLunch(refusedFriends = false) {
  if (refusedFriends) loseFriendHeart(soloLunchHeartCost);
  soloLunchQuestion.hidden = true;
  lesson.hidden = true;
  breakShopVisit = false;
  soloLunchTrip = true;
  startBreakHallway(true);
}

lesson.querySelector(".break-yes").addEventListener("click", followLunchFriends);
soloLunchQuestion.querySelector(".solo-follow").addEventListener("click", followLunchFriends);
soloLunchQuestion.querySelector(".solo-eat").addEventListener("click", () => startSoloLunch(true));
lesson.querySelector(".break-no").addEventListener("click", () => {
  if (breakInvite.hidden) return;
  breakInvite.hidden = true;
  if (day === 2 && classPeriod === 2) {
    startSoloLunch(true);
  } else if (classPeriod === 2) {
    soloLunchQuestion.hidden = false;
    soloLunchQuestion.querySelector(".solo-follow").focus();
  } else {
    loseFriendHeart();
    startLesson(2);
  }
});

    const quizAnnouncement = lesson.querySelector(".quiz-announcement");
const quizInstructions = lesson.querySelector(".quiz-instructions");
const quizDesk = lesson.querySelector(".quiz-desk");
const quizPause = lesson.querySelector(".quiz-pause");
const quizCall = lesson.querySelector(".quiz-call");
const quizReport = lesson.querySelector(".quiz-report");
const scoreUpLine = quizReport.querySelector(".quiz-score-up");
const secondPeriodReport = quizReport.querySelector(".quiz-report-art");
const reportPaper = quizReport.querySelector(".quiz-report-paper");
const reportArms = quizReport.querySelector(".quiz-report-arms");
const followupReport = quizReport.querySelector(".quiz-followup-art");
const quizNumbers = quizReport.querySelector(".quiz-numbers");
const quizNumberContext = quizNumbers.getContext("2d");
const quizDigitImages = Array.from({length: 10}, (_, digit) => {
  const art = new Image();
  art.src = schoolAssets["quiz-" + (139 + digit)].src;
  return art;
});
let quizTimer = null;
let quizStage = null;
let studyChoices = 0;
let secondPeriodScore = 0;

function hideQuiz() {
  window.clearTimeout(quizTimer);
  quizStage = null;
  quizAnnouncement.hidden = true;
  quizInstructions.hidden = true;
  quizDesk.hidden = true;
  quizPause.hidden = true;
  quizCall.hidden = true;
  quizReport.hidden = true;
}

function startQuiz() {
  lessonMode = "quiz";
  quizStage = "announcement";
  lessonNotice.hidden = true;
  lessonText.hidden = true;
  quizAnnouncement.hidden = classPeriod === 3;
  quizInstructions.hidden = classPeriod !== 3;
  teacherSpeaking.hidden = false;
  if (classPeriod === 3) {
    quizStage = "instructions";
    quizTimer = window.setTimeout(startQuizPaper, 4200);
    return;
  }
  quizTimer = window.setTimeout(() => {
    quizAnnouncement.hidden = true;
    quizInstructions.hidden = false;
    quizStage = "instructions";
    quizTimer = window.setTimeout(startQuizPaper, 4200);
  }, 4400);
}

function startQuizPaper() {
  quizInstructions.hidden = true;
  teacherSpeaking.hidden = true;
  quizDesk.hidden = false;
  quizStage = "paper";
  quizTimer = window.setTimeout(gradeQuiz, 4900);
}

function gradeQuiz() {
  if (quizStage !== "paper") return;
  quizDesk.hidden = true;
  quizPause.hidden = false;
  quizStage = "before-grading";
  quizTimer = window.setTimeout(showGradingDialogue, 1000);
}

function showGradingDialogue() {
  quizPause.hidden = true;
  quizStage = "graded";
  quizCall.hidden = false;
  teacherSpeaking.hidden = false;
  quizTimer = window.setTimeout(pauseBeforeQuizReport, 4200);
}

function drawQuizNumbers() {
  const studied = Math.min(3, studyChoices);
  const score = Math.round(studied / 3 * 100);
  const rank = [30, 21, 10, 1][studied];
  quizNumberContext.clearRect(0, 0, 132, 157);
  function digits(value, x, y) {
    for (const digit of String(value)) {
      const image = quizDigitImages[Number(digit)];
      if (image.complete && image.naturalWidth) quizNumberContext.drawImage(image, x, y);
      x += 6;
    }
  }
  const isFollowup = classPeriod === 3;
  secondPeriodReport.hidden = isFollowup;
  reportArms.hidden = !isFollowup;
  reportPaper.hidden = !isFollowup;
  followupReport.hidden = !isFollowup;
  scoreUpLine.hidden = true;
  if (isFollowup) {
    const score = Math.max(0, Math.min(100, secondPeriodScore + (studiedAtLunch ? 10 : -10)));
    scoreUpLine.hidden = !(day === 2 && score > secondPeriodScore);
    const change = Math.abs(score - secondPeriodScore);
    const averageDifference = Math.round(change / 2);
    followupReport.src = schoolAssets[score > 50 ? "lunch2-162" : "lunch2-163"].src; // 50점 이하면 평균보다 낮음
    digits(score, 37 - String(score).length * 6, 8);
    quizNumberContext.globalCompositeOperation = "source-atop";
    quizNumberContext.fillStyle = "#e51718";
    quizNumberContext.fillRect(19, 8, 18, 10);
    quizNumberContext.globalCompositeOperation = "destination-over";
    quizNumberContext.fillStyle = "#fff";
    quizNumberContext.fillRect(19, 8, 17, 10);
    quizNumberContext.globalCompositeOperation = "source-over";
    digits(change, 31 - String(change).length * 6, 68);
    digits(averageDifference, 40 - String(averageDifference).length * 6, 108);
    quizReport.setAttribute("aria-label", "3교시 점수 " + score + "/100, 2교시 대비 " + (score - secondPeriodScore) + "점");
    return;
  }
  secondPeriodScore = score;
  digits(3, 23, 32);
  digits(studied, 45, 45);
  digits(studied, 23, 97);
  quizNumberContext.fillStyle = "#000";
  for (let pixel = 0; pixel < 6; pixel++) quizNumberContext.fillRect(30 + pixel, 108 - pixel, 1, 1);
  digits(3, 36, 97);
  digits(rank, 20, 135);
  digits(score, 36 - String(score).length * 6, 3);
  quizNumberContext.globalCompositeOperation = "source-atop";
  quizNumberContext.fillStyle = "#e51718";
  quizNumberContext.fillRect(18, 3, 19, 12);
  quizNumberContext.globalCompositeOperation = "source-over";
  quizReport.setAttribute("aria-label", "공부 " + studied + "회, 시험 점수 " + studied + "/3, " + rank + "등");
}

function pauseBeforeQuizReport() {
  if (quizStage !== "graded") return;
  window.clearTimeout(quizTimer);
  quizStage = "before-result";
  quizCall.hidden = true;
  teacherSpeaking.hidden = true;
  quizTimer = window.setTimeout(showQuizReport, 1300);
}

function showQuizReport() {
  if (quizStage !== "before-result") return;
  window.clearTimeout(quizTimer);
  teacherSpeaking.hidden = true;
  quizStage = "result";
  quizCall.hidden = true;
  quizReport.hidden = false;
  drawQuizNumbers();
  quizTimer = window.setTimeout(finishQuizReport, 5000);
}
quizCall.addEventListener("click", pauseBeforeQuizReport);
function finishQuizReport() {
  if (quizStage !== "result") return;
  hideQuiz();
  changeHp(hpRules.quiz);
  if (gameOver) return;
  lessonMode = "done";
  finishLesson();
}

    const phoneCanvas = lessonDevice.querySelector(".phone-pixels");
const phoneContext = phoneCanvas.getContext("2d");
const phonePixels = phoneContext.createImageData(phoneCanvas.width, phoneCanvas.height);
const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
const pixelGroups = Array.from({ length: 6 }, () => []);
const phoneTiles = new Map();
const tileSize = 2;
let phoneTimer = null;
let nextPixelGroup = 0;

for (const [y, left, right] of [[2, 8, 50], [3, 6, 52], [4, 4, 54], [5, 4, 54], [6, 3, 55], [7, 3, 56], [8, 2, 56], [9, 2, 56], [10, 2, 56], [11, 2, 56], [12, 2, 56], [13, 2, 56], [14, 2, 56], [15, 2, 56], [16, 2, 56], [17, 2, 56], [18, 2, 56], [19, 2, 56], [20, 2, 56], [21, 2, 56], [22, 2, 56], [23, 2, 56], [24, 2, 56], [25, 2, 56], [26, 2, 56], [27, 2, 56], [28, 2, 56], [29, 2, 56], [30, 2, 56], [31, 2, 56], [32, 2, 56], [33, 2, 56], [34, 2, 56], [35, 2, 56], [36, 2, 56], [37, 2, 56], [38, 2, 56], [39, 2, 56], [40, 2, 56], [41, 2, 56], [42, 2, 56], [43, 2, 56], [44, 2, 56], [45, 2, 56], [46, 2, 56], [47, 2, 56], [48, 2, 56], [49, 2, 56], [50, 2, 56], [51, 2, 56], [52, 2, 56], [53, 2, 56], [54, 2, 56], [55, 2, 56], [56, 2, 56], [57, 2, 56], [58, 2, 56], [59, 2, 56], [60, 2, 56], [61, 2, 56], [62, 2, 56], [63, 2, 56], [64, 2, 56], [65, 2, 56], [66, 2, 56], [67, 2, 56], [68, 2, 56], [69, 2, 56], [70, 2, 56], [71, 2, 56], [72, 2, 56], [73, 2, 56], [74, 2, 56], [75, 2, 56], [76, 2, 56], [77, 2, 56], [78, 2, 56], [79, 2, 56], [80, 2, 56], [81, 2, 56], [82, 2, 56], [83, 2, 56], [84, 2, 56], [85, 2, 56], [86, 2, 56], [87, 2, 56], [88, 2, 56], [89, 2, 56], [90, 2, 56], [91, 2, 56], [92, 2, 56], [93, 2, 56], [94, 2, 56], [95, 2, 56], [96, 2, 56], [97, 2, 56], [98, 2, 56], [99, 2, 56], [100, 2, 56], [101, 2, 56], [102, 2, 56], [103, 2, 56], [104, 2, 56], [105, 2, 56], [106, 2, 56], [107, 2, 56], [108, 2, 56], [109, 2, 56], [110, 2, 56], [111, 2, 56], [112, 2, 56], [113, 2, 56], [114, 2, 56], [115, 2, 56], [116, 2, 56], [117, 2, 56], [118, 2, 56], [119, 2, 56], [120, 2, 56], [121, 2, 56], [122, 2, 56], [123, 2, 55], [124, 3, 55], [125, 4, 54], [126, 4, 54], [127, 6, 52], [128, 8, 51]]) {
  for (let x = left; x <= right; x += 1) {
    const tile = Math.floor(y / tileSize) * Math.ceil(phoneCanvas.width / tileSize) + Math.floor(x / tileSize);
    if (!phoneTiles.has(tile)) phoneTiles.set(tile, []);
    phoneTiles.get(tile).push((y * phoneCanvas.width + x) * 4);
  }
}

for (const offsets of phoneTiles.values()) {
  pixelGroups[Math.floor(Math.random() * pixelGroups.length)].push(offsets);
}

function colorPhoneTiles(tiles) {
  for (const offsets of tiles) {
    const hue = Math.random() * 6;
    const saturation = Math.random();
    const brightness = Math.random();

    function channel(offset) {
      const position = (offset + hue) % 6;
      const chroma = Math.max(0, Math.min(position, 4 - position, 1));
      return Math.round(255 * brightness * (1 - saturation * chroma));
    }

    const red = channel(5);
    const green = channel(3);
    const blue = channel(1);
    for (const offset of offsets) {
      phonePixels.data[offset] = red;
      phonePixels.data[offset + 1] = green;
      phonePixels.data[offset + 2] = blue;
      phonePixels.data[offset + 3] = 255;
    }
  }
  phoneContext.putImageData(phonePixels, 0, 0);
}

function togglePhonePixels(onPhone) {
  if (phoneTimer !== null) {
    window.clearInterval(phoneTimer);
    phoneTimer = null;
  }
  if (!onPhone) return;
  colorPhoneTiles(phoneTiles.values());
  if (motionPreference.matches) return;
  nextPixelGroup = 0;
  phoneTimer = window.setInterval(() => {
    colorPhoneTiles(pixelGroups[nextPixelGroup]);
    nextPixelGroup = (nextPixelGroup + 1) % pixelGroups.length;
  }, 300 / pixelGroups.length);
}

motionPreference.addEventListener("change", () => togglePhonePixels(!lessonDevice.hidden));

    const reelsLayer = lessonDevice.querySelector(".phone-reels");
const reelImages = ["143 (2)", 144, 145, 146, 147, 149, 150, 151, 152, 153, 154, 155, 156, 158, 160, 161, 162, 163, 164, 165].map((id) => schoolAssets[id]);
let reelDeck = [];
let reelSpawnTimer = null;
const reelArea = { left: 238, right: 712, top: 124, bottom: 478 };

function showPhoneReel() {
  if (!reelDeck.length) reelDeck = reelImages.slice();
  const [asset] = reelDeck.splice(Math.floor(Math.random() * reelDeck.length), 1);
  const popup = document.createElement("button");
  const image = document.createElement("img");
  const scale = 3 * (.65 + Math.random() * .2);
  const width = asset.width * scale;
  const height = asset.height * scale;
  popup.className = "phone-reel";
  popup.type = "button";
  popup.setAttribute("aria-label", "릴스 닫기");
  image.alt = "";
  image.src = asset.src;
  popup.append(image);
  popup.style.setProperty("--reel-ratio", asset.width + " / " + asset.height);
  popup.style.setProperty("--x", reelArea.left + Math.random() * (reelArea.right - reelArea.left - width));
  popup.style.setProperty("--y", reelArea.top + Math.random() * (reelArea.bottom - reelArea.top - height));
  popup.style.setProperty("--width", width);
  popup.addEventListener("click", () => {
    if (!reelsLayer.contains(popup)) return;
    popup.remove();
  });
  reelsLayer.append(popup);
  // 탁 뜨고 탁 사라지게 (페이드 없음)
  window.setTimeout(() => popup.remove(), 450 + Math.random() * 500);
}

function togglePhoneReels(onPhone) {
  if (reelSpawnTimer !== null) {
    window.clearTimeout(reelSpawnTimer);
    reelSpawnTimer = null;
  }
  reelsLayer.replaceChildren();
  if (!onPhone) return;
  function spawnAndQueue() {
    showPhoneReel();
    reelSpawnTimer = window.setTimeout(spawnAndQueue, 120 + Math.random() * 380);
  }
  reelSpawnTimer = window.setTimeout(spawnAndQueue, 1100);
}


    const study = lesson.querySelector(".lesson-study");
const studyBook = study.querySelector(".study-book");
const studyPages = Array.from(study.querySelectorAll(".study-page"));
const studyInk = study.querySelector(".study-ink");
const pencil = study.querySelector(".study-pencil");
const heldPencil = study.querySelector(".held-pencil");
const previousPage = study.querySelector(".study-previous");
const nextPage = study.querySelector(".study-next");
const ink = studyInk.getContext("2d");
const pageInk = studyPages.map(() => null);
let pageSide = 0;
let pencilPickedUp = false;
let studyPointer = null;
let lastInkPoint = null;

function resetStudy() {
  pageInk.fill(null);
  pageSide = 0;
  pencilPickedUp = false;
  studyPointer = null;
  lastInkPoint = null;
  heldPencil.hidden = true;
  pencil.classList.remove("picked-up");
  pencil.setAttribute("aria-pressed", "false");
  showStudyPage();
}

function showStudyPage() {
  studyPages.forEach((page, index) => { page.hidden = index !== pageSide; });
  previousPage.hidden = pageSide === 0;
  nextPage.hidden = pageSide === pageInk.length - 1;
  ink.clearRect(0, 0, studyInk.width, studyInk.height);
  if (pageInk[pageSide]) ink.putImageData(pageInk[pageSide], 0, 0);
}

function turnStudyPage(direction) {
  const next = pageSide + direction;
  if (next < 0 || next >= pageInk.length || studyPointer !== null) return;
  pageInk[pageSide] = ink.getImageData(0, 0, studyInk.width, studyInk.height);
  pageSide = next;
  showStudyPage();
  if (!motionPreference.matches) {
    studyBook.animate([{ opacity: .65, transform: "scaleX(.97)" }, { opacity: 1, transform: "none" }], 180);
  }
}

function pickUpPencil() {
  pencilPickedUp = true;
  pencil.classList.add("picked-up");
  pencil.setAttribute("aria-pressed", "true");
}

function inkOnStudyPage(event) {
  const bounds = studyInk.getBoundingClientRect();
  const x = (event.clientX - bounds.left) * studyInk.width / bounds.width;
  const y = (event.clientY - bounds.top) * studyInk.height / bounds.height;
  if (x < 0 || y < 0 || x >= studyInk.width || y >= studyInk.height) {
    lastInkPoint = null;
    return;
  }
  ink.strokeStyle = "rgba(47, 44, 41, .62)";
  ink.fillStyle = ink.strokeStyle;
  ink.lineWidth = 1.15;
  ink.lineCap = "round";
  ink.lineJoin = "round";
  if (!lastInkPoint) {
    ink.fillRect(x - .5, y - .5, 1, 1);
  } else {
    ink.beginPath();
    ink.moveTo(...lastInkPoint);
    ink.lineTo(x, y);
    ink.stroke();
  }
  lastInkPoint = [x, y];
}

pencil.addEventListener("click", pickUpPencil);
previousPage.addEventListener("click", () => turnStudyPage(-1));
nextPage.addEventListener("click", () => turnStudyPage(1));
study.addEventListener("pointerdown", (event) => {
  if (event.button !== 0 || studyPointer !== null) return;
  const grabbingPencil = pencil.contains(event.target);
  if (grabbingPencil) pickUpPencil();
  if (!pencilPickedUp || (!grabbingPencil && event.target !== studyInk)) return;
  event.preventDefault();
  studyPointer = event.pointerId;
  study.setPointerCapture(event.pointerId);
  inkOnStudyPage(event);
});
study.addEventListener("click", (event) => {
  const book = studyBook.getBoundingClientRect();
  const onBook = event.clientX >= book.left && event.clientX < book.right &&
    event.clientY >= book.top && event.clientY < book.bottom;
  const pen = pencil.getBoundingClientRect();
  const onPencil = event.clientX >= pen.left && event.clientX < pen.right &&
    event.clientY >= pen.top && event.clientY < pen.bottom;
  if (onBook || onPencil || event.target.closest("button")) return;
  pencilPickedUp = false;
  heldPencil.hidden = true;
  pencil.classList.remove("picked-up");
  pencil.setAttribute("aria-pressed", "false");
});
study.addEventListener("pointermove", (event) => {
  if (!pencilPickedUp) return;
  const bounds = study.getBoundingClientRect();
  heldPencil.hidden = false;
  heldPencil.style.setProperty("--x", (event.clientX - bounds.left) * screenWidth / bounds.width);
  heldPencil.style.setProperty("--y", (event.clientY - bounds.top) * 544 / bounds.height);
  if (studyPointer === event.pointerId) inkOnStudyPage(event);
});
study.addEventListener("pointerleave", () => { heldPencil.hidden = true; });
study.addEventListener("lostpointercapture", () => {
  studyPointer = null;
  lastInkPoint = null;
});
study.addEventListener("keydown", (event) => {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  event.preventDefault();
  turnStudyPage(event.key === "ArrowLeft" ? -1 : 1);
});

    const lessonGame = lesson.querySelector(".lesson-game-stage");
const jumpCanvas = lessonGame.querySelector(".jump-canvas");
const jumpInstruction = lessonGame.querySelector(".jump-instruction");
const jumpScore = lessonGame.querySelector(".jump-score");
jumpScore.style.setProperty("--score-digits", `url("${schoolAssets["score-digits"].src}")`);
let displayedJumpScore = null;

function updateJumpScore(seconds) {
  if (displayedJumpScore === seconds) return;
  displayedJumpScore = seconds;
  jumpScore.setAttribute("aria-label", `생존 시간 ${seconds}초`);
  jumpScore.replaceChildren(...String(seconds).split("").map((digit) => {
    const sprite = document.createElement("span");
    sprite.className = "jump-score-digit";
    sprite.style.setProperty("--digit-position", Number(digit) * 100 / 9 + "%");
    return sprite;
  }));
}

const jumpContext = jumpCanvas.getContext("2d");
const jumpArtwork = {};
for (const id of [174, 186, 176, 177, 180, 183, 184]) {
  const image = new Image();
  image.src = schoolAssets[id].src;
  jumpArtwork[id] = image;
}
const groundY = 44;
const runnerX = 25;
let platforms, runnerFoot, jumpVelocity, distance, jumpStarted, lastJumpFrame;
let jumpHeld = false;
let jumpRunTime = 0;
let jumpQueuedUntil = 0;
let boostTime = 0;
let jumpHintsShown = 0;
const jumpBoostSeconds = .32;
const jumpCueDistance = 18;
let jumpEdgeHint = false;
let jumpHoldHint = false;

function showJumpHint(show) {
  if (jumpInstruction.hasAttribute("data-gray") === show) return;
  jumpInstruction.toggleAttribute("data-gray", show);
  jumpInstruction.alt = show ? "스페이스바를 길게 눌러 점프" : "Space bar / jump";
}

function resetJumpGame() {
  platforms = [[0, 177], [79, 177], [174, 174]];
  runnerFoot = groundY;
  jumpVelocity = 0;
  distance = 0;
  jumpStarted = false;
  jumpHeld = false;
  jumpQueuedUntil = 0;
  boostTime = 0;
  lastJumpFrame = null;
  jumpRunTime = 0;
  jumpEdgeHint = false;
  jumpHoldHint = false;
  showJumpHint(false);
  updateJumpScore(0);
}

function drawJumpAsset(id, x, y) {
  const image = jumpArtwork[id];
  if (image.complete && image.naturalWidth) jumpContext.drawImage(image, Math.round(x), Math.round(y));
}

function launchJump() {
  const showFirstHold = !jumpStarted && jumpHintsShown === 0;
  if (showFirstHold) jumpHintsShown += 1;
  jumpHoldHint = showFirstHold || jumpEdgeHint;
  jumpEdgeHint = false;
  jumpStarted = true;
  jumpQueuedUntil = 0;
  boostTime = 0;
  jumpVelocity = jumpHeld ? -79 : -55;
}

function renderJumpGame(now, running) {
  const elapsed = now - (lastJumpFrame ?? now);
  const dt = Math.min(.035, elapsed / 1000);
  lastJumpFrame = running ? now : null;
  jumpContext.clearRect(0, 0, jumpCanvas.width, jumpCanvas.height);
  if (!jumpStarted) {
    showJumpHint(false);
    drawJumpAsset(180, 0, 0);
    return;
  }
  if (running) {
    jumpRunTime += elapsed;
    updateJumpScore(Math.floor(jumpRunTime / 1000));
    distance += dt * 40;
    const worldX = distance + runnerX;
    const platform = platforms.find(([x, id]) => worldX >= x && worldX < x + schoolAssets[id].width - 4);
    const grounded = Boolean(platform);
    const nearEdge = grounded && runnerFoot === groundY && jumpVelocity === 0 &&
      platform[0] + schoolAssets[platform[1]].width - 4 - worldX <= jumpCueDistance;
    if (nearEdge && !jumpEdgeHint && jumpHintsShown === 1) {
      jumpEdgeHint = true;
      jumpHintsShown += 1;
    } else if (!nearEdge) {
      jumpEdgeHint = false;
    }
    let [lastX, lastId] = platforms.at(-1);
    if (lastX + schoolAssets[lastId].width < distance + jumpCanvas.width) {
      platforms.push([lastX + schoolAssets[lastId].width + 9 + Math.random() * 9, Math.random() < .5 ? 186 : 176]);
    }
    if (platforms[0][0] + schoolAssets[platforms[0][1]].width < distance) platforms.shift();
    if (runnerFoot !== groundY || jumpVelocity || !grounded) {
      const previousFoot = runnerFoot;
      runnerFoot += jumpVelocity * dt;
      const boosting = jumpHeld && jumpVelocity < 0 && boostTime < jumpBoostSeconds;
      jumpVelocity += (boosting ? 85 : 210) * dt;
      if (boosting) boostTime += dt;
      if (grounded && jumpVelocity > 0 && previousFoot <= groundY && runnerFoot >= groundY) {
        runnerFoot = groundY;
        jumpVelocity = 0;
        if (jumpQueuedUntil > 0 && now <= jumpQueuedUntil) launchJump();
      }
    }
    if (runnerFoot >= jumpCanvas.height) {
      const over = document.querySelector(".game-over");
      over.hidden = false;
      window.setTimeout(() => { over.hidden = true; }, 1000);
      resetJumpGame();
      drawJumpAsset(180, 0, 0);
      return;
    }
  }
  if (jumpHoldHint && (!jumpHeld || jumpVelocity >= 0 || boostTime >= jumpBoostSeconds)) jumpHoldHint = false;
  showJumpHint(running && (jumpEdgeHint || jumpHoldHint));
  for (const [x, id] of platforms) drawJumpAsset(id, x - distance, groundY);
  drawJumpAsset(runnerFoot < groundY ? 184 : 183, runnerX - 7, runnerFoot - 18);
}

window.addEventListener("keydown", (event) => {
  const inLessonGame = lessonMode === "game" && !lesson.hidden;
  if (event.code !== "Space" || (!inLessonGame && scene !== "home-game" && scene !== "jump-preview")) return;
  event.preventDefault();
  if (event.repeat) return;
  jumpHeld = true;
  if (runnerFoot === groundY && jumpVelocity === 0) launchJump();
  else jumpQueuedUntil = performance.now() + 180;
});

window.addEventListener("keyup", (event) => {
  if (event.code !== "Space") return;
  jumpHeld = false;
  if (jumpVelocity < -45) jumpVelocity = -45;
  if (jumpHoldHint) {
    jumpHoldHint = false;
    showJumpHint(false);
  }
});
window.addEventListener("blur", () => { jumpHeld = false; jumpQueuedUntil = 0; });

    const danceScene = document.querySelector(".dance-scene");
const danceCanvas = danceScene.querySelector("canvas");
const danceContext = danceCanvas.getContext("2d");
danceContext.imageSmoothingEnabled = false;
const danceChat = danceScene.querySelector(".dance-chat");
const danceKeys = { ArrowLeft: 59, ArrowUp: 60, ArrowRight: 61, ArrowDown: 62 };
const danceSequence = [
  "ArrowLeft", "ArrowUp", "ArrowRight", "ArrowDown",
  "ArrowRight", "ArrowUp", "ArrowDown", "ArrowLeft",
  "ArrowDown", "ArrowRight", "ArrowLeft", "ArrowUp",
];
const danceBeatMs = 1400;
const danceFeedbackMs = 240;
const danceInviteBeat = 14;
const danceRoundBeats = 23;
const danceArtwork = new Map();
for (const id of [48, 55, ...Object.values(danceKeys), 75]) {
  const art = new Image();
  art.src = schoolAssets[id === 48 || id === 55 ? id : "dance-" + id].src;
  danceArtwork.set(id, art);
}
for (const id of Object.values(danceKeys)) {
  for (const result of ["hit", "miss"]) {
    const art = new Image();
    art.src = schoolAssets["dance-" + id + "-" + result].src;
    danceArtwork.set(id + "-" + result, art);
  }
}
const danceMonitor = new Image();
danceMonitor.src = schoolAssets["dance-monitor"].src;
const danceResultBanner = new Image();
danceResultBanner.src = schoolAssets["dance-result"].src;
const greenDancer = new Image();
greenDancer.src = schoolAssets[62].src;
const danceDancers = [greenDancer, danceArtwork.get(55), danceArtwork.get(48)];
let danceDancerPositions;

function shuffleDanceDancers() {
  const lanes = [8, 62, 118];
  danceDancerPositions = danceDancers.map(() => {
    const [left] = lanes.splice(Math.floor(Math.random() * lanes.length), 1);
    return [left + Math.floor(Math.random() * 35), 7 + Math.floor(Math.random() * 15)];
  });
}
const danceCircleLayout = [[16.5, 27.5, 36.5, "#16d33d", 0.56], [14.5, 83.5, 36.5, "#16d33d", 0.56], [150.5, 96.5, 36.5, "#ffb3ff", 0.56], [118.5, 58.5, 36.5, "#81acc6", 0.56], [65.5, 69.5, 36.5, "#fff810", 0.56], [163.5, 66.5, 36.5, "#5e1ca3", 0.56], [73.5, 13.5, 36.5, "#5e1ca3", 0.56], [45.5, 107.5, 36.5, "#ff5d15", 0.56], [156.5, 25.5, 36.5, "#ff5d15", 0.56], [114.5, 26.5, 36.5, "#1b933f", 0.56], [96.5, 110.5, 36.5, "#ff6700", 0.56]];
const danceColorLayer = document.createElement("canvas");
danceColorLayer.width = 173;
danceColorLayer.height = 117;
const danceColorContext = danceColorLayer.getContext("2d");
let danceStartedAt, danceBeatAt, danceNextAt, danceChatAt, danceBeatIndex;
let danceResult, danceExpectedKey, danceCircleCount, danceChatIndex, danceInviteShown;

let onDanceFinished;

function startDance(now, onFinished = returnToPCOverview) {
  onDanceFinished = onFinished;
  scene = "dance";
  held.clear();
  pcLoadScene.hidden = true;
  danceScene.hidden = false;
  danceChat.replaceChildren();
  danceStartedAt = now;
  danceChatAt = now + 1150;
  danceBeatIndex = 0;
  danceChatIndex = -1;
  danceCircleCount = 0;
  danceDancerPositions = [[12, 22], [50, 13], [137, 14]];
  danceColorContext.globalAlpha = 1;
  danceColorContext.fillStyle = "#fff";
  danceColorContext.fillRect(0, 0, danceColorLayer.width, danceColorLayer.height);
  danceInviteShown = false;
  nextDanceBeat(now);
  renderDance(now);
}

function nextDanceBeat(now) {
  danceExpectedKey = danceSequence[danceBeatIndex++ % danceSequence.length];
  danceBeatAt = now;
  danceNextAt = null;
  danceResult = null;
}

function finishDanceBeat(hit, now) {
  danceExpectedKey = null;
  danceResult = hit ? "hit" : "miss";
  danceNextAt = now + danceFeedbackMs;
  if (hit) {
    addDanceCircle();
    shuffleDanceDancers();
  }
}

function addDanceCircle() {
  const index = danceCircleCount++;
  const [originalX, originalY, originalRadius, color, opacity] = danceCircleLayout[index % danceCircleLayout.length];
  const extra = index >= danceCircleLayout.length;
  const x = extra ? (index * 71) % danceColorLayer.width : originalX;
  const y = extra ? (index * 47) % danceColorLayer.height : originalY;
  const radius = extra ? 20 + index % 15 : originalRadius;
  danceColorContext.fillStyle = color;
  danceColorContext.globalAlpha = opacity;
  for (let row = Math.max(0, Math.ceil(y - radius - .5));
    row < Math.min(danceColorLayer.height, Math.ceil(y + radius - .5)); row += 1) {
    const span = Math.sqrt(radius ** 2 - (row + .5 - y) ** 2);
    const left = Math.ceil(x - span - .5);
    const right = Math.ceil(x + span - .5);
    danceColorContext.fillRect(left, row, right - left, 1);
  }

}

function drawDanceImage(art, ...dimensions) {
  if (art.complete && art.naturalWidth) danceContext.drawImage(art, ...dimensions);
}

function drawDancer(art, x, y, step) {
  if (!art.complete || !art.naturalWidth) return;
  const width = Math.round(art.naturalWidth / 4);
  const height = Math.round(art.naturalHeight / 4);
  const hip = height - 7;
  const middle = Math.floor(width / 2);
  drawDanceImage(art, 0, 0, art.naturalWidth, hip * 4, x, y, width, hip);
  drawDanceImage(art, 0, hip * 4, middle * 4, art.naturalHeight - hip * 4,
    x, y + hip - (step === 0 ? 2 : 0), middle, 7);
  drawDanceImage(art, middle * 4, hip * 4, art.naturalWidth - middle * 4, art.naturalHeight - hip * 4,
    x + middle, y + hip - (step === 1 ? 2 : 0), width - middle, 7);
}

function addDanceChat(now) {
  const options = [52, 53, 54, 55, 56, 57].filter((id) => id !== danceChatIndex);
  const showInvite = !danceInviteShown && danceBeatIndex >= danceInviteBeat;
  danceChatIndex = showInvite ? 58 : options[Math.floor(Math.random() * options.length)];
  if (showInvite) danceInviteShown = true;
  const bubble = document.createElement("img");
  const art = schoolAssets["dance-" + danceChatIndex];
  bubble.src = art.src;
  bubble.alt = ["야 좀 잘해봐 ㅋㅋㅋ", "내가 젤 잘함 ㅎㅎ", "너 연습 좀 해와라 ㅋㅋ", "오 이 노래 좋다",
    "신기록인데???", "ㅠㅠㅠㅠㅠㅠ 아", "우리 1시간만 더 할까?"][danceChatIndex - 52];
  const width = art.width * 1.45;
  bubble.style.setProperty("--width", width);
  danceChat.append(bubble);
  while (danceChat.children.length > 3) danceChat.firstElementChild.remove();
  window.setTimeout(() => bubble.remove(), 3700);
  danceChatAt = now + 1500 + Math.random() * 1300;
}

function drawDanceMonitor() {
  danceContext.clearRect(0, 0, danceCanvas.width, danceCanvas.height);
  drawDanceImage(danceMonitor, 0, 0);
  // Keep the monitor artwork's three-pixel shadow visible on the top and left.
  danceContext.drawImage(danceColorLayer, 3, 3, 170, 114, 10, 10, 170, 114);
}

function renderDance(now) {
  if (danceNextAt !== null && now >= danceNextAt) {
    if (danceBeatIndex === danceRoundBeats) {
      scene = "dance-result";
      changeHp(hpRules.dance);
      if (gameOver) return;
      danceChat.replaceChildren();
      drawDanceMonitor();
      danceContext.save();
      danceContext.beginPath();
      danceContext.rect(10, 10, 170, 114);
      danceContext.clip();
      drawDanceImage(danceResultBanner, 7, 44);
      danceContext.restore();
      window.setTimeout(onDanceFinished, 2880);
      return;
    }
    nextDanceBeat(now);
  }
  else if (danceExpectedKey && now - danceBeatAt >= danceBeatMs) finishDanceBeat(false, now);
  if (now >= danceChatAt) addDanceChat(now);

  drawDanceMonitor();
  danceContext.save();
  danceContext.beginPath();
  danceContext.rect(10, 10, 170, 114);
  danceContext.clip();
  danceDancers.forEach((art, index) => {
    const [x, y] = danceDancerPositions[index];
    const step = motionPreference.matches ? -1 : Math.floor((now - danceStartedAt + index * 110) / 320) % 2;
    drawDancer(art, 7 + x, 7 + y, step);
  });

  const arrow = danceSequence[(danceBeatIndex - 1) % danceSequence.length];
  danceContext.globalAlpha = .86;
  const arrowId = danceKeys[arrow];
  drawDanceImage(danceArtwork.get(danceResult ? arrowId + "-" + danceResult : arrowId), 74, 47);
  danceContext.globalAlpha = 1;
  drawDanceImage(danceArtwork.get(75), 74, 80);
  const filled = Math.min(16, Math.floor((now - danceBeatAt) / danceBeatMs * 16));
  danceContext.fillStyle = danceResult === "hit" ? "#367cff" : danceResult === "miss" ? "#ff472d" : "#222";
  for (let index = 0; index < filled; index += 1) danceContext.fillRect(75 + index * 2, 81, 1, 2);
  danceContext.restore();
}

window.addEventListener("keyup", (event) => held.delete(event.key));
window.addEventListener("blur", () => held.clear());
document.addEventListener("visibilitychange", () => held.clear());

function loseFriendHeart(amount = 2) { // 기본 한 번에 2개
  if (!friendHearts) return;
  friendHearts = Math.max(0, friendHearts - amount);
  friendHeartsHud.style.setProperty("--flash-art", "url(assets/friend-hearts-" + friendHearts + "-flash31.png)");
  flashHud(friendHeartsHud);
  friendHeartsHud.src = schoolAssets["friend-hearts-" + friendHearts].src;
  friendHeartsHud.alt = "분홍 하트 1개, 빨간 하트 " + friendHearts + "개";
  if (motionPreference.matches) return;
  flyingFriendHeart.getAnimations().forEach((animation) => animation.cancel());
  flyingFriendHeart.style.setProperty("--x", 522 + (20 + friendHearts * 9) * 3.045);
  flyingFriendHeart.style.setProperty("--y", 27);
  flyingFriendHeart.hidden = false;
  const flight = flyingFriendHeart.animate([
    { transform: "translate(0, 0)", opacity: 1 },
    { transform: "translate(2cqw, -2cqw)", opacity: 1, offset: .45 },
    { transform: "translate(4cqw, -4cqw)", opacity: 0 },
  ], 650);
  flight.onfinish = () => { flyingFriendHeart.hidden = true; };
}

function renderLunchBite() {
  const art = schoolAssets["lunch-bite-" + lunchBites];
  lunchFriendBurgers.forEach((burger, index) => {
    const friendArt = schoolAssets["lunch-bite-" + friendBiteFrames[index][lunchBites]];
    burger.src = friendArt.src;
    burger.style.setProperty("--y", 295 - friendArt.height * 27 / 19);
  });
  lunchBurger.src = art.src;
  lunchRoomBurger.src = art.src;
  lunchRoomBurger.style.setProperty("--y", 331 - art.height * 27 / 19);
  lunchBurger.alt = lunchBites === finalLunchBite ? "빈 접시" : "햄버거와 접시";
  lunchBurger.style.setProperty("--y", 355 - art.height * 3);
  lunchBurger.style.setProperty("--width", art.width * 3);
}

function renderCafeteriaTray() {
  const menuDay = Math.min(day, 2);
  cafeteriaTray.src = schoolAssets["cafeteria-" + menuDay + "-" + cafeteriaPhase].src;
}

function startCafeteria() {
  scene = "cafeteria";
  held.clear();
  classroom.hidden = true;
  player.hidden = true;
  cafeteriaPhase = 1;
  renderCafeteriaTray();
  cafeteriaEat.hidden = true;
  cafeteriaIntro.src = "assets/solo-104.png";
  cafeteriaIntro.alt = "혼자 먹는 급식.. 후딱 먹고 가야지";
  cafeteriaIntro.hidden = false;
  cafeteria.hidden = false;
  window.setTimeout(() => {
    cafeteriaIntro.hidden = true;
    cafeteriaEat.hidden = false;
    cafeteriaEat.focus();
  }, 1800);
}

cafeteriaEat.addEventListener("click", () => {
  if (scene !== "cafeteria" || cafeteriaEat.hidden || cafeteriaPhase >= 4) return;
  cafeteriaPhase += 1;
  renderCafeteriaTray();
  if (cafeteriaPhase === 4) {
    consumeFood("급식");
    if (gameOver) return;
    cafeteriaEat.hidden = true;
    cafeteriaIntro.src = "assets/solo-105.png";
    cafeteriaIntro.alt = "다 먹었다.";
    cafeteriaIntro.hidden = false;
    window.setTimeout(() => {
      if (day === 1) {
        scene = "lunch";
        cafeteriaIntro.hidden = true;
        cafeteria.querySelector(".cafeteria-friends").hidden = false;
        cafeteria.append(pcInvite);
        window.setTimeout(() => { pcInvite.hidden = false; pcYes.focus(); }, 700);
      } else {
        cafeteria.hidden = true;
        startLesson(3);
      }
    }, 1955);
  }
});

function startLunch() {
  scene = "lunch";
  held.clear();
  outdoors.hidden = true;
  player.hidden = true;
  for (const friend of hallFriends) friend.hidden = true;
  lunchBites = 0;
  renderLunchBite();
  lunchDialogue.hidden = false;
  lunchTable.hidden = true;
  lunchBurger.hidden = true;
  lunchEat.hidden = true;
  pcInvite.hidden = true;
  lunchScene.hidden = false;
  window.setTimeout(() => {
    lunchDialogue.hidden = true;
    lunchTable.hidden = false;
    renderLunchBite();
    lunchBurger.hidden = false;
    lunchEat.hidden = false;
    lunchEat.focus();
  }, 1500);
}

lunchEat.addEventListener("click", () => {
  if (lunchEat.hidden || lunchBites >= finalLunchBite) return;
  lunchBites += 1;
  renderLunchBite();
  if (lunchBites === finalLunchBite) {
    consumeFood("햄버거"); // 다 먹은 뒤에 HP·돈 반영
    if (gameOver) return;
    lunchEat.hidden = true;
    pcInvite.hidden = false;
    pcYes.focus();
  }
});

function placePCPlayer() {
  const x = 180 + Math.round(pcX) * 3;
  const y = 129 + Math.round(pcY) * 3;
  pcPlayer.style.setProperty("--x", x - 12);
  pcPlayer.style.setProperty("--y", y - 66);
  pcShadow.style.setProperty("--x", x - 5);
  pcShadow.style.setProperty("--y", y - 7);
}

function canWalkInPC(x, y) {
  if (x < 31 || x > 194 || y < 56 || y > 108) return false;
  return !(x >= 62 && x <= 173 && y >= 64 && y <= 99);
}

pcYes.addEventListener("click", () => {
  if (pcInvite.hidden || scene !== "lunch") return;
  gainFriendHeart();
  scene = "pc";
  held.clear();
  pcX = 35;
  pcY = 101;
  placePCPlayer();
  pcInvite.hidden = true;
  if (pcInvite.parentElement === cafeteria) {
    cafeteria.hidden = true;
    cafeteria.querySelector(".cafeteria-friends").hidden = true;
    lunchScene.append(pcInvite);
  }
  lunchScene.hidden = true;
  pcArrival.hidden = true;
  pcScene.hidden = false;
  window.setTimeout(() => {
    pcArrival.hidden = false;
    window.setTimeout(openPCMenu, 1500);
  }, 1500);
});
pcInvite.querySelector(".pc-no").addEventListener("click", () => {
  if (pcInvite.hidden) return;
  loseFriendHeart();
  pcInvite.hidden = true;
  if (pcInvite.parentElement === cafeteria) {
    cafeteria.hidden = true;
    cafeteria.querySelector(".cafeteria-friends").hidden = true;
    lunchScene.append(pcInvite);
  }
  lunchScene.hidden = true;
  startLesson(3);
});

function returnToPCOverview() {
  scene = "pc-ended";
  danceScene.hidden = true;
  pcArrival.hidden = true;
  pcX = 35;
  pcY = 101;
  placePCPlayer();
  pcScene.hidden = false;
  pcEndBubbles.forEach((bubble, index) => {
    bubble.hidden = true;
    window.setTimeout(() => { bubble.hidden = false; }, 850 + index * 1100);
  });
  window.setTimeout(() => {
    if (day === 2) {
      pcScene.hidden = true;
      startLesson(3);
    } else showHome();
  }, 4800);
}

const homeMeal = document.querySelector(".home-meal");
const homeMealRoot = homeMeal.attachShadow({ mode: "open" });
const homeFoodQuestion = homeScene.querySelector(".home-food-question");
const homeFoodYes = homeFoodQuestion.querySelector(".home-food-yes");
const homeChat = homeScene.querySelector(".home-chat");
const chatChoice = homeChat.querySelector(".chat-choice");
function startHomeChat() {
  homeIntro.hidden = true;
  homeChat.hidden = false;
  homeChat.querySelectorAll("img:not(.chat-question-art)").forEach(image => image.hidden = true);
  chatChoice.hidden = true;
  for (let row = 0; row < 6; row++) {
    window.setTimeout(() => {
      homeChat.querySelectorAll(".row-" + row).forEach(image => image.hidden = false);
    }, 400 + row * 820);
  }
  window.setTimeout(() => { chatChoice.hidden = false; }, 5320);
}
function studyAfterChat(played) {
  scene = "home";
  homeScene.hidden = false;
  const line = homeScene.querySelector(played ? ".home-line-183" : ".home-line-184");
  line.hidden = false;
  changeHp(hpRules.homeStudy);
  if (gameOver) return;
  window.setTimeout(() => {
    line.hidden = true;
    homeStudyDesk.hidden = false;
    window.setTimeout(beginNightDissolve, 5000);
  }, 2400);
}

function replyToChat(accept) {
  if (chatChoice.hidden) return;
  chatChoice.hidden = true;
  if (accept) gainFriendHeart(); else loseFriendHeart();
  homeChat.querySelector(accept ? ".chat-accept" : ".chat-decline").hidden = false;
  window.setTimeout(() => {
    homeChat.hidden = true;
    if (accept) {
      homeScene.hidden = true;
      startDance(performance.now(), () => {
        danceScene.hidden = true;
        studyAfterChat(true);
      });
    } else {
      studyAfterChat(false);
    }
  }, 2100);
}
chatChoice.querySelector(".chat-yes").onclick = () => replyToChat(true);
chatChoice.querySelector(".chat-no").onclick = () => replyToChat(false);

function continueAfterHomeFoodChoice() {
  scene = "home";
  homeScene.hidden = false;
  if (friendHearts > 0) startHomeChat();
  else studyAfterChat(false);
}

homeFoodYes.addEventListener("click", () => {
  if (homeFoodQuestion.hidden) return;
  homeFoodQuestion.hidden = true;
  mealResultHook = () => consumeFood("불닭볶음면", true); // 집에서 먹는 건 돈 안 듦
  homeScene.hidden = true;
  scene = "home-meal";
  held.clear();
  homeMeal.hidden = false;
  startFoodReaction(homeMealRoot, { src: "assets/malatang.png", alt: "불닭볶음면" }, () => {
    homeMeal.hidden = true;
    homeMealRoot.replaceChildren();
    continueAfterHomeFoodChoice();
  });
});

homeFoodQuestion.querySelector(".home-food-no").addEventListener("click", () => {
  if (homeFoodQuestion.hidden) return;
  homeFoodQuestion.hidden = true;
  continueAfterHomeFoodChoice();
});

function showHome() {
  setDayClock(900); // 집 도착 23:00
  scene = "home";
  held.clear();
  pcScene.hidden = true;
  homeIntro.hidden = false;
  homeQuestion.hidden = true;
  homeFoodQuestion.hidden = true;
  homeRest.hidden = true;
  homeStudyLine.hidden = true;
  homeStudyDesk.hidden = true;
  homeSleep.hidden = true;
  homeScene.hidden = false;
  homeChat.hidden = true;
  if (day === 2) {
    homeIntro.hidden = true;
    const arrival = homeScene.querySelector(".home-line-182");
    arrival.hidden = false;
    window.setTimeout(() => {
      arrival.hidden = true;
      homeFoodQuestion.hidden = false;
      homeFoodYes.focus();
    }, 2400);
    return;
  }
  window.setTimeout(() => {
    homeIntro.hidden = true;
    homeQuestion.hidden = false;
    homeYes.focus();
  }, 2400);
}

homeYes.addEventListener("click", () => {
  homeQuestion.hidden = true;
  homeRest.hidden = false;
  homePlayYes.focus();
});
homeNo.addEventListener("click", () => {
  if (day === 1) studyChoices += 1;
  changeHp(hpRules.homeStudy);
  if (gameOver) return;
  homeQuestion.hidden = true;
  homeStudyLine.hidden = false;
  window.setTimeout(() => {
    homeStudyLine.hidden = true;
    homeStudyDesk.hidden = false;
    window.setTimeout(beginNightDissolve, 5000);
  }, 1350);
});

homePlayYes.addEventListener("click", () => {
  if (homeRest.hidden) return;
  homeRest.hidden = true;
  changeHp(hpRules.homeGame);
  scene = "home-game";
  resetJumpGame();
  homeScene.append(lessonGame);
  lessonGame.hidden = false;
  window.setTimeout(beginNightDissolve, 13000);
});
homePlayNo.addEventListener("click", () => {
  if (homeRest.hidden) return;
  homeRest.hidden = true;
  homeSleep.hidden = false;
  window.setTimeout(beginNightDissolve, 1800);
});

function beginNightDissolve() {
  if (scene !== "home" && scene !== "home-game") return;
  changeHp(hpRules.night);
  if (gameOver) return;
  scene = "night-dissolve";
  held.clear();
  nightStartedAt = performance.now();
  for (let index = 0; index < nightTileOffsets.length; index += 1) {
    nightTileOffsets[index] = Math.random() * .8;
  }
  nightContext.clearRect(0, 0, nightDissolve.width, nightDissolve.height);
  nightZZ.hidden = true;
  nightDissolve.hidden = false;
}

function renderNightDissolve(now) {
  const duration = motionPreference.matches ? 0 : nightDissolveMs;
  const progress = duration ? Math.min(1, (now - nightStartedAt) / duration) : 1;
  for (let index = 0; index < nightTileOffsets.length; index += 1) {
    const opacity = Math.max(0, Math.min(1, (progress - nightTileOffsets[index]) / .2));
    nightPixels.data[index * 4 + 3] = Math.round(opacity * 255);
  }
  nightContext.putImageData(nightPixels, 0, 0);
  if (progress >= 1) nightZZ.hidden = false;
  if (now - nightStartedAt < duration + 1400) return;
  lessonGame.hidden = true;
  lesson.append(lessonGame);
  homeScene.hidden = true;
  advanceDay();
  nightZZ.hidden = true;
  nightDissolve.hidden = true;
}

function openPCMenu() {
  scene = "pc-menu";
  held.clear();
  pcScene.hidden = true;
  pcMenuScene.hidden = false;
  markAffordable(pcOptions);
}

function showPCLoading() {
  if (scene !== "pc-menu") return;
  scene = "pc-loading";
  pcMenuScene.hidden = true;
  pcLoadInstructions.hidden = true;
  for (const bubble of pcLoadBubbles) bubble.hidden = true;
  pcLoadScene.hidden = false;
  pcLoadBubbles.forEach((bubble, index) => {
    window.setTimeout(() => { bubble.hidden = false; }, 1000 + index * 650);
  });
  window.setTimeout(() => { pcLoadInstructions.hidden = false; }, 2400);
  window.setTimeout(() => startDance(performance.now()), 5700);
}

pcMenuScene.querySelector(".pc-skip-order").addEventListener("click", showPCLoading);
const pcMeal = document.querySelector(".pc-meal");
const pcMealRoot = pcMeal.attachShadow({ mode: "open" });
pcOptions.forEach(option => option.addEventListener("click", () => {
  const foodName = option.dataset.food;
  if (scene !== "pc-menu" || !canAfford(foodName)) return;
  mealResultHook = () => consumeFood(foodName);
  scene = "pc-meal";
  held.clear();
  pcMenuScene.hidden = true;
  pcMeal.hidden = false;
  startFoodReaction(pcMealRoot, { src: "assets/pc-meal-" + [...pcOptions].indexOf(option) + ".png", alt: foodName }, () => {
    pcMeal.hidden = true;
    pcMealRoot.replaceChildren();
    if (gameOver) return;
    scene = "pc-menu";
    showPCLoading();
  });
}));


// ── 음식에 마우스를 올리면 가격표(price tag) 표시: 음식 바로 아래, 왼쪽 선 맞춤 ──
const priceTagArt = {
  "컵라면": "price-192", "짜파게티": "price-193", "불닭볶음면": "price-194", "핫바": "price-195",
  "편의점빵": "price-196", "과자": "price-197", "초코송이": "price-198", "편의점 떡볶이": "price-199",
  "삼각김밥": "price-200", "에너지드링크": "price-201", "반숙란": "price-202", "바나나": "price-203", "녹차": "price-204", "카페라떼": "price-latte",
};
const priceTag = document.createElement("div");
priceTag.className = "price-tag";
priceTag.hidden = true;
document.querySelector(".screen").append(priceTag);
function showPriceTag(button) {
  const name = button.getAttribute("aria-label");
  const food = foodStats[name];
  if (!food) return;
  const screenBox = document.querySelector(".screen").getBoundingClientRect();
  const box = button.getBoundingClientRect();
  const unit = screenBox.width / 960;
  priceTag.style.left = (box.left - screenBox.left) + "px";
  priceTag.style.top = (box.bottom - screenBox.top + 16 * unit) + "px";
  priceTag.style.width = 68 * 3 * unit + "px";
  if (!priceTagArt[name]) return; // 가격표 그림이 없는 음식은 표시하지 않음
  priceTag.innerHTML = `<img alt="${food.price}원, HP +${food.hp}" src="assets/${priceTagArt[name]}.png">`;
  priceTag.hidden = false;
}
products.querySelectorAll(".product-choice").forEach(button => {
  button.addEventListener("mouseenter", () => showPriceTag(button));
  button.addEventListener("focus", () => showPriceTag(button));
  button.addEventListener("mouseleave", () => { priceTag.hidden = true; });
  button.addEventListener("blur", () => { priceTag.hidden = true; });
  button.addEventListener("click", () => { priceTag.hidden = true; });
});

// 게임 시계를 정확히 그 시각으로 맞춘다 (8시 기준 분)
function setDayClock(minutes) {
  gameStartedAt = performance.now() - minutes * morningDuration / (morningHours * 60);
}
function advanceDayClockTo(minutes) {
  const targetStart = performance.now() - minutes * morningDuration / (morningHours * 60);
  gameStartedAt = Math.min(gameStartedAt, targetStart);
}

function tick(now) {
  const gameMinutes = Math.max(0, now - gameStartedAt) * morningHours * 60 / morningDuration;
  const hour = (morningStartHour + Math.floor(gameMinutes / 60)) % 24;
  const minute = Math.floor(gameMinutes % 60);
  hand.style.setProperty("--clock-angle", (gameMinutes / 2 - 120) + "deg");
  const clockLabel = `게임 시간 ${hour < 12 ? "오전" : "오후"} ${hour % 12 || 12}시 ${minute}분`;
  if (clock.alt !== clockLabel) clock.alt = clockLabel;

  const elapsed = Math.min(now - (lastTime ?? now), 50);
  lastTime = now;
  if (scene === "dance") renderDance(now);
  if (scene === "home-game" || scene === "jump-preview") renderJumpGame(now, true);
  if (scene === "night-dissolve") renderNightDissolve(now);
  if (scene === "pc") {
    const dx = Number(held.has("ArrowRight")) - Number(held.has("ArrowLeft"));
    const dy = Number(held.has("ArrowDown")) - Number(held.has("ArrowUp"));
    if (dx || dy) {
      const step = elapsed * .047 / Math.hypot(dx, dy);
      if (canWalkInPC(pcX + dx * step, pcY)) pcX += dx * step;
      if (canWalkInPC(pcX, pcY + dy * step)) pcY += dy * step;
      placePCPlayer();
    }
  }
  const direction = directions[Array.from(held).at(-1)] ?? 0;
  if (scene === "lesson") renderLesson(now);
  const outside = scene === "outdoors";
  if (scene !== "classroom" && !outside) {
    if (scene === "approach") updateShopApproach(direction, elapsed);
    else if (scene === "shop" && !breakShopVisit) moveInsideShop(direction, elapsed);
    else if (scene === "shop") renderFriendBrowsing(now);
    requestAnimationFrame(tick);
    return;
  }
  let walkSpeed = direction * .13;
  if (breakShopVisit) {
    hallwayVelocity = direction ? walkSpeed : hallwayVelocity * Math.exp(-elapsed / 100);
    if (Math.abs(hallwayVelocity) < .012) hallwayVelocity = 0;
    walkSpeed = hallwayVelocity;
  }
  const walkDirection = Math.sign(walkSpeed);
  const next = Math.max(14, Math.min(946, center + walkSpeed * elapsed));
  const moving = next !== center;
  center = next;
  if (outside && center >= 946) {
    startLunch();
    requestAnimationFrame(tick);
    return;
  }
  if (soloLunchTrip && center <= 14) {
    startCafeteria();
    requestAnimationFrame(tick);
    return;
  }
  if (!soloLunchTrip && !outside && center >= 946) {
    if (classPeriod === 2 && breakShopVisit && day !== 2) {
      scene = "outdoors";
      classroom.hidden = true;
      outdoors.hidden = false;
      center = 16;
      birdX = 982;
      birdDirection = -1;
      alternateBirdPath = false;
      held.clear();
      hallwayVelocity = 0;
      movingTime = 0;
    } else {
      startShopApproach();
    }
    if (scene !== "outdoors") {
      requestAnimationFrame(tick);
      return;
    }
  }

  const spaceAhead = visibleRoomWidth * (soloLunchTrip ? .28 : .5);
  const roomLeft = Math.max(0, Math.min(screenWidth - visibleRoomWidth, center - spaceAhead));
  if (!morning.hidden && center >= greetingEnd) morning.hidden = true;
  if (day === 1 && !dayOneGreeted && scene === "classroom" && center >= greetingEnd + 64) {
    dayOneGreeted = true;
    const greeting = document.querySelector(".day1-greeting");
    greeting.hidden = false;
    window.setTimeout(() => { greeting.hidden = true; }, 2200);
  }
  if (day === 2 && !dayTwoGreetingShown && !breakShopVisit && !soloLunchTrip &&
      !caffeineTripPlanned && scene === "classroom" && center >= greetingEnd + 64) {
    dayTwoGreetingShown = true;
    dayTwoMorningDialogue.hidden = false;
    window.setTimeout(() => { dayTwoMorningDialogue.hidden = true; }, 2500);
  }
  classroom.style.setProperty("--room-left", 100 * roomLeft / roomWidth + "%");
  classroom.style.setProperty("--room-right", 100 * (roomWidth - roomLeft - visibleRoomWidth) / roomWidth + "%");

  const frame = moving ? walk[Math.floor(movingTime / 105) % walk.length] : null;
  movingTime = moving ? movingTime + elapsed : 0;
  if (scene === "outdoors") {
    if (outside && moving) birdDirection = -walkDirection;
    birdX += elapsed * .09 * birdDirection;
    if (birdX < -45 || birdX > 982) {
      birdX = birdDirection < 0 ? 982 : -45;
      alternateBirdPath = !alternateBirdPath;
    }
    const across = birdX / screenWidth;
    const curveDepth = alternateBirdPath ? 240 : 270; // 더 낮게 내려왔다가 늦게 하늘로
    const progress = Math.min(1, Math.max(0, birdDirection > 0 ? across : 1 - across));
    const birdY = 60 + 120 * across + curveDepth * Math.sin(Math.PI * Math.pow(progress, 1.6));
    lunchBirds.forEach((bird, index) => {
      bird.style.setProperty("--x", Math.round(birdX - index * 21 * birdDirection));
      bird.style.setProperty("--y", Math.round(birdY - index * 30));
      bird.style.setProperty("--facing", birdDirection);
    });
    hallFriends.forEach((friend, index) => {
      const frames = hallWalk[index];
      const sprite = outside && moving ? frames[Math.floor(movingTime / 110) % frames.length] : (index === 0 ? 55 : 62);
      placeShopPerson(friend, sprite, Math.min(948, center + 32 * (index + 1)), 414);
      friend.style.setProperty("--facing", outside && moving ? walkDirection : 1);
    });
  } else if (breakShopVisit) {
    renderHallFriends(center, roomLeft, moving ? walkDirection : 0);
  }
  const source = frame?.src ?? idle;
  const width = frame?.width ?? 24;
  if (source !== current) {
    player.src = source;
    current = source;
  }
  player.style.setProperty("--x", center - width / 2);
  player.style.setProperty("--width", width);
  player.style.setProperty("--y", scene === "outdoors" ? 348 : 303);
  player.style.setProperty("--facing", frame && (scene !== "outdoors" || outside) ? walkDirection : 1);
  requestAnimationFrame(tick);
}

const previewParams = new URLSearchParams(location.search);
const preview = previewParams.get("play");
if (["day3", "day2-home", "dance", "home", "jump", "lesson3", "cafeteria", "day2", "day2-class", "day2-shop", "day2-break-shop", "day2-quiz"].includes(preview)) {
  morning.hidden = true;
  classroom.hidden = true;
  player.hidden = true;
  if (preview === "day3") {
    advanceDay();
    advanceDay();
  } else if (preview === "day2-home") {
    advanceDay();
    classroom.hidden = player.hidden = morning.hidden = true;
    showHome();
  } else if (preview === "day2-quiz") {
    advanceDay();
    classroom.hidden = true;
    player.hidden = true;
    morning.hidden = true;
    startLesson(2);
  } else if (preview === "day2-shop" || preview === "day2-break-shop") {
    advanceDay();
    classroom.hidden = true;
    player.hidden = true;
    morning.hidden = true;
    caffeineTripPlanned = preview === "day2-break-shop";
    shop.hidden = false;
    showProducts();
  } else if (preview === "day2-class") {
    advanceDay();
    classroom.hidden = true;
    player.hidden = true;
    morning.hidden = true;
    startLesson();
  } else if (preview === "day2") {
    advanceDay();
  } else if (preview === "cafeteria") {
    startSoloLunch();
  } else if (preview === "lesson3") {
    startLesson(3);
  } else if (preview === "jump") {
    scene = "jump-preview";
    resetJumpGame();
    jumpHintsShown = 0;
    homeScene.append(lessonGame);
    homeScene.hidden = false;
    lessonGame.hidden = false;
  } else if (preview === "home") {
    showHome();
  } else if (previewParams.get("intro") === "1") {
    scene = "pc-menu";
    showPCLoading();
  } else {
    startDance(performance.now());
  }
}
requestAnimationFrame(tick);

function showStory(onDone) {
  const pages = ["story-after", "story-day1-v3", "story-day2-v3", "story-day3-v3"];
  const box = document.createElement("div");
  box.className = "story-screen";
  box.innerHTML = '<div class="story-white"><img alt=""></div>';
  document.querySelector(".screen").append(box);
  const img = box.querySelector("img");
  let i = 0, timer;
  const next = () => {
    window.clearTimeout(timer);
    if (i >= pages.length) { box.remove(); onDone(); return; }
    img.src = "assets/" + pages[i] + ".png";
    img.className = pages[i] === "story-after" ? "after" : "";
    i += 1;
    timer = window.setTimeout(next, 4000);
  };
  box.addEventListener("click", next);
  next();
}

// 주소 끝에 ?ending 붙이면 마지막 화면(Day 1~3 → 섭취 리포트)으로 바로 이동
function jumpToEnding() {
    day = 3;
    Object.assign(intake, { sugar: 412, sodium: 9850, satFat: 63, palm: 14 }); // 데모용 임의값
    document.querySelectorAll(".screen > section:not(.lesson):not(.shop)").forEach(el => { el.hidden = true; });
    startLesson(2);
}
if (new URLSearchParams(location.search).has("ending")) window.setTimeout(jumpToEnding, 300);
// 데모: Shift + E 누르면 3일차 2교시(선생님)부터 마지막까지 바로 보기
document.addEventListener("keydown", e => { if (e.shiftKey && e.code === "KeyE") jumpToEnding(); });
