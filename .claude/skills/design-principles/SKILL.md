---
name: design-principles
description: Use when choosing between two reasonable options for this site's design, content, motion or code structure, when judging whether a feature or change fits the site, or when someone asks to add, change or drop a design principle.
---

# Design principles

The principles are in `design-principles.md` at the root of the repository. They settle choices where both options are defensible. Facts, bugs and rules in `AGENTS.md` don't need them.

1. **Read** `design-principles.md`, including the status of each principle.
2. **Pick** the ones that bear on this decision, usually one to three. If none fits, say so and decide on other grounds.
3. **Apply** them and name the tradeoff: "Principle 3 over principle 2: we lose X to keep Y." If two of them pull apart, say which one wins here and why.
4. **Say how firm they are.** A `confirmed` principle decides. A `proposed` one is a suggestion, so tell the user the choice rests on it.
5. **Propose a revision** when a principle gives the wrong answer or a decision contradicts it. Show the current text, the new text and the evidence, then wait for the user. Never edit a confirmed principle, or mark one confirmed, without the user's yes.

A new principle needs a source that exists: a merged pull request, a commit, a file, or something the user said. It is added as `proposed`.
