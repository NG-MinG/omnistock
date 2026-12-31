"""Đồ cao cấp tự dựng: đá, đồng, kính, da, len, lụa. Đơn vị là mét, đúng cỡ thật."""
import math

import bmesh
import bpy
from kit import block, finish, glass, plain, poured, rng, scan, srgb, tube, turned
from mathutils import Vector, noise


# ---------- vật liệu ----------


def brass():
    return plain("brass", "#d9b36c", 0.2, 1.0)


def chrome():
    return plain("chrome", "#e4e6ea", 0.09, 1.0)


def satin():
    return plain("satin", "#c4c7ce", 0.3, 1.0)


def lacquer(color, rough=0.16):
    return plain(f"lacquer{color}{rough}", color, rough, Coat_Weight=0.8, Coat_Roughness=0.04)


def matte(color, rough=0.5):
    return plain(f"matte{color}{rough}", color, rough, Coat_Weight=0.12, Coat_Roughness=0.3)


def _object_coords(m, scale):
    n, link = m.node_tree.nodes, m.node_tree.links
    coord, mapping = n.new("ShaderNodeTexCoord"), n.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = scale
    link.new(coord.outputs["Object"], mapping.inputs["Vector"])
    return n, link, mapping.outputs["Vector"]


def _noise(n, link, at, scale, detail=6, rough=0.55, twist=0.0):
    t = n.new("ShaderNodeTexNoise")
    t.inputs["Scale"].default_value = scale
    t.inputs["Detail"].default_value = detail
    t.inputs["Roughness"].default_value = rough
    t.inputs["Distortion"].default_value = twist
    link.new(at, t.inputs["Vector"])
    return t.outputs["Fac"]


def _ramp(n, link, value, stops):
    r = n.new("ShaderNodeValToRGB")
    e = r.color_ramp.elements
    while len(e) < len(stops):
        e.new(0.5)
    for k, (at, color) in enumerate(stops):
        e[k].position = at
        e[k].color = srgb(color) if isinstance(color, str) else (color, color, color, 1)
    link.new(value, r.inputs["Fac"])
    return r.outputs["Color"]


def _bump(n, link, height, strength, far):
    b = n.new("ShaderNodeBump")
    b.inputs["Strength"].default_value = strength
    b.inputs["Distance"].default_value = far
    link.new(height, b.inputs["Height"])
    link.new(b.outputs["Normal"], n["Principled BSDF"].inputs["Normal"])


def marble(base="#f1efec", vein="#8f8d92", scale=5.0, rough=0.14):
    """Đá cẩm thạch đánh bóng: vân mảnh, chỗ đậm chỗ nhạt."""
    name = f"marble{base}{vein}"
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = plain(name, base, rough, Coat_Weight=0.3, Subsurface_Weight=0.05)
    n, link, at = _object_coords(m, (1, 1, 0.7))
    lines = n.new("ShaderNodeMath")
    lines.operation = "ABSOLUTE"
    shift = n.new("ShaderNodeMath")
    shift.operation = "SUBTRACT"
    shift.inputs[1].default_value = 0.5
    link.new(_noise(n, link, at, scale, 8, 0.6, 1.6), shift.inputs[0])
    link.new(shift.outputs[0], lines.inputs[0])
    veins = _ramp(n, link, lines.outputs[0], [(0.0, 1.0), (0.018, 0.35), (0.075, 0.0)])
    cloud = _ramp(n, link, _noise(n, link, at, scale * 0.7, 3), [(0.4, 0.12), (0.72, 1.0)])
    amount = n.new("ShaderNodeMath")
    amount.operation = "MULTIPLY"
    link.new(veins, amount.inputs[0])
    link.new(cloud, amount.inputs[1])
    mix = n.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    link.new(amount.outputs[0], mix.inputs["Factor"])
    mix.inputs[6].default_value = srgb(base)
    mix.inputs[7].default_value = srgb(vein)
    link.new(mix.outputs[2], n["Principled BSDF"].inputs["Base Color"])
    return m


def plaster(color, rough=0.62, grain=1.0):
    """Tường, sàn trát mịn một màu: mảng đậm nhạt rất nhẹ, mặt hơi gợn, không vết ố."""
    name = f"plaster{color}{rough}"
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = plain(name, color, rough)
    n, link, at = _object_coords(m, (1, 1, 1))
    tone = _ramp(n, link, _noise(n, link, at, 2.6, 7, 0.62, 0.5), [(0.3, 0.9), (0.7, 1.0)])
    mix = n.new("ShaderNodeMix")
    mix.data_type, mix.blend_type = "RGBA", "MULTIPLY"
    mix.inputs["Factor"].default_value = 1
    mix.inputs[6].default_value = srgb(color)
    link.new(tone, mix.inputs[7])
    link.new(mix.outputs[2], n["Principled BSDF"].inputs["Base Color"])
    _bump(n, link, _noise(n, link, at, 16, 9, 0.66, 0.3), 0.16 * grain, 0.006)
    return m


