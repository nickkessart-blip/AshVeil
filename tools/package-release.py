"""Validate the portable source tree and assemble the complete 3.6.0 release."""
from pathlib import Path
import argparse
import hashlib
import json
import shutil
import subprocess
import tempfile
import zipfile

root=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser()
parser.add_argument('--output',required=True)
parser.add_argument('--baseline-root',required=True)
args=parser.parse_args()
out=Path(args.output).resolve();out.mkdir(parents=True,exist_ok=True)
base=Path(args.baseline_root).resolve()
assert out!=root and not out.is_relative_to(root),'Keep the output directory outside the project.'
assert (base/'game/index.html').is_file(),'Baseline root must contain the complete old game.'
version=json.loads((root/'package.json').read_text())['version']
assert version=='3.6.0'
for filename,expected in [('browser-report.json',14),('expanded-report.json',21),('gameplay-report.json',31),('visual-report.json',5),('startup-report.json',4)]:
    report=json.loads((root/'tests/results'/filename).read_text())
    assert report['passed']==expected and not report['errors'],filename
comparison=json.loads((root/'tests/results/match-comparison.json').read_text())
assert comparison['baseline']['count']==comparison['release']['count']==30
assert comparison['release']['finished']==30 and comparison['release']['errors']==0
for line in ['PASS 282','PASS 26','PASS 5','PASS 14']:
    assert line in (root/'tests/results/node-report.txt').read_text(),line
node=shutil.which('node');assert node,'Developer verification requires Node; playing does not.'
js=list((root/'game').rglob('*.js'))+list((root/'tools').glob('*.mjs'))+list((root/'tests').glob('*.mjs'))
for p in js:
    check=subprocess.run([node,'--check',str(p)],capture_output=True,text=True)
    assert check.returncode==0,(str(p),check.stderr)
for p in root.rglob('*.json'):
    json.loads(p.read_text(encoding='utf-8-sig'))
data_check="""
import assert from 'node:assert/strict';import fs from 'node:fs';
for(const name of ['balance','perks','equipment'])assert.deepEqual((await import('./game/js/generated/'+name+'-data.js')).default,JSON.parse(fs.readFileSync('./data/'+name+'.json','utf8')));
const heroes=Object.fromEntries(fs.readdirSync('./data/heroes').filter(f=>f.endsWith('.json')).map(f=>{const h=JSON.parse(fs.readFileSync('./data/heroes/'+f,'utf8'));return[h.id,h];}));assert.deepEqual((await import('./game/js/generated/heroes-data.js')).default,heroes);
"""
check=subprocess.run([node,'--input-type=module','-e',data_check],cwd=root,capture_output=True,text=True)
assert check.returncode==0,check.stderr
manifest=json.loads((root/'docs/asset-manifest.json').read_text())
for asset in manifest['assets']:
    content=(root/asset['path']).read_bytes()
    assert len(content)==asset['bytes']
    assert hashlib.sha256(content).hexdigest()==asset['sha256'],asset['path']
assert b'v3.6.0' in (root/'START_GAME.bat').read_bytes()
assert 'v=3.6.0' in (root/'game/index.html').read_text()
assert 'Cache-Control: no-store' in (root/'runtime/server.ps1').read_text(encoding='utf-8-sig')
report={'version':version,'javascriptSyntaxFiles':len(js),'generatedDataMatchesJson':True,'assetHashesVerified':len(manifest['assets']),'browserScenarioCounts':[14,21,31,5,4],'nodeCheckCounts':[282,26,5,14],'baselineMatches':30,'releaseMatches':30,'nativeWindowsTested':False,'targetGpuFpsMeasured':False,'internalScreenshotsIncluded':False}
(root/'tests/results/package-report.json').write_text(json.dumps(report,indent=2)+'\n')

def included(p):
    rel=p.relative_to(root)
    if any(part in ['node_modules','__pycache__','.git'] for part in rel.parts):return False
    if rel.parts[:3]==('tests','results','visual'):return False
    if rel.as_posix()=='tests/results/base-comparison.json':return False
    return p.is_file()

files=sorted(p for p in root.rglob('*') if included(p))
archive=out/f'ASH_VEIL_PLAYABLE_v{version}.zip'
prefix=f'ASH_VEIL_PLAYABLE_v{version}'
with zipfile.ZipFile(archive,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
    for p in files:z.write(p,prefix+'/'+p.relative_to(root).as_posix())
with tempfile.TemporaryDirectory(prefix='ashveil_release_') as temp:
    with zipfile.ZipFile(archive) as z:
        assert z.testzip() is None
        assert not any('/tests/results/visual/' in name for name in z.namelist())
        z.extractall(temp)
    for p in files:
        extracted=Path(temp)/prefix/p.relative_to(root)
        assert extracted.read_bytes()==p.read_bytes(),str(p)

patch=out/f'ASH_VEIL_FULL_FILES_v{version}.txt'
count=0
with patch.open('w',encoding='utf-8',newline='') as f:
    f.write('ASH VEIL 3.6.0 — полные изменённые текстовые файлы относительно 3.5.0.\n')
    f.write('Это дополнение для просмотра кода. Для запуска распакуйте полный ZIP.\n')
    f.write('Бинарные портреты и полные журналы QA поставляются в ZIP.\n\n')
    for p in files:
        rel=p.relative_to(root)
        if rel.parts[:2]==('tests','results'):continue
        old=base/rel;raw=p.read_bytes()
        if old.is_file() and old.read_bytes()==raw:continue
        try:text=raw.decode('utf-8')
        except UnicodeDecodeError:continue
        f.write('===FILE=== '+rel.as_posix()+'\n'+text)
        if not text.endswith('\n'):f.write('\n')
        f.write('===END===\n\n');count+=1
for src,dst in [('DESIGN_DOC.md','ASH_VEIL_DESIGN_DOC.md'),('GAME_BIBLE.md','ASH_VEIL_GAME_BIBLE.md'),('DEVELOPMENT_PIPELINE.md','ASH_VEIL_DEVELOPMENT_PIPELINE.md'),('docs/CHANGES_v3.6.0.md','ASH_VEIL_CHANGES_v3.6.0.md'),('docs/TEST_REPORT.md','ASH_VEIL_TEST_REPORT_v3.6.0.md')]:
    shutil.copyfile(root/src,out/dst)
print(json.dumps({'archive':str(archive),'files':len(files),'bytes':archive.stat().st_size,'sha256':hashlib.sha256(archive.read_bytes()).hexdigest(),'archiveExtractionMatchesSource':True,'fullTextFiles':count,'patch':str(patch),'preflight':report},ensure_ascii=False,indent=2))
