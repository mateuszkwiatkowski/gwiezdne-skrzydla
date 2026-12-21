"""
Builds "Węgielek", the original star dragon of Gwiezdne Skrzydła, and exports a rigged GLB.

Run (from the project root):
  /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
      --python tools/blender/build_dragon.py -- public/models/dragon.glb [--preview tools/blender/out]

Everything is generated from code, so the model can be rebuilt and tweaked at any time.
Blender axes: the dragon faces -Y, Z is up, its left side is +X. The glTF exporter turns
that into three.js axes: facing +Z, Y up, left side +X.

Bone names are the contract with the game (src/dragon/DragonRig.ts). Animation is
procedural in the game, so no clips are exported.
"""

import math
import os
import sys

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

# Visible radius of a Blender metaball is ~0.574 x its nominal size (threshold 0.6, stiffness 2).
MB_K = 1.0 / 0.574


# --------------------------------------------------------------------------- helpers


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = 'METRIC'


def link(ob):
    bpy.context.scene.collection.objects.link(ob)
    return ob


def activate(ob):
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob


def lerp(a, b, t):
    return a + (b - a) * t


def smoothstep(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)


def bezier(p0, p1, p2, p3, t):
    u = 1 - t
    return p0 * (u * u * u) + p1 * (3 * u * u * t) + p2 * (3 * u * t * t) + p3 * (t * t * t)


def mirror(v):
    return Vector((-v[0], v[1], v[2]))


def metaball(name, elements, resolution=0.016):
    mb = bpy.data.metaballs.new(name)
    mb.resolution = resolution
    mb.render_resolution = resolution
    mb.threshold = 0.6
    ob = link(bpy.data.objects.new(name, mb))
    for el in elements:
        kind, co, r = el[0], el[1], el[2]
        rot = el[3] if len(el) > 3 else None
        stiff = el[4] if len(el) > 4 else 2.0
        e = mb.elements.new()
        e.co = co
        e.stiffness = stiff
        if kind == 'ball':
            e.type = 'BALL'
            e.radius = r * MB_K
        else:
            e.type = 'ELLIPSOID'
            e.radius = 1.0
            e.size_x, e.size_y, e.size_z = r[0] * MB_K, r[1] * MB_K, r[2] * MB_K
        if rot:
            e.rotation = Euler(rot).to_quaternion()
    return ob


def metaball_to_mesh(ob, target_faces):
    activate(ob)
    bpy.ops.object.convert(target='MESH')
    me_ob = bpy.context.view_layer.objects.active
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=0.0005)
    bpy.ops.object.mode_set(mode='OBJECT')
    faces = len(me_ob.data.polygons)
    if faces > target_faces:
        d = me_ob.modifiers.new('dec', 'DECIMATE')
        d.ratio = target_faces / faces
        bpy.ops.object.modifier_apply(modifier=d.name)
    sm = me_ob.modifiers.new('sm', 'SMOOTH')
    sm.factor = 0.4
    sm.iterations = 2
    bpy.ops.object.modifier_apply(modifier=sm.name)
    bpy.ops.object.shade_smooth()
    return me_ob


def mesh_from_bmesh(name, bm):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = link(bpy.data.objects.new(name, me))
    for p in ob.data.polygons:
        p.use_smooth = True
    return ob


def frame_from_dir(d, up_hint=Vector((0, 0, 1))):
    d = d.normalized()
    side = d.cross(up_hint)
    if side.length < 1e-4:
        side = d.cross(Vector((0, 1, 0)))
    side.normalize()
    up = side.cross(d).normalized()
    return side, up


def tube(bm, points, radii, ring=10, cap_end=True, cap_start=False, squash=1.0):
    """Adds a tapered tube through `points` to `bm`. Returns created verts."""
    rings = []
    n = len(points)
    for i, p in enumerate(points):
        if i == 0:
            t = points[1] - points[0]
        elif i == n - 1:
            t = points[-1] - points[-2]
        else:
            t = points[i + 1] - points[i - 1]
        side, up = frame_from_dir(t)
        r = radii[i]
        rv = []
        for k in range(ring):
            a = 2 * math.pi * k / ring
            off = side * (math.cos(a) * r) + up * (math.sin(a) * r * squash)
            rv.append(bm.verts.new(p + off))
        rings.append(rv)
    for i in range(n - 1):
        for k in range(ring):
            a, b = rings[i][k], rings[i][(k + 1) % ring]
            c, d = rings[i + 1][(k + 1) % ring], rings[i + 1][k]
            bm.faces.new((a, b, c, d))
    if cap_end:
        tip = bm.verts.new(points[-1] + (points[-1] - points[-2]).normalized() * radii[-1] * 0.8)
        for k in range(ring):
            bm.faces.new((rings[-1][k], rings[-1][(k + 1) % ring], tip))
    if cap_start:
        tip = bm.verts.new(points[0] - (points[1] - points[0]).normalized() * radii[0] * 0.8)
        for k in range(ring):
            bm.faces.new((rings[0][(k + 1) % ring], rings[0][k], tip))
    return [v for r in rings for v in r]


