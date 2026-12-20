# Analysis results

Running record of every offline test run against the retained dictation
audio and the logs: what was compared, the numbers, and the call. Newest
first, same shape as LOG.md. LOG.md keeps the decision and why; this file
keeps the tables. The data behind each entry sits in a dated folder next to
this file (`2026-09-01/` and so on) and is gitignored, since it holds full
dictation transcripts. The scripts that produced a set sit in the same
folder, also untracked. Only this README is committed.

Method common to all of these: no human-transcribed ground truth exists, so
"accuracy" is measured as disagreement between candidates plus a read of
what the disagreements are. Whisper baselines always run through the live
app path (`Transcriber.pipe` with the app's decode options and prompt;
hotwords before 2026-09-02).

## 2026-12-20 — TheWhisper vs large-v3-turbo

TheStage AI's fine-tune of large-v3-turbo, so the same size and design as the
live model, with a word error rate of 5.65 against turbo's 8.75 on the Open
ASR Leaderboard. Converted to CTranslate2 (float16) and run through the live
pipeline over all 1,256 clips since 10-30 with the same prompt, decode options
and library build, so only the model and its own tokenizer differ. The bar for
switching was written down before any output was seen. Call: stay on turbo.

| | turbo | TheWhisper |
|---|---:|---:|
| ordinary misheard words fixed (of 21, bar was 5) | 0 | 3 |
| misheard names right, old corrections (of 27) | 0 | 5 |
| misheard names right, new corrections | 19 | 18 |
| word disagreement (of 26,887 turbo words) | | 2.3% |
| clips identical after lowercasing/stripping punctuation | | 968 (77%) |
| clips ending without . ! or ? | 4 | 0 |
| clips with a digit | 118 | 141 |
| clips with um/uh, before cleanup | 6 | 150 |
| clips with "you know" | 32 | 57 |
| clips saying a phrase twice running, as pasted | 16 | 53 |
| clips with gonna/wanna/gotta | 26 | 1 |
| repeat loops, empty outputs, no-speech drops | 0 | 0 |
| wall median, p95 (100 clips, taking turns) | 0.254s, 0.401s | 0.253s, 0.384s |

Outside the 48 known mistakes, 269 clips changed. 156 of those differed only
in style (fillers, "gonna" to "going to", digits). Of the other 113, 80 were
read blind:

| | clips |
|---|---:|
| TheWhisper's words make more sense | 5 |
| turbo's words make more sense | 22 |
| TheWhisper writes down a stumble turbo leaves out | 24 |
| turbo writes down a stumble TheWhisper leaves out | 0 |
| can't tell | 29 |

The stumbles gave some pairs away, so the read was only partly blind. Four of
the word calls were close enough to be ties, two each way, and dropping them
leaves 3 and 20. The read also leaves out the known mistakes, where turbo is
wrong by definition. Scaled to all 113 clips and with its 3 fixes added back,
the words come to about 10 better and 31 worse.

On 15 of the 18 ordinary words it didn't fix, it wrote the same wrong words as
turbo. What the fine-tune mostly changed is how literal it is. False starts,
doubled words and fillers that turbo drops all get written down, which may
well help a benchmark score and hurts text that gets pasted. Its tokenizer
swaps 582 rare English tokens for other scripts, so it can't share turbo's.
Setup and the bar are in `2026-12-20/thewhisper_notes.md`. Scripts:
`prompt_vocab_test.py`, `prompt_vocab_score.py`, `model_checks.py`,
`timing.py`, `blind_sheet_model.py` and `blind_score_model.py`.

## 2026-12-20 — Refreshed prompt names vs corrections.txt

Question: most visible mistakes since October are misheard names, and the
Whisper prompt still carries September's. Does refreshing it fix them? The
test set is 48 clips with a wrong word whose right version is clear from
context (27 names, 21 ordinary words), found by reading all 1,256 dictations
since 10-30. The refreshed prompt names what was being missed (Immich,
Tiingo, Wazuh, updoc, OnlyOffice and a few more). A second idea, adding the
last three pastes to the prompt as context, ran alongside. Everything is
scored as it would paste, with corrections.txt as it was and with 24 checked
lines added. Under today's prompt the replay reproduced all 48 mistakes and
1,245 of the 1,256 live pastes exactly.

| names fixed of 27, words fixed of 21 | old corrections | new corrections |
|---|---:|---:|
| today's prompt | 0, 0 | 19, 0 |
| refreshed prompt | 13, 2 | 19, 2 |
| today's prompt + recent pastes | 5, 1 | 20, 1 |
| refreshed prompt + recent pastes | 11, 2 | 20, 2 |

Five of the eight names left are Immich, which corrections can't map because
"image" is a real word. Prompts barely reach it either. One written for
exactly those eight got two of them, and one that mentions nothing but Immich
fixed 2 of its 5 clips.

Both columns flatter, since the list and the refreshed prompt were written
from these same mistakes. Had each been updated the moment a misspelling or a
name first turned up, corrections would have caught 8 of the 27, the prompt
12, and the two together 13. The prompt leads there because it covers every
misspelling of a name, where a correction line covers one. It gives most of
that lead back on clips that were already right:

