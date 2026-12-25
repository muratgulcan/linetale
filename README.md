# Linetale

[![tests](https://github.com/muratgulcan/linetale/actions/workflows/test.yml/badge.svg)](https://github.com/muratgulcan/linetale/actions/workflows/test.yml) · [Türkçe](README.tr.md)

**Flowcharts of your code that anyone on the team can read. Every quoted line is checked against your source.**

**[Open the live demo](https://muratgulcan.github.io/linetale/)** · [Install](#install) · [What is checked](#what-is-checked)

A Claude Code plugin that draws how a part of **your own project** works, as a clickable flowchart, and tells you **what every running line says in plain language**. If a quoted line or error message does not match your code, no page is written.

It is written for the people around the code as much as for developers: support, testers, analysts, new team members.

<a href="https://muratgulcan.github.io/linetale/"><img src="docs/demo.gif" alt="A tour of the live demo: clicking a step shows its code with the meaning of the running line below it; the error table lists causes, what to do and a button that jumps to the step"></a>

## What you get
One HTML file that opens in any browser, with nothing to install and nothing loaded from the internet:

- **A real algorithm flowchart**: parallelograms for input and output, diamonds for decisions, cylinders for saved data, red shapes where the flow stops.
- **The code behind each step.** Click a step: the lines that run are highlighted, and the meaning of each one is written right below it.
- **"Where does it stop, and what to do?"** Every error message in the flow with its cause, what the user can do, and a button to the step.
- **Search** by error message, class, function or field name.
- **Linked flows**, and an optional "+" on lines changed in the current work.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/problems-dark.png">
  <img src="docs/problems-light.png" alt="Table of error messages with the cause, what to do and a button to the step">
</picture>

The pictures show the [live demo](https://muratgulcan.github.io/linetale/), built from `examples/shop`. The shop in it is invented.

## Install
You need Claude Code and Node.js 18 or later.

```
/plugin marketplace add muratgulcan/linetale
/plugin install linetale@linetale
```

To try it from a local copy: `claude --plugin-dir <path>/plugins/linetale`

## Use
Open Claude Code in your project and ask in your own words, or use the command:

```
/linetale:draw creating an order
/linetale:draw update order
```

Each topic gets its own folder in your project: the page and its flow file are written to `.flows/<name>/`, for example `.flows/order/order.html`. Any programming language works. Pages come in the language you write in; English and Turkish texts are built in, Claude translates the rest.

## What is checked
Claude reads the code and writes a flow file; a script then compares it with your source. No page is written when

- a quoted line is not on that line of the file,
- an error message does not match the text in the code or the resource file,
- a decision has a missing exit, or a step cannot be reached or never ends,
- a file is outside the project, or a shown line looks like a password or key.

When the code changes, `update` names the lines that moved and the explanations to read again.

## What is not checked
The script cannot judge whether an explanation is right or whether a condition was overlooked. Claude is told to check both, but it reads the code without running it, so have important pages read by someone who knows the code.

## Before you share a page
**The page contains parts of your source code.** Share it only with people who may see that code.

## Develop
```
node --test tests/build.test.mjs
node scripts/demo.mjs   # rebuild the live demo after the example page changes
claude plugin validate plugins/linetale
```

## License
[MIT](LICENSE)
