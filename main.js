const canvas = document.getElementById("cardCanvas");
const ctx = canvas.getContext("2d");
const nameInput = document.getElementById("nameInput");
const messageInput = document.getElementById("messageInput");
const form = document.getElementById("cardForm");
const receivedNote = document.getElementById("receivedNote");
const toast = document.getElementById("toast");
const bgm = document.getElementById("bgm");
const musicToggle = document.getElementById("musicToggle");

const SERIF = '"Songti SC","STSong","Noto Serif CJK SC","Source Han Serif SC",serif';
const SANS = '-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
const DEFAULT_MESSAGE = "";
const STORAGE_KEY = "new-year-card-2027-draft-v2";
const STICKER_NAMES = {
  lantern: "提灯小羊",
  firework: "烟花小羊",
  fortune: "送福小羊",
  ingot: "元宝小羊",
  heart: "爱心小羊",
  star: "摘星小羊"
};
const MUSIC_TRACKS = {
  "fresh-start": "动感新程",
  birthday: "快乐派对",
  "good-vibes": "美好氛围",
  "shiny-day": "闪耀晴天",
  "tropical-dream": "热带假日",
  "never-give-up": "向前奔赴"
};
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

let state = { name: "", message: DEFAULT_MESSAGE, theme: "red", sticker: "lantern", music: "fresh-start" };
let particles = [];
let animationId = 0;
let lastFrame = 0;
let toastTimer = 0;
let musicWanted = true;
let currentMusic = "";

const palettes = {
  red: {
    bg: "#CE0019",
    primary: "#F5F2EC",
    secondary: "#F0DED3",
    accent: "#E5C98F",
    texture: "rgba(245,242,236,.12)"
  }
};

