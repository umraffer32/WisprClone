# Bug and incident history

LOG.md records every meaningful commit, decisions included. This file is
just the failures, backfilled from LOG.md plus incidents that never
produced a commit at all. Anything that crashed, hung, lost a dictation,
pasted wrong text, or had to be diagnosed and worked around belongs here.
Newest first, same as LOG.md. Each entry covers symptom, root cause, fix,
and status.

## 2027-01-01 — Leading space in the Claude CLI's empty prompt

Symptom: dictating into an empty Claude CLI prompt in Windows Terminal put a
space in front of the text. Root cause: terminals were never read, because
their text is the whole screen and not just the input line, and a box that
can't be read always gets the space. That was deliberate on 2026-08-27, four
months before the rule could ask for the cursor. Fix:
`focus.needs_leading_space()` now asks a terminal for its cursor too. In an
empty prompt the text in front of it is the prompt's own "❯ ", which already
ends in a space.

Status: FIXED, confirmed live the same day in the Claude CLI, both in an empty
prompt and with a second dictation after the first.

## 2026-12-30 — Missing space between dictations in Notepad

Symptom: once pastes reached Notepad again (entry below), each dictation ran
straight into the one before it, with no space after the period. Root cause:
`focus.needs_leading_space()` judged by the last character of the whole
text. The cursor was right after a period, but there were blank lines below
it, so the text ended in whitespace and the rule took that for a fresh line.
Notepad only made it easy to hit. Anything below the cursor could do it in
any app. Fix: the rule reads the cursor's own line, up to the cursor. The
end of the text still stands in where a control won't say where its cursor
is.

Status: FIXED, confirmed live the same day in Notepad and in Claude's
message box.

## 2026-12-30 — Nothing pasted into Notepad

Symptom: six dictations in a row into Notepad went nowhere, and neither did
the pill's repaste. The log showed a normal Ctrl+V each time, then a
`landed miss` with no text box found. A screenshot showed Notepad's Alt
shortcut letters across its toolbar, popping up as the paste arrived. Root
cause: `_paste()` released Ctrl, Shift and Alt before every Ctrl+V in case
one was held. With nothing held, that sent Notepad a lone Alt release. It
took that as a tap on Alt and opened its shortcuts, and the Ctrl+V was lost
to them. The same Notepad build took a dictation fine the day before, so a
stray release doesn't always do it. What makes the difference isn't known.
Fix: only a modifier that's really down gets released.

Status: FIXED, confirmed live the same day in Notepad.

## 2026-12-29 — Leading space in Gmail's search box, Firefox this time

Symptom: with the entry below fixed in Chrome, dictating into Gmail's search
box in Firefox still added the space. Reading the box back showed it in
front of the text. Root cause: the empty-value check was limited to Chromium,
the only engine tested by then, and Firefox reports its framework as
"Gecko". Fix: the check covers both engines.

Status: FIXED, confirmed live the same day in Firefox on Gmail and YouTube,
and in Claude's message box, where the space after existing text still works.

## 2026-12-29 — Leading space in Gmail's empty search box

Symptom: the same stray space as the YouTube entry below, minutes after that
fix, in Gmail's search box. Root cause: Chromium's TextPattern read the empty
box as "Search mail", its grey hint text, so the U+FFFC rule didn't match.
The box's ValuePattern read as an empty string at the same moment. Fix:
`focus.needs_leading_space()` now asks the ValuePattern whether a Chromium
field is empty, which covers both sites and replaces the U+FFFC rule. Run
against the real Gmail box: no space when empty, a space after "hello", none
after "hello ", and none again once cleared.

Status: FIXED, confirmed live the same day in Gmail and YouTube, and in
Claude's message box, where a second dictation still gets its space.

## 2026-12-29 — Leading space in empty Chromium text boxes

Symptom: dictating into YouTube's empty search box put a space in front of
the text. The 2026-08-27 and 2026-09-07 fixes both rely on an empty field
reading as an empty string. Chromium's TextPattern reports an empty text box
as a single U+FFFC, its placeholder for a non-text object, so the rule saw
content and added the space. Reproduced on a local test page in Electron's
Chromium: plain inputs, search inputs, textareas and a copy of YouTube's
combobox markup all read that way. Fix: `focus.needs_leading_space()` treats
a field holding nothing but U+FFFC as empty. Both paste paths call it.

Status: FIXED, confirmed live on YouTube the same day. A field that can't be
read at all still gets the space on purpose.

## 2026-12-20 — Capital letter after "U.S."

"going to a U.S. doctor" pasted as "U.S. Doctor". The sentence-start
capitalizer in cleanup.py took the period in "U.S." for a sentence end and
uppercased the next word. It already skipped "a.m.", "e.g.", "i.e.", "etc"
and "vs", and initials weren't on the list. Fixed by also skipping a period
that follows a capital-period-capital pair. The only paste in the logs it
changes is that one.

Status: FIXED.

## 2026-12-20 — "Claude" pasted as "CLAUDE"

18 pastes since 2026-09-02 had the name in capitals, and none before that
day. That's when "CLAUDE.md" went into the Whisper prompt, and Whisper copies
the capitals it sees there. Replaying 1,256 clips under a prompt without it
took the count from 7 to 0.

Fix: two corrections.txt lines, `CLAUDE=Claude` and then
`Claude.md=CLAUDE.md`. The order matters, because lines apply top to bottom
and ignore case. Run over all of history.log, the pair fixed every case and
left every CLAUDE.md mention alone. corrections.txt is gitignored, so the fix
exists only on this machine.

Status: FIXED.

## 2026-12-20 — The stutter rule deletes words that were meant

`_STUTTER` in cleanup.py collapses any word said twice in a row. The live
logs since 2026-08-27 hold seven collapses. Two fixed a real stutter, one was
a test phrase, one could be read either way, and three broke the sentence:
"as is is fine" lost a verb, "temporary files files that get deleted" lost a
noun, and "ding ding ding" came out as one ding.

Root cause: the pattern treats every word the same. Both real stutters were
on short function words ("to to", "the the"). A doubled noun or a doubled
"is" was the sentence itself each time.

A narrower pattern, limited to a list of short function words, restored all
three when replayed over 1,702 raw transcripts and 4,310 pastes. It needs
"let's" and "just" added to the list first, since both collapsed correctly
before.

Status: FIXED. `_STUTTER` now collapses only the short function words
listed in cleanup.py, "let's" and "just" included. Replayed against the same
raw transcripts and pastes (1,702 and 4,328 now), the only changes from the
old pattern were the five lines above: ding ding ding, as is is fine,
temporary files files, what it is is, and a "Ha ha ha". "let's let's" and
"just just" still collapse.

