# WisprClone

https://github.com/user-attachments/assets/168739e8-862c-4f2d-8517-3735c88b7afb

The 2:28 tour follows one dictation through the app. It starts muted, so turn the sound on.

A local push-to-talk dictation tool for Windows, built as a lighter, private alternative to Wispr Flow. Hold a button, speak, release, and the transcription pastes into whatever's focused. Everything runs on-device: no account, no cloud API, no audio ever leaves the machine.

I built it after hitting Wispr Flow's free-tier limit and deciding a monthly subscription wasn't worth it for what's fundamentally speech-to-text with autopaste. This does the same job locally, with a model I chose and can swap out.

## What it does

- Hold the mouse's forward button (or a key you pick) to record. Let go and the text pastes.
- Tap Right Ctrl for longer dictation, then tap it again to stop.
- A small pill at the bottom of the screen shows your voice level. If a paste misses, the pill offers to paste it again.
- The tray icon counts your words. From there you can also copy the last dictation again, open the history or restart the app.

## Architecture

The app is a single process with several threads and no server:

- **Input** watches the push-to-talk button and the toggle key through pynput.
- **Audio** owns the mic and the recording. Every other thread only tells it when to record.
- **Transcriber** runs each recording through faster-whisper, cleans up the text and pastes it.
- **Ducker** turns other apps down while I'm recording.
- **Anchor** keeps the pill centered under the Claude Code compose box while that app is in front.
- **Main** draws the pill with tkinter, and watches for a dead mic or a new NVIDIA driver.

The audio buffer belongs to one thread, and the recording state sits behind a lock. The clipboard has a lock too, because three threads can reach it. Without one, a second paste could save the first one's text as the thing to put back.

## Technical highlights

**Suppressing input at the OS level.** The mouse's side buttons mean back and forward in a browser, so every dictation would also flip the page underneath. A low-level Win32 hook catches the press and swallows it before any other app sees it.

**A clipboard swap that doesn't clobber what was there.** Pasting borrows the clipboard, so the app saves what was on it, text or an image, and puts it back after. If it finds something it can't save whole, like rich text from Word, it won't restore a stripped-down version of it.

**Checking whether a paste landed.** Windows has no signal for that, so the app reads the text box back through UI Automation, the interface screen readers use. If the words aren't there, the pill offers them again. It used to guess from the blinking cursor, until [VS Code and eBay fooled it](docs/BUGS.md#2026-08-31--repaste-pill-flashed-on-clean-pastes-into-vs-code-and-ebay).

**Bridging separate dictations without a fixed timer.** When I dictate twice in a row, the app adds the period the first one was missing, then carries on. It only does that if the text box still ends with its last paste. If I've edited, sent or cleared the box, the next dictation starts fresh.

**GPU with a real fallback, not just a try/except.** The model runs on the GPU and falls back to the CPU if that fails. One failure gets past that. Installing an NVIDIA driver while the app is running breaks its connection to the card, and the next dictation takes the whole app down with a crash Python can't catch. [It happened twice](docs/BUGS.md#2026-09-09--an-nvidia-driver-install-killed-the-app-on-the-next-ptt-press). Now the app checks the driver version every two seconds and restarts itself when it changes.

**A mic that skips the open latency between uses.** Opening a mic takes 50 to 300 ms, long enough to lose the first word. So it stays open between dictations and keeps the quarter second before each press. After 10 idle seconds it closes, because having Windows' mic indicator lit for minutes [bothered me more](docs/BUGS.md#2026-08-27--idle_close_s-raised-over-a-clipping-theory-reverted-same-day) than the risk did.

**Old bugs that stay fixed.** The text mistakes in [BUGS.md](docs/BUGS.md) have tests that run before every commit and on every pull request. When I change the text cleanup, a hook also replays every past dictation through it and stops the push once, to show me what came out differently.

## Things I tried and reversed

**An AI polish pass.** A second model used to tidy the text after Whisper. Across 548 real dictations it changed nothing in 69% of them, and it once kept the wrong half of a correction I'd made out loud. A better Whisper prompt, `corrections.txt` and a few small text rules do that job now, so [I deleted it](docs/LOG.md#2026-12-20--remove-the-llm-polish-pass).

**Joining dictations on a timer.** It glued together messages that had nothing to do with each other. Reading the text box replaced it, and the timer is only a fallback for apps whose text can't be read.

## Tech stack

`faster-whisper` / `ctranslate2` for transcription, `sounddevice` for audio I/O, `pynput` for the Win32 input hook, `pystray` + `Pillow` for the tray icon, `pywin32` for clipboard and window APIs, `pycaw` for per-session volume ducking, and `tkinter` for the overlay pill. No web framework, no database, no network calls.

## Setup

[SETUP.md](docs/SETUP.md) is the how-to, including the two Windows parts that took real trial and error, reaching elevated windows and starting at login. My own settings are in [config.toml](config.toml), with the reasons in the comments.

## Scope

This is a personal tool and a portfolio piece, built around my own hardware and my own habits. It's Windows-only by design, and it only transcribes English.

I'm not planning a public release. [Handy](https://github.com/cjpais/Handy) already is one, free and cross-platform with a team behind it, and chasing that would mean building a worse Handy instead of a sharper tool for myself. [BUGS.md](docs/BUGS.md) has everything that's gone wrong, and [LOG.md](docs/LOG.md) has why things changed.
