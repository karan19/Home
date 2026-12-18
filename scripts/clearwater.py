# © OpenStreetMap contributors, ODbL. Export from
# https://api.openstreetmap.org/api/0.6/map?bbox=-82.835,27.964,-82.825,27.979
import xml.etree.ElementTree as E,json,sys
root=E.parse(sys.argv[1])
nodes={n.get('id'):[round((27.971-float(n.get('lat')))*110820,2),round((-82.83-float(n.get('lon')))*98370,2)] for n in root.findall('node')}
ways=[({a.get('k'):a.get('v') for a in w.findall('tag')},[nodes[n.get('ref')] for n in w.findall('nd')]) for w in root.findall('way')]
def project(p):
 return [[round(x+390,2),round(z+30,2)] for x,z in p]
coast=[];road=[];blocks=[];pier=[]
for t,p in ways:
 name=t.get('name','')
 if t.get('natural')=='coastline' and any(-750<x<-650 and z>0 for x,z in p):coast=project([(x,z) for x,z in p if x>-1250])
 if name=='South Gulfview Boulevard' and t.get('highway')=='tertiary':road+=project(p)
 if name=='Pier 60 Fishing Pier' and len(p)==2:pier+=project(p)
 if 'building' in t and t['building']!='roof' and p[0]==p[-1] and min(x for x,z in p)<220 and max(x for x,z in p)>-950 and max(z for x,z in p)>-345 and not name.startswith('Tower '):
  blocks.append([name,int(t.get('building:levels','0').split(';')[0]),project(p[:-1])])
def unique(points):return sorted(set(map(tuple,points)))
assert coast and pier and blocks and road
json.dump(dict(coast=coast,road=unique(road),pier=unique(pier),blocks=blocks),open('src/config/clearwater.json','w'),separators=(',',':'))
