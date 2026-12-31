"""
Các cảnh chụp: phòng chụp sản phẩm, mỗi nghề một phông cùng tông với bục đá, đồng, kính.
Mỗi hàm dựng cảnh rồi trả về các tấm cần chụp: tên -> việc phải làm trước khi bấm máy.
Tấm "" (hay "-sang") là đủ đèn; tấm "-toi" chỉ còn đèn viền, để trang cho đèn bật dần.
"""
import math

import bpy
from goods import bag, chopsticks, iced, noodles, phin, printer
from kit import ambience, block, camera, panel, pile, plain, reset, scanned, sun
from luxe import (
    ball, bean_fill, beans, brass, canister, chrome, citrus, comb, cream, disc, dryer, flask, fluted, handbag, knit,
    lacquer, lipstick, lotion, marble, matte, mirror, parcel, pedestal, perfume, plaster, register, serum,
    shears, slab, spoon, sweater,
)
from mathutils import Vector

#: Mép trái, mép phải, chân, đỉnh tường. Mọi tiệm cùng cỡ, bake.py và trang web đọc từ đây.
SPAN = (-1.9, 1.9, 0.0, 2.3)
#: Mặt tường và mép trước sàn.
WALL, FRONT = 0.85, -1.5
EYE, LOOK = (0, -2.65, 0.6), (0, 0, 0.215)


def gobo(origin, direction, tall=1.15, wide=0.5, bars=2, leaves=()):
    """Cửa sổ cao và cành lá đặt trên đường đi của nắng."""
    d = Vector(direction).normalized()
    holder = bpy.data.objects.new("gobo", None)
    bpy.context.collection.objects.link(holder)
    dark, big = matte("#20332d", 0.8), 4.0
    parts = [
        block((big, 0.03, big), (-(wide + big / 2), 0, -big / 2), dark, 0),
        block((big, 0.03, big), (wide + big / 2, 0, -big / 2), dark, 0),
        block((big * 3, 0.03, big), (0, 0, tall / 2), dark, 0),
        block((big * 3, 0.03, big), (0, 0, -tall / 2 - big), dark, 0),
    ]
    for k in range(bars):
        x = -wide + 2 * wide * (k + 1) / (bars + 1)
        parts.append(block((0.035, 0.03, tall), (x, 0, -tall / 2), dark, 0))
    for x, z, scale, turn in leaves:
        plant = scanned("potted_plant_01", (0, 0, 0), turn, scale, parts=["leaves", "stem"])
        plant.parent = holder
        plant.location = (x, -0.45, z)
        parts += list(plant.children)
    for o in parts:
        if not o.parent:
            o.parent = holder
        o.visible_camera = o.visible_glossy = o.visible_transmission = False
    holder.location = Vector(origin) - d * 2.4
    holder.rotation_euler = d.to_track_quat("Y", "Z").to_euler()
    return holder


def studio(size, lens, samples, wall, floor=None, shine=0.3, sunlight=6.0, air=0.75, aim=(0.1, 0.5, 0.5), window=(1.15, 0.5, 2), leaves=((-0.45, -0.8, 0.8, 0.4),), exposure=0.1, warm=(1.0, 0.9, 0.76), eye=EYE, look=LOOK):
    """Dựng phông, sàn, đèn, máy quay. Trả về hai cách bật đèn: đủ sáng và chỉ đèn viền."""
    reset(*size, samples, exposure)
    l, r, lo, hi = SPAN
    w = block((r - l, 0.1, hi - lo), ((l + r) / 2, WALL + 0.05, lo), plaster(wall), 0, name="wall")
    for f in w.data.polygons:
        f.use_smooth = False
    w.modifiers.clear()
    stone = plaster(floor or wall, shine, 0.25)
    block((r - l, WALL - FRONT, 0.05), ((l + r) / 2, (WALL + FRONT) / 2, -0.05), stone, 0, name="top")
    direction = (0.66, 0.74, -0.6)
    key = sun(direction, sunlight, warm, 1.3)
    gobo(aim, direction, *window, leaves)
    back = ambience("photo_studio_loft_hall", air, wall, 2.2)
    soft = panel((-1.7, -1.7, 1.7), (0, 0, 0.2), (1.5, 1.5), 34, (0.95, 0.97, 1.0))
    soft.visible_glossy = False
    # Hai dải đèn hẹp phía sau hai bên: viền sáng dọc mép kính và kim loại.
    rims = [panel((-1.15, 0.55, 0.8), (0, 0, 0.22), (0.14, 1.2), 11, (1, 0.95, 0.88)), panel((1.2, 0.5, 0.75), (0, 0, 0.22), (0.14, 1.2), 13, (0.9, 0.95, 1))]
    for p in rims:
        p.visible_camera = False
    camera(eye, look, lens)

    def lit():
        key.data.energy, soft.data.energy, back.inputs["Strength"].default_value = sunlight, 34, air
        for p, e in zip(rims, (11, 13)):
            p.data.energy = e

    def dim():
        key.data.energy, soft.data.energy, back.inputs["Strength"].default_value = 0, 0.12, 0.012
        for p, e in zip(rims, (3.2, 4.2)):
            p.data.energy = e

    return lit, dim