def leather(color):
    name = f"leather{color}"
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = plain(name, color, 0.4, Coat_Weight=0.25, Coat_Roughness=0.25)
    n, link, at = _object_coords(m, (1, 1, 1))
    v = n.new("ShaderNodeTexVoronoi")
    v.feature = "DISTANCE_TO_EDGE"
    v.inputs["Scale"].default_value = 620
    link.new(at, v.inputs["Vector"])
    _bump(n, link, _ramp(n, link, v.outputs["Distance"], [(0.0, 0.0), (0.22, 1.0)]), 0.5, 0.00035)
    return m


def silk(color):
    return plain(f"silk{color}", color, 0.3, Sheen_Weight=0.5, Sheen_Roughness=0.25, Anisotropic=0.5, Coat_Weight=0.1)


def knit(color, scale=5.0):
    """Len: màu đều, mặt sợi lấy từ bản quét."""
    name = f"knit{color}"
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = scan("knitted_fleece", scale, None, 1.5, fuzz=0.35, name=name, rough=0.85)
    b = m.node_tree.nodes["Principled BSDF"]
    m.node_tree.links.remove(b.inputs["Base Color"].links[0])
    b.inputs["Base Color"].default_value = srgb(color)
    return m


def citrus(kind):
    """Cam, chanh vàng tươi: vỏ bóng, lỗ tinh dầu li ti, cuống lõm. Tâm quả ở gốc tọa độ."""
    color, r, point = {"lemon": ("#f0cc08", 0.031, 1.0), "orange": ("#f07e00", 0.037, 0.0)}[kind]

    def make(scale=1.0):
        skin = bpy.data.materials.get(f"peel-{kind}")
        if not skin:
            skin = plain(f"peel-{kind}", color, 0.4, Specular_IOR_Level=0.3)
            n, link, at = _object_coords(skin, (1, 1, 1))
            v = n.new("ShaderNodeTexVoronoi")
            v.inputs["Scale"].default_value = 460
            link.new(at, v.inputs["Vector"])
            _bump(n, link, _ramp(n, link, v.outputs["Distance"], [(0.05, 0.0), (0.42, 1.0)]), 0.5, 0.0006)
        pts = []
        for k in range(41):
            a = math.pi * k / 40
            q, z = r * math.sin(a), -r * math.cos(a)
            tip = math.exp(-((q / (r * 0.3)) ** 2))
            if point:
                z = z * 1.22 + (1 if z > 0 else -1) * r * (0.24 if z > 0 else 0.1) * tip
            elif z > 0:
                z -= r * 0.09 * math.exp(-((q / (r * 0.16)) ** 2))
            pts.append((q, z))
        o = turned(pts, (0, 0, 0), skin, 0, "citrus", 56)
        o.scale = (scale,) * 3
        if point:
            o.rotation_euler = (1.2, 0, 1.1)
        return o

    return make

# ---------- bục ----------


def disc(at, r, h, material, soft=0.004):
    return turned([(0, 0), (r - soft, 0), (r - soft * 0.3, soft * 0.3), (r, soft), (r, h - soft), (r - soft * 0.3, h - soft * 0.3), (r - soft, h), (0, h)], at, material, 1, "disc", 96)


def slab(at, size, material, soft=0.004, turn=0.0):
    return block(size, at, material, soft, turn, "slab")


def fluted(at, r, h, material, ribs=44, deep=0.0045):
    """Bục tròn khía rãnh dọc."""
    ring, faces, verts = ribs * 8, [], []
    levels = [(0, 1), (h, 1)]
    for z, _ in levels:
        for i in range(ring):
            a = 2 * math.pi * i / ring
            q = r - deep + deep * abs(math.sin(a * ribs / 2)) ** 0.6
            verts.append((q * math.cos(a), q * math.sin(a), z))
    for i in range(ring):
        j = (i + 1) % ring
        faces.append((i, j, ring + j, ring + i))
    mesh = bpy.data.meshes.new("fluted")
    mesh.from_pydata(verts, [], faces)
    o = bpy.data.objects.new("fluted", mesh)
    bpy.context.collection.objects.link(o)
    o.location = at
    finish(o, material, 0, False)
    disc((at[0], at[1], at[2] + h), r + 0.002, 0.008, material, 0.002)
    return o


def ball(at, r, material):
    pts = [(r * math.sin(math.pi * k / 24), r - r * math.cos(math.pi * k / 24)) for k in range(25)]
    return turned(pts, at, material, 1, "ball", 64)


def ring(at, r, thick, material, tilt=(0, 0, 0)):
    n = 40
    o = tube([(r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n), 0) for k in range(n)], thick, material, "ring", True)
    o.location = at
    o.rotation_euler = tilt
    return o


# ---------- quầy ----------


