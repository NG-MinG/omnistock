"""Đồ bán hàng tự dựng, những thứ không có sẵn bản quét."""
import math

import bpy
from kit import block, glass, plain, poured, rng, rounded, srgb, tube, turned


def grouped(make):
    """Dựng ở gốc tọa độ rồi gom lại, để đặt và phóng cả món."""

    def go(at, *more, **named):
        size = named.pop("size", 1.0)
        if more and isinstance(more[-1], float):
            *more, size = more
        before = set(bpy.data.objects)
        make((0, 0, 0), *more, **named)
        holder = bpy.data.objects.new(make.__name__, None)
        bpy.context.collection.objects.link(holder)
        for o in set(bpy.data.objects) - before - {holder}:
            if not o.parent:
                o.parent = holder
        holder.location, holder.scale = at, (size,) * 3
        return holder

    return go


def round_corners(obj, radius):
    """Bo bốn góc nhìn từ mặt trước."""
    import bmesh

    bm = bmesh.new()
    bm.from_mesh(obj.data)
    edges = [e for e in bm.edges if abs((e.verts[0].co - e.verts[1].co).normalized().y) > 0.99]
    bmesh.ops.bevel(bm, geom=edges, offset=radius, segments=12, profile=0.5, affect="EDGES")
    bm.to_mesh(obj.data)
    bm.free()


