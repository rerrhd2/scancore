import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

WIDTH = 960
HEIGHT = 540
FRAMES = 96
FRAME_MS = 80
OUTPUT = Path(__file__).resolve().parent.parent / 'public' / 'assets' / 'backgrounds'


def create_frame(index):
    angle = math.tau * index / FRAMES
    width, height = WIDTH * 2, HEIGHT * 2
    y, x = np.mgrid[0:height, 0:width].astype(np.float32)
    glow = np.exp(-(((x / width - .55) / .6) ** 2 + ((y / height - .65) / .8) ** 2) * 3)
    background = np.full((height, width, 3), (3, 8, 22), dtype=np.float32)
    background += glow[..., None] * np.array((3, 12, 32))
    frame = Image.fromarray(background.astype(np.uint8))
    polygons = []

    ribbons = [
        (-2.0, 1.25, .25, -.15, 1.04, 1.0, .1, .65),
        (1.2, 4.05, -.25, .15, 1.4, .65, .5, -.4),
        (-.25, 2.8, .15, .25, 1.0, .5, .7, .5),
    ]

    for layer, (start, end, center_x, center_y, scale_x, scale_y, depth, curl) in enumerate(ribbons):
        turn, distance = np.meshgrid(np.linspace(start, end, 520), np.linspace(0, 1, 60), indexing='ij')
        twist = turn + curl * distance ** 1.3 + .025 * math.sin(angle) * distance
        radius = .025 + distance * (1.45 + .2 * np.cos(turn * 2) + .035 * math.sin(angle))
        fold = .045 * np.sin(turn * 17 + .45 * math.sin(angle)) * np.sin(distance * math.pi / 2)
        x = center_x + radius * np.cos(twist) * scale_x
        y = center_y + radius * np.sin(twist) * scale_y
        z = depth + .4 * np.sin(twist * 1.3 + layer) * distance + fold
        z += .3 * distance ** 5 + .015 * math.cos(angle + layer) * distance
        y, z = .94 * y - .34 * z, .34 * y + .94 * z
        z += layer * 3

        points = np.stack((x, y, z), axis=-1)
        direction_x, direction_y = np.gradient(points, axis=(0, 1))
        normal = np.cross(direction_x, direction_y)
        normal /= np.linalg.norm(normal, axis=-1, keepdims=True)
        normal *= np.where(normal[..., 2:] < 0, -1, 1)
        light = np.array((-.6 + .04 * math.cos(angle), -.4, .8))
        light /= np.linalg.norm(light)
        diffuse = np.maximum(np.sum(normal * light, axis=-1), 0)
        reflection = light + np.array((0, 0, 1))
        reflection /= np.linalg.norm(reflection)
        shine = np.maximum(np.sum(normal * reflection, axis=-1), 0) ** 40
        color = np.full_like(points, (2, 5, 20))
        color += (diffuse ** 2)[..., None] * np.array((4, 75, 195))
        color += shine[..., None] * np.array((18, 65, 150))
        color *= .25 + .75 * distance[..., None] ** .25

        screen = np.stack((width * .53 + x * width * .2, height * .7 + y * width * .2), axis=-1)
        corners = np.stack((screen[:-1, :-1], screen[1:, :-1], screen[1:, 1:], screen[:-1, 1:]), axis=-2)
        colors = (color[:-1, :-1] + color[1:, :-1] + color[1:, 1:] + color[:-1, 1:]) / 4
        depths = z[:-1, :-1] + z[1:, :-1] + z[1:, 1:] + z[:-1, 1:]
        corners = corners.reshape(-1, 8).tolist()
        colors = np.clip(colors, 0, 255).astype(np.uint8).reshape(-1, 3).tolist()
        polygons.extend(zip(depths.reshape(-1).tolist(), corners, colors))

    draw = ImageDraw.Draw(frame)
    for _, polygon, color in sorted(polygons, key=lambda item: item[0]):
        draw.polygon(polygon, fill=tuple(color))

    frame = frame.filter(ImageFilter.GaussianBlur(.4))
    return frame.resize((WIDTH, HEIGHT), Image.Resampling.LANCZOS)


def main():
    frames = []
    for index in range(FRAMES):
        frames.append(create_frame(index))
        if (index + 1) % 12 == 0:
            print(f'{index + 1}/{FRAMES}', flush=True)

    palette_image = Image.new('RGB', (WIDTH * 8, HEIGHT))
    for index in range(8):
        palette_image.paste(frames[index * FRAMES // 8], (WIDTH * index, 0))

    palette = palette_image.quantize(colors=256)
    frames[0].save(OUTPUT / 'background.png')
    animation = []

    for frame in frames:
        animation.append(frame.quantize(palette=palette, dither=Image.Dither.NONE))

    path = OUTPUT / 'background.gif'
    animation[0].save(
        path,
        save_all=True,
        append_images=animation[1:],
        duration=FRAME_MS,
        loop=0,
        optimize=True,
        disposal=1,
    )
    print(f'{path.name}: {WIDTH}x{HEIGHT}, {FRAMES} frames, {path.stat().st_size / 1024 / 1024:.2f} MB')


if __name__ == '__main__':
    main()
