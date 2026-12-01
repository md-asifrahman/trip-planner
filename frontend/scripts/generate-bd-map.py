#!/usr/bin/env python3
"""
Generates src/lib/bd-map/districts.ts from geoBoundaries' Bangladesh district (ADM2) boundaries.

Source: https://www.geoboundaries.org (gbOpen BGD ADM2) — Bangladesh Bureau of Statistics and
OCHA ROAP, licensed CC BY 3.0 IGO. Keep the attribution on the map page.

Steps (from the frontend directory, in a scratch folder):
  curl -L -o adm2.geojson https://github.com/wmgeolab/geoBoundaries/raw/9469f09/releaseData/gbOpen/BGD/ADM2/geoBoundaries-BGD-ADM2_simplified.geojson
  npx mapshaper adm2.geojson -simplify 6% keep-shapes -o simple.json format=geojson precision=0.0001
  npx mapshaper simple.json -points inner -o inner.json format=geojson precision=0.0001
  python3 scripts/generate-bd-map.py simple.json inner.json src/lib/bd-map/districts.ts adm2.geojson

The last argument is the unsimplified input, used to restore islands that simplification drops
(Saint Martin's Island among them).
"""
import json, math, sys

SRC, INNER, OUT, ORIG = sys.argv[1:5]
# geoBoundaries name -> (id, English, Bangla, division)
D = {
 "Dhaka":("dhaka","Dhaka","ঢাকা","dhaka"),"Gazipur":("gazipur","Gazipur","গাজীপুর","dhaka"),
 "Narayanganj":("narayanganj","Narayanganj","নারায়ণগঞ্জ","dhaka"),"Narsingdi":("narsingdi","Narsingdi","নরসিংদী","dhaka"),
 "Manikganj":("manikganj","Manikganj","মানিকগঞ্জ","dhaka"),"Munshiganj":("munshiganj","Munshiganj","মুন্সীগঞ্জ","dhaka"),
 "Tangail":("tangail","Tangail","টাঙ্গাইল","dhaka"),"Kishoreganj":("kishoreganj","Kishoreganj","কিশোরগঞ্জ","dhaka"),
 "Faridpur":("faridpur","Faridpur","ফরিদপুর","dhaka"),"Gopalganj":("gopalganj","Gopalganj","গোপালগঞ্জ","dhaka"),
 "Madaripur":("madaripur","Madaripur","মাদারীপুর","dhaka"),"Rajbari":("rajbari","Rajbari","রাজবাড়ী","dhaka"),
 "Shariatpur":("shariatpur","Shariatpur","শরীয়তপুর","dhaka"),
 "Chittagong":("chattogram","Chattogram","চট্টগ্রাম","chattogram"),"Cox's Bazar":("coxs-bazar","Cox's Bazar","কক্সবাজার","chattogram"),
 "Bandarban":("bandarban","Bandarban","বান্দরবান","chattogram"),"Rangamati":("rangamati","Rangamati","রাঙ্গামাটি","chattogram"),
 "Khagrachhari":("khagrachari","Khagrachari","খাগড়াছড়ি","chattogram"),"Feni":("feni","Feni","ফেনী","chattogram"),
 "Noakhali":("noakhali","Noakhali","নোয়াখালী","chattogram"),"Lakshmipur":("lakshmipur","Lakshmipur","লক্ষ্মীপুর","chattogram"),
 "Comilla":("cumilla","Cumilla","কুমিল্লা","chattogram"),"Chandpur":("chandpur","Chandpur","চাঁদপুর","chattogram"),
 "Brahamanbaria":("brahmanbaria","Brahmanbaria","ব্রাহ্মণবাড়িয়া","chattogram"),
 "Rajshahi":("rajshahi","Rajshahi","রাজশাহী","rajshahi"),"Bogra":("bogura","Bogura","বগুড়া","rajshahi"),
 "Joypurhat":("joypurhat","Joypurhat","জয়পুরহাট","rajshahi"),"Naogaon":("naogaon","Naogaon","নওগাঁ","rajshahi"),
 "Natore":("natore","Natore","নাটোর","rajshahi"),"Nawabganj":("chapainawabganj","Chapainawabganj","চাঁপাইনবাবগঞ্জ","rajshahi"),
 "Pabna":("pabna","Pabna","পাবনা","rajshahi"),"Sirajganj":("sirajganj","Sirajganj","সিরাজগঞ্জ","rajshahi"),
 "Khulna":("khulna","Khulna","খুলনা","khulna"),"Bagerhat":("bagerhat","Bagerhat","বাগেরহাট","khulna"),
 "Satkhira":("satkhira","Satkhira","সাতক্ষীরা","khulna"),"Jessore":("jashore","Jashore","যশোর","khulna"),
 "Jhenaidah":("jhenaidah","Jhenaidah","ঝিনাইদহ","khulna"),"Magura":("magura","Magura","মাগুরা","khulna"),
 "Narail":("narail","Narail","নড়াইল","khulna"),"Kushtia":("kushtia","Kushtia","কুষ্টিয়া","khulna"),
 "Chuadanga":("chuadanga","Chuadanga","চুয়াডাঙ্গা","khulna"),"Meherpur":("meherpur","Meherpur","মেহেরপুর","khulna"),
 "Barisal":("barishal","Barishal","বরিশাল","barishal"),"Bhola":("bhola","Bhola","ভোলা","barishal"),
 "Patuakhali":("patuakhali","Patuakhali","পটুয়াখালী","barishal"),"Pirojpur":("pirojpur","Pirojpur","পিরোজপুর","barishal"),
 "Jhalokati":("jhalokati","Jhalokati","ঝালকাঠি","barishal"),"Barguna":("barguna","Barguna","বরগুনা","barishal"),
 "Sylhet":("sylhet","Sylhet","সিলেট","sylhet"),"Maulvibazar":("moulvibazar","Moulvibazar","মৌলভীবাজার","sylhet"),
 "Habiganj":("habiganj","Habiganj","হবিগঞ্জ","sylhet"),"Sunamganj":("sunamganj","Sunamganj","সুনামগঞ্জ","sylhet"),
 "Rangpur":("rangpur","Rangpur","রংপুর","rangpur"),"Dinajpur":("dinajpur","Dinajpur","দিনাজপুর","rangpur"),
 "Gaibandha":("gaibandha","Gaibandha","গাইবান্ধা","rangpur"),"Kurigram":("kurigram","Kurigram","কুড়িগ্রাম","rangpur"),
 "Lalmonirhat":("lalmonirhat","Lalmonirhat","লালমনিরহাট","rangpur"),"Nilphamari":("nilphamari","Nilphamari","নীলফামারী","rangpur"),
 "Panchagarh":("panchagarh","Panchagarh","পঞ্চগড়","rangpur"),"Thakurgaon":("thakurgaon","Thakurgaon","ঠাকুরগাঁও","rangpur"),
 "Mymensingh":("mymensingh","Mymensingh","ময়মনসিংহ","mymensingh"),"Jamalpur":("jamalpur","Jamalpur","জামালপুর","mymensingh"),
 "Netrakona":("netrokona","Netrokona","নেত্রকোনা","mymensingh"),"Sherpur":("sherpur","Sherpur","শেরপুর","mymensingh"),
}
src=json.load(open(SRC)); inner=json.load(open(INNER)); orig=json.load(open(ORIG))

