# WisprClone

Local push-to-talk dictation for Windows. Hold the mouse X2 button to record,
release to transcribe (faster-whisper on CUDA) and paste into the focused app.
Tap Right Ctrl to toggle long-form recording. The text is cleaned by
deterministic regexes only. The LLM polish pass was removed 2026-12-20 (see
LOG.md). Everything runs on this machine. No dictation audio or text leaves
it, and the app makes no network calls at all.

Personal tool, not a planned public release (see README.md's Scope section —
weighed against Handy, the most popular free Wispr Flow alternative, and
decided against chasing packaging/cross-platform/installer work). Treat this
as a portfolio piece: don't propose packaging, installers, or general-audience
onboarding work unless explicitly asked.

## Files

- `wisprclone.py` — entry point: single-instance mutex, StateMachine, input
  hooks, tk main loop (`tick()` every 33ms), teardown, and `relaunch()`,
  shared by tray-Restart and the driver watchdog. That watchdog is a 2s
  check in `tick()` comparing `driver_version()` against a baseline taken
  once the model is on CUDA. An NVIDIA driver install swapping under the
  running process kills its CUDA context, and the next ctranslate2 call
  then hits an `abort()` no Python handler can catch, so on a version
  change the app waits for idle, relaunches, and `os._exit(0)`s — never
  `teardown()`, which would GC the model and free GPU memory on the dead
  context, aborting instead of exiting.
