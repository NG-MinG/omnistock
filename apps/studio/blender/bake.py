"""
Nướng một tiệm cho three.js: ánh sáng của Cycles, nhìn từ đúng máy quay của tiệm, được vẽ thẳng lên bề mặt.
Trình duyệt chỉ việc dán ảnh, không phải tính đèn, nên giống ảnh chụp mà vẫn nhẹ.
  blender -b --factory-startup --python blender/bake.py -- <tiệm> <thư mục ra> [--samples n] [--size 2048]
Ra: <tiệm>.bin (khối), <tiệm>-{wall,top,goods}.png (đủ đèn), thêm đuôi -toi là khi mới có đèn viền.
"""
import argparse
import json
import os
import struct
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402
import scenes  # noqa: E402

p = argparse.ArgumentParser()
p.add_argument("scene")
p.add_argument("out")
p.add_argument("--samples", type=int, default=128)
p.add_argument("--size", type=int, default=2048)
p.add_argument("--only", help="chỉ nướng lại một bề mặt: wall, top, goods; giữ nguyên khối đã xuất")
a = p.parse_args(sys.argv[sys.argv.index("--") + 1 :])
began = time.time()


def say(*words):
    print("XONG", f"{time.time() - began:.0f}s", *words, flush=True)


shots = list(scenes.ALL[a.scene](a.samples).values())
lit, dim = shots[:2]
lit()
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

# ---------- tờ bill có chữ chạy, nên để riêng ----------
roots = {}
for o in things:
    roots.setdefault(root(o), []).append(o)
part = {}


def act(name, objects):
    for o in objects:
        part[o] = name


act("bill", [o for o in things if o.name.startswith("paper")])

# ---------- giảm lưới, đổi hết thành lưới ----------
for o in things:
    if o.type == "CURVE":
        many = o.name.startswith("bun")
        o.data.bevel_resolution = 1 if many else 3
        o.data.resolution_u = 4 if many else 8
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


def budget(o):
    n = root(o).name
    if n.startswith("bean"):
        return 110
    if n.startswith("spin"):
        return 2400
    if n.startswith("sweater"):
        return 5000
    return 9000


for o in things:
    tris = sum(len(f.vertices) - 2 for f in o.data.polygons)
    share = budget(o)
    if tris > share:
        m = o.modifiers.new("less", "DECIMATE")
        m.ratio = share / tris
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_apply(modifier="less")
bpy.context.view_layer.update()
say("tam giác", sum(len(f.vertices) - 2 for o in things for f in o.data.polygons))

# ---------- bỏ mặt khuất: mặt nào không điểm nhìn nào trên đường đi thấy thì để lại trong cảnh nhưng không xuất ----------
at = cam.matrix_world.translation
reach = 0.55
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
    plain_sides = o.name.split(".")[0] in {"wall", "top"}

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


groups = {"wall": [], "top": [], "goods": []}
for o in list(things):
    keep = seen(o)
    if o in part:
        keep = set(range(len(o.data.polygons)))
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
say("đã trải")

# ---------- nướng ----------
bake = scene.render.bake
bake.view_from = "ACTIVE_CAMERA"
bake.margin = max(4, a.size // 170)
bake.use_clear = True
bake.use_selected_to_active = False
os.makedirs(a.out, exist_ok=True)
S = a.size


def heal(image, reach):
    """Điểm ảnh ở rìa mảnh chỉ được phủ một phần nên bị tối, hiện lên vật thành vệt chấm như xước. Bỏ hàng đó rồi loang màu từ trong ra."""
    w, h = image.size
    px = np.empty(w * h * 4, "f4")
    image.pixels.foreach_get(px)
    px = px.reshape(h, w, 4)
    around = [(0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)]
    inside = px[..., 3] > 0
    known = inside.copy()
    for step in around:
        known &= np.roll(inside, step, (0, 1))
    rgb = np.where(known[..., None], px[..., :3], 0)
    for k in range(reach):
        total, count = np.zeros_like(rgb), np.zeros((h, w), "f4")
        for step in around:
            total += np.roll(rgb, step, (0, 1))
            count += np.roll(known, step, (0, 1))
        new = ~known & (count > 0)
        rgb[new] = total[new] / count[new][:, None]
        known |= new
        if k == 1:
            # Mảnh nhỏ tới mức không còn ruột thì giữ màu gốc.
            lost = inside & ~known
            rgb[lost] = px[lost][:, :3]
            known |= lost
    px[..., :3], px[..., 3] = rgb, 1
    image.pixels.foreach_set(px.ravel())
    image.update()
    return inside.mean()


wide = (r - l) / (hi - lo)
sizes = {
    # Tường, sàn trơn một màu nên không cần nét bằng món hàng.
    "wall": (S * 2 // 3, round(S * 2 / 3 / wide)),
    "top": (S * 2 // 3, round(S * 2 / 3 * (scenes.WALL - scenes.FRONT) / (r - l))),
    "goods": (S, S),
}
for tail, light, share in (("", lit, 1), ("-toi", dim, 2)):
    light()
    bpy.context.view_layer.update()
    for name, objects in groups.items():
        if not objects or a.only not in (None, name):
            continue
        image = bpy.data.images.new(name, *(n // share for n in sizes[name]), float_buffer=True, is_data=False)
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
        reach = max(4, S // 170 // share)
        bake.margin = 0 if name == "goods" else reach
        if name == "goods" and len(objects) > 1:
            # Nướng nhiều vật một lượt thì Blender ghi đè vùng phủ thành 100%, nên từng vật một rồi ghép.
            whole = np.zeros(image.size[0] * image.size[1] * 4, "f4").reshape(-1, 4)
            for o in objects:
                bpy.ops.object.select_all(action="DESELECT")
                o.select_set(True)
                bpy.context.view_layer.objects.active = o
                bpy.ops.object.bake(type="COMBINED")
                one = np.empty(whole.size, "f4")
                image.pixels.foreach_get(one)
                one = one.reshape(-1, 4)
                whole = np.where(one[:, 3:] > 0, one, whole)
            image.pixels.foreach_set(whole.ravel())
        else:
            bpy.ops.object.bake(type="COMBINED")
        if name == "goods":
            say(f"phủ {heal(image, reach):.0%}")
        image.save_render(os.path.join(a.out, f"{a.scene}-{name}{tail}.png"), scene=scene)
        say("nướng", name + tail)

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
    "wall": [l, r, lo, hi, -scenes.WALL], "eye": [round(x, 4) for x in three(at)], "look": [round(x, 5) for x in three(look)],
    "tall": round(36 / lens * min(1, shape) if shape < 1 else 36 / lens, 5), "wide": round(36 / lens * min(1, 1 / shape), 5),
    "parts": meta, "pins": {k: [round(x, 5) for x in three(v)] for k, v in pins.items()},
}, separators=(",", ":")).encode()
head += b" " * (-len(head) % 4)
with open(os.path.join(a.out, f"{a.scene}.bin"), "wb") as f:
    f.write(struct.pack("<I", len(head)) + head + quant.tobytes() + U.tobytes() + I.tobytes())
say("xuất", len(P), "đỉnh,", len(I) // 3, "tam giác")
