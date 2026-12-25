import { FACES } from "./pets";
import styles from "./pet.module.css";

/** `face` is the one it starts with. Without one it looks straight ahead. */
export default function Pet({ id, face, className = "", ...props }) {
  const place = face ? { "--column": FACES.indexOf(face), "--row": 2 } : undefined;
  return (
    <span aria-hidden="true" data-pet={id} className={`${styles.pet} ${className}`} {...props}>
      <img src={`/pets/${id}.svg`} alt="" width={3060} height={1020} loading="lazy" draggable={false} style={place} />
    </span>
  );
}
