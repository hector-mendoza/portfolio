import { boxIn, isCalm } from "@/components/stage/motion";

const HIGHLIGHT = "read-along";
const BLOCKS = "p, li, h2, h3, h4, blockquote, pre";

/** Every word under `root` with its place in the text and the moment its turn is over, in milliseconds. */
export function scheduleWords(root, seconds) {
  const words = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    for (const { 0: text, index } of node.data.matchAll(/\S+/g)) {
      if (!/[\p{L}\p{N}]/u.test(text)) continue;
      words.push({
        node,
        start: index,
        end: index + text.length,
        block: node.parentElement.closest(BLOCKS),
        // Long words take longer, and so does the breath after a sentence.
        weight: text.length + 3 + (/[.?!:]$/.test(text) ? 7 : 0),
      });
    }
  }
  const total = words.reduce((sum, { weight }) => sum + weight, 0);
  let clock = 0;
  for (const word of words) {
    word.from = clock;
    clock += (word.weight / total) * seconds * 1000;
    word.until = clock;
  }
  return words;
}

/** The cursor runs a marker over the text at reading speed, and scrolls along. */
export async function readAlong(cursor, page, root, seconds) {
  const words = scheduleWords(root, seconds);
  if (!words.length) return;

  const marked = document.createRange();
  // Browsers without the highlight API get the cursor alone.
  const highlights = window.Highlight && CSS.highlights;
  highlights?.set(HIGHLIGHT, new Highlight(marked));

  const place = document.createRange();
  const boxOf = ({ node, start, end }) => {
    place.setStart(node, start);
    place.setEnd(node, end);
    return boxIn(page, place);
  };
  let scrolledAt = 0;
  const keepInView = (y) => {
    const onScreen = y + page.getBoundingClientRect().top;
    const now = performance.now();
    if ((onScreen > 130 && onScreen < window.innerHeight * 0.68) || now - scrolledAt < 800) return;
    scrolledAt = now;
    window.scrollTo({ top: window.scrollY + onScreen - window.innerHeight * 0.36, behavior: isCalm() ? "instant" : "smooth" });
  };

  try {
    const first = boxOf(words[0]);
    keepInView(first.y);
    await cursor.move(first.x, first.y + first.h);

    let index = 0;
    let blockStart = words[0];
    let box = first;
    let before = 0;
    const lastOfBlock = (word) => words.findLast(({ block }) => block === word.block);
    await cursor.follow((passed) => {
      let moved = passed === 0;
      while (index < words.length && passed >= words[index].until) {
        index++;
        moved = true;
      }
      if (index === words.length) return false;
      const word = words[index];
      if (word.block !== blockStart.block) blockStart = word;
      if (moved) {
        box = boxOf(word);
        keepInView(box.y);
      }
      marked.setStart(blockStart.node, blockStart.start);

      if (isCalm()) {
        // One paragraph at a time, without the running along.
        const last = lastOfBlock(word);
        marked.setEnd(last.node, last.end);
        const start = boxOf(blockStart);
        cursor.place(start.x - 14, start.y + start.h);
        return true;
      }
      const part = (passed - word.from) / (word.until - word.from);
      marked.setEnd(word.node, word.start + Math.ceil(part * (word.end - word.start)));
      const { x, y } = cursor.position;
      const glide = 1 - 0.72 ** ((passed - before) / (1000 / 60));
      before = passed;
      cursor.place(x + (box.x + box.w * part - x) * glide, y + (box.y + box.h - 2 - y) * glide);
      return true;
    });
    await cursor.wait(500);
  } finally {
    highlights?.delete(HIGHLIGHT);
  }
}