def register(at, turn=0.0, lean=math.radians(16), width=0.36, height=0.245):
    """Máy tính tiền màn ngang, viền mỏng, đứng trên chân nhôm uốn một khối."""
    from goods import round_corners

    holder = bpy.data.objects.new("register", None)
    bpy.context.collection.objects.link(holder)
    head = bpy.data.objects.new("head", None)
    bpy.context.collection.objects.link(head)
    head.parent = holder
    alu = satin()
    # Khung và mặt kính cùng đen mờ: kính bóng soi đèn làm viền loang trắng, mép nhôm mảnh thì lởm chởm khi nướng.
    body = block((width, 0.009, height), (0, 0, 0), plain("frame", "#17181d", 0.5, Specular_IOR_Level=0.25), 0.0032)
    round_corners(body, 0.014)
    face = block((width - 0.003, 0.0012, height - 0.003), (0, -0.0046, 0.0015), plain("front", "#0a0a0d", 0.55, Specular_IOR_Level=0.12), 0.0004)
    round_corners(face, 0.0128)
    for o in (body, face):
        o.parent = head
    # Chân: một dải nhôm gập từ mặt bàn lên lưng máy.
    path = [(-0.085, 0.004), (0.06, 0.004), (0.098, 0.006), (0.106, 0.03), (0.082, 0.1), (0.056, 0.17)]
    curve = [Vector((0, *p)) for p in path]
    pts = []
    for i in range(len(curve) - 1):
        p0, p1, p2, p3 = curve[max(0, i - 1)], curve[i], curve[i + 1], curve[min(len(curve) - 1, i + 2)]
        for k in range(12):
            t = k / 12
            pts.append(0.5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    mesh = bpy.data.meshes.new("foot")
    half = 0.075
    mesh.from_pydata([(s * half, p.y, p.z) for p in pts for s in (-1, 1)], [], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(pts) - 1)])
    foot = bpy.data.objects.new("foot", mesh)
    bpy.context.collection.objects.link(foot)
    mesh.materials.append(alu)
    for p in mesh.polygons:
        p.use_smooth = True
    s = foot.modifiers.new("s", "SOLIDIFY")
    s.thickness = 0.007
    s.offset = 0
    b = foot.modifiers.new("b", "BEVEL")
    b.width, b.segments = 0.0022, 4
    foot.parent = holder
    head.location = (0, 0.02, 0.062)
    head.rotation_euler.x = -lean
    holder.location = at
    holder.rotation_euler.z = turn
    w, m = width / 2 - 0.0075, 0.0085
    for name, x, z in [("tl", -w, height - m), ("tr", w, height - m), ("br", w, m), ("bl", -w, m)]:
        e = bpy.data.objects.new(f"screen-{name}", None)
        bpy.context.collection.objects.link(e)
        e.parent = head
        e.location = (x, -0.0054, z)
    return holder


def reader(at, turn=0.0):
    """Máy quẹt thẻ nằm nghiêng, thân trắng."""
    from goods import round_corners

    holder = bpy.data.objects.new("reader", None)
    bpy.context.collection.objects.link(holder)
    body = block((0.075, 0.016, 0.075), (0, 0, 0), matte("#f4f4f3", 0.3), 0.004)
    round_corners(body, 0.016)
    body.parent = holder
    mark = tube([(-0.012, -0.0083, 0.03), (0, -0.0083, 0.042), (0.012, -0.0083, 0.03)], 0.0011, plain("ink", "#323dd1", 0.4))
    mark.parent = holder
    holder.location = at
    holder.rotation_euler = (-math.pi / 2 + 0.16, 0, turn)
    return holder


def parcel(at, size, turn=0.0, color="#e9e4da", band="#323dd1"):
    """Hộp gửi hàng: bìa mịn, nắp ụp, một dải ruy băng."""
    w, d, h = size
    card = matte(color, 0.62)
    block((w, d, h * 0.72), at, card, 0.0016, turn, "parcel")
    block((w + 0.004, d + 0.004, h * 0.34), (at[0], at[1], at[2] + h * 0.66), card, 0.0018, turn, "parcel")
    tape = silk(band)
    block((0.018, d + 0.006, h + 0.0014), at, tape, 0.0006, turn, "parcel")


# ---------- thời trang ----------


def sweater(at, color, turn=0.0, size=(0.25, 0.29), sheets=3, thick=0.0115, seed=0.0, scale=4.0):
    """Áo len gấp: một tấm len gập qua gập lại, mép trước cuộn tròn."""
    w, d = size
    path, nz = [], thick * 1.02
    for i in range(sheets):
        row = [(-d / 2 + d * k / 22) for k in range(23)]
        if i % 2:
            row.reverse()
        path += [(y, i * nz) for y in row]
        if i < sheets - 1:
            end, side = row[-1], 1 if row[-1] > 0 else -1
            path += [(end + side * nz / 2 * math.sin(math.pi * k / 6), i * nz + nz / 2 - nz / 2 * math.cos(math.pi * k / 6)) for k in range(1, 6)]
    cols = 34
    verts, faces = [], []
    for j, (y, z) in enumerate(path):
        layer = int(z / nz + 0.5)
        trim = 1 - 0.018 * noise.noise((layer * 3.1 + seed, y * 6, 2.0)) - (0.012 if layer in (1, 2) else 0)
        for i in range(cols + 1):
            u = i / cols - 0.5
            lift = noise.noise((u * 3 + seed, y * 9, 0.4)) * 0.0042 + noise.noise((u * 9, y * 22 + seed, layer * 0.4)) * 0.0011
            droop = -0.005 * (abs(2 * u) ** 6) * (z / (sheets * nz) + 0.2)
            verts.append((u * w * trim, y, z + thick / 2 + lift + droop + 0.0022))
    for j in range(len(path) - 1):
        for i in range(cols):
            a = j * (cols + 1) + i
            faces.append((a, a + 1, a + cols + 2, a + cols + 1))
    mesh = bpy.data.meshes.new("sweater")
    mesh.from_pydata(verts, [], faces)
    o = bpy.data.objects.new("sweater", mesh)
    bpy.context.collection.objects.link(o)
    mesh.materials.append(knit(color, scale))
    for p in mesh.polygons:
        p.use_smooth = True
    s = o.modifiers.new("s", "SOLIDIFY")
    s.thickness = thick * 0.94
    s.offset = 0
    b = o.modifiers.new("b", "BEVEL")
    b.width, b.segments = thick * 0.4, 3
    o.location = at
    o.rotation_euler.z = turn
    return o