def paper(points, width, material, name="paper"):
    """Dải giấy theo đường (y, z); giấy nằm quanh x = 0."""
    mesh = bpy.data.meshes.new(name)
    n = 80
    line = smooth_line(points, n)
    verts, faces = [], []
    cross = 8
    for i, (y, z) in enumerate(line):
        for k in range(cross + 1):
            u = k / cross - 0.5
            # Giấy cuộn hơi võng theo bề ngang.
            verts.append((u * width, y + 0.0035 * (4 * u * u) * min(1, i / 20), z))
    for i in range(n - 1):
        for k in range(cross):
            a = i * (cross + 1) + k
            faces.append((a, a + 1, a + cross + 2, a + cross + 1))
    mesh.from_pydata(verts, [], faces)
    uv = mesh.uv_layers.new()
    for poly in mesh.polygons:
        for li in poly.loop_indices:
            v = mesh.loops[li].vertex_index
            uv.data[li].uv = ((v % (cross + 1)) / cross, (v // (cross + 1)) / (n - 1))
        poly.use_smooth = True
    o = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(o)
    mesh.materials.append(material)
    return o


def smooth_line(points, n):
    from mathutils import Vector
    from mathutils.geometry import interpolate_bezier

    a, b, c, d = (Vector((0, *p)) for p in points)
    return [(v.y, v.z) for v in interpolate_bezier(a, b, c, d, n)]


def printer(at, turn=0.0, long=0.24, dark=True, scale=1.0):
    """Máy in bill và dải giấy đang ló ra."""
    holder = bpy.data.objects.new("printer", None)
    bpy.context.collection.objects.link(holder)
    shell = plain("shell", "#17181c" if dark else "#f3f3f4", 0.34, Coat_Weight=0.2)
    parts = [
        block((0.145, 0.19, 0.07), (0, 0, 0), shell, 0.007),
        block((0.137, 0.125, 0.05), (0, 0.022, 0.0705), shell, 0.007),
        block((0.1, 0.012, 0.004), (0, -0.048, 0.0705), plain("slot", "#050505", 0.7), 0.001),
        block((0.012, 0.003, 0.004), (0.045, -0.0955, 0.045), plain("led", "#39d67a", 0.4, Emission_Color=(0.05, 0.8, 0.25, 1), Emission_Strength=3), 0.001),
    ]
    white = plain("bill", "#fbfbf9", 0.75, Subsurface_Weight=0.0)
    strip = paper([(-0.048, 0.07), (-0.046, 0.07 + long / 3), (-0.036, 0.07 + long * 2 / 3), (-0.022, 0.07 + long)], 0.08, white)
    marks = []
    for name, x, y, z in [("tl", -0.04, -0.022, 0.07 + long), ("tr", 0.04, -0.022, 0.07 + long), ("br", 0.04, -0.048, 0.075), ("bl", -0.04, -0.048, 0.075)]:
        e = bpy.data.objects.new(f"bill-{name}", None)
        bpy.context.collection.objects.link(e)
        e.location = (x, y, z)
        marks.append(e)
    for o in [*parts, strip, *marks]:
        o.parent = holder
    holder.scale = (scale,) * 3
    holder.location = at
    holder.rotation_euler.z = turn
    return holder, strip


def layered(name, low, high, stops, swirl=0.1):
    """Đồ uống nhiều tầng trong một khối: màu đổi theo chiều cao, ranh giới hơi loang như sữa hòa vào cà phê."""
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = plain(name, "#ffffff", 0.06, Coat_Weight=0.5, Subsurface_Weight=0.12, Subsurface_Scale=0.004)
    n, link = m.node_tree.nodes, m.node_tree.links.new
    where, split, noise = n.new("ShaderNodeTexCoord"), n.new("ShaderNodeSeparateXYZ"), n.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 60
    noise.inputs["Detail"].default_value = 3
    link(where.outputs["Object"], split.inputs[0])
    link(where.outputs["Object"], noise.inputs["Vector"])
    rise = n.new("ShaderNodeMapRange")
    rise.inputs["From Min"].default_value, rise.inputs["From Max"].default_value = low, high
    link(split.outputs["Z"], rise.inputs["Value"])
    wave = n.new("ShaderNodeMath")
    wave.operation = "MULTIPLY_ADD"
    link(noise.outputs["Fac"], wave.inputs[0])
    wave.inputs[1].default_value = swirl
    link(rise.outputs["Result"], wave.inputs[2])
    ramp = n.new("ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = "EASE"
    e = ramp.color_ramp.elements
    while len(e) < len(stops):
        e.new(0.5)
    for k, (at, color) in enumerate(stops):
        e[k].position, e[k].color = min(1, at + swirl / 2), srgb(color)
    link(wave.outputs[0], ramp.inputs["Fac"])
    link(ramp.outputs["Color"], n["Principled BSDF"].inputs["Base Color"])
    return m


@grouped
def phin(at, full=True):
    """Ly cà phê sữa với phin nhôm đang nhỏ giọt."""
    x, y, z = at
    inside = [(0, 0.006), (0.0285, 0.006, 0.006), (0.0348, 0.0952)]
    outside = [(0.0353, 0.096), (0.0361, 0.096), (0.0365, 0.0952), (0.0302, 0, 0.0045), (0, 0)]
    turned(rounded(inside) + rounded([inside[-1], *outside])[1:], at, glass(), 0, "glass", 112)
    brew = layered("brew", 0.006, 0.066, [(0, "#fff0cc"), (0.33, "#fbe3b2"), (0.4, "#9a6334"), (0.5, "#34150a"), (1, "#1c0904")], 0.05)
    poured(at, inside, 0.066, brew, "brew", 112)
    if not full:
        return
    alu = plain("phin", "#d5d7da", 0.27, 1.0)
    top = z + 0.0965
    turned([(0, 0), (0.05, 0), (0.0535, 0.004), (0.0545, 0.006), (0.0535, 0.0065), (0.05, 0.003), (0, 0.0025)], (x, y, top), alu, 2, "dish")
    turned([(0, 0.003), (0.0315, 0.003), (0.033, 0.006), (0.034, 0.05), (0.0365, 0.053), (0.0365, 0.055), (0.033, 0.054), (0.0322, 0.008), (0, 0.007)], (x, y, top), alu, 2, "pot")
    turned([(0.0375, 0.055), (0.0378, 0.058), (0.034, 0.061), (0.012, 0.063), (0.005, 0.064), (0.0045, 0.069), (0.007, 0.073), (0.0055, 0.077), (0, 0.078)], (x, y, top), alu, 2, "lid")
    for s in (-1, 1):
        tube([(x + s * 0.034, y, top + 0.044), (x + s * 0.052, y, top + 0.044), (x + s * 0.055, y, top + 0.03), (x + s * 0.05, y, top + 0.018), (x + s * 0.034, y, top + 0.018)], 0.0018, alu)


@grouped
def iced(at):
    """Ly cà phê sữa đá: đá nổi, phần chìm khuất trong cà phê."""
    x, y, z = at
    inside = [(0, 0.008), (0.0288, 0.008, 0.005), (0.0372, 0.1292)]
    outside = [(0.0377, 0.13), (0.0385, 0.13), (0.0389, 0.1292), (0.0305, 0, 0.004), (0, 0)]
    turned(rounded(inside) + rounded([inside[-1], *outside])[1:], at, glass(), 0, "tall", 112)
    latte = layered("latte", 0.008, 0.108, [(0, "#dcb482"), (0.35, "#c08a54"), (0.7, "#8f5427"), (1, "#5e2f14")], 0.22)
    poured(at, inside, 0.108, latte, "latte", 112)
    ice = plain("ice", "#f7fbff", 0.05, Transmission_Weight=1.0, IOR=1.31)
    for i, (r, turn, up) in enumerate([(0.0195, 0.3, 0.0), (0.0195, 1.9, 0.002), (0.0195, 3.45, -0.001), (0.0195, 5.0, 0.0015), (0.002, 0.8, 0.0105)]):
        c = block((0.0195, 0.0195, 0.0185), (x + r * math.cos(turn), y + r * math.sin(turn), z + 0.0965 + up), ice, 0.0032, name="ice")
        c.rotation_euler = (rng.uniform(-0.22, 0.22), rng.uniform(-0.22, 0.22), turn + rng.uniform(-0.25, 0.25))
    tube([(x + 0.008, y - 0.012, z + 0.09), (x + 0.016, y - 0.014, z + 0.13), (x + 0.03, y - 0.017, z + 0.2)], 0.0032, plain("straw", "#f4f2ec", 0.5))


def meat():
    """Thịt bò chín: nâu hồng, có thớ, hơi bóng."""
    m = plain("beef", "#8a5846", 0.4, Subsurface_Weight=0.1, Coat_Weight=0.35)
    n, link = m.node_tree.nodes, m.node_tree.links
    coord = n.new("ShaderNodeTexCoord")
    stretch = n.new("ShaderNodeMapping")
    stretch.inputs["Scale"].default_value = (260, 60, 60)
    grain = n.new("ShaderNodeTexNoise")
    grain.inputs["Scale"].default_value = 1
    grain.inputs["Detail"].default_value = 5
    ramp = n.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.35
    ramp.color_ramp.elements[0].color = (0.24, 0.12, 0.085, 1)
    ramp.color_ramp.elements[1].position = 0.7
    ramp.color_ramp.elements[1].color = (0.56, 0.34, 0.25, 1)
    link.new(coord.outputs["Object"], stretch.inputs["Vector"])
    link.new(stretch.outputs["Vector"], grain.inputs["Vector"])
    link.new(grain.outputs["Fac"], ramp.inputs["Fac"])
    link.new(ramp.outputs["Color"], n["Principled BSDF"].inputs["Base Color"])
    bump = n.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.5
    bump.inputs["Distance"].default_value = 0.0008
    link.new(grain.outputs["Fac"], bump.inputs["Height"])
    link.new(bump.outputs["Normal"], n["Principled BSDF"].inputs["Normal"])
    return m


@grouped
def noodles(at):
    """Tô bún bò: tô sứ, nước dùng, bún, thịt, rau, ớt."""
    x, y, z = at
    china = plain("china", "#f4f2ec", 0.12, Coat_Weight=0.7)
    turned([(0, 0.004), (0.035, 0.004), (0.036, 0), (0.042, 0), (0.044, 0.012), (0.075, 0.035), (0.097, 0.072), (0.1, 0.082), (0.0985, 0.0835), (0.0955, 0.08), (0.093, 0.072), (0.07, 0.038), (0.04, 0.016), (0, 0.013)], at, china, 2, "bowl", 64)
    band = plain("brass", "#d9b36c", 0.2, 1.0)
    turned([(0.0993, 0.0796), (0.1003, 0.0812), (0.1005, 0.0826), (0.0992, 0.0842), (0.0972, 0.083)], at, band, 1, "band", 64)
    turned([(0, 0.0655), (0.0912, 0.0655)], at, plain("broth", "#d2601a", 0.05, Coat_Weight=1.0, Subsurface_Weight=0.2), 0, "broth", 64)
    white = plain("bun", "#fbf4e6", 0.28, Subsurface_Weight=0.25, Coat_Weight=0.35)
    for i in range(230):
        a = rng.uniform(0, 6.28)
        r = rng.uniform(0.004, 0.07)
        cx, cy = 0.02 * math.cos(a * 3), 0.016 * math.sin(a * 2)
        rise = 0.0665 + 0.015 * (1 - r / 0.07) + rng.uniform(-0.003, 0.003)
        span = rng.uniform(1.6, 3.4)
        pts = []
        for k in range(8):
            t = a + span * k / 7
            end = 0.012 if k in (0, 7) else 0
            pts.append((x + cx + (r + rng.uniform(-0.004, 0.004)) * math.cos(t), y + cy + (r * 0.85 + rng.uniform(-0.004, 0.004)) * math.sin(t), z + rise + rng.uniform(-0.002, 0.003) - end))
        tube(pts, 0.0019, white, "bun")
    beef = meat()
    for i in range(8):
        a = 2.1 + i * 0.3
        m = block((0.04, 0.026, 0.0042), (x + 0.052 * math.cos(a), y + 0.05 * math.sin(a), z + 0.0775 + (i % 3) * 0.0026), beef, 0.0019, a + 1.2 + rng.uniform(-0.5, 0.5))
        m.rotation_euler.x = rng.uniform(-0.25, 0.25)
        m.rotation_euler.y = rng.uniform(-0.2, 0.2)
        g = m.modifiers.new("grid", "SUBSURF")
        g.subdivision_type = "SIMPLE"
        g.levels = g.render_levels = 4
        n = bpy.data.textures.new("grain", "CLOUDS")
        n.noise_scale = 0.03
        d = m.modifiers.new("wave", "DISPLACE")
        d.texture = n
        d.texture_coords = "GLOBAL"
        d.strength = 0.008
    green = plain("scallion", "#4f8f2d", 0.35, Subsurface_Weight=0.2)
    pale = plain("scallion-pale", "#b9d68a", 0.35, Subsurface_Weight=0.2)
    for i in range(80):
        a = rng.uniform(0, 6.28)
        r = 0.066 * math.sqrt(rng.random())
        ring = turned([(0.0021, 0), (0.0032, 0), (0.0032, 0.0028), (0.0021, 0.0028), (0.0021, 0)], (x + r * math.cos(a), y + r * math.sin(a), z + 0.0855 - r * 0.2), green if i % 3 else pale, 0, "ring", 12)
        ring.rotation_euler = (rng.uniform(-0.9, 0.9), rng.uniform(-0.9, 0.9), 0)
    chili = plain("chili", "#c5180e", 0.16, Coat_Weight=0.7)
    for i in range(9):
        a = -0.6 + rng.uniform(-0.7, 0.7)
        r = rng.uniform(0.02, 0.06)
        c = turned([(0.0028, 0), (0.0052, 0), (0.0052, 0.002), (0.0028, 0.002), (0.0028, 0)], (x + r * math.cos(a), y + r * math.sin(a), z + 0.086 - r * 0.18), chili, 0, "chili", 16)
        c.rotation_euler = (rng.uniform(-0.5, 0.5), rng.uniform(-0.5, 0.5), 0)


def chopsticks(at, turn, length=0.235, rest=0.0, material=None):
    wood = material or plain("bamboo", "#8a5a30", 0.42)
    for k in (-1, 1):
        a = turn + k * 0.018
        dx, dy = math.cos(a) * length / 2, math.sin(a) * length / 2
        ox, oy = -math.sin(turn) * 0.006 * k, math.cos(turn) * 0.006 * k
        tube([(at[0] - dx + ox, at[1] - dy + oy, at[2] + 0.004), (at[0] + ox, at[1] + oy, at[2] + 0.004 + rest / 2), (at[0] + dx + ox, at[1] + dy + oy, at[2] + 0.004 + rest)], 0.0036, wood)


def bag(at, turn=0.0, size=(0.2, 0.11, 0.25), color="#f4f2ee", cord_color="#2b35a3"):
    """Túi giấy quai xoắn."""
    w, d, h = size
    kraft = plain(f"card{color}", color, 0.5, Coat_Weight=0.15)
    mesh = bpy.data.meshes.new("bag")
    v, f = [], []
    rows = 14
    for i in range(rows + 1):
        t = i / rows
        z = h * t
        pinch = d / 2 * (1 - 0.42 * t * t)
        ring = [(-w / 2, -pinch), (-w / 6, -pinch - 0.002 * math.sin(t * 9)), (w / 6, -pinch + 0.002 * math.sin(t * 7)), (w / 2, -pinch), (w / 2 - 0.028 * t, 0), (w / 2, pinch), (w / 6, pinch), (-w / 6, pinch), (-w / 2, pinch), (-w / 2 + 0.028 * t, 0)]
        v += [(a, b, z) for a, b in ring]
    m = 10
    for i in range(rows):
        for k in range(m):
            f.append((i * m + k, i * m + (k + 1) % m, (i + 1) * m + (k + 1) % m, (i + 1) * m + k))
    f.append(tuple(range(m))[::-1])
    mesh.from_pydata(v, [], f)
    o = bpy.data.objects.new("bag", mesh)
    bpy.context.collection.objects.link(o)
    mesh.materials.append(kraft)
    s = o.modifiers.new("s", "SOLIDIFY")
    s.thickness = 0.0009
    b = o.modifiers.new("b", "BEVEL")
    b.width = 0.0012
    b.segments = 2
    o.location = at
    o.rotation_euler.z = turn
    cord = plain(f"cord{cord_color}", cord_color, 0.6)
    for y in (-d / 2 * 0.58, d / 2 * 0.58):
        t = tube([(-w * 0.2, y, h - 0.03), (-w * 0.2, y, h + 0.02), (-w * 0.17, y, h + 0.062), (0, y, h + 0.078), (w * 0.17, y, h + 0.062), (w * 0.2, y, h + 0.02), (w * 0.2, y, h - 0.03)], 0.0022, cord)
        t.parent = o
    return o