def fin(bm, base, length_vec, width_vec, samples=8, thickness=0.006, lean=0.0):
    """A soft rounded fin/leaf, slightly thick so it reads from both sides."""
    normal = length_vec.cross(width_vec).normalized()
    left, right = [], []
    for i in range(samples + 1):
        t = i / samples
        w = math.sin(math.pi * min(1.0, t * 1.05)) ** 0.75 * (1 - 0.35 * t)
        c = base + length_vec * t + width_vec * (lean * t * t)
        left.append(c + width_vec * (w * 0.5))
        right.append(c - width_vec * (w * 0.5))
    top = []
    bot = []
    for side in (left, right):
        top.append([bm.verts.new(p + normal * thickness) for p in side])
        bot.append([bm.verts.new(p - normal * thickness) for p in side])
    for layer, flip in ((top, False), (bot, True)):
        L, R = layer
        for i in range(samples):
            q = (L[i], R[i], R[i + 1], L[i + 1])
            bm.faces.new(tuple(reversed(q)) if flip else q)
    # Close the rim.
    for L1, L2 in ((top[0], bot[0]), (bot[1], top[1])):
        for i in range(samples):
            bm.faces.new((L1[i], L1[i + 1], L2[i + 1], L2[i]))


def assign_material(ob, mat):
    ob.data.materials.clear()
    ob.data.materials.append(mat)


def make_material(name, color, rough=0.5):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1.0)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    if bsdf:
        bsdf.inputs['Base Color'].default_value = (*color, 1.0)
        bsdf.inputs['Roughness'].default_value = rough
    return m


def rigid_group(ob, bone):
    vg = ob.vertex_groups.new(name=bone)
    vg.add([v.index for v in ob.data.vertices], 1.0, 'REPLACE')


def seg_dist(p, a, b):
    ab = b - a
    t = max(0.0, min(1.0, (p - a).dot(ab) / max(ab.length_squared, 1e-9)))
    return (p - (a + ab * t)).length


def distance_weights(ob, bones, falloff=4.0, keep=3, bias=None):
    """Smooth weights from distance to bone segments. bones: list of (name, head, tail)."""
    groups = {name: ob.vertex_groups.get(name) or ob.vertex_groups.new(name=name) for name, _, _ in bones}
    for v in ob.data.vertices:
        ws = []
        for name, h, t in bones:
            d = seg_dist(v.co, h, t)
            w = 1.0 / (d + 0.04) ** falloff
            if bias and name in bias:
                w *= bias[name]
            ws.append((w, name))
        ws.sort(reverse=True)
        ws = ws[:keep]
        s = sum(w for w, _ in ws)
        for w, name in ws:
            groups[name].add([v.index], w / s, 'REPLACE')


# --------------------------------------------------------------------------- design

V = Vector

# Key skeleton points (left side where relevant).
HIPS = V((0, 0.58, 0.82))
SPINE = V((0, 0.18, 0.86))
CHEST = V((0, -0.16, 0.88))
NECK0 = V((0, -0.56, 0.98))
NECK1 = V((0, -0.84, 1.16))
HEAD0 = V((0, -1.06, 1.36))
HEAD_C = V((0, -1.2, 1.5))
SNOUT = V((0, -1.63, 1.425))

TAIL_P = [V((0, 0.82, 0.8)), V((0, 1.55, 0.74)), V((0, 2.35, 0.56)), V((0, 3.2, 0.5))]
N_TAIL = 12

EYE_R = 0.088
EYE_INNER = V((0.06, -1.32, 1.53))
EYE_DIR = V((0.6, -0.72, 0.34)).normalized()
EYE_C = EYE_INNER + EYE_DIR * 0.2  # replaced by place_eyes() once the head exists
GAZE = V((0.36, -0.92, 0.12)).normalized()


def place_eyes(body):
    global EYE_C
    origin = EYE_INNER + EYE_DIR * 1.0
    hit, loc, normal, _ = body.ray_cast(origin, -EYE_DIR)
    if hit:
        EYE_C = loc - EYE_DIR * (EYE_R * 0.32)
    print('eye centre', tuple(round(c, 3) for c in EYE_C), 'hit', hit)

WING = {
    'S': V((0.2, -0.36, 1.06)),
    'E': V((0.95, -0.16, 1.2)),
    'W': V((1.78, -0.4, 1.24)),
    'F1': V((3.35, 0.02, 1.2)),
    'F2': V((3.0, 0.9, 1.13)),
    'F3': V((2.15, 1.3, 1.06)),
    'B': V((0.26, 0.68, 1.0)),
}