def handbag(at, color, turn=0.0, size=(0.235, 0.085, 0.165)):
    """Túi xách da: thân đứng, nắp gập, khóa đồng, một quai."""
    w, d, h = size
    holder = bpy.data.objects.new("handbag", None)
    bpy.context.collection.objects.link(holder)
    skin, gold = leather(color), brass()
    body = block((w, d, h), (0, 0, 0), skin, 0.013)
    for v in body.data.vertices:
        if v.co.z > h / 2:
            v.co.y *= 0.62
            v.co.x *= 0.93
    # Nắp: từ lưng vòng qua đỉnh rồi rủ xuống trước, hai góc dưới bo tròn.
    path = [(d * 0.33, h * 0.8), (d * 0.325, h * 0.97), (d * 0.2, h + 0.0055), (0, h + 0.0075), (-d * 0.2, h + 0.0055), (-d * 0.335, h * 0.965)]
    path += [(-d * (0.335 + 0.105 * k / 9) - 0.0035, h * (0.965 - 0.55 * k / 9)) for k in range(1, 10)]
    verts, faces, cols = [], [], 28
    for j, (y, z) in enumerate(path):
        t = max(0, (j - 9) / (len(path) - 10))
        reach = w * 0.468 * (1 - 0.0 * t)
        for i in range(cols + 1):
            u = 2 * i / cols - 1
            corner = max(0, abs(u) - 0.8) / 0.2
            drop = 0.02 * (1 - math.sqrt(max(0, 1 - corner * corner))) * t
            verts.append((u * reach, y, z + drop))
    for j in range(len(path) - 1):
        for i in range(cols):
            a = j * (cols + 1) + i
            faces.append((a, a + 1, a + cols + 2, a + cols + 1))
    mesh = bpy.data.meshes.new("flap")
    mesh.from_pydata(verts, [], faces)
    flap = bpy.data.objects.new("flap", mesh)
    bpy.context.collection.objects.link(flap)
    mesh.materials.append(skin)
    for p in mesh.polygons:
        p.use_smooth = True
    s = flap.modifiers.new("s", "SOLIDIFY")
    s.thickness, s.offset = 0.0042, 0
    b = flap.modifiers.new("b", "BEVEL")
    b.width, b.segments = 0.0014, 3
    lock_y, lock_z = -d * 0.445 - 0.0055, h * 0.445
    lock = block((0.034, 0.005, 0.024), (0, lock_y, lock_z), gold, 0.0018)
    bar = tube([(-0.011, lock_y - 0.005, lock_z + 0.012), (0.011, lock_y - 0.005, lock_z + 0.012)], 0.0028, gold)
    top = h + 0.008
    handle = tube([(-w * 0.27, 0, top - 0.004), (-w * 0.27, 0, top + 0.03), (-w * 0.2, 0, top + 0.074), (0, 0, top + 0.088), (w * 0.2, 0, top + 0.074), (w * 0.27, 0, top + 0.03), (w * 0.27, 0, top - 0.004)], 0.0056, skin, "handle")
    parts = [body, flap, lock, bar, handle]
    for s in (-1, 1):
        parts.append(turned([(0, 0), (0.0085, 0), (0.0085, 0.006), (0.0068, 0.011), (0, 0.011)], (s * w * 0.27, 0, top - 0.003), gold, 1, "stud", 32))
    for o in parts:
        o.parent = holder
    holder.location = at
    holder.rotation_euler.z = turn
    return holder


# ---------- mỹ phẩm ----------


