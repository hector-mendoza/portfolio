---
name: empirical-research
description: Use when a new feature, idea, library, redesign or claim about this site comes up and it is not yet known whether it fits or works, before building it, or when asked whether something is worth doing.
---

# Empirical research

Finds out whether an idea holds up before anyone builds it. The result is an answer with evidence, not a feature.

1. **Restate the ask** in one sentence, as a claim that could turn out false: "Nine live pets keep the match at 60 frames per second."
2. **Check what already exists.** Search the code, `AGENTS.md`, and past commits and pull requests, closed ones too. Say if it was built, tried or removed before, and why.
3. **Compare it** with `design-principles.md` and `project-goals.md`. Name the principles it serves or strains and the checks it could break. If it goes against a confirmed principle, tell the user before going on.
4. **Run the smallest test that can fail.** Write down first which result would contradict the claim. Then measure on the real site or a throwaway copy outside the repository, and compare with how it is today.
5. **Report** one verdict and its evidence:
   - **Supports:** the test could have failed and didn't.
   - **Contradicts:** the result written down in step 4 happened.
   - **Inconclusive:** the test couldn't run, or its result fits both answers. Say what would settle it.

Give the command or steps, the numbers, and what was not checked. Cite only sources that were opened. An opinion, a matching principle or a test that couldn't fail is not support.
