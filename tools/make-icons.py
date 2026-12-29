# Makes the app icons: the plane over the sea. A stand-in until Gene picks an icon.
#   python3 tools/make-icons.py <folder>   (where play-test.mjs's "screens" part saved hero.png and bg-title.png)
import pathlib
import sys

from PIL import Image

src = pathlib.Path(sys.argv[1])
hero = Image.open(src / "hero.png").convert("RGBA")
sea = Image.open(src / "bg-title.png").convert("RGBA").crop((300, 1150, 800, 1650))


def icon(size, margin):
    img = sea.resize((size, size), Image.LANCZOS)
    fit = (size - 2 * margin) / max(hero.size)
    s = hero.resize((round(hero.width * fit), round(hero.height * fit)), Image.LANCZOS)
    shade = Image.new("RGBA", s.size, (4, 18, 31, 0))
    shade.putalpha(s.getchannel("A").point(lambda a: a * 0.3))
    at = ((size - s.width) // 2, (size - s.height) // 2)
    img.alpha_composite(shade, (at[0] + size // 16, at[1] + size // 11))
    img.alpha_composite(s, at)
    return img


icon(512, 56).save("icons/icon-512.png")
icon(192, 20).save("icons/icon-192.png")
icon(512, 110).save("icons/icon-maskable-512.png")  # Android crops these to a circle
print("icons written")