def tail_point(t):
    return bezier(*TAIL_P, t)


def tail_radius(t):
    return lerp(0.24, 0.04, t ** 0.85)


def build_body():
    els = [
        ('ell', CHEST + V((0, -0.14, -0.04)), (0.4, 0.48, 0.37)),
        ('ell', SPINE + V((0, -0.05, -0.02)), (0.36, 0.46, 0.34)),
        ('ell', V((0, 0.26, 0.74)), (0.32, 0.36, 0.3)),
        ('ell', HIPS, (0.33, 0.36, 0.32)),
        # Shoulders and haunches.
        ('ball', V((0.23, -0.42, 0.78)), 0.2),
        ('ball', V((-0.23, -0.42, 0.78)), 0.2),
        # Head: big rounded cranium, soft snout, cheeks.
        ('ell', HEAD_C, (0.29, 0.27, 0.22)),
        ('ell', V((0, -1.46, 1.44)), (0.21, 0.25, 0.125)),
        ('ell', SNOUT, (0.16, 0.1, 0.1)),
        ('ell', V((0.16, -1.26, 1.42)), (0.14, 0.16, 0.13)),
        ('ell', V((-0.16, -1.26, 1.42)), (0.14, 0.16, 0.13)),
        ('ell', V((0, -1.05, 1.56)), (0.18, 0.16, 0.12)),
    ]
    # Neck.
    for i in range(7):
        t = i / 6
        p = bezier(NECK0, V((0, -0.72, 1.02)), V((0, -0.92, 1.22)), HEAD0, t)
        els.append(('ball', p, lerp(0.255, 0.19, t)))
    # Tail: dense balls so the surface stays smooth.
    t = 0.0
    while t <= 1.0:
        r = tail_radius(t)
        els.append(('ell', tail_point(t), (r * 1.05, r * 1.2, r * 0.9)))
        t += max(0.012, r * 0.32) / 2.6
    # Legs.
    for s in (1, -1):
        els += [
            ('ell', V((0.28 * s, -0.44, 0.52)), (0.13, 0.14, 0.21)),
            ('ell', V((0.29 * s, -0.49, 0.24)), (0.095, 0.1, 0.17)),
            ('ell', V((0.29 * s, -0.58, 0.065)), (0.12, 0.16, 0.065)),
            ('ell', V((0.26 * s, 0.6, 0.6)), (0.19, 0.27, 0.26), (-0.35, 0, 0)),
            ('ell', V((0.29 * s, 0.72, 0.27)), (0.105, 0.12, 0.2), (0.35, 0, 0)),
            ('ell', V((0.29 * s, 0.62, 0.07)), (0.12, 0.18, 0.07)),
        ]
    ob = metaball('DBody', els)
    me = metaball_to_mesh(ob, 26000)
    me.name = 'Body'
    return me


def build_jaw():
    els = [
        ('ell', V((0, -1.42, 1.335)), (0.17, 0.22, 0.07)),
        ('ell', V((0, -1.58, 1.34)), (0.12, 0.09, 0.06)),
    ]
    me = metaball_to_mesh(metaball('DJaw', els, 0.012), 2500)
    me.name = 'Jaw'
    return me


def build_mouth():
    els = [('ell', V((0, -1.42, 1.36)), (0.12, 0.2, 0.05))]
    me = metaball_to_mesh(metaball('DMouth', els, 0.012), 800)
    me.name = 'Mouth'
    return me


def build_eye(side):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=24, radius=EYE_R, calc_uvs=False)
    # Explicit UVs: v = (1 + cos(angle from +Z)) / 2, so the iris (drawn by the game's shader)
    # is centred on +Z, which is then aimed along the gaze.
    uv = bm.loops.layers.uv.new('UVMap')
    for f in bm.faces:
        for loop in f.loops:
            n = loop.vert.co.normalized()
            loop[uv].uv = ((math.atan2(n.y, n.x) / (2 * math.pi)) % 1.0, (1 + n.z) / 2)
    ob = mesh_from_bmesh('Eye_' + side, bm)
    # UV sphere pole (+Z, uv.y = 1) must point along the gaze: the shader draws the iris there.
    gaze = GAZE if side == 'L' else mirror(GAZE)
    rot = gaze.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    centre = EYE_C if side == 'L' else mirror(EYE_C)
    ob.data.transform(Matrix.Translation(centre) @ rot)
    return ob


