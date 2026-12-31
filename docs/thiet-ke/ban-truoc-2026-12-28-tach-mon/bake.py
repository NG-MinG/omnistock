"""
Nướng một tiệm cho three.js: ánh sáng của Cycles, nhìn từ đúng máy quay của tiệm, được vẽ thẳng lên bề mặt.
Trình duyệt chỉ việc dán ảnh, không phải tính đèn, nên giống ảnh chụp mà vẫn nhẹ.
  blender -b --factory-startup --python blender/bake.py -- <tiệm> <thư mục ra> [--samples n] [--size 2048]
Ra: <tiệm>.bin (khối), <tiệm>-{wall,top,goods,pier}.png (bề mặt đã có ánh sáng).
"""
import argparse
import json
import math
import os
import struct
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Euler, Matrix, Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402
import scenes  # noqa: E402

p = argparse.ArgumentParser()
p.add_argument("scene")
p.add_argument("out")
p.add_argument("--samples", type=int, default=128)
p.add_argument("--size", type=int, default=2048)
p.add_argument("--only", help="chỉ nướng lại một bề mặt: wall, top, pier, goods; giữ nguyên khối đã xuất")
a = p.parse_args(sys.argv[sys.argv.index("--") + 1 :])
began = time.time()


def say(*words):
    print("XONG", f"{time.time() - began:.0f}s", *words, flush=True)


# Bề rộng tiệm tính theo khung 16:9 của máy quay; bên trái chừa rộng cho chữ.
SPANS = {
    "counter": (-1.3, 1.3, -1.0, 1.9),
    "grocery": (-1.75, 1.0, -1.0, 1.9),
    "noodle": (-1.1, 0.65, -1.0, 1.3),
    "cafe": (-1.1, 0.65, -1.0, 1.3),
    "fashion": (-1.5, 0.85, -1.0, 1.7),
    "cosmetics": (-1.15, 0.7, -1.0, 1.35),
    "salon": (-4.2, 2.6, 0, 5.4),
}
scenes.SPAN = SPANS[a.scene]
shots = scenes.ALL[a.scene](a.samples)
next(iter(shots.values()))()
scene = bpy.context.scene
scene.render.use_persistent_data = False
cam = scene.camera
bpy.context.view_layer.update()


def root(o):
    while o.parent:
        o = o.parent
    return o


def used(o):
    return {m.name for m in o.data.materials if m}


bpy.context.view_layer.update()
things = [o for o in bpy.data.objects if o.type in {"MESH", "CURVE"} and o.visible_camera and o.name in scene.objects]
pins = {o.name: o.matrix_world.translation.copy() for o in bpy.data.objects if o.name.startswith(("screen-", "bill-"))}

# ---------- món nào tự chuyển động ----------
roots = {}
for o in things:
    roots.setdefault(root(o), []).append(o)
spins = sorted((r for r in roots if r.name.startswith("spin")), key=lambda r: -r.location.z)
part = {}


def act(name, objects):
    for o in objects:
        part[o] = name


away = {}


def mid(o):
    spots = [o.matrix_world @ Vector(c) for c in o.bound_box]
    return sum(spots, Vector()) / 8


def kind(o):
    return o.name.split(".")[0]


def at_spot(names, x, y, r=0.05):
    """Các phần tên `names` có tâm nằm quanh một chỗ trên mặt quầy."""
    return [o for o in things if kind(o) in names and (mid(o).xy - Vector((x, y))).length < r]


def fly(name, objects, up, tilt=(0, 0, 0), side=(0, 0), order=0.5):
    """Tư thế lúc món bay lên: nhấc `up` mét, dạt sang `side`, nghiêng `tilt` độ. `order` nhỏ thì bay trước, về sau."""
    objects = [o for o in objects if o not in part]
    if objects:
        act(name, objects)
        away[name] = (Vector((*side, up)), Euler([math.radians(t) for t in tilt]), order)


def named(prefix):
    return sorted((r for r in roots if r.name.startswith(prefix)), key=lambda r: (r.location.x, r.location.z))


def phin_parts(x, y, k=1.0):
    fly("lid", [o for o in at_spot({"lid"}, x, y) if "phin" in used(o)], 0.13 * k, (14, -16, 0), (0.02, 0), 0)
    fly("pot", [o for o in at_spot({"pot", "tube"}, x, y, 0.065) if "phin" in used(o)], 0.07 * k, (0, 7, 25), (0, 0), 0.4)
    fly("dish", at_spot({"dish"}, x, y), 0.035 * k, (-6, -5, 0), (0, 0), 0.7)


