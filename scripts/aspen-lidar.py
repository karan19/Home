"""Fit robust roof sections from Pitkin County LAS. Requires laspy, pyproj, numpy, scipy, shapely.
Run from repo root with the path to 2016-LD26221497.las as argument.
"""
import sys,json,math
from pathlib import Path
import laspy,numpy as np,shapely as sh
from scipy.spatial import cKDTree
from pyproj import Transformer

data=json.loads(Path('src/config/aspen.json').read_text())
las=laspy.read(sys.argv[1])
assert las.header.parse_crs().sub_crs_list[0].to_epsg()==6428
lon,lat=Transformer.from_crs(6428,4326,always_xy=True).transform(las.x,las.y)
a,b=(lon-data['lon'])*86393,(data['lat']-lat)*111019
c,s=math.cos(data['angle']),math.sin(data['angle'])
xy=np.column_stack((a*c+b*s,b*c-a*s+15))
z=np.array(las.z)*1200/3937
ground=las.classification==2
tree=cKDTree(xy[ground])
gz=z[ground]
# Use last returns to suppress tree crowns and high outliers.
valid=(las.classification==1)&(las.return_number==las.number_of_returns)
xy,z=xy[valid],z[valid]
cloud=cKDTree(xy)
def sample(rings):
    poly=sh.Polygon(rings[0],rings[1:]).buffer(-.38)
    if poly.is_empty or poly.area<9:return
    x,y,u,v=poly.bounds
    ids=cloud.query_ball_point([(x+u)/2,(y+v)/2],np.hypot(u-x,v-y)/2)
    points=xy[ids]
    mask=sh.contains_xy(poly,points[:,0],points[:,1])
    points,alt=points[mask],z[ids][mask]
    if len(points)<24:return
    distances,g=tree.query(rings[0],k=10)
    if np.median(distances)>8:return
    base=np.median(gz[g])
    ok=(alt-base>2.1)&(alt-base<16)
    return points[ok],alt[ok]-base,poly.area

def profile(p,h,axis,rings):
    # Estimate a section in each direction from equal-width median bins.
    # Reject isolated returns and simplify kinks below 35 cm.
    coord=np.asarray(rings[0])[:,axis]
    lo,hi=coord.min(),coord.max()
    bins=np.linspace(lo,hi,max(4,int((hi-lo)/1.1)+1))
    labels=np.digitize(p[:,axis],bins)
    pts=[]
    for i in range(1,len(bins)):
        take=labels==i
        if take.sum()>=4: pts.append([np.median(p[take,axis]),np.median(h[take])])
    if len(pts)<3:return None
    u,v=np.array(pts).T
    for j in range(len(v)):
        near=abs(u-u[j])<3.5
        if abs(v[j]-np.median(v[near]))>2:v[j]=np.median(v[near])
    for j in (0,-1):
        k=1 if j==0 else -2
        v[j]+=np.clip((v[j]-v[k])/(u[j]-u[k]),-1,1)*((lo if j==0 else hi)-u[j])
        u[j]=lo if j==0 else hi
    v=np.clip(v,2.7,14)
    keep=[0,len(v)-1]
    while len(keep)<8:
        residual=abs(v-np.interp(u,u[keep],v[keep]))
        if residual.max()<.35:break
        keep.append(int(residual.argmax()))
        keep.sort()
    if np.ptp(v)<.46:v[:]=np.median(v)
    pred=np.interp(p[:,axis],u[keep],v[keep])
    error=abs(h-pred)
    return (float(np.minimum(error,1.6).mean()+.024*len(keep)),axis,np.round(np.array([u[keep],v[keep]]).T,2).tolist(),int((error<.8).sum()))

out={}
for i,r in data['homes']:
    result=sample(r)
    if result is None:continue
    p,h,area=result
    if len(h)<max(24,area*.6):continue
    options=[q for k in range(2) if (q:=profile(p,h,k,r))]
    if not options:continue
    _,axis,section,support=min(options)
    if support/len(h)<.36 or support<18:continue
    out[i]=dict(axis=axis,section=section,returns=len(h),support=support)
print('Fitted',len(out),'of',len(data['homes']))
for i in [10455,10564,10644,10661,10730,10733,10763]:print(i,out.get(i))
Path('src/config/aspenRoofs.json').write_text(json.dumps(out,separators=(',',':'))+'\n')
