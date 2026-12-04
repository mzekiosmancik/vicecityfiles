"""Trace the Leonida reference poster into original neon map art.

usage: python3 scripts/map/trace_poster.py map-source/Leonida_Map_Poster_Printable.jpg <outDir>
needs: pip install numpy opencv-python-headless
The reference poster lives in map-source/ (gitignored) and is never published; only the output art is.
Tuned for the 5775x7900 poster: frame crop, legend/seal boxes and the 600 px grid are hard-coded.
"""
import cv2, numpy as np, sys, time
src, out = sys.argv[1], sys.argv[2]
t=time.time()
im = cv2.imread(src); H, W = im.shape[:2]
hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV); h,s,v = [hsv[...,i].astype(np.int16) for i in range(3)]
WATER, LAND, URBAN, SAND, ROAD, UNK = 1,2,3,4,5,0
cls = np.zeros((H,W), np.uint8)
cls[(h>=78)&(h<=92)&(s>=120)&(v>=195)] = WATER
cls[(h>=50)&(h<78)&(s>=80)&(v>=70)] = LAND
cls[(s<85)&(v>=110)&(v<238)&(h>=80)&(h<=115)] = URBAN
cls[(h>=12)&(h<=45)&(s>=35)&(s<=130)&(v>=120)&(v<225)] = SAND
road = (s<40)&(v>=238)
# --- label detection: bright yellow names, blue/pink text & shields, dark text outlines, big white lettering
lab_m = ((h>=15)&(h<=40)&(s>=45)&(v>=215)) | ((h>=100)&(h<=130)&(s>=110)) | ((h>=135)&(h<=178)&(s>=60)) | (v<95)
n,cc,st,_ = cv2.connectedComponentsWithStats(road.astype(np.uint8), 8)
span = np.maximum(st[:,cv2.CC_STAT_WIDTH], st[:,cv2.CC_STAT_HEIGHT])
fill = st[:,cv2.CC_STAT_AREA]/np.maximum(1,st[:,cv2.CC_STAT_WIDTH]*st[:,cv2.CC_STAT_HEIGHT])
whitetext = (span<=320)|(fill>=0.35); whitetext[0]=False
lab_m |= whitetext[cc] & (st[cc,cv2.CC_STAT_AREA]>40)
lab_m = cv2.dilate(lab_m.astype(np.uint8), np.ones((9,9),np.uint8)).astype(bool)
cls[lab_m] = UNK
minor = (s<95)&(v>=165)&~lab_m
street = (s<52)&(v>=203)&(v<238)&~lab_m
# poster furniture (legend, compass, seal, title, frame margin) -> water
for x0,y0,x1,y1 in [(470,410,1320,1490),(730,5270,1220,5790),(4230,6180,4930,6900),(3930,6900,5250,7350)]:
    cls[y0:y1,x0:x1]=WATER; road[y0:y1,x0:x1]=False
