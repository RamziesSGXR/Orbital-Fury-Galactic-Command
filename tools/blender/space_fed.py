# THE FEDERATION: KEEL AND FRAME (GC 0.99.8). Ramzies, 30 November 2026, from the redesign board: "Number d and number e look best.
# Remember to keep in the expanse style mechanics when rebuilding." One family made from the two directions:
#   D, the keel gun: a lean armoured gunship forward. An armoured bow cap, then a plated block of decks banded by armour rings, and
#      under it the keel: the keel gun where the ship has one (the corvette's and the frigate's light mass driver; the cruiser's
#      spinal driver, fixed, so it fires only where the bow points: Ramzies, 30 November 2026), the torpedo magazine on the destroyer.
#   E, the module frame: behind that an open girder carrying the reaction-mass tanks, the reactor and a cross of radiators; the crew
#      in a round pale drum aft, banded in the livery; on the carrier and the transport the hangars and the troop and cargo modules
#      hung on the frame.
# The Expanse's mechanics, as the realism checklist has them (docs/ASSETS.md): the drive is the floor, so the decks are stacked across
# the ship (rows of windows run round the hull, never along a "deck"), and nothing spins (thrust is the gravity, the drums do not
# turn); heat leaves through radiator panels glowing dull red; reaction mass in tanks you can see; thruster blocks at the corners;
# point defence all round, out on arms where it stands clear of the hull; guns facing every way, no row down a centre line.
# Every part stands where js/space/config.js puts it. space.py execs this after its Federation kit (tw_*, OCT, tank, rcs, ...).

def kf_range(a, b, n): return [a] if n < 2 else [a + (b - a) * k / (n - 1) for k in range(n)]
def kf_solid(sh, *s): sh.__dict__.setdefault('solids', []).append(s)
def kf_inside(sh, c):
    """Is c inside the ship: a block of the hull, a drum, the frame or an armoured box?"""
    for st, y0, y1 in getattr(sh, 'tw_blocks', []):
        if min(y0, y1) <= c.y <= max(y0, y1) and in_sec(st, c): return True
    for s in getattr(sh, 'solids', []):
        if s[0] == 'drum':
            _, y0, y1, r, cx, cz = s
            if y0 <= c.y <= y1 and math.hypot(c.x - cx, c.z - cz) <= r: return True
        else:
            _, cc, hs = s
            if all(abs(c[q] - cc[q]) <= hs[q] for q in range(3)): return True
    return False
def kf_mount(sh, i, up=None):
    """A gun or point-defence part's barbette reaching down to whatever of the ship is under it (an arm when it stands well clear)."""
    p = sh.S['parts'][i]; q = sh.p(i); up = up or tw_up(p, q); depth = 1.5
    for k in range(1, 600):
        if kf_inside(sh, q - up * (k * 0.25)): depth = k * 0.25 + 0.8; break
    tw_mount(sh, i, depth=depth, up=up)
def kf_box(sh, mb, c, size, m, mtop=None):
    obox(mb, c, size, m, mtop=mtop); kf_solid(sh, 'box', V(*c), V(size[0] / 2, size[1] / 2, size[2] / 2))
def kf_frame(sh, y0, y1, rk, t):
    """E's open frame: a square girder rk from the axis, its longerons, frames and braces."""
    spine(sh, y0, y1, rk, t); kf_solid(sh, 'box', V(0, (y0 + y1) / 2, 0), V(rk, (y1 - y0) / 2, rk))
def kf_radiators(sh, y, rk, a, bh, bv, th=0.5, diag=False):
    """A cross of radiator panels standing out from the frame at y (2a along the ship), hinged at the frame: bh out to the flanks,
    bv up and down; diag, an X from the frame's corners."""
    for ang in ((45, 135, 225, 315) if diag else (0, 90, 180, 270)):
        d = V(math.cos(math.radians(ang)), 0, math.sin(math.radians(ang))); r0 = rk * (math.sqrt(2) if diag else 1.0)
        b = min(bh, bv) if diag else (bh if abs(d.x) > 0.5 else bv)
        tw_radiator(sh, d * (r0 + b) + V(0, y, 0), V(d.z, 0, -d.x), (0, 1, 0), a, b, th)
def kf_keel(sh, y0, y1, zg, gw, gh, gun=True, ribs=10, seed=0):
    """D's keel under the hull: a long armoured housing. gun: the keel gun (coils down it, its rails lit, the bore at the bow);
    otherwise a magazine (armour ribs, loading hatches, hazard stripes)."""
    kf_box(sh, sh.sb, (0, (y0 + y1) / 2, zg), (gw, y1 - y0, gh), F['armor_d'], mtop=F['armor'])
    for y in kf_range(y0 + gw * 0.8, y1 - gw * 0.8, ribs):
        obox(sh.sb, (0, y, zg), (gw * 1.22, max(0.4, gw * 0.22), gh * 1.22), F['steel'] if gun else F['armor_m'])
    if gun:
        for sx in (-1, 1): decal(sh.lt, (sx * (gw / 2 + 0.03), (y0 + y1) / 2, zg), (sx, 0, 0), (0, 1, 0), (y1 - y0) / 2 * 0.96, max(0.06, gh * 0.045), F['glow'], 0.02)
        ocyl(sh.sb, (0, y0 + 0.6, zg), (0, y0 - 0.4, zg), gh * 0.46, F['steel'], sides=12, mcap=F['armor_d'])
        disc(sh.dt, (0, y0 - 0.45, zg), (0, -1, 0), gh * 0.3, 12, F['black'], 0.02)
    else:
        n = max(2, int((y1 - y0) / (gw * 2.2)))
        for j in range(n):
            y = y0 + (y1 - y0) * (j + 0.5) / n
            if hsh(seed, j, 3) < 0.6: decal(sh.dt, (0, y, zg - gh / 2), (0, 0, -1), (0, 1, 0), gw * 0.5, gw * 0.3, F['black'], 0.03)
    stripes(sh.dt, (0, (y0 + y1) / 2, zg - gh / 2), (0, 0, -1), (0, 1, 0), (y1 - y0) / 2 * 0.9, gw * 0.08, max(6, int((y1 - y0) / 4)), [F['hazard'], F['black']], 0.02)
