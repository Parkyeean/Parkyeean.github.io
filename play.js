const gameScreen = document.querySelector(".game-screen");
const character = gameScreen.querySelector(".scene-image--character");

let position = 15;
const step = 1.5;

document.addEventListener("keydown", (event) => {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  event.preventDefault();

  const direction = event.key === "ArrowRight" ? 1 : -1;
  const characterWidth = character.getBoundingClientRect().width;
  const screenWidth = gameScreen.clientWidth;
  if (screenWidth === 0) return;

  const rightEdge = Math.max(0, 100 - (characterWidth / screenWidth) * 100);
  position = Math.min(rightEdge, Math.max(0, position + direction * step));

  character.style.setProperty("--left", `${position}%`);
  character.style.transform = `scaleX(${direction})`;
});
