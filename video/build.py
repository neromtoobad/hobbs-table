# Cuts src.mp4 (one real round on Sepolia, recorded by record.mjs) into the demo: 1920x1080, captions in the bars
# above and below the game, chain-wait stretches sped up 3x and labelled so. No audio: the presenter talks over it.
# Run: python3 build.py   ->  hobbs-table-demo.mp4
import json, os, subprocess

FONT = '/System/Library/Fonts/Supplemental/Arial.ttf'
BOLD = '/System/Library/Fonts/Supplemental/Arial Bold.ttf'
BG = '0x14110d'
GOLD = '0xf2c94c'
os.makedirs('cap', exist_ok=True)

# (kind, source start, source end, speed, caption, small line under it)
SEGS = [
    ('src', 0.5, 16.9, 1, "Hobb's Table, by Nerom", "Liar's Dice where every die is encrypted. Built into my 3D game Crown, on the Zama Protocol."),
    ('src', 26.5, 40.0, 1.25, "Crown: a 3D medieval realm", "Hobb's Table sits in Quillon's Library. One click takes you to it."),
    ('src', 44.5, 52.7, 1, "One bid against Hobb's sealed cup", "Free to play: a round is three small Sepolia transactions."),
    ('src', 52.7, 97.9, 3, "One transaction rolls all ten dice", "FHE.randEuint8 onchain. The dice exist only as ciphertexts.   (waiting for Sepolia, sped up)"),
    ('src', 97.9, 105.1, 1, "Your cup: decrypted for your key alone", "Hobb's cup stays five ciphertext handles, read live from the contract."),
    ('src', 105.1, 170.2, 3, "Bid locked. Hobb answers inside FHE", "He calls or raises on his encrypted dice. Nobody sees his cup, not even the server.   (sped up)"),
    ('src', 170.2, 186.8, 1, "Both cups lift", "Public decrypt, signed by the Zama KMS. The contract runs FHE.checkSignatures, then settles."),
    ('png', 0, 8, 1, "The settlement on Sepolia", "Won, the true count, and both hands: revealed only after the bid. Source verified on Blockscout."),
    ('end', 0, 8, 1, '', ''),
]

def txt(name, s):
    p = f'cap/{name}.txt'
    open(p, 'w').write(s)
    return p

def esc(p):
    return p.replace(':', r'\:')

# With a voiceover (vo/cues.json: one target length per scene, cut where each line of the script starts), every scene
# is stretched or sped up to its line, and the voice track is laid under the whole video.
CUES = json.load(open('vo/cues.json')) if os.path.exists('vo/cues.json') else None
OUT = 'hobbs-table-pitch.mp4' if CUES else 'hobbs-table-demo.mp4'
inputs, chains, labels = [], [], []
top = txt('top', "Hobb's Table   /   Liar's Dice on Zama FHE   /   Sepolia")
for i, (kind, a, b, speed, cap, sub) in enumerate(SEGS):
    if CUES:
        speed = (b - a) / CUES[i] if kind == 'src' else 1
        b = b if kind == 'src' else CUES[i]
    if kind == 'src':
        inputs += ['-ss', f'{a}', '-to', f'{b}', '-i', 'src.mp4']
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
            (txt('e1', "Liar's Dice on the Zama Protocol, inside Crown"), FONT, 40, '0xbfb6a8', 450),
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
    inputs += ['-i', 'vo/voice.wav']
    graph += f';[{n}:a]apad=whole_dur={sum(CUES):.3f}[aout]'
    audio = ['-map', '[aout]', '-c:a', 'aac', '-b:a', '192k']
cmd = ['ffmpeg', '-loglevel', 'error', '-y', *inputs, '-filter_complex', graph, '-map', '[out]', *audio,
       '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
       '-shortest', OUT]
subprocess.run(cmd, check=True)
print(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0',
                      '-shortest', OUT], capture_output=True, text=True).stdout.strip(), 's')
