---
name: mutation-test
description: Checks whether the unit tests really catch bugs, by having a tester who sees only a raw function break it on purpose. Use when the user asks for mutation testing, asks "are the tests good enough" or "would the tests catch this", or after changing logic in src/ or scripts/.
argument-hint: "[file or function, default: the riskiest logic]"
---

# Mutation testing

A tester who knows the tests avoids their blind spots or aims at them. So the person who picks the changes sees **one raw function and nothing else**. A change that breaks no test is a hole in the tests, or no change at all. Find out which.

## 1. Choose functions

Take what the user named. Otherwise choose exported functions with real decisions, in this order: `src/engine/`, `src/storage/`, `src/content/`, `scripts/lib/`. Skip constants, types and plain markup. For a routine run, 5 to 10 functions is plenty.

## 2. Get blind mutations

Start one new subagent per function, up to 5 at a time. Use a type that does not load CLAUDE.md, such as `Explore`. Never use a fork, it knows everything you know. Do not name the file, project or tests in the prompt or in the agent's description. Give the function's text unchanged, with its own comments, and nothing around it:

> Below is one function. Work only from this text: do not use any tools, and do not look for the code, its project or its tests.
>
> Choose 5 to 8 small changes, each on its own, that should make this function behave wrongly for some realistic input. Think like a developer making a believable slip: boundaries, inverted or dropped conditions, wrong order, a missing case, a wrong default, a skipped step. It must still compile. Leave out changes that can never alter the result, and do not change comments, names or types.
>
> Answer with only a JSON array of `{"find", "replace", "rationale"}`. `find` is copied exactly from the function, whitespace included, and appears once in it. `rationale` names an input and what goes wrong with it.
>
> ```ts
> <function text>
> ```

**Large runs (about 10 functions or more):** one blind agent can take them all. Put the raw functions in one text file outside the repo, labelled only `F1`, `F2` and so on. Allow the agent to read that file and nothing else, and ask for a `function` label in each answer. Keep the label-to-file list to yourself. For very many functions, split the file between a few agents.

If you cannot start subagents, tell the user that the result will not be blind before you choose changes yourself.

## 3. Build the input file

Save to `.mutants/mutations.json` (create the folder, git ignores it). Copy the tester's changes as they are. Do not drop or soften one because you expect it to survive.

```
[{ "id": "streak-1", "file": "src/engine/streak.ts", "find": "...", "replace": "...", "rationale": "..." }]
```

`file` is a path from the repo root, only `.ts` or `.tsx` in `src/` or `scripts/`, no tests. `id` is unique. `find` must appear exactly once in the *file*, so include more surrounding code where needed, and the same code in `replace`. Simplest: use the whole original function as `find` and the whole changed function as `replace`. The current format is defined by `mutationSchema` in `scripts/lib/mutation.ts`.

## 4. Run

```
npm run mutate -- .mutants/mutations.json
```

In PowerShell use `npm.cmd`. Tests must pass first. It works on copies, so your files are not changed. Run it in the background if there are many mutations. Details go to `.mutants/results.json`. It exits with 1 when anything survived, was invalid or stayed unclear, which is a result and not a crash.

| Status | Do this |
|---|---|
| `killed` | Nothing. A test failed, or a test file no longer loads while it does with the unchanged code |
| `timeout` | It ran out of time twice, the second time alone with a longer limit. It counts as noticed, but check the changed code: can it really loop forever? If not, a test is just slow and proves nothing. Fix or speed up that test and run the mutation again |
| `survived` | Step 5 |
| `invalid` | The text did not match once, or it does not compile. Correct `find` and run again, or count it as unusable |
| `unclear` | No test failed, but the run did, twice, the second time alone. Mostly a PC without memory. It says nothing about the tests: never count it as killed. Close other programs and run it again with `--concurrency 1` |

## 5. Deal with each survivor

First decide which it is:

- **A missing test.** Write a test that describes the correct behaviour for the input in the rationale, in the terms of `docs/PRODUCT_SPEC.md`. Do not copy the implementation or assert on an internal detail just to get a kill.
- **Equivalent.** No possible input gives a different result. Give the argument, covering every input the types and callers allow. "Unlikely" is not equivalent. Often this means that the original line is unnecessary: suggest removing it.
- **A real bug.** The new test fails on the original code. Tell the user, and fix the code, not the test.

A new test must pass on the original and fail on the mutation. Run the survivors again to prove it, then `npm run check`.

## 6. Report

Numbers as counts (killed, timed out, survived, invalid, unclear, equivalent), not only a percentage. Then each survivor with what you did about it, any bug found, and which functions were not covered.
