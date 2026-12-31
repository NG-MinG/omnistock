"""Các cảnh chụp. Mỗi hàm dựng cảnh rồi trả về các tấm cần chụp: tên -> việc phải làm trước khi bấm máy."""
import math

import bpy
from goods import bag, chopsticks, dropper, folded, iced, jar, noodles, phin, printer, pump, tablet
from kit import ambience, block, camera, panel, pile, plain, reset, scan, scanned, sun


#: Khi nướng cho three.js: (mép trái, mép phải, đáy tường, đỉnh tường). Chụp ảnh thì để None, tường kéo dài.
SPAN = None


def pier(x, y0, y1, z0, z1):
    """Vách ngăn giữa hai tiệm."""
    block((0.07, y1 - y0, z1 - z0), (x, (y0 + y1) / 2, z0), scan("painted_plaster_wall", 0.75, "#efe9dc", 0.9, 1.0, 0.3, 1.5, name="pier"), 0.006, name="pier")


def wall_and_top(wall, tint=None, top="wood_table_worn", depth=0.75, amount=1.0, sat=1.0, bright=1.0, wood=None):
    l, r, lo, hi = SPAN or (-4.5, 4.5, -1.4, 3.6)
    w = block((r - l, 0.1, hi - lo), ((l + r) / 2, depth / 2 + 0.06, lo), scan(wall, 0.75, tint, 0.9, amount, sat, bright), 0, name="wall")
    if SPAN:
        # Tấm hẹp mà tô mặt cong thì vân vữa bị kéo thành sọc về phía mép.
        for f in w.data.polygons:
            f.use_smooth = False
        w.modifiers.clear()
        pier(r + 0.035, -depth / 2 - 0.04, depth / 2 + 0.06, lo, hi)
    t = block((r - l, depth, 0.05), ((l + r) / 2, 0, -0.05), scan(top, 1.15, wood, 0.8, 1.0, 0.82, 1.0 if top == 'terrazzo_tiles' else 2.1), 0.004, name="top")
    return w, t


def gobo(origin, direction, leaves=()):
    """Khung cửa và cành lá đặt trên đường đi của nắng."""
    from mathutils import Vector

    dark = plain("frame", "#20332d", 0.6)
    d = Vector(direction).normalized()
    holder = bpy.data.objects.new("gobo", None)
    bpy.context.collection.objects.link(holder)
    big = 3.0
    w, h = 0.95, 1.25
    parts = [
        block((big, 0.03, big), (-(w + big / 2), 0, -big / 2), dark, 0),
        block((big, 0.03, big), ((w + big / 2), 0, -big / 2), dark, 0),
        block((big * 3, 0.03, big), (0, 0, h / 2), dark, 0),
        block((big * 3, 0.03, big), (0, 0, -h / 2 - big), dark, 0),
        block((0.05, 0.03, h), (0, 0, -h / 2), dark, 0),
        block((w * 2, 0.03, 0.035), (0, 0, 0.08), dark, 0),
    ]
    for o in parts:
        o.parent = holder
        o.visible_camera = o.visible_glossy = o.visible_transmission = False
    holder.location = Vector(origin) - d * 2.2
    holder.rotation_euler = d.to_track_quat("Y", "Z").to_euler()
    plants = []
    for x, z, scale, turn in leaves:
        plant = scanned("potted_plant_01", (0, 0, 0), turn, scale, parts=["leaves", "stem"])
        plant.parent = holder
        plant.location = (x, -0.45, z)
        for c in plant.children:
            c.visible_camera = c.visible_glossy = c.visible_transmission = False
        plants.append(plant)
    return holder, plants


