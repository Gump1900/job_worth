"""Import Xian 2025 salary-survey tables from the archived zai web-reader markdown (#11).
Data period 2024 (调查时期 2024-01-01 至 12-31,发布 2025-12-24). Deterministic;
pipe-table rows with bold markers; malformed cells tolerated. Run: python3 scripts/import-xian-salary.py
"""
import re, json, pathlib

ROOT = pathlib.Path(__file__).resolve().parents[1]
SRC = ROOT / 'docs/data-sources/archives/xian-2025-salary.md'
OUT = ROOT / 'core/src/data/reference/official'
PERIOD = '2024'
SOURCE = {
    'id': 'xa-2025-report', 'label': '西安市企业薪酬调查信息(2024)', 'publisher': '西安市人力资源和社会保障局',
    'url': 'https://xahrss.xa.gov.cn/wsfw/ldgx/zcwj/2003669389652066305.html',
    'published': '2025-12-24', 'period': PERIOD, 'caliber': 'official-payroll', 'unit': 'CNY/year',
    'sample': '调查时期 2024-01-01 至 12-31;1689 户企业、271035 名从业人员、18 个行业门类。',
    'limits': '2024 年工资(2025-12 发布)。企业口径含加班工资;工资报酬表单位为元/年,人工成本表(万元)未导入;单元格样本量未披露。本文档经 zai web-reader 渲染存档(直链对当前网络不可达)。',
}

def parse_rows(sec: str):
    for raw in sec.splitlines():
        line = raw.strip()
        if not (line.startswith('|') and '---' not in line):
            continue
        cells = [c.strip().strip('*_').strip() for c in line.strip('|').split('|')]
        if len(cells) < 7:
            continue
        name = re.sub(r'\s+', '', cells[1])
        nums = [float(v) for v in cells[2:] if re.fullmatch(r'\d+(\.\d+)?', v)]
        if len(nums) < 5 or len(name) < 2:
            continue
        vals = nums[:5]
        if min(vals) < 1000 or vals != sorted(vals):
            continue
        yield name, vals

def rec(dims, prefix, i):
    return {'id': f'{prefix}-{i}',
            'dims': [{'type': t, 'value': v} for t, v in dims],
            'quantiles': dict(zip(('p10', 'p25', 'p50', 'p75', 'p90'), dims and vals)),
            'caliber': 'official-payroll', 'period': PERIOD, 'sourceId': SOURCE['id']}

def make(dims, vals, prefix, i):
    return {'id': f'{prefix}-{i}',
            'dims': [{'type': t, 'value': v} for t, v in dims],
            'quantiles': dict(zip(('p10', 'p25', 'p50', 'p75', 'p90'), vals)),
            'caliber': 'official-payroll', 'period': PERIOD, 'sourceId': SOURCE['id']}

text = SRC.read_text(encoding='utf-8')

# ① 职业小类总表:标题(独立总表)到「（一）制造业」
s = text.index('西安市分职业企业从业人员工资价位')
e = text.index('（一）制造业')
occupation = [make([('city', '西安'), ('occupation', n)], v, 'xa-occ', i + 1)
              for i, (n, v) in enumerate(parse_rows(text[s:e]))]

# ② 15 张行业×职业小类表:（N）行业名 标题分节
industry = []
sec_pat = re.compile(r'（[一二三四五六七八九十]+）([^\n(（]{2,20})\n+__西安市', re.S)
hits = list(sec_pat.finditer(text))
for k, m in enumerate(hits):
    ind_name = m.group(1).strip()
    seg_end = hits[k + 1].start() if k + 1 < len(hits) else text.index('西安市分岗位等级企业从业人员工资价位')
    for n, v in parse_rows(text[m.start():seg_end]):
        industry.append(make([('city', '西安'), ('industry', ind_name), ('occupation', n)], v, 'xa-io', len(industry) + 1))

# ③ 岗位等级表(管理岗/职称/技能等级,含组合计行)
s = text.index('西安市分岗位等级企业从业人员工资价位')
e = text.index('西安市分行业门类及企业规模企业人工成本', s) if '西安市分行业门类及企业规模企业人工成本' in text[s:] else len(text)
levels = [make([('city', '西安'), ('positionLevel', n)], v, 'xa-pl', i + 1)
          for i, (n, v) in enumerate(parse_rows(text[s:e]))]

OUT.mkdir(parents=True, exist_ok=True)
for fid, label, recs in [('xian_occupation', '职业小类', occupation),
                          ('xian_industry_occupation', '行业×职业小类', industry),
                          ('xian_position_level', '岗位等级', levels)]:
    if len(recs) < 10:
        raise SystemExit(f'{fid} 解析过少({len(recs)}),检查边界')
    (OUT / f'{fid}.json').write_text(json.dumps({'source': SOURCE, 'records': recs}, ensure_ascii=False, indent=2) + '\n')
    print(f'{fid}: {len(recs)} 条 ({label})')
