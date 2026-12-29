# Retouches the closing photo: moves the lit window up one floor, clear of the
# clock, and turns off a second light. Usage: one-light.py in.png out.png
import sys
from PIL import Image, ImageDraw, ImageFilter
im = Image.open(sys.argv[1]).convert("RGB")
low, high = (647, 332, 745, 450), (647, 206, 745, 324)
size = (98, 118)
mask = Image.new("L", size, 0)
ImageDraw.Draw(mask).rectangle((7, 7, size[0] - 8, size[1] - 8), fill=255)
mask = mask.filter(ImageFilter.GaussianBlur(3))
lit, dark = im.crop(low), im.crop(high)
im.paste(lit, high[:2], mask)
im.paste(dark, low[:2], mask)
im.paste(im.crop((177, 283, 193, 312)).resize((20, 29)), (198, 283))
im.resize((2016, 1152), Image.LANCZOS).save(sys.argv[2])
