#!/bin/sh
# Creates the AI-generated stills and clips with the local FLUX.2 klein model,
# one job at a time. Every image is used in exactly one place.
set -e
cd "$(dirname "$0")/../public/media"
G="$HOME/.venvs/madaar-mflux/bin/mflux-generate-flux2"
STYLE="cinematic film still, 35mm anamorphic lens, shallow depth of field, deep shadows, fine film grain, photorealistic, no text, no letters, no logos"
run() { [ -f "$1.jpg" ] && return 0; "$G" --model "$HOME/.cache/madaar-flux2-klein" --base-model flux2-klein-4b --width 1344 --height 768 --steps 4 --seed "$2" --prompt "$3, $STYLE" --output "$1.png"; ffmpeg -v error -y -i "$1.png" -q:v 3 "$1.jpg"; rm "$1.png"; }
# opening film
run bedroom 7 "a dark bedroom in the middle of the night, a smartphone lighting up on a wooden nightstand beside a glass of water, its cold white glow falling across rumpled bed sheets, a sleeper's shoulder out of focus behind"
run desk 11 "a tired software engineer in a grey t-shirt at a kitchen table at 3am, face lit only by a laptop screen, hand on forehead, dark window behind with a few distant lights, the laptop seen from behind"
run dawn 3 "first light of dawn through a kitchen window, a closed laptop and a half finished mug of coffee on the table, steam rising, soft warm sunlight, quiet relief"
# how it works
run step-ring 41 "extreme close up of a thumb reaching to tap a glowing phone screen in complete darkness, warm skin lit by the screen"
run step-look 42 "extreme close up of a single human eye at night reflecting the light of a computer screen, sharp iris"
run step-pull 44 "a hand gripping the red handle of a wall mounted electrical breaker lever on a grey fuse box and pushing it upwards, close up, dim utility room"
# the people waiting
run who-baker 81 "a baker in a floury apron looking worriedly at a phone in a small bakery kitchen before dawn, warm oven glow, medium shot"
run who-nurse 82 "a tired nurse in blue scrubs and a coat waiting at an empty night bus stop looking down at a phone, wet street, medium shot"
run who-courier 83 "a bicycle courier in a rain jacket stopped under a street lamp in heavy rain checking a phone, medium shot"
run who-student 84 "an adult university student with glasses and headphones alone in a dark library, face lit by a laptop, medium shot"
run who-grandma 85 "an elderly woman with silver hair at a kitchen table at night holding a tablet, soft lamp light, puzzled expression, medium shot"
# the three problems
run crowd 51 "a very long queue of many people waiting at night outside one single tiny brightly lit kiosk window, seen from slightly above, wet pavement"
run buttons 52 "many different hands all pressing the same single lift call button at once, glowing red button, dim lobby"
run keys 53 "a wooden wall cabinet of numbered key hooks almost completely empty, one single brass key left hanging, moody side light"
# behind each game screen
run bg-crowd 61 "a closed shop shutter on an empty street at night under one buzzing lamp, rain"
run bg-buttons 62 "a long dim corridor full of identical closed doors, one red exit light, haze"
run bg-keys 63 "rows of metal storage lockers in a dark room, most doors shut, cold light from above"
# results and ending
run won 71 "a small cafe opening its doors at sunrise, golden light on a quiet street, chairs being set outside"
run lost 75 "an empty wet city alley at night in heavy rain, one broken street lamp flickering, puddle reflections, closed plain door, no signs"
if [ ! -f finale.jpg ]; then
  run finale 101 "straight on view of the flat facade of a large old apartment building at blue hour just before sunrise, many dark windows in rows, exactly one single window in the centre glowing warm amber from a lamp inside, everyone else asleep, calm deep blue light, no people"
  "$HOME/.venvs/madaar-mflux/bin/python3" ../../scripts/one-light.py finale.jpg finale.png && ffmpeg -v error -y -i finale.png -q:v 4 finale.jpg && rm finale.png
fi
clip() { ffmpeg -v error -y -loop 1 -i "$1.jpg" -vf "scale=2688:-2,zoompan=z='1.02+${3:-0.11}*sin(PI*on/150)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=150:s=${2:-1280x720}:fps=25,eq=brightness='0.012*sin(t*4)':eval=frame,noise=alls=6:allf=t,format=yuv420p" -frames:v 150 -c:v libx264 -crf 26 -movflags +faststart -an "$1.mp4"; }
for n in crowd buttons keys; do clip $n; done
clip finale 1920x1096 0.05
