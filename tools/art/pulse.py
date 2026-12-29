"""How busy and how fast is each track? Beats per second in the attacks, brightness, and tempo guess.
    python tools/art/pulse.py folder..."""
import glob, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np

SR = 22050; N = 1024; HOP = 256
def one(p):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', '20', '-t', '70', '-i', p, '-ac', '1', '-ar', str(SR), '-f', 's16le', '-'], capture_output=True).stdout
    x = np.frombuffer(raw, np.int16).astype(np.float32) / 32768
    x /= np.sqrt(np.mean(x ** 2)) + 1e-9
    f = np.lib.stride_tricks.sliding_window_view(x, N)[::HOP] * np.hanning(N)
    m = np.abs(np.fft.rfft(f, axis=1)); lm = np.log1p(m)
    flux = np.maximum(0, np.diff(lm, axis=0)).mean(1)
    env = flux - np.convolve(flux, np.ones(43) / 43, 'same')
    peaks = (env[1:-1] > env[:-2]) & (env[1:-1] >= env[2:]) & (env[1:-1] > env.std() * 0.8)
    rate = SR / HOP
    ac = np.correlate(env, env, 'full')[len(env) - 1:]
    lags = np.arange(int(rate * 60 / 200), int(rate * 60 / 55))
    w = np.exp(-0.5 * (np.log2((60 * rate / lags) / 115) / 0.9) ** 2)
    bpm = 60 * rate / lags[np.argmax(ac[lags] * w)]
    freqs = np.fft.rfftfreq(N, 1 / SR); p2 = (m ** 2).mean(0)
    return f"{os.path.basename(os.path.dirname(p))}/{os.path.basename(p)[:-4]:12} attacks {peaks.sum() / (len(x) / SR):4.1f}/s  punch {env.std() / flux.mean():4.2f}  tempo ~{bpm:3.0f}  brightness {np.sum(freqs * p2) / p2.sum():5.0f} Hz  below 120 Hz {p2[freqs < 120].sum() / p2.sum() * 100:3.0f}%"

files = [f for d in sys.argv[1:] for f in sorted(glob.glob(os.path.join(d, '*.mp3')))]
with ThreadPoolExecutor(12) as pool:
    for line in pool.map(one, files): print(line)
