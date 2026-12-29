"""Measure the finished music: length, loudness, silences and how well the end leads into the start.
    python tools/art/measure.py [folder]"""
import glob, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np

def one(p):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', '1', '-ar', '22050', '-f', 's16le', '-'], capture_output=True).stdout
    x = np.frombuffer(raw, np.int16).astype(np.float32) / 32768
    err = subprocess.run(['ffmpeg', '-hide_banner', '-i', p, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    tail = err[err.rindex('Summary'):]
    lufs = float(re.search(r'I:\s+(-?[\d.]+)', tail)[1]); lra = float(re.search(r'LRA:\s+(-?[\d.]+)', tail)[1]); peak = float(re.search(r'Peak:\s+(-?[\d.]+)', tail)[1])
    n = 2205
    rms = np.sqrt(np.mean(x[:len(x) // n * n].reshape(-1, n) ** 2, 1) + 1e-12); db = 20 * np.log10(rms)
    longest = run = 0
    for v in db < -45: run = run + 1 if v else 0; longest = max(longest, run)
    mid = np.median(db)
    return f"{os.path.basename(p)[:-4]:12} {len(x)/22050:6.1f} s  {lufs:6.1f} LUFS  range {lra:4.1f}  peak {peak:5.1f}  longest quiet {longest/10:4.1f} s  first 3 s {np.mean(db[:30])-mid:+5.1f} dB  last 3 s {np.mean(db[-30:])-mid:+6.1f} dB  last 8 s {np.mean(db[-80:])-mid:+6.1f} dB"

with ThreadPoolExecutor(8) as pool:
    for line in pool.map(one, sorted(glob.glob(os.path.join(sys.argv[1] if len(sys.argv) > 1 else 'web/music', '*.mp3')))): print(line)