# mapshaper drops small island parts of a district (keep-shapes only protects whole features).
# Restore any island over MIN_AREA that vanished, simplified separately with Douglas-Peucker.
MIN_AREA = 0.0002  # square degrees, about 2 km2 (Saint Martin's Island is ~3 km2)
def parts(g): return g["coordinates"] if g["type"]=="MultiPolygon" else [g["coordinates"]]
def bbox(ring): xs=[p[0] for p in ring]; ys=[p[1] for p in ring]; return (min(xs),min(ys),max(xs),max(ys))
def overlap(a,b): return not (a[2]<b[0] or b[2]<a[0] or a[3]<b[1] or b[3]<a[1])
def area(ring): return abs(sum(ring[i][0]*ring[i+1][1]-ring[i+1][0]*ring[i][1] for i in range(len(ring)-1)))/2
def rdp(pts, eps):
    if len(pts)<3: return pts
    (x1,y1),(x2,y2)=pts[0],pts[-1]; dx,dy=x2-x1,y2-y1; n=math.hypot(dx,dy) or 1e-12
    i,dmax=0,0.0
    for k in range(1,len(pts)-1):
        d=abs(dy*pts[k][0]-dx*pts[k][1]+x2*y1-y2*x1)/n
        if d>dmax: i,dmax=k,d
    if dmax>eps: return rdp(pts[:i+1],eps)[:-1]+rdp(pts[i:],eps)
    return [pts[0],pts[-1]]
