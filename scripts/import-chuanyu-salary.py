"""Import Chuanyu (Sichuan-Chongqing) 2025 wage-price tables from archived zai markdown (#11).
Data period 2025; 14247 户企业、173.69 万名职工。Regional joint caliber — dims use province=川渝地区.
Run: python3 scripts/import-chuanyu-salary.py
"""
import re, json, pathlib

ROOT = pathlib.Path(__file__).resolve().parents[1]
SRC = ROOT / 'docs/data-sources/archives/chuanyu-2025-salary.md'
OUT = ROOT / 'core/src/data/reference/official'
PERIOD = '2025'
SCOPE = ('province', '川渝地区')
SOURCE = {
    'id': 'cqsc-2025-report', 'label': '川渝地区人力资源市场工资价位(2025)', 'publisher': '重庆市人力资源和社会保障局(川渝联合发布)',
    'url': 'http://rlsbj.cq.gov.cn/zwxx_182/tzgg/202608/t20260828_15992326.html',
    'published': '2026-08-28', 'period': PERIOD, 'caliber': 'official-payroll', 'unit': 'CNY/year',
    'sample': '川渝地区 18 个行业门类、14247 户企业、173.69 万名职工(2025 年度调查)。',
    'limits': '2025 年工资。**川渝联合区域口径,非四川或重庆单城分布**,用于区域内参照时需注明;企业口径含加班工资;人工成本表未导入。经 zai web-reader 渲染存档。',
}

def parse_rows(sec: str):
    for raw in sec.splitlines():
        line = raw.strip()
        if not (line.startswith('|') and '---' not in line):
            continue
        cells = [c.strip().strip('*_').strip() for c in line.strip('|').split('|')]
        nums = [c for c in cells if re.fullmatch(r'\d+(\.\d+)?', c)]
        names = [c for c in cells if c and not re.fullmatch(r'\d+(\.\d+)?', c)]
        if len(nums) < 5 or not names:
            continue
        vals = [float(v) for v in nums[-5:]]
        name = re.sub(r'\d+$', '', re.sub(r'\s+', '', names[-1]))
        if len(name) < 2 or name in ('序号', '分位值', '行业门类', '学历', '工龄', '职业中类') or min(vals) < 1000 or vals != sorted(vals):
            continue
        yield name, vals

def rec(dim, name, v, prefix, i):
    return {'id': f'{prefix}-{i}',
            'dims': [{'type': SCOPE[0], 'value': SCOPE[1]}, {'type': dim, 'value': name}],
            'quantiles': dict(zip(('p10', 'p25', 'p50', 'p75', 'p90'), v)),
            'caliber': 'official-payroll', 'period': PERIOD, 'sourceId': SOURCE['id']}

text = SRC.read_text(encoding='utf-8')
def seg(a, b):
    return text[text.index(a):text.index(b)]

specs = [
    ('chuanyu_industry', 'industry', '## 第一部分', '## 二、分学历'),
    ('chuanyu_education', 'education', '## 二、分学历', '## 三、分岗位等级'),
    ('chuanyu_position_level', 'positionLevel', '## 三、分岗位等级', '## 四、分工龄'),
    ('chuanyu_tenure', 'tenure', '## 四、分工龄', '## 五、分职业中类'),
    ('chuanyu_occupation', 'occupation', '## 五、分职业中类', '## 第二部分'),
]
OUT.mkdir(parents=True, exist_ok=True)
for fid, dim, a, b in specs:
    recs = [rec(dim, n, v, fid.split('_')[1][:3], i + 1) for i, (n, v) in enumerate(parse_rows(seg(a, b)))]
    if len(recs) < 4:
        raise SystemExit(f'{fid} 解析过少({len(recs)})')
    (OUT / f'{fid}.json').write_text(json.dumps({'source': SOURCE, 'records': recs}, ensure_ascii=False, indent=2) + '\n')
    print(f'{fid}: {len(recs)} 条 ({dim})')