def build_lid(side):
    """Upper eyelid: a hemispherical shell around the eye, rotated back (open) in the rest pose."""
    bm = bmesh.new()
    r = EYE_R * 1.07
    seg_u, seg_v = 24, 10
    rows = []
    for j in range(seg_v + 1):
        phi = (math.pi / 2) * j / seg_v  # 0 = top, pi/2 = equator (in lid space Y is up)
        row = []
        for i in range(seg_u + 1):
            th = math.pi * i / seg_u  # half circle: front half only
            x = math.cos(th) * math.sin(phi) * r
            z = math.sin(th) * math.sin(phi) * r
            y = math.cos(phi) * r
            row.append(bm.verts.new(V((x, y, z))))
        rows.append(row)
    for j in range(seg_v):
        for i in range(seg_u):
            bm.faces.new((rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]))
    ob = mesh_from_bmesh('Lid_' + side, bm)
    # Give it a little thickness.
    so = ob.modifiers.new('solid', 'SOLIDIFY')
    so.thickness = 0.008
    activate(ob)
    bpy.ops.object.modifier_apply(modifier=so.name)
    gaze = GAZE if side == 'L' else mirror(GAZE)
    # Lid space: Z = gaze, Y = up. Open rest pose: rotated back 70 degrees around lid X.
    base = gaze.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    open_rot = Matrix.Rotation(math.radians(-62), 4, 'X')
    centre = EYE_C if side == 'L' else mirror(EYE_C)
    ob.data.transform(Matrix.Translation(centre) @ base @ open_rot)
    return ob


def build_horns():
    bm = bmesh.new()
    for s in (1, -1):
        p0 = V((0.13 * s, -1.1, 1.63))
        pts = [
            p0,
            p0 + V((0.02 * s, 0.09, 0.06)),
            p0 + V((0.05 * s, 0.19, 0.085)),
            p0 + V((0.08 * s, 0.28, 0.075)),
            p0 + V((0.1 * s, 0.35, 0.04)),
        ]
        radii = [0.052, 0.044, 0.033, 0.021, 0.01]
        tube(bm, pts, radii, ring=12)
    return mesh_from_bmesh('Horns', bm)


def build_ears():
    obs = []
    for s, side in ((1, 'L'), (-1, 'R')):
        bm = bmesh.new()
        base = V((0.2 * s, -1.16, 1.52))
        fin(bm, base, V((0.17 * s, 0.24, 0.05)), V((0.0, -0.04, 0.13)), samples=10, thickness=0.008)
        ob = mesh_from_bmesh('Ear_' + side, bm)
        obs.append(ob)
    return obs


def crest_points():
    pts = []
    for i in range(6):
        t = i / 6
        p = bezier(NECK0, V((0, -0.72, 1.02)), V((0, -0.92, 1.22)), HEAD0, 1 - t)
        r = lerp(0.19, 0.255, t)
        pts.append((p + V((0, 0, r * 0.95)), lerp(0.5, 0.75, t)))
    for p, r in ((CHEST + V((0, -0.05, 0)), 0.36), (SPINE, 0.33), (HIPS + V((0, -0.1, 0)), 0.31)):
        pts.append((p + V((0, 0, r * 0.95)), 0.8))
    for i in range(1, 9):
        t = i / 10
        pts.append((tail_point(t) + V((0, 0, tail_radius(t) * 0.85)), lerp(0.7, 0.3, t)))
    return pts


def build_crest():
    bm = bmesh.new()
    for p, scale in crest_points():
        fin(bm, p - V((0, 0, 0.02)), V((0, 0.07, 0.1)) * scale, V((0, 0.13, 0)) * scale, samples=6, thickness=0.006)
    return mesh_from_bmesh('Crest', bm)


def build_tailfin():
    """Crescent-moon tail fin, horizontal, symmetric."""
    bm = bmesh.new()
    tip = tail_point(1.0)
    root = tail_point(0.93)
    n = 16
    outer, inner = [], []
    for i in range(n + 1):
        a = -1 + 2 * i / n  # -1 .. 1 across both lobes
        x = a * 0.42
        # Outer edge: a big arc swept back at the tips; inner edge: a smaller arc (crescent).
        yo = -0.16 + 0.34 * (a * a) ** 1.2 + 0.0
        yi = 0.02 + 0.18 * (a * a)
        w = 1 - abs(a) ** 6
        outer.append(V((x, root.y + yo * 0.9 - 0.06, root.z)))
        inner.append(V((x * 0.98, root.y + lerp(yo, yi + 0.12, w) * 0.9, root.z)))
    th = 0.007
    T = [[bm.verts.new(p + V((0, 0, th))) for p in row] for row in (outer, inner)]
    B = [[bm.verts.new(p - V((0, 0, th))) for p in row] for row in (outer, inner)]
    for i in range(n):
        bm.faces.new((T[0][i], T[0][i + 1], T[1][i + 1], T[1][i]))
        bm.faces.new((B[1][i], B[1][i + 1], B[0][i + 1], B[0][i]))
        bm.faces.new((T[0][i + 1], T[0][i], B[0][i], B[0][i + 1]))
        bm.faces.new((T[1][i], T[1][i + 1], B[1][i + 1], B[1][i]))
    ob = mesh_from_bmesh('TailFin', bm)
    return ob


