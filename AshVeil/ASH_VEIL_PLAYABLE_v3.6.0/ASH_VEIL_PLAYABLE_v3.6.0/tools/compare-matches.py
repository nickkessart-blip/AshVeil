"""Validate and summarize 30 native-rule matches per build; never infer absent telemetry."""
from pathlib import Path
from collections import Counter
from statistics import median
import json
import sys

root = Path(__file__).resolve().parents[1]
baseline_path = Path(sys.argv[1]) if len(sys.argv)>1 else root/'tests/results/baseline-matches.json'
release_path = Path(sys.argv[2]) if len(sys.argv)>2 else root/'tests/results/release-matches.json'
output = Path(sys.argv[3]) if len(sys.argv)>3 else root/'tests/results/match-comparison.json'

def summarize(path, release=False):
    data=json.loads(path.read_text())
    rows=data['results']
    assert len(rows)==30 and data['count']==30
    assert sorted(r['index'] for r in rows)==list(range(30))
    assert sorted(r['seed'] for r in rows)==list(range(100,130))
    assert Counter(r['hero'] for r in rows)==Counter(striker=10,bulwark=10,flatline=10)
    assert not data['errors'],data['errors']
    assert all(r['status']=='finished' for r in rows)
    has_telemetry=all(isinstance(r.get('telemetry'),dict) for r in rows)
    if release:assert has_telemetry
    heroes={}
    for hero in ['striker','bulwark','flatline']:
        group=[r for r in rows if r['hero']==hero]
        heroes[hero]={'count':len(group),'blueWins':sum(r['title']=='VICTORY' for r in group),'draws':sum(r['title']=='DRAW' for r in group),'medianSeconds':round(median(r['time'] for r in group),2)}
    def event_count(kind):
        return sum(r['telemetry']['counts'].get(kind,0) for r in rows) if has_telemetry else 'не собиралось'
    contacts=[e['time'] for r in rows for e in r.get('telemetry',{}).get('events',[]) if e['type']=='first-contact']
    levels=[e['time'] for r in rows for e in r.get('telemetry',{}).get('events',[]) if e['type']=='team-level' and e.get('faction')=='blue' and e.get('level')==6]
    return {'count':len(rows),'medianSeconds':round(median(r['time'] for r in rows),2),'minSeconds':round(min(r['time'] for r in rows),2),'maxSeconds':round(max(r['time'] for r in rows),2),'finished':len(rows),'errors':len(data['errors']),'campCaptures':event_count('camp-captured'),'bossKills':event_count('boss-killed'),'towerKills':event_count('tower-destroyed'),'contactMedianSeconds':round(median(contacts),2) if contacts else None,'blueLevel6MedianSeconds':round(median(levels),2) if levels else None,'heroes':heroes,'telemetryAvailable':has_telemetry}

result={'baseline':summarize(baseline_path),'release':summarize(release_path,True),'method':'10 AI-controlled heroes; native stats; seeds 100-129; presentation disabled; first module/talent; role/seed repeats are not independent human tactics'}
output.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(result,ensure_ascii=False,indent=2))