def counter(samples, tall=False):
    """Quầy bán hàng buổi sáng: đồ của sáu nghề nằm chung một quầy, quanh một cuốn sổ."""
    scene = reset(*((1080, 1680) if tall else (2000, 1200)), samples)
    wall_and_top("painted_plaster_wall", "#f3b52c", top="wood_table_001", sat=1.0, bright=1.55)

    # Giữa quầy: sổ và máy in bill.
    tablet((0, -0.03, 0), math.radians(-3), width=0.3, height=0.415)
    printer((0.262, 0.0, 0), math.radians(-7))

    # Tạp hóa.
    scanned("plastic_crate_02", (-0.72, 0.07, 0), math.radians(8), tint="#e8352b")
    pile([("food_apple_01", None, 0.95), ("food_apple_01", None, 0.9), ("food_pears_asian_01", ["_a"], 0.95)], (-0.72, 0.07, 0.03), (0.45, 0.36), 46, 0.043, math.radians(8))
    for i, (x, y) in enumerate([(-0.55, -0.2), (-0.48, -0.235), (-0.5, -0.155)]):
        scanned("food_lime_01", (x, y, 0), i * 2.1, 1.0, tilt=(0.3, 0.2 * i))

    # Quần áo.
    y = 0
    for k, (tex, color) in enumerate([("denim_fabric", "#ffffff"), ("cotton_jersey", "#f2efe8"), ("knitted_fleece", "#1f7a6c"), ("cotton_jersey", "#d9472f"), ("cotton_jersey", "#f4f1ea")]):
        folded((-0.325, 0.05, y), tex, color, math.radians(5 + (k % 3) * 2 - 2), scale=3 if tex == "denim_fabric" else 4.5)
        y += 0.0275

    # Cà phê, mỹ phẩm, gói hàng.
    phin((0.4, -0.15, 0))
    pump((0.475, 0.05, 0), "#e9dfd0")
    dropper((0.545, -0.04, 0))
    jar((0.485, -0.07, 0))
    scanned("cardboard_box_01", (0.79, 0.1, 0), math.radians(80), 0.78)
    scanned("potted_plant_04", (0.585, 0.17, 0), 0.6, 1.05)

    direction = (0.78, 0.62, -0.62)
    light = sun(direction, 9, (1.0, 0.86, 0.66), 0.7)
    holder, plants = gobo((0.1, 0.4, 0.36), direction, [(-0.55, -0.75, 0.9, 0.4), (0.5, -0.9, 1.0, 2.2)])
    back = ambience("photo_studio_loft_hall", 1.5, 2.2)
    fill = panel((-1.6, -2.6, 1.7), (0, 0, 0.2), (2.2, 1.6), 38, (0.86, 0.93, 1.0))
    lamp = panel((0.05, -0.15, 1.45), (0, 0.05, 0), (0.28, 0.28), 0, (1.0, 0.68, 0.36))
    if tall:
        camera((0.05, -2.9, 0.62), (0.05, 0, 0.42), 88, (0, -0.03, 0.2), 5.6)
    else:
        camera((0.03, -2.9, 0.62), (0.03, 0, 0.36), 64, (0, -0.03, 0.2), 5.6)
    del holder

    def sway(t):
        """Lá đung đưa, khép vòng sau một lượt."""
        for i, p in enumerate(plants):
            a = t * 2 * math.pi
            p.rotation_euler.x = 0.05 * math.sin(a + i)
            p.rotation_euler.y = 0.045 * math.sin(a * 2 + i * 2) + 0.03 * math.cos(a)

    def morning(t=0.0):
        def go():
            sway(t)
            light.data.energy = 9
            back.inputs["Strength"].default_value = 1.5
            fill.data.energy = 90
            lamp.data.energy = 0

        return go

    def dusk():
        light.data.energy = 0
        back.inputs["Strength"].default_value = 0.07
        fill.data.energy = 9
        fill.data.color = (0.35, 0.5, 1.0)
        lamp.data.energy = 30

    del scene
    return {"-sang": morning(), "-toi": dusk}


def counter_tall(samples):
    return counter(samples, True)


def trade(samples, wall, tint, sat=1.0, bright=1.0, top="wood_table_001", back_power=1.3, depth=0.75, wood=None):
    reset(1200, 1350, samples, 0.5)
    wall_and_top(wall, tint, top, depth, 1.0, sat, bright, wood)
    direction = (0.7, 0.75, -0.72)
    sun(direction, 8, (1.0, 0.88, 0.7), 1.0)
    gobo((0.0, 0.2, 0.22), direction, [(-0.75, -0.9, 0.9, 0.4), (0.7, -1.0, 1.0, 2.2)])
    ambience("photo_studio_loft_hall", back_power, 2.2)
    panel((-1.3, -2.0, 1.4), (0, 0, 0.1), (1.6, 1.2), 42, (0.9, 0.95, 1.0))