def bottle(tag, x, y, up, lean):
    """Vòi bay cao hơn chai."""
    fly(f"press-{tag}", at_spot({"collar"}, x, y, 0.03) + [o for o in things if o.type == "CURVE" and "pump-cap" in used(o) and (mid(o).xy - Vector((x - 0.019, y - 0.011))).length < 0.02], up * 2, (0, lean * 2, 60), (lean * 0.001, 0), 0.1)
    fly(f"pump-{tag}", at_spot({"pump"}, x, y, 0.03), up, (0, lean, 0), (0, 0), 0.7)


def vial(tag, x, y, up, lean):
    fly(f"cap-{tag}", at_spot({"cap"}, x, y, 0.02), up * 2, (0, -lean * 2, 0), (0, 0), 0)
    fly(f"vial-{tag}", at_spot({"vial", "serum", "label"}, x, y, 0.02), up, (0, lean, 0), (0, 0), 0.6)


def fruits(tag, chosen, low, high):
    for i, r in enumerate(chosen):
        t = (i * 0.618) % 1
        what = "apple" if any("apple" in o.name for o in roots[r]) else tag
        fly(f"{what}-{i}", roots[r], low + (high - low) * t, (70 * (t - 0.5), 60 * (0.5 - t), 40), (0.07 * math.sin(i * 2.4), -0.05 * t), t)


ALL_SHIRTS = named("folded")
if a.scene == "counter":
    fruits("fruit", spins[:7], 0.1, 0.36)
    fruits("lime", named("food_lime"), 0.06, 0.16)
    for i, r in enumerate(sorted(ALL_SHIRTS, key=lambda r: r.location.z)):
        fly(f"shirt-{i}", roots[r], 0.03 + 0.062 * i, (0, 5 * (-1) ** i, 7 * (-1) ** i), (0, 0), 1 - i / 5)
    phin_parts(0.4, -0.15, 1.3)
    bottle(0, 0.475, 0.05, 0.1, 8)
    vial(0, 0.545, -0.04, 0.07, 10)
    fly("jarlid", at_spot({"lid"}, 0.485, -0.07), 0.07, (18, 12, 0), (0, 0), 0.3)
    for r in named("cardboard_box"):
        fly("box", roots[r], 0.13, (4, -7, 5), (0, 0), 0.8)
if a.scene == "grocery":
    crate = [r for r in spins if r.location.x < 0.09]
    fruits("fruit", [r for r in crate if r.location.z > 0.1][:9], 0.12, 0.4)
    fruits("lemon", [r for r in spins if r.location.x >= 0.09][:8], 0.08, 0.27)
    fruits("onion", [r for r in crate if r.location.z < 0.08 and r.location.y < -0.16], 0.05, 0.12)
    for i, r in enumerate(named("long_life_food")):
        fly(f"milk-{i}", roots[r], 0.1 + 0.05 * i, (0, 9 * (-1) ** i, 12), (0, 0), 0.5)
if a.scene == "noodle":
    fly("bun", [o for o in things if kind(o) == "bun"], 0.055, (4, -5, 12), (0, 0), 1)
    beef = [o for o in things if "beef" in used(o)]
    for i, o in enumerate(beef):
        t = (i * 0.618) % 1
        fly(f"beef-{i}", [o], 0.105 + 0.05 * t, (30 * (t - 0.5), 34 * (0.5 - t), 20), (-0.045 + 0.03 * t, 0.01), 0.55 + 0.2 * t)
    for tag, low, high, bunches in (("ring", 0.1, 0.2, 9), ("chili", 0.12, 0.2, 9)):
        bits = [o for o in things if kind(o) == tag]
        for i in range(bunches):
            t = (i * 0.618) % 1
            fly(f"{tag}-{i}", bits[i::bunches], low + (high - low) * t, (50 * (t - 0.5), 40 * (0.5 - t), 30), ((0.035 if tag == "chili" else 0) + 0.02 * math.sin(i * 2.4), 0), 0.35 * t)
    for i, o in enumerate(o for o in things if "bamboo" in used(o)):
        fly(f"stick-{i}", [o], 0.1 + 0.02 * i, (0, -14, 6 * (-1) ** i), (0.03, 0), 0.4)
    fruits("lime", named("food_lime"), 0.06, 0.13)
    fruits("onion", named("yellow_onion"), 0.07, 0.07)