def kf_capacitors(sh, y0, y1, pts, s):
    """D's capacitor banks that feed the mass drivers: armoured boxes with lit status strips."""
    for x, z in pts:
        kf_box(sh, sh.sb, (x, (y0 + y1) / 2, z), (s, y1 - y0, s), F['armor_d'], mtop=F['armor'])
        for k in range(3): obox(sh.dt, (x, y0 + (y1 - y0) * (k + 1) / 4, z), (s * 1.12, max(0.3, s * 0.08), s * 1.12), F['steel'])
        out = V(1 if x > 0 else -1, 0, 0) if abs(x) > 1e-6 else V(0, 0, 1 if z > 0 else -1)
        decal(sh.lt, V(x, (y0 + y1) / 2, z) + out * (s / 2 + 0.03), out, (0, 1, 0), (y1 - y0) * 0.3, max(0.08, s * 0.03), F['screen'], 0.02)
def kf_drum(sh, y0, y1, r, lift, seed, cx=0.0, cz=0.0, sides=24, deck=3.2, rows=1, dark=0.22, lit=True, bands=True, rings=0):
    """E's crew drum: a pale cylinder whose decks are stacked across it (a ring of windows round it at a deck, every `rows` decks),
    a seam ring between panels every few decks, seams down its length, livery bands near its ends, worn patches; `rings` of D's armour
    rings round it, as round the fore block. It does not turn."""
    c0 = V(cx, 0, cz); roll = math.pi / sides
    ocyl(sh.dt, (cx, y0, cz), (cx, y1, cz), r, F['pale'], sides=sides, mcap=F['armor_d'], roll=roll)     # (near; a coarse twin far off)
    ocyl(sh.fr, (cx, y0, cz), (cx, y1, cz), r, F['pale'], sides=max(10, sides // 2), mcap=F['armor_d'], roll=roll)
    kf_solid(sh, 'drum', y0, y1, r, cx, cz)
    L = y1 - y0; ap = r * math.cos(math.pi / sides); fw = 2 * r * math.sin(math.pi / sides)
    def face(k, y): th = roll + TAU * (k + 0.5) / sides; n = V(math.cos(th), 0, -math.sin(th)); return c0 + V(0, y, 0) + n * ap, n, V(-math.sin(th), 0, -math.cos(th))
    bw = max(0.6, L * 0.035)
    if bands:
        for y in (y0 + L * 0.06, y1 - L * 0.06 - bw): band(sh.dt, c0 + V(0, y, 0), (0, 1, 0), r + lift, bw, sides, [F['livery']], roll=roll)
    nd = max(2, int(L * 0.8 / deck)); ys = [y0 + L * 0.1 + L * 0.8 * (j + 0.5) / nd for j in range(nd)]
    ring_ys = [y0 + L * (k + 1) / (rings + 1) for k in range(rings)]; rw = max(1.0, r * 0.16)
    for y in ring_ys:     # the armour rings: a proud band of plate, a darker groove round its middle
        ocyl(sh.dt, (cx, y - rw / 2, cz), (cx, y + rw / 2, cz), r + max(0.25, r * 0.025), F['armor_m'], sides=sides, mcap=F['armor_d'], roll=roll)
        band(sh.dt, c0 + V(0, y - rw * 0.12, 0), (0, 1, 0), r + max(0.25, r * 0.025) + lift * 0.5, rw * 0.24, sides, [F['armor_d']], roll=roll)
    for j, y in enumerate(ys):
        if any(abs(y - yr) < rw * 0.9 for yr in ring_ys): continue
        if j % 4 == 3: band(sh.dt, c0 + V(0, y - 0.12, 0), (0, 1, 0), r + lift * 0.4, 0.24, sides, [F['seam']], roll=roll); continue
        if not lit or j % rows: continue
        run = hsh(seed, j, 7) < 0.5     # a deck lit all round, or lit in stretches (cabins lit, stores dark)
        for k in range(sides):     # a window slot across each face: a deck reads as a ring of light round the drum
            if (hsh(seed, j, k // 3, 9) < dark * (1.6 if run else 0.6)): continue
            p, n, t = face(k, y)
            decal(sh.lt, p, n, (0, 1, 0), 0.26, fw * 0.36, F['win'], lift)
    for q in range(0, sides, max(1, sides // 8)):
        p, n, t = face(q, (y0 + y1) / 2); decal(sh.dt, p + t * (fw / 2 - 0.05), n, (0, 1, 0), L / 2 * 0.9, max(0.06, r * 0.008), F['seam'], lift * 0.5)
    for k in range(int(L * r / 60) + 3):     # worn patches: paint chipped to the metal, grime
        p, n, t = face(int(hsh(seed, k, 11) * sides) % sides, y0 + L * (0.08 + 0.84 * hsh(seed, k, 12)))
        decal(sh.dt, p + t * (hsh(seed, k, 13) - 0.5) * fw * 0.7, n, (0, 1, 0), 0.4 + 2.2 * hsh(seed, k, 14), 0.12 + 0.35 * hsh(seed, k, 15), F['scuff'] if k % 3 else F['grime'], lift * 0.3)
    return face
def kf_nameboard(sh, text, y, r, h, sx_list=(-1, 1)):
    """The hull number on a flat armoured board standing on a drum's flank, lit: the sign a pilot reads coming alongside."""
    w = len(text) * h * 0.85 + h * 0.4; zt = h * 0.75; xin = math.sqrt(max(0.0, r * r - zt * zt)) - 0.1; xout = r + 0.5
    for sx in sx_list:
        obox(sh.sb, (sx * (xin + xout) / 2, y, 0), (xout - xin, w, h * 1.5), F['armor_d'], mtop=F['armor_d'])
        hull_number(sh.lt, text, (sx * xout, y, 0), (sx, 0, 0), h, F['sign'], 0.03)
def kf_cells(sh, i, z_from, nx=4, ny=4, pitch=3.5):
    """Missile cells on top: an armoured box from z_from up to the part, its lids in a grid, hazard stripes down its sides."""
    q = sh.p(i); h = q.z - z_from; wx, wy = nx * pitch + 2, ny * pitch + 1.4
    kf_box(sh, sh.sb, (0, q.y, z_from + h / 2), (wx, wy, h), F['armor'], mtop=F['armor_d'])
    for c_ in range(nx):
        for r_ in range(ny):
            cc = V((c_ - (nx - 1) / 2) * pitch, q.y + (r_ - (ny - 1) / 2) * pitch * 0.97, q.z)
            decal(sh.dt, cc, (0, 0, 1), (0, 1, 0), 1.6, 1.5, F['plate'], 0.02); decal(sh.dt, cc, (0, 0, 1), (0, 1, 0), 1.32, 1.22, F['black'], 0.05)
    for sx in (-1, 1): stripes(sh.dt, (sx * (wx / 2 + 0.02), q.y, q.z - 1.2), (sx, 0, 0), (0, 1, 0), wy / 2 - 0.4, 0.6, 14, [F['hazard'], F['black']], 0.02)
    sh.put(i, q)
def kf_side_cells(sh, x_in):
    """The frigate's missile cells in armoured boxes on its flanks, from the hull side out to the part, lids on top."""
    for i in sh.idx('launcher'):
        q = sh.p(i); sx = 1 if q.x > 0 else -1; x1 = q.x + sx * 3.4; xc = (sx * x_in + x1) / 2; wd = abs(x1 - sx * x_in)
        kf_box(sh, sh.sb, (xc, q.y, q.z - 6.3), (wd, 24, 12.6), F['armor'], mtop=F['armor_d'])
        for c_ in range(2):
            for r_ in range(6):
                cc = V(q.x + (c_ - 0.5) * 3.0, q.y + (r_ - 2.5) * 3.6, q.z); decal(sh.dt, cc, (0, 0, 1), (0, 1, 0), 1.6, 1.3, F['plate'], 0.02); decal(sh.dt, cc, (0, 0, 1), (0, 1, 0), 1.35, 1.05, F['black'], 0.05)
        stripes(sh.dt, (xc, q.y - 12.02, q.z - 1.0), (0, -1, 0), (1, 0, 0), wd / 2 - 0.2, 0.5, 9, [F['hazard'], F['black']], 0.02)
        stencil(sh.dt, (x1 + sx * 0.05, q.y + 4, q.z - 4.0), (sx, 0, 0), 4.0, 1.4, 3, 0.05)
        decal(sh.lt, (x1 + sx * 0.05, q.y, q.z - 10.6), (sx, 0, 0), (0, 1, 0), 11.0, 0.12, F['glow'], 0.05)
        sh.put(i, q)
def kf_fore(sh, y0, y1, hw, hh, ch, H_, LIFT, seed, rings, skip=None, deck=3.2, every=2.4, w=0.9, ht=0.55):
    """D's fore block: plated, decks stacked across it, armour rings round it."""
    st, rg = tw_block(sh, 'fore', y0, y1, hw, hh, ch)
    tw_plates(sh.pl, rg, [0], max(3.8, hw * 0.6), max(5.4, hh * 0.78), H_, seed=seed, skip=skip)
    tw_decks(sh, st, y0 + 2, y1 - 2, deck, LIFT, every=every, w=w, ht=ht, skip=skip, frame=0, faces=(1, 5, 0, 6, 2, 4), rows=2)
    for y, wd in rings: tw_sleeve(sh.sb, st, y, wd, LIFT * 2.4, F['armor_m']); tw_sleeve(sh.dt, st, y, wd * 0.3, LIFT * 2.4 + 0.04, F['armor_d'])
    chine_strip(sh, st, y0 + 2, y1 - 2, LIFT)
    return st
def kf_marks(sh, st, LIFT, em_y, em_r, sign_y, sign_w, hatch_y, hatch_w, z_sign=None, z_hatch=None):
    """The emblem, a lit warning sign and a screen-lit hatch on each flank of a block."""
    for sx in (-1, 1):
        k = 1 if sx > 0 else 5
        p_, n_ = on_edge(st, k, 0.5, em_y); emblem(sh.dt, p_, n_, em_r, LIFT + 0.02)
        p_, n_ = on_edge(st, k, 0.15 if z_sign is None else z_sign, sign_y); warn_sign(sh, p_, n_, sign_w, sign_w * 0.4, LIFT + 0.02)
        p_, n_ = on_edge(st, k, 0.8 if z_hatch is None else z_hatch, hatch_y); screen_hatch(sh, p_, n_, hatch_w, hatch_w * 1.3, LIFT + 0.02)
def kf_rcs_frame(sh, ys, rk, s_):
    for y in ys:
        for sx in (-1, 1):
            for sz in (-1, 1): rcs(sh, (sx * (rk + s_ * 0.2), y, sz * (rk + s_ * 0.2)), s_, [(sx, 0, 0), (0, 0, sz)])
def kf_rcs_drum(sh, y, r, s_):
    for sx in (-1, 1):
        for sz in (-1, 1): rcs(sh, (sx * (r * 0.707 + s_ * 0.2), y, sz * (r * 0.707 + s_ * 0.2)), s_, [(sx, 0, 0), (0, 0, sz)])

def fed_corvette():
    # the short one: the bow cap, the fore block (two armour rings, the point defence on top), the keel gun under it to past the bow,
    # the frame (four tanks, an X of radiators, the side point defence out on arms), the crew drum, the bell.
    sh = Ship('fed_corvette'); H_ = 0.12; LIFT = H_ * 1.3 + 0.05
    hw, hh, ch = 4.8, 5.0, 1.6
    tw_bow(sh, -33.6, -25, hw, hh, ch, tip=0.45, ph=0.28, seed=1)
    pd1 = sh.p(1); keep = lambda c: (c - pd1).length < 2.4
    st_f = kf_fore(sh, -25, -5, hw, hh, ch, H_, LIFT, 2, ((-20.5, 1.0), (-8.0, 1.0)), skip=keep, deck=2.9, every=2.0, w=0.6, ht=0.4)
    kf_mount(sh, 1)
    kf_keel(sh, -34.5, 3, -5.95, 2.6, 1.9, gun=True, ribs=8)
    kf_frame(sh, -5, 16, 2.2, 0.5)
    obox(sh.sb, (0, 0.5, -3.6), (1.4, 2.4, 2.8), F['armor_d'])     # the keel gun's pylon to the frame
    kf_capacitors(sh, -4.4, -0.6, ((0, -3.7),), 1.6)
    for sx in (-1, 1):
        for sz in (-1, 1): tank(sh, (sx * 3.3, -3.6, sz * 3.3), (sx * 3.3, 5.6, sz * 3.3), 1.3, 12)
    kf_radiators(sh, 10.5, 2.2, 4.3, 3.2, 3.2, th=0.3, diag=True)
    for i in (2, 3): kf_mount(sh, i)
    kf_rcs_frame(sh, (-4.4, 15.4), 2.2, 0.9)
    kf_drum(sh, 16, 30.4, 5.9, 0.12, 5, sides=16, deck=2.9, rings=1)
    kf_nameboard(sh, '14', 23.4, 5.9, 1.6)
    kf_marks(sh, st_f, LIFT, -15, 1.3, -23.0, 2.0, -12, 1.3)
    nav(sh, 28.6, 6.05); octa(sh.lt, (0, -33.9, 2.0), 0.22, F['lamp']); octa(sh.lt, (0, 30.0, 5.95), 0.22, F['lamp'])
    tw_drive(sh, 30.4, 4.2, (2.2, 3.8, 3.8))
    tw_finish(sh, LIFT)
    return sh.done()

def fed_frigate():
    # the line: the bow cap, the fore block with the missile cells in armoured boxes on its flanks, the keel gun from the bow to the
    # frame, the frame (tanks, the capacitor bank, the point defence on a pedestal, a cross of radiators), the crew drum, the bell.
    sh = Ship('fed_frigate'); H_ = 0.16; LIFT = H_ * 1.3 + 0.05
    hw, hh, ch = 6.6, 6.4, 2.0
    tw_bow(sh, -58.2, -46, hw, hh, ch, tip=0.45, ph=0.36, seed=11)
    boxes = lambda c: abs(c.x) > hw - 0.9 and -31 < c.y < -5 and c.z > -6.5
    st_f = kf_fore(sh, -46, -4, hw, hh, ch, H_, LIFT, 12, ((-42.0, 1.4), (-35.5, 1.4)), skip=boxes, deck=3.0, every=2.2, w=0.7, ht=0.45)
    kf_side_cells(sh, hw)
    kf_keel(sh, -59.5, 12, -7.95, 3.6, 3.1, gun=True, ribs=12)
    kf_frame(sh, -4, 30, 3.2, 0.7)
    obox(sh.sb, (0, 8.5, -4.8), (2.0, 2.6, 3.2), F['armor_d'])
    kf_capacitors(sh, -3.2, 4.0, ((0, -4.9),), 2.8)
    for sx in (-1, 1):
        for sz in (-1, 1): tank(sh, (sx * 4.6, -2.4, sz * 4.6), (sx * 4.6, 14.4, sz * 4.6), 2.2, 14)
    pq = sh.p(3); kf_box(sh, sh.sb, (0, pq.y, (3.2 + 9.2) / 2), (3.2, 3.2, 6.0), F['armor_d'], mtop=F['armor']); kf_mount(sh, 3)
    kf_radiators(sh, 22.5, 3.2, 6.0, 5.7, 3.7, th=0.35)
    kf_rcs_frame(sh, (-3.4, 29.4), 3.2, 1.2)
    kf_drum(sh, 30, 50.4, 9.2, 0.14, 15, sides=20, deck=3.0, rings=1)
    kf_nameboard(sh, '22', 42.0, 9.2, 2.4)
    kf_marks(sh, st_f, LIFT, -39.0, 1.9, -44.3, 2.6, -44.3, 1.6, z_sign=0.12, z_hatch=0.85)
    nav(sh, 48.4, 9.35); octa(sh.lt, (0, -58.5, 3.0), 0.3, F['lamp']); octa(sh.lt, (0, 50.2, 9.25), 0.3, F['lamp'])
    tw_drive(sh, 50.4, 6.0, (3.2, 5.6, 8.5))
    tw_finish(sh, LIFT)
    return sh.done()

def fed_destroyer():
    # the ship-killer: the torpedo tube's mouth in the bow cap, the fore block (armour rings, the heavy turret on top) over the keel
    # torpedo magazine, the frame (tanks, the radiators, the reactor's housing with the point defence out on arms, the shield
    # generator on a pedestal), the crew drum, the bell.
    sh = Ship('fed_destroyer'); H_ = 0.2; LIFT = H_ * 1.3 + 0.05
    hw, hh, ch = 10.5, 11.0, 3.2
    tw_bow(sh, -90, -64, hw, hh, ch, tip=0.6, ph=0.55, seed=21)
    disc(sh.dt, (0, -90.9, 0), (0, -1, 0), 2.7, 16, F['black'], 0.02); annulus(sh.dt, (0, -90.9, 0), (0, -1, 0), 2.75, 3.4, 16, [F['hazard'], F['black']], 0.02)
    annulus(sh.lt, (0, -90.9, 0), (0, -1, 0), 2.2, 2.45, 12, [F['glow']], 0.04); sh.put(1, V(0, -85.5, 0))
    tur = sh.p(2); keep = lambda c: (c - tur).length < 8.4
    st_f = kf_fore(sh, -64, 2, hw, hh, ch, H_, LIFT, 22, ((-57.0, 2.0), (-44.0, 2.0), (-4.0, 2.0)), skip=keep, deck=3.2, every=2.4, w=0.8, ht=0.5)
    kf_mount(sh, 2)
    kf_keel(sh, -62, -2, -12.7, 6.0, 3.4, gun=False, ribs=7, seed=21)
    kf_frame(sh, 2, 58, 4.4, 0.9)
    for sx in (-1, 1):
        for sz in (-1, 1): tank(sh, (sx * 6.4, 4, sz * 6.4), (sx * 6.4, 21, sz * 6.4), 2.6, 14)
    kf_radiators(sh, 12.5, 4.4, 8.0, 6.2, 5.2, th=0.4)
    reactor_ring(sh, 5, 9.0, 9.0, 2.6, 7.5, LIFT)
    for i in (3, 4): kf_mount(sh, i)
    kf_box(sh, sh.sb, (0, 49.5, (4.4 + 10.0) / 2), (8, 10, 10.0 - 4.4), F['armor_d'], mtop=F['armor']); fed_dome(sh, 6, 10.0, 3.5)
    kf_rcs_frame(sh, (3.0, 57.0), 4.4, 1.4)
    kf_drum(sh, 58, 80, 12.6, 0.18, 25, sides=24, deck=3.2, rings=1)
    kf_nameboard(sh, '31', 70.0, 12.6, 3.0)
    kf_marks(sh, st_f, LIFT, -50, 2.6, -37, 4.0, -9, 2.2)
    nav(sh, 77.5, 12.75); octa(sh.lt, (0, -90.5, 6.0), 0.35, F['lamp']); octa(sh.lt, (0, 79.8, 12.6), 0.35, F['lamp'])
    tw_drive(sh, 80, 8.0, (4.4, 7.6, 8.4))
    tw_finish(sh, LIFT)
    return sh.done()

def fed_cruiser():
    # the backbone: the bow cap, the fore block (armour rings; two heavy turrets on its upper corners, the missile cells over its aft
    # end, point defence out on arms) over the keel gun (the spinal driver, from past the bow to the frame), the frame (tanks, the radiators, the
    # reactor's housing, the capacitor banks that feed the mass drivers), the crew drum (the after turret, the shield generator and
    # the after point defence on it), the bell.
    sh = Ship('fed_cruiser'); H_ = 0.34; LIFT = H_ * 1.3 + 0.05
    hw, hh, ch = 17.0, 18.0, 5.5
    tw_bow(sh, -150, -120, hw, hh, ch, tip=0.45, ph=0.95, seed=31)
    tur = [sh.p(i) for i in (1, 2)]; pdf = [sh.p(6), sh.p(7)]; cq = sh.p(5)
    keep = lambda c: any((c - t).length < 8.4 for t in tur) or any((c - p_).length < 2.6 for p_ in pdf) or (abs(c.y - cq.y) < 9 and c.z > hh - 3 and abs(c.x) < 9.5)
    st_f = kf_fore(sh, -120, 0, hw, hh, ch, H_, LIFT, 32, ((-112.0, 3.2), (-94.0, 3.2), (-38.0, 3.2), (-20.0, 3.2)), skip=keep, deck=3.4, every=3.0, w=1.0, ht=0.6)
    for i in (1, 2, 6, 7): kf_mount(sh, i)
    kf_cells(sh, 5, hh - 1.0)
    kf_keel(sh, -151.6, -8, -20.6, 9.0, 5.2, gun=True, ribs=16, seed=31)     # (the spinal driver: part 4, at its muzzle)
    kf_frame(sh, 0, 60, 8.5, 1.4)
    for sx in (-1, 1):
        for sz in (-1, 1): tank(sh, (sx * 12.5, 3, sz * 12.5), (sx * 12.5, 27, sz * 12.5), 5.0, 16)
    kf_radiators(sh, 15.0, 8.5, 11.0, 10.4, 7.9, th=0.6)
    reactor_ring(sh, 10, 13.0, 13.0, 4.0, 8.0, LIFT)
    kf_capacitors(sh, 48, 58, [(sx * 10.5, sz * 10.5) for sx in (-1, 1) for sz in (-1, 1)], 5.0)
    kf_rcs_frame(sh, (1.5, 58.5), 8.5, 2.2)
    rcs_on(sh, st_f, -116.5, 2.4, True)
    R = 19.5
    kf_drum(sh, 60, 136, R, 0.3, 35, sides=24, deck=3.4, rows=2, rings=2)
    for i in (3, 8, 9): kf_mount(sh, i)
    q = sh.p(11); fed_dome(sh, 11, q.z - 4.5, 4.5)
    kf_nameboard(sh, '07', 114.0, R, 6.0)
    kf_rcs_drum(sh, 133.5, R, 2.4)
    kf_marks(sh, st_f, LIFT, -86, 5.0, -104, 6.0, -28, 3.0)
    nav(sh, 131, R + 0.2, r=0.5); octa(sh.lt, (0, -150.5, 8.0), 0.5, F['lamp']); octa(sh.lt, (0, 135.8, R + 0.1), 0.5, F['lamp']); octa(sh.lt, (0, 135.8, -R - 0.1), 0.5, F['lamp'])
    tw_drive(sh, 136, 15.0, (7.5, 12.5, 11.2))
    tw_finish(sh, LIFT)
    return sh.done()

def fed_battleship():
    # (GC 0.99.13) the capital ship, a Shipyard's great work: keel and frame at its greatest. The bow cap; the long fore block
    # banded by armour rings, six heavy turrets round it (its upper corners fore and amidships, its lower corners fore: guns
    # facing every way, none in a row down the middle), the missile cells over its aft end, point defence out on arms at its
    # corners; under it the keel and the spinal driver the length of the block; the frame behind (tanks at its corners, two
    # crosses of radiators either side of the reactor's housing, the capacitor banks); the crew drum, three decks, the shield
    # generator's dome and the after point defence on it; the bell.
    sh = Ship('fed_battleship'); H_ = 0.34; LIFT = H_ * 1.3 + 0.05
    hw, hh, ch = 23.0, 25.0, 7.0
    tw_bow(sh, -210, -178, hw, hh, ch, tip=0.45, ph=0.95, seed=51)
    tur = [sh.p(i) for i in (2, 3, 4, 5, 6, 7)]; pdf = [sh.p(i) for i in (10, 11, 14, 15)]; cq = [sh.p(8), sh.p(9)]
    keep = lambda c: any((c - t).length < 9.5 for t in tur) or any((c - p_).length < 3.0 for p_ in pdf) or any(abs(c.y - q.y) < 10 and c.z > hh - 3 and abs(c.x - q.x) < 9.5 for q in cq)
    st_f = kf_fore(sh, -178, 8, hw, hh, ch, H_, LIFT, 52, ((-170.0, 3.6), (-150.0, 3.6), (-100.0, 3.6), (-62.0, 3.6), (-12.0, 3.6), (3.0, 3.6)), skip=keep, deck=3.4, every=3.0, w=1.0, ht=0.6)
    for i in (2, 3, 4, 5, 6, 7, 10, 11, 14, 15): kf_mount(sh, i)
    for i in (8, 9): kf_cells(sh, i, hh - 1.0)
    kf_keel(sh, -211.6, -6, -28.5, 12.0, 7.0, gun=True, ribs=22, seed=51)     # (the spinal driver: part 1, at its muzzle)
    kf_frame(sh, 8, 92, 11.5, 1.8)
    for sx in (-1, 1):
        for sz in (-1, 1):
            tank(sh, (sx * 16.5, 12, sz * 16.5), (sx * 16.5, 38, sz * 16.5), 6.5, 16); tank(sh, (sx * 16.5, 64, sz * 16.5), (sx * 16.5, 80, sz * 16.5), 6.5, 16)
    kf_radiators(sh, 24.0, 11.5, 12.0, 14.0, 11.0, th=0.7)
    kf_radiators(sh, 74.0, 11.5, 10.0, 13.0, 10.0, th=0.7)
    reactor_ring(sh, 16, 17.0, 17.0, 5.0, 9.0, LIFT)
    kf_capacitors(sh, 83, 91, [(sx * 13.5, sz * 13.5) for sx in (-1, 1) for sz in (-1, 1)], 6.0)
    kf_rcs_frame(sh, (9.5, 90.5), 11.5, 2.8)
    rcs_on(sh, st_f, -172.0, 3.0, True)
    R = 27.0
    kf_drum(sh, 92, 194, R, 0.3, 55, sides=28, deck=3.4, rows=3, rings=3)
    for i in (12, 13): kf_mount(sh, i)
    q = sh.p(17); fed_dome(sh, 17, q.z - 5.0, 5.0)
    kf_nameboard(sh, '01', 168.0, R, 7.5)
    kf_rcs_drum(sh, 191.0, R, 3.0)
    kf_marks(sh, st_f, LIFT, -118, 6.5, -152, 7.5, -40, 3.5)
    nav(sh, 189, R + 0.2, r=0.6); octa(sh.lt, (0, -210.5, 10.0), 0.6, F['lamp']); octa(sh.lt, (0, 193.8, R + 0.1), 0.6, F['lamp']); octa(sh.lt, (0, 193.8, -R - 0.1), 0.6, F['lamp'])
    tw_drive(sh, 194, 19.0, (9.5, 16.0, 14.5))
    tw_finish(sh, LIFT)
    return sh.done()

def fed_carrier():
    # the carrier: the bow cap, the fore block (the light turret on a raised gun deck, point defence out on arms), the crew drum
    # amidships with a hangar module clamped to each flank (the bays open to port and starboard: the wings leave them), the frame
    # (the reactor's housing, tanks, a cross of radiators), the after drum with the shield generator and the after point defence,
    # the bell.
    sh = Ship('fed_carrier'); H_ = 0.34; LIFT = H_ * 1.3 + 0.05
    hw, hh, ch = 22.0, 18.0, 6.0
    tw_bow(sh, -170, -142, hw, hh, ch, tip=0.5, ph=0.95, seed=41)
    tq = sh.p(1); keep = lambda c: far_box((0, tq.y, hh), (7.5, 7.5, 3))(c) or any((c - sh.p(i)).length < 2.6 for i in (4, 5))
    st_f = kf_fore(sh, -142, -86, hw, hh, ch, H_, LIFT, 42, ((-136.0, 3.2), (-124.0, 3.2), (-90.0, 3.2)), skip=keep, deck=3.4, every=3.0, w=1.0, ht=0.6)
    kf_box(sh, sh.sb, (0, tq.y, (hh - 0.5 + 21.4) / 2), (13, 13, 21.4 - hh + 0.5), F['armor_d'], mtop=F['armor']); kf_mount(sh, 1)
    for i in (4, 5): kf_mount(sh, i)
    rcs_on(sh, st_f, -138.0, 2.4, True)
    # amidships: the crew drum and the hangar modules hung on it by girders
    hy0, hy1 = -82.0, 48.0; RD = 17.5
    kf_drum(sh, -86, 44, RD, 0.3, 43, sides=24, deck=3.4, rows=2, rings=3)
    for sx in (-1, 1):
        X = lambda x: sx * x
        roof = [(X(20.0), 16.0), (X(45.0), 16.0), (X(45.0), 11.0), (X(20.0), 11.0)]
        floor_ = [(X(45.0), -11.0), (X(45.0), -16.0), (X(20.0), -16.0), (X(20.0), -11.0)]
        if sx < 0: roof, floor_ = roof[::-1], floor_[::-1]
        ext_xz(sh.sb, roof, hy0, hy1, F['armor'], mcap=F['armor_d']); ext_xz(sh.sb, floor_, hy0, hy1, F['armor'], mcap=F['armor_d'])
        ext_xz(sh.sb, [(X(20.0), 11.0), (X(25.0), 11.0), (X(25.0), -11.0), (X(20.0), -11.0)][::sx], hy0, hy1, F['bay'])
        for y0_, y1_ in ((hy0, hy0 + 6), (hy1 - 6, hy1)): ext_xz(sh.sb, [(X(25.0), 11.0), (X(45.0), 11.0), (X(45.0), -11.0), (X(25.0), -11.0)][::sx], y0_, y1_, F['armor'], mcap=F['armor_d'])
        kf_solid(sh, 'box', V(X(32.5), (hy0 + hy1) / 2, 0), V(12.5, (hy1 - hy0) / 2, 16))
        wr = [ringY(hy0, [(X(20.5), 16.0), (X(44.5), 16.0)]), ringY(hy1, [(X(20.5), 16.0), (X(44.5), 16.0)])]
        plating(sh.pl, wr, 0, [0], 7.0, 10, 0.5, H_, tw_pick(44 + sx), out=(0, 0, 1))
        wf = [ringY(hy0, [(X(44.5), -16.0), (X(20.5), -16.0)]), ringY(hy1, [(X(44.5), -16.0), (X(20.5), -16.0)])]
        plating(sh.pl, wf, 0, [0], 7.0, 10, 0.5, H_, tw_pick(46 + sx), out=(0, 0, -1))
        nb = 5; by0, by1 = hy0 + 6, hy1 - 6; bw = (by1 - by0) / nb
        for j in range(1, nb): obox(sh.sb, (X(35.0), by0 + bw * j, 0), (20.0, 1.6, 22.0), F['armor_d'])
        for j in range(nb):
            yc = by0 + bw * (j + 0.5)
            decal(sh.sb, (X(25.0), yc, 6.0), (sx, 0, 0), (0, 1, 0), bw * 0.4, 0.3, F['baylit'], 0.02); decal(sh.sb, (X(25.0), yc, -5.0), (sx, 0, 0), (0, 1, 0), bw * 0.4, 0.25, F['baylit'], 0.02)
            decal(sh.dt, (X(25.0), yc, 0.5), (sx, 0, 0), (0, 1, 0), bw * 0.3, 2.4, F['black'], 0.02)
            decal(sh.lt, (X(34.0), yc, 10.95), (0, 0, -1), (0, 1, 0), bw * 0.38, 0.3, F['baylit'], 0.02)
            for lane in (-1, 1):
                for m_ in range(6): decal(sh.lt, (X(26.5 + m_ * 3.0), yc + lane * bw * 0.22, -10.95), (0, 0, 1), (1, 0, 0), 0.45, 0.28, F['glow'] if m_ < 5 else F['hazard'], 0.02)
            stripes(sh.dt, (X(44.97), yc, -11.6), (sx, 0, 0), (0, 1, 0), bw * 0.46, 0.45, 12, [F['hazard'], F['black']], 0.02)
            stripes(sh.dt, (X(44.97), yc, 11.6), (sx, 0, 0), (0, 1, 0), bw * 0.46, 0.45, 12, [F['hazard'], F['black']], 0.02)
            hull_number(sh.lt, str(j + 1), (X(45.0), yc, 13.5), (sx, 0, 0), 2.6, F['stencil'], 0.04)
        bar(sh.lt, (X(44.8), by0 + 1, -11.1), (X(44.8), by1 - 1, -11.1), 0.25, 0.2, F['glow']); bar(sh.lt, (X(44.8), by0 + 1, 11.1), (X(44.8), by1 - 1, 11.1), 0.25, 0.2, F['glow'], up=V(0, 0, -1))
        for y in (hy0 + 2, hy1 - 2): octa(sh.lt, (X(45.2), y, 15.0), 0.55, F['red'] if sx > 0 else F['green'])
        emblem(sh.dt, (X(45.0), hy0 + 3.0, 0.0), (sx, 0, 0), 2.4, 0.04)
        for y in kf_range(hy0 + 8, hy1 - 8, 5):     # the girders the module hangs on, from the drum
            for z in (9.0, -9.0): bar(sh.sb, (X(math.sqrt(RD * RD - z * z) - 0.6), y, z), (X(20.3), y, z), 2.0, 2.0, F['truss'], up=V(0, 1, 0))
    for i in sh.idx('hangar'): sh.put(i, sh.p(i))
    kf_frame(sh, 44, 100, 10.0, 1.5)
    reactor_ring(sh, 8, 15.0, 15.0, 4.5, 6.0, LIFT)
    for sx in (-1, 1):
        for sz in (-1, 1): tank(sh, (sx * 14.0, 61, sz * 14.0), (sx * 14.0, 96, sz * 14.0), 5.0, 16)
    kf_radiators(sh, 78.5, 10.0, 13.5, 17.0, 7.0, th=0.6)
    kf_rcs_frame(sh, (58.5, 99.0), 10.0, 2.2)
    R = 19.5
    kf_drum(sh, 100, 150.6, R, 0.3, 47, sides=24, deck=3.4, rows=2, rings=1)
    for i in (6, 7): kf_mount(sh, i)
    q = sh.p(9); fed_dome(sh, 9, q.z - 4.5, 4.5)
    kf_nameboard(sh, '02', 134.0, R, 6.0)
    kf_rcs_drum(sh, 148.0, R, 2.4)
    kf_marks(sh, st_f, LIFT, -112, 5.0, -130, 6.0, -96, 3.0)
    nav(sh, 146, R + 0.2, r=0.5); octa(sh.lt, (0, -170.5, 7.0), 0.5, F['lamp']); octa(sh.lt, (0, 150.4, R + 0.1), 0.5, F['lamp'])
    tw_drive(sh, 150.6, 16.0, (8.0, 13.0, 16.4))
    tw_finish(sh, LIFT)
    return sh.done()

def fed_transport():
    # the transport: the bow cap and the command block, then the frame with three rings of round modules hung on it (troops behind
    # rows of windows, cargo stencilled; the after ring carries the two landers clamped to its flanks; the point defence on the middle
    # ring's top module), an X of radiators, the crew drum, the bell.
    sh = Ship('fed_transport'); H_ = 0.2; LIFT = H_ * 1.3 + 0.05
    tw_bow(sh, -80, -68, 9.0, 9.5, 3.0, tip=0.55, ph=0.5, seed=51)
    st_c = kf_fore(sh, -68, -50, 9.0, 9.5, 3.0, H_, LIFT, 52, ((-58.0, 1.8),), deck=2.8, every=2.2, w=0.8, ht=0.5)
    kf_frame(sh, -50, 40, 4.0, 1.0)
    for j, (y0, y1) in enumerate(((-48, -24), (-22, 2), (4, 28))):
        for name, (cx, cz) in (('top', (0, 10.6 if j != 1 else 9.95)), ('bot', (0, -10.6)), ('port', (13.6, 0)), ('stbd', (-13.6, 0))):
            if j == 2 and name in ('port', 'stbd'): continue
            troops = (j + len(name)) % 2 == 0
            face = kf_drum(sh, y0, y1, 6.15, 0.14, 53 + j * 4 + len(name), cx=cx, cz=cz, sides=16, deck=2.8, lit=troops, bands=True)
            out = V(1 if cx > 0 else -1 if cx < 0 else 0, 0, 1 if cz > 3 else -1 if cz < -3 else 0)
            k_out = min(range(16), key=lambda k: -face(k, 0)[1].dot(out))
            p_, n_, t_ = face(k_out, (y0 + y1) / 2)
            decal(sh.dt, p_, n_, (0, 1, 0), 2.6, 2.0, F['armor_d'], 0.14); decal(sh.dt, p_, n_, (0, 1, 0), 2.1, 1.5, F['black'], 0.16)
            stripes(sh.dt, p_ - t_ * 2.4, n_, (0, 1, 0), 2.6, 0.3, 8, [F['hazard'], F['black']], 0.16)
            if not troops: stencil(sh.dt, p_ + V(0, 6.5, 0), n_, 4.0, 1.6, 3, 0.16)
            for yy in (y0 + 2, y1 - 2): bar(sh.dt, V(0, yy, 0) + out * 3.2, V(cx, yy, cz) - out * 5.6, 1.0, 1.0, F['truss'], up=V(0, 1, 0))
    # the landers on the after ring: lifting bodies with a canopy strip and their own thrusters, clamped by the belly
    for sx in (-1, 1):
        x = sx * 13.6; lst = [(5.0, 1.2, 1.2, 2.2, 0.4, -0.8, 1.6, -1.6), (9.0, 3.0, 2.8, 4.8, 1.6, -1.8, 4.0, -3.0), (24.0, 3.4, 3.0, 5.0, 1.8, -2.0, 4.4, -3.2), (29.0, 3.0, 2.6, 4.4, 1.4, -1.6, 3.8, -2.8)]
        rg_ = hull_rings(lst, x, 0.0); a = MB('lander%d' % sx, only='full'); hull(a, rg_, [F['armor'], F['armor_m'], F['armor_m'], F['armor_d'], F['armor_m'], F['armor_m'], F['armor'], F['plate']], caps=(F['armor_d'], F['armor_d'])); a.done()
        b = MB('lander%d_far' % sx, only='lod'); hull(b, rg_, [F['armor_m']] * 8, caps=(F['armor_d'], F['armor_d'])); b.done()
        decal(sh.lt, (x, 9.5, 2.95), V(0, -0.35, 1), (1, 0, 0), 1.8, 0.35, F['win'], 0.05)
        for xx in (-1.8, 1.8): nozzle(sh.sb, (x + xx, 29.0, -0.5), (0, 1, 0), 0.9, 1.1, 1.2, F['steel'], F['armor_d'], F['eng'], sides=8)
        bar(sh.dt, (sx * 4.2, 14, 0), (x - sx * 4.4, 14, 0), 1.2, 1.2, F['truss'], up=V(0, 1, 0)); bar(sh.dt, (sx * 4.2, 22, 0), (x - sx * 4.4, 22, 0), 1.2, 1.2, F['truss'], up=V(0, 1, 0))
        hull_number(sh.lt, '1' if sx > 0 else '2', (x + sx * 5.0, 16.5, 0.0), (sx, 0, 0), 1.8, F['stencil'], 0.05)
    kf_mount(sh, 1)
    kf_radiators(sh, 34.0, 4.0, 4.4, 7.6, 7.6, th=0.4, diag=True)
    kf_rcs_frame(sh, (-49.0, 39.0), 4.0, 1.6)
    R = 10.4
    kf_drum(sh, 40, 70.6, R, 0.18, 59, sides=20, deck=2.9, rings=1)
    kf_nameboard(sh, '48', 56.0, R, 3.0)
    kf_marks(sh, st_c, LIFT, -63, 2.4, -53, 3.2, -53, 2.0)
    nav(sh, 68, R + 0.2); octa(sh.lt, (0, -80.5, 3.0), 0.35, F['lamp']); octa(sh.lt, (0, 70.4, R + 0.1), 0.35, F['lamp'])
    tw_drive(sh, 70.6, 7.0, (4.0, 6.6, 8.1))
    tw_finish(sh, LIFT)
    return sh.done()

def fed_platform():
    # (GC 0.99.9) the gun platform, a satellite of the station (the hub for Ramzies, 30 November 2026: gun platforms round the station).
    # No drive and no crew drum: an armoured face toward the threat; the gun block, plated and ringed, the heavy turret on top and point
    # defence under it, a watch's few lit windows; the girder aft to the reactor's housing with two radiator panels out to the flanks and
    # point defence on top; thruster blocks at the corners to turn it; a sensor block and dish astern; the livery's marks on the flanks.
    sh = Ship('fed_platform'); H_ = 0.1; LIFT = H_ * 1.3 + 0.05
    hw, hh, ch = 8.0, 5.6, 2.2
    tw_bow(sh, -21.2, -15, hw, hh, ch, tip=0.72, ph=0.32, seed=81)
    tur = sh.p(0); keep = lambda c: (c - tur).length < 8.4
    st_f = kf_fore(sh, -15, 6.5, hw, hh, ch, H_, LIFT, 82, ((-12.5, 1.0), (3.8, 1.0)), skip=keep, deck=2.8, every=2.4, w=0.5, ht=0.35)
    kf_mount(sh, 0); kf_mount(sh, 2)
    kf_frame(sh, 6.5, 19.5, 2.2, 0.45)
    st_r = reactor_ring(sh, 3, 4.4, 4.2, 1.4, 3.4, LIFT)
    kf_mount(sh, 1)
    for sx in (-1, 1):
        d = V(sx, 0, 0); tw_radiator(sh, d * (4.6 + 3.1) + V(0, sh.p(3).y, 0), V(d.z, 0, -d.x), (0, 1, 0), 3.0, 3.1, 0.25)
    rcs_on(sh, st_f, -13.6, 1.0, True); rcs_on(sh, st_r, 16.0, 0.9, False)
    kf_box(sh, sh.sb, (0, 19.6, 0), (3.4, 2.6, 3.4), F['armor_d'], mtop=F['armor'])
    ocyl(sh.sb, (0, 20.9, 0), (0, 21.5, 0), 2.0, F['steel'], sides=12, r2=1.3, mcap=F['armor_d']); disc(sh.dt, (0, 21.55, 0), (0, 1, 0), 1.1, 12, F['black'], 0.02)
    kf_marks(sh, st_f, LIFT, -9.5, 1.5, 2.8, 2.0, -3.6, 1.4)
    for sx in (-1, 1): stencil(sh.dt, (sx * (hw + 0.05), -12.5, -2.6), (sx, 0, 0), 3.0, 1.0, 3, LIFT + 0.04)
    stripes(sh.dt, (0, -21.25, -hh * 0.55), (0, -1, 0), (1, 0, 0), hw * 0.6, 0.45, 12, [F['hazard'], F['black']], 0.03)
    nav(sh, 0.0, hw + 0.05); octa(sh.lt, (0, -20.0, hh * 0.7), 0.25, F['lamp']); octa(sh.lt, (0, 18.2, 4.3), 0.25, F['lamp'])
    tw_finish(sh, LIFT)
    return sh.done()

class _Boat(Ship):
    """(GC 0.99.9) a small Federation hull with no entry in config.js (no parts, no place in the space battle): Ship's builders,
    its sizes its own."""
    def __init__(self, key, L, W, H):
        self.S = {'key': key, 'L': L, 'W': W, 'H': H, 'parts': [], 'guns': [], 'faction': 'fed', 'cls': 'boat'}; self.name = 'sp_' + key; start(self.name)
        self.L, self.W, self.H = L, W, H; self.mm = {}; self.mounts = []
        self.sb = MB('structure'); self.pl = MB('plates', detail=True); self.dt = MB('detail', detail=True); self.lt = MB('lights', detail=True)
        self.fr = MB('far', only='lod')
def fed_vanguard_boat():
    # (GC 0.99.9) the Vanguard team's own boat (the hub; the war map's team alone on a lane, faster than any fleet): keel and frame
    # at a cutter's size, about 40 m. The bow cap; the cabin block for the five of them, armour-ringed, its lit window rows; the
    # keel under it the drop capsule's bay (hatches, hazard stripes: they land from it); the frame with two tanks, an X of
    # radiators and thruster blocks; a small crew drum for the trip; a drive too big for the boat (it is fast); the livery's marks.
    sh = _Boat('fed_vanguard_boat', 40, 9, 9); H_ = 0.08; LIFT = H_ * 1.3 + 0.05
    hw, hh, ch = 2.8, 2.9, 0.9
    tw_bow(sh, -18.6, -15.5, hw, hh, ch, tip=0.45, ph=0.18, seed=91)
    st_f = kf_fore(sh, -15.5, -3.5, hw, hh, ch, H_, LIFT, 92, ((-12.2, 0.6), (-5.2, 0.6)), deck=2.4, every=1.5, w=0.42, ht=0.3)
    kf_keel(sh, -17.5, -2.5, -3.75, 1.9, 1.3, gun=False, ribs=5, seed=93)
    kf_frame(sh, -3.5, 9.5, 1.5, 0.32)
    for sx in (-1, 1): tank(sh, (sx * 2.2, -2.6, 0.0), (sx * 2.2, 6.4, 0.0), 0.95, 10)
    kf_radiators(sh, 6.6, 1.5, 2.2, 1.9, 1.9, th=0.18, diag=True)
    kf_rcs_frame(sh, (-3.0, 9.0), 1.5, 0.55)
    kf_drum(sh, 9.5, 15.0, 3.2, 0.1, 94, sides=14, deck=2.4, rings=1)
    kf_marks(sh, st_f, LIFT, -9.5, 0.9, -12.9, 1.1, -6.6, 0.75)
    nav(sh, 13.6, 3.3); octa(sh.lt, (0, -18.5, 1.3), 0.15, F['lamp']); octa(sh.lt, (0, 14.8, 3.25), 0.15, F['lamp'])
    tw_drive(sh, 15.0, 2.7, (1.35, 2.6, 3.4))
    tw_finish(sh, LIFT)
    sh.done()
