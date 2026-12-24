# Build brief: VOLTA 0.13.0, two editions of the electrical code

Wayne, 2026-12-24: "Both, with a toggle for switching between them, also a toggle showing the changes only from 2023 to 2026".

## What it does

- A switch between the 2023 and 2026 codes, on the Modules page and under Choose your path. 2026 is the default, as before.
- A setting, "Show only what changed from 2023 to 2026". The Modules page then lists the seven lessons with changes, and the 14 changes themselves, each with both rules and its sources. A lesson opens on its changes, with the whole lesson one press away.
- Every lesson with changes also has them folded away near the top.

## How the editions are kept apart

- **Three lessons have a test that differs:** finding a rule, house load, shop load. Each has a second file for 2023 with its own id, so its progress is separate. A pass in one is never shown as a pass in the other.
- **Two lessons differ only in wording:** the service, and branch circuits. Their 2023 sentences are in `data/editions.json` and are put in when the lesson is shown. A swap may change the words of an answer, never which answer is right. The guess is never swapped.
- **The other 16 are the same in both.** A pass counts for both editions.
- A later lesson opens after either edition of the one before it.
- Reviews are asked for only in the edition chosen. The dates of the other are kept.
- A lesson taken for credit always shows whole, whatever the changes setting says.

## Limits

- Neither code book was available. The 2023 rules come from trade articles, a state's published answers and an exam study site.
- The optional method in 2023 does not clearly say how to count a car charger. The lesson says so, and no question asks about it.
- Two trade sources and the code panel disagree on whether the 2026 shop lighting values still have a margin in them. The lesson follows the panel, and the change says that there is another view.
- Only changes to subjects in these lessons are listed.
- Reviewed by AI only.
