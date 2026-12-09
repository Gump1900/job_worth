"""Import Ningbo 2024 wage-price tables from the Exa-extracted markdown (#11).
Data period 2024 (发布 2025-10); v1 范围:行业门类/学历/岗位等级/职业大表(细类).
技能等级表与行业×职业交叉表因合并单元格丢名,留待后续。Run: python3 scripts/import-ningbo-salary.py
"""
import re, json, pathlib

ROOT = pathlib.Path(__file__).resolve().parents[1]
SRC = ROOT / 'docs/data-sources/archives/ningbo-2024-salary.md'
OUT = ROOT / 'core/src/data/reference/official'
PERIOD = '2024'
SOURCE = {
    'id': 'nb-2024-report', 'label': '宁波市薪酬调查信息(2024)', 'publisher': '宁波市人力资源和社会保障局(中智咨询承调)',
    'url': 'https://rsj.ningbo.gov.cn/',
    'attachment': 'https://file.m12333.cn/upfile/download/e1247368-5a68-7148-579e-304f19f2bbf2.pdf',
    'published': '2025-10', 'period': PERIOD, 'caliber': 'official-payroll', 'unit': 'CNY/year',
    'sample': '宁波市企业薪酬调查(2024 年度)。',
    'limits': '2024 年工资(2025-10 发布)。企业口径含加班工资。双通道双存档:主存档 ningbo-2024-salary.md 经 Exa 提取自奉化人才网镜像(http://www.fhhrss.net/ckfinder/userfiles/files/宁波市2024 年度薪酬调查信息.pdf),第二存档 ningbo-2024-salary.zai-fulltext.md 经 zai 提取自宁波人社文件服务器(attachment 字段);互证记录:行业表 19/19、学历表 6/6 行数字序列在两通道中逐串一致。技能等级/行业×职业交叉表因提取丢名未导入;单元格样本量未披露。',
}

def parse_rows(sec: str):
    for raw in sec.splitlines():
        line = raw.strip()
        if not (line.startswith('|') and '---' not in line):
            continue
        cells = [c.strip().strip('*_').strip() for c in line.strip('|').split('|')]
        joined = ' '.join(c for c in cells if c)
        m = re.match(r'^(?:\d+\s+)?(.+?)\s+((?:\d+(?:\.\d+)?\s*){4}\d+(?:\.\d+)?)$', joined)
        if not m:
            continue
        name = re.sub(r'\d+$', '', re.sub(r'\s+', '', m.group(1)))
        vals = [float(v) for v in m.group(2).split()]
        if len(name) < 2 or name in ('职业', '学历', '岗位等级', '行业门类', '序号', '分位值 10% 25% 50% 75% 90%') \
                or min(vals) < 1000 or vals != sorted(vals):
            continue
        yield name, vals

def rec(dim, name, v, prefix, i):
    return {'id': f'{prefix}-{i}',
            'dims': [{'type': 'city', 'value': '宁波'}, {'type': dim, 'value': name}],
            'quantiles': dict(zip(('p10', 'p25', 'p50', 'p75', 'p90'), v)),
            'caliber': 'official-payroll', 'period': PERIOD, 'sourceId': SOURCE['id']}

text = SRC.read_text(encoding='utf-8')

BODY = text.index('## 第一部分')  # 跳过目录,正文起搜

def section(a, b):
    return text[text.index(a, BODY):text.index(b, text.index(a, BODY))]

specs = [
    ('ningbo_industry', 'industry', '宁波市分行业门类企业从业人员工资价位（2024）', '宁波市分登记注册类型企业从业人员工资价位（2024）', 15),
    ('ningbo_education', 'education', '宁波市分学历企业从业人员工资价位（2024）', '（五）分岗位等级从业人员工资价位', 5),
    ('ningbo_position_level', 'positionLevel', '宁波市分岗位等级企业从业人员工资价位（2024）', '二、分职业工资价位', 8),
    ('ningbo_occupation', 'occupation', '宁波市分职业企业从业人员工资价位（2024）', '三、部分职业（工种）分技能等级工资价位', 50),
]

OUT.mkdir(parents=True, exist_ok=True)
for fid, dim, a, b, minimum in specs:
    recs = [rec(dim, n, v, fid.split('_')[1][:3], i + 1) for i, (n, v) in enumerate(parse_rows(section(a, b)))]
    if len(recs) < minimum:
        raise SystemExit(f'{fid} 解析过少({len(recs)}),检查边界')
    (OUT / f'{fid}.json').write_text(json.dumps({'source': SOURCE, 'records': recs}, ensure_ascii=False, indent=2) + '\n')
    print(f'{fid}: {len(recs)} 条 ({dim})')
