const WORDS = ["None", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"];

/** Small numbers as a word, capitalized: "Four". Larger ones as digits. */
export function inWords(number) {
  return WORDS[number] ?? String(number);
}
