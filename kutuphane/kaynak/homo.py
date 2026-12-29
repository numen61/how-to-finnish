import sys;sys.argv=['x','/tmp/lib']
from build import *
import json
raw={}
for l in open('/root/data/fi_slim.jsonl'):
    d=json.loads(l)
    raw.setdefault(d['w'],d)
seen=set()
from graph import NAMES
for w in W:
    d=raw.get(w[3])
    if not d or w[3] in seen:continue
    seen.add(w[3])
    for n,a in d['tpl']:
        if n in NAMES and a.get('1')=='fi':
            for k in range(2,6):
                c=a.get(str(k));g=a.get(f't{k-1}') or a.get(f'gloss{k-1}')
                if c in N and g and not c.startswith('-') and len(raw[c]['g'])>0 and N[c]['homs']>1:
                    first=' '.join(N[c]['g']).lower()
                    if not any(x in first for x in re.findall(r'[a-z]{3,}',g.lower()) if x not in('the','and')):print(w[3],':',c,'tpl=',g,'| entry1=',N[c]['g'][0][:40],'| tr=',TR.get(c))
            break
