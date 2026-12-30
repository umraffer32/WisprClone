"""Draws the scenes in headless Chrome and encodes them.

    render.py stills 1.0 8.6 27    draw single moments, to check an edit
    render.py picture 0 4          encode the first silent quarter
    render.py mux out.mp4          join the parts and add the soundtrack
"""

import json
import subprocess
import sys
import tempfile
import threading
import wave
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import av
import numpy as np
from PIL import Image

from script import ASSETS
from timeline import LENGTH

HERE = Path(__file__).parent
CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe"
FPS, WIDTH, HEIGHT, WORKERS, AHEAD = 60, 1920, 1080, 3, 24
ENCODER = {"crf": "25", "preset": "slow", "tune": "animation"}


class Stage:
    """Hands out moments to draw and collects the pixels in order."""

    def __init__(self, times):
        self.times = times
        self.asked = self.taken = 0
        self.frames, self.error = {}, None
        self.changed = threading.Condition()

    def next(self):
        with self.changed:
            self.changed.wait_for(lambda: self.asked - self.taken < AHEAD or self.error)
            i = self.asked
            self.asked += 1
        return {"id": i, "time": self.times[i]} if i < len(self.times) else {"id": -1}

    def put(self, i, pixels):
        with self.changed:
            self.frames[i] = pixels
            self.changed.notify_all()

    def fail(self, message):
        with self.changed:
            self.error = message
            self.changed.notify_all()

    def __iter__(self):
        for i in range(len(self.times)):
            with self.changed:
                self.changed.wait_for(lambda: i in self.frames or self.error)
                if self.error:
                    raise RuntimeError(self.error)
                pixels = self.frames.pop(i)
                self.taken += 1
                self.changed.notify_all()
            yield np.frombuffer(pixels, np.uint8).reshape(HEIGHT, WIDTH, 4)


class Server(ThreadingHTTPServer):
    request_queue_size = 64  # each Chrome opens several connections at once

    def handle_error(self, *_):
        pass  # Chrome hanging up at the end is normal


def handler(stage):
    class Handler(SimpleHTTPRequestHandler):
        protocol_version = "HTTP/1.1"

        def __init__(self, *args):
            super().__init__(*args, directory=str(HERE))

        def translate_path(self, path):
            if path.startswith("/assets/"):
                return str(ASSETS / Path(path).name)
            return super().translate_path(path)

        def log_message(self, *args):
            pass

        def reply(self, body=b"ok"):
            self.send_response(200)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def do_GET(self):
            if self.path == "/next":
                self.reply(json.dumps(stage.next()).encode())
            else:
                super().do_GET()

        def do_POST(self):
            body = self.rfile.read(int(self.headers["Content-Length"]))
            if self.path == "/error":
                stage.fail(body.decode())
            else:
                stage.put(int(self.path.rsplit("/", 1)[1]), body)
            self.reply()
    return Handler


def drawn(times, workers):
    """Yield RGBA frames for the given moments, drawn by several Chromes."""
    stage = Stage(times)
    server = Server(("127.0.0.1", 0), handler(stage))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profiles:
        chromes = [subprocess.Popen(
            [CHROME, "--headless=new", f"--user-data-dir={profiles}/{i}", "--no-first-run",
             "--disable-extensions", "--disable-background-networking", "--mute-audio",
             f"http://127.0.0.1:{server.server_port}/index.html"],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
            creationflags=subprocess.BELOW_NORMAL_PRIORITY_CLASS) for i in range(workers)]
        try:
            yield from stage
        finally:
            for chrome in chromes:
                chrome.terminate()
            for chrome in chromes:
                chrome.wait()
            server.shutdown()


def stills(times):
    folder = ASSETS / "stills"
    folder.mkdir(exist_ok=True)
    print(folder)
    for time, frame in zip(times, drawn(times, min(4, len(times)))):
        Image.fromarray(frame[:, :, :3]).save(folder / f"{time:05.2f}.png", compress_level=1)


def audio_packets(container):
    with wave.open(str(ASSETS / "mix.wav"), "rb") as w:
        rate = w.getframerate()
        pcm = np.frombuffer(w.readframes(w.getnframes()), np.int16).reshape(1, -1)
    stream = container.add_stream("aac", rate=rate, layout="stereo", bit_rate=160_000)
    frame = av.AudioFrame.from_ndarray(pcm, format="s16", layout="stereo")
    frame.sample_rate, frame.pts = rate, 0
    resampler = av.AudioResampler(format="fltp", layout="stereo", rate=rate, frame_size=1024)
    return [p for f in (*resampler.resample(frame), *resampler.resample(None), None) for p in stream.encode(f)]


def video_stream(container, options):
    stream = container.add_stream("libx264", rate=FPS, options=options)
    stream.width, stream.height, stream.pix_fmt = WIDTH, HEIGHT, "yuv420p"
    context = stream.codec_context
    context.color_primaries = context.color_trc = context.colorspace = 1  # BT.709
    context.color_range = 1  # limited
    return stream


def to_video_frame(pixels, i):
    frame = av.VideoFrame.from_ndarray(pixels, format="rgba").reformat(
        format="yuv420p", dst_colorspace="ITU709", src_color_range="JPEG", dst_color_range="MPEG")
    frame.pts = i
    return frame


def picture(part, parts):
    first, last = (round(LENGTH * FPS * k / parts) for k in (part, part + 1))
    with av.open(str(ASSETS / f"picture_{part}.mp4"), "w") as out:
        stream = video_stream(out, ENCODER)
        for i, pixels in enumerate(drawn([i / FPS for i in range(first, last)], WORKERS)):
            out.mux(stream.encode(to_video_frame(pixels, i)))
        out.mux(stream.encode(None))


def joined(parts):
    """Every part's packets in order, each part starting where the last ended."""
    offset = 0
    for part in parts:
        stream = part.streams.video[0]
        for packet in part.demux(stream):
            if packet.size:  # the demuxer ends with an empty flush packet
                packet.pts += offset
                packet.dts += offset
                yield packet
        offset += round(stream.frames / FPS / stream.time_base)


def mux(path):
    parts = [av.open(str(p)) for p in sorted(ASSETS.glob("picture_*.mp4"))]
    with av.open(path, "w", options={"movflags": "faststart"}) as out:
        stream = out.add_stream_from_template(parts[0].streams.video[0])
        sound = audio_packets(out)
        for packet in joined(parts):
            while sound and sound[0].dts * sound[0].time_base <= packet.dts * packet.time_base:
                out.mux(sound.pop(0))
            packet.stream = stream
            out.mux(packet)
        out.mux(sound)
    for part in parts:
        part.close()


if __name__ == "__main__":
    command, *arguments = sys.argv[1:]
    if command == "stills":
        stills([float(t) for t in arguments])
    elif command == "picture":
        picture(*map(int, arguments))
    else:
        mux(*arguments)
