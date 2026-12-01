# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-11-30

### Added

- Interactive terminal review of Markdown flashcard decks.
- Card syntax: a level-2 heading is the question, the content before the next
  level-2 heading is the answer.
- Immediate correct/incorrect feedback with the expected answer.
- Automatic second round over only the cards missed in round 1.
- Round summaries and a final report listing any cards still to review.
- Answer matching that ignores case, accents, and whitespace differences.
- Actionable errors for missing, unreadable, empty, and malformed decks, with
  correct exit codes.
- `--help` and `--version` flags.