def perfume(at, tone="#f3b9a8", size=(0.062, 0.03, 0.078), turn=0.0, cap="brass"):
    """Chai nước hoa: khối thủy tinh dày, lõi nước màu, nắp nặng."""
    w, d, h = size
    block((w, d, h), at, glass(), 0.005, turn, "flacon")
    block((w - 0.011, d - 0.011, h - 0.022), (at[0], at[1], at[2] + 0.0095), plain(f"scent{tone}", tone, 0.0, Transmission_Weight=0.96, IOR=1.36), 0.004, turn, "scent")
    x, y, z = at[0], at[1], at[2] + h
    turned([(0, -0.001), (0.0125, -0.001), (0.0125, 0.006), (0.0098, 0.0072), (0.0098, 0.012), (0, 0.012)], (x, y, z), brass(), 1, "collar", 64)
    top = brass() if cap == "brass" else lacquer(cap, 0.12)
    turned([(0, 0.0105), (0.0162, 0.0105), (0.0168, 0.0115), (0.0168, 0.0385), (0.0158, 0.0398), (0, 0.0398)], (x, y, z), top, 1, "cap", 96)


def lipstick(at, color="#b3192b", open_=True):
    gold = brass()
    turned([(0, 0), (0.0098, 0), (0.0102, 0.0006), (0.0102, 0.036), (0.0096, 0.0366), (0, 0.0366)], at, lacquer("#1b1a1f", 0.14), 1, "tube", 64)
    turned([(0, 0.036), (0.0088, 0.036), (0.0088, 0.05), (0.0074, 0.0502), (0.0074, 0.047), (0, 0.047)], at, gold, 1, "tube", 64)
    if not open_:
        return
    o = turned([(0, 0.044), (0.0062, 0.044), (0.0062, 0.0625), (0.0058, 0.0645), (0.004, 0.0665), (0, 0.0672)], at, plain(f"wax{color}", color, 0.28, Subsurface_Weight=0.1, Coat_Weight=0.4), 1, "wax", 48)
    for v in o.data.vertices:
        if v.co.z > 0.058:
            v.co.z += v.co.x * 1.0


def cream(at, tone="#fbeee8", radius=0.032, height=0.04, lid=None):
    """Hũ kem: vỏ kính dày bọc lõi sứ, nắp phẳng."""
    r, h = radius, height
    turned([(0, 0), (r - 0.003, 0), (r, 0.003), (r, h * 0.66), (r - 0.002, h * 0.7), (0, h * 0.7)], at, glass(), 1, "jar", 96)
    turned([(0, 0.0065), (r * 0.76, 0.0065), (r * 0.84, 0.012), (r * 0.84, h * 0.68), (0, h * 0.68)], at, matte(tone, 0.25), 1, "core", 96)
    turned([(0, h * 0.69), (r + 0.0004, h * 0.69), (r + 0.001, h * 0.705), (r + 0.001, h - 0.0015), (r - 0.0006, h), (0, h)], at, lid or brass(), 1, "lid", 96)


def serum(at, tone="#f6c9b5", height=0.078, radius=0.0175, cap=None):
    """Lọ serum thủy tinh dày, ống nhỏ giọt, cổ đồng."""
    r, h = radius, height
    turned([(0, 0.007), (r - 0.0035, 0.007), (r - 0.0028, 0.009), (r - 0.0028, h - 0.009), (r * 0.52, h - 0.003), (r * 0.52, h + 0.004), (r * 0.66, h + 0.004), (r * 0.66, h - 0.001), (r - 0.001, h - 0.004), (r, h - 0.007), (r, 0.003), (r - 0.002, 0), (0, 0)][::-1], at, glass(), 1, "vial", 96)
    poured(at, [(0, 0.007), (r - 0.0035, 0.007), (r - 0.0028, 0.009), (r - 0.0028, h - 0.009)], h * 0.7, plain(f"oil{tone}", tone, 0.0, Transmission_Weight=0.95, IOR=1.38), "serum")
    tube([(at[0], at[1], at[2] + 0.014), (at[0], at[1], at[2] + h)], 0.0021, glass())
    turned([(0, h + 0.002), (r * 0.78, h + 0.002), (r * 0.8, h + 0.003), (r * 0.8, h + 0.018), (r * 0.76, h + 0.019), (0, h + 0.019)], at, brass(), 1, "neck", 96)
    turned([(0, h + 0.018), (r * 0.44, h + 0.018), (r * 0.47, h + 0.03), (r * 0.42, h + 0.041), (r * 0.25, h + 0.046), (0, h + 0.047)], at, cap or matte("#f7f2ec", 0.45), 1, "bulb", 64)


def lotion(at, color="#f3e7df", height=0.15, radius=0.027, turn=0.0, glossy=False, metal=None):
    """Chai có vòi nhấn: thân trụ thẳng, vai bo gọn, vòi kim loại thanh."""
    r, h = radius, height
    x, y, z = at
    skin = lacquer(color, 0.13) if glossy else matte(color, 0.36)
    turned([(0, 0), (r - 0.0025, 0), (r, 0.0025), (r, h - 0.012), (r - 0.001, h - 0.006), (r - 0.005, h - 0.001), (r - 0.01, h), (0, h)], at, skin, 1, "lotion", 96)
    m = metal or brass()
    turned([(0, h - 0.001), (0.0135, h - 0.001), (0.0138, h), (0.0138, h + 0.015), (0.0128, h + 0.0165), (0.0042, h + 0.0165), (0.0042, h + 0.036), (0, h + 0.036)], at, m, 1, "neck", 64)
    turned([(0, h + 0.034), (0.0088, h + 0.034), (0.0092, h + 0.035), (0.0092, h + 0.045), (0.0082, h + 0.0465), (0, h + 0.0465)], at, m, 1, "neck", 64)
    c, s = math.cos(turn), math.sin(turn)
    p = [(0, 0.0405), (0.018, 0.0405), (0.034, 0.0405), (0.041, 0.0395), (0.0425, 0.032)]
    tube([(x + q * c, y + q * s, z + h + e) for q, e in p], 0.0034, m)


