---
name: draw
description: Draws how a feature of the current project really works, as a clickable algorithm flowchart in one HTML page. Clicking a step shows the real code with a plain-language meaning under every running line, and a table lists each error message, why it appears and what to do. Use when the user asks for a flow, flowchart, algorithm or step-by-step picture of code ("show the flow of X", "how does X work, draw it", "where does X get stuck", "X akışını çıkar", "akış diyagramı", "algoritmasını göster"), or wants to update such a page after the code changed.
argument-hint: "<what to draw, e.g. creating an order> | update <name>"
---

# Linetale: a flowchart that explains the code

Topic: `$ARGUMENTS`

You read the code and write `<name>.flow.json`. A script checks every quoted line against the source and builds the page. Never write the HTML yourself, and never work around a failed check: a failed check means the page would tell the reader something that is not true.

The project can be in any language and of any size. Use only what you find in the user's project; the examples in this skill are invented.

## 1. Choose the flow
- No topic given: find the main entry points (routes, screens, commands, jobs, message handlers), list up to eight in the user's words and ask which one to draw.
- A topic is given: find its entry point yourself. Ask only when two places fit equally well.
- One flow = one entry point to its result. Aim for 10-40 steps. When a called part is long or shared, make it its own flow in the same file and link it with `links`.
- Write the page in the language the user is writing in.

## 2. Follow the code
Start at the entry point and read every function on the way until the result is returned, saved or sent. Read the files; do not guess from names.
- Include what runs without being called in plain sight: middleware, validators, annotations or decorators, base classes, event handlers, database constraints.
- Follow each condition both ways. Note every place that stops the flow or shows a message, in the order the code reaches it.
- For each message find the text the user really sees: the string in the code, or the entry in the translation or resource file for the page's language.
- If something cannot be settled by reading (a value from a remote service, a plugin loaded at run time), say so in that step's `note`.

## 3. Write the flow file
Read `references/format.md` first. Every topic gets its own folder: save to `.flows/<name>/<name>.flow.json` in the project root (`<name>`: short, lower case, hyphens), with `"root": "../.."`. The page is written into the same folder; put nothing directly in `.flows/`. If `.flows/<name>/` already holds a different topic, choose another name; if it holds this one, update it.

Steps
- One step = one thing a person would say happens. Not one step per line, not one step per file.
- Name steps in everyday words: "Is there enough stock?", not "validateStock()". A decision is a question whose answers are its exits.
- The normal path goes down the main column. Errors, exceptions and short detours are `side` steps.

Explanations (`say`): this is what the page is for
- Explain every line that runs in the step, directly for that line. Group lines only when they do one thing together.
- Write for someone who does not program: what the line does and, when it matters, why. "Is the stock smaller than the quantity asked for?", not "Compares product.stock with quantity".
- One short sentence. Do not repeat the code, do not use jargon the reader would have to look up.

Problems
- `message`: exactly what the user sees; put `…` where a value is filled in. `why`: the cause. `fix`: what this person can do now, not what a developer should change.

## 4. Build and correct
```
node "${CLAUDE_SKILL_DIR}/scripts/build.mjs" .flows/<name>/<name>.flow.json
```
Needs Node.js 18 or later; if it is missing, say so and stop. The script prints all errors at once. For each one, open the source line again and correct the flow file, then run it again until the page is written.

Then read the notes it prints:
- "shown but not explained": if one of those lines runs in this flow, explain it in the right step. If it belongs to another path, show a smaller block or leave it.
- "message not checked": look for the text once more.

Last, go through the steps once from start to end against the code: right order, no missing condition, Yes and No not swapped. The script cannot check this.

## 5. Tell the user
Give the full path of the HTML file, which flows it holds and what could not be settled by reading. If you noticed a likely bug on the way, tell it separately as something read in the code, not tested; do not change the code. The page contains source code, so mention that before it is shared outside the team. Do not commit the files unless asked.

## Updating a page
For `update <name>`, or when the code has changed: run the script with `--check` on the existing flow file. An older flow file may still lie directly in `.flows/`; update it where it is, with its `"root": ".."`, and do not make a second copy. The script names every line that moved or changed, and every explanation whose code changed below it. Read those places again, correct them, look for new conditions in the changed functions, then build.
To mark the lines added in the current work with "+", set `diffBase` to the main branch (for example `origin/main`).
