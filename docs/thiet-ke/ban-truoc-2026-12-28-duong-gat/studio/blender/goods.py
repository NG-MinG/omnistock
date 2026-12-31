"""Đồ bán hàng tự dựng, những thứ không có sẵn bản quét."""
import math

import bpy
from kit import block, glass, plain, rng, scan, tube, turned


def tablet(at, turn=0.0, lean=math.radians(18), width=0.25, height=0.36):
    """Máy tính bảng dựng trên giá. Mặt kính để tối; hình trên màn hình do Remotion chiếu lên sau."""
    holder = bpy.data.objects.new("tablet", None)
    bpy.context.collection.objects.link(holder)
    body = block((width, 0.008, height), (0, 0, 0.022), plain("alu", "#c9ccd2", 0.32, 1.0), 0.0035)
    round_corners(body, 0.018)
    face = block((width - 0.006, 0.0012, height - 0.006), (0, -0.0043, 0.025), plain("front", "#050507", 0.06, Coat_Weight=0.5), 0.0004)
    round_corners(face, 0.016)
    for o in (body, face):
        o.parent = holder
    foot = block((0.14, 0.15, 0.007), (at[0], at[1] + 0.05, at[2]), plain("alu", "#c9ccd2", 0.32, 1.0), 0.003, turn)
    leg = block((0.05, 0.007, 0.2), (at[0], at[1] + 0.105, at[2]), plain("alu", "#c9ccd2", 0.32, 1.0), 0.003, turn)
    leg.rotation_euler.x = lean * 0.6
    holder.location = at
    holder.rotation_euler = (-lean, 0, turn)
    del foot
    w, h = width / 2 - 0.0095, height
    empties = []
    for name, x, z in [("tl", -w, 0.0315 + h - 0.019), ("tr", w, 0.0315 + h - 0.019), ("br", w, 0.0315), ("bl", -w, 0.0315)]:
        e = bpy.data.objects.new(f"screen-{name}", None)
        bpy.context.collection.objects.link(e)
        e.parent = holder
        e.location = (x, -0.005, z)
        empties.append(e)
    return holder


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
    shell = plain("shell", "#17181c" if dark else "#e8e8e6", 0.42)
    parts = [
        block((0.145, 0.19, 0.07), (0, 0, 0), shell, 0.012),
        block((0.137, 0.125, 0.05), (0, 0.022, 0.069), shell, 0.014),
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


def folded(at, tex, color, turn=0.0, size=(0.27, 0.32), thick=0.026, scale=4.0, seed=0):
    """Một chiếc áo gấp: ba lớp vải, mép trước cuộn tròn."""
    holder = bpy.data.objects.new("folded", None)
    bpy.context.collection.objects.link(holder)
    cloth = scan(tex, scale, color, sat=1 if tex == "denim_fabric" else 0, bright=1 if tex == "denim_fabric" else 1.35, fuzz=0.35, name=f"{tex}-{color}")
    layers = 3
    for i in range(layers):
        w = size[0] - (0.012 if i == 1 else 0) + rng.uniform(-0.004, 0.004)
        h = thick / layers * 1.12
        o = block((w, size[1], h), (rng.uniform(-0.003, 0.003), 0, i * thick / layers), cloth, h * 0.49)
        o.modifiers["bevel"].segments = 6
        sub = o.modifiers.new("grid", "SUBSURF")
        sub.subdivision_type = "SIMPLE"
        sub.levels = sub.render_levels = 4
        noise = bpy.data.textures.new("fold", "CLOUDS")
        noise.noise_scale = 0.09
        d = o.modifiers.new("soft", "DISPLACE")
        d.texture = noise
        d.texture_coords = "GLOBAL"
        d.strength = 0.007
        o.parent = holder
    holder.location = at
    holder.rotation_euler.z = turn
    return holder


def phin(at, full=True):
    """Ly cà phê sữa với phin nhôm đang nhỏ giọt."""
    x, y, z = at
    g = glass()
    turned([(0, 0.004), (0.026, 0.004), (0.031, 0.02), (0.0345, 0.095), (0.0365, 0.096), (0.0375, 0.094), (0.034, 0.012), (0.03, 0.0), (0, 0)][::-1], at, g, 2, "glass")
    milk = plain("milk", "#f6e3b8", 0.35, Subsurface_Weight=0.3)
    brew = plain("brew", "#1d0a04", 0.05, Coat_Weight=0.6)
    turned([(0, 0.0045), (0.0255, 0.0045), (0.0303, 0.02), (0.0312, 0.034), (0, 0.034)], at, milk, 1, "milk")
    turned([(0, 0.0342), (0.0312, 0.0342), (0.033, 0.064), (0.0325, 0.065), (0, 0.065)], at, brew, 1, "brew")
    if not full:
        return
    alu = plain("phin", "#d5d7da", 0.27, 1.0)
    top = z + 0.0965
    turned([(0, 0), (0.05, 0), (0.0535, 0.004), (0.0545, 0.006), (0.0535, 0.0065), (0.05, 0.003), (0, 0.0025)], (x, y, top), alu, 2, "dish")
    turned([(0, 0.003), (0.0315, 0.003), (0.033, 0.006), (0.034, 0.05), (0.0365, 0.053), (0.0365, 0.055), (0.033, 0.054), (0.0322, 0.008), (0, 0.007)], (x, y, top), alu, 2, "pot")
    turned([(0.0375, 0.055), (0.0378, 0.058), (0.034, 0.061), (0.012, 0.063), (0.005, 0.064), (0.0045, 0.069), (0.007, 0.073), (0.0055, 0.077), (0, 0.078)], (x, y, top), alu, 2, "lid")
    for s in (-1, 1):
        tube([(x + s * 0.034, y, top + 0.044), (x + s * 0.052, y, top + 0.044), (x + s * 0.055, y, top + 0.03), (x + s * 0.05, y, top + 0.018), (x + s * 0.034, y, top + 0.018)], 0.0018, alu)


def iced(at):
    """Ly cà phê đá."""
    g = glass()
    turned([(0, 0.006), (0.029, 0.006), (0.036, 0.128), (0.038, 0.13), (0.0395, 0.128), (0.033, 0.004), (0.031, 0), (0, 0)][::-1], at, g, 2, "tall")
    turned([(0, 0.0062), (0.0291, 0.0062), (0.0344, 0.1), (0, 0.1)], at, plain("latte", "#b9824f", 0.12, Coat_Weight=0.5), 1, "latte")
    ice = glass("ice", "#f3fbff", 0.06, 1.31)
    for i in range(6):
        a = i * 2.1
        c = block((0.024, 0.024, 0.022), (at[0] + 0.016 * math.cos(a), at[1] + 0.016 * math.sin(a), at[2] + 0.088 + 0.009 * (i % 3)), ice, 0.004)
        c.rotation_euler = (rng.uniform(-0.6, 0.6), rng.uniform(-0.6, 0.6), a)
    tube([(at[0] - 0.012, at[1], at[2] + 0.015), (at[0], at[1], at[2] + 0.1), (at[0] + 0.02, at[1] - 0.004, at[2] + 0.2)], 0.0036, plain("straw", "#f4f2ec", 0.5))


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


def noodles(at, scale=1.0):
    """Tô bún bò: tô sứ, nước dùng, bún, thịt, rau, ớt."""
    x, y, z = at
    china = plain("china", "#f4f2ec", 0.12, Coat_Weight=0.7)
    s = scale
    turned([(0, 0.004), (0.035, 0.004), (0.036, 0), (0.042, 0), (0.044, 0.012), (0.075, 0.035), (0.097, 0.072), (0.1, 0.082), (0.0985, 0.0835), (0.0955, 0.08), (0.093, 0.072), (0.07, 0.038), (0.04, 0.016), (0, 0.013)], at, china, 2, "bowl", 64)
    band = plain("band", "#2b4fa8", 0.15, Coat_Weight=0.7)
    turned([(0.0952, 0.066), (0.0963, 0.0672), (0.0975, 0.0698), (0.0972, 0.0702)], at, band, 1, "band", 64)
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
    del s


def chopsticks(at, turn, length=0.235, rest=0.0):
    wood = plain("bamboo", "#8a5a30", 0.42)
    for k in (-1, 1):
        a = turn + k * 0.018
        dx, dy = math.cos(a) * length / 2, math.sin(a) * length / 2
        ox, oy = -math.sin(turn) * 0.006 * k, math.cos(turn) * 0.006 * k
        tube([(at[0] - dx + ox, at[1] - dy + oy, at[2] + 0.004), (at[0] + ox, at[1] + oy, at[2] + 0.004 + rest / 2), (at[0] + dx + ox, at[1] + dy + oy, at[2] + 0.004 + rest)], 0.0036, wood)


def dropper(at, tone="#6b2f0c", height=0.075, radius=0.0185):
    r, h = radius, height
    g = glass(f"amber{tone}", tone, 0.0, 1.5)
    turned([(0, 0.004), (r - 0.003, 0.004), (r - 0.002, h - 0.012), (r * 0.5, h - 0.001), (r * 0.5, h + 0.008), (r * 0.62, h + 0.008), (r * 0.62, h), (r, h - 0.01), (r, 0.003), (r - 0.002, 0), (0, 0)][::-1], at, g, 2, "vial")
    turned([(0, 0.0045), (r - 0.0035, 0.0045), (r - 0.0035, h * 0.6), (0, h * 0.6)], at, plain("serum", "#e8a13a", 0.02, Transmission_Weight=0.9, IOR=1.4), 1, "serum")
    cap = plain("cap", "#15161a", 0.45)
    turned([(0, h + 0.004), (r * 0.72, h + 0.004), (r * 0.72, h + 0.018), (r * 0.5, h + 0.0195), (r * 0.42, h + 0.022), (r * 0.42, h + 0.036), (r * 0.25, h + 0.043), (0, h + 0.044)], at, cap, 2, "cap")
    label = plain("label", "#f7f4ec", 0.6)
    turned([(r + 0.0003, h * 0.18), (r + 0.0003, h * 0.62)], at, label, 0, "label", 64)


def pump(at, color="#efe9df", height=0.15, radius=0.028):
    r, h = radius, height
    body = plain(f"pump{color}", color, 0.33, Subsurface_Weight=0.08, Coat_Weight=0.2)
    turned([(0, 0), (r - 0.002, 0), (r, 0.003), (r, h - 0.02), (r - 0.004, h - 0.008), (r * 0.5, h), (r * 0.48, h + 0.004), (0, h + 0.004)], at, body, 2, "pump")
    cap = plain("pump-cap", "#f6f5f2", 0.35)
    turned([(0, h + 0.003), (r * 0.56, h + 0.003), (r * 0.56, h + 0.02), (r * 0.5, h + 0.022), (0.004, h + 0.023), (0.004, h + 0.043), (0.011, h + 0.044), (0.011, h + 0.055), (0, h + 0.056)], at, cap, 2, "collar")
    x, y, z = at
    tube([(x, y, z + h + 0.05), (x - 0.018, y - 0.01, z + h + 0.051), (x - 0.034, y - 0.02, z + h + 0.049), (x - 0.038, y - 0.0225, z + h + 0.041)], 0.0042, cap)


def jar(at, color="#f3efe8", lid="#c79a55", radius=0.034, height=0.042):
    r, h = radius, height
    turned([(0, 0), (r - 0.002, 0), (r, 0.003), (r, h * 0.62), (0, h * 0.62)], at, plain(f"jar{color}", color, 0.18, Coat_Weight=0.6), 2, "jar")
    turned([(0, h * 0.62), (r + 0.0005, h * 0.62), (r + 0.0005, h - 0.002), (r - 0.002, h), (0, h)], at, plain(f"lid{lid}", lid, 0.28, 1.0), 2, "lid")


def bag(at, turn=0.0, size=(0.2, 0.11, 0.25)):
    """Túi giấy quai xoắn."""
    w, d, h = size
    kraft = plain("kraft", "#b98a57", 0.85)
    n, link = kraft.node_tree.nodes, kraft.node_tree.links
    if "speck" not in n:
        noise = n.new("ShaderNodeTexNoise")
        noise.name = "speck"
        noise.inputs["Scale"].default_value = 900
        noise.inputs["Detail"].default_value = 6
        ramp = n.new("ShaderNodeValToRGB")
        ramp.color_ramp.elements[0].color = (0.33, 0.185, 0.085, 1)
        ramp.color_ramp.elements[1].color = (0.56, 0.35, 0.18, 1)
        link.new(noise.outputs["Fac"], ramp.inputs["Fac"])
        link.new(ramp.outputs["Color"], n["Principled BSDF"].inputs["Base Color"])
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
    cord = plain("cord", "#a77a49", 0.8)
    for y in (-d / 2 * 0.58, d / 2 * 0.58):
        t = tube([(-w * 0.2, y, h - 0.03), (-w * 0.2, y, h + 0.02), (-w * 0.17, y, h + 0.062), (0, y, h + 0.078), (w * 0.17, y, h + 0.062), (w * 0.2, y, h + 0.02), (w * 0.2, y, h - 0.03)], 0.0022, cord)
        t.parent = o
    return o
