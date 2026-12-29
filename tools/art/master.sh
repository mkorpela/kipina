#!/bin/sh
# Make the music the page plays: trim silence, even out loudness, and shrink.
# Reads audio/raw/*.mp3, writes web/music/*.mp3. The page fades each track into its own start.
set -e
cd "$(dirname "$0")/../.."
mkdir -p web/music
for f in audio/raw/*.mp3; do
  name=$(basename "$f" .mp3)
  loud=-20
  case $name in warden|chimney) loud=-17;; title|dawn) loud=-17;; esac
  ffmpeg -v error -y -i "$f" -map_metadata -1 -af "silenceremove=start_periods=1:start_threshold=-55dB,areverse,silenceremove=start_periods=1:start_threshold=-55dB,areverse,loudnorm=I=$loud:TP=-1.5:LRA=11" -ar 44100 -codec:a libmp3lame -b:a 112k "web/music/$name.mp3" &
done
wait