# ---------- tiệm tóc ----------


def dryer(at, turn=0.0, tone="#20242b", ring_=None):
    """Máy sấy đời mới: đầu ngắn rỗng ruột, tay cầm thẳng, cắm trên đế."""
    holder = bpy.data.objects.new("dryer", None)
    bpy.context.collection.objects.link(holder)
    skin, metal = matte(tone, 0.32), ring_ or brass()
    r, long = 0.039, 0.098
    top = 0.235
    shell = [(0.0185, 0), (0.026, -0.0005), (r - 0.004, 0.001), (r, 0.005), (r, long - 0.008), (r - 0.003, long - 0.001), (0.03, long), (0.0215, long - 0.004), (0.0185, long - 0.012), (0.0185, 0)]
    head = turned(shell, (0, 0, 0), skin, 1, "dryer", 96)
    lip = turned([(0.0186, -0.0015), (0.0255, -0.0015), (0.0255, 0.0015), (0.0186, 0.0015), (0.0186, -0.0015)], (0, 0, 0), metal, 1, "dryer", 96)
    inner = turned([(0.0184, -0.001), (0.0184, long - 0.01)], (0, 0, 0), metal, 0, "dryer", 96)
    nozzle = turned([(0.0215, -0.03), (0.0285, -0.03), (0.034, -0.004), (0.034, 0.002), (0.0265, 0.002), (0.0215, -0.03)], (0, 0, 0), metal, 1, "dryer", 96)
    for o in (head, lip, inner, nozzle):
        o.rotation_euler = (-math.pi / 2, 0, 0)
        o.location = (0, -long / 2, top)
        o.parent = holder
    grip = turned([(0, 0.03), (0.0155, 0.03), (0.016, 0.031), (0.016, top - 0.02), (0, top - 0.02)], (0, 0.006, 0), skin, 1, "dryer", 64)
    belt = turned([(0.0161, 0.078), (0.0166, 0.0785), (0.0166, 0.0835), (0.0161, 0.084)], (0, 0.006, 0), metal, 0, "dryer", 64)
    base = turned([(0, 0), (0.049, 0), (0.05, 0.001), (0.05, 0.007), (0.049, 0.008), (0.021, 0.008), (0.0205, 0.009), (0.0205, 0.044), (0.0196, 0.045), (0, 0.045)], (0, 0.006, 0), metal, 1, "dryer", 96)
    key = turned([(0, 0), (0.0048, 0), (0.0048, 0.0016), (0, 0.002)], (0, -0.0098, 0.15), metal, 1, "dryer", 32)
    key.rotation_euler.x = math.pi / 2
    for o in (grip, belt, base, key):
        o.parent = holder
    holder.location = at
    holder.rotation_euler.z = turn
    return holder


def shears(at, turn=0.0, metal=None):
    """Kéo cắt tóc hé mở, nằm trên mặt đá."""
    m = metal or chrome()
    holder = bpy.data.objects.new("shears", None)
    bpy.context.collection.objects.link(holder)
    for s in (-1, 1):
        half = bpy.data.objects.new("half", None)
        bpy.context.collection.objects.link(half)
        half.parent = holder
        half.rotation_euler.z = s * 0.13
        half.location.z = 0.004 + (0.0022 if s > 0 else 0)
        edge = [(-0.004, -0.004), (0.02, -0.0052), (0.085, -0.0012), (0.09, 0.0006), (0.085, 0.0016), (0.02, 0.0042), (-0.004, 0.0046), (-0.05, 0.0034), (-0.05, -0.0026)]
        bm = bmesh.new()
        f = bm.faces.new([bm.verts.new((x, y * s, 0)) for x, y in edge])
        up = bmesh.ops.extrude_face_region(bm, geom=[f])
        bmesh.ops.translate(bm, vec=(0, 0, 0.0022), verts=[v for v in up["geom"] if isinstance(v, bmesh.types.BMVert)])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        mesh = bpy.data.meshes.new("blade")
        bm.to_mesh(mesh)
        o = bpy.data.objects.new("blade", mesh)
        bpy.context.collection.objects.link(o)
        finish(o, m, 0.0007, False)
        o.parent = half
        loop = ring((-0.0635, 0.0065 * -s, 0.0014), 0.0145, 0.0026, m)
        loop.scale.y = 0.82
        loop.parent = half
    pin = turned([(0, 0), (0.0042, 0), (0.0042, 0.0074), (0.003, 0.0084), (0, 0.0084)], (0.002, 0, 0), brass(), 1, "pin", 32)
    pin.parent = holder
    holder.location = at
    holder.rotation_euler.z = turn
    return holder


