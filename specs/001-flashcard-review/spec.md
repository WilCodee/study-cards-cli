# Feature Specification: Terminal Flashcard Review Session

**Feature Branch**: `001-flashcard-review`

**Created**: 2026-11-30

**Status**: Draft

**Input**: User description: "Create a minimalist CLI application called study-cards-cli for practicing with flashcards from the terminal using Markdown files. The user should be able to load a questions.md file containing questions and answers, start an interactive review session from the terminal, answer questions, and receive immediate feedback indicating whether the answer is correct or incorrect. Upon completion, the application should display a summary showing the total number of questions, as well as the number of correct and incorrect answers. If there are errors in the first round, the application should automatically run a second round consisting only of the questions that were answered incorrectly. The system should prioritize simplicity, ease of use, and ease of maintenance."

## Clarifications

### Session 2026-11-30

- Q: When answering a question, should the learner be able to type more than one line before submitting? → A: Single line: Enter submits the answer immediately.
- Q: When the expected answer contains accented characters, should an answer typed without the accents still count as correct? → A: Ignore diacritics: "cafe" counts as correct for "café".
- Q: Which language should the tool's own messages use — the questions, feedback, summaries, and errors? → A: English messages; deck content stays as written.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Review a deck from start to finish (Priority: P1)

A learner has a Markdown file of flashcards in the current directory. They start
a review session, are shown one question at a time, type an answer, and are told
immediately whether they got it right. When the deck is finished, they see how
many questions they answered correctly and incorrectly.

**Why this priority**: This is the product. Without loading, answering, feedback,
and summary, there is nothing to use.

**Independent Test**: Create a deck with three cards, run the session, answer all
three (some right, some wrong), and confirm that each answer gets immediate
feedback and that the closing summary reports the correct totals.

**Acceptance Scenarios**:

1. **Given** a valid deck of 5 cards, **When** the learner starts a session,
   **Then** the first question is displayed together with its position in the deck
   (for example, "Question 1 of 5").
2. **Given** a question is displayed, **When** the learner submits an answer that
   matches the expected answer, **Then** the session immediately confirms it as
   correct and moves to the next question.
3. **Given** a question is displayed, **When** the learner submits an answer that
   does not match, **Then** the session immediately reports it as incorrect and
   shows the expected answer.
4. **Given** the last card has been answered, **When** the session ends, **Then** a
   summary shows the total number of questions, the number answered correctly, and
   the number answered incorrectly.

---

### User Story 2 - Retry only the questions I missed (Priority: P2)

After the first round, the learner is automatically taken into a second round
containing only the questions they answered incorrectly, so they can practice
exactly what they got wrong.

**Why this priority**: This is the stated learning loop and the main reason the
tool exists beyond a plain quiz. It still depends on P1 working.

**Independent Test**: Answer two of five questions incorrectly in the first round
and confirm the second round contains exactly those two questions, in their
original relative order, and that a second summary follows.

**Acceptance Scenarios**:

1. **Given** the first round ended with at least one incorrect answer, **When** the
   first summary is shown, **Then** the session automatically starts a second round
   containing only the missed questions, announced as such.
2. **Given** the second round is running, **When** the learner answers a question,
   **Then** feedback is immediate, exactly as in the first round.
3. **Given** the second round has ended, **When** the session closes, **Then** the
   learner sees the second-round totals alongside the first-round totals.
4. **Given** the first round ended with every answer correct, **When** the summary
   is shown, **Then** no second round starts and the session ends.

---

### User Story 3 - Recover from a missing or malformed deck (Priority: P3)

A learner points the tool at a file that is missing, empty, or not written in the
expected card format. Instead of a crash or a silent empty session, they get a
short message that says what is wrong, where it is wrong, and what to do next.

**Why this priority**: Bad input is the most likely first-run experience. Good
errors turn a dead end into a two-minute fix, but the feature is still usable
without them for a careful user.

**Independent Test**: Run the session against a missing file, an empty file, and a
file with a question that has no answer; confirm each case prints an actionable
message, a non-zero exit status, and never enters the interactive loop.

**Acceptance Scenarios**:

1. **Given** no deck file exists at the requested location, **When** the learner
   starts a session, **Then** the tool names the expected path, suggests creating
   the file, and exits with a failure status.
2. **Given** a deck file exists but contains no cards, **When** the learner starts
   a session, **Then** the tool explains that no cards were found and how a card
   must be written, and exits with a failure status.
3. **Given** a card has a question but no answer, **When** the deck is loaded,
   **Then** the tool reports the problem with the line where the affected card
   starts and exits without starting a session.

---

### Edge Cases

- **Missing file path**: the path given by the learner does not exist, is a
  directory, or cannot be read.
- **Empty or cardless deck**: the file exists but has no level-2 headings, or has
  headings whose answer text is blank.
- **Duplicate questions**: two cards ask the same question; both are asked and both
  count toward the totals.
- **Answer formatting**: the expected answer has leading/trailing whitespace, mixed
  case, or internal line breaks; a learner answer that differs only in case,
  accents, or surrounding whitespace is still accepted.
- **Multi-paragraph answers**: an answer spans several paragraphs or includes a
  list; all of it is shown when the learner gets the question wrong.
- **Headings inside answers**: a heading inside a fenced code block is part of the
  answer and does not start a new card.
- **Empty submission**: the learner presses Enter without typing anything; this is
  recorded as an incorrect answer rather than ignored.
- **Interrupt mid-session**: the learner presses Ctrl+C during a question; the tool
  exits cleanly, leaves the terminal usable, and does not modify the deck file.