if a.scene == "cafe":
    phin_parts(-0.03, -0.08)
    for r in named("croissant"):
        fly("croissant", roots[r], 0.09, (12, -14, 18), (0, 0), 0.5)
    for i, o in enumerate(o for o in things if "ice" in used(o)):
        t = (i * 0.618) % 1
        fly(f"ice-{i}", [o], 0.075 + 0.075 * t, (60 * t, 50 * (0.5 - t), 40), (0.025 * math.sin(i * 2.4), 0), 0.6 * t)
    fly("straw", [o for o in things if "straw" in used(o)], 0.1, (0, 16, 0), (0.03, 0), 0.2)
if a.scene == "fashion":
    stack = sorted((r for r in ALL_SHIRTS if r.location.x < 0), key=lambda r: r.location.z)
    for i, r in enumerate(stack):
        fly(f"shirt-{i}", roots[r], 0.02 + 0.043 * i, (0, 5 * (-1) ** i, 9 * (-1) ** i), (0, 0), 1 - i / 6)
    for r in ALL_SHIRTS:
        if r.location.x > 0:
            fly("jersey", roots[r], 0.07, (10, 6, 6), (0, 0), 0.6)
    for r in named("round_spectacles"):
        fly("glasses", roots[r], 0.31, (-16, 6, 10), (0, 0), 0)
    fly("bag", [o for o in things if "kraft" in used(o) or "cord" in used(o)], 0.09, (0, -7, 8), (0.01, 0), 0.5)
if a.scene == "cosmetics":
    bottle(0, -0.09, 0.04, 0.045, -5)
    bottle(1, 0.0, 0.1, 0.06, 6)
    vial(0, 0.02, -0.05, 0.05, -7)
    vial(1, 0.085, 0.0, 0.065, 8)
    for i, (x, y) in enumerate([(-0.055, -0.09), (0.13, -0.09)]):
        fly(f"jarlid-{i}", at_spot({"lid"}, x, y), 0.06 + 0.02 * i, (22, 14 * (-1) ** i, 0), (0, 0), 0.2)
    for i, r in enumerate(sorted(ALL_SHIRTS, key=lambda r: r.location.z)):
        fly(f"towel-{i}", roots[r], 0.04 + 0.06 * i, (0, 6 * (-1) ** i, 8), (0, 0), 0.6 - 0.3 * i)
if a.scene == "salon":
    bottle(0, -0.95, 1.05, 0.08, -8)
    bottle(1, -0.86, 1.07, 0.1, 8)
    vial(0, -0.76, 1.03, 0.09, 10)
act("bill", [o for o in things if o.name.startswith("paper")])

# ---------- giảm lưới, đổi hết thành lưới ----------
for o in things:
    if o.type == "CURVE":
        many = o.name.startswith("bun")
        o.data.bevel_resolution = 1 if many else 3
        o.data.resolution_u = 3 if many else 8
    for m in o.modifiers:
        if m.type == "SUBSURF" and m.subdivision_type == "CATMULL_CLARK":
            m.levels = m.render_levels = 1
    if o.type == "MESH" and o.data.users > 1:
        o.data = o.data.copy()
bpy.ops.object.select_all(action="DESELECT")
for o in things:
    o.hide_set(False)
    o.select_set(True)
bpy.context.view_layer.objects.active = next(o for o in things if o.type == "MESH")
bpy.ops.object.convert(target="MESH")

if a.scene == "salon":
    # Ghế quét là một khối: tách các mảnh rời rồi gom theo độ cao thành đệm, lưng, tay, gối.
    chair = next(o for o in things if root(o).name.startswith("BarberShopChair"))
    before = set(bpy.data.objects)
    bpy.ops.object.select_all(action="DESELECT")
    chair.select_set(True)
    bpy.context.view_layer.objects.active = chair
    bpy.ops.mesh.separate(type="LOOSE")
    bits = [chair, *(set(bpy.data.objects) - before)]
    things += bits[1:]
    roots[root(chair)] = bits
    say("ghế", len(bits), sorted([(round(mid(o).z, 2), round(mid(o).x, 2), len(o.data.polygons)) for o in bits], key=lambda q: -q[2])[:24])
    hold = {"head": [], "back": [], "arm": [], "seat": []}
    for o in bits:
        m, d = mid(o), o.dimensions
        if m.z > 1.28:
            hold["head"].append(o)
        elif m.z > 0.86:
            hold["back"].append(o)
        elif m.z > 0.42:
            hold["seat"].append(o)
    fly("head", hold["head"], 0.3, (-8, 6, 10), (0, 0), 0)
    fly("back", hold["back"], 0.17, (-5, 0, -4), (0, 0.04), 0.35)
    fly("seat", hold["seat"], 0.07, (3, 0, 5), (0, 0), 0.7)


