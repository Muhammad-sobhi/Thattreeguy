// The film on the home page, scene by scene. The page height and the menu links are worked out from
// this list, so scenes can be made longer or shorter here without changing anything else.
//
// len: scroll length (100 = one screen height)
// seq: numbered frames that follow the scroll (n desktop, np phone); h0/h1: how long the first and last frame hold
// vid: a clip that plays while its scene is on screen (once: plays one time and holds the last frame)
// pic: a still picture, and the poster while a clip loads
// out: how the scene leaves. cut = invisible join, zoom = flying cut towards the point `at`
// service + jump: the service shown here, and how far into the scene its menu link lands
export const SCENES = [
  { seq: "up", n: 40, np: 17, len: 300, h0: 0.13, h1: 0, out: "cut", air: "dust" },
  { vid: "climb", len: 130, out: "cut", air: "dust", service: "removal", jump: 40 },
  { seq: "out", n: 34, np: 15, len: 240, h0: 0, h1: 0.12, out: "cut", air: "dust" },
  { seq: "down", n: 41, np: 21, len: 400, h0: 0, h1: 0.12, out: "cut", air: "dust" },
  { seq: "clean", n: 33, np: 14, len: 250, h0: 0, h1: 0.14, out: "zoom", at: [0.8, 0.82], air: "dust" },
  { vid: "chips", len: 120, out: "zoom", at: [0.4, 0.72], air: "dust" },
  { vid: "prune", pic: "prune", len: 160, out: "zoom", at: [0.45, 0.66], air: "dust", service: "prune", jump: 22 },
  { vid: "hedge", pic: "hedge", len: 160, out: "zoom", at: [0.4, 0.52], air: "dust", service: "hedge", jump: 22 },
  { vid: "stump", once: true, pic: "stump", len: 160, out: "zoom", at: [0.42, 0.55], air: "dust", service: "stump", jump: 22 },
  { vid: "storm", once: true, pic: "storm", len: 170, out: "zoom", at: [0.5, 0.55], air: "snow", service: "storm", jump: 22 },
  { pic: "health", x: 0.6, len: 160, out: "zoom", at: [0.56, 0.72], air: "dust", service: "health", jump: 22 },
  { vid: "lot", pic: "lot", len: 110, air: "dust", service: "lot", jump: 30 },
]

// [scene, how far into it, which text block of film.js to show]. -1: no words while the camera flies
export const WORDS = [
  [0, 0, 0], [0, 0.24, -1],
  [0, 0.85, 1], [2, 0.2, -1],
  [2, 0.62, 2], [3, 0.3, 3], [3, 0.7, 4], [4, 0.2, -1],
  [4, 0.6, 5], [5, 0.72, 6], [6, 0.78, 7], [7, 0.78, 8], [8, 0.78, 9], [9, 0.8, 10], [10, 0.78, 11],
]

export const sceneStart = (index) => SCENES.slice(0, index).reduce((sum, scene) => sum + scene.len, 0)

export const FILM_LENGTH = sceneStart(SCENES.length)

/** Where the menu link of a service lands, in vh from the top of the film. */
export const serviceStop = (key) => {
  const index = SCENES.findIndex((scene) => scene.service === key)
  return sceneStart(index) + SCENES[index].jump
}