- **Second round also has errors**: the session ends after the second round and the
  summary makes clear which questions are still unresolved; there is no third
  round.
- **Large deck**: a deck of 200 cards remains responsive and readable.
- **Deck file must not change**: after any session, successful or interrupted, the
  deck file is byte-for-byte unchanged.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Users MUST be able to start a review session from the terminal with a
  single command, without a separate import or setup step.
- **FR-002**: The system MUST load the deck from a Markdown file named
  `questions.md` in the current directory by default.
- **FR-003**: Users MUST be able to point the session at a different deck file by
  supplying its path.
- **FR-004**: The system MUST read cards from the Markdown file using this rule: a
  level-2 heading is the question, and all content between it and the next level-2
  heading is the answer. Level-1 headings and thematic breaks are ignored, so a
  deck may carry a title.
- **FR-005**: The system MUST validate the deck before the session starts and MUST
  report, for every problem found, the file and the line where the affected card
  begins.
- **FR-006**: The system MUST refuse to start a session when the deck contains no
  usable cards.
- **FR-007**: The system MUST present questions one at a time and wait for the
  learner's answer before showing the next one. The learner MUST answer with a
  single line of text, submitted by pressing Enter.
- **FR-008**: The system MUST display the learner's position in the current round
  (for example, "Question 3 of 10").
- **FR-009**: The system MUST give feedback immediately after each submitted
  answer, stating whether it was correct or incorrect.
- **FR-010**: When an answer is incorrect, the system MUST show the expected answer
  in the same feedback message.
- **FR-011**: The system MUST treat an answer as correct when it matches the
  expected answer ignoring case, accents and diacritics, and leading/trailing
  whitespace, and treating any run of whitespace or line break as a single space.
- **FR-012**: The system MUST record an empty submission as an incorrect answer.
- **FR-013**: At the end of each round, the system MUST display a summary with the
  total number of questions in that round, the number correct, and the number
  incorrect.
- **FR-014**: When at least one answer in the first round is incorrect, the system
  MUST automatically start a second round containing exactly those cards, in their
  original relative order, without asking for confirmation.
- **FR-015**: When every answer in the first round is correct, the system MUST NOT
  start a second round.
- **FR-016**: After the second round, the system MUST show that round's summary
  together with the first round's summary, and MUST identify which questions
  remain unanswered correctly. The session MUST end there.
- **FR-017**: The system MUST NOT write to, rewrite, or reorder the deck file in
  any circumstance.
- **FR-018**: The system MUST exit with a success status after a completed session
  and a failure status when the deck cannot be loaded or validated.
- **FR-019**: The system MUST provide a help output that describes the command, its
  optional deck path, and at least one usage example.
- **FR-020**: On an interrupt, the system MUST exit without leaving the terminal in
  a broken state and MUST print how many questions were answered before the
  interruption.

### Key Entities

- **Deck**: the collection of cards read from one Markdown file. Has a source path,
  a title (optional), and an ordered list of cards.
- **Card**: one question and its expected answer, with the line number where the
  question starts, used for error reporting.
- **Round**: one pass over a set of cards. Has an order, a position, and a result
  per card. The first round covers the whole deck; the second covers only the
  cards missed in the first.
- **Answer Attempt**: the text the learner submitted for a card in a round, the
  expected answer, and the verdict (correct or incorrect).
- **Round Summary**: totals for a round: questions asked, correct, incorrect, plus
  the list of cards still incorrect.
- **Session**: the whole run, made of one or two rounds, and the final report that
  combines them.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A first-time user can go from a valid deck file to a completed
  session in under 30 seconds, using at most two commands and without reading
  documentation.
- **SC-002**: Feedback for every submitted answer appears within 1 second.
- **SC-003**: In every session, the reported total equals the number of questions
  actually asked, and correct plus incorrect equals that total, with zero
  discrepancies across a 100-session test batch.
- **SC-004**: The second round contains exactly the cards answered incorrectly in
  the first round: no missing cards, no extras, and the original relative order
  preserved.
- **SC-005**: At least 9 out of 10 first-time users complete a full session,
  including the retry round, without asking for help.
- **SC-006**: Every malformed deck in the test set produces a message naming the
  file and the line, and no malformed deck ever starts an interactive session.
- **SC-007**: A deck of 200 cards runs to completion without crashes, and each
  question-to-question transition is perceived as instant.

## Assumptions

- **Deck location**: `questions.md` in the current working directory is the
  default; a path argument overrides it. Nothing else is configured.
- **Card syntax**: a level-2 heading is the question and the content up to the next
  level-2 heading is the answer. This keeps the file readable as a normal Markdown
  document and avoids a custom delimiter syntax.
- **Matching rule**: comparison ignores case, accents, and diacritics, and
  normalizes whitespace. No fuzzy matching, synonyms, or multiple accepted answers
  in this version.
- **Answer input**: the learner submits one line per answer, so answers that span
  multiple paragraphs are compared against that single line.
- **Order**: cards are asked in file order. Shuffling is out of scope.
- **Rounds**: exactly one retry round, as described in the request. Repeating until
  mastery, spaced repetition, scoring history, and persistence of results are out of
  scope.
- **Read-only**: the tool never edits decks. Creating, editing, or organizing decks
  is left to the user's text editor.
- **Single user, local, offline**: no accounts, no sharing, no network access.
- **Interface language**: terminal messages are in English; deck content can be in
  any language.
- **Environment**: the learner has an interactive terminal session. Scripted or
  non-interactive answer input is out of scope for this version.
- **Help text**: help is available through the standard command-line help
  convention; a separate manual is out of scope.