def build_claws():
    bm = bmesh.new()
    for s in (1, -1):
        for y0, z0 in ((-0.7, 0.04), (0.47, 0.04)):
            for k in (-1, 0, 1):
                base = V((0.29 * s + 0.055 * k, y0 + abs(k) * 0.02, z0))
                pts = [base, base + V((0.004 * k, -0.04, -0.012)), base + V((0.008 * k, -0.065, -0.03))]
                tube(bm, pts, [0.022, 0.014, 0.005], ring=8)
    return mesh_from_bmesh('Claws', bm)


def build_nostrils():
    bm = bmesh.new()
    for s in (1, -1):
        bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=0.016,
                                  matrix=Matrix.Translation(V((0.06 * s, -1.715, 1.47))) @ Matrix.Diagonal((1.3, 0.6, 0.8, 1)))
    return mesh_from_bmesh('Nostrils', bm)


# --------------------------------------------------------------------------- wings


def polyline_point(pts, t):
    lens = [(pts[i + 1] - pts[i]).length for i in range(len(pts) - 1)]
    total = sum(lens)
    d = t * total
    for i, L in enumerate(lens):
        if d <= L or i == len(lens) - 1:
            return pts[i].lerp(pts[i + 1], min(1.0, d / max(L, 1e-9)))
        d -= L
    return pts[-1]


def scallop(a, b, toward, depth, t):
    c = a.lerp(b, t)
    bow = (toward - c)
    bow.z = 0
    if bow.length > 1e-6:
        bow.normalize()
    return c + bow * ((b - a).length * depth * math.sin(math.pi * t))


def build_wing(side):
    s = 1 if side == 'L' else -1
    P = {k: (v if s == 1 else mirror(v)) for k, v in WING.items()}
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new('UVMap')
    nu, nv = 14, 12  # inner region
    na, nr = 20, 12  # outer fan (nr matches nv on the shared edge)
    verts = {}

    def add(p, key):
        v = bm.verts.new(p)
        verts[key] = v
        return v

    # The membrane billows a little between the bones, like a sail.
    sag = -0.085
    # Inner region: leading S-E-W, trailing B ~ F3 with a scallop.
    lead = [P['S'], P['E'], P['W']]
    inner = {}
    for i in range(nu + 1):
        u = i / nu
        L = polyline_point(lead, u)
        T = scallop(P['B'], P['F3'], P['E'], 0.15, u)
        for j in range(nv + 1):
            v = j / nv
            p = L.lerp(T, v)
            p.z += sag * math.sin(math.pi * v) * (0.3 + 0.7 * u)
            inner[(i, j)] = bm.verts.new(p)
    # Outer fan around the wrist: a=0 is F3 (shared with the inner region's last column), a=1 is F1.
    outer = {}
    for k in range(na + 1):
        a = k / na
        if a <= 0.5:
            O = scallop(P['F3'], P['F2'], P['W'], 0.27, a / 0.5)
        else:
            O = scallop(P['F2'], P['F1'], P['W'], 0.24, (a - 0.5) / 0.5)
        for j in range(nr + 1):
            r = j / nr
            if k == 0:
                outer[(k, j)] = inner[(nu, j)]
                continue
            if j == 0:
                outer[(k, j)] = inner[(nu, 0)]
                continue
            p = P['W'].lerp(O, r)
            p.z += sag * math.sin(math.pi * r) * math.sin(math.pi * a) * 1.2
            outer[(k, j)] = bm.verts.new(p)

    def uv_of(v):
        return ((v.co.x * s) / 3.2, (v.co.y + 0.6) / 1.9)

    def face(vs):
        uniq = []
        for v in vs:
            if v not in uniq:
                uniq.append(v)
        if len(uniq) < 3:
            return
        f = bm.faces.new(uniq)
        for loop in f.loops:
            loop[uv_layer].uv = uv_of(loop.vert)

    for i in range(nu):
        for j in range(nv):
            q = [inner[(i, j)], inner[(i, j + 1)], inner[(i + 1, j + 1)], inner[(i + 1, j)]]
            face(q if s == 1 else list(reversed(q)))
    for k in range(na):
        for j in range(nr):
            q = [outer[(k, j)], outer[(k, j + 1)], outer[(k + 1, j + 1)], outer[(k + 1, j)]]
            face(list(reversed(q)) if s == 1 else q)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    # Make the top side face up.
    up_votes = sum(f.normal.z for f in bm.faces)
    if up_votes < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    membrane = mesh_from_bmesh('Membrane_' + side, bm)

    # Arm and finger struts.
    bm2 = bmesh.new()
    arm = [P['S'], P['S'].lerp(P['E'], 0.5), P['E'], P['E'].lerp(P['W'], 0.5), P['W']]
    tube(bm2, arm, [0.085, 0.07, 0.062, 0.052, 0.05], ring=12, cap_start=True, cap_end=False)
    for tip, r0 in (('F1', 0.045), ('F2', 0.03), ('F3', 0.028)):
        pts = [P['W'].lerp(P[tip], t) for t in (0.0, 0.3, 0.65, 1.0)]
        tube(bm2, pts, [r0, r0 * 0.75, r0 * 0.5, r0 * 0.3], ring=8)
    # Little thumb claw at the wrist.
    thumb = [P['W'], P['W'] + V((0.02 * s, -0.08, 0.02)), P['W'] + V((0.03 * s, -0.13, 0.0))]
    tube(bm2, thumb, [0.03, 0.018, 0.006], ring=8)
    struts = mesh_from_bmesh('Struts_' + side, bm2)
    return membrane, struts, P