| all 1,256 clips, new corrections in | refreshed prompt | today's + recent pastes |
|---|---:|---:|
| clips with a word changed | 53 | 90 |
| spelling only ("all right", split compounds) | 14 | 33 |
| the rest, read blind: better, worse, can't tell | 6, 7, 26 | 5, 9, 43 |
| better and worse outside the 48 error clips | 3, 6 | 1, 8 |
| names inserted where they weren't said | 0 | 0 |
| clips ending without . ! or ? (today's prompt: 4) | 5 | 18 |
| wall median (today's prompt: 0.245s) | 0.246s | 0.247s |

The blind read had text and no audio, so "better" means one version made
sense and the other didn't. Call: leave the prompt alone and fix mishearings
in corrections.txt as they turn up, which takes no restart. The September
names do no harm where they are. WisprClone, Fable, SOQ and CLAUDE.md came up
exactly as often under the prompt that dropped them, so they weren't being
inserted. Ordinary misheard words hardly move under any prompt (2 of 21), so
those need a better model or nothing. Scripts: `prompt_vocab_test.py`,
`prompt_vocab_score.py`, `blind_sheet.py`, `blind_score.py` and
`forward_check.py` in `2026-12-20/`.

## 2026-12-20 — Start-sound mute and the first word

Question: does muting the start sound out of the recording cost first words?
The app silences 230ms of the buffer, counted from the first captured audio
block and not from when the sound plays. The mic is asleep at 83% of presses
and takes 75 to 175ms to wake, so on those presses part of the mute lands
after the sound has finished. Replayed the first 6s of the 989 retained clips
recorded before the sound existed, since their openings are intact, with the
mute applied the way the app does it and with the window ending when the
sound does. Scored on the first three words of each clip.

| | opening word changed |
|---|---:|
| same audio run twice | 0 |
| today's mute | 8 (0.8%) |
| mute timed to the sound | 6 (0.6%) |

All 8 came from the 750 clips where the mic would have been asleep, none from
the 239 where it was awake. Call: no change. The mismatch is real but costs
under 1 opening in 100, and fixing it would save about 2 of the 8. Data:
`2026-12-20/cue_mute_replay.py`, `cue_mute_score.py`, `cue_mute_replay.json`.

## 2026-09-06 — Paragraph-break pause threshold

Question: does pause length between speech segments in long (1-2 minute)
toggle dictations support a clean threshold for inserting paragraph
breaks? Read from vad_shadow.log's "300" bucket (finest Silero merge
setting, so a gap between consecutive segments is a real measured pause
of 0.3s or more), toggle mode only. Corpus: 1806 total records (428
toggle, 1378 ptt); 75 toggle dictations at audio_s >= 30s, 35 at >= 45s
(the long-dictation case this feature targets), 22 at >= 60s.

| long dictations (audio_s >= 45s, n=35) | |
|---|---:|
| gaps found | 275 |
| min | 0.35s |
| median | 0.64s |
| p75 | 0.96s |
| p90 | 1.57s |
| p95 | 2.49s |
| max | 5.19s |

Histogram: 30% of gaps land under 0.5s and 46% between 0.5-1s, so 76% of
all pauses in a long dictation are under a second - ordinary breath gaps,
not the kind of pause a topic change would produce. Only 12% of gaps sit
above 1.5s (1.5-2s 5.5%, 2-2.5s 1.5%, 2.5-3s 2.2%, 3s+ 2.5%).

| threshold | has any break | mean breaks/dictation | median breaks/dictation |
|---|---:|---:|---:|
| 1.00s | 49% | 1.89 | 0 |
| 1.25s | 43% | 1.31 | 0 |
| 1.50s | 37% | 0.91 | 0 |
| 1.75s | 29% | 0.60 | 0 |
| 2.00s | 23% | 0.49 | 0 |
| 2.50s | 20% | 0.37 | 0 |
| 3.00s | 11% | 0.20 | 0 |

Every threshold from 1.0s to 3.0s has a median of zero qualifying gaps
per dictation. Fewer than half the long dictations ever cross even the
lowest threshold tested, and the mean sitting above zero is a handful of
dictations with several long gaps pulling the average up, not a
consistent pattern across the set. Spot-checked the 8 longest dictations
that actually carry "300" data (253 of 1806 records predate that
bucket and were excluded; the true longest clips in the corpus, 90-180s
from 2026-08-24/25, only logged 500/700/1000ms buckets and have no
usable gap list). Most gaps in those 8 cluster in the 0.3-1.5s range
with an occasional 2-5s outlier, and nothing in the raw numbers
distinguishes a topic-change pause from a mid-thought breath - an
outlier gap is as likely to sit next to another gap a half-second away
as to stand alone.

Call: the data doesn't support a clean threshold. No candidate from
1.0-3.0s produces a break in a majority of long dictations, and even
where one fires, the shape (median 0, mean under 2) means most
dictations would get zero or one break rather than the several splits a
1-2 minute recording would need to read as more than one flat
paragraph. The corpus is also thin at this length (35 toggle dictations
>= 45s, 22 at >= 60s) for calling a threshold with confidence either
way. Script: `mine_paragraph_breaks.py`, output:
`2026-09-06-paragraph-breaks/output.txt`.

## 2026-09-04 — Canary-1B vs large-v3-turbo

1274 clips (turbo's current full corpus; the retained corpus itself grew to
1283 mid-run, 9 with no baseline). NVIDIA's plain Canary-1B, a NeMo
`EncDecMultiTaskModel` (attention encoder-decoder, no LLM decoder) - not
`canary-qwen-2.5b`, already rejected for its Qwen decoder normalizing
speech into clean written text. API confirmed from the installed NeMo
3.0.0 source itself (`transcribe()`'s own docstring names the exact call
used here the "legacy Canary-1B API"), English ASR with `pnc="yes"`. Sonnet
agent, main chat supervising, no nested sub-agent or monitor. Call: stays
on turbo, same as every candidate before it, but for a different mix of
reasons than the Qwen-decoder models - this one gets casing and
punctuation right without a normalization problem, and still loses on
digits, the hotword, latency, and a long-clip content-drop that's worse
here than anywhere else tested.

| | turbo | Canary-1B |
|---|---:|---:|
| word disagreement (of 28,928 turbo words) | | 7.5% |
| clips identical after lowercasing/stripping punctuation | | 61% |
| wall median | 0.24s | 1.25s |
| wall p95 | 0.48s | 5.41s |
| fit, per audio second | 0.011s | 0.153s |
| whole pass | 350s | 2336s |
| slower on | | 1274 of 1274 clips |
| clips with any capital letter | 1273 of 1274 | 1273 of 1274 |
| clips with . ! or ? | 1258 of 1274 | 1261 of 1274 |
| clips returned empty | 0 | 0 |
| turbo has a digit, Canary loses it | | 141 of 141 digit-bearing clips |
| clips with um/uh | 6 | 10 |
| clips with "you know" | 59 | 73 |
| wrote WisprClone for the hotword | 19 of 19 | 0 of 19 |
| GPU memory | | ~7.9-8.0 GB |

Disagreement by length: 5.4% under 10s, 4.9% at 10 to 30s, 16.5% over 30s -
the same long-clip spike every candidate with an autoregressive decoder has
shown, and the worst version of it yet. Casing and punctuation are the one
real point in this model's favor over every other non-Whisper candidate:
no normalization defect, capitals and terminal punctuation land at
essentially turbo's own rate, because there's no LLM decoder here to
flatten the text the way Canary-Qwen's, ARK's, and Granite 3.3's did.
Everything else repeats or worsens the pattern. Digits are not just
sometimes lost, every single one of 141 digit-bearing clips came back with
the number spelled out ("4060 Ti" to "four thousand and sixty Ti", "5090"
to "fifty ninety", "2026" to "twenty twenty six", "95%" to "ninety five
percent") - a complete loss where Granite 4.1 only lost 7 of 144. The
WisprClone hotword failed all 19 times it came up, always "Whisper Clone"
or "WhisperClone", the same rewrite as every prior candidate. "Alright" to
"all right" was the single most common diff (47 clips), well above what
any earlier round showed.

Long-clip content-dropping, checked directly before the full pass and
confirmed at scale after it: every one of the 11 retained clips over 60s
lost a real chunk of the transcript, not just the longest one. Word-count
ratios (Canary words / turbo words) ran 0.61 to 0.85 across all 11, three
of them under 0.65 - a whole sentence or two silently missing from the
middle of the clip, occasionally bridged by repeating an earlier sentence
verbatim rather than admitting the gap. Canary-Qwen's round found this on
one 76s clip; here it's the rule, not the exception, for anything past a
minute. One clip surfaced a separate reliability problem worth flagging on
its own: a 23-second clip where turbo (correctly) heard only "thank you"
came back from Canary as roughly 130 repeated "four"/"five" tokens - a
runaway hallucination on a mostly-silent clip, the kind of failure
Whisper's own no-speech-probability guard exists to catch and Canary has
no equivalent for. Fillers were kept and slightly over-produced rather than
dropped (um/uh 10 vs turbo's 6, "you know" 73 vs 59, some of them inserted
into passages turbo transcribed without one). Profanity survived close to
turbo's own counts (fuck 34/37, shit 28/27, damn 7/8). Setup notes in
canary1b_install_notes.md; data in
`analysis_tools/results/2026-09-04/canary1b_*` (gitignored).

## 2026-09-04 — ARK-ASR-3B vs large-v3-turbo (smoke test only)

23 clips (same smoke-test set as the Moonshine round, including its 3
digit-bearing and 3 WisprClone-hotword clips), not a full pass - the
digit/hotword/casing pattern was unambiguous by the smoke test, matching
what stopped the Granite 3.3 and Moonshine rounds early. `Audio8/ARK-ASR-3B`
(current #1 on the Open ASR Leaderboard, 5.04% WER): Whisper-style encoder
+ MLP adapter + Qwen decoder via custom `arkasr` remote code
(`trust_remote_code=True`), same architecture family as Canary-Qwen 2.5B.
Sonnet agent, main chat supervising, no nested sub-agent or monitor. Call:
reject - repeats Canary-Qwen's pattern and is worse on casing than any
prior candidate including Granite 3.3.

| | turbo | ARK-ASR-3B |
|---|---:|---:|
| word disagreement (of 465 turbo words, smoke sample) | | 11.0% |
| digit-bearing clips that kept the digit | | 0 of 4 |
| wrote WisprClone for the hotword | 3 of 3 | 0 of 3 |
| clips with any capital letter | | 1 of 23 |
| clips with . ! or ? | | 22 of 23 |
| wall (smoke sample total) | | ~4.9x turbo |
| wall ratio past 15s clips | | 6-7.4x turbo |
| GPU memory | | ~7.5-7.6 GB |

Digits: "4060 Ti" -> "forty sixty t i" (three separate clips), "10 p.m."
-> "ten p. m.", "10 year old" -> "ten year old" - spelled out every time,
no exceptions. Casing is the standout failure: 22 of 23 clips came back
with zero capital letters anywhere, not sentence starts, not proper nouns
("nvidia", "claude", "afghanistan" all lowercase) - worse than Granite
3.3's own all-lowercase result, since 3.3 at least had no punctuation
either and this one half-looks paste-ready with periods and question marks
sitting in an otherwise uncapitalized sentence. One 37.3s clip (past the
model's 30s encoder window) transcribed cleanly with no truncation -
long-clip handling was not the problem here. Model card names
`Audio8/ARK-ASR-3B` but its own example code uses `AutoArk-AI/ARK-ASR-3B`
(byte-identical config.json on both); needed `librosa` beyond the model
card's stated deps. Setup notes in ark_install_notes.md. Data: smoke-test
only, `analysis_tools/results/2026-09-04/ark_*`.

## 2026-09-04 — Moonshine Base vs large-v3-turbo (smoke test only)

23 clips (18 duration-spread 0.7s-24.2s, 5 targeted digit/hotword clips),
not a full pass - stopped at the smoke test once the latency numbers
answered the question the model was being tested for. Plain transformers
stack (`MoonshineForConditionalGeneration` + `AutoProcessor`, no
prompt/hotword mechanism at all - a "v2 streaming" line exists under a
renamed org but needs transformers built from git, not stable enough to
test). Sonnet agent, main chat supervising, no nested sub-agent or monitor
this round. Call: reject - not on accuracy, on the one thing it was being
tested for.

Casing, punctuation, and digits all pass clean for the first time of any
non-Whisper candidate: 22 of 23 clips got real capitals and sentence
punctuation (vs Granite 3.3's 0 of 990), and all 3 of turbo's digit-bearing
smoke clips ("4060 Ti", "10 year old") kept their digits. The hotword still
fails the same way as every prior candidate: 0 of 3 WisprClone clips
correct, always "Whisper Clone"/"WhisperClone" - Moonshine has no
hotword-biasing input to fix this with.

| | turbo | Moonshine Base |
|---|---:|---:|
| word disagreement (of 486 turbo words, smoke sample) | | 5.6% |
| wall median (smoke sample) | 0.232s | 0.316s |
| fit, fixed overhead | 0.169s | 0.093s |
| fit, per audio second | 0.0115s | 0.0475s |
| crossover point | | ~2.1s of audio |
| projected full-corpus wall time (1274 clips) | ~349s | ~671s (1.9x) |
| clips with any capital letter | | 22 of 23 |
| clips with . ! or ? | | 22 of 23 |
| wrote WisprClone for the hotword | 3 of 3 | 0 of 3 |

Moonshine's near-zero fixed overhead beats turbo below about 2 seconds of
audio, then loses steadily worse as clips get longer - 1.1x at 2.4s, 1.8 to
2x by 10-15s, 3.5x on a 24s clip. The corpus median is 5.7s and 906 of
1274 clips run 10s or longer, so the real-use average sits well past the
crossover. Setup notes in moonshine_install_notes.md. Data: smoke-test
only, `analysis_tools/results/2026-09-04/moonshine_*`.

## 2026-09-04 — Granite Speech 4.1 2B vs large-v3-turbo

1272 clips (turbo baseline extended to 1273, the full current corpus; one
new dictation landed mid-run). Same method and stack as the 3.3 round
(plain transformers, scratch venv, Sonnet agent, main chat supervising).
Call: stay on turbo. IBM's claimed fix for 3.3's normalized-text defect is
real - the model card's "ASR with punctuation" prompt row (not 3.3's
basic-ASR prompt, which still returns normalized text on 4.1 too) produces
genuine sentence case and punctuation - but the rest of the pattern from
every prior non-Whisper candidate holds: never gets the WisprClone hotword
right, still writes digits as words, and costs about 5x turbo's latency at
the median.

| | turbo | Granite 4.1 2B |
|---|---:|---:|
| word disagreement (of 28,909 turbo words) | | 2.9% |
| clips identical after lowercasing/stripping punctuation | | 70% |
| wall median | 0.24s | 1.22s |
| wall p95 | 0.48s | 5.36s |
| fit, per audio second | 0.011s | 0.18s |
| whole pass | 350s | 2346s |
| slower on | | 1270 of 1272 clips |
| clips with any capital letter | | 1263 of 1272 (99.3%) |
| clips with . ! or ? | | 1213 of 1272 (95.4%) |
| clips returned empty | 0 | 1 (a 4.6s "Thank you." clip) |
| turbo has a digit, Granite loses it | | 7 of 144 digit clips |
| clips with um/uh | 6 | 7 |
| clips with "you know" | 59 | 67 |
| wrote WisprClone for the hotword | 19 of 19 | 0 of 19 |
| GPU memory | | ~4.5-4.7 GB |

Disagreement by length: 3.5% under 10s, 2.7% at 10-30s, 2.0% over 30s - best
of every non-Whisper candidate tested so far, and the length curve runs the
opposite direction from 3.3's (which spiked over 30s from one catastrophic
empty result). "Claude" repeatedly heard as "Cloud"/"Clod" (including
"CLAUDE code" -> "Clod Code" in a dictation turbo got right), "grok" ->
"grock", one 2s clip hallucinated a Spanish sentence where turbo returned
nothing. Numbers as words throughout ("ten am", "eight hundred or nine
hundred", "Fable 5" -> "Fable V"). Profanity preserved close to turbo (fuck
33/37, shit 27/27, damn 7/8). Setup notes in granite41_install_notes.md;
the model card's prompt table is the whole story here - 3.3's basic-ASR
prompt still returns normalized text on 4.1, the punctuation-specific
prompt row is what actually fixes it.

## 2026-09-03 — Polish replay on the About Me interview's dictations (second confirmation)

Question: does the 9/1 polish-off call (69% no-op, 14% punctuation-only over
548 real dictations) hold up against a different corpus - the 31 dictations
from an interview session, longer and more coherent than typical toggle-mode
use? Same live model (qwen3.5:9b), same `_polish` prompt/options/guards,
replayed directly rather than read from logs (polish has been off since
9/1, so no new log pairs exist to mine).

| | |
|---|---:|
| dictations in the window | 31 |
| under min_audio_s=8s, never reach polish live | 4 |
| sent to the model | 27 |
| no-op | 24 (89%) |
| edited and accepted | 3 (11%) |
| rejected by a guard | 0 |
| wall clock / mean / median per call | 105.8s / 3.92s / 3.72s |

Higher no-op rate than 9/1's 69%, consistent with these being longer,
well-formed answers rather than the rambling short commands polish targets.
Latency ran well past the "~1s per dictation" estimate in config.toml's
comment - that figure was averaged over short dictations, and the model
generates its full output regardless of whether anything changes, so cost
scales with length; this corpus averaged 112 words per answer.

Of the 3 accepted edits: one fixed a stray mid-sentence period into a
comma, one dropped a filler "I guess" - both correct. The third resolved a
live self-correction ("most of my childhood, no, all of my childhood") by
deleting the correction and keeping the wrong value ("most"), inverting
the intended meaning. None of `_polish`'s four guards (ratio, dropped
question, dropped profanity, dropped sentence) catch a silent value-swap
like that - it's the same failure category that got qwen2.5:7b and
dolphin-mistral rejected earlier, surfacing again in the model that
replaced them.

Call: stay off. A second, independent sample lands on the same conclusion
as 9/1 - not enough benefit to justify the latency, and a real chance of a
silent, guard-invisible meaning change. Data:
`2026-09-03/interview_polish_replay.py`, `2026-09-03/output.txt`.

## 2026-09-02 — Chunk-join rule replay

Question: does the join rule proposed in the calibration entry below fix
the artifact joins without lowercasing real sentence starts or names? The
rule as built (`join_segments()` in transcribe.py): at a join where the
previous chunk didn't end with . ! ? (a trailing "..." is treated as a
cut and dropped), lowercase the next chunk's first word unless it is I or
I'm-style, a capitalized word from the Whisper prompt or a corrections.txt
target, a word with a capital past its first letter, or a word capitalized
mid-sentence elsewhere in the same dictation. Three checks, all against the
code that ships: 17 unit cases; every join from the 8s-chunk calibration
replay, with the whole-clip baseline transcript's case of the word after
the join as truth (clean only for clips under 30s, since the baseline of
longer clips carries production chunk joins of its own); and production
chunking (chunk_length 30) over every retained clip of 25s or more.

| calibration joins, clips under 30s (clean truth) | |
|---|---:|
| rule lowercased, baseline lowercase (fixed) | 156 |
| rule lowercased, baseline capital | 8 |
| of those, real regressions | 2 ("Spanish", "Thursday") |
| chunk capital kept, baseline lowercase (period-at-cut case, out of scope) | 63 |
| untouched and matching | 156 |
| not located in the baseline | 98 |

Of the 8 counted as regressions, 3 are the baseline showing the same
quirk under the old unpunctuated prompt ("playing Then what I would do",
"speeches How would that change"), 1 is a lookup drift, 1 ("Windows") is
protected in real use because the test feeds only 40-character tails and
the name appears mid-sentence earlier in the same chunk, and 2 are real: a
language and a weekday the prompt doesn't know. Joins where the previous
chunk ended in "...": baseline lowercase after 152, capital after 31, so
treating the ellipsis as a cut is right about five times in six.

| production chunking, clips of 25s or more | |
|---|---:|
| clips with 2+ chunks | 16 of 981 |
| joins | 18 |
| joins changed by the rule | 11 |
| changed joins that read wrong | 0 |

The 11 include "what kind of data... | Can be useful" to "data can be
useful", "It's going to be... | The last time" to "be the last time",
"read them, | And see" to "them, and see", and "a lot of... |
Micromanaging." to "of micromanaging."; "going to... | Jump Ship" became
"jump Ship", Whisper's own capital on Ship left alone. The two live clips
that started this ("feeling | Like", "noticing is... | That") both come
out as one sentence. Call: ship it. Exposure is about one join per 55
dictations at current lengths, fixed in 11 of 18, and wrong in roughly 1
of 80 words it lowercases. Data: `2026-09-02/join_rule_test.py`,
`join_rule_test.txt`.

## 2026-09-02 — Mid-sentence capitals are chunk-join artifacts

Question: where do capitals like "It stopped feeling Like it was built"
come from, and can a rule fix them without breaking real sentence starts?
Two measurements. First, a replay of turbo over every clip of 6s or more
with `chunk_length=8`, so the batched pipeline splits at natural pauses
and produces 586 chunk joins; for each join, whether the next chunk starts
with a capital, whether the previous chunk ended with sentence
punctuation, and whether the full-clip baseline transcript (same model,
whole context) had a sentence boundary at that spot. Second, four scripted
toggle dictations with a marked 1s or 4s pause, mid-sentence or between
sentences, plus the live 43s dictation that showed the quirk.

| | |
|---|---:|
| joins in the 8s-chunk replay | 586 (539 located in the baseline text) |
| next chunk starts with a capital | 496 of 586 |
| previous chunk ends without . ! ? | 79 |
| baseline has a sentence boundary at the join | 134 of 539 |
| artifact case: previous chunk unpunctuated, next chunk capitalized | 66 |
| of those, baseline says sentence boundary | 0 of 66 |

So a capital at the start of a chunk whose predecessor didn't end a
sentence was a continuation in every one of 66 cases. Whisper never
chooses to capitalize there; the chunk restart does. The gap between chunk
end and next chunk start is not a usable pause measure (513 of 539 joins
show 0 to 0.3s, because the VAD pads both sides), so a pause-length
threshold isn't needed and wouldn't work; the previous chunk's last
character is the whole signal. Live confirmation: the 43s dictation split
at 31.9s/34.2s exactly at "feeling | Like", and the first scripted clip
(31s, 1s mid-sentence pause) split at "noticing is... | That the pill",
Whisper ending the cut chunk with its trailing-off ellipsis. The other
three scripted clips stayed under the 30s chunk limit, so they never
split, and Whisper handled the same pauses correctly inside one window
(the 4s mid-sentence pause came out as plain "is that"). History.log has
8 "... Capital" cases in 2,186 pastes and 16 function-word capitals after
an unpunctuated word, so the quirk is rare overall and confined to
dictations over ~30s. Fix (proposed): at each chunk join, if the previous
chunk ends without sentence punctuation or with "...", lowercase the next
chunk's first word unless it's "I"/"I'm"-style or a proper noun from the
prompt or corrections; drop the cut ellipsis. Script: join_calibration.py.

## 2026-09-02 — Whisper prompt style: clean sentences instead of a bare hotword list

Same turbo model, same 981 clips, same batched path; the only change is
the prompt Whisper reads before decoding. The baseline is the hotword list
as config.toml has it ("WisprClone, Wispr Flow, Claude, ...", no sentence,
no period). Three variants fold the same hotwords into fully punctuated
sentences: the three-sentence example from the chat exactly as Uriah
pasted it back (no ClaudeMD, no digits), a three-sentence version with
ClaudeMD and a clock time in it, and a one-sentence version. Whisper imitates the style of its prompt, so the bet
was that a punctuated prompt yields punctuated output. It does, and it
does not cost accuracy, vocabulary, or latency. Call: adopted Uriah's three
sentences, with "and the CLAUDE.md file" folded in for the ClaudeMD
hotword (that addition untested; same shape as the tested prompts), as the fix for the polish-off trial's
dominant quirk, the missing final period.

| | baseline (hotword list) | Uriah's 3 sentences | long clean prompt | short clean prompt |
|---|---:|---:|---:|---:|
| clips ending without . ! or ? | 291 | 17 | 15 | 19 |
| of those, 6+ words (real sentences) | 198 | 7 | 7 | 7 |
| clips with um/uh | 9 | 4 | 4 | 6 |
| clips with "you know" | 58 | 53 | 55 | 56 |
| "WisprClone" spelled right | 9 | 15 | 14 | 13 |
| Claude/Fable/Ollama hits | 58 | 61 | 58 | 58 |
| empty outputs | 0 | 0 | 0 | 0 |
| word disagreement vs baseline | | 0.9% | 1.1% | 0.7% |
| clips word-identical to baseline | | 880 | 873 | 902 |
| wall median | 0.235s | 0.232s | 0.236s | 0.233s |

What the word-level diffs were, both variants: "alright" to "all right"
(Whisper's spelling under a formal prompt; the most common diff), "grock"
to "grok" (a fix), "standby" to "stand by", a few compounds fused
("biocomputing", "chasebank", "push2talk" in the long variant only). The
long prompt also splits some run-ons into two sentences ("Yeah, fuck it.
Give me one more."), the short one mostly just appends the period and a
comma or two; the short one is the lighter touch and the closer match to
the baseline. Hotword recall went up, not down, with the sentence framing.
The "whisper(clone) misspellings" row in prompt_style_report.txt is a
counting bug (negative values) and should be ignored. Scripts:
prompt_style_test.py and prompt_style_test2.py; outputs
whisper_results_prompt_<variant>.json.

## 2026-09-02 — Granite Speech 3.3 2B vs large-v3-turbo

981 clips (turbo baseline; Granite ran 990). Plain transformers stack
(AutoModelForSpeechSeq2Seq, bfloat16, greedy, max_new_tokens 1200) in a
scratch venv, Sonnet agent, main chat supervising; CUDA held through every
install this time. Call: stay on turbo. Granite's output is normalized
text: no capital letter in any of 990 clips, sentence punctuation in 21%,
so it would need a separate punctuation and casing model before anything
could be pasted. Beyond that it repeats the Canary pattern.

| | turbo | Granite 2B |
|---|---:|---:|
| word disagreement (of 19,583 turbo words) | | 5.0% |
| clips identical after normalizing | | 66% |
| wall median | 0.24s | 1.33s |
| wall p95 | 0.43s | 4.92s |
| fit, per audio second | 0.011s | 0.18s |
| whole pass | 257s | 1770s |
| slower on | | 980 of 981 clips |
| clips with any capital letter | 975 of 981 | 0 of 990 |
| clips with . ! or ? | 713 | 211 |
| clips returned empty | 0 | 1 (the 76s clip, nothing at all) |
| turbo has a digit, Granite none | | 26 clips |
| clips with um/uh | 9 | 13 |
| wrote WisprClone for the hotword | 9 of 13 | 0 of 13 |
| GPU memory | | ~5.9 GB |

Disagreement by length: 4.1% under 10s, 3.6% at 10 to 30s, 15.5% over 30s
(the empty 76s clip). Numbers as words throughout ("ninety percent",
"seven eight second", and "5090" as "fiftie ninety"); "alright" to "all
right" the single most common diff; profanity counts within one of turbo's.
Setup notes in granite_install_notes.md (torchaudio's loader wants
torchcodec; soundfile used instead). Load 8s, ~5 GB on disk.

## 2026-09-02 — Canary-Qwen 2.5B vs large-v3-turbo

981 clips (the turbo baseline, extended that morning from 886; Canary ran
986, the 5 newest had no baseline). Canary-Qwen via NeMo 3.1 trunk on
torch 2.14 cu126 in a scratch venv (the NeMo install silently replaced the
CUDA torch with a CPU wheel; caught and reinstalled before the pass). Run by
a Sonnet agent with the main chat supervising. Call: stay on turbo. Canary
is the most accurate open English model on the leaderboard, but on this
voice it agrees with turbo as closely as the others did, spells numbers as
words, keeps fillers, has no hotwords, dropped half of the longest
dictation, and costs five to nine times the latency.

| | turbo | Canary-Qwen |
|---|---:|---:|
| word disagreement (of 19,583 turbo words) | | 3.5% |
| clips identical after normalizing | | 713 (73%) |
| wall median | 0.24s | 1.20s |
| wall p95 | 0.43s | 4.57s |
| clips under 10s, median | 0.22s | 0.89s |
| 10 to 30s, median | 0.33s | 2.91s |
| over 30s, median | 0.64s | 6.96s |
| fit, per audio second | 0.011s | 0.174s |
| whole pass | 257s | 1596s |
| slower on | | 981 of 981 clips |
| clips returned empty | 0 | 0 |
| clips with under 70% of turbo's words | | 1 (the 76s clip: 235 words to 131) |
| turbo has a digit, Canary none | | 22 clips |
| clips with um/uh in the raw output | 9 | 27 |
| wrote WisprClone for the hotword | 9 of 14 | 0 of 14 |
| GPU memory during generation | | ~10 GB |

Disagreement by length: 3.3% under 10s, 2.6% at 10 to 30s, 9.1% over 30s,
the last driven by the 76s clip losing its second half and a 69s clip
losing a sentence; a decoder that generates token by token has a length
where it stops. What the rest of the disagreements were: compound
splitting ("chat gpt", "wi fi", "screen shot", "stand by"), "alright" to
"all right" throughout, numbers as words ("twenty twenty six", "one
hundred percent", "seven eight second video"), more fillers kept. Real
hearing differences went both ways and were rare: Canary got "grok" and
"chat gpt"; turbo got "thumbs up" (Canary "dumza"), "Fable" (Canary
"fawa"), "Asmongold", "C++" (Canary "C"). Profanity counts identical.
Casing and punctuation are good, and it never produced an empty output.
Setup notes: `pip install nemo_toolkit[asr]` from trunk, then reinstall
torch from the cu126 index with `--no-deps`, plus `peft` and `accelerate`
which the model class imports without declaring. Load 29s, 4.8 GB on disk.

Reproducibility check, same day: 30 clips rerun (25 random plus 5 of the
digit cases) came back byte-identical to the saved pass, 30 of 30, so the
decoding is deterministic and the numbers-as-words habit is systematic,
not noise. The two long clips rerun with max_new_tokens raised from 400 to
1200 produced the same shortened output (131 and 138 words), so the cut is
the model skipping a middle stretch of the audio, not the token cap; the
output still ends on the clip's real last sentence. Median wall on the
rerun 1.37s with nothing else on the GPU. Script: canary_repeat.py.

## 2026-09-01 — large-v3 vs large-v3-turbo on the batched path

886 retained clips, both models through `Transcriber.pipe`. Call: stay on
turbo. The disagreements are mostly style, v3 is slower on every clip, it
ignores the WisprClone hotword, and its no-speech scores would make the
app's segment filter drop 2% of dictations outright.

| | turbo | large-v3 |
|---|---:|---:|
| word disagreement (of 17,653 turbo words) | | 4.9% |
| clips identical after normalizing | | 720 (81%) |
| wall median | 0.23s | 0.49s |
| wall p95 | 0.43s | 1.47s |
| clips under 10s, median | 0.22s | 0.41s |
| 10 to 30s, median | 0.34s | 0.98s |
| over 30s, median | 0.64s | 1.90s |
| whole pass | 232s | 549s |
| slower on | | 886 of 886 clips |
| clips returned empty | 0 | 18 |
| wrote "WisprClone" for the hotword | 9 of 9 | 0 of 9 |

Disagreement by clip length: 3.7% under 10s, 5.5% at 10 to 30s, 7.2% over
30s. What the disagreements were: v3 formalizes ("gonna" to "going to",
"wanna" to "want to"), fuses compounds ("gitignore", "venv", "onto",
"servicenow"), and keeps fillers turbo drops ("you know", "uh", "I mean").
Real hearing differences were rare and went both ways ("grock" to "grok" in
v3's favor, "fuck Jordan" to "photjourn" against it). The 18 empty clips
were transcribed correctly by v3 but scored no_speech_prob 0.60 to 0.86 on
plain speech; the app drops segments over 0.6, and turbo never crosses that
line on real speech. Any future Whisper model swap has to re-check that
threshold first.

## 2026-09-01 — Polish "no change" sentinel

qwen3.5:9b over the same 548 polish inputs as the bake-off below, three
prompt variants, compared against its own outputs under the current
prompt. Call: dropped. The model retypes unchanged text by habit, and every
wording that made it stop also made it skip real edits.

| variant | what happened |
|---|---|
| current prompt + "if no changes, output exactly NOCHANGE" | 388 of 548 outputs identical to input; sentinel used on 4. When used: 0.30s vs 0.87s. Missed edits: 0. |
| sentinel instruction first, with an example (40 no-op + 20 edited inputs) | fired on 16 of 40 no-ops, and wrongly on 7 of 20 edited inputs |
| separate YES/NO "does this need cleanup" question, 0.22s, before the polish | NO on 30 of 40 no-ops, and on 8 of 20 edited inputs; the skipped edits were mostly the missing final period |

Net for the classifier variant: about half of polishes would save ~0.65s,
a third would pay 0.22s more, and one in eight would lose its punctuation
fix.

## 2026-09-01 — Polish model bake-off

548 real polish inputs (317 raw lines from wisprclone.log's polish diffs,
231 clips of 8s or more from the Whisper pass through `clean_text()`,
duplicates removed) through the exact `_polish()` request (temperature 0,
num_ctx 8192, num_predict from max_ratio, keep_alive 24h, `think: false`
added for the three new models). Guards are the real ones from
transcribe.py. Thirty outputs were also read blind. Call: switch to
qwen3.5:9b, which happened the same day; then, after reading what its
edits actually were (last table), polish was switched off entirely as a
trial.

Guards, of 548:

| | qwen2.5:7b-instruct | qwen3.5:4b | qwen3.5:9b | gemma4:e4b |
|---|---:|---:|---:|---:|
| errors / timeouts | 0 | 0 | 0 | 0 |
| suspicious length | 0 | 0 | 0 | 1 |
| dropped question | 10 | 5 | 1 | 4 |
| dropped profanity | 2 | 0 | 0 | 1 |
| dropped sentence | 3 | 0 | 0 | 1 |
| rejected, any guard | 14 (3%) | 5 (1%) | 1 (0%) | 6 (1%) |

Over-editing, accepted outputs only:

| | qwen2.5:7b-instruct | qwen3.5:4b | qwen3.5:9b | gemma4:e4b |
|---|---:|---:|---:|---:|
| accepted | 534 | 543 | 547 | 542 |
| no-op (identical to input) | 127 (24%) | 252 (46%) | 377 (69%) | 298 (55%) |
| word edit distance, mean | 0.052 | 0.014 | 0.005 | 0.011 |
| edits changing over 10% of words | 84 | 20 | 6 | 10 |
| deleted a content word | 122 (23%) | 33 (6%) | 10 (2%) | 33 (6%) |
| added a content word | 52 (10%) | 25 (5%) | 5 (1%) | 5 (1%) |
| fewer sentences than input | 19 | 10 | 7 | 13 |
| changed a number | 5 | 12 | 0 | 7 |
| lost a proper noun | 5 | 1 | 1 | 1 |
| added an em dash | 4 | 0 | 0 | 0 |
| added a semicolon | 8 | 17 | 6 | 6 |
| residual fillers removed | 22 of 31 | 7 of 32 | 10 of 39 | 30 of 34 |
| every swear kept (44 swearing inputs) | 42 (95%) | 44 | 44 | 43 (98%) |

Latency, each model alone on the GPU next to Whisper, same 30 inputs:

| | qwen2.5:7b-instruct | qwen3.5:4b | qwen3.5:9b | gemma4:e4b |
|---|---:|---:|---:|---:|
| cold load | 2.6s | 3.6s | 4.1s | 5.7s |
| median polish | 0.76s | 0.68s | 1.05s | 0.69s |
| p95 polish | 1.51s | 1.21s | 2.00s | 1.32s |
| generation tok/s | 55 | 73 | 45 | 70 |
| VRAM (/api/ps) | 4.8 GB | 3.1 GB | 5.2 GB | 3.1 GB |
| disk | 4.7 GB | 3.4 GB | 6.6 GB | 9.6 GB |

Full-pass fit of wall time against audio length: 7b 0.6 / 1.6 / 3.2s at 10
/ 30 / 60s of audio; 4b 0.5 / 1.3 / 2.5; 9b 0.8 / 2.1 / 4.1; gemma 0.6 /
1.4 / 2.7.

Blind read: the 7b was the model that rewrites ("Wait, no, fuck that"
became "What I'd like you to do is fuck that"; self-corrections cut;
sentences shortened into tidier ones that weren't said). The 9b returned
21 of 30 unchanged and never changed a meaning. The 4b broke an ellipsis
into a hard stop, spelled "8 seconds" as "eight seconds", and added
semicolons. Gemma punctuated run-ons best and removed fillers best, but
reformatted numbers ("830" to "8:30").

What the 9b's accepted edits actually were, 548 inputs:

| change | share |
|---|---:|
| nothing | 69% |
| punctuation or capitalization only | 14% |
| a final period only | 7% |
| words removed (mostly stammer restarts) | 6% |
| filler words removed only | 2% |
| a word changed or added | 2% |

Three models resident at once next to Whisper oversubscribed the 16 GB
card (9b fell to 19 tok/s, back to 44 once one was unloaded); the 9b's
first 77 requests were excluded from its full-pass latency for that reason.

## 2026-09-01 — Parakeet TDT 0.6B v2 vs large-v3-turbo

886 retained clips (116.6 minutes; 661 under 10s, 207 at 10 to 30s, 18
over 30s). Parakeet via onnx-asr 0.12.0, fp32 ONNX, onnxruntime-gpu 1.29.0
CUDA 12 build (PyPI's 1.29.0 is a CUDA 13 build and silently fell back to
CPU), in a scratch venv. Call: stay on Whisper. Parakeet is about twice as
fast, but the saving is about 0.12s on a typical clip, and its habits run
against the app.

| | Whisper (live path) | Parakeet |
|---|---:|---:|
| median | 0.23s | 0.11s |
| p95 | 0.43s | 0.21s |
| under 10s, median | 0.22s | 0.10s |
| 10 to 30s, median | 0.34s | 0.15s |
| over 30s, median | 0.64s | 0.24s |
| whole pass | 232s | 110s |
| faster on | | 885 of 886 clips |
| model load | 3.5s | 2.5s |
| GPU memory on load | | ~3.5 GB |

Agreement: corpus word disagreement 3.8%, per-clip median 0, p90 16%; 68%
of clips word-identical. Rerunning Whisper against 80 live raw lines gave
85% identical (noise floor, partly the batched switch). Disagreement
categories: fillers and stutters (Parakeet keeps every "uh", "um" and
phrase repeat; `clean_text()` would change 251 Parakeet outputs vs 121
Whisper ones, and phrase repeats get past `_STUTTER`); numbers as words on
48 clips ("three hundred and seventeen pounds", "Nvidia Fifty Ninety"), 26
of them under the 8s polish gate, while Whisper's digits were right every
time; no hotwords (WisprClone came out "Whisperclone" in all 15 clips,
Claude "Clod" in 7 of 23); punctuation good (sentence-final punctuation on
838 clips vs 622) but never an ellipsis; profanity identical (neither
sanitizes); both 30s+ hallucination clips clean on both models; zero
runaway repeats and zero empty outputs from either. Packaging: onnxruntime
gpu can't share a venv with the CPU onnxruntime faster-whisper pulls in
for Silero VAD, so Parakeet would be a full replacement, not a fallback.
