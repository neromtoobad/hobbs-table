# Cuts src.mp4 + walk.mp4 (one real round on Sepolia, recorded by record.mjs) into the demo: 1920x1080, captions in the bars
# above and below the game, chain-wait stretches sped up 3x and labelled so. No audio: the presenter talks over it.
# Run: python3 build.py   ->  hobbs-table-demo.mp4
import json, os, subprocess

FONT = '/System/Library/Fonts/Supplemental/Arial.ttf'
BOLD = '/System/Library/Fonts/Supplemental/Arial Bold.ttf'
BG = '0x14110d'
GOLD = '0xf2c94c'
os.makedirs('cap', exist_ok=True)

# (kind, source start, source end, speed, caption, small line under it)
SEGS = [  # (file, source start, source end, target seconds, caption, small line)
    ('src.mp4', 0.5, 16.4, 21.18, "Hobb's Table, by Nerom", "A 3D game of Liar's Dice where every die is encrypted, on the Zama Protocol."),
    ('walk.mp4', 25.0, 39.5, 25.09, "The realm of Vael", "A real walk through town to Quillon's Library, where Hobb keeps his table."),
    ('src.mp4', 74.3, 82.4, 22.12, "One bid against Hobb's sealed cup", "Free to play: a round is three small Sepolia transactions."),
    ('src.mp4', 82.4, 115.1, 19.54, "One transaction rolls all ten dice", "FHE.randEuint8 onchain. The dice exist only as ciphertexts.   (waiting for Sepolia, sped up)"),
    ('src.mp4', 115.1, 122.3, 10.32, "Your cup: decrypted for your key alone", "Hobb's cup stays five ciphertext handles, read live from the contract."),
    ('src.mp4', 122.3, 165.3, 15.24, "Bid locked. Hobb answers inside FHE", "He calls or raises on his encrypted dice. Nobody sees his cup, not even the server.   (sped up)"),
    ('src.mp4', 165.3, 181.9, 16.84, "Both cups lift", "Public decrypt, signed by the Zama KMS. The contract runs FHE.checkSignatures, then settles."),
    ('png', 0, 0, 9.18, "The settlement on Sepolia", "The winner, the true count, and both hands: revealed only after the bid. Source verified on Blockscout."),
    ('src.mp4', 220.5, 225.0, 4.5, "Every hall in the realm has its own game", "Hobb's Table is the one played on encrypted dice."),
    ('src.mp4', 231.6, 236.1, 4.5, "Every hall in the realm has its own game", "Hobb's Table is the one played on encrypted dice."),
    ('src.mp4', 243.0, 247.5, 4.5, "Every hall in the realm has its own game", "Hobb's Table is the one played on encrypted dice."),
    ('end', 0, 0, 9.29, '', ''),
]

def txt(name, s):
    p = f'cap/{name}.txt'
    open(p, 'w').write(s)
    return p

def esc(p):
    return p.replace(':', r'\:')

# With a voiceover (vo/cues.json: one target length per scene, cut where each line of the script starts), every scene
# is stretched or sped up to its line, and the voice track is laid under the whole video.
CUES = [seg[3] for seg in SEGS]
OUT = 'hobbs-table-pitch.mp4'
inputs, chains, labels = [], [], []
top = txt('top', "Hobb's Table   /   Liar's Dice on Zama FHE   /   Sepolia")
for i, (kind, a, b, target, cap, sub) in enumerate(SEGS):
    src = kind
    kind = 'src' if kind.endswith('.mp4') else kind
    speed = (b - a) / target if kind == 'src' else 1
    b = b if kind == 'src' else target
    if kind == 'src':
        inputs += ['-ss', f'{a}', '-to', f'{b}', '-i', src]
        dur = (b - a) / speed
        v = (f'[{i}:v]setpts=(PTS-STARTPTS)/{speed},fps=30,tpad=stop_mode=clone:stop_duration=2,'
             f'trim=duration={dur:.3f},setpts=PTS-STARTPTS,pad=1920:1080:0:60:color={BG}')
    elif kind == 'png':
        inputs += ['-loop', '1', '-framerate', '30', '-t', f'{b}', '-i', 'chain2.png']
        dur = b
        # The decoded Settled event, cropped from the 1920x1080 screenshot to fill the game area, with a slow push-in.
        v = (f'[{i}:v]crop=1440:634:230:30,scale=1920:846,zoompan=z=\'1+0.05*on/{int(dur*30)}\':x=\'iw/2-(iw/zoom/2)\':y=0:d=1:s=1920x846:fps=30,'
             f'pad=1920:1080:0:60:color={BG}')
    else:
        inputs += ['-f', 'lavfi', '-t', f'{b}', '-i', f'color=c={BG}:s=1920x1080:r=30']
        dur = b
        lines = [
            (txt('e0', "Hobb's Table"), BOLD, 92, 'white', 330),
            (txt('e1', "A 3D game of Liar's Dice on the Zama Protocol"), FONT, 40, '0xbfb6a8', 450),
            (txt('e2', 'Play    hobbstable.nerom.site'), FONT, 44, GOLD, 590),
            (txt('e3', 'Code    github.com/neromtoobad/hobbs-table'), FONT, 44, 'white', 660),
            (txt('e4', 'Contract    SealedCups 0x7c0B...f495 on Sepolia, verified on Sourcify'), FONT, 34, '0xbfb6a8', 730),
        ]
        v = f'[{i}:v]' + ','.join(
            f"drawtext=fontfile='{esc(f)}':textfile='{t}':fontsize={s}:fontcolor={c}:x=(w-tw)/2:y={y}" for t, f, s, c, y in lines)
    if kind != 'end':
        c1, c2 = txt(f'c{i}', cap), txt(f's{i}', sub)
        v += (f",drawtext=fontfile='{esc(FONT)}':textfile='{top}':fontsize=24:fontcolor=0x9a917f:x=60:y=20"
              f",drawbox=x=60:y=934:w=8:h=106:color={GOLD}:t=fill"
              f",drawtext=fontfile='{esc(BOLD)}':textfile='{c1}':fontsize=46:fontcolor=white:x=92:y=934"
              f",drawtext=fontfile='{esc(FONT)}':textfile='{c2}':fontsize=28:fontcolor=0xcfc6b6:x=92:y=1000")
    v += f',format=yuv420p,fade=t=in:st=0:d=0.3,fade=t=out:st={dur-0.3:.2f}:d=0.3,setsar=1[v{i}]'
    chains.append(v)
    labels.append(f'[v{i}]')

graph = ';'.join(chains) + ';' + ''.join(labels) + f'concat=n={len(SEGS)}:v=1:a=0[out]'
audio = []
if CUES:
    n = len(SEGS)
    inputs += ['-i', 'vo/voice2.wav']
    graph += f';[{n}:a]apad=whole_dur={sum(CUES):.3f}[aout]'
    audio = ['-map', '[aout]', '-c:a', 'aac', '-b:a', '192k']
cmd = ['ffmpeg', '-loglevel', 'error', '-y', *inputs, '-filter_complex', graph, '-map', '[out]', *audio,
       '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
       '-shortest', OUT]
subprocess.run(cmd, check=True)
print(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0',
                      '-shortest', OUT], capture_output=True, text=True).stdout.strip(), 's')
