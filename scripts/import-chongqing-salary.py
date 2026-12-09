"""Import Chongqing 2024 wage-price tables from archived zai web-reader markdown (#11).
Data period 2024 (发布 2025-08-01); 5731 户企业、60.37 万名职工、18 行业门类.
Run: python3 scripts/import-chongqing-salary.py
"""
import re, json, pathlib

ROOT = pathlib.Path(__file__).resolve().parents[1]
SRC = ROOT / 'docs/data-sources/archives/chongqing-2024-salary.md'
OUT = ROOT / 'core/src/data/reference/official'
PERIOD = '2024'
SOURCE = {
    'id': 'cq-2024-report', 'label': '重庆市人力资源市场工资价位(2024)', 'publisher': '重庆市人力资源和社会保障局',
    'url': 'http://rlsbj.cq.gov.cn/zwxx_182/tzgg/202508/t20250801_14865923.html',
    'published': '2025-08-01', 'period': PERIOD, 'caliber': 'official-payroll', 'unit': 'CNY/year',
    'sample': '18 个行业门类、5731 户企业、60.37 万名职工(2024 年度调查)。',
    'limits': '2024 年工资。企业口径含加班工资;人工成本表未导入;单元格样本量未披露。经 zai web-reader 渲染存档(直链对当前网络不可达)。',
}

def parse_rows(sec: str):
    for raw in sec.splitlines():
        line = raw.strip()
        if not (line.startswith('|') and '---' not in line):
            continue
        cells = [c.strip().strip('*_').strip() for c in line.strip('|').split('|')]
        if len(cells) < 6:
            continue
        name = re.sub(r'\s+', '', cells[1])
        nums = [float(v) for v in cells[2:] if re.fullmatch(r'\d+(\.\d+)?', v)]
        if len(nums) < 5 or len(name) < 2:
            continue
        vals = nums[:5]
        if min(vals) < 1000 or vals != sorted(vals):
            continue
        yield name, vals

def make(dims, vals, prefix, i):
    return {'id': f'{prefix}-{i}',
            'dims': [{'type': t, 'value': v} for t, v in dims],
            'quantiles': dict(zip(('p10', 'p25', 'p50', 'p75', 'p90'), vals)),
            'caliber': 'official-payroll', 'period': PERIOD, 'sourceId': SOURCE['id']}

def parse_level_rows(sec: str):
    """重庆岗位等级表为混排三列头:组名+岗位名同行或续行缺列——按 5 数尾部定位,取最后一个非数值格为岗位名。"""
    for raw in sec.splitlines():
        line = raw.strip()
        if not (line.startswith('|') and '---' not in line):
            continue
        cells = [c.strip().strip('*_').strip() for c in line.strip('|').split('|')]
        nums, names = [], []
        for c in cells:
            if re.fullmatch(r'\d+(\.\d+)?', c):
                nums.append(float(c))
            elif c:
                names.append(c)
        vals = nums[-5:] if len(nums) >= 5 else []
        if len(vals) < 5 or not names or min(vals) < 1000 or vals != sorted(vals):
            continue
        name = re.sub(r'\s+', '', names[-1])
        if len(name) < 2 or name in ('岗位等级', '分位值', '序号'):
            continue
        yield name, vals

text = SRC.read_text(encoding='utf-8')
i_occ = text.index('## 重庆市分职业中类企业从业人员工资价位')
i_pos = text.index('## 重庆市分岗位等级企业从业人员工资价位')
i_cost = text.index('## 重庆市分行业门类企业人均人工成本')

industry = [make([('city', '重庆'), ('industry', n)], v, 'cq-ind', i + 1)
            for i, (n, v) in enumerate(parse_rows(text[:i_occ]))]
occupation = [make([('city', '重庆'), ('occupation', n)], v, 'cq-occ', i + 1)
              for i, (n, v) in enumerate(parse_rows(text[i_occ:i_pos]))]
levels = [make([('city', '重庆'), ('positionLevel', n)], v, 'cq-pl', i + 1)
          for i, (n, v) in enumerate(parse_level_rows(text[i_pos:i_cost]))]

OUT.mkdir(parents=True, exist_ok=True)
for fid, label, recs, minimum in [('chongqing_industry', '行业门类', industry, 15),
                                   ('chongqing_occupation', '职业中类', occupation, 20),
                                   ('chongqing_position_level', '岗位等级', levels, 10)]:
    if len(recs) < minimum:
        raise SystemExit(f'{fid} 解析过少({len(recs)}),检查边界')
    (OUT / f'{fid}.json').write_text(json.dumps({'source': SOURCE, 'records': recs}, ensure_ascii=False, indent=2) + '\n')
    print(f'{fid}: {len(recs)} 条 ({label})')