def trade(samples, wall, **more):
    lit, dim = studio((1200, 1350), 120, samples, wall, **more)
    return {"": lit, "-toi": dim}


def counter(samples, tall=False):
    """Quầy của mọi nghề: máy tính tiền ở giữa, quanh nó mỗi nghề một món."""
    lit, dim = studio((1080, 1680) if tall else (2000, 1200), 88 if tall else 58, samples, "#a3aef4", sunlight=5.4, warm=(1.0, 0.96, 0.9), aim=(0.15, 0.6, 0.55))
    white, stone = marble("#f3f2f4", "#9a9cb4"), marble("#c9cff2", "#7f88c9", 4.0)
    slab((0, 0.02, 0), (0.62, 0.36, 0.06), white)
    register((-0.045, 0.0, 0.06), math.radians(4))
    printer((0.215, -0.02, 0.06), math.radians(-12), long=0.17, dark=False, scale=0.86)

    # Thời trang, cà phê bên trái; mỹ phẩm, trái cây, gói hàng bên phải.
    slab((-0.52, 0.17, 0), (0.33, 0.3, 0.15), stone)
    for k, c in enumerate(["#4a56c4", "#f0ecf2", "#a9b2ea"]):
        sweater((-0.52, 0.16, 0.15 + k * 0.0365), c, math.radians(7 - k * 4), (0.24, 0.24), seed=k * 3.0)
    disc((-0.435, -0.13, 0), 0.075, 0.035, white)
    phin((-0.435, -0.13, 0.035))
    ball((-0.285, -0.21, 0), 0.026, chrome())
    fluted((0.475, 0.16, 0), 0.105, 0.13, stone)
    perfume((0.45, 0.13, 0.138), "#aab4f6", turn=0.2)
    serum((0.525, 0.175, 0.138), "#c9d0fb")
    parcel((0.72, 0.2, 0), (0.2, 0.19, 0.17), math.radians(-14), "#f1eff3")
    parcel((0.71, 0.19, 0.171), (0.13, 0.12, 0.08), math.radians(9), "#cdd3f4")
    pedestal((0.455, -0.13, 0), 0.085, 0.05, white)
    pile([(citrus("lemon"), None, 0.85), (citrus("orange"), None, 0.75), ("food_lime_01", None, 0.85)], (0.455, -0.13, 0.051), (0.14, 0.13), 7, 0.0262)
    handbag((-0.74, 0.02, 0), "#2b35a3", math.radians(16), (0.21, 0.08, 0.15))
    lamp = panel((0.05, -0.3, 0.72), (0, 0.02, 0.05), (0.7, 0.12), 0, (1.0, 0.72, 0.42))
    glow = panel((-0.7, 0.55, 0.05), (-0.6, 0.85, 0.4), (0.3, 0.1), 0, (1.0, 0.66, 0.36))

    def night():
        dim()
        lamp.data.energy, glow.data.energy = 3.2, 0.7

    return {"-sang": lit, "-toi": dim, "-dem": night}