# --------------------------------------------------------------------------- armature


def build_armature():
    arm = bpy.data.armatures.new('DragonRig')
    ob = link(bpy.data.objects.new('DragonRig', arm))
    activate(ob)
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm.edit_bones
    bones = {}

    def bone(name, head, tail, parent=None, connect=False, roll_up=None):
        b = eb.new(name)
        b.head = head
        b.tail = tail
        if roll_up is not None:
            b.align_roll(roll_up)
        if parent:
            b.parent = bones[parent]
            b.use_connect = connect
        bones[name] = b
        return b

    bone('root', V((0, 0, 0)), V((0, 0.3, 0)))
    bone('hips', HIPS, HIPS + V((0, -0.3, 0.02)), 'root')
    bone('spine', HIPS + V((0, -0.3, 0.02)), SPINE + V((0, -0.12, 0)), 'hips', True)
    bone('chest', SPINE + V((0, -0.12, 0)), NECK0, 'spine', True)
    bone('neck1', NECK0, NECK1, 'chest', True)
    bone('neck2', NECK1, HEAD0, 'neck1', True)
    bone('head', HEAD0, V((0, -1.62, 1.44)), 'neck2', True)
    bone('jaw', V((0, -1.2, 1.37)), V((0, -1.66, 1.32)), 'head')
    for s, side in ((1, 'L'), (-1, 'R')):
        m = (lambda v: v) if s == 1 else mirror
        ec = m(EYE_C)
        g = GAZE if s == 1 else mirror(GAZE)
        bone('eye_' + side, ec, ec + g * 0.12, 'head', roll_up=V((0, 0, 1)))
        bone('lid_' + side, ec, ec + g * 0.12, 'head', roll_up=V((0, 0, 1)))
        bone('ear_' + side, m(V((0.2, -1.16, 1.52))), m(V((0.37, -0.92, 1.57))), 'head')
        # Front legs.
        bone('shoulder_' + side, m(V((0.12, -0.36, 0.9))), m(V((0.28, -0.42, 0.66))), 'chest')
        bone('upperarm_' + side, m(V((0.28, -0.42, 0.66))), m(V((0.29, -0.47, 0.34))), 'shoulder_' + side, True)
        bone('forearm_' + side, m(V((0.29, -0.47, 0.34))), m(V((0.29, -0.52, 0.08))), 'upperarm_' + side, True)
        bone('hand_' + side, m(V((0.29, -0.52, 0.08))), m(V((0.29, -0.7, 0.04))), 'forearm_' + side, True)
        # Hind legs.
        bone('thigh_' + side, m(V((0.22, 0.56, 0.76))), m(V((0.29, 0.75, 0.43))), 'hips')
        bone('shin_' + side, m(V((0.29, 0.75, 0.43))), m(V((0.29, 0.62, 0.1))), 'thigh_' + side, True)
        bone('foot_' + side, m(V((0.29, 0.62, 0.1))), m(V((0.29, 0.45, 0.04))), 'shin_' + side, True)
        # Wings.
        P = {k: m(v) for k, v in WING.items()}
        bone('wing1_' + side, P['S'], P['E'], 'chest', roll_up=V((0, 0, 1)))
        bone('wing2_' + side, P['E'], P['W'], 'wing1_' + side, True, roll_up=V((0, 0, 1)))
        bone('wingf1_' + side, P['W'], P['F1'], 'wing2_' + side, roll_up=V((0, 0, 1)))
        bone('wingf2_' + side, P['W'], P['F2'], 'wing2_' + side, roll_up=V((0, 0, 1)))
        bone('wingf3_' + side, P['W'], P['F3'], 'wing2_' + side, roll_up=V((0, 0, 1)))
    prev = 'hips'
    for i in range(N_TAIL):
        t0 = i / N_TAIL
        t1 = (i + 1) / N_TAIL
        h = tail_point(t0)
        if i == 0:
            h = HIPS
        bone(f'tail{i + 1}', h, tail_point(t1), prev, i > 0)
        prev = f'tail{i + 1}'
    bpy.ops.object.mode_set(mode='OBJECT')
    return ob


