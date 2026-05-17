const canvas = document.querySelector("#loveCanvas");
const scene = document.querySelector("#scene");
const decryptButton = document.querySelector("#decryptButton");
const replayButton = document.querySelector("#replayButton");
const loveSong = document.querySelector("#loveSong");

if (!canvas || !scene || !decryptButton || !replayButton || !loveSong) {
  throw new Error("Missing required scene elements in index.html");
}

const ctx = canvas.getContext("2d");

if (!ctx) {
  throw new Error("Canvas 2D context is not available");
}

const SETTINGS = {
  word: "i love you",
  name: "Alina",
  colors: ["#8f2233", "#a52b3f", "#bd344c", "#d14c55", "#7d1c2e"],
  nameMs: 2900,
  nameHoldMs: 2300,
  heartMs: 7100,
};

let width = 0;
let height = 0;
let dpr = 1;
let particles = [];
let startedAt = performance.now();
let heartStartedAt = null;
let animationFrame = 0;

function easeOutCubic(value) {
  return 1 - Math.pow(1 - value, 3);
}

function easeInOutCubic(value) {
  return value < 0.5 ? 4 * value * value * value : 1 - Math.pow(-2 * value + 2, 3) / 2;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function fadeInAudio(audio, targetVolume = 0.55, duration = 2500) {
  audio.volume = 0;
  const started = performance.now();

  function step(now) {
    const progress = clamp((now - started) / duration, 0, 1);
    audio.volume = targetVolume * progress;

    if (progress < 1) {
      requestAnimationFrame(step);
    }
  }

  requestAnimationFrame(step);
}

function lerp(start, end, amount) {
  return start + (end - start) * amount;
}

function heartCurvePoint(t) {
  const x = 16 * Math.sin(t) ** 3;
  const y =
    13 * Math.cos(t) -
    5 * Math.cos(2 * t) -
    2 * Math.cos(3 * t) -
    Math.cos(4 * t);

  return { x, y: -y };
}

function buildNamePoints(text, targetCount, isMobile) {
  const letters = text.toUpperCase().split("");
  const letterWidth = isMobile ? 56 : 92;
  const letterHeight = isMobile ? 92 : 142;
  const letterGap = isMobile ? 22 : 38;
  const step = isMobile ? 9 : 13;
  const gaps = letters.slice(0, -1).map((letter) => {
    if (letter === "L") return isMobile ? 12 : 20;
    return letterGap;
  });
  const totalWidth = letters.length * letterWidth + gaps.reduce((total, gap) => total + gap, 0);
  const startX = width / 2 - totalWidth / 2;
  const baselineY = height * (isMobile ? 0.45 : 0.46);
  const points = [];

  function addLine(x1, y1, x2, y2) {
    const distance = Math.hypot(x2 - x1, y2 - y1);
    const count = Math.max(2, Math.ceil(distance / step));

    for (let index = 0; index <= count; index += 1) {
      const progress = index / count;
      points.push({
        x: lerp(x1, x2, progress) + (Math.random() - 0.5) * 4,
        y: lerp(y1, y2, progress) + (Math.random() - 0.5) * 4,
      });
    }
  }

  let letterX = startX;
  letters.forEach((letter, index) => {
    const x = letterX;
    const top = baselineY - letterHeight / 2;
    const mid = baselineY;
    const bottom = baselineY + letterHeight / 2;
    const left = x;
    const right = x + letterWidth;
    const center = x + letterWidth / 2;

    if (letter === "A") {
      addLine(left, bottom, center, top);
      addLine(center, top, right, bottom);
      addLine(left + letterWidth * 0.24, mid + letterHeight * 0.08, right - letterWidth * 0.24, mid + letterHeight * 0.08);
    } else if (letter === "L") {
      addLine(left, top, left, bottom);
      addLine(left, bottom, right, bottom);
      addLine(left, bottom - step * 0.75, right, bottom - step * 0.75);
    } else if (letter === "I") {
      addLine(center, top, center, bottom);
      addLine(left + letterWidth * 0.2, top, right - letterWidth * 0.2, top);
      addLine(left + letterWidth * 0.2, bottom, right - letterWidth * 0.2, bottom);
    } else if (letter === "N") {
      addLine(left, bottom, left, top);
      addLine(left, top, right, bottom);
      addLine(right, bottom, right, top);
    }

    letterX += letterWidth + (gaps[index] || 0);
  });

  const maxNamePoints = Math.min(targetCount, isMobile ? 420 : 620);
  if (points.length <= maxNamePoints) return points;

  const selected = [];
  const stride = points.length / maxNamePoints;
  for (let index = 0; index < maxNamePoints; index += 1) {
    selected.push(points[Math.floor(index * stride)]);
  }

  return selected;
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = window.innerWidth;
  height = window.innerHeight;

  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  buildParticles();
}

function buildParticles() {
  const isMobile = width < 760;
  const scale = Math.min(width * 0.025, height * 0.019);
  const centerX = width / 2;
  const centerY = height * (isMobile ? 0.46 : 0.48);
  const points = [];
  const shells = isMobile
    ? [0.18, 0.29, 0.4, 0.51, 0.62, 0.73, 0.84, 0.95, 1.06]
    : [0.16, 0.25, 0.34, 0.43, 0.52, 0.61, 0.7, 0.79, 0.88, 0.97, 1.06];

  shells.forEach((shell, shellIndex) => {
    const count = Math.round((isMobile ? 20 : 28) + shell * (isMobile ? 42 : 62));
    const phase = shellIndex % 2 === 0 ? 0 : Math.PI / count;

    for (let index = 0; index < count; index += 1) {
      const t = (Math.PI * 2 * index) / count + phase;
      const point = heartCurvePoint(t);

      points.push({
        x: centerX + point.x * scale * shell,
        y: centerY + point.y * scale * shell,
        shell,
        shellIndex,
      });
    }
  });

  for (let index = 0; index < (isMobile ? 48 : 70); index += 1) {
    const t = Math.random() * Math.PI * 2;
    const point = heartCurvePoint(t);
    const shell = 0.08 + Math.random() * 0.18;

    points.push({
      x: centerX + point.x * scale * shell + (Math.random() - 0.5) * 18,
      y: centerY + point.y * scale * shell + (Math.random() - 0.5) * 24,
      shell,
      shellIndex: 0,
    });
  }

  const namePoints = buildNamePoints(SETTINGS.name, points.length, isMobile);

  particles = points.map((point, index) => {
    const angle = Math.atan2(point.y - centerY, point.x - centerX);
    const nameVisible = index < namePoints.length;
    const namePoint = nameVisible ? namePoints[index] : { x: centerX, y: centerY };
    const startShell = 0.08 + point.shell * 0.08;
    const nameDistanceFromCenter = Math.hypot(namePoint.x - centerX, namePoint.y - centerY);

    return {
      startX: centerX + (namePoint.x - centerX) * startShell + (Math.random() - 0.5) * 34,
      startY: centerY + (namePoint.y - centerY) * startShell + 58 + (Math.random() - 0.5) * 26,
      nameX: namePoint.x,
      nameY: namePoint.y,
      nameVisible,
      targetX: point.x,
      targetY: point.y,
      nameDelay: nameVisible ? nameDistanceFromCenter * 0.68 + Math.random() * 280 : 0,
      heartDelay: nameDistanceFromCenter * 0.58 + point.shell * 430 + Math.random() * 220,
      size: isMobile ? 7.6 + Math.random() * 2.2 : 9.4 + Math.random() * 3.2,
      nameSize: isMobile ? 8.4 + Math.random() * 1.3 : 10.4 + Math.random() * 1.8,
      color: SETTINGS.colors[index % SETTINGS.colors.length],
      alpha: 0.58 + Math.random() * 0.42,
      drift: Math.random() * Math.PI * 2,
    };
  });
}

function drawBackground(time) {
  ctx.clearRect(0, 0, width, height);

  const sequenceElapsed = heartStartedAt === null ? -1 : time - startedAt - heartStartedAt;
  const nameProgress = sequenceElapsed < 0 ? 0 : clamp(sequenceElapsed / SETTINGS.nameMs, 0, 1);
  const heartGlowProgress =
    sequenceElapsed < 0
      ? 0
      : clamp((sequenceElapsed - SETTINGS.nameMs - SETTINGS.nameHoldMs) / SETTINGS.heartMs, 0, 1);
  const glowProgress = Math.max(nameProgress * 0.25, heartGlowProgress);

  const glow = ctx.createRadialGradient(
    width / 2,
    height * 0.47,
    20,
    width / 2,
    height * 0.47,
    Math.min(width, height) * 0.56,
  );
  glow.addColorStop(0, `rgba(177, 30, 47, ${0.26 * glowProgress})`);
  glow.addColorStop(0.42, `rgba(125, 18, 34, ${0.15 * glowProgress})`);
  glow.addColorStop(1, "rgba(102, 15, 28, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.globalAlpha = 0.1;
  ctx.fillStyle = "#e1a5ae";
  for (let i = 0; i < 34; i += 1) {
    const x = (i * 97 + Math.sin(time / 1200 + i) * 18) % width;
    const y = (i * 53 + time / 38) % height;
    ctx.beginPath();
    ctx.arc(x, y, i % 4 === 0 ? 1.5 : 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawNameGuide(elapsed) {
  if (heartStartedAt === null) return;

  const sequenceElapsed = elapsed - heartStartedAt;
  const fadeIn = clamp(sequenceElapsed / 700, 0, 1);
  const fadeOut = clamp((sequenceElapsed - SETTINGS.nameMs - SETTINGS.nameHoldMs + 450) / 750, 0, 1);
  const opacity = fadeIn * (1 - fadeOut);

  if (opacity <= 0) return;

  const isMobile = width < 760;
  const fontSize = Math.min(width * (isMobile ? 0.24 : 0.2), isMobile ? 110 : 190);

  ctx.save();
  ctx.globalAlpha = opacity * 0.2;
  ctx.font = `700 ${fontSize}px Georgia, "Times New Roman", serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#d14c55";
  ctx.shadowColor = "rgba(209, 76, 85, 0.5)";
  ctx.shadowBlur = 14;
  ctx.fillText(SETTINGS.name, width / 2, height * (isMobile ? 0.43 : 0.45));
  ctx.restore();
}

function drawParticle(particle, elapsed) {
  if (heartStartedAt === null) return;

  const sequenceElapsed = elapsed - heartStartedAt;
  const nameLocal = clamp((sequenceElapsed - particle.nameDelay) / SETTINGS.nameMs, 0, 1);
  const heartLocal = clamp(
    (sequenceElapsed - SETTINGS.nameMs - SETTINGS.nameHoldMs - particle.heartDelay) /
      SETTINGS.heartMs,
    0,
    1,
  );

  if (nameLocal <= 0) return;

  const nameEase = easeOutCubic(nameLocal);
  const heartEase = easeInOutCubic(heartLocal);
  if (!particle.nameVisible && heartEase <= 0) return;

  const pulse = Math.sin(elapsed / 430 + particle.drift) * 2.2;
  const nameX = lerp(particle.startX, particle.nameX, nameEase);
  const nameY = lerp(particle.startY, particle.nameY, nameEase);
  const breathe = heartLocal >= 1 ? Math.sin(elapsed / 560) * 0.025 + 1 : 1;

  particle.x = lerp(nameX, particle.targetX, heartEase) + (1 - heartEase) * pulse;
  particle.y = lerp(nameY, particle.targetY, heartEase) + Math.sin(elapsed / 650 + particle.drift) * 1.2;

  const x = width / 2 + (particle.x - width / 2) * breathe;
  const y = height * 0.48 + (particle.y - height * 0.48) * breathe;
  const opacity = particle.alpha * (particle.nameVisible ? clamp(nameLocal * 1.8, 0, 1) : heartEase);
  const fontSize = lerp(particle.nameSize, particle.size, heartEase);

  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.font = `700 ${fontSize}px Arial, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(204, 39, 58, 0.82)";
  ctx.shadowBlur = lerp(6, 12, heartEase);
  ctx.fillStyle = particle.color;
  ctx.fillText(heartEase < 0.15 ? "love" : SETTINGS.word, x, y);
  ctx.restore();
}

function drawCenterSpark(elapsed) {
  if (heartStartedAt === null) return;

  const formationElapsed = elapsed - heartStartedAt;
  if (formationElapsed < -250) return;

  const local = clamp(formationElapsed / 1800, 0, 1);
  const pulse = 0.7 + Math.sin(elapsed / 80) * 0.16;

  ctx.save();
  ctx.globalAlpha = clamp(1 - local * 0.45, 0, 1) * pulse;
  ctx.fillStyle = "rgba(188, 34, 51, 0.2)";
  ctx.font = `${width < 760 ? 9 : 12}px Arial, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(215, 45, 64, 0.9)";
  ctx.shadowBlur = 30;
  for (let i = 0; i < 46; i += 1) {
    const x = width / 2 + Math.sin(elapsed / 90 + i * 1.7) * (9 + (i % 8) * 3.2);
    const y = height * 0.47 + Math.cos(elapsed / 110 + i) * (18 + (i % 6) * 7);
    ctx.fillText(SETTINGS.word, x, y);
  }
  ctx.restore();
}

function render(time) {
  const elapsed = time - startedAt;
  drawBackground(time);
  particles.forEach((particle) => drawParticle(particle, elapsed));
  animationFrame = requestAnimationFrame(render);
}

function restart() {
  window.location.reload();
}

function launchHeart() {
  if (heartStartedAt !== null) return;

  heartStartedAt = performance.now() - startedAt;
  decryptButton.disabled = true;
  scene.classList.add("launched");

  loveSong.currentTime = 0;
  loveSong.play()
    .then(() => {
      fadeInAudio(loveSong, 0.55, 3200);
    })
    .catch(() => {
      console.log("Audio playback was blocked by the browser");
    });

  buildParticles();
}

window.addEventListener("resize", resize, { passive: true });
window.addEventListener("orientationchange", resize, { passive: true });
decryptButton.addEventListener("click", launchHeart);
replayButton.addEventListener("click", restart);

resize();
cancelAnimationFrame(animationFrame);
animationFrame = requestAnimationFrame(render);
