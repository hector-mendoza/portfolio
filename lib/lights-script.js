export const LIGHTS_KEY = "lights";

/** Runs in <head> before the first paint, so a visitor who turned the lights off never sees a white flash. */
export const LIGHTS_SCRIPT = `try{if(localStorage.getItem("${LIGHTS_KEY}")==="off")document.documentElement.dataset.lights="off"}catch(e){}`;
