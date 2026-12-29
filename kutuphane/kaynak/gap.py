import sys,csv;sys.path.insert(0,'/root/work')
from graph import N
W={r['word'] for r in csv.DictReader(open('/tmp/lib/words.csv'))}
a,b=map(int,sys.argv[1:3])
S=sorted((n['r'],w) for w,n in N.items() if n['r'] and a<=n['r']<b and w not in W and n['p'] in('noun','verb','adj','adv') and not set(n['tags'])&{'vulgar','slang','obsolete','archaic','dialectal'} and w.islower())
print(len(S));print(' '.join(w for r,w in S))
