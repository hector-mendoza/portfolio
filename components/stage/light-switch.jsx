"use client";

import { useStage } from "./stage-context";
import { toggleLights, useLightsOff } from "./lights";
import styles from "./light-switch.module.css";

export default function LightSwitch() {
  const { cursor } = useStage();
  const off = useLightsOff();

  function flip(event) {
    cursor.giveWay("Fine, you do it.");
    toggleLights(event.currentTarget);
  }

  return (
    <button type="button" role="switch" aria-checked={off} aria-label="Lights off" className={styles.switch} data-switch="" onClick={flip}>
      <span className={styles.knob} />
    </button>
  );
}
