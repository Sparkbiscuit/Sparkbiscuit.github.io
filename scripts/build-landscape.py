"""Build the original, deterministic vector landscape. No raster dependencies."""
from pathlib import Path
import math, random
random.seed(19)
W,H=1600,1000

def noise(x, seed):
    return sum(math.sin(x*f+p+seed)*a for f,p,a in [(0.004,1.2,1),(0.009,3.7,.44),(0.021,2,.20),(0.058,1,.075),(0.14,4,.026),(0.39,2,.008)])

def mountain(base, amp, seed, valley=0):
    points=[]
    for x in range(-40,1641,4):
        y=base+amp*noise(x,seed)+valley*math.exp(-((x-960)/380)**2)
        points.append((x,y))
    return points

def path(points):
    return 'M'+' L'.join(f'{x:.1f},{y:.1f}' for x,y in points)+' L1640,1040 L-40,1040 Z'

parts=['''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="none" aria-hidden="true">
<defs>
 <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#151b28"/><stop offset=".45" stop-color="#37313b"/><stop offset=".75" stop-color="#bc7755"/><stop offset="1" stop-color="#eab182"/></linearGradient>
 <linearGradient id="ridge-far" x2="0" y2="1"><stop stop-color="#73646a"/><stop offset="1" stop-color="#3c3f4c"/></linearGradient>
 <linearGradient id="ridge-mid" x2="0" y2="1"><stop stop-color="#454550"/><stop offset="1" stop-color="#232e3c"/></linearGradient>
 <linearGradient id="ridge-near" x2="0" y2="1"><stop stop-color="#2b3540"/><stop offset="1" stop-color="#192430"/></linearGradient>
 <linearGradient id="ridge-front" x2="0" y2="1"><stop stop-color="#182730"/><stop offset="1" stop-color="#10191f"/></linearGradient>
 <linearGradient id="water" x2="0" y2="1"><stop stop-color="#c98e67"/><stop offset=".55" stop-color="#66606a"/><stop offset="1" stop-color="#23313b"/></linearGradient>
 <linearGradient id="reflection" x2="0" y2="1"><stop stop-color="#ffce93" stop-opacity=".58"/><stop offset="1" stop-color="#ffce93" stop-opacity="0"/></linearGradient>
 <linearGradient id="air" x2="0" y2="1"><stop stop-color="#db9c78" stop-opacity="0"/><stop offset=".65" stop-color="#db9c78" stop-opacity=".13"/><stop offset="1" stop-color="#db9c78" stop-opacity="0"/></linearGradient>
</defs>
<rect class="fallback-sky" width="1600" height="1000" fill="url(#sky)"/>
''']
# Tiny fixed stars disappear into the daylight layer at runtime.
parts.append('<g class="landscape-stars" fill="#e2d8cf">')
for _ in range(62):
    x,y=random.uniform(0,1600),random.uniform(10,480)
    parts.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{random.uniform(.4,1.1):.1f}" opacity="{random.uniform(.1,.42):.2f}"/>')
parts.append('</g>')
for i,(base,amp,seed,fill,valley) in enumerate([(600,47,1,'ridge-far',25),(657,62,6,'ridge-mid',20),(733,54,3,'ridge-near',55)]):
    pts=mountain(base,amp,seed,valley)
    parts.append(f'<g class="ridge ridge-{i}" data-depth="{i+1}"><path d="{path(pts)}" fill="url(#{fill})"/>')
    # Eroded facets rather than geometric triangles: small tributary ridges.
    for k in range(14+i*5,len(pts)-14,17):
        x,y=pts[k]; endx=x+random.uniform(28,100); endy=y+random.uniform(55,155)
        pts2=[(x,y),(x+12,y+19),(x+8,y+32),(x+36,y+60),(endx,endy),(x+24,endy-15),(x+16,y+51),(x-5,y+29)]
        d='M'+' L'.join(f'{a:.1f},{b:.1f}' for a,b in pts2)+'Z'
        parts.append(f'<path d="{d}" fill="#d3ad8a" opacity="{random.uniform(.025,.095):.3f}"/>')
    parts.append('</g>')
parts.append('''<path d="M1070 697 C1085 725 842 745 834 782 C823 818 1140 846 1300 1000 H1600 V748 C1390 722 1180 740 1070 697Z" fill="url(#water)"/>
<path d="M1118 718 C1235 776 888 770 993 843 C1035 871 1150 928 1230 1000 H1400 C1205 837 989 836 1124 789 C1250 745 1160 721 1118 718Z" fill="url(#reflection)" opacity=".65"/>
''')
# Horizontal lake glints, deterministic and intentionally sparse.
for i in range(80):
    y=740+i*3.1; t=(y-740)/260; center=1025+270*t*t
    x=center+random.uniform(-30-100*t,40+170*t); length=random.uniform(5,55)*(1+t)
    parts.append(f'<path d="M{x:.1f} {y:.1f}h{length:.1f}" stroke="#efbf8c" stroke-width=".7" opacity="{random.uniform(.035,.17):.2f}"/>')
# Near shore slopes leave a path of light through the right of the composition.
left=[(-40,738)]+[(x,775+x*.165+noise(x,4)*16) for x in range(0,1201,4)]+[(1640,1050)]
right=[(1020,1020)]+[(x,980-(x-1020)*.33+noise(x,3)*23) for x in range(1020,1641,4)]
parts.append(f'<g class="ridge ridge-3" data-depth="4"><path d="{path(left)}" fill="url(#ridge-front)"/><path d="{path(right)}" fill="url(#ridge-front)"/>')
# Fine pine silhouettes on the near shore.
for i in range(170):
    x=random.uniform(-20,970); ground=775+x*.165+noise(x,4)*16; h=random.uniform(6,22)*(1-x/1900)
    pts=[(x,ground-h),(x-2,ground-h*.63),(x-1,ground-h*.63),(x-4,ground-h*.32),(x-2,ground-h*.32),(x-6,ground),(x+6,ground),(x+2,ground-h*.32),(x+4,ground-h*.32),(x+1,ground-h*.63),(x+2,ground-h*.63)]
    parts.append('<path d="M'+' L'.join(f'{a:.1f},{b:.1f}' for a,b in pts)+'Z" fill="#16232a"/>')
parts.append('</g><rect class="landscape-air" x="0" y="510" width="1600" height="470" fill="url(#air)"/></svg>')
Path('assets/landscape.svg').write_text('\n'.join(parts))
print('Built assets/landscape.svg')