def grocery(samples):
    trade(samples, "painted_plaster_wall", "#f3b52c", 1.0, 1.55)
    scanned("plastic_crate_02", (-0.17, 0.1, 0), math.radians(6), tint="#e2352b")
    pile([("food_apple_01", None, 0.95), ("food_apple_01", None, 0.9), ("food_pears_asian_01", ["_a"], 0.95)], (-0.17, 0.1, 0.03), (0.45, 0.36), 48, 0.043, math.radians(6))
    scanned("wicker_basket_01", (0.27, -0.05, 0), math.radians(-14), 0.95)
    pile([("food_lime_01", None, 1), ("food_lime_01", None, 0.95), ("lemon", None, 0.95)], (0.27, -0.05, 0.015), (0.29, 0.22), 26, 0.03, math.radians(-14))
    pile([("yellow_onion", None, 1)], (-0.2, -0.24, 0), (0.2, 0.09), 3, 0.036)
    for x, turn, part in [(0.3, 0.1, "milk"), (0.4, -0.2, "milk"), (0.22, 0.2, "tomatoes")]:
        scanned("long_life_food", (x, 0.22, 0), turn, 1.0, parts=[part])
    camera((0.1, -1.75, 0.72), (0.05, 0.03, 0.17), 62, (0.02, -0.05, 0.14), 4)
    return {"": lambda: None}


def noodle(samples):
    trade(samples, "painted_plaster_wall", "#2f9c8c", 1.0, 1.5)
    noodles((0, -0.06, 0), 1)
    scanned("wooden_cutting_board", (0.25, 0.08, 0), math.radians(28), 0.8)
    for i, (x, y) in enumerate([(0.2, 0.05), (0.255, 0.02)]):
        scanned("food_lime_01", (x, y, 0.028), i * 2.0, 0.95, tilt=(0.4, 0.3 * i))
    scanned("yellow_onion", (0.33, 0.1, 0.028), 0.7)
    scanned("food_ginger_01", (-0.24, 0.13, 0.03), 0.9, 0.42, tilt=(1.45, 0))
    chopsticks((0.13, -0.19, 0), math.radians(17))
    iced((-0.2, 0.0, 0))
    camera((0.03, -0.78, 0.47), (0.015, -0.015, 0.055), 58, (0, -0.1, 0.08), 5)
    return {"": lambda: None}


def cafe(samples):
    trade(samples, "painted_plaster_wall", "#e8dcc4", 0.6, 1.6)
    phin((-0.03, -0.08, 0))
    iced((0.105, 0.03, 0))
    scanned("wooden_cutting_board", (-0.2, 0.09, 0), math.radians(-24), 0.62)
    scanned("croissant", (-0.21, 0.08, 0.024), 0.5, 0.75)
    scanned("potted_plant_04", (0.24, 0.17, 0), 0.4, 0.95)
    camera((0.02, -0.92, 0.27), (0.0, 0, 0.098), 66, (-0.03, -0.1, 0.09), 4)
    return {"": lambda: None}


def fashion(samples):
    trade(samples, "painted_plaster_wall", "#7fb3d6", 1.0, 1.5)
    y = 0
    for k, (tex, color) in enumerate([("denim_fabric", "#ffffff"), ("cotton_jersey", "#f2efe8"), ("knitted_fleece", "#1f7a6c"), ("cotton_jersey", "#d9472f"), ("rough_linen", "#e9c46a"), ("cotton_jersey", "#f4f1ea")]):
        folded((-0.1, 0.05, y), tex, color, math.radians(8 + (k % 3) * 2.4 - 2), scale=3 if tex == "denim_fabric" else 4.5)
        y += 0.0275
    folded((0.17, -0.13, 0), "cotton_jersey", "#28356e", math.radians(-14), scale=4.5)
    bag((0.23, 0.17, 0), math.radians(-10), (0.24, 0.12, 0.3))
    scanned("round_spectacles", (-0.1, -0.02, y + 0.003), 0.3, 1.0)
    camera((0.12, -1.35, 0.55), (0.035, 0.02, 0.135), 58, (-0.05, -0.1, 0.13), 4)
    return {"": lambda: None}


def cosmetics(samples):
    trade(samples, "painted_plaster_wall", "#f0a6ad", 1.0, 1.55, "terrazzo_tiles")
    pump((-0.09, 0.04, 0), "#f3ece0", 0.16, 0.031)
    pump((0.0, 0.1, 0), "#c9675a", 0.13, 0.028)
    dropper((0.02, -0.05, 0))
    dropper((0.085, 0.0, 0), "#1d4f45", 0.085, 0.021)
    jar((-0.055, -0.09, 0))
    jar((0.13, -0.09, 0), "#1f6e62", "#d8d9dc", 0.029, 0.036)
    folded((-0.24, 0.1, 0), "terry_cloth", "#f6f1e7", math.radians(12), (0.19, 0.2), 0.032, 6)
    folded((-0.24, 0.1, 0.034), "terry_cloth", "#e9b9a8", math.radians(9), (0.19, 0.2), 0.032, 6)
    scanned("potted_plant_04", (0.21, 0.15, 0), 1.0, 0.95)
    camera((0.05, -0.95, 0.34), (0.0, 0, 0.082), 62, (0.0, -0.05, 0.07), 4.5)
    return {"": lambda: None}


