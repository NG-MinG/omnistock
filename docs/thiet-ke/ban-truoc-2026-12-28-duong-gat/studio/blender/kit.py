"""Vật liệu, vật thể dùng chung cho các cảnh. Đơn vị là mét, đúng cỡ thật."""
import math
import os
import random

import bmesh
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
STORE = os.path.join(HERE, "..", "kho")
rng = random.Random(7)


def reset(width, height, samples, exposure=0.55):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == "METAL"
    scene.cycles.device = "GPU"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.015
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.cycles.denoising_use_gpu = True
    scene.cycles.max_bounces = 10
    scene.cycles.transmission_bounces = 10
    scene.cycles.sample_clamp_indirect = 6
    scene.cycles.blur_glossy = 0.6
    scene.render.use_persistent_data = True
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Punchy"
    scene.view_settings.exposure = exposure
    scene.render.image_settings.file_format = "PNG"
    return scene


# ---------- vật liệu ----------


def srgb(hex_color):
    c = [int(hex_color[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return [*(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c), 1]


def plain(name, color, rough=0.5, metal=0.0, **more):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = srgb(color)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    for k, v in more.items():
        b.inputs[k.replace("_", " ")].default_value = v
    return m


def scan(tex, scale=1.0, tint=None, strength=1.0, amount=1.0, sat=1.0, bright=1.0, fuzz=0.0, name=None, rough=None):
    """Chất liệu quét từ đồ thật. `tint` nhuộm màu mà vẫn giữ vân."""
    m = bpy.data.materials.new(name or tex)
    m.use_nodes = True
    n, link = m.node_tree.nodes, m.node_tree.links
    b = n["Principled BSDF"]
    coord = n.new("ShaderNodeTexCoord")
    mapping = n.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = (scale,) * 3
    link.new(coord.outputs["Object"], mapping.inputs["Vector"])

    def image(kind, color):
        t = n.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(os.path.join(STORE, tex, f"{kind}.jpg"), check_existing=True)
        t.image.colorspace_settings.name = "sRGB" if color else "Non-Color"
        t.projection = "BOX"
        t.projection_blend = 0.25
        link.new(mapping.outputs["Vector"], t.inputs["Vector"])
        return t

    out = image("Diffuse", True).outputs["Color"]
    if sat != 1 or bright != 1:
        h = n.new("ShaderNodeHueSaturation")
        h.inputs["Saturation"].default_value = sat
        h.inputs["Value"].default_value = bright
        link.new(out, h.inputs["Color"])
        out = h.outputs["Color"]
    if tint:
        mix = n.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.blend_type = "MULTIPLY"
        mix.inputs["Factor"].default_value = amount
        link.new(out, mix.inputs[6])
        mix.inputs[7].default_value = srgb(tint)
        out = mix.outputs[2]
    link.new(out, b.inputs["Base Color"])
    if rough is None:
        link.new(image("Rough", False).outputs["Color"], b.inputs["Roughness"])
    else:
        b.inputs["Roughness"].default_value = rough
    nor = n.new("ShaderNodeNormalMap")
    nor.inputs["Strength"].default_value = strength
    link.new(image("nor_gl", False).outputs["Color"], nor.inputs["Color"])
    link.new(nor.outputs["Normal"], b.inputs["Normal"])
    if fuzz:
        b.inputs["Sheen Weight"].default_value = fuzz
        b.inputs["Sheen Roughness"].default_value = 0.4
    return m


def glass(name="glass", color="#ffffff", rough=0.0, ior=1.47):
    return plain(name, color, rough, Transmission_Weight=1.0, IOR=ior)


# ---------- khối cơ bản ----------


def finish(obj, material, bevel=0.0, smooth=True, sub=0):
    if material:
        obj.data.materials.clear()
        obj.data.materials.append(material)
    if bevel:
        mod = obj.modifiers.new("bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 5
        mod.limit_method = "ANGLE"
    if sub:
        mod = obj.modifiers.new("sub", "SUBSURF")
        mod.levels = mod.render_levels = sub
    if smooth:
        for p in obj.data.polygons:
            p.use_smooth = True
        if not sub:
            mod = obj.modifiers.new("weighted", "WEIGHTED_NORMAL")
            mod.keep_sharp = True
    return obj


def block(size, at, material, bevel=0.003, turn=0.0, name="block"):
    """`at` là tâm mặt đáy."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    bmesh.ops.translate(bm, vec=(0, 0, size[2] / 2), verts=bm.verts)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    o = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(o)
    o.location = at
    o.rotation_euler.z = turn
    return finish(o, material, bevel)


def turned(points, at, material, sub=2, name="turned", steps=48):
    """Vật tròn xoay từ đường viền (bán kính, chiều cao)."""
    mesh = bpy.data.meshes.new(name)
    verts, faces = [], []
    n = len(points)
    for i in range(steps):
        a = 2 * math.pi * i / steps
        verts += [(r * math.cos(a), r * math.sin(a), z) for r, z in points]
    for i in range(steps):
        j = (i + 1) % steps
        for k in range(n - 1):
            faces.append((i * n + k, j * n + k, j * n + k + 1, i * n + k + 1))
    mesh.from_pydata(verts, [], faces)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    o = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(o)
    o.location = at
    return finish(o, material, sub=sub)


def tube(points, radius, material, name="tube", cyclic=False):
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = radius
    curve.bevel_resolution = 4
    curve.resolution_u = 10
    s = curve.splines.new("NURBS")
    s.points.add(len(points) - 1)
    for p, v in zip(s.points, points):
        p.co = (*v, 1)
    s.use_endpoint_u = True
    s.order_u = 4
    s.use_cyclic_u = cyclic
    o = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(o)
    curve.materials.append(material)
    return o


# ---------- vật quét của Poly Haven ----------

_loaded = {}


def scanned(asset, at, turn=0.0, scale=1.0, parts=None, tilt=(0, 0), tint=None):
    """Đặt một vật quét. `parts` lọc theo tên phần; `tint` nhuộm màu."""
    if asset not in _loaded:
        path = os.path.join(STORE, asset, f"{asset}.blend")
        with bpy.data.libraries.load(path) as (src, dst):
            dst.objects = src.objects
        _loaded[asset] = [o for o in dst.objects if o and o.type == "MESH"]
    chosen = [o for o in _loaded[asset] if not parts or any(p in o.name for p in parts)]
    holder = bpy.data.objects.new(asset, None)
    bpy.context.collection.objects.link(holder)
    low = min((o.matrix_basis @ Vector(c)).z for o in chosen for c in o.bound_box)
    mid = Vector()
    if parts:
        spots = [o.matrix_basis @ Vector(c) for o in chosen for c in o.bound_box]
        mid = sum(spots, Vector()) / len(spots)
    for o in chosen:
        c = o.copy()
        c.parent = None
        c.matrix_basis = o.matrix_basis.copy()
        c.location -= Vector((mid.x, mid.y, low))
        c.parent = holder
        if tint:
            c.data = o.data.copy()
            for i, m in enumerate(c.data.materials):
                c.data.materials[i] = dyed(m, tint)
        bpy.context.collection.objects.link(c)
    holder.location = at
    holder.rotation_euler = (tilt[0], tilt[1], turn)
    holder.scale = (scale,) * 3
    return holder


def dyed(material, tint):
    name = f"{material.name}-{tint}"
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = material.copy()
    m.name = name
    n, link = m.node_tree.nodes, m.node_tree.links
    b = next(x for x in n if x.type == "BSDF_PRINCIPLED")
    source = b.inputs["Base Color"].links[0].from_socket
    grey = n.new("ShaderNodeHueSaturation")
    grey.inputs["Saturation"].default_value = 0
    grey.inputs["Value"].default_value = 1.6
    link.new(source, grey.inputs["Color"])
    mix = n.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    mix.inputs["Factor"].default_value = 1
    link.new(grey.outputs["Color"], mix.inputs[6])
    mix.inputs[7].default_value = srgb(tint)
    link.new(mix.outputs[2], b.inputs["Base Color"])
    return m


def pile(assets, center, spread, count, radius, turn=0.0, slope=0.0):
    """Trái cây chất đống trong một cái thùng: mỗi trái là một quả cầu, đẩy nhau ra và rơi tới khi nằm yên."""
    w, d = spread[0] / 2 - radius, spread[1] / 2 - radius
    balls = [[rng.uniform(-w, w), rng.uniform(-d, d), radius + i * radius * 0.35] for i in range(count)]
    for step in range(500):
        for q in balls:
            q[2] -= radius * 0.05
        for _ in range(3):
            for i in range(count):
                for j in range(i):
                    p, q = balls[i], balls[j]
                    gap = [p[k] - q[k] for k in range(3)]
                    far = math.sqrt(sum(g * g for g in gap)) or 1e-6
                    if far < 2 * radius:
                        push = (2 * radius - far) / far / 2
                        for k in range(3):
                            p[k] += gap[k] * push
                            q[k] -= gap[k] * push
            for q in balls:
                q[0] = min(w, max(-w, q[0]))
                q[1] = min(d, max(-d, q[1]))
                q[2] = max(radius, q[2])
    c, s = math.cos(turn), math.sin(turn)
    for x, y, z in balls:
        asset, parts, scale = rng.choice(assets)
        at = (center[0] + x * c - y * s, center[1] + x * s + y * c, center[2] + z + y * slope)
        spin = bpy.data.objects.new("spin", None)
        bpy.context.collection.objects.link(spin)
        fruit = scanned(asset, (0, 0, -radius), 0, scale, parts=parts)
        fruit.parent = spin
        spin.location = at
        spin.rotation_euler = (rng.uniform(-1.1, 1.1), rng.uniform(-1.1, 1.1), rng.uniform(0, 6.28))


# ---------- ánh sáng, máy ảnh ----------


def ambience(hdr, power, turn=0.0):
    w = bpy.data.worlds.new("w")
    bpy.context.scene.world = w
    w.use_nodes = True
    n, link = w.node_tree.nodes, w.node_tree.links
    t = n.new("ShaderNodeTexEnvironment")
    t.image = bpy.data.images.load(os.path.join(STORE, f"{hdr}.hdr"))
    mapping = n.new("ShaderNodeMapping")
    mapping.inputs["Rotation"].default_value[2] = turn
    c = n.new("ShaderNodeTexCoord")
    link.new(c.outputs["Generated"], mapping.inputs["Vector"])
    link.new(mapping.outputs["Vector"], t.inputs["Vector"])
    link.new(t.outputs["Color"], n["Background"].inputs["Color"])
    n["Background"].inputs["Strength"].default_value = power
    return n["Background"]


def sun(direction, power, color, soft=0.6):
    light = bpy.data.lights.new("sun", "SUN")
    light.energy = power
    light.color = color
    light.angle = math.radians(soft)
    o = bpy.data.objects.new("sun", light)
    o.rotation_euler = Vector(direction).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(o)
    return o


def panel(at, target, size, power, color=(1, 1, 1)):
    light = bpy.data.lights.new("panel", "AREA")
    light.shape = "RECTANGLE"
    light.size, light.size_y = size
    light.energy = power
    light.color = color
    o = bpy.data.objects.new("panel", light)
    o.location = at
    o.rotation_euler = (Vector(target) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(o)
    return o


def camera(at, target, lens, focus=None, fstop=4.0, shift=(0, 0)):
    data = bpy.data.cameras.new("cam")
    data.lens = lens
    data.shift_x, data.shift_y = shift
    o = bpy.data.objects.new("cam", data)
    o.location = at
    o.rotation_euler = (Vector(target) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(o)
    bpy.context.scene.camera = o
    if focus:
        data.dof.use_dof = True
        data.dof.focus_distance = (Vector(focus) - Vector(at)).length
        data.dof.aperture_fstop = fstop
    return o