## 2026-12-20 — The rotated log was never gitignored

`wisprclone.log` reached its 1MB cap on 2026-09-22 and rotated to
`wisprclone.log.1` for the first time. `.gitignore` only had `*.log`, which
doesn't match that name. The file holds 1,102 lines of dictated text and sat
untracked in a public repo for three months, one `git add -A` away from being
published. It was never committed, checked against the whole history.

Fix: `.gitignore` gained `*.log.*`.

Status: FIXED.

## 2026-09-18 — JOUNIVO mic mute recurred; the 09-15/16 fix wasn't the cause

Follow-up to the entry below. The mic muted itself again with no manual
toggle. This time confirmed what was actually muted before unmuting it:
Windows Sound settings showed the recording device's volume driven to 0
with the mute cross-mark set, i.e. a software-level mute on the audio
endpoint, not a device dropout. The mic's own physical mute button (it has
one, with a red/green LED) stayed green throughout, ruling out the
hardware button and anything spoofing its HID state.

Ruled out the two suspects from the prior entry:

- USB power management: re-checked `Enable` on the same WMI instance
  (`USB\VID_5679&PID_1002&MI_02\7&46f938e&0&0002_0`) — still `False`, same
  `InstanceId` as when it was set on 2026-09-16, so it was never reset and
  was not the cause of this recurrence.
- Discord state sync: the Discord desktop app hasn't been run on this
  machine in months, so there was no Discord state to sync from.