def salon(samples):
    reset(1200, 1350, samples, 0.5)
    wall = scan("painted_plaster_wall", 0.5, "#8fc3a3", 0.9, 1.0, 1.0, 1.5)
    l, r, _, hi = SPAN or (-4.5, 4.5, 0, 5)
    block((r - l, 0.1, hi), ((l + r) / 2, 1.25, 0), wall, 0, name="wall")
    block((r - l, 5.2 if SPAN else 9, 0.05), ((l + r) / 2, -1.4 if SPAN else -2, -0.05), scan("terrazzo_tiles", 0.7), 0, name="top")
    block((r - l, 0.02, 0.1), ((l + r) / 2, 1.19, 0), plain("skirt", "#f0ede6", 0.4), 0.004)
    scanned("BarberShopChair_01", (0.05, 0.1, 0), math.radians(28))
    scanned("pachira_aquatica_01", (0.98, 0.72, 0.0), 0.3, 0.92, parts=["_a"])
    # Gương và kệ.
    block((0.74, 0.03, 1.15), (-0.72, 1.185, 0.92), plain("oak", "#8a5a34", 0.45), 0.012)
    block((0.68, 0.01, 1.09), (-0.72, 1.166, 0.95), plain("mirror", "#f4f7f8", 0.02, 1.0), 0.002)
    block((0.95, 0.24, 0.035), (-0.72, 1.08, 0.8), plain("oak", "#8a5a34", 0.45), 0.006)
    pump((-0.95, 1.05, 0.835), "#efe9df", 0.17, 0.032)
    pump((-0.86, 1.07, 0.835), "#1f6e62", 0.15, 0.03)
    dropper((-0.76, 1.03, 0.835), "#6b2f0c", 0.09, 0.022)
    direction = (0.62, 0.72, -0.62)
    sun(direction, 8, (1.0, 0.88, 0.7), 1.0)
    gobo((0.15, 0.7, 0.75), direction, [(-0.8, -0.9, 0.9, 0.4)])
    ambience("photo_studio_loft_hall", 1.2, 2.2)
    panel((-2.6, -2.8, 2.4), (0, 0.3, 0.7), (2.4, 2.0), 150, (0.9, 0.95, 1.0))
    camera((0.0, -4.4, 1.35), (-0.05, 0.4, 0.86), 66, (0.05, 0, 0.8), 4)
    return {"": lambda: None}


def channels(samples):
    """Góc gói hàng: gói gửi đi, túi mang về, ly cà phê đặt qua app; máy in bill đứng giữa."""
    reset(1800, 1350, samples, 0.5)
    wall_and_top("painted_plaster_wall", "#4658cf", "wood_table_001", 0.75, 1.0, 1.0, 1.75)
    direction = (0.7, 0.75, -0.72)
    sun(direction, 8, (1.0, 0.88, 0.7), 1.0)
    gobo((0.0, 0.2, 0.3), direction, [(-0.75, -0.9, 0.9, 0.4), (0.7, -1.0, 1.0, 2.2)])
    ambience("photo_studio_loft_hall", 1.3, 2.2)
    panel((-1.3, -2.0, 1.4), (0, 0, 0.1), (1.6, 1.2), 42, (0.9, 0.95, 1.0))
    printer((0, -0.06, 0), math.radians(-5), long=0.36, scale=1.3)
    scanned("cardboard_box_01", (-0.36, 0.12, 0), math.radians(97), 0.66)
    scanned("cardboard_box_01", (-0.35, 0.12, 0.208), math.radians(80), 0.4)
    folded((-0.24, -0.17, 0), "cotton_jersey", "#d9472f", math.radians(-8), (0.2, 0.17), 0.026, 4.5)
    bag((0.27, 0.12, 0), math.radians(-12), (0.21, 0.12, 0.26))
    iced((0.2, -0.13, 0))
    iced((0.285, -0.09, 0))
    pump((0.4, -0.02, 0), "#f3ece0", 0.15, 0.029)
    dropper((0.44, -0.1, 0))
    camera((0.05, -1.9, 0.62), (0.01, 0, 0.235), 68, (0, -0.1, 0.2), 5)
    return {"": lambda: None}


ALL = {
    "channels": channels,
    **{f.__name__: f for f in (grocery, noodle, cafe, fashion, cosmetics, salon)},
    "counter": counter, "counter-tall": counter_tall}
