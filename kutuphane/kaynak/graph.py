import json,collections,re
D='/root/data/'
E={}
for l in open(D+'fi_slim.jsonl'):
    try:d=json.loads(l)
    except:continue
    if d['p'] in('character','symbol','suffix','prefix','phrase','proverb','abbrev','punct','num_x'):continue
    E.setdefault(d['w'],[]).append(d)
rank={}
for i,l in enumerate(open(D+'freq.txt')):rank[l.split()[0]]=i+1
NAMES={'affix','compound','suffix','af','com','suf','prefix','com+','surf','confix','pre'}
def comps(d):
    # first structural template = main analysis
    for n,a in d['tpl']:
        if n in NAMES and a.get('1')=='fi':
            out=[];k=2
            while str(k) in a:
                w=a[str(k)]; alt=a.get('alt%d'%(k-1))
                w=re.sub(r'<.*?>','',w).strip()
                if w and ':' not in w:
                    suf=w.startswith('-') or (n in('suffix','suf') and k>2)
                    if suf:w='-'+(alt or w).strip('-')
                    pre=(w.endswith('-') or (n in('prefix','pre') and str(k+1) in a))
                    out.append([w, 's' if suf else 'p' if pre else 'w'])
                k+=1
            if len(out)>1:return out
    return []
def lemrank(w,d):
    c=[w]+list(d['forms'].values())
    r=[rank[x.lower()] for x in c if x.lower() in rank]
    return min(r) if r else None
N={}
for w,ds in E.items():
    if ' ' in w or w[0].isupper() or w[0]=='-':continue
    # prefer entry with structure among first ones, first entry by default
    d=ds[0]; cs=comps(d)
    N[w]={'g':[x['g'] for x in d['g']][:3],'tags':d['g'][0]['t'],'p':d['p'],'c':cs,'r':lemrank(w,d),'forms':d['forms'],'et':d['et'],'homs':len(ds),'ps':[x['p'] for x in ds],'alt':[[x['p'],x['g'][0]['g'],comps(x)] for x in ds[1:]]}
kids=collections.defaultdict(set)
for w,n in N.items():
    for c,t in n['c']:
        if t=='w' and c!=w and c in N:kids[c].add(w)
json.dump(N,open(D+'N.json','w'),ensure_ascii=False)
json.dump({k:sorted(v) for k,v in kids.items()},open(D+'kids.json','w'),ensure_ascii=False)
def fam(r):
    # suffix descendants any depth; compounds of root/derivs (depth 1)
    seen={r:None};q=[r];
    while q:
        x=q.pop(0)
        for k in kids.get(x,()):
            if k in seen:continue
            nw=sum(t=='w' for _,t in N[k]['c'])
            seen[k]=x
            if nw==1:q.append(k)
    return seen
if __name__=='__main__':
    print(len(N),sum(1 for n in N.values() if n['r']))
    S=[]
    for w,n in N.items():
        if n['c'] or n['p'] not in('noun','verb','adj','num','adv'):continue
        f=fam(w); g=[k for k in f if N[k]['r']]
        if len(g)>=4:S.append((len(g),w,n['r']))
    S.sort(reverse=True);print(len(S));print(' '.join(f'{w}:{a}' for a,w,r in S[:900]))