def budget(o):
    n = root(o).name
    if n.startswith("spin"):
        return 700
    if "beef" in used(o):
        return 900
    if n.startswith("folded"):
        return 1500
    if n.startswith("BarberShopChair"):
        return 14000
    if n.startswith("potted"):
        return 5000
    return 5000


for o in things:
    tris = sum(len(f.vertices) - 2 for f in o.data.polygons)
    share = budget(o) / max(1, len(roots.get(root(o), [o])) if root(o).name.startswith(("BarberShopChair", "potted")) else 1)
    if tris > share:
        m = o.modifiers.new("less", "DECIMATE")
        m.ratio = share / tris
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_apply(modifier="less")
bpy.context.view_layer.update()
say("tam giác", sum(len(f.vertices) - 2 for o in things for f in o.data.polygons))

# ---------- bỏ mặt khuất: mặt nào không điểm nhìn nào trên đường đi thấy thì để lại trong cảnh nhưng không xuất ----------
at = cam.matrix_world.translation
reach = (scenes.SPAN[1] - scenes.SPAN[0]) * 0.3
eyes = [at + Vector((dx * reach, 0, dz)) for dx, dz in [(0, 0), (-1, 0), (1, 0), (-0.4, 0.06), (0.4, 0.06), (0, -0.05)]]
verts, polys = [], []
for o in things:
    if o in part:
        continue
    base = len(verts)
    verts += [o.matrix_world @ v.co for v in o.data.vertices]
    polys += [[base + i for i in f.vertices] for f in o.data.polygons]
still = BVHTree.FromPolygons(verts, polys)


def seen(o):
    w, turn = o.matrix_world, o.matrix_world.to_3x3().inverted().transposed()
    keep = set()
    mesh = o.data
    plain_sides = o.name.split(".")[0] in {"wall", "top", "pier"}

    def spots(f):
        """Tâm mặt, rồi các góc: mặt to có thể bị che đúng ở giữa."""
        yield f.center
        for v in f.vertices:
            yield f.center.lerp(mesh.vertices[v].co, 0.7)

    def visible(c, n):
        for eye in eyes:
            ray = eye - c
            far = ray.length
            ray.normalize()
            if n.dot(ray) < -0.05:
                continue
            if plain_sides or still.ray_cast(c + n * 0.0006 + ray * 0.0004, ray, far)[0] is None:
                return True
        return False

    for f in mesh.polygons:
        n = (turn @ f.normal).normalized()
        if any(visible(w @ c, n) for c in spots(f)):
            keep.add(f.index)
    return keep


def split(o, keep):
    """Tách mặt thấy được ra một vật riêng, phần còn lại ở nguyên để vẫn đổ bóng và khúc xạ."""
    import bmesh

    rest = o.copy()
    rest.data = o.data.copy()
    bpy.context.collection.objects.link(rest)
    for obj, gone in ((o, lambda i: i not in keep), (rest, lambda i: i in keep)):
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if gone(f.index)], context="FACES")
        bm.to_mesh(obj.data)
        bm.free()


groups = {"wall": [], "top": [], "pier": [], "goods": []}
for o in list(things):
    keep = seen(o)
    # Món bay thấy được cả phía khuất, trừ mặt quay hẳn đi; vách ngăn thì tiệm bên phải nhìn thấy mặt kia.
    if o.name.startswith("pier"):
        keep = set(range(len(o.data.polygons)))
    elif o in part:
        turn = o.matrix_world.to_3x3().inverted().transposed()
        keep = {f.index for f in o.data.polygons if (turn @ f.normal).normalized().dot((at - o.matrix_world @ f.center).normalized()) > (0 if part[o] == "bun" else -0.35)}
    if not keep:
        continue
    if len(keep) < len(o.data.polygons):
        split(o, keep)
    kind = o.name.split(".")[0]
    groups[kind if kind in groups else "goods"].append(o)
bpy.context.view_layer.update()
say("còn", sum(len(f.vertices) - 2 for g in groups.values() for o in g for f in o.data.polygons), {k: len(v) for k, v in groups.items()})

# ---------- trải bề mặt ----------
for g in groups.values():
    for o in g:
        layers = o.data.uv_layers
        if not layers:
            layers.new(name="src")
        for u in layers:
            if u.active_render:
                u.name = "src"
        for name in [u.name for u in layers if u.name != "src"]:
            layers.remove(layers[name])
        layers["src"].active_render = True
        layers.active = layers.new(name="bake")