def counter_tall(samples):
    return counter(samples, True)


def grocery(samples):
    shots = trade(samples, "#f1c232", sunlight=5.4)
    stone, cream_ = marble("#f6e6c4", "#c9974a", 4.0), marble("#f7efdc", "#c2a566")
    disc((0, 0.02, 0), 0.23, 0.05, stone)
    pedestal((0, 0.0, 0.05), 0.135, 0.085, cream_)
    pile([("food_apple_01", None, 0.84), (citrus("lemon"), None, 1.08), ("food_lime_01", None, 1.05), (citrus("orange"), None, 1.0)], (0, 0.0, 0.1365), (0.225, 0.2), 17, 0.0345)
    fluted((-0.24, 0.13, 0), 0.075, 0.09, cream_)
    flask((-0.24, 0.13, 0.098), "#d99a1c", 0.225, 0.03)
    slab((0.25, 0.12, 0), (0.17, 0.15, 0.075), stone)
    canister((0.225, 0.12, 0.075), bean_fill("#8b4a1c"), 0.037, 0.1)
    flask((0.3, 0.13, 0.075), "#fbf6ea", 0.17, 0.026, 0.62, True, clear=False)
    fruit = citrus("lemon")(1.05)
    fruit.location, fruit.rotation_euler.z = (0.17, -0.17, 0.0325), 0.9
    scanned("food_lime_01", (0.235, -0.13, 0), 1.9, 1.0, tilt=(0.4, 0.1))
    scanned("food_apple_01", (-0.2, -0.13, 0), 1.2, 0.86)
    slab((-0.44, 0.2, 0), (0.17, 0.17, 0.19), stone)
    parcel((-0.44, 0.2, 0.19), (0.13, 0.12, 0.09), math.radians(12), "#f7eccb", "#b9791a")
    fluted((0.47, 0.22, 0), 0.085, 0.16, cream_)
    flask((0.47, 0.22, 0.168), "#7a2d10", 0.2, 0.027)
    return shots


def noodle(samples):
    shots = trade(samples, "#a5281d", sunlight=6.4, air=0.7, exposure=0.15, warm=(1.0, 0.86, 0.68), eye=(0, -2.48, 0.95), look=(0, 0, 0.17))
    dark, gold = marble("#2a1414", "#b98a52", 4.5, 0.1), brass()
    disc((0, 0, 0), 0.215, 0.045, dark)
    disc((0, 0, 0.045), 0.15, 0.007, gold, 0.002)
    noodles((0, 0, 0.052), 1.32)
    slab((0.275, 0.05, 0), (0.16, 0.22, 0.03), dark, 0.004, 0.0)
    disc((0.262, 0.09, 0.03), 0.047, 0.005, lacquer("#f3ede2", 0.1), 0.002)
    for i, (x, y) in enumerate([(0.247, 0.085), (0.284, 0.105)]):
        scanned("food_lime_01", (x, y, 0.035), i * 2.2, 0.72, tilt=(0.4, 0.3 * i))
    spoon((0.215, -0.02, 0.03), -0.35)
    chopsticks((0.327, 0.045, 0.034), math.radians(84), 0.2, 0.0, gold)
    fluted((-0.26, 0.1, 0), 0.07, 0.07, dark, 36)
    iced((-0.26, 0.1, 0.078))
    disc((-0.47, 0.2, 0), 0.1, 0.16, dark)
    flask((-0.47, 0.2, 0.16), "#8a2a08", 0.2, 0.028)
    slab((0.48, 0.21, 0), (0.18, 0.18, 0.13), dark)
    pile([("food_lime_01", None, 1.0)], (0.48, 0.21, 0.13), (0.14, 0.13), 6, 0.029)
    return shots