def bone_segments(rig, names):
    out = []
    for n in names:
        b = rig.data.bones[n]
        out.append((n, b.head_local.copy(), b.tail_local.copy()))
    return out


# --------------------------------------------------------------------------- vertex colours


def paint_body(ob):
    me = ob.data
    attr = me.color_attributes.new('Color', 'BYTE_COLOR', 'POINT')
    back = V((0.16, 0.17, 0.25))
    belly = V((0.34, 0.37, 0.5))
    snout = V((0.26, 0.27, 0.37))
    for v in me.vertices:
        n = v.normal
        p = v.co
        under = smoothstep(0.15, -0.65, n.z)
        c = back.lerp(belly, under * 0.85)
        # Slightly lighter muzzle tip and paws.
        c = c.lerp(snout, smoothstep(-1.55, -1.75, p.y) * 0.6)
        c = c.lerp(belly, smoothstep(0.12, 0.0, p.z) * 0.5)
        # glTF vertex colours are linear; our palette is authored in sRGB.
        attr.data[v.index].color = (c.x ** 2.2, c.y ** 2.2, c.z ** 2.2, 1.0)
    me.color_attributes.active_color = attr


def paint_membrane(ob, P):
    """Darker along the arm and finger bones, light in between: the bones show through, most of all
    against the light (the game's membrane shader lets the sun shine through the light parts)."""
    me = ob.data
    attr = me.color_attributes.new('Color', 'BYTE_COLOR', 'POINT')
    bones = [(P['S'], P['E']), (P['E'], P['W']), (P['W'], P['F1']), (P['W'], P['F2']), (P['W'], P['F3'])]
    for v in me.vertices:
        d = min(seg_dist(v.co, a, b) for a, b in bones)
        k = 1.0 - 0.42 * smoothstep(0.2, 0.0, d)
        attr.data[v.index].color = (k, k, k, 1.0)
    me.color_attributes.active_color = attr


def paint_flat(ob, color):
    me = ob.data
    attr = me.color_attributes.new('Color', 'BYTE_COLOR', 'POINT')
    for i in range(len(me.vertices)):
        attr.data[i].color = (*color, 1.0)
    me.color_attributes.active_color = attr


# --------------------------------------------------------------------------- main


