from PIL import Image, ImageDraw
from pathlib import Path
source = Image.open(Path(__file__).with_name('valet-source.png')).convert('RGBA')
out = Image.new('RGBA', (180 * 4, 218 * 3))
for row in range(3):
    for col in range(4):
        cx = 168 + 336 * col
        top = 252 * row
        # Outline of the figure, excluding the painted background and cast shadow.
        left_hand = [140, 161, 145, 158][col]
        right_hand = [139, 151, 162, 153][col]
        if row == 1: left_hand, right_hand = [156, 139, 158, 151][col], [151, 162, 139, 160][col]
        if row == 2: left_hand, right_hand = [158, 143, 157, 150][col], [144, 160, 143, 158][col]
        points = [(0,28),(-14,31),(-23,40),(-27,51),(-48,57),(-62,69),
          (-70,88),(-75,108),(-75,left_hand-12),(-70,left_hand-2),
          (-60,left_hand),(-54,left_hand-8),(-51,111),(-43,126),
          (-40,143),(-32,157),(-29,174),(-22,184),(-13,184),(-7,170),
          (-3,162),(2,182),(5,200),(9,218),(18,228),(28,226),(33,214),
          (33,197),(38,177),(41,158),(44,140),(44,126),(51,111),
          (56,right_hand-10),(61,right_hand-1),(70,right_hand),(76,right_hand-9),
          (75,109),(69,88),(62,71),(48,58),(27,51),(23,40),(13,31)]
        if col % 2:
            points = [(x, y) if y < 165 else (-x, y) for x,y in points]
        mask = Image.new('L', source.size)
        ImageDraw.Draw(mask).polygon([(cx+x,top+y) for x,y in points], fill=255)
        # Crop all frames to a common pivot and scale.
        box = (cx-90, top+20, cx+90, top+238)
        frame = source.crop(box)
        frame.putalpha(mask.crop(box))
        out.paste(frame, (col*180,row*218))
out.save('public/assets/valet-frames.png')
