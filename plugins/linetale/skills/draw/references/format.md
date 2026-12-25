# The flow file

```jsonc
{
  "lang": "en",                 // page language: "en" and "tr" are built in
  "root": "../..",              // project root, relative to this file
  "roots": { "api": "../../../api" }, // optional other repositories; then write files as "api:src/x.py"
  "diffBase": "origin/main",    // optional: marks lines changed since this commit or branch with "+"
  "title": "How is an order created?",
  "intro": "Follow the flow from top to bottom. Click a step to see its code and what each line says.",
  "labels": { },                // needed for other languages, see below
  "flows": [ {
    "id": "order",
    "title": "Creating an order",
    "note": "One sentence the reader should know first. Optional.",
    "steps": [
      { "id": "o1", "kind": "start", "text": "Start" },
      { "id": "o2", "kind": "decision", "text": "Is there enough stock?",
        "note": "Optional. Only what the lines below do not say.",
        "code": [ {
          "file": "src/orders.js", "name": "createOrder", "from": 6, "to": 34,
          "say": [ { "line": 20, "code": "if (product.stock < quantity) {",
                     "text": "Is the stock smaller than the quantity asked for?" } ]
        } ] },
      { "id": "o3", "kind": "error", "side": true, "text": "Error: not enough stock",
        "code": [ { "file": "src/orders.js", "name": "createOrder", "from": 6, "to": 34,
          "say": [ { "line": 21, "code": "throw new Error(`Only ${product.stock} left in stock.`);",
                     "text": "Stop here and show how many are left." } ] } ],
        "problems": [ {
          "message": "Only … left in stock.",
          "why": "More items were asked for than there are.",
          "fix": "Lower the quantity or wait for new stock.",
          "source": { "file": "src/orders.js", "text": "Only ${product.stock} left in stock." }
        } ] },
      { "id": "o4", "kind": "end", "text": "End" }
    ],
    "edges": [ ["o1","o2"], ["o2","o4","Yes"], ["o2","o3","No"], ["o3","o4"] ]
  } ]
}
```

## Steps
| `kind` | Shape | Use for |
|---|---|---|
| `start`, `end` | rounded | the first and the last step, once each |
| `io` | parallelogram | what comes in, what goes out |
| `process` | rectangle | a calculation or preparation |
| `call` | double-sided rectangle | another function or system doing a whole job |
| `decision` | diamond | a condition |
| `store` | cylinder | saving, changing or deleting data |
| `error` | red parallelogram | the flow stops with a message; needs `problems` |

- `id`: letters and digits, different in the whole file.
- `text`: at most two lines in the shape. About 40 characters in a diamond, 55 in the others, 16 in start and end. Different for every step of a flow.
- `side: true` puts the step in the right column, beside the main step written before it. `beside: "<id>"` puts it beside another earlier main step. One side step per main step.
- `noCode: "<reason>"` instead of `code`, for something that happens outside the project.
- `links`: flow ids in this file, or `{ "title": "...", "href": "../other/other.html#f-<flow id>" }` for a page in another folder of `.flows/`.
- `problems` may also be on a decision or process, for example when messages are collected and shown together.

## Code blocks
- `from`-`to` is the part shown, normally the whole function. Choose a smaller block for a very long one.
- `say` lists the lines that run in this step. `line` is the line number, `code` the text of that line (spaces do not matter; a long line may be cut with `…`). Add `"to": <line>` when one sentence covers several lines; `code` is then the first of them.
- Several blocks are allowed: first the calling lines, then the called function.
- Lines that look like a password, key or token are refused. Show a block without them.

## Problems
- `source.text` is copied from the file as it is written there, placeholders included. The fixed parts must appear in `message`.
- When a framework or remote system makes the message, write `"unverified": "<who makes it>"` instead of `source`.

## Edges
`[from, to]` or `[from, to, label]`. A decision has two or more exits with different labels (up to 12 characters); every other step has one exit without a label. Every step must be reachable and must reach the end. An error normally goes to the end. An edge may go back up for a loop.

## Labels for other languages
Copy the keys of `en` in `scripts/labels.mjs` into `labels` and translate the values; `{n}` is a number.
