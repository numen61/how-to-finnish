import sys,re
sys.path.insert(0,'/root/work')
from graph import N,fam,kids
BAD={'vulgar','slang','obsolete','archaic','dialectal','dated','rare','historical','derogatory','abbreviation','alt-of'}
def cand(r,n):
    f=fam(r);L=[]
    for k,p in f.items():
        if k==r:continue
        x=N[k]
        if set(x['tags'])&BAD or any(re.match(r'(alternative|synonym|abbrev|nonstandard|initialism|\(?(slang|vulgar))',x['g'][0]) for _ in[0]):continue
        cr=[N[c]['r'] or 60000 for c,t in x['c'] if t=='w' and c in N]
        s=x['r'] or 60000+(max(cr) if cr else 60000)*2+len(k)*500
        L.append((s,k,p))
    L.sort();return L[:n]
if __name__=='__main__':
    n=int(sys.argv[1])
    for r in sys.stdin.read().split():
        if r not in N:print('!!',r);continue
        x=N[r];print(f"#{r} {x['p']} {x['g'][0][:40]}"+(f" C{x['c']}" if x['c'] else ''))
        print('; '.join(f"{k}{'' if N[k]['r'] else '~'}{'<'+p if p!=r else ''}={re.sub(r'[(].*?[)]','',N[k]['g'][0]).strip()[:26]}" for s,k,p in cand(r,n)))
