---
name: project-goals
description: Use when about to call a change to this site done, fixed or ready to merge, when asked whether the site or one of its parts is working well, or when deciding what success means for new work here.
---

# Project goals

The goals and their checks are in `project-goals.md` at the root of the repository. Each check has a short name, such as `W2` or `B1`.

1. **Read** `project-goals.md`: the whole-project section, and the section of every part the change touches. Code in `components/stage/` or `lib/` touches every page that uses it.
2. **Run** those checks as written, on a production build of the current code. Results from before the last edit don't count.
3. **Look into each failure.** Find out whether the change caused it or it was there before. Fix it if it belongs to the work, and report it if it doesn't.
4. **Report** all of them in three groups, by name:
   - **Passed**, with the number or output seen.
   - **Failed**, with what was expected, what happened, and since when if known.
   - **Could not be measured**, with the reason.
5. **Call the work done** only when nothing it touches is failing. Otherwise say what is left.

If a check is wrong or out of date, propose new wording and wait for the user. Don't loosen a check to make it pass. Mention when a goal is still `proposed`.