def comb(at, turn=0.0, color="#14151a", long=0.17):
    holder = bpy.data.objects.new("comb", None)
    bpy.context.collection.objects.link(holder)
    m = lacquer(color, 0.22)
    parts = [block((long, 0.011, 0.0034), (0, 0.012, 0), m, 0.0014)]
    n = 52
    for i in range(n):
        x = -long / 2 + 0.004 + (long - 0.008) * i / (n - 1)
        parts.append(block((0.0011 if i < n / 2 else 0.0017, 0.021, 0.0026), (x, -0.003, 0.0004), m, 0.0004))
    for o in parts:
        o.parent = holder
    holder.location = at
    holder.rotation_euler.z = turn
    return holder


def mirror(at, r=0.115, turn=0.0, lean=0.12):
    """Gương tròn để bàn, vành đồng."""
    holder = bpy.data.objects.new("mirror", None)
    bpy.context.collection.objects.link(holder)
    gold = brass()
    face = turned([(0, 0), (r - 0.002, 0)], (0, 0, 0), plain("silver", "#cfe0d8", 0.04, 0.4), 0, "mirror", 128)
    back = turned([(r - 0.004, -0.003), (r, -0.003), (r + 0.002, -0.001), (r + 0.002, 0.007), (r, 0.009), (0, 0.009)], (0, 0, 0), gold, 1, "mirror", 128)
    for o in (face, back):
        o.rotation_euler = (-math.pi / 2 - lean, 0, 0)
        o.location = (0, 0, r + 0.075)
        o.parent = holder
    foot = turned([(0, 0), (0.05, 0), (0.051, 0.001), (0.051, 0.008), (0.05, 0.009), (0.006, 0.0095), (0.0048, 0.012), (0.0048, 0.082), (0, 0.082)], (0, 0.004, 0), gold, 1, "mirror", 96)
    foot.parent = holder
    holder.location = at
    holder.rotation_euler.z = turn
    return holder


# ---------- đồ ăn, thức uống ----------


def pedestal(at, r=0.13, h=0.09, material=None):
    """Đĩa có chân."""
    m = material or marble()
    return turned([(0, 0), (r * 0.46, 0), (r * 0.47, 0.002), (r * 0.44, 0.008), (r * 0.16, 0.02), (r * 0.11, 0.035), (r * 0.12, h - 0.022), (r * 0.3, h - 0.01), (r * 0.9, h - 0.004), (r, h + 0.004), (r, h + 0.0075), (r * 0.985, h + 0.008), (r * 0.9, h + 0.0025), (0, h + 0.001)], at, m, 1, "pedestal", 96)


def flask(at, liquid="#e0a82e", height=0.235, radius=0.031, fill=0.6, cork=True, thick=0.0028, clear=True):
    """Chai thủy tinh cao: dầu, nước mắm, sữa."""
    r, h, t = radius, height, thick
    n = r * 0.38
    outer = [(0, 0), (r - 0.003, 0), (r, 0.003), (r, h * 0.56), (r * 0.94, h * 0.62), (n * 1.25, h * 0.75), (n, h * 0.8), (n, h - 0.012), (n + 0.0025, h - 0.011), (n + 0.0025, h - 0.001), (n + 0.001, h)]
    inner = [(n - t, h), (n - t, h * 0.8), (n * 1.25 - t, h * 0.75), (r * 0.94 - t, h * 0.62), (r - t, h * 0.56), (r - t, 0.009), (r - 0.007, 0.006), (0, 0.007)]
    turned(outer + inner, at, glass(), 1, "flask", 96)
    m = plain(f"pour{liquid}", liquid, 0.0, Transmission_Weight=0.95, IOR=1.4) if clear else plain(f"pour{liquid}", liquid, 0.2, Subsurface_Weight=0.4, Coat_Weight=0.4)
    poured(at, [(0, 0.007), (r - 0.007, 0.006), (r - t, 0.009), *inner[4::-1]], h * fill, m)
    if cork:
        turned([(0, h - 0.014), (n - t - 0.0002, h - 0.014), (n - t + 0.0004, h), (n + 0.0008, h + 0.001), (n + 0.0008, h + 0.013), (n - 0.0005, h + 0.014), (0, h + 0.014)], at, matte("#b9925c", 0.8), 1, "cork", 48)


def canister(at, inside, r=0.042, h=0.115, lid=None):
    """Lọ thủy tinh đựng hạt, nắp gỗ hay đồng. Trả về khoảng trống bên trong."""
    t = 0.0026
    turned([(0, 0), (r - 0.004, 0), (r, 0.004), (r, h - 0.004), (r - 0.001, h), (r - t, h), (r - t, 0.008), (r - 0.007, 0.005), (0, 0.006)], at, glass(), 1, "canister", 96)
    turned([(0, h - 0.006), (r - t - 0.0004, h - 0.006), (r - t - 0.0004, h), (r + 0.0012, h + 0.0004), (r + 0.0012, h + 0.013), (r, h + 0.0145), (0, h + 0.0145)], at, lid or brass(), 1, "lid", 96)
    inside(at, r - t - 0.001, h * 0.74)