def build(out_path, preview_dir=None):
    reset()
    mats = {
        'Body': make_material('Body', (0.11, 0.12, 0.19), 0.45),
        'Membrane': make_material('Membrane', (0.13, 0.17, 0.38), 0.6),
        'Horn': make_material('Horn', (0.78, 0.74, 0.86), 0.35),
        'Eye': make_material('Eye', (0.9, 0.6, 0.15), 0.1),
        'Mouth': make_material('Mouth', (0.35, 0.12, 0.18), 0.6),
        'Claw': make_material('Claw', (0.85, 0.82, 0.76), 0.4),
        'Nose': make_material('Nose', (0.03, 0.03, 0.05), 0.5),
    }

    body = build_body()
    place_eyes(body)
    rig = build_armature()
    paint_body(body)
    assign_material(body, mats['Body'])

    # Auto weights for the body: temporarily only body bones deform.
    no_deform = [b.name for b in rig.data.bones if b.name.startswith(('wing', 'lid_', 'eye_', 'ear_', 'jaw'))]
    for n in no_deform:
        rig.data.bones[n].use_deform = False
    bpy.ops.object.select_all(action='DESELECT')
    body.select_set(True)
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    for n in no_deform:
        rig.data.bones[n].use_deform = True
    empty_groups = [vg.name for vg in body.vertex_groups if not any(vg.index in [g.group for g in v.groups] for v in body.data.vertices[:1])]
    print('body groups:', len(body.vertex_groups), 'sample-empty:', len(empty_groups))

    parts = []

    jaw = build_jaw()
    paint_body(jaw)
    assign_material(jaw, mats['Body'])
    rigid_group(jaw, 'jaw')
    parts.append(jaw)

    mouth = build_mouth()
    paint_flat(mouth, (1, 1, 1))
    assign_material(mouth, mats['Mouth'])
    rigid_group(mouth, 'head')
    parts.append(mouth)

    for side in ('L', 'R'):
        eye = build_eye(side)
        paint_flat(eye, (1, 1, 1))
        assign_material(eye, mats['Eye'])
        rigid_group(eye, 'eye_' + side)
        parts.append(eye)
        lid = build_lid(side)
        paint_body(lid)
        assign_material(lid, mats['Body'])
        rigid_group(lid, 'lid_' + side)
        parts.append(lid)

    horns = build_horns()
    paint_flat(horns, (1, 1, 1))
    assign_material(horns, mats['Horn'])
    rigid_group(horns, 'head')
    parts.append(horns)

    for ear, side in zip(build_ears(), ('L', 'R')):
        paint_flat(ear, (1, 1, 1))
        assign_material(ear, mats['Membrane'])
        rigid_group(ear, 'ear_' + side)
        parts.append(ear)

    crest = build_crest()
    paint_flat(crest, (1, 1, 1))
    assign_material(crest, mats['Membrane'])
    spine_bones = ['neck1', 'neck2', 'head', 'chest', 'spine', 'hips'] + [f'tail{i + 1}' for i in range(N_TAIL)]
    distance_weights(crest, bone_segments(rig, spine_bones), falloff=6, keep=2)
    parts.append(crest)

    tailfin = build_tailfin()
    paint_flat(tailfin, (1, 1, 1))
    assign_material(tailfin, mats['Membrane'])
    distance_weights(tailfin, bone_segments(rig, [f'tail{N_TAIL - 1}', f'tail{N_TAIL}']), falloff=6, keep=2)
    parts.append(tailfin)

    claws = build_claws()
    paint_flat(claws, (1, 1, 1))
    assign_material(claws, mats['Claw'])
    distance_weights(claws, bone_segments(rig, ['hand_L', 'hand_R', 'foot_L', 'foot_R']), falloff=8, keep=1)
    parts.append(claws)

    nostrils = build_nostrils()
    paint_flat(nostrils, (1, 1, 1))
    assign_material(nostrils, mats['Nose'])
    rigid_group(nostrils, 'head')
    parts.append(nostrils)

    for side in ('L', 'R'):
        membrane, struts, P = build_wing(side)
        names = [f'wing1_{side}', f'wing2_{side}', f'wingf1_{side}', f'wingf2_{side}', f'wingf3_{side}', 'chest', 'spine']
        segs = bone_segments(rig, names)
        distance_weights(membrane, segs, falloff=3.5, keep=3, bias={'chest': 0.6, 'spine': 0.8})
        distance_weights(struts, segs[:5], falloff=6, keep=2)
        paint_membrane(membrane, P)
        assign_material(membrane, mats['Membrane'])
        paint_body(struts)
        assign_material(struts, mats['Body'])
        parts += [membrane, struts]

    # Join everything into the body (keeps vertex groups by name).
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts:
        p.select_set(True)
    body.select_set(True)
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.join()
    body.name = 'Dragon'
    body.data.name = 'Dragon'
    for p in body.data.polygons:
        p.use_smooth = True
    print('faces:', len(body.data.polygons), 'verts:', len(body.data.vertices))

    if preview_dir:
        render_previews(body, rig, preview_dir)

    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    body.select_set(True)
    rig.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=os.path.abspath(out_path),
        export_format='GLB',
        use_selection=True,
        export_yup=True,
        export_skins=True,
        export_animations=False,
        export_morph=False,
        export_vertex_color='ACTIVE',
        export_all_vertex_colors=False,
        export_normals=True,
        export_tangents=False,
        export_def_bones=False,
        export_materials='EXPORT',
    )
    print('exported', out_path)


def render_previews(body, rig, out_dir):
    os.makedirs(out_dir, exist_ok=True)
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.display.shading.light = 'STUDIO'
    scene.display.shading.color_type = 'MATERIAL'
    scene.display.shading.show_cavity = True
    scene.display.shading.show_specular_highlight = True
    scene.render.resolution_x = 900
    scene.render.resolution_y = 700
    scene.render.film_transparent = False
    world = bpy.data.worlds.new('w')
    scene.world = world
    cam_data = bpy.data.cameras.new('cam')
    cam_data.lens = 50
    cam = link(bpy.data.objects.new('cam', cam_data))
    scene.camera = cam
    target = V((0, -0.2, 0.9))
    views = {
        'front34': (V((3.2, -4.6, 2.4)), target),
        'side': (V((6.5, -0.2, 1.2)), target),
        'face': (V((1.1, -3.2, 1.8)), V((0, -1.35, 1.45))),
        'front': (V((0.0, -4.2, 1.6)), V((0, -1.2, 1.3))),
        'top': (V((0.01, 0.2, 8.5)), V((0, 0.2, 0.9))),
        'back': (V((-3.0, 5.5, 3.0)), target),
    }
    for name, (pos, look) in views.items():
        cam.location = pos
        d = look - pos
        cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        scene.render.filepath = os.path.join(out_dir, f'{name}.png')
        bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    out = argv[0] if argv else 'public/models/dragon.glb'
    prev = None
    if '--preview' in argv:
        prev = argv[argv.index('--preview') + 1]
    build(out, prev)
