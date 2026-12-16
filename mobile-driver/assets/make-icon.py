# The TripGalileo Driver icon: the TripGalileo compass shield on purple, with a car badge.
# Run: python3 assets/make-icon.py assets, then render the SVGs to PNG (assets/render.mjs) and npm run assets.
import math, sys
OUT = sys.argv[1]
def pt(cx, cy, r, a):  # a in degrees, 0 = up, clockwise
    t = math.radians(a)
    return (cx + r * math.sin(t), cy - r * math.cos(t))
def f(p): return f"{p[0]:.1f},{p[1]:.1f}"
def star5(cx, cy, r):
    pts = [pt(cx, cy, r if i % 2 == 0 else r * 0.42, i * 36) for i in range(10)]
    return "M" + " L".join(f(p) for p in pts) + "Z"

def mark(cx, cy, s, ring=True, shield=True, stars=True):
    """the TripGalileo compass: a gold eight-point star in a shield, in a box of 600*s by 700*s"""
    g = []
    if shield:
        w, h = 600 * s, 700 * s
        x0, y0 = cx - w / 2, cy - h * 0.5
        sw = 14 * s
        d = (f"M{x0+sw:.1f},{y0+95*s:.1f} Q{cx:.1f},{y0+8*s:.1f} {x0+w-sw:.1f},{y0+95*s:.1f} "
             f"L{x0+w-sw:.1f},{y0+400*s:.1f} Q{x0+w-sw:.1f},{y0+575*s:.1f} {cx:.1f},{y0+h-sw:.1f} "
             f"Q{x0+sw:.1f},{y0+575*s:.1f} {x0+sw:.1f},{y0+400*s:.1f} Z")
        g.append(f'<path d="{d}" fill="none" stroke="url(#gold)" stroke-width="{sw:.1f}" stroke-linejoin="round"/>')
    sy = cy - 5 * s  # the star's centre sits a little above the shield's middle
    if ring:
        g.append(f'<circle cx="{cx:.1f}" cy="{sy:.1f}" r="{178*s:.1f}" fill="none" stroke="#E2BE6A" stroke-opacity=".75" stroke-width="{4*s:.1f}" stroke-dasharray="{3*s:.1f} {9*s:.1f}" stroke-linecap="round"/>')
    if stars:
        for a in (22, 62, 118, 158, 202, 242, 298, 338):
            x, y = pt(cx, sy, 232 * s, a)
            g.append(f'<path d="{star5(x, y, 15*s)}" fill="url(#gold)"/>')
        for a in (0, 180):
            x, y = pt(cx, sy, 268 * s, a)
            g.append(f'<path d="{star5(x, y, 13*s)}" fill="url(#gold)"/>')
    def point(a, L, W, light, dark):
        tip = pt(cx, sy, L, a); l = pt(cx, sy, W, a - 90); r = pt(cx, sy, W, a + 90); c = (cx, sy)
        return (f'<path d="M{f(c)} L{f(tip)} L{f(l)}Z" fill="{light}"/>'
                f'<path d="M{f(c)} L{f(tip)} L{f(r)}Z" fill="{dark}"/>')
    for a in (45, 135, 225, 315):
        g.append(point(a, 158 * s, 30 * s, "url(#lite)", "url(#dark)"))
    for a in (0, 90, 180, 270):
        g.append(point(a, 250 * s, 40 * s, "url(#lite)", "url(#dark)"))
    g.append(f'<circle cx="{cx:.1f}" cy="{sy:.1f}" r="{7*s:.1f}" fill="#FFF3CF"/>')
    return "\n".join(g)

DEFS = '''<defs>
<linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F7E2A0"/><stop offset=".5" stop-color="#DDB45A"/><stop offset="1" stop-color="#B88E3A"/></linearGradient>
<linearGradient id="lite" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FCEDB9"/><stop offset="1" stop-color="#E6C06A"/></linearGradient>
<linearGradient id="dark" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#C79A42"/><stop offset="1" stop-color="#94702A"/></linearGradient>
<radialGradient id="bg" cx=".5" cy=".32" r=".85"><stop offset="0" stop-color="#7A73BD"/><stop offset=".6" stop-color="#5D5699"/><stop offset="1" stop-color="#433D78"/></radialGradient>
</defs>'''
def svg(w, h, body, bg=True):
    b = f'<rect width="{w}" height="{h}" fill="url(#bg)"/>' if bg else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">{DEFS}{b}{body}</svg>'


CAR = "M18.92,6.01C18.72,5.42 18.16,5 17.5,5h-11c-0.66,0 -1.21,0.42 -1.42,1.01L3,12v8c0,0.55 0.45,1 1,1h1c0.55,0 1,-0.45 1,-1v-1h12v1c0,0.55 0.45,1 1,1h1c0.55,0 1,-0.45 1,-1v-8l-2.08,-5.99zM6.5,16c-0.83,0 -1.5,-0.67 -1.5,-1.5S5.67,13 6.5,13s1.5,0.67 1.5,1.5S7.33,16 6.5,16zM17.5,16c-0.83,0 -1.5,-0.67 -1.5,-1.5s0.67,-1.5 1.5,-1.5 1.5,0.67 1.5,1.5 -0.67,1.5 -1.5,1.5zM5,11l1.5,-4.5h11L19,11L5,11z"
def badge(cx, cy, r):
    """the driver app's mark: a white disc with a purple car, at the shield's lower right"""
    s = r * 1.1 / 18
    return (f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{r:.1f}" fill="#FFFFFF" stroke="url(#gold)" stroke-width="{r*0.08:.1f}"/>'
            f'<path d="{CAR}" fill="#5D5699" transform="translate({cx-12*s:.1f},{cy-13*s:.1f}) scale({s:.3f})"/>')

files = {
  'icon-only.svg': svg(1024, 1024, mark(470, 500, 1.0) + badge(720, 760, 150)),
  'icon-foreground.svg': svg(1024, 1024, mark(490, 500, 0.66) + badge(650, 660, 100), bg=False),
  'icon-background.svg': svg(1024, 1024, ''),
  'splash.svg': svg(2732, 2732, mark(1366, 1366, 1.0) + badge(1620, 1640, 150)),
}
for name, s in files.items():
    open(f"{OUT}/{name}", "w").write(s)
print("ok")