function seededRandom(seed) {
  return function random() {
    seed |= 0;
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

const textureRandom = seededRandom(2027);
const textureDots = Array.from({ length: 420 }, () => ({
  x: textureRandom() * canvas.width,
  y: textureRandom() * canvas.height,
  r: .5 + textureRandom() * 1.7,
  a: .25 + textureRandom() * .75
}));

function wrapText(text, maxWidth) {
  const lines = [];
  const noLineStart = "，。！？；：、）》】」’”…,.!?;:%";
  const noLineEnd = "（《【「‘“(";
  const paragraphs = String(text).replace(/\r/g, "").split("\n");
  for (const paragraph of paragraphs) {
    if (!paragraph) {
      lines.push("");
      continue;
    }
    let line = "";
    for (const char of paragraph) {
      const next = line + char;
      if (line && ctx.measureText(next).width > maxWidth) {
        if (noLineStart.includes(char)) {
          lines.push(next);
          line = "";
        } else if (noLineEnd.includes(line.slice(-1))) {
          const carried = line.slice(-1);
          lines.push(line.slice(0, -1));
          line = carried + char;
        } else {
          lines.push(line);
          line = char;
        }
      } else {
        line = next;
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

function drawStaticFirework(cx, cy, radius, color, rays = 24, alpha = .3) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 2;
  for (let i = 0; i < rays; i += 1) {
    const angle = (Math.PI * 2 * i / rays) - Math.PI / 2;
    const inner = radius * (.22 + (i % 3) * .04);
    const outer = radius * (.68 + (i % 5) * .075);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
    ctx.lineTo(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer);
    ctx.stroke();
    if (i % 4 === 0) {
      ctx.beginPath();
      ctx.arc(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawScribble(y, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = .8;
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(92, y);
  ctx.bezierCurveTo(190, y - 17, 282, y + 14, 402, y - 3);
  ctx.bezierCurveTo(470, y - 12, 520, y + 4, 570, y - 5);
  ctx.stroke();
  ctx.restore();
}

function drawHeart(x, y, size) {
  ctx.beginPath();
  ctx.moveTo(x, y + size * .82);
  ctx.bezierCurveTo(x - size * 1.2, y + size * .05, x - size * .55, y - size * .75, x, y - size * .15);
  ctx.bezierCurveTo(x + size * .55, y - size * .75, x + size * 1.2, y + size * .05, x, y + size * .82);
  ctx.closePath();
}

function drawStar(x, y, outer, inner = outer * .45) {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 ? inner : outer;
    const angle = -Math.PI / 2 + i * Math.PI / 5;
    const px = x + Math.cos(angle) * radius;
    const py = y + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawSheepSticker(type, palette) {
  ctx.save();
  ctx.translate(520, 640);
  ctx.scale(1.02, 1.02);
  ctx.strokeStyle = palette.accent;
  ctx.fillStyle = palette.accent;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.globalAlpha = .96;

  // The same light line language as the card's fireworks and border.
  for (const [x1, y1, x2, y2] of [[-52, 28, -54, 61], [12, 31, 15, 61]]) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x2 + 10, y2);
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.moveTo(-80, 12);
  ctx.bezierCurveTo(-98, 0, -88, -22, -68, -22);
  ctx.bezierCurveTo(-75, -44, -47, -53, -31, -38);
  ctx.bezierCurveTo(-19, -62, 15, -58, 23, -36);
  ctx.bezierCurveTo(43, -48, 65, -30, 56, -12);
  ctx.bezierCurveTo(76, -5, 74, 23, 54, 27);
  ctx.bezierCurveTo(42, 48, 17, 49, 4, 37);
  ctx.bezierCurveTo(-15, 52, -40, 47, -45, 33);
  ctx.bezierCurveTo(-66, 42, -84, 32, -80, 12);
  ctx.closePath();
  ctx.fillStyle = palette.bg;
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = palette.accent;
  for (const [x, y, flip] of [[28, -31, -1], [65, -30, 1]]) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + flip * 24, y - 16, x + flip * 25, y + 2);
    ctx.quadraticCurveTo(x + flip * 12, y + 10, x, y + 5);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.ellipse(48, -7, 26, 32, -.08, 0, Math.PI * 2);
  ctx.fillStyle = palette.bg;
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(40, -34, 9, Math.PI * .9, Math.PI * 1.9);
  ctx.arc(52, -35, 9, Math.PI * .9, Math.PI * 1.9);
  ctx.stroke();
  ctx.fillStyle = palette.accent;
  ctx.beginPath();
  ctx.arc(54, -12, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(52, 2, 8, .15, Math.PI * .82);
  ctx.stroke();

  if (type === "lantern") {
    ctx.beginPath();
    ctx.moveTo(25, 18);
    ctx.quadraticCurveTo(65, 4, 102, 15);
    ctx.lineTo(102, 34);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(84, 34);
    ctx.lineTo(120, 34);
    ctx.moveTo(88, 88);
    ctx.lineTo(116, 88);
    ctx.moveTo(102, 88);
    ctx.lineTo(102, 105);
    ctx.moveTo(96, 99);
    ctx.lineTo(102, 105);
    ctx.lineTo(108, 99);
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(82, 40, 40, 45, 9);
    ctx.fillStyle = palette.bg;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(92, 44);
    ctx.lineTo(92, 81);
    ctx.moveTo(112, 44);
    ctx.lineTo(112, 81);
    ctx.stroke();
  } else if (type === "firework") {
    ctx.beginPath();
    ctx.moveTo(25, 18);
    ctx.lineTo(66, 3);
    ctx.lineTo(108, -67);
    ctx.stroke();
    drawStar(111, -75, 19, 6);
    ctx.stroke();
    for (const [x, y] of [[80, -75], [137, -55], [130, -104]]) {
      ctx.beginPath();
      ctx.moveTo(x - 6, y);
      ctx.lineTo(x + 6, y);
      ctx.moveTo(x, y - 6);
      ctx.lineTo(x, y + 6);
      ctx.stroke();
    }
  } else if (type === "fortune") {
    ctx.save();
    ctx.translate(99, 35);
    ctx.rotate(-.12);
    ctx.beginPath();
    ctx.rect(-33, -33, 66, 66);
    ctx.fillStyle = palette.bg;
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = palette.accent;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `600 40px ${SERIF}`;
    ctx.fillText("福", 0, 3);
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(25, 18);
    ctx.lineTo(66, 25);
    ctx.stroke();
  } else if (type === "ingot") {
    ctx.beginPath();
    ctx.moveTo(25, 18);
    ctx.lineTo(67, 30);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(67, 28);
    ctx.quadraticCurveTo(80, 42, 90, 27);
    ctx.quadraticCurveTo(102, 4, 114, 27);
    ctx.quadraticCurveTo(126, 42, 139, 28);
    ctx.quadraticCurveTo(134, 62, 103, 64);
    ctx.quadraticCurveTo(72, 62, 67, 28);
    ctx.closePath();
    ctx.fillStyle = palette.bg;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(103, 29, 13, 8, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (type === "heart") {
    ctx.beginPath();
    ctx.moveTo(25, 18);
    ctx.quadraticCurveTo(58, 35, 77, 15);
    ctx.moveTo(2, 27);
    ctx.quadraticCurveTo(45, 53, 77, 15);
    ctx.stroke();
    drawHeart(99, -20, 31);
    ctx.fillStyle = palette.bg;
    ctx.fill();
    ctx.stroke();
    drawHeart(137, -62, 10);
    ctx.fillStyle = palette.accent;
    ctx.fill();
  } else if (type === "star") {
    ctx.beginPath();
    ctx.moveTo(25, 18);
    ctx.quadraticCurveTo(62, 4, 83, -27);
    ctx.stroke();
    drawStar(105, -49, 34, 15);
    ctx.fillStyle = palette.bg;
    ctx.fill();
    ctx.stroke();
    drawStar(141, -91, 9, 4);
    ctx.fillStyle = palette.accent;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(64, -76);
    ctx.lineTo(64, -60);
    ctx.moveTo(56, -68);
    ctx.lineTo(72, -68);
    ctx.stroke();
  }
  ctx.restore();
}

const MESSAGE_BOX = { x: 330, y: 700, width: 420, height: 250 };
const ringRandom = seededRandom(2026);
const ringDots = Array.from({ length: 170 }, () => {
  const angle = ringRandom() * Math.PI * 2;
  const radius = 315 + ringRandom() * 30;
  return {
    x: 540 + Math.cos(angle) * radius,
    y: 740 + Math.sin(angle) * radius,
    r: .8 + ringRandom() * 3.2,
    a: .25 + ringRandom() * .65
  };
});

function getMessageLayout() {
  const message = state.message.trim() || "点这里写祝福";
  let fontSize = state.message.trim() ? 44 : 46;
  let lines = [];
  while (fontSize >= 28) {
    ctx.font = `600 ${fontSize}px ${SERIF}`;
    lines = wrapText(message, MESSAGE_BOX.width);
    if (lines.length <= 6 && lines.length * fontSize * 1.35 <= MESSAGE_BOX.height) break;
    fontSize -= 2;
  }
  const lineHeight = fontSize * 1.35;
  const visibleLines = lines.slice(0, 6);
  const paddingTop = Math.max(0, (MESSAGE_BOX.height - visibleLines.length * lineHeight) / 2);
  return { message, fontSize, lines: visibleLines, lineHeight, paddingTop };
}

function drawFootprints() {
  ctx.save();
  ctx.fillStyle = "#74695C";
  ctx.globalAlpha = .2;
  const steps = [
    [480, 710, -.55], [440, 750, -.68], [400, 795, -.8],
    [360, 845, -.92], [325, 900, -1.02], [300, 950, -1.08]
  ];
  for (const [x, y, angle] of steps) {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(x + side * 7, y, 5.5, 13, angle + side * .08, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawBase(includeText = true) {
  const palette = palettes[state.theme] || palettes.red;
  const paper = "#F5F2EC";
  const red = "#CE0019";
  const gold = "#E5C98F";
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = red;
  ctx.fillRect(0, 790, canvas.width, canvas.height - 790);

  for (const dot of textureDots) {
    ctx.globalAlpha = dot.a * .18;
    ctx.fillStyle = dot.y < 790 ? red : paper;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  drawStaticFirework(160, 414, 112, red, 20, .68);
  drawStaticFirework(922, 414, 112, red, 20, .68);
  drawStaticFirework(210, 360, 62, gold, 16, .72);
  drawStaticFirework(870, 360, 62, gold, 16, .72);
  drawStaticFirework(142, 1215, 88, paper, 20, .25);
  drawStaticFirework(930, 1285, 104, paper, 24, .22);
  drawStaticFirework(895, 1115, 52, gold, 16, .4);

  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = red;
  ctx.font = `900 122px ${SANS}`;
  ctx.fillText("羊力全开", 540, 202);
  ctx.font = `900 136px ${SANS}`;
  ctx.fillText("迎新年", 540, 326);
  ctx.font = "italic 700 37px Georgia,serif";
  ctx.fillText("Happy new year", 540, 382);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = red;
  ctx.beginPath();
  ctx.arc(540, 740, 348, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = gold;
  for (const dot of ringDots) {
    ctx.globalAlpha = dot.a;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = paper;
  ctx.beginPath();
  ctx.arc(540, 740, 306, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = red;
  ctx.fillStyle = red;
  ctx.lineCap = "round";
  for (let i = 0; i < 60; i += 1) {
    const angle = -Math.PI / 2 + i * Math.PI / 30;
    const major = i % 5 === 0;
    const inner = major ? 250 : 266;
    const outer = 278;
    const innerX = 540 + Math.cos(angle) * inner;
    const innerY = 740 + Math.sin(angle) * inner;
    const outerX = 540 + Math.cos(angle) * outer;
    const outerY = 740 + Math.sin(angle) * outer;
    const inMessageZone = (x, y) => x > MESSAGE_BOX.x - 24 && x < MESSAGE_BOX.x + MESSAGE_BOX.width + 24 && y > MESSAGE_BOX.y - 20 && y < MESSAGE_BOX.y + MESSAGE_BOX.height + 20;
    if (inMessageZone(innerX, innerY) || inMessageZone(outerX, outerY)) continue;
    if (major) {
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(innerX, innerY);
      ctx.lineTo(outerX, outerY);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(outerX, outerY, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.font = `700 40px ${SANS}`;
  ctx.textAlign = "center";
  ctx.save();
  ctx.translate(355, 552);
  ctx.rotate(-.18);
  ctx.fillText("2026", 0, 0);
  ctx.restore();
  ctx.save();
  ctx.translate(735, 552);
  ctx.rotate(.18);
  ctx.fillText("2027", 0, 0);
  ctx.restore();
  ctx.restore();

  drawFootprints();
  drawSheepSticker(state.sticker, { ...palette, bg: paper, accent: red });

  if (includeText) {
    const layout = getMessageLayout();
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = red;
    ctx.globalAlpha = state.message.trim() ? 1 : .58;
    ctx.font = `600 ${layout.fontSize}px ${SERIF}`;
    layout.lines.forEach((line, index) => {
      ctx.fillText(line, 540, MESSAGE_BOX.y + layout.paddingTop + layout.fontSize + index * layout.lineHeight);
    });
    ctx.restore();

    ctx.save();
    ctx.textAlign = "center";
    ctx.fillStyle = paper;
    ctx.globalAlpha = state.name.trim() ? .9 : .62;
    ctx.font = `400 34px ${SANS}`;
    const signature = state.name.trim() || "点这里署名";
    ctx.fillText(signature, 540, 1152, 620);
    ctx.restore();
  }

  ctx.save();
  ctx.textAlign = "center";
  ctx.fillStyle = paper;
  ctx.font = `800 76px ${SERIF}`;
  ctx.fillText("奔赴新岁", 540, 1240);
  ctx.fillText("步履生风", 540, 1324);
  ctx.globalAlpha = .72;
  ctx.font = `500 21px ${SANS}`;
  ctx.fillText("HAPPY NEW YEAR · 2027", 540, 1384);
  ctx.restore();

  canvas.setAttribute("aria-label", `2027新年贺卡。祝福：${state.message || "尚未填写"}。署名：${state.name || "你的朋友"}。贴纸：${STICKER_NAMES[state.sticker]}。`);
}

function render() {
  drawBase(false);
  document.getElementById("canvasFrame").dataset.theme = state.theme;
  const layout = getMessageLayout();
  messageInput.style.fontSize = `${layout.fontSize / 10.8}cqw`;
  messageInput.style.paddingTop = `${layout.paddingTop / 10.8}cqw`;
}

function animateFireworks(time) {
  const delta = Math.min(2, Math.max(.5, (time - lastFrame) / 16.67 || 1));
  lastFrame = time;
  drawBase(false);
  ctx.save();
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  for (const particle of particles) {
    const oldX = particle.x;
    const oldY = particle.y;
    particle.x += particle.vx * delta;
    particle.y += particle.vy * delta;
    particle.vy += .07 * delta;
    particle.vx *= .992;
    particle.life -= .018 * delta;
    ctx.globalAlpha = Math.max(0, particle.life);
    ctx.strokeStyle = particle.color;
    ctx.beginPath();
    ctx.moveTo(oldX, oldY);
    ctx.lineTo(particle.x, particle.y);
    ctx.stroke();
  }
  ctx.restore();
  particles = particles.filter(particle => particle.life > 0);
  if (particles.length) {
    animationId = requestAnimationFrame(animateFireworks);
  } else {
    animationId = 0;
    drawBase(false);
  }
}

function launchFirework(x, y) {
  const color = (palettes[state.theme] || palettes.red).accent;
  if (reduceMotion.matches) {
    drawBase(false);
    drawStaticFirework(x, y, 110, color, 24, .8);
    return;
  }
  if (animationId) cancelAnimationFrame(animationId);
  for (let i = 0; i < 42; i += 1) {
    const angle = Math.PI * 2 * i / 42 + Math.random() * .08;
    const speed = 4 + Math.random() * 8;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: .72 + Math.random() * .28,
      color
    });
  }
  if (particles.length > 126) particles = particles.slice(-126);
  lastFrame = performance.now();
  animationId = requestAnimationFrame(animateFireworks);
}

function showToast(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add("show");
  toastTimer = window.setTimeout(() => toast.classList.remove("show"), 2800);
}

function syncMusicButton() {
  const playing = !bgm.paused && !bgm.ended;
  const label = playing ? "关闭背景音乐" : "播放背景音乐";
  musicToggle.setAttribute("aria-pressed", String(playing));
  musicToggle.setAttribute("aria-label", label);
  musicToggle.title = label;
}

function applyMusic(key, autoplay = false) {
  const next = MUSIC_TRACKS[key] ? key : "fresh-start";
  if (currentMusic !== next) {
    bgm.pause();
    currentMusic = next;
    bgm.src = `./${next}.mp3?v=202701011759`;
    bgm.load();
    musicToggle.disabled = false;
  }
  if (autoplay) {
    musicWanted = true;
    playMusic();
  }
  syncMusicButton();
}

async function playMusic() {
  if (!musicWanted) return;
  try {
    bgm.volume = .26;
    await bgm.play();
  } catch {
    // Mobile browsers may require the first touch before playing audio.
  } finally {
    syncMusicButton();
  }
}

function pauseMusic() {
  bgm.pause();
  syncMusicButton();
}

function unlockMusic(event) {
  if (event.target.closest("#musicToggle")) return;
  if (musicWanted && bgm.paused) playMusic();
}

musicToggle.addEventListener("click", async () => {
  if (bgm.paused) {
    musicWanted = true;
    await playMusic();
    if (bgm.paused) showToast("音乐暂时无法播放，请再试一次");
  } else {
    musicWanted = false;
    pauseMusic();
  }
});

bgm.addEventListener("play", syncMusicButton);
bgm.addEventListener("pause", syncMusicButton);
bgm.addEventListener("error", () => {
  musicToggle.disabled = true;
  musicToggle.setAttribute("aria-label", "音乐暂时无法加载");
});
document.addEventListener("pointerdown", unlockMusic);
document.addEventListener("keydown", event => {
  if ((event.key === "Enter" || event.key === " ") && !event.target.closest("#musicToggle")) {
    unlockMusic(event);
  }
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    pauseMusic();
  } else if (musicWanted) {
    playMusic();
  }
});
window.addEventListener("pagehide", pauseMusic);

function saveDraft() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // The card still works when private browsing blocks local storage.
  }
}

function validData(data) {
  if (!data || typeof data !== "object") return null;
  return {
    name: typeof data.name === "string" ? data.name.slice(0, 12) : "",
    message: typeof data.message === "string" ? data.message.slice(0, 80) : DEFAULT_MESSAGE,
    theme: "red",
    sticker: STICKER_NAMES[data.sticker] ? data.sticker : "lantern",
    music: MUSIC_TRACKS[data.music] ? data.music : "fresh-start"
  };
}

function encodeCard(data) {
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function decodeCard(value) {
  try {
    const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
    return validData(JSON.parse(new TextDecoder().decode(bytes)));
  } catch {
    return null;
  }
}

function readInitialState() {
  let draft = null;
  try {
    draft = validData(JSON.parse(localStorage.getItem(STORAGE_KEY) || "null"));
  } catch {
    draft = null;
  }
  if (draft) state = draft;
  if (location.hash.startsWith("#card=")) {
    const shared = decodeCard(location.hash.slice(6));
    if (shared) {
      state = shared;
      receivedNote.hidden = false;
      receivedNote.textContent = `来自 ${state.name.trim() || "一位朋友"}，点文字即可改写。`;
    }
  }
}

function syncInputs() {
  nameInput.value = state.name;
  messageInput.value = state.message;
  document.getElementById("stickerSelect").value = state.sticker;
  document.getElementById("musicSelect").value = state.music;
  document.getElementById("inspirationSelect").value = "";
  applyMusic(state.music);
  clearErrors();
  render();
}

function clearIncomingCard() {
  receivedNote.hidden = true;
  document.getElementById("sharePanel").hidden = true;
  if (location.hash.startsWith("#card=")) {
    try {
      history.replaceState(null, "", `${location.pathname}${location.search}`);
    } catch {
      // Local file previews may not allow history updates.
    }
  }
}

function clearErrors() {
  for (const input of [nameInput, messageInput]) input.removeAttribute("aria-invalid");
  document.getElementById("nameError").textContent = "";
  document.getElementById("messageError").textContent = "";
}

function validate() {
  clearErrors();
  state.name = nameInput.value.trim();
  state.message = messageInput.value.trim();
  let firstInvalid = null;
  if (!state.name) {
    nameInput.setAttribute("aria-invalid", "true");
    document.getElementById("nameError").textContent = "请填写姓名";
    firstInvalid = nameInput;
  }
  if (!state.message) {
    messageInput.setAttribute("aria-invalid", "true");
    document.getElementById("messageError").textContent = "请填写祝福";
    firstInvalid ||= messageInput;
  }
  if (firstInvalid) {
    firstInvalid.focus();
    showToast("请填写姓名和祝福");
    return false;
  }
  syncInputs();
  saveDraft();
  return true;
}

function shareURL() {
  const payload = encodeCard({
    name: state.name,
    message: state.message,
    theme: "red",
    sticker: state.sticker,
    music: state.music
  });
  return `${location.href.split("#")[0]}#card=${payload}`;
}

async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const helper = document.createElement("textarea");
  helper.value = text;
  helper.setAttribute("readonly", "");
  helper.style.position = "fixed";
  helper.style.opacity = "0";
  document.body.appendChild(helper);
  helper.select();
  const copied = document.execCommand("copy");
  helper.remove();
  if (!copied) throw new Error("copy unavailable");
}

async function presentShareFallback(url) {
  const panel = document.getElementById("sharePanel");
  const input = document.getElementById("shareLink");
  input.value = url;
  panel.hidden = false;
  input.focus({ preventScroll: true });
  input.select();
  input.setSelectionRange(0, input.value.length);
  panel.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "nearest" });
  try {
    await copyText(url);
    showToast("链接已复制，去转发吧");
  } catch {
    showToast("请长按链接复制后转发");
  }
}

async function shareCard() {
  if (!validate()) return;
  document.getElementById("sharePanel").hidden = true;
  await presentShareFallback(shareURL());
}

async function saveCard() {
  if (!validate()) return;
  if (animationId) {
    cancelAnimationFrame(animationId);
    animationId = 0;
    particles = [];
  }
  const canvasFrame = document.getElementById("canvasFrame");
  canvasFrame.classList.add("exporting");
  drawBase(true);
  const saveButton = document.getElementById("saveButton");
  saveButton.disabled = true;
  try {
    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob(result => result ? resolve(result) : reject(new Error("image unavailable")), "image/png");
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const safeName = state.name.replace(/[\\/:*?"<>|]/g, "").trim() || "朋友";
    link.href = url;
    link.download = `2027新年贺卡-${safeName}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast("图片已生成");
  } catch {
    showToast("图片生成失败，请稍后重试");
  } finally {
    saveButton.disabled = false;
    canvasFrame.classList.remove("exporting");
    render();
  }
}

nameInput.addEventListener("input", () => {
  state.name = nameInput.value;
  clearIncomingCard();
  nameInput.removeAttribute("aria-invalid");
  document.getElementById("nameError").textContent = "";
  saveDraft();
  render();
});

messageInput.addEventListener("input", () => {
  state.message = messageInput.value;
  clearIncomingCard();
  messageInput.removeAttribute("aria-invalid");
  document.getElementById("messageError").textContent = "";
  saveDraft();
  render();
});

document.getElementById("stickerSelect").addEventListener("change", event => {
  state.sticker = STICKER_NAMES[event.target.value] ? event.target.value : "lantern";
  clearIncomingCard();
  saveDraft();
  render();
});

document.getElementById("musicSelect").addEventListener("change", event => {
  state.music = MUSIC_TRACKS[event.target.value] ? event.target.value : "fresh-start";
  clearIncomingCard();
  applyMusic(state.music, true);
  saveDraft();
});

document.getElementById("inspirationSelect").addEventListener("change", event => {
  if (!event.target.value) return;
  messageInput.value = event.target.value;
  state.message = event.target.value;
  event.target.value = "";
  clearIncomingCard();
  messageInput.removeAttribute("aria-invalid");
  document.getElementById("messageError").textContent = "";
  saveDraft();
  render();
  messageInput.focus();
});

form.addEventListener("submit", event => {
  event.preventDefault();
  saveCard();
});

document.getElementById("shareButton").addEventListener("click", shareCard);
document.getElementById("copyShareButton").addEventListener("click", async () => {
  const input = document.getElementById("shareLink");
  input.focus();
  input.select();
  input.setSelectionRange(0, input.value.length);
  try {
    await copyText(input.value);
    showToast("链接已复制，去转发吧");
  } catch {
    showToast("请长按链接复制后转发");
  }
});

document.getElementById("resetButton").addEventListener("click", () => {
  state = { name: "", message: DEFAULT_MESSAGE, theme: "red", sticker: "lantern", music: "fresh-start" };
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Reset still works without storage access.
  }
  clearIncomingCard();
  syncInputs();
  if (musicWanted) playMusic();
  document.getElementById("canvasFrame").scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "center" });
  showToast("已清空");
});

canvas.addEventListener("pointerdown", event => {
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) * canvas.width / rect.width;
  const y = (event.clientY - rect.top) * canvas.height / rect.height;
  launchFirework(x, y);
});

canvas.addEventListener("keydown", event => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    launchFirework(540 + (Math.random() - .5) * 360, 650 + (Math.random() - .5) * 300);
  }
});

readInitialState();
syncInputs();
playMusic();
if (document.fonts && document.fonts.ready) document.fonts.ready.then(render);
