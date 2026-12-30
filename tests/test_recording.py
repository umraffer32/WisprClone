"""The record button's rules, and what ends up in the recorded clip."""

import queue
import tomllib
import unittest
from pathlib import Path
from unittest import mock

import numpy as np

from audio import SAMPLE_RATE, Recorder
from wisprclone import StateMachine

CONFIG = tomllib.loads((Path(__file__).parent.parent / "config.toml").read_text(encoding="utf-8"))
SHORTEST = CONFIG["audio"]["min_recording_s"]


class RecordButton(unittest.TestCase):
    def machine(self, held_for):
        return StateMachine(CONFIG, mock.Mock(recording_seconds=held_for))

    def test_a_held_button_is_transcribed(self):
        machine = self.machine(held_for=SHORTEST * 2)
        machine.ptt_press()
        machine.ptt_release()
        machine.recorder.stop_recording.assert_called_once_with(discard=False)

    def test_a_quick_press_is_thrown_away(self):
        machine = self.machine(held_for=SHORTEST / 2)
        machine.ptt_press()
        machine.ptt_release()
        machine.recorder.stop_recording.assert_called_once_with(discard=True)

    def test_a_stuck_button_is_thrown_away_at_the_limit(self):
        machine = self.machine(held_for=CONFIG["audio"]["max_recording_s"])
        machine.ptt_press()
        self.assertEqual(machine.timeout_stop(), "discarded")

    def test_a_long_toggle_recording_is_kept_at_the_limit(self):
        machine = self.machine(held_for=CONFIG["audio"]["max_recording_s"])
        machine.toggle_tap()
        self.assertEqual(machine.timeout_stop(), "enqueued")

    def test_a_double_tap_counts_as_one(self):
        machine = self.machine(held_for=SHORTEST * 2)
        machine.toggle_tap()
        machine.toggle_tap()
        machine.recorder.stop_recording.assert_not_called()


class RecordedClip(unittest.TestCase):
    CUE_SECONDS = 0.2

    def record(self, before, during):
        """Feed constant loudness through the mic callback, one block at a time."""
        jobs = queue.Queue()
        recorder = Recorder(CONFIG, jobs, mock.Mock())
        recorder.set_start_mute_seconds(self.CUE_SECONDS)
        for recording, seconds, loudness in ((False, 0.5, before), (True, 1.0, during), (False, 0.1, 0.0)):
            recorder.want_recording = recording
            for _ in range(round(seconds * SAMPLE_RATE / recorder.blocksize)):
                recorder._callback(np.full((recorder.blocksize, 1), loudness, np.float32), None, None, None)
        preroll = recorder.preroll.maxlen * recorder.blocksize
        return np.concatenate(jobs.get_nowait()["blocks"]), preroll

    def test_the_start_sound_is_muted_and_nothing_after_it(self):
        """2026-09-02: the sound bled into the mic, and "pill" pasted as "pale"."""
        clip, pressed = self.record(before=0.0, during=0.5)
        cue_ends = pressed + round(self.CUE_SECONDS * SAMPLE_RATE)
        self.assertEqual(np.abs(clip[pressed + 100:cue_ends]).max(), 0)
        self.assertTrue(np.all(clip[cue_ends + SAMPLE_RATE // 10:] == 0.5))

    def test_speech_just_before_the_press_is_kept(self):
        clip, pressed = self.record(before=0.5, during=0.0)
        self.assertTrue(np.all(clip[:pressed] == 0.5))


if __name__ == "__main__":
    unittest.main()
