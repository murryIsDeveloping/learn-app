# Writing lessons people want to play

## Progression

- Start each module with something surprising the learner can do within a minute, not with a definition or history of the field.
- One new idea per lesson. If the goal needs "and", it may be two lessons.
- From lesson 2 on, reuse an earlier idea in at least one question. Across units, build: later units combine earlier ones.
- Inside a lesson: meet the idea, use it at once, use it in a new situation, meet the tricky case, apply it. Most lessons need only 1 to 3 concept cards.
- Introduce every term before a question depends on it. Put it in the glossary too.
- The takeaway is one thing to do this week, not a summary.

## Bosses

- Each question combines ideas from two or more lessons, or uses one in a situation the unit has not shown. A lesson question with new names is not a boss question.
- Test it: could someone who skipped the unit get it right? Could someone answer it from one lesson's takeaway? Then make it harder.
- Harder means a closer decision, not trickier wording or trivia.
- Cover every lesson of the unit at least once, and end with the most demanding question.
- Include a visual, like in every lesson. Evidence to read before deciding works well: a document, a comparison, a timeline.

## Show, don't tell

The first modules were too text-heavy and needed a separate visual pass. Plan the pictures together with the questions.

- At least two visual moments per lesson, bosses included: a step with a `visual`, or a simulator whose outcomes have them.
- Every simulator outcome has a `visual` that shows the consequence. Use one layout for all outcomes of a simulator (same kind, same parts), so changing a control visibly changes the picture. Skip it only where the output text is itself the picture, such as a table or a chat.
- If a card describes something moving, growing, or going wrong, draw that and cut the words.

## Missions

A lesson or boss may have a `mission`: one task for real life, shown after the lesson and in the Missions screen. It is where knowing turns into doing. Example in step-types.md.

- One or two per unit, on the lessons whose skill is best used outside the app. The boss is a good place for one that combines the unit. A lesson without a natural task gets none.
- Small enough to start today: 5 to 30 minutes, with things the learner probably has. "Order a coffee in Spanish", not "visit Spain".
- `steps` are actions in order, each clear without opening the lesson again. `brief` says what they get out of it, not what the lesson said.
- `done` is something they can see or show: a list, a photo, a sentence they said. Not "you understand it".
- It must be possible with what was taught so far, and safe when followed to the letter. Put limits in `caution`: permission, health, money, other people's privacy, what to do if something goes wrong.
- The app has nowhere to write down results, on purpose. If findings could be sensitive, say in the mission where they belong, such as the team's own tracker.
- The takeaway is a habit in one sentence. The mission is one session with an end. They should not repeat each other.

## Voice

A sharp, funny colleague. Short sentences. Real situations with a person who wants something. Humour comes from the situation, not from jokes bolted on.

| Dull | Better |
|---|---|
| "Compound interest is interest calculated on the principal and accumulated interest." | "Your interest earns interest. Slow for years, then suddenly not." |
| "Which of the following is true of the subjunctive?" | "You hope your friend comes. Which verb do you need?" |

Ask the learner to decide, fix, predict or find. Ask for a definition only when knowing the word is the skill.

## Mistakes earlier authors made

**The right answer has a give-away length.** Authors add careful detail to the correct option, then overcorrect and make it the shortest. The learner should not be able to win by always picking the longest *or* the shortest. Write all options to about the same length and level of detail, and put nuance in the explanation.

**Wrong answers nobody would choose.** Each one should be a real misconception, or right in a slightly different situation.

**Gaps whose answers can be swapped.** `blank` accepts one fixed order. In "Mix {{1}} and {{2}}" both orders are right, so the learner is marked wrong for a right answer. Make each gap need a different kind of word, and try every bank word, distractors included, in every gap.

**A fault spread over two lines.** `spot` marks single lines. Keep the faulty statement on one line, and make sure no other line is a defensible answer.

**A long `spot` that is only long.** It allows 24 lines, but on a phone the prompt has scrolled away by the end. Up to about 14 is comfortable. Go longer only when the learner must connect lines that are far apart, and repeat no filler.

**More than one sensible order.** Use `order` only when each item depends on the one before it, or dates decide. If an expert could swap two items, use another type.

**Markup in simulator output.** `output` and `defaultOutput` are shown exactly as written, so `**bold**` and backticks appear as characters. `template` is also plain when `code` is true.

**Lectures.** If a card can be removed and the questions still work, remove it. If a card explains three things, keep one.

**A prompt that needs its neighbours.** Quick review shows graded steps alone, days later, outside the lesson. "What should she do now?" is meaningless there. Name the person, the situation and the facts in the prompt, or in the step's own visual.

**An explanation that only covers the right answer.** `match`, `order` and `spot` give no feedback on individual wrong items, so the explanation must deal with the most likely mistake: which pair gets mixed up, which two steps get reversed, which innocent line looks guilty. In `choice`, use `feedback` on tempting wrong options.

**Referring to position.** Answers are shuffled. Name an answer by what it says. This goes wrong most in explanations: "The first two get mixed up", "Only the last one is an accident". The validator finds the common wordings, not all of them.

**A simulator with nothing to discover.** At least one failing combination should teach something, and the winning one should not be the obvious first try. If combinations fail, say what went wrong. Write an outcome for every combination and leave `defaultOutput` out, because it cannot show a picture.

**A simulator solved by "the strictest of everything".** In the first 14 modules, setting every control to its last option solved 154 of 223 simulators, where chance would solve about 55. Authors write from careless to careful, so the careful end usually wins.

- The app takes care of the position. Every control starts with nothing chosen, and its options are shown in your order or reversed, so a scale like 5, 15, 60 still reads well.
- The app cannot hide meaning. "The strictest of everything" must not be a good guess, so include settings that are too strict and fail for a real reason: the queue that never empties, the user who is locked out.
- Word the goal so that every outcome that meets it counts as a success. A learner who reached the goal must not be told "not there yet".

**Decorative visuals.** A visual should show something the words cannot: a change, a comparison, a sequence, a size.

**A visual or hint that gives away the answer.** Both can be seen before answering. Before the answer, show the situation; save the result for the explanation or a simulator outcome. Typical giveaways:

- an arrow label that states the answer
- a diagram of the very problem or fix being asked about
- a good or bad tone, or a telling icon, on the right place
- a highlight on the decisive line
- terminal output that already interprets the evidence
- a hint that names the correct item, or the first one in an order

## Self-review

Go through each lesson as someone tired, on a bus, holding the phone in one hand.

1. Is there something to *do* within the first two screens?
2. Can every graded prompt be understood alone, with no earlier card or question?
3. Can every question be answered from what was taught so far, or by sensible reasoning?
4. Does every simulator have a setting that is too strict, so that "the most careful option of everything" is not a safe guess?
5. Is exactly one answer defensible? Argue for each wrong option, swap each blank, reverse each neighbouring pair in an order.
6. Could someone who knows nothing win by length, tone or elimination?
7. Cover the options and look only at the visual and the hint. Do they give the answer away, through labels, tones, icons or highlights?
8. Does each explanation say why, and why the tempting answer fails?
9. Does it take 2 to 4 minutes?
10. Would you play the next one? If not, what would make you curious?
11. Can the learner now do what `goal` promises?
12. If there is a mission: could you start it today, and would you know when it is finished?

Then look at the module as a whole: do lessons sound alike, use the same step order every time, or repeat one scenario? Does the last unit really need the first?