def cafe(samples):
    shots = trade(samples, "#c99a6c", sunlight=5.6)
    stone, dark = marble("#efe0cd", "#a87a52", 4.0), marble("#4a2d1e", "#c79d74", 4.5, 0.12)
    disc((0, 0.0, 0), 0.19, 0.06, stone)
    disc((0, 0.0, 0.06), 0.105, 0.012, dark, 0.003)
    phin((0, 0.0, 0.072), True, 1.5)
    beans((0.02, -0.2, 0), (0.16, 0.05), 46)
    beans((-0.02, -0.09, 0.06), (0.09, 0.02), 9)
    fluted((0.235, 0.09, 0), 0.072, 0.075, stone)
    iced((0.235, 0.09, 0.083), 1.12)
    slab((-0.25, 0.1, 0), (0.19, 0.17, 0.05), dark)
    disc((-0.25, 0.09, 0.05), 0.075, 0.006, lacquer("#f4ece0", 0.1), 0.002)
    scanned("croissant", (-0.25, 0.09, 0.056), 0.5, 0.74)
    disc((0.45, 0.2, 0), 0.095, 0.12, dark)
    canister((0.45, 0.2, 0.12), bean_fill(), 0.045, 0.125)
    slab((-0.47, 0.22, 0), (0.17, 0.17, 0.17), stone)
    ball((-0.47, 0.21, 0.17), 0.05, brass())
    return shots


def fashion(samples):
    shots = trade(samples, "#7d9fd0", sunlight=5.6, warm=(1.0, 0.95, 0.88))
    white, blue = marble("#eef1f6", "#8d9ab5"), marble("#a9bddb", "#6d86ae", 4.0)
    slab((0, 0.04, 0), (0.36, 0.28, 0.1), white)
    handbag((-0.015, 0.03, 0.1), "#1f3f86", math.radians(-10), (0.25, 0.09, 0.175))
    ball((0.215, -0.14, 0), 0.024, brass())
    slab((-0.29, 0.13, 0), (0.24, 0.24, 0.05), blue)
    for k, c in enumerate(["#f3efe8", "#2f4f94", "#c9d6ea"]):
        sweater((-0.29, 0.12, 0.05 + k * 0.0365), c, math.radians(9 - k * 5), (0.21, 0.21), seed=k * 2.7)
    shades = scanned("round_spectacles", (-0.285, 0.09, 0.165), 0.2, 0.95)
    # Tròng râm đặc: tròng trong suốt của bản quét khi nướng ra hai đĩa đen phẳng.
    tinted = plain("shade", "#2a3350", 0.08, Coat_Weight=1.0, Coat_Roughness=0.02)
    for part in shades.children:
        part.data = part.data.copy()
        part.data.materials[1] = tinted
    disc((0.29, 0.13, 0), 0.085, 0.075, blue)
    perfume((0.29, 0.12, 0.075), "#dd9a45", (0.07, 0.034, 0.088), -0.25)
    bag((0.5, 0.24, 0), math.radians(-14), (0.22, 0.11, 0.29), "#f4f2ee", "#1f3f86")
    slab((-0.53, 0.26, 0), (0.16, 0.18, 0.2), white)
    ball((-0.53, 0.25, 0.2), 0.045, chrome())
    return shots


def cosmetics(samples):
    shots = trade(samples, "#eeb4ae", sunlight=5.2, air=0.85)
    pink, white = marble("#f3cfc8", "#c98a84", 4.2), marble("#fbf3f0", "#d5a9a2")
    disc((0, 0.03, 0), 0.2, 0.045, pink)
    disc((0, 0.04, 0.045), 0.125, 0.045, white)
    perfume((0, 0.03, 0.09), "#f0927f", (0.098, 0.044, 0.118), 0.12)
    serum((-0.135, -0.05, 0.045), "#f7b7a2", 0.092, 0.02)
    cream((0.125, -0.06, 0.045), "#fdf1ec", 0.036, 0.042)
    lipstick((0.045, -0.13, 0.045), "#b1202b")
    fluted((-0.265, 0.11, 0), 0.075, 0.09, white)
    lotion((-0.265, 0.1, 0.098), "#f7e9e3", 0.15, 0.028, math.radians(-150))
    slab((0.27, 0.12, 0), (0.17, 0.17, 0.07), pink)
    lotion((0.255, 0.13, 0.07), "#d98274", 0.125, 0.026, math.radians(-40), True)
    cream((0.315, 0.09, 0.07), "#f2a99b", 0.027, 0.034)
    ball((0.2, -0.17, 0), 0.02, brass())
    ball((-0.22, -0.13, 0), 0.03, matte("#fbeeea", 0.2))
    disc((-0.48, 0.24, 0), 0.095, 0.19, pink)
    ball((-0.48, 0.23, 0.19), 0.055, matte("#f9e6e1", 0.25))
    slab((0.49, 0.24, 0), (0.17, 0.17, 0.15), white)
    serum((0.47, 0.22, 0.15), "#ec9c88", 0.085, 0.019)
    cream((0.525, 0.24, 0.15), "#fdf1ec", 0.03, 0.036)
    return shots


