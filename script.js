const canvas = document.querySelector("#loveCanvas");
const scene = document.querySelector("#scene");
const decryptButton = document.querySelector("#decryptButton");
const replayButton = document.querySelector("#replayButton");

if (!canvas || !scene || !decryptButton || !replayButton) {
  throw new Error("Missing required scene elements in index.html");
}

const ctx = canvas.getContext("2d");

if (!ctx) {
  throw new Error("Canvas 2D context is not available");
}

const SETTINGS = {
  word: "i love you",
  colors: ["#8f2233", "#a52b3f", "#bd344c", "#d14c55", "#7d1c2e"],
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

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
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

  particles = points.map((point, index) => {
    const angle = Math.atan2(point.y - centerY, point.x - centerX);
    const burst = 10 + Math.random() * 42;
    const band = Math.round((Math.random() - 0.5) * 5) * (isMobile ? 12 : 15);
    const centerNoiseX = (Math.random() - 0.5) * width * 0.18;
    const centerNoiseY = band + (Math.random() - 0.5) * height * 0.08;
    const startShell = Math.max(0.06, point.shell * 0.22);

    return {
      startX: centerX + (point.x - centerX) * startShell + Math.cos(angle) * burst + centerNoiseX,
      startY: centerY + (point.y - centerY) * startShell + Math.sin(angle) * burst + centerNoiseY,
      targetX: point.x,
      targetY: point.y,
      delay: point.shellIndex * 300 + point.shell * 560 + Math.random() * 360,
      duration: 1700 + point.shell * 1400 + Math.random() * 820,
      size: isMobile ? 7.6 + Math.random() * 2.2 : 9.4 + Math.random() * 3.2,
      color: SETTINGS.colors[index % SETTINGS.colors.length],
      alpha: 0.58 + Math.random() * 0.42,
      drift: Math.random() * Math.PI * 2,
    };
  });
}

function drawBackground(time) {
  ctx.clearRect(0, 0, width, height);

  const heartGlowProgress =
    heartStartedAt === null ? 0 : clamp((time - startedAt - heartStartedAt) / 3200, 0, 1);

  const glow = ctx.createRadialGradient(
    width / 2,
    height * 0.47,
    20,
    width / 2,
    height * 0.47,
    Math.min(width, height) * 0.56,
  );
  glow.addColorStop(0, `rgba(177, 30, 47, ${0.26 * heartGlowProgress})`);
  glow.addColorStop(0.42, `rgba(125, 18, 34, ${0.15 * heartGlowProgress})`);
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

function drawParticle(particle, elapsed) {
  if (heartStartedAt === null) return;

  const formationElapsed = elapsed - heartStartedAt;
  if (formationElapsed < particle.delay) return;

  const local = clamp((formationElapsed - particle.delay) / particle.duration, 0, 1);
  const eased = easeOutCubic(local);
  const pulse = Math.sin(elapsed / 430 + particle.drift) * 2.2;
  const breathe = local >= 1 ? Math.sin(elapsed / 560) * 0.025 + 1 : 1;

  particle.x =
    particle.startX + (particle.targetX - particle.startX) * eased + (1 - local) * pulse * 12;
  particle.y =
    particle.startY + (particle.targetY - particle.startY) * eased + Math.sin(elapsed / 650 + particle.drift) * 1.2;

  const x = width / 2 + (particle.x - width / 2) * breathe;
  const y = height * 0.48 + (particle.y - height * 0.48) * breathe;
  const opacity = particle.alpha * clamp(local * 1.8, 0, 1);

  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.font = `700 ${particle.size}px Arial, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(204, 39, 58, 0.82)";
  ctx.shadowBlur = 12;
  ctx.fillStyle = particle.color;
  ctx.fillText(SETTINGS.word, x, y);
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
  drawCenterSpark(elapsed);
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
  buildParticles();
}

window.addEventListener("resize", resize, { passive: true });
window.addEventListener("orientationchange", resize, { passive: true });
decryptButton.addEventListener("click", launchHeart);
replayButton.addEventListener("click", restart);

resize();
cancelAnimationFrame(animationFrame);
animationFrame = requestAnimationFrame(render);
