# Ingrandisce un angolo di una foto con il righello in pixel della foto: zoom.py foto x0 y0 x1 y1 uscita [scala]
import sys, cv2
f, x0, y0, x1, y1, out = sys.argv[1], *map(int, sys.argv[2:6]), sys.argv[6]
s = float(sys.argv[7]) if len(sys.argv) > 7 else 2
im = cv2.imread(f)
c = cv2.resize(im[y0:y1, x0:x1], None, fx=s, fy=s, interpolation=cv2.INTER_CUBIC)
for y in range(y0 - y0 % 10 + 10, y1, 10):
    Y = int((y - y0) * s)
    cv2.line(c, (0, Y), (24 if y % 100 == 0 else (12 if y % 50 == 0 else 5), Y), (0, 255, 0), 1)
    if y % 50 == 0: cv2.putText(c, str(y), (26, Y + 4), 0, 0.45, (0, 255, 0), 1)
for x in range(x0 - x0 % 10 + 10, x1, 10):
    X = int((x - x0) * s)
    cv2.line(c, (X, 0), (X, 24 if x % 100 == 0 else (12 if x % 50 == 0 else 5)), (0, 255, 255), 1)
    if x % 50 == 0: cv2.putText(c, str(x), (X + 2, 38), 0, 0.45, (0, 255, 255), 1)
cv2.imwrite(out, c)