def salon(samples):
    shots = trade(samples, "#2f6650", sunlight=7.2, air=0.8, exposure=0.25)
    green, white = marble("#2d5a49", "#b7c9b0", 4.2, 0.1), marble("#eef1ea", "#93a595")
    disc((0, 0.03, 0), 0.19, 0.05, green)
    disc((0, 0.03, 0.05), 0.11, 0.01, brass(), 0.002)
    dryer((0, 0.03, 0.06), math.radians(-52), "#efece6")
    slab((-0.255, 0.1, 0), (0.18, 0.18, 0.06), white)
    lotion((-0.285, 0.11, 0.06), "#17352a", 0.165, 0.029, math.radians(-150), True)
    lotion((-0.215, 0.09, 0.06), "#f1ede4", 0.12, 0.025, math.radians(-120))
    mirror((0.27, 0.16, 0), 0.115, math.radians(-16))
    slab((0.06, -0.2, 0), (0.3, 0.12, 0.014), white, 0.003, 0.0)
    shears((0.06, -0.185, 0.014), math.radians(-14))
    comb((0.075, -0.228, 0.014), math.radians(4))
    fluted((-0.47, 0.22, 0), 0.08, 0.17, green)
    serum((-0.47, 0.21, 0.178), "#d9a13c", 0.09, 0.02, matte("#16181a", 0.4))
    disc((0.5, 0.26, 0), 0.09, 0.12, white)
    for k, c in enumerate(["#f3f0e8", "#5f8f79", "#f3f0e8"]):
        sweater((0.5, 0.25, 0.12 + k * 0.027), c, math.radians(6 - 4 * k), (0.13, 0.13), 3, 0.0085, k * 1.7, 9.0)
    return shots


def channels(samples):
    """Góc gửi hàng: máy in ở giữa, quanh nó là gói gửi đi, túi mang về, ly đặt qua app."""
    lit, _ = studio((1800, 1350), 82, samples, "#4a58cc", sunlight=6.0, air=0.9)
    white, blue = marble("#f3f2f6", "#a3a8cf"), marble("#5563cf", "#a9b1f2", 4.0)
    disc((0, 0, 0), 0.19, 0.05, white)
    printer((0, 0.0, 0.05), math.radians(-6), long=0.27, dark=False, scale=1.12)
    parcel((-0.31, 0.12, 0), (0.23, 0.2, 0.17), math.radians(12), "#f2f0f4")
    parcel((-0.32, 0.12, 0.172), (0.15, 0.13, 0.085), math.radians(-7), "#c9d0f6")
    slab((0.3, 0.12, 0), (0.24, 0.2, 0.05), blue)
    bag((0.31, 0.14, 0.05), math.radians(-12), (0.19, 0.1, 0.23), "#f4f2f0", "#323dd1")
    iced((0.215, -0.1, 0), 1.05)
    disc((-0.2, -0.13, 0), 0.055, 0.03, blue)
    perfume((-0.2, -0.13, 0.03), "#b9c1fa", (0.054, 0.028, 0.066), 0.3)
    return {"": lit}


ALL = {
    "counter": counter, "counter-tall": counter_tall,
    **{f.__name__: f for f in (grocery, noodle, cafe, fashion, cosmetics, salon, channels)},
}