_bean = {}


def bean(at, turn, tone="#2b140b", size=0.0056):
    """Hạt cà phê rang: nửa quả trứng, một rãnh giữa."""
    if tone not in _bean:
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=12, radius=1)
        for v in bm.verts:
            x, y, z = v.co
            groove = math.exp(-((y + 0.12 * math.sin(x * 2.4)) / 0.13) ** 2) * (1 if z > 0 else 0)
            v.co = (x * 1.28, y * 0.92, z * (0.42 if z > 0 else 0.72) - groove * 0.3)
        mesh = bpy.data.meshes.new("bean")
        bm.to_mesh(mesh)
        for p in mesh.polygons:
            p.use_smooth = True
        mesh.materials.append(plain(f"roast{tone}", tone, 0.34, Coat_Weight=0.35, Coat_Roughness=0.2))
        _bean[tone] = mesh
    o = bpy.data.objects.new("bean", _bean[tone])
    bpy.context.collection.objects.link(o)
    o.location = at
    o.rotation_euler = turn
    k = size * rng.uniform(0.9, 1.1)
    o.scale = (k, k, k)
    return o


def beans(center, spread, count, tone="#2b140b"):
    """Rắc hạt: dày ở giữa, thưa dần ra ngoài, không hạt nào chồng hạt nào."""
    spots = []
    for _ in range(count * 30):
        if len(spots) >= count:
            break
        a, q = rng.uniform(0, 6.283), abs(rng.gauss(0, 0.5))
        p = (center[0] + spread[0] * q * math.cos(a), center[1] + spread[1] * q * math.sin(a))
        if all((p[0] - s[0]) ** 2 + (p[1] - s[1]) ** 2 > 0.0132 ** 2 for s in spots):
            spots.append(p)
            up = rng.random() < 0.6
            bean((*p, center[2] + 0.0038), (0 if up else math.pi, rng.uniform(-0.15, 0.15), rng.uniform(0, 6.283)), tone)


def bean_fill(tone="#2b140b"):
    def fill(at, r, h):
        """Ngoài là hạt thật xếp sát thành, trong là lõi cùng màu cho đỡ nặng."""
        turned([(0, 0.008), (r * 0.8, 0.008), (r * 0.8, h - 0.006), (0, h - 0.004)], at, plain("core-roast", tone, 0.6), 0, "core", 32)
        rows = int((h - 0.008) / 0.0078)
        for k in range(rows + 1):
            n = int(2 * math.pi * r / 0.0122)
            for i in range(n):
                a = 2 * math.pi * (i + 0.5 * (k % 2)) / n + rng.uniform(-0.08, 0.08)
                bean((at[0] + (r - 0.0052) * math.cos(a), at[1] + (r - 0.0052) * math.sin(a), at[2] + 0.012 + k * 0.0078), (rng.uniform(0, 3), rng.uniform(0, 3), rng.uniform(0, 6)), tone)
        for _ in range(60):
            a, q = rng.uniform(0, 6.283), r * 0.85 * math.sqrt(rng.random())
            bean((at[0] + q * math.cos(a), at[1] + q * math.sin(a), at[2] + h), (rng.uniform(-0.5, 0.5), rng.uniform(-0.5, 0.5), rng.uniform(0, 6)), tone)
    return fill


def spoon(at, turn=0.0, material=None):
    """Muỗng sứ lòng sâu, đặt úp nhẹ trên gác."""
    m = material or lacquer("#f6f3ee", 0.1)
    n, cols = 34, 12
    long = 0.135
    verts, faces = [], []
    for i in range(n + 1):
        t = i / n
        bowl = max(0.0, 1 - t / 0.42)
        half = 0.0225 * math.sqrt(max(0.0, 1 - (1 - t / 0.21) ** 2)) if t < 0.21 else 0.0225 * (1 - 0.72 * min(1, (t - 0.21) / 0.24) ** 1.5) + 0.002 * max(0, t - 0.6)
        deep = 0.014 * math.sin(math.pi * min(1, t / 0.42)) if bowl else 0.002
        z = 0.004 + 0.04 * max(0, t - 0.36) ** 1.2
        for k in range(cols + 1):
            u = k / cols * 2 - 1
            verts.append((t * long, u * half, z + 0.012 - deep * (1 - u * u)))
    for i in range(n):
        for k in range(cols):
            a = i * (cols + 1) + k
            faces.append((a, a + 1, a + cols + 2, a + cols + 1))
    mesh = bpy.data.meshes.new("spoon")
    mesh.from_pydata(verts, [], faces)
    o = bpy.data.objects.new("spoon", mesh)
    bpy.context.collection.objects.link(o)
    mesh.materials.append(m)
    for p in mesh.polygons:
        p.use_smooth = True
    s = o.modifiers.new("s", "SOLIDIFY")
    s.thickness = 0.0026
    q = o.modifiers.new("sub", "SUBSURF")
    q.levels = q.render_levels = 1
    o.location = at
    o.rotation_euler.z = turn
    return o