origBy={f["properties"]["shapeName"]:f["geometry"] for f in orig["features"]}
restored=0
for f in src["features"]:
    g=f["geometry"]; kept=parts(g); boxes=[bbox(p[0]) for p in kept]
    extra=[]
    for p in parts(origBy[f["properties"]["shapeName"]]):
        outer=p[0]
        if area(outer)<MIN_AREA or any(overlap(bbox(outer),b) for b in boxes): continue
        ring=rdp(outer,0.002)
        if len(ring)<4: ring=outer
        extra.append([ring]); restored+=1
    if extra:
        f["geometry"]={"type":"MultiPolygon","coordinates":kept+extra}
print("restored islands:",restored)
assert len(src["features"])==64 and set(f["properties"]["shapeName"] for f in src["features"])==set(D), "name mismatch"
pts=[]
for f in src["features"]:
    g=f["geometry"]; polys=g["coordinates"] if g["type"]=="MultiPolygon" else [g["coordinates"]]
    for poly in polys:
        for ring in poly: pts+=ring
minLng=min(p[0] for p in pts); maxLng=max(p[0] for p in pts); minLat=min(p[1] for p in pts); maxLat=max(p[1] for p in pts)
k=math.cos(math.radians((minLat+maxLat)/2)); W=600.0
scale=W/((maxLng-minLng)*k); H=(maxLat-minLat)*scale
def proj(lng,lat): return (round((lng-minLng)*k*scale,1), round((maxLat-lat)*scale,1))
innerBy={f["properties"]["shapeName"]:f["geometry"]["coordinates"] for f in inner["features"]}
order={"dhaka":0,"chattogram":1,"rajshahi":2,"khulna":3,"barishal":4,"sylhet":5,"rangpur":6,"mymensingh":7}
rows=[]
for f in src["features"]:
    nm=f["properties"]["shapeName"]; did,en,bn,div=D[nm]
    g=f["geometry"]; polys=g["coordinates"] if g["type"]=="MultiPolygon" else [g["coordinates"]]
    rings=[]
    for poly in polys:
        for ring in poly:
            r=[]
            for lng,lat in ring:
                x,y=proj(lng,lat)
                if not r or (x,y)!=(r[-2],r[-1]): r+= [x,y]
            if len(r)>=6: rings.append(r)
    c=innerBy[nm]; rows.append((order[div],en,did,en,bn,div,round(c[1],4),round(c[0],4),rings))
rows.sort()
out=[]
out.append('// Generated from geoBoundaries BGD ADM2 (Bangladesh Bureau of Statistics / OCHA ROAP, CC BY 3.0 IGO),')
out.append('// simplified with mapshaper and projected to SVG units. Regenerate with scripts/generate-bd-map.py.')
out.append('import type { BdDistrict } from "./types";')
out.append('')
out.append(f'export const MAP_WIDTH = {W:g};')
out.append(f'export const MAP_HEIGHT = {round(H,1):g};')
out.append('')
out.append('/** Projection used for the rings below: equirectangular, scaled to MAP_WIDTH. */')
out.append(f'export const PROJECTION = {{ minLng: {minLng:.5f}, maxLat: {maxLat:.5f}, k: {k:.6f}, scale: {scale:.4f} }};')
out.append('')
out.append('export const BD_DISTRICTS: BdDistrict[] = [')
for _,_,did,en,bn,div,lat,lng,rings in rows:
    out.append(f'  {{ id: {json.dumps(did)}, division: {json.dumps(div)}, name: {{ en: {json.dumps(en)}, bn: {json.dumps(bn,ensure_ascii=False)} }}, center: {{ lat: {lat}, lng: {lng} }}, rings: {json.dumps(rings,separators=(",",":"))} }},')
out.append('];')
open(OUT,"w").write("\n".join(out)+"\n")
print("H",round(H,1),"districts",len(rows))
