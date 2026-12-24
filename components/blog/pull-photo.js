import { boxIn, clamp } from "@/components/stage/motion";

/** How far below the photo's edge the cursor holds it. */
const GRIP = 26;
const PEEK = 0.16;
const HEIGHT = 0.76;

/** The cursor takes the photo out of a raised folder and holds it up. It drops back when `dropPhotos` is called. */
export async function pullPhoto(cursor, folder) {
  const photo = folder.querySelector("[data-photo]");
  const at = boxIn(folder.closest("[data-stage]"), folder);
  if (!photo) return cursor.move(at.x + at.w * 0.6, at.y + 10);

  const x = at.x + photo.offsetLeft + photo.offsetWidth - 16;
  const top = at.y + photo.offsetTop + GRIP;
  const travel = photo.offsetHeight * HEIGHT;
  await cursor.move(x, top - PEEK * travel, null, 1.7);
  photo.dataset.held = "";
  await cursor.move(x, top - travel, (_, y) => photo.style.setProperty("--pull", (top - y) / travel), 1.15);
}

/** Lets go of every photo except the one in `keep`. */
export function dropPhotos(root, keep) {
  for (const photo of root.querySelectorAll("[data-photo][data-held]")) {
    if (keep?.contains(photo)) continue;
    delete photo.dataset.held;
    photo.style.removeProperty("--pull");
  }
}

/** Tells the page transition how much of the folder and its photo is hidden, so that nothing pops up as it starts. */
export function measureFolder(folder) {
  const { style } = document.documentElement;
  const box = folder.getBoundingClientRect();
  const face = folder.querySelector("[data-face]").getBoundingClientRect();
  const photo = folder.querySelector("[data-photo]")?.getBoundingClientRect();
  const hidden = (edge, { bottom, height }) => `${clamp((bottom - edge) / height, 0, 1) * 100}%`;
  style.setProperty("--covered", hidden(box.bottom, face));
  if (photo) style.setProperty("--tucked", hidden(face.top, photo));
}