grained = {}


def carry_grain(o):
    """Vân gỗ, vải vẽ theo tọa độ riêng của vật. Ghi tọa độ đó vào từng đỉnh để gộp vật mà vân không lệch."""
    co = np.empty(len(o.data.vertices) * 3, "f4")
    o.data.vertices.foreach_get("co", co)
    o.data.attributes.new("grain", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", co)
    for i, m in enumerate(o.data.materials):
        if not m or not any(n.type in {"TEX_COORD", "TEX_NOISE"} for n in m.node_tree.nodes):
            continue
        if m.name not in grained:
            c = grained[m.name] = m.copy()
            nodes, link = c.node_tree.nodes, c.node_tree.links
            source = nodes.new("ShaderNodeAttribute")
            source.attribute_name = "grain"
            for n in list(nodes):
                if n.type == "TEX_COORD":
                    for l in list(n.outputs["Object"].links):
                        link.new(source.outputs["Vector"], l.to_socket)
                if n.type == "TEX_NOISE" and not n.inputs["Vector"].links:
                    link.new(source.outputs["Vector"], n.inputs["Vector"])
        o.data.materials[i] = grained[m.name]


# Mỗi vật là một lượt nướng, nên gộp trước cho nhanh.
bags = {}
for o in groups["goods"]:
    carry_grain(o)
    bags.setdefault(part.get(o, "still"), []).append(o)
for who, objects in bags.items():
    if len(objects) < 2:
        continue
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    gone = set(objects[1:])
    groups["goods"] = [o for o in groups["goods"] if o not in gone]
    for o in gone:
        part.pop(o, None)
    bpy.ops.object.join()
say("gộp còn", len(groups["goods"]), "vật")


def lay(o, fn):
    uv = o.data.uv_layers["bake"].data
    w = o.matrix_world
    for f in o.data.polygons:
        for li in f.loop_indices:
            uv[li].uv = fn(w @ o.data.vertices[o.data.loops[li].vertex_index].co)


l, r, lo, hi = scenes.SPAN
for o in groups["wall"]:
    lay(o, lambda v: ((v.x - l) / (r - l), (v.z - lo) / (hi - lo)))
for o in groups["top"]:
    box = [o.matrix_world @ Vector(c) for c in o.bound_box]
    y0, y1 = min(c.y for c in box), max(c.y for c in box)
    zt, thick = max(c.z for c in box), 0.05
    lay(o, lambda v: ((v.x - l) / (r - l), (v.y - y0 + v.z - zt + thick) / (y1 - y0 + thick)))


def unfold(objects, margin):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0, area_weight=0.6)
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(rotate=False, margin_method="FRACTION", margin=margin, shape_method="AABB")
    bpy.ops.object.mode_set(mode="OBJECT")


unfold(groups["goods"], 0.0022)
if groups["pier"]:
    unfold(groups["pier"], 0.004)
say("đã trải")