frame = np.zeros((H,W),bool); frame[200:7700, 200:5580]=True
# 1) fill unknown pixels (labels, shields, text) with nearest known class
known = cls>0
dist, idx = cv2.distanceTransformWithLabels((~known).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
ys,xs = np.nonzero(known); lut = np.zeros(idx.max()+1, np.uint8); lut[idx[known]] = cls[known]
cls = lut[idx]
# 2) clean: mode-like smoothing per class, land mask closing
land = (cls!=WATER).astype(np.uint8)
land = cv2.morphologyEx(land, cv2.MORPH_OPEN, np.ones((5,5),np.uint8))
land = cv2.morphologyEx(land, cv2.MORPH_CLOSE, np.ones((9,9),np.uint8))
n,lab,st,_ = cv2.connectedComponentsWithStats(land, 8)
keep = np.zeros(n,bool); keep[1:] = st[1:,cv2.CC_STAT_AREA] > 600; land = keep[lab] & frame
holes = (~land).astype(np.uint8)
n,hl,hs,_ = cv2.connectedComponentsWithStats(holes, 4)
small = np.zeros(n,bool); small[1:] = hs[1:,cv2.CC_STAT_AREA] < 1500
land = land | small[hl]
urban = cv2.medianBlur(((cls==URBAN)&land).astype(np.uint8)*255, 9)>127
sand  = cv2.medianBlur(((cls==SAND)&land).astype(np.uint8)*255, 9)>127
# 3) roads: white strokes on land, long components only (drops white lettering)
road = road & ~lab_m & cv2.dilate(land.astype(np.uint8), np.ones((15,15),np.uint8)).astype(bool)
n,lab,st,_ = cv2.connectedComponentsWithStats(road.astype(np.uint8), 8)
span = np.maximum(st[:,cv2.CC_STAT_WIDTH], st[:,cv2.CC_STAT_HEIGHT])
fill = st[:,cv2.CC_STAT_AREA]/np.maximum(1,st[:,cv2.CC_STAT_WIDTH]*st[:,cv2.CC_STAT_HEIGHT])
keep = (span>320)&(fill<0.35); keep[0]=False; road = keep[lab]
bridge = cv2.morphologyEx(road.astype(np.uint8), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(41,41))).astype(bool)
road = road | (bridge & lab_m & cv2.dilate(road.astype(np.uint8), np.ones((61,61),np.uint8)).astype(bool) & ~cv2.dilate(road.astype(np.uint8), np.ones((3,3),np.uint8)).astype(bool) & (cv2.distanceTransform((~road).astype(np.uint8),cv2.DIST_L2,3)<22))
road = cv2.morphologyEx(road.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5,5),np.uint8)).astype(bool)
print('classified', round(time.time()-t,1),'s')
# 4) render in the site's own neon palette
def rgb(hx): return np.array([int(hx[i:i+2],16) for i in (5,3,1)], np.float32)  # -> BGR
canvas = np.empty((H,W,3),np.float32); canvas[:] = rgb('#07131f')
# subtle depth glow around the coast
coast_glow = cv2.GaussianBlur(land.astype(np.float32), (0,0), 60)
canvas += (coast_glow[...,None]*(rgb('#0f3b4f')-rgb('#07131f')))*0.9
canvas[land]  = rgb('#14211d')
canvas[land & sand]  = rgb('#3a3326')
canvas[land & urban] = rgb('#241a36')
st_m = street & urban & land
st_m = cv2.morphologyEx(st_m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((2,2),np.uint8)).astype(bool)
n,sl,ss,_ = cv2.connectedComponentsWithStats(st_m.astype(np.uint8), 8)
ok = ss[:,cv2.CC_STAT_AREA] >= 40; ok[0]=False; st_m = ok[sl]
canvas[st_m] = rgb('#5b3f86')
mn = minor & land & ~urban & ~sand & ~road
# poster grid: straight lines every 600 px (found by profiling road pixels per column/row)
for gx in range(187, W, 600): mn[:, max(0,gx-4):gx+5] = False
for gy in range(47, H, 600): mn[max(0,gy-4):gy+5, :] = False
n,ml,ms,_ = cv2.connectedComponentsWithStats(mn.astype(np.uint8), 8)
mspan = np.maximum(ms[:,cv2.CC_STAT_WIDTH], ms[:,cv2.CC_STAT_HEIGHT])
mthin = np.minimum(ms[:,cv2.CC_STAT_WIDTH], ms[:,cv2.CC_STAT_HEIGHT])
gridline = (mthin<=6)&(mspan>=80)
ok = (mspan >= 60)&(ms[:,cv2.CC_STAT_AREA]>=60)&~gridline; ok[0]=False; mn = ok[ml]
canvas[mn] = rgb('#2f6f6a')
edge = cv2.morphologyEx(land.astype(np.uint8), cv2.MORPH_GRADIENT, np.ones((3,3),np.uint8)).astype(np.float32)
glow = cv2.GaussianBlur(edge,(0,0),4)
canvas += glow[...,None]*rgb('#00e5ff')*0.6
canvas[edge>0] = rgb('#00e5ff')
rg = cv2.GaussianBlur(road.astype(np.float32),(0,0),3)
canvas += rg[...,None]*rgb('#ff2d95')*0.5
canvas[road] = rgb('#ff8fc8')
canvas = np.clip(canvas,0,255).astype(np.uint8)
canvas = canvas[202:202+7502, 202:202+5372]
cv2.imwrite(out+'/leonida-trace.png', canvas)
cv2.imwrite(out+'/trace-preview.jpg', cv2.resize(canvas,None,fx=0.25,fy=0.25,interpolation=cv2.INTER_AREA),[cv2.IMWRITE_JPEG_QUALITY,88])
cv2.imwrite(out+'/trace-crop-vc.jpg', canvas[3398:4698,3098:4598],[cv2.IMWRITE_JPEG_QUALITY,88])
# coastline as SVG (vector layer for hand cleanup)
cs,_ = cv2.findContours(land.astype(np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
paths = ['M'+' L'.join(f'{p[0][0]} {p[0][1]}' for p in cv2.approxPolyDP(c,2.0,True))+' Z' for c in cs if cv2.contourArea(c)>600]
open(out+'/coastline.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="202 202 5372 7502"><path fill="#14211d" stroke="#00e5ff" stroke-width="3" fill-rule="evenodd" d="{" ".join(paths)}"/></svg>')
print('done', round(time.time()-t,1),'s', len(paths),'shapes')