- `audio.py` — `Recorder`: sounddevice callback, 250ms pre-roll, buffers
  blocks while recording, enqueues `{"blocks", "mode"}` jobs on stop and a
  `{"warm": True}` GPU-warm sentinel on start; also mutes the start of the
  buffer for the start cue's own duration (`set_start_mute_seconds`) so the
  cue's sound can't bleed into the mic (see LOG.md/BUGS.md 2026-09-02: the
  first cue attempt had no mute and corrupted the first word). Also
  `Ducker` (lowers other apps' volume while the mic is hot) and `Cue`
  (plays the sounds/ clips via winsound on record start/stop).
- `transcribe.py` — `Transcriber` thread: normalize/trim, whisper, then
  `cleanup.py`'s join and regex pass, continuation
  stitching and the paste through `clipboard.py`, the landed check that
  offers click-to-repaste, history.log and job-line logging. Also
  `Status`, the state shared with the recorder and UI, and
  `driver_version()`, which reads the NVIDIA driver version through NVML
  (never a CUDA context, so it can't trip the abort it exists to avoid)
  and returns `None` on any failure — wisprclone.py's watchdog polls it.
- `cleanup.py` — text after whisper: `join_segments()` (lowercases a capital
  the batched pipeline puts at a mid-sentence chunk cut) and the regex
  `clean_text()` (fillers, stutters, runaway repeats, leading "and",
  sentence casing, corrections.txt, short-fragment period strip).
- `clipboard.py` — `Clipboard`: saves the prior clipboard, writes the text,
  sends Ctrl+V, puts the prior contents back, and marks everything it
  writes as excluded from Clipboard History and cloud sync. The prior-
  clipboard save is bounded by `clipboard_read_timeout_ms`
  (`[paste]` in config.toml): past it, a hung clipboard owner (a frozen
  browser tab, see BUGS.md 2026-09-14) gets skipped rather than blocking
  the paste indefinitely, and the dictated text is written directly
  instead, leaving the prior clipboard contents un-restored.
- `focus.py` — where a paste would land, via Win32 and UI Automation:
  `foreground_window()`, `is_terminal()`, `caret_visible()`,
  `focused_editable()`, `focused_text()`, `paste_blocked()`, plus
  `needs_leading_space()`, the rule both paste paths share, which goes by the
  text in front of the cursor, in terminals too.
- `ui.py` — recording pill overlay (draggable; position persists in the
  gitignored `pill_pos.txt`; `Anchor` thread re-centers it under the
  Claude Code compose box via UI Automation while that app is in front)
  and tray icon/menu.
- `config.toml` — all knobs. The app must be restarted to pick up changes.
- `corrections.txt` — wrong=right word fixes, applied live (no restart).
- `emphasis_words.txt` — words never collapsed by the stutter-cleanup or
  runaway-repeat regexes (comma or not), one per line, applied live (no
  restart). The stutter regex only covers a short list of function words,
  so this mostly matters for those and for 4+ deliberate repeats.
- `sounds/` — `dictation-start.wav` / `dictation-stop.wav`, Wispr Flow's own
  cue clips (see docs/SETUP.md for where to get them). Gitignored: not
  redistributable. A missing or unreadable clip disables the cue and logs a
  warning instead of raising.
- `history.log` — every pasted dictation, timestamped. Seeds the tray word
  counter. `wisprclone.log` (1MB, rotating into one `wisprclone.log.1`, both
  gitignored) holds diagnostics and per-job timing lines (`job: audio=…
  whisper=… mode=… paste=…`) plus raw/out diffs whenever clean_text changes
  text.
- `retained_audio/` — real dictation audio, capped and auto-pruned
  (`[retain]` in config.toml). It's the replay corpus for offline tests
  (regex audits, model bake-offs). Gitignored. That config section says how
  to clear it out.
- `analysis_tools/` — `mine_vocab.py`: mines `history.log` for vocabulary
  candidates, run by hand, summary output only. Finds the repo root's
  files via `BASE = Path(__file__).parent.parent`.
- `analysis_tools/results/` — `README.md` is the analysis log: one entry
  per offline test (newest first) with the full tables, where LOG.md keeps
  only the decision. Each dated subfolder holds that day's data and
  scripts, gitignored since the data quotes dictations.
- `docs/` — `LOG.md` (commit-keyed change log), `BUGS.md` (incident
  history), `SETUP.md` (build-your-own walkthrough). `video/` holds the 2:28
  tour, `wisprclone-tour.mp4`, and in `source/` what builds it (`build.py`),
  down to the narrator's and the dictating voice's recordings. It shows real
  file and function names, log lines and measured numbers, so a rename or a
  pipeline change dates it. The README plays a 720p copy uploaded to GitHub,
  so a new render needs a new upload and a new link there.
- `tests/` — one check per past bug, for whatever can be tested without a
  mic, a GPU or another app's window. Run them with
  `.venv\Scripts\python.exe -m unittest discover -b -s tests` (about a second).
- `.githooks/` — `pre-commit` runs the tests and refuses private files and
  dictated text (`private_files.py`). `pre-push` checks that the names in the
  docs still exist (`check_docs.py`) and, when cleanup.py changed, runs every
  past dictation through the old and new version (`replay.py`). If any come
  out differently the push stops once and the lines go to `replay.log`
  (gitignored). Read them, then push again. The hooks have to be switched on
  in each clone, see SETUP.md.
- `.github/workflows/tests.yml` — the tests and the docs check on every PR
  and every push to `main`. The replay stays local, since the dictations do.

## Launching and restarting — read before touching a running instance

- The app auto-starts via the Task Scheduler task `WisprClone` (at logon,
  RunLevel Limited). It ran elevated until 2026-12-31 and no longer does (see
  LOG.md), so it can't see the button or paste while an elevated window is in
  front. That's expected, not a bug.
- To restart after code changes: tray icon → Restart, or
  `Start-ScheduledTask -TaskName WisprClone` after killing the old process.
- The app also relaunches itself, unprompted, when `tick()`'s driver
  watchdog sees the NVIDIA driver version change while it's idle. A pid
  that changed on its own with a `nvidia driver changed` line in the log is
  that, not a crash.
- Never launch bare `pythonw.exe wisprclone.py` — it skips the venv wiring
  and dies with ModuleNotFoundError. The launcher is
  `.venv\Scripts\WisprClone.exe` with `wisprclone.py` as the argument and the
  project root as cwd.
- The running process isn't elevated, so a normal shell can stop it. Ask
  first, since a dictation may be in progress.
- Single instance is enforced by a named mutex; the old process must be gone
  before a new launch does anything.

## Conventions

- LOG.md gets an entry for any meaningful commit: what changed and why,
  including testing and reversals. Decision-level, not diff narration.
- BUGS.md gets an entry for any bug or incident, whether or not it produced
  a commit — including things diagnosed with no code fix. LOG.md is
  commit-keyed and covers changes only; BUGS.md is the failure history.
  Any future large rewrite of either file: two independent passes (one
  drafts, one audits fresh against history), not one.
- Commit messages: one imperative line by default, a couple one-sentence
  bullets if a commit bundles multiple changes — never a paragraph or
  sub-bullets per file. That detail belongs in LOG.md.
- Commit a code change only after it's confirmed working live (tray
  Restart, a real dictation), not right after it passes offline checks
  alone. Once confirmed, commit promptly anyway — don't leave it
  uncommitted while later edits pile on top (this environment has no
  interactive git to untangle a mixed diff afterward). Pushing is separate
  and only happens on request.
- Config knobs belong in config.toml; internal sanity thresholds stay in code.
- clean_text() regexes are one-quirk-per-pattern.
- Docs (CLAUDE.md, README.md, docs/SETUP.md) must stay consistent with the code
  on every push — check before pushing, fix in the same commit, never a
  later cleanup pass. This has failed twice: once by searching a commit's
  own vocabulary instead of the *category* it belongs to (search "guard,"
  "model," "thread," not just the new term — an old paragraph enumerating
  siblings won't name the new one); once by skipping the check entirely
  because a one-line config flip didn't look big enough to matter. Size is
  not a valid signal — run this unconditionally, on every push, unasked.
  The pre-push hook only catches names that no longer exist, so the docs
  still have to be read against the change.

## Agent dispatch

- Code changes go to a worktree-isolated agent (`isolation: "worktree"`)
  by default, not written directly in main chat. Exception: a genuinely
  trivial edit (a handful of constants, one config value, a comment fix)
  with no real logic to get wrong — main chat edits that directly. Main
  chat always scopes the work, reviews the result, and handles git.
- Model choice is main chat's call: Sonnet or Opus for anything small or
  well-specified; Fable only for genuinely hard problems — subtle
  concurrency, a design worth pressure-testing, a bug that resisted a
  first pass. Not a default: an earlier "everything goes to Fable" rule
  burned usage on trivial edits and was dropped.
- Offline/mechanical runs (bake-offs, replays, environment setup) go to a
  Sonnet agent with a progress file, not Fable — cheaper and just as
  reliable for mechanical work. Fable stays for real app code and
  judgment-heavy reads (blind quality comparisons).
- Dispatching Fable: state "maximum reasoning depth" explicitly in the
  prompt — the Agent tool has no effort parameter of its own.
- Every dispatch: pair with a ~60s Monitor heartbeat, relayed as 2-3 plain
  sentences of real progress (never "still working"), stopped the moment
  the real completion notice arrives.
- After a worktree-isolated dispatch reports done, verify it actually tore
  down (`git worktree list`, `git branch -a | grep worktree`, `ListAgents`)
  before moving on — a dispatched agent can nest its own sub-agent or
  monitor without being asked, and nothing else checks that scaffolding
  is gone. Clean up anything stray found, don't wait to be asked (2026-09-04,
  BUGS.md same date).