# ---------- nướng ----------
bake = scene.render.bake
bake.view_from = "ACTIVE_CAMERA"
bake.margin = max(4, a.size // 170)
bake.use_clear = True
bake.use_selected_to_active = False
os.makedirs(a.out, exist_ok=True)
S = a.size
wide = (r - l) / (hi - lo)
sizes = {
    "wall": (S, round(S / wide)) if wide >= 1 else (round(S * wide), S),
    "top": (S, S // 2) if a.scene != "salon" else (S, round(S * 5.2 / (r - l))),
    "goods": (S, S),
    "pier": (S // 4, S // 4),
}
def expose(suffix):
  for name, objects in groups.items():
    if (suffix and name == "pier") or not objects or a.only not in (None, name):
        continue
    image = bpy.data.images.new(name, *sizes[name], float_buffer=True, is_data=False)
    image.colorspace_settings.name = "Linear Rec.709"
    for m in {m for o in objects for m in o.data.materials if m}:
        n = m.node_tree.nodes
        t = n.get("bake-target") or n.new("ShaderNodeTexImage")
        t.name = "bake-target"
        t.image = image
        for x in n:
            x.select = False
        t.select = True
        n.active = t
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.bake(type="COMBINED")
    image.save_render(os.path.join(a.out, f"{a.scene}-{name}{suffix}.png"), scene=scene)
    say("nướng", name + suffix)



expose("")

# ---------- lượt hai: mọi món đang bay, để bóng đổ và ánh sáng đúng với lúc bay ----------
pose = {}
for o, who in part.items():
    pose.setdefault(who, []).append(o)
flight = {}
bpy.context.view_layer.update()
for who, (shift, tilt, order) in away.items():
    objects = [o for o in pose.get(who, []) if o in groups["goods"]]
    if not objects:
        continue
    spots = [o.matrix_world @ v.co for o in objects for v in o.data.vertices]
    lo3, hi3 = ([f(v[k] for v in spots) for k in range(3)] for f in (min, max))
    pivot = Vector(((lo3[0] + hi3[0]) / 2, (lo3[1] + hi3[1]) / 2, lo3[2]))
    q = tilt.to_quaternion()
    flight[who] = [round(x, 5) for x in (shift.x, shift.z, -shift.y, q.x, q.z, -q.y, q.w, order)]
    move = Matrix.Translation(pivot + shift) @ q.to_matrix().to_4x4() @ Matrix.Translation(-pivot)
    for o in objects:
        rest = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = move @ rest
        o["rest"] = [x for row in rest for x in row]
bpy.context.view_layer.update()
expose("-air")
for o in groups["goods"]:
    if "rest" in o:
        r16 = list(o["rest"])
        o.matrix_world = Matrix([r16[i : i + 4] for i in range(0, 16, 4)])
bpy.context.view_layer.update()

if a.only:
    sys.exit()

# ---------- xuất: x phải, y lên, z về phía người xem ----------
three = lambda v: (v.x, v.z, -v.y)  # noqa: E731
packs = {}
for name, objects in groups.items():
    for o in objects:
        packs.setdefault((name, part.get(o, "still")), []).append(o)
pos, uvs, idx, meta = [], [], [], []
for (tex, who), objects in sorted(packs.items()):
    seen_at, tri, src = {}, [], []
    first = len(pos)
    for o in objects:
        me = o.data
        me.calc_loop_triangles()
        b = me.uv_layers["bake"].data
        s = me.uv_layers.get("src")
        for t in me.loop_triangles:
            for li in t.loops:
                vi = me.loops[li].vertex_index
                u = (round(b[li].uv.x, 5), round(b[li].uv.y, 5))
                key = (o.name, vi, u)
                if key not in seen_at:
                    seen_at[key] = len(pos) - first
                    pos.append(three(o.matrix_world @ me.vertices[vi].co))
                    uvs.append(u)
                    if who == "bill":
                        src.append([round(x, 4) for x in s.data[li].uv])
                tri.append(seen_at[key])
    here = pos[first:]
    entry = {"tex": tex, "who": who, "first": first, "verts": len(here), "start": len(idx), "count": len(tri)}
    entry["low"] = [round(min(c[k] for c in here), 4) for k in range(3)]
    entry["high"] = [round(max(c[k] for c in here), 4) for k in range(3)]
    if src:
        entry["paper"] = src
    idx += tri
    meta.append(entry)
P = np.array(pos)
low, size = P.min(0), P.max(0) - P.min(0)
quant = np.round((P - low) / size * 65535).astype("<u2")
quant = np.concatenate([quant, np.zeros((len(P), 1), "<u2")], 1)
U = np.round(np.clip(np.array(uvs), 0, 1) * 65535).astype("<u2")
big = max(m["verts"] for m in meta) > 65535
I = np.array(idx).astype("<u4" if big else "<u2")
lens = cam.data.lens
shape = scene.render.resolution_y / scene.render.resolution_x
look = cam.matrix_world.to_3x3() @ Vector((0, 0, -1))
head = json.dumps({
    "low": low.round(5).tolist(), "size": size.round(5).tolist(), "verts": len(P), "count": len(I), "big": big,
    "span": [l, r], "eye": [round(x, 4) for x in three(at)], "look": [round(x, 5) for x in three(look)],
    "tall": round(36 / lens * min(1, shape) if shape < 1 else 36 / lens, 5), "wide": round(36 / lens * min(1, 1 / shape), 5),
    "parts": meta, "flight": flight, "pins": {k: [round(x, 5) for x in three(v)] for k, v in pins.items()},
}, separators=(",", ":")).encode()
head += b" " * (-len(head) % 4)
with open(os.path.join(a.out, f"{a.scene}.bin"), "wb") as f:
    f.write(struct.pack("<I", len(head)) + head + quant.tobytes() + U.tobytes() + I.tobytes())
say("xuất", len(P), "đỉnh,", len(I) // 3, "tam giác")
