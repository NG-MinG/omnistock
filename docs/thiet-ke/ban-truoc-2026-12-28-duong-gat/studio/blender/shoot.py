"""
Chụp một cảnh: blender -b --factory-startup --python blender/shoot.py -- <cảnh> <tệp ra> [--samples n] [--scale 0.5]
Mỗi cảnh ghi thêm tệp .json là vị trí bốn góc màn hình và tờ bill, để Remotion chiếu hình lên đúng chỗ.
"""
import argparse
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
from bpy_extras.object_utils import world_to_camera_view  # noqa: E402
import scenes  # noqa: E402

p = argparse.ArgumentParser()
p.add_argument("scene")
p.add_argument("out")
p.add_argument("--samples", type=int, default=192)
p.add_argument("--scale", type=float, default=1)
p.add_argument("--only", help="danh sách tấm cần chụp, cách nhau bằng dấu phẩy")
a = p.parse_args(sys.argv[sys.argv.index("--") + 1 :])
shots = scenes.ALL[a.scene](a.samples)
scene = bpy.context.scene
scene.render.resolution_percentage = int(a.scale * 100)
bpy.context.view_layer.update()

W, H = scene.render.resolution_x, scene.render.resolution_y
pins = {}
for o in bpy.data.objects:
    if o.name.startswith(("screen-", "bill-")):
        c = world_to_camera_view(scene, scene.camera, o.matrix_world.translation)
        pins[o.name] = [round(c.x * W, 2), round((1 - c.y) * H, 2)]
if pins:
    with open(f"{a.out}.json", "w") as f:
        json.dump(pins, f, indent=1)
only = a.only.split(",") if a.only else None
for name, setup in shots.items():
    if only and name not in only:
        continue
    setup()
    scene.render.filepath = f"{a.out}{name}.png"
    bpy.ops.render.render(write_still=True)
    print("XONG", scene.render.filepath)
