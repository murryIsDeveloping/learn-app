# Extending or fixing an existing module

Progress is saved under `module-id/lesson-id/step-id`. Renaming any of these throws away the learner's progress for it, so **published IDs are permanent**, folder and file names included.

| Change | What to do |
|---|---|
| Add a unit | Append it to `units`. It unlocks after the previous boss |
| Add a lesson to a unit | Add it where it belongs. Finished lessons stay finished. If the boss is not beaten yet, it now waits for the new lesson |
| Improve wording, titles, visuals | Edit freely, keep the ids |
| Fix a wrong answer, same question | Keep the step id |
| Replace a question with a different one | Give it a new step id, so old review history is not applied to a new question |
| Add a step | New id, within the step limit |
| Remove a step | Safe. It leaves the review queue by itself |
| Add a mission to a lesson | Safe. Learners who finished the lesson get it at once |
| Change a mission | Improve it freely. It stays done for those who did it, so do not swap in a different task: put that on another lesson |
| Remove a mission | Safe. It leaves the list, and earned XP stays |
| Move a lesson to another unit | Keep its id |
| Remove or split a lesson | Avoid. Keep the old id for the part closest to the original, and create a new lesson for the rest. Ask the user before removing one they may have finished |
| Make a unit or module quiet, or not | Safe. Only `tone` changes, progress stays |
| Reorder modules | Change `order`, never `id` |
| Move a module to another world | Not once it is published. XP is kept per world and stays behind |

A badge for finishing the module is never taken away when content is added.

Before writing, read every lesson in the units you touch and skim the rest. Match the voice, reuse the module's running characters and companies, and do not teach the same thing twice. Update the boss if its unit now teaches more, and update `glossary` and `sources`.

Then continue with the main workflow from step 2. When updating for freshness, check the existing claims against current sources too, and tell the user what had changed in the world.
