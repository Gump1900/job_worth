"""Import read-only official PDF tables using Poppler (no network / no inferred values).
Run: python3 scripts/import-salary-tables.py
Only complete single-line records with five increasing quantiles are accepted.
Wrapped/ambiguous rows are omitted, not filled with estimates. Source PDFs are retained.
"""
import subprocess,re,json,pathlib
ROOT=pathlib.Path(__file__).resolve().parents[1]
OUT=ROOT/'core/src/data/salary'
row=re.compile(r'^\s*(?:\d+\s+)?(?P<name>[^\d]+?)\s+(?P<n>\d+(?:\.\d+)?\s+\d+(?:\.\d+)?\s+\d+(?:\.\d+)?\s+\d+(?:\.\d+)?\s+\d+(?:\.\d+)?)\s*$')
specs=[('shenzhen','shenzhen-2025-salary.pdf','（五）分职业细类的工资价位','二、行业工资价位'),('guangzhou','guangzhou-2025-salary.pdf','（一）分职业工资价位','（二）分行业不同职业工资价位'),('jiangsu','jiangsu-2024-salary.pdf',None,None)]
for area,file,start,end in specs:
 text=subprocess.check_output(['pdftotext','-layout',str(ROOT/'docs/data-sources/archives'/file),'-']).decode()
 if start:
  # Table of contents uses dotted leaders; choose actual table heading.
  candidates=[m.end() for m in re.finditer(re.escape(start)+r'\s*\n',text)]
  text=text[candidates[0]:]
  text=text[:text.index(end)]
 records=[];seen=set()
 for line in text.splitlines():
  m=row.match(line)
  if not m:continue
  name=re.sub(r'\s+','',m['name']);name=re.sub(r'[SL](?:/[SL])?\d?$','',name)
  if len(name)<2 or name in seen:continue
  vals=[float(n) for n in m['n'].split()]
  if min(vals)<1000 or vals!=sorted(vals):continue
  if name=='纺织品服装和皮革毛皮制品加工制':name+='作人员'
  if name=='运输设备和通用工程机械操作人员及':name+='有关人员'
  records.append({'id':f'{area}-{len(records)+1}','name':name,'values':vals});seen.add(name)
 (OUT/f'{area}.json').write_text(json.dumps(records,ensure_ascii=False,indent=2)+'\n')
 print(area,len(records),'records')
