"""Join six disjoint five-match groups; reject missing, duplicated or mixed rules."""
from pathlib import Path
import hashlib
import json
import sys

output=Path(sys.argv[1])
inputs=[Path(p) for p in sys.argv[2:]]
assert len(inputs)==6,'Supply six five-match files.'
parts=[json.loads(p.read_text()) for p in inputs]
assert all(p['count']==len(p['results'])==5 and not p['errors'] for p in parts)
assert sorted(p['startIndex'] for p in parts)==[0,5,10,15,20,25]
assert len({p['balanceSha256'] for p in parts})==1
root=Path(__file__).resolve().parents[1]
assert parts[0]['balanceSha256']==hashlib.sha256((root/'data/balance.json').read_bytes()).hexdigest()
rows=sorted([r for p in parts for r in p['results']],key=lambda r:r['index'])
assert [r['index'] for r in rows]==list(range(30))
assert [r['seed'] for r in rows]==list(range(100,130))
assert all(r['status']=='finished' for r in rows)
result={'mode':parts[0]['mode'],'count':30,'errors':[],'balanceSha256':parts[0]['balanceSha256'],'sourceMode':parts[0]['sourceMode'],'shards':[{'file':p.name,'startIndex':d['startIndex'],'count':d['count']}for p,d in zip(inputs,parts)],'results':rows}
output.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
print('Merged 30 finished matches, 30 unique indices and seeds; identical balance hash; no execution errors.')