New lead: `logitechg_discord.exe` (PID confirmed running, path
`C:\Program Files\Logitech Gaming Software\ArxApplets\Discord\`) is not
G HUB as the prior entry assumed — it's **Logitech Gaming Software (LGS)**,
the older suite, specifically its **Arx Control** Discord applet (mirrors
Discord mute/status to a phone/tablet companion app). It runs as a
background process independent of whether Discord.exe is open, spawned
automatically by `LCore.exe` (the main LGS process, kept running
deliberately for the keyboard's CPU/RAM LCD display) as part of its normal
applet loading. No separate scheduled task, service, or registry Run entry
exists for the Arx applet alone — it's LCore's own applet loader, so it
can't be disabled by killing or blocking a standalone startup entry without
risking the LCD applet too. Arx Control itself is unused and unconfigured;
the LCD display is the only LGS feature actually wanted.

Tried disabling it through LGS's own UI: Settings > Arx Control >
unchecked Mobile Service "Enable", then restarted LGS. `logitechg_discord.exe`
came back anyway under a fresh PID, started in step with `LCore.exe`'s
restart — that checkbox only gates the phone/tablet pairing service, not
whether the applet process itself loads. The remaining option (moving or
renaming the `ArxApplets\Discord` folder under Program Files so `LCore`
can't find it) would work but means hand-editing an installed app's files
for a suspect that was never actually caught in the act.

Status: CLOSED, not fixed — declined as not worth the effort for an
intermittent, easily-noticed annoyance (dictation just doesn't go through,
immediately obvious, fixed in a few seconds by unmuting). Living with it:
manually unmute via Windows Sound settings when it happens. Root cause
still unconfirmed; Arx Control's Discord applet remains circumstantial
(present, running regardless of Discord usage, a plausible mechanism for a
software-level mute) but was never caught mid-mute to prove it. Revisit
only if it starts happening often enough to be worth the Program Files
edit, or if a future LGS/Windows update changes the picture.

## 2026-09-15/16 — USB mic (JOUNIVO JV601) randomly went muted on its own

Not caused by WisprClone; tracked here since it's dictation-adjacent. The
mic muted itself intermittently and unpredictably, with no hotkey press and
no manual toggle.

Investigation: Windows Settings > Sound > Communications tab was already
set to change the default ducking/muting behavior; switching that to "Do
nothing" did not fix it, the mic muted itself again afterward. Checked USB
power management for the mic's USB interface
(`USB\VID_5679&PID_1002&MI_02`, WMI class `root\wmi:MSPower_DeviceEnable`)
and found `Enable=True`. The Windows audio event log showed "MMDevAPI:
Audio device state changed" bursts lining up exactly with lock/unlock and
sleep/wake events, pointing at the device being USB-suspended on idle and
re-enumerating muted on wake.

Fix: set `Enable=$false` on that WMI instance via an elevated PowerShell
session (a regular non-admin PowerShell session got Access Denied; had to
run it in PowerShell ISE as Administrator). Confirmed the flag read back as
`False` on 2026-09-16.

Secondary suspect not ruled out: `logitechg_discord.exe` (Logitech G HUB's
Discord integration) is running on the machine and has known bugs that
force a mic mute in sync with Discord state, though those reports are
mostly from people on Logitech-brand headsets rather than a generic USB
mic, so it's lower-probability than the USB power management cause.

Status: fix applied, awaiting confirmation over time that the muting
doesn't recur. If it comes back: re-check that `Enable` is still `False`
for that device (a driver update or a different USB port creates a new
`InstanceId` and resets this), then look at disabling G HUB's Discord
integration.

## 2026-09-14 — A hung browser tab froze a paste for 42.86s

Symptom: dictating into a Firefox tab that had gone "Not Responding" (a
heavy Google AI Mode results page) froze the paste. `wisprclone.log` showed
`paste=42.86s` on that job, with recording and whisper both fast (audio
4.9s, whisper 0.24s) — the entire delay was inside `clipboard.py`'s
`Clipboard.paste()`.

Root cause: `_paste()` calls `win32clipboard.GetClipboardData()` to save
whatever's on the clipboard before overwriting it with the dictated text,
so it can be restored afterward. If the current clipboard owner uses
delayed rendering (browsers commonly do), `GetClipboardData()` sends that
owner's window a synchronous `WM_RENDERFORMAT` message and doesn't return
until the owner services it. Firefox owned the clipboard and was hung, so
the call blocked for as long as Firefox stayed unresponsive. Nothing in
the paste path had a timeout for this — `clipboard_retries` /
`clipboard_retry_ms` only bound the initial `OpenClipboard()` call
(~100ms), not this read.

A second hang point exists on the same mechanism: the normal write path's
`EmptyClipboard()` call also sends a synchronous message
(`WM_DESTROYCLIPBOARD`) to the current owner and would have blocked the
same way once the timeout fix in place shifted the failure there instead.

Fix: the prior-clipboard read now runs on a throwaway thread, bounded by a
new `clipboard_read_timeout_ms` (1000ms, `[paste]` in config.toml). Past
that, WisprClone logs `clipboard restore skipped: read timed out after Ns`,
gives up on restoring the prior clipboard, and writes the dictated text
directly via `SetClipboardData` (skipping `EmptyClipboard`, avoiding the
second hang point) rather than skipping the paste. Verified against a
synthetic hung clipboard owner (a real window whose `WM_RENDERFORMAT`
handler sleeps instead of responding): unpatched, `paste()` blocked
20.34s against a 20s-hung owner; patched, it returned in 1.30s against a
25s-hung owner and still delivered the text. The normal (no hung owner)
path is unaffected — prior clipboard still saved and restored exactly as
before. On the timed-out path only, any other formats the hung owner had
registered (rich text, an image) are left behind alongside the dictated
plain text, since `EmptyClipboard` is skipped — accepted, since a paste
target reading plain text is unaffected and this only happens in the rare
timed-out case.

Status: fixed (verified against a synthetic repro, not a real hang in
normal use — dictating into Google's search/AI-mode bars has happened
many times before with no issue, so this is being treated as a one-off).
Revisit only if it shows up again.

## 2026-09-09 — An NVIDIA driver install killed the app on the next PTT press

Symptom: the app vanished with no traceback, no log line, and no error
dialog. A few seconds of heavy lag on holding push-to-talk, then nothing.
The tray icon was gone and dictation was dead until relaunched by hand;
nothing brings it back on its own, since the scheduled task only fires at
logon.

Root cause: an NVIDIA driver install from the NVIDIA app swapped
`nvlddmkm` under the running process at 19:43:24, eight minutes after the
app had built its CUDA context (`model ready on cuda`, 19:35:41). A driver
swap invalidates every CUDA context a running process holds. Nothing used
the GPU in between, so the app looked healthy. The press at 19:51:29
enqueued the `{"warm": True}` sentinel, the worker called `_warm_model()`,
and that first CUDA call on the dead context aborted inside ctranslate2 on
a thread with no handler. Confirmed from the Windows Application Error
event: faulting process id `0x2750`, which is the pid 10064 the app had
logged at startup; faulting module `ucrtbase.dll`; exception `0xc0000409`
with WER parameter P9 = 7, `FAST_FAIL_FATAL_APP_EXIT`, a clean `abort()`
rather than the memory corruption "stack buffer overrun" implies. The
driver install window was confirmed independently from DriverStore
timestamps and a UserPnp event re-adding the `nvlddmkm` service.

Same mechanism as 2026-08-31 below, which was diagnosed but left with only
an operational note to restart after a driver update. That note failed the
first time a real driver update arrived, which is the reason this one got a
code fix. Worth being explicit about why no handler helps: `abort()` is not
a Python exception, so `_warm_gpu()`'s existing `except Exception` cannot
see it and never could.

Fix: `driver_version()` in transcribe.py reads the installed driver through
NVML, which never touches a CUDA context and so is safe to call on one
that is already dead. `tick()` polls it every 2s against a baseline taken
once the model is on CUDA, and on a change waits for idle, calls the
`relaunch()` now shared with tray-Restart, then `os._exit(0)`. The hard
exit matters: a normal shutdown would GC the WhisperModel and free GPU
memory on the dead context, the `cuMemFreeAsync` 999 that August's dump
showed, aborting on the way out instead of exiting.

Status: fixed and confirmed live. A temporary one-shot hook forced a bogus
version once; the app logged `nvidia driver changed 616.92 -> 0.00,
relaunching` and the replacement was up 758ms later, elevated, model back
on CUDA. Known limit, deliberate: a swap landing while a dictation is in
flight still kills the process, because the re-warm loop fires every 2s
during a recording and can beat the 2s poll. Both incidents so far were the
idle case, so that gap is left open rather than paid for with a
CPU-fallback flag and per-call checks that still would not fully close it.

## 2026-09-09 — Tray word count kept yesterday's total

Symptom: the tray menu and tooltip claimed 97 words for the day on a morning
with no dictations at all; a restart dropped it to zero. Root cause: the
day-rollover check lived inside `Status.add_words()` in transcribe.py, so it
ran only when a dictation landed. Crossing midnight idle, which is the normal
case, left `words_today` holding yesterday's number, and only a restart's
`_load_word_counts()` reseed from history.log cleared it. Fix: `words_today`
became a property whose getter runs the same date check, so the tray's own
once-a-second refresh corrects the number. Status: fixed; read path confirmed
live, the midnight rollover is unobserved until it happens. See LOG.md
2026-09-09.

## 2026-09-07 — Click-to-repaste inserted a leading space

Symptom: clicking the pill to repaste a dictation that missed its target
put a space in front of the text, even when the box was empty. Reported
after a real miss, with the pasted line quoted back showing the space. Root
cause: `repaste_last()` in wisprclone.py built `" " + status.last_text`
unconditionally. The main paste path had the same bug on 2026-08-27 and was
fixed then by reading the focused field and only adding the space when
there was existing content to run into; the pill's handler kept its own
copy of the old behavior and nothing tied the two together. Fix: the
decision moved into `focus.needs_leading_space()`, called by both paths,
and the repaste reads the focused field itself before pasting. `_get_uia()`
became thread-local in the same change, since the cached UIA client and its
`CoInitialize` belonged to the transcriber thread and the repaste read runs
on the tk main thread. Status: fixed and confirmed live. See LOG.md
2026-09-07.

## 2026-09-05 — Worktree dispatch silently based itself on a stale commit

Symptom: the first worktree-isolated dispatch for the transcribe.py split
came up on a commit from several turns earlier, an old `main` state, rather
than the branch tip it was told to work from. Nothing failed and nothing
warned; the worktree just quietly held the wrong tree. Caught by inspection
before the agent had done any work, so no bad code was written and nothing
had to be thrown away. Root cause: the branch the work was meant to sit on
had never been pushed, so the isolation had no remote ref to resolve and
fell back to what it could see, an older `main`. The dispatch prompt asked
for the work but never asked the agent to confirm where it had landed, so
the mismatch had nothing to surface it. Fix: re-dispatched from a pushed
branch. Process fix, and the more useful half: push the branch before
dispatching, and make the dispatch prompt's mandatory first step a check
that `git log` shows the expected base commit at HEAD, with instructions to
stop and report a mismatch instead of working from the wrong tree. Checking
afterward is too late; by then the agent has already built on the wrong
base. Status: no code affected. The process fix is in use - the 2026-09-06
paragraph-break mining dispatch ran that base-commit check as its first
step and confirmed `c4add0a` before touching anything. See LOG.md
2026-09-05 for the split itself.

## 2026-09-04 — Dispatched agent left a worktree and monitor running past completion

Symptom: during the Granite Speech 4.1 2B bake-off, the dispatched agent
reported "completed" but a background heartbeat monitor it had set up (on
top of a worktree-isolated sub-agent it nested without being asked) kept
polling for over an hour afterward, holding a file lock on the worktree
directory. Uriah noticed and had to ask for it to be cleaned up. Root
cause: the dispatch prompt asked for a self-contained report but didn't
forbid the agent from spinning up its own infrastructure (nested
sub-agent, its own Monitor) to watch its own work - nothing checks that
such infrastructure tears down when the task reports done, only that the
requested work itself finished. Investigating turned up 5 more stray
worktree branches accumulated across the project's history the same way,
never cleaned up (all fully merged, no unique work lost). Fix: `TaskStop`
on the lingering agent, `git worktree remove` plus `git branch -D` on all
6 stray branches (verified each was a `batched` ancestor first). Process
fix: the next dispatch (the Moonshine bake-off, same day) was explicitly
told to do the work directly with no nested agent and no self-managed
monitor, and finished clean. Standing habit going forward: verify
`git worktree list` / `git branch -a` / `ListAgents` after every
worktree-isolated dispatch instead of waiting to be asked. Status: fixed
for this incident, process change in place to catch it earlier next time.

## 2026-09-02 — Start cue clip bled into the mic and corrupted the first word

Symptom: dictated "pill" pasted as "pale" right after pressing the PTT
button and starting to speak immediately, no delay between press and
speech. Root cause: the newly added start-of-recording cue played through
the speakers at the same instant the mic went hot, and with no echo
cancellation and the mic close by, the clip's own audio overlapped the
first word's onset in the recorded buffer, feeding Whisper a corrupted
opening. The build's own notes had flagged this exact risk as untested
when the feature shipped a few hours earlier. Fix: reverted the cue
feature outright rather than tuning volume or a mute window - see LOG.md
same date. Status: fixed by removal.

## 2026-09-02 — Mid-sentence capital after a pause in long dictations

Symptom: "It stopped feeling Like it was built for the gamers" pasted from
a 43s dictation, and "noticing is... That the pill" from a scripted 31s
one. Root cause: the batched pipeline cuts audio into chunks of up to 30s
at VAD silences and decodes each on its own, so a chunk cut mid-sentence
ends unpunctuated (often with Whisper's trailing "...") and the next chunk
starts with a capital, as any fresh decode does. The 8s-chunk calibration
replay found 66 such joins, all continuations in the whole-clip
transcript; chunk gap timing carried no signal because of VAD padding.
Not the regex layer: the 2026-09-01 capitalizer fix only stopped
clean_text from adding these. Fix: `join_segments()` in transcribe.py
lowercases the next chunk's first word at an unpunctuated join, with I,
prompt and corrections names, mixed-case words and names seen mid-sentence
in the same dictation exempt, and drops the cut ellipsis. Status: fixed,
replay-tested before wiring in (LOG.md, results README); the mirror case,
a period at a cut chunk end that isn't a sentence end, remains, since text
alone can't tell it apart.

## 2026-09-01 — qwen2.5:7b polish paraphrased past the prompt and the guards

Found by the four-model polish replay, not by any single complaint. Over
548 real inputs the 7b deleted a content word from 23% of the outputs the
guards accepted and added one to 10%; in a blind read it turned "Wait, no,
fuck that" into "What I'd like you to do is fuck that", "which I honestly
have no fucking idea does anyway" into "I honestly have no fucking idea
why", cut self-corrections and trailing "Ah, okay"s, and compressed
sentences into tidier ones that weren't said. Root cause: the prompt asks
for cleanup only, but the model paraphrases anyway, and the guards check
length ratio, swear count, question marks and whole-sentence loss, none of
which a same-length rewording trips. This is the same failure the
2026-08-31 downsize revert blamed on the 3b, present in the 7b at a lower
rate. Fix: switched to qwen3.5:9b, which did it in 2% of outputs, with
`"think": False` added to the requests. Status: fixed by model swap; the
guards still cannot detect a meaning-preserving-length rewrite, so any
future model change needs the same replay (tables in
analysis_tools/results/README.md, data and scripts in the gitignored
analysis_tools/results/2026-09-01/).

## 2026-09-01 — Five clean_text regexes corrupted real dictations

Found by reading all 73 raw/out diffs the regex layer had logged since
2026-08-27 (that day's logging is what made this auditable at all). Each
corruption reached the pasted text, and since 65% of dictations run under
the polish gate, nothing downstream could repair it. (1) "we're good, you
know what I mean?" pasted as "good what I mean?" and "Okay, you know what?
Let's undo that one" as "Okay what?": `_YOU_KNOW` stripped any
comma-preceded "you know" regardless of what followed. (2) "1050 a.m. this
morning" pasted as "a.m. This morning" and "probably... doesn't" as
"probably... Doesn't": the sentence-start capitalizer treated an
abbreviation's period and an ellipsis as sentence ends. (3) "the .venv
file" pasted as "the.venv file": the space-before-punctuation glue fired
on a dot-prefixed name. (4) "I had had Claude write" pasted as "I had
Claude write": `_STUTTER` collapsed a legitimate past perfect, the same
class as the "that that" bug of 2026-08-27. (5) "let's, you know, let's
work" pasted as "let's let's work": `_STUTTER` matched `\w+`, which stops
at an apostrophe, so no contraction ever collapsed. Fixes: a question-word
guard on `_YOU_KNOW`, a shared `_SENT_END` anchor that excludes ellipses
and common abbreviations, a token-end lookahead on the glue, "had" added
to emphasis_words.txt, and `[\w']+` in `_STUTTER` and `_RUNAWAY_REPEAT`.
Verified old-vs-new over 389 logged raw transcripts and 2,046 history
lines: 15 lines change, all of them one of these five. Fixed on the
`batched` branch (LOG.md, same date) and checked live the same afternoon:
the three reproducible lines pasted intact and "let's let's" collapsed.

## 2026-09-01 — Clips just over 30s hallucinated a tail and stalled ~5s (root cause of the Xeon x73 case)

A dictation slightly longer than 30s could paste invented text at the end
(the 2026-08-28 "Xeon" x73 run, since backstopped by `_RUNAWAY_REPEAT`) with
its whisper time jumping from the usual ~0.6s to 5s. Root cause:
`WhisperModel.transcribe` cuts audio into fixed 30-second windows, so a 30.6s
clip ends with a 0.6s window holding no speech but still carrying the hotword
prompt. Whisper fills it with invented words, and because that output fails
the compression-ratio check it retries at five higher temperatures before
giving up, which is the 5s. Reproduced offline on the retained WAV (three
runs, 5.5-6.2s, a different invented tail each time, one of them "Merci
d'avoir regardé cette vidéo !") and on the 34.6s dictation of 2026-09-01
12:23 (4.7-5.8s, tail "Sq4"), whose live run happened to come out clean.
About 4% of dictations run past 30s. Fix: jobs now run through
faster-whisper's `BatchedInferencePipeline`, which cuts windows at VAD
silences instead. Both clips transcribe clean in 0.4-0.7s, and all 32
retained clips over 25s run in 17.9s total versus 38.3s. Fixed on the
`batched` branch (LOG.md, same date) and verified live the same day: a
68.5s toggle dictation transcribed in 1.33s with a clean tail. The
2026-08-29 regex guard stays as the backstop.

## 2026-08-31 — Repaste pill flashed on clean pastes into VS Code and eBay

Dictating into VS Code's editor pane or eBay's message compose box showed
the click-to-repaste pill even though the text pasted fine, implying a
miss that never happened. The pill decision trusted two signals, a
visible system caret or a UIA Edit control in focus, and both read False
in those apps for the same reason: Monaco and eBay's composer draw their
own caret and report as a UIA Document, not Edit, and Document is
deliberately excluded because counting it would hide the pill on
read-only web pages. Fix replaces the guess with ground truth, the same
UIA field read the continuation stitch uses: after the Ctrl+V, re-read
the focused field and only show the pill when the pasted text failed to
appear - at the field's end, or newly anywhere in it for a mid-document
paste. Fields reading empty or exposing no UIA text keep the old
heuristic, terminals and menu-blocked pastes are unchanged. Fix committed
2026-08-31 (see LOG.md same date). Live retest same day: VS Code and eBay
both clean, but CalCareers' login page (calcareers.ca.gov, Username
field) still flashes the pill on a paste that visibly landed - which part
of the check misfires there isn't known yet. A `landed miss:` diagnostic
line now logs the check's inputs whenever it fails, so the next dictation
on that page should pin down the branch. Still open.

WisprClone crashed to desktop with no Python traceback, right after a new
NVIDIA display driver installed (screen blinked black, then came back). Diagnosed from the Windows
Application Error / WER event log plus a full minidump analysis, parsed
with a pure-Python minidump parser since no Windows debugger was
installed. Root cause was the driver swap itself. The process was holding
a CUDA context from before the reinstall, a driver reinstall invalidates
that context underneath an already-running process, and the next CUDA
call failed with CUDA_ERROR_UNKNOWN, code 999. The literal string
"Returning 999 (CUDA_ERROR_UNKNOWN) from cuMemFreeAsync" was found
directly in the crash dump's memory. ctranslate2, faster-whisper's
inference engine, has no exception handler on its internal worker thread
for this failure path, so it calls std::terminate()/abort(). The WER
report labeled the crash STATUS_STACK_BUFFER_OVERRUN (0xc0000409), which
looked like memory corruption but wasn't. That status is Windows' generic
bucket for any __fastfail() call, and the dump's embedded fail-fast
reason code was 7 (FAST_FAIL_FATAL_APP_EXIT, a clean abort()), not 2 (a
real stack-cookie failure). A controlled crash, not corruption.

The same driver swap also produced exactly one Ollama polish 500. A
second investigation traced it to the same root cause. Ollama's runner
process (llama-server.exe) survived the swap, unlike WisprClone, but lost
its own CUDA allocations the same way and failed one internal request.
Ollama's scheduler detected the broken runner and respawned it, so it had
already self-healed by the time the investigation finished, confirmed
working on a follow-up request. Diagnosed only, no code fix. This is a
CUDA/driver-layer failure mode outside the app's control. The operational
mitigation is to restart WisprClone after any GPU driver update, and to
expect at most one transient Ollama failure that heals itself.

## 2026-08-29 — mine_segment_polish.py UnicodeEncodeError on CJK/Cyrillic output

Surfaced during the analysis_tools/ relocation testing. When piped output
includes a transcript containing CJK or Cyrillic characters and no
console encoding is set, the script hits a UnicodeEncodeError. It's
pre-existing, not caused by the move, and was left alone per that
commit's relocation-only scope. PYTHONIOENCODING=utf-8 works around it
meanwhile. Open, low priority.

## 2026-08-29 — Moving the mining scripts broke their paths and imports

The relocation of the 7 mine_*.py scripts into analysis_tools/ broke all
of them two ways. Every script located the repo root's logs and config
via `BASE = Path(__file__).parent`, wrong the instant they moved a level
deeper, fixed to `.parent.parent`. And three scripts import `transcribe`
directly, which only works when the running script's own directory is on
sys.path, true next to transcribe.py and false after the move. The second
breakage wasn't in the initial scope and was caught in review before
merging. Fixed in b5bcde2, verified with real runs of all 7 scripts from
the new location, not just import checks.

## 2026-08-29 — Whisper repeated "Xeon" 73 times and cleanup read it as emphasis

Whisper hallucinated "Xeon" 73 times in a row, comma-separated, in one
dictation (2026-08-28). `_STUTTER` is deliberately written to skip
comma-separated repeats so real emphasis like "very, very important"
survives, which means it read the hallucination as emphasis and let all
73 through. Not a new failure mode. The 2026-08-23 "Let this happen" x4
case was the same thing, and that fix (trailing-silence trim plus
condition_on_previous_text=False) is still in place but evidently not
sufficient on its own. The corpus showed real speech tops out at 3x exact
repeats and the hallucination sits at 73x, nothing in between, so a new
`_RUNAWAY_REPEAT` regex collapses 4+ exact repeats of the same word,
comma or not, and logs a warning naming the word and count. Review caught
a real gap in the first draft before merge. It ran before
emphasis_words.txt loaded, so a protected word like "no" at 4+ repeats
would have been silently mangled despite the explicit opt-out. Fixed in
5c69461, verified against the real 73x case, the real 3x and 2x survivors,
the 4x boundary, and protected-word exemption. Update 2026-09-01: the root
cause turned out to be Whisper's fixed 30s windowing leaving a near-empty
tail window; see that date's entry. The regex stays as a backstop.

## 2026-08-28 — Desktop shortcut icon went blank

The Aug 24 cleanup pass (c9b0ae0) removed wisprclone.ico as an unused
tray-icon asset after correctly confirming the tray icon is drawn at
runtime in ui.py, not loaded from a file. But the sweep only checked the
repo, and the Desktop shortcut's IconLocation still pointed at that exact
path, a reference living outside the repo where nothing in-repo would
surface it. The desktop icon went blank until the file was restored from
git history. Fixed in 4a91572.

## 2026-08-28 — Smart App Control blocked PyAV's DLL and killed the app at startup

Windows Smart App Control started blocking `av\audio\frame.pyd` (PyAV, a
faster_whisper dependency) with no local trigger. No Windows update, no
file change, the same file had run clean for a week, and the Code
Integrity event log showed it had never been blocked before. A Fable
deep-dive confirmed this is documented Smart App Control behavior, not a
bug on Microsoft's side. Cloud reputation verdicts on unsigned binaries
are cached with an expiry and requeried around reboot/logon, so a
previously-fine file can flip to blocked with no local cause, and no
per-app allowlist exists short of turning Smart App Control off entirely.
The fix is narrower than that. `av` is only used by faster_whisper's
decode_audio(), which this app never calls (every transcribe() call
passes a numpy array, never a file path), so transcribe.py now wraps
`import av` in a try/except that stubs a placeholder module into
sys.modules when the real import fails, logging a warning with the real
exception text. Tested against the live block, which had moved to
`av\codec\codec.pyd` by commit time, confirming the block roams within
the package. Fixed in a445ba4. Known limitation, no stub is possible if
Smart App Control ever targets a load-bearing unsigned binary like
ctranslate2 or onnxruntime.

## 2026-08-27 — Stray leading space on nearly every paste

Dictated text almost always started with a space, invisible in a chat box
that trims on send but genuinely there. The leading-space decision was
keyed off `self.last_hwnd is None`, true exactly once per app run, rather
than off whether the destination field had anything in it, so every
dictation after the first got a space prepended unconditionally. The fix
reuses the continuation-stitch logic's UI Automation read of the focused
field's real text, no space for an empty or whitespace-terminated field,
a space when there's real trailing content. The old special case was also
subtly wrong the other way, skipping the space when the first dictation
of a session landed in a field with prior content. Unreadable fields and
terminals keep the old always-space behavior deliberately. Fixed in
e5405bf.

## 2026-08-27 — A context menu opening mid-PTT swallowed the whole dictation

Holding PTT and accidentally right-clicking a context menu open made the
entire dictation vanish. No paste, no repaste pill, nothing logged. An
open menu (native Win32 modal loop or a Chromium/Firefox popup) eats the
injected Ctrl+V instead of the text field, the 300ms clipboard restore
then wipes the only copy, and the existing landed-check (caret_visible())
stayed quiet because the field behind the menu never lost its caret.
Deterministic, every affected dictation failed the same way. A competing
theory (the right-click physically disturbing the held PTT button) was
ruled out because the mouse hook filter ignores non-PTT buttons and that
mechanism would predict a truncated paste, not total silence. Fix:
paste_blocked() detects an open menu three ways (menu-mode flags,
mouse-capture ownership, UIA focused-menu element) and skips the
keystroke, forcing the repaste pill instead, with continuation state left
intact (782fefd). Live testing the same day showed the first version's
behavior (poll up to 5s, auto-paste the instant the menu cleared) was
wrong for real usage, where the interrupted dictation should be something
to click on, not text landing unprompted. The poll was deleted in favor
of one instantaneous check, which also makes the pill appear immediately
(ae64bfa). Fixed. A menu that opens and fully closes before transcription
finishes is still invisible to this, a much narrower window.

## 2026-08-27 — idle_close_s raised over a clipping theory, reverted same day

A latency review flagged the 10s mic idle-close as a first-syllable
clipping risk. At 10s the mic suspended between nearly every pair of
dictations, so almost every dictation started with a 50-300ms device
reopen and an empty pre-roll, and the value was raised to 300s (7b135b1).
Direct feedback the same day established the diagnosis was theoretical.
Across the entire life of the 10s value, before and after the change, not
a single felt clip of a first word ever happened, while the mic indicator
staying lit for up to 5 minutes was a real, felt cost. The mistaken
change is the bug here. Fixed by reverting in 8b2cf38.

## 2026-08-27 — mine_streaming.py overstated streaming's latency win about 4x

The felt-latency model in mine_streaming.py charged polish only against
the final chunk's share of characters, quietly assuming per-segment
polish already worked, the exact assumption the segment-polish experiment
ruled out the same day. The correction was described in prose in that
entry but never actually made in the script. Once fixed (polish charged
in full on both sides, plus an explicit win column), the re-run over 160
real toggle records showed a 0.14s median win at the 500ms front-runner
where the old table implied roughly 4x that. The corrected numbers drove
the decision to shelve the streaming build. Fixed in 5f551a7.

## 2026-08-27 — qwen silently dropped whole sentences, uncaught by any guard

Replaying all 405 corpus cases against the live qwen2.5:7b-instruct
config showed 3 dictations (0.7%) lost a whole sentence or
meaning-bearing clause outright, caught by none of the ratio, question,
or profanity guards. Real content loss, distinct from the profanity-drop
mode already fixed. Fix: `_lost_sentence()` in `_polish()`. A sentence
counts as surviving only if at least half its content words appear
anywhere in the output, with stopwords, filler, and digits excluded so
legitimate edits can't trip it, and the first failing sentence rejects
the polish result and ships raw text (polish_status=dropped_sentence).
Verified with exact reproduction of all 3 real drops and zero false fires
across the 405 replayed cases. Fixed in 9c01ad1.

## 2026-08-27 — dolphin-mistral runaway generation with no length cap

Two inputs under 3.5s of audio sent dolphin-mistral into runaway
generation during the replay, 170s producing 25k+ characters ("Damn" was
one input) before the ratio guard saw the result. The guard only patched
over the root cause, which was that the Ollama request had no
num_predict, so nothing bounded generation length at all. Fix: a cap
derived from the input, max(64, len(text)/4 * max_ratio), reusing the
existing [polish] max_ratio so it scales with the dictation. Verified
against the real "Damn" case, dolphin still misbehaves (fabricates a fake
dictation) but stops at the 64-token floor in ~2.6s, the ratio guard
still rejects it, and raw text still ships. Harmless in live use
(both inputs sat under the polish gate) but real. Fixed in 856c6c3.

## 2026-08-27 — Polish silently stopped editing after the dolphin swap

The 8/25 swap to dolphin-mistral traded a real problem for a worse one,
and nothing logged it until the new diff logging made it visible. A
dictation came back completely unpunctuated despite polish_status=ok,
reproduced byte-identical across three prompt variants, and across every
polished dictation since the swap 77% came back with zero edits. A
405-case offline replay of both models showed dolphin no-ops 71% of
dictations vs qwen's 31%, worst exactly in the 300-600 char range polish
exists for. The latency reasoning behind the original swap was also
wrong. The "qwen is 2.5x slower" reading was a cold-model-load artifact,
and warmed medians are a wash (0.97s vs 0.95s). Swapped back to qwen, and
since the replay showed prompt-based swear preservation doesn't hold
reliably for either model, the prompt approach was replaced with a
deterministic swear-count guard. Count profanity in vs out, reject and
ship raw on any drop (polish_status=dropped_profanity). Fixed in 1aa1eee.

## 2026-08-27 — _STUTTER silently corrupted every legitimate "that that"

The pre-WisprClone Wispr Flow corpus (2,291 dictations) contains 12
legitimate "that that" uses ("now that that's out of the way").
history.log since WisprClone went live contains zero, because _STUTTER
had been silently collapsing every one, corrupting the grammar roughly
once every day or two at current dictation volume. The bug stayed
invisible for a week because the regex layer left no log trail for
mine_polish to audit. Fixed by adding "that" to emphasis_words.txt
(applies live), and the observability hole was closed separately.
clean_text() now logs the same raw/out diff block as polish whenever it
changes text (296ddea). Fixed.

## 2026-08-27 — ~0.25s of nearly every dictation was GPU idle clock ramp

A fresh-eyes latency review explained a standing discrepancy. The live
PTT whisper median was 0.52s while back-to-back benchmarks measured
0.33s, and the gap was the GPU idling its clocks down between dictations,
which sit minutes apart in real use. The same 7s clip measured 0.56-0.61s
after 45s of GPU idle vs 0.30-0.33s repeated immediately. Fix: a warm
sentinel enqueued at record start transcribes 1s of zeros and discards
it, so the clock ramp happens while the user is still talking (bfad38d).
Live verification then showed the idle-bench assumption wrong under real
desktop load. The boost held only ~2s after the warm, not the 4-5s the
bench suggested, leaving ~4s holds a coin flip. A bounded re-warm loop
(every 2s while recording, giving up 15s in) closed that (e3cdc71).
Verified from clock-gated cold states, warmed dictations land at the
0.26-0.28s hot floor. Fixed.

## 2026-08-26 — Repo docs had 9 real mismatches, one wrong since the first commit

A Sonnet review pass plus an independent Fable verification checked all
tracked files against actual code, config, and git history and found 9
real doc/code mismatches. Stale CLAUDE.md file lists and format strings,
a SETUP.md model recommendation whose reasoning no longer applied, stale
README claims including "no network calls," and one Fable-only catch:
README and SETUP.md both said "double-tap Right Ctrl" for toggle mode,
wrong since the very first commit, it has always been a single tap. All
fixed in 582f29f, and the incident produced the standing convention that
doc consistency is checked on every push.

## 2026-08-26 — The swear-preservation fix wasn't actually holding

The first real run of mine_polish.py (180 polish diff pairs) found the
2026-08-25 profanity fix, previously considered resolved, was still
leaking. 4 dropped "fuck", 4 dropped "shit", 1 dropped "damn", including
one the same morning the audit ran. The earlier 3-dictation live
spot-check that looked clean simply wasn't representative of the real
rate. Found in 9103b01 and deliberately not chased at the time (low
frequency, plenty of real swears surviving). Closed for good the next day
by the deterministic swear-count guard in 1aa1eee, which rejects any
polish result that drops a profanity word.

## 2026-08-26 — Silent polish failures looked identical to genuine no-ops

A question about one dictation's missing commas exposed a real log
ambiguity. A job where polish ran and decided no edit was needed looked
identical to one where polish silently failed and fell back to raw, both
just showed raw == text. Mining the full log (687 jobs, 272 with polish
gated in) found two real hidden failures among the ten longest zero-edit
dictations, a 183.8s dictation that hit an unhandled exception and a
106.1s one that timed out at the 30s ceiling. Fix: `_polish()` returns
(text, status) and the job line carries polish_status= (ok, skipped,
suspicious, dropped_question, timeout, error). Fixed in 839c21c.

## 2026-08-25 — Diverging-restart cleanup rule unreliable at temperature 0

A polish prompt rule meant to catch a diverging-wording restart ("I want
to grab, I want to get the keys" -> "I want to get the keys") tested
clean 3/3 offline on short text but failed on a real, longer live
dictation, and re-running that exact sentence 4 more times gave a third,
different, still-wrong result each time. Root cause is GPU float
non-determinism. Temperature 0 isn't truly deterministic on near-tied
logits, and this sentence lands exactly there, the model's confidence
split three ways with no reliable winner. Not harmful (worst case is a
no-op or partial edit, never corruption), just not solid enough to ship.
The rule was reverted out of POLISH_PROMPT. Open.

## 2026-08-25 — _STUTTER collapsed intentional emphasis

The stutter-collapse regex used to collapse any doubled word
unconditionally and silently, so "very, very important" pasted as "very
important" with no log trail. Fixed by making it comma-aware (a comma is
Whisper's own signal the speaker paused and repeated on purpose) plus a
new emphasis_words.txt for the fast no-pause emphasis the comma heuristic
can't cover. Verified live, "saw saw" still collapses and "very, very
important" survives. Fixed in b0556cf. The non-comma legitimate-repeat
gap resurfaced later with "that that" (see the 2026-08-27 entry).

## 2026-08-25 — qwen sanitized profanity despite the prompt

qwen2.5:7b-instruct was censoring dictated speech despite the polish
prompt's keep-the-speaker's-wording rule ("dog shit" -> "rejected",
"weird shit" -> "weird"), inconsistently within the same session.
Temperature 0 vs 0.1 A/B testing showed output still varied at temp 0
(GPU float non-determinism on near-tied logits), proving the model was
confidently choosing to censor, not randomly guessing. Fixed at the time
by swapping to dolphin-mistral with an explicit preserve-all-profanity
prompt rule (4608676). That fix later proved both leaky (see 2026-08-26)
and a bad trade overall (see the dolphin no-op entry). The durable fix is
the deterministic swear-count guard in 1aa1eee.

## 2026-08-24 — A 183.8s dictation silently pasted raw after an 8s polish timeout

Day one of genuinely long dictations found the ceiling. A 183.8s
dictation (2,508 chars) hit the 8s polish timeout and pasted raw, and the
silent fallback made it read like polish did a bad job when polish never
ran. The measured cost model (polish_s ~ 0.15 + 0.0035/char) puts 2,500
chars at ~9s, so the timeout guaranteed failure on long input. Fix:
timeout raised to 30s, derived from max_recording_s bounding the worst
case (the fail-fast the 8s bought was mostly illusory on loopback, since
Ollama being down refuses instantly). Polish failures now flash the pill
red instead of failing silently, and a timeout kicks a background re-warm
so a cold-load failure heals itself for the next dictation. Fixed in
faec567.

## 2026-08-24 — Polish was running at Ollama's 4096-token default context

The polish request sent no num_ctx, so it silently ran at Ollama's 4096
default (verified live via /api/ps). The looming failure was nasty. Past
~7,500 chars of dictation, Ollama truncates the front of the prompt,
which is the instructions, and the model free-runs on bare dictation text
with nothing in the API response admitting it. Never actually triggered,
fixed preemptively with num_ctx=8192 (faec567). The fix introduced its
own regression, caught live. The warmup request sent no options, loading
the model at 4096, so the first real polish after every restart forced a
full reload at 8192, measured at 4.11s on a two-sentence clip. Warmup now
sends the same num_ctx as real requests (05affcd). Fixed.

## 2026-08-24 — The pill is invisible to every GDI screen capture

Found while trying to screenshot the pill. PrtScn, PIL ImageGrab, and
BitBlt even with CAPTUREBLT all come back without it, because
UpdateLayeredWindow content just isn't there on the GDI capture path.
Diagnosed only, platform behavior, no fix. Pictures of the pill come from
rendering Pill._render offline and compositing at _ALPHA.

## 2026-08-23 — requests to localhost ate ~2s of every polish call

Polish latency was assumed to be model cost. It wasn't. `requests` to
`localhost` on Windows tries IPv6 ::1 first and burns ~2s per call before
falling back to IPv4 where Ollama actually listens. Hardcoding 127.0.0.1
cut polish from a flat ~2.3-3s to ~0.6-1s, the biggest single win of the
day. Fixed in 9d4bb65.

## 2026-08-23 — Polish turned a question into a statement

The polish pass rewrote a dictated question as a statement. The prompt
was rewritten with hard rules forbidding dropping, merging, or reordering
sentences, changing questions, and (restored after review) adding
anything, and live diffs of every polish edit are now logged for
auditing. Fixed in 9d4bb65. A deterministic dropped-question guard backs
this up in code.

## 2026-08-23 — Whisper end-of-clip hallucination, "Let this happen" x4

Whisper hallucinated "Let this happen" repeated four times at the end of
a clip. Fixed with trailing-silence trim before transcription plus
condition_on_previous_text=False (9d4bb65). Both are still in place, but
the 2026-08-29 "Xeon" x73 case proved they aren't sufficient on their own
for this failure mode, which is now also backstopped by the
_RUNAWAY_REPEAT guard (5c69461). Fixed.

## 2026-08-23 — Seven latent defects fixed out of a full-branch code review

A high-effort review of the whole branch produced 10 verified findings, 7
fixed the same day. The standouts were data-loss and audio-corruption
risks. Teardown didn't drain live recordings or in-flight jobs, so a tray
Restart could eat a dictation. The trailing-silence trim threshold was
uncapped, so a mouse-click pop could cut off quiet trailing speech. The
rest were warmup getting its own bare-load request and generous timeout,
proxy environment variables ignored for the Ollama call, the relaunch
guarded with a schtasks fallback, decode kwargs unified, and a stale
discard flag cleared on record start so a fast double-tap couldn't eat
the next recording. Fixed across 0ceffee, 240ab9b, and 9d4bb65. Deferred
at the time were a sub-32ms edge race (still deferred, the streaming
redesign that would have fixed it properly was later shelved) and a
sentence-count polish guard, which eventually landed as `_lost_sentence()`
in 9c01ad1.

## 2026-08-23 — Ragged pill edges

The pill's edges rendered ragged because the old tk-canvas path used
color-key transparency, which is binary per pixel and can't antialias.
Rewritten so PIL draws each frame at 4x, Lanczos-downsamples, and pushes
via UpdateLayeredWindow with per-pixel alpha. Transparent corners became
click-through as a bonus. Fixed in f5b1e86.

## 2026-08-23 — App stopped auto-starting at boot

The app quietly stopped launching at logon. Windows silently skips
Startup-folder shortcuts whose target carries the RUNASADMIN compat flag,
which this exe needs so dictation reaches elevated windows. No error, no
log, the shortcut just never runs. Fixed by replacing the shortcut with a
Task Scheduler task (RunLevel Highest), a system change with no code
commit.

## 2026-08-22 — Quiet mic capture was hurting accuracy

The mic sits 2-2.5 ft away and was capturing around -17 dBFS, hurting
transcription accuracy. Fixed by normalizing quiet recordings toward a
target peak before transcription (f457c5e).

## 2026-08-22 — Small UI fixes

Three small defects fixed in one day's pass. The tray word counter could
freeze, the tray menu's hover-highlight misbehaved, and the repaste popup
appeared even when pasting into a terminal, where it shouldn't. All
fixed 2026-08-22.

## 2026-08-21 — Startup mic guard

Day one's baseline entry names a "startup mic guard" fix with no further
detail in LOG.md itself; the commit (a77577b) is titled "Guard the startup
mic open so a missing device can't kill the app." A missing or unavailable
mic device at startup could kill the app before anything else initialized.
Fixed by guarding the startup mic open.

## 2026-08-21 — Day-one polish and punctuation bridging pulled for bad output

The first LLM polish pass (llama3.2:3b) was added, disabled, and removed
entirely the same day. Latency plus word-substitution risk outweighed the
benefit. Punctuation bridging between consecutive dictations met the same
fate after false positives in chat use. Both removals were the fix at the
time, and both ideas were later rebuilt properly, polish revived
2026-08-23 with guards and logging, bridging replaced 2026-08-25 by UI
Automation continuation stitching that reads the field instead of
guessing from a timer. A corrections.txt regex-template fix also landed
the same day. Fixed.
