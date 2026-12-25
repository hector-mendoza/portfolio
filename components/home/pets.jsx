import { animate, clamp, isCalm } from "@/components/stage/motion";
import styles from "./pets.module.css";

/** The nine characters of Orbit. Each has a picture sheet and its shape in public/pets/, see scripts/draw-pets.mjs. */
export const PETS = [
  { id: "planet", name: "Moony" },
  { id: "cat", name: "Loaf" },
  { id: "ghost", name: "Boo" },
  { id: "spark", name: "Spark" },
  { id: "cubee", name: "Cubee" },
  { id: "cloudee", name: "Cloudee" },
  { id: "clover", name: "Clover" },
  { id: "bloub", name: "Ink" },
  { id: "gloop", name: "Jelly" },
];

/** The columns of a sheet: directions from left to right in the first two rows, faces in the last. */
const DIRECTIONS = 9;
const FACES = ["happy", "surprised", "sad", "asleep"];

/** `face` is the one it starts with. Without one it looks straight ahead. */
export function Pet({ id, face, className = "", ...props }) {
  const place = face ? { "--column": FACES.indexOf(face), "--row": 2 } : undefined;
  return (
    <span aria-hidden="true" data-pet={id} className={`${styles.pet} ${className}`} {...props}>
      <img src={`/pets/${id}.svg`} alt="" width={3060} height={1020} loading="lazy" draggable={false} style={place} />
    </span>
  );
}

/** Pets that look the same way and react together. `box` is the element around them that `lookAt` measures from. */
export class Crowd {
  constructor(box) {
    this.box = box;
    this.pets = [...box.querySelectorAll("[data-pet]")].map((element) => ({ element, sheet: element.firstElementChild, face: null }));
  }

  turn(pet, column, row) {
    if (pet.column === column && pet.row === row) return;
    Object.assign(pet, { column, row });
    pet.sheet.style.setProperty("--column", column);
    pet.sheet.style.setProperty("--row", row);
  }

  /** Every head turns to a point in pixels from the top left of `box`. Pets that are making a face keep it. */
  lookAt(x, y) {
    const reach = this.box.offsetWidth * 0.36;
    const places = this.pets.map(({ element }) => {
      const { offsetParent, offsetLeft, offsetTop, offsetWidth } = element;
      const inner = offsetParent === this.box ? { x: 0, y: 0 } : { x: offsetParent.offsetLeft, y: offsetParent.offsetTop };
      return { x: inner.x + offsetLeft + offsetWidth / 2, y: inner.y + offsetTop + offsetWidth / 2 };
    });
    this.pets.forEach((pet, index) => {
      if (pet.face) return;
      const side = clamp((x - places[index].x) / reach, -1, 1);
      this.turn(pet, Math.round(((side + 1) / 2) * (DIRECTIONS - 1)), y < places[index].y ? 0 : 1);
      pet.element.style.rotate = isCalm() ? "" : `${side * 7}deg`;
    });
  }

  /** Makes one of FACES, or null to look around again. */
  make(face, pets = this.pets) {
    for (const pet of pets) {
      pet.face = face;
      if (!face) continue;
      this.turn(pet, FACES.indexOf(face), 2);
      pet.element.style.rotate = "";
    }
  }

  /** They jump one after the other, `times` times. */
  jump(pets = this.pets, { times = 1, height = 34, apart = 45 } = {}) {
    pets.forEach(({ element }, index) => {
      animate(
        element,
        {
          transform: ["none", "scale(1.1, .86)", `translateY(-${height}%) scale(.95, 1.07)`, "scale(1.08, .9)", "none"],
          easing: ["ease-out", "cubic-bezier(.2,.7,.4,1)", "cubic-bezier(.6,0,.8,.4)", "ease-out", "linear"],
        },
        { duration: 520, delay: index * apart, iterations: times },
      );
    });
  }
}
