"""Import conditional-dimension tables (industry×education, education×tenure, management level)
from the ARCHIVED Shenzhen PDF into the unified reference format (#7).
Read-only; deterministic; wrapped/ambiguous rows are skipped, never estimated.
Run: python3 scripts/import-reference-tables.py
"""
import re, json, pathlib, subprocess

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / 'core/src/data/reference/official'
SZ_PDF = ROOT / 'docs/data-sources/archives/shenzhen-2025-salary.pdf'
SZ_SOURCE = {
    'id': 'sz-2025-report', 'label': '深圳职业工资价位(条件维度表)', 'publisher': '深圳市人力资源和社会保障局',
    'url': 'https://hrss.sz.gov.cn/gkmlpt/content/12/12735/mpost_12735120.html',
    'attachment': 'https://hrss.sz.gov.cn/attachment/1/1703/1703629/12735120.pdf',
    'published': '2026-04-14', 'period': '2024', 'caliber': 'official-payroll', 'unit': 'CNY/year',
    'sample': '整体调查4794家企业;条件维度单元格样本量未披露。',
    'limits': '2024年工资(报告名称2025)。企业工资总额口径含加班工资,不代表机关事业单位或自雇;单元格未按职业交叉。',
}

ROW = re.compile(r'^\s*(?:\d+\s+)?(?P<name>[^\d]+?)\s+(?P<n>\d+(?:\.\d+)?\s+\d+(?:\.\d+)?\s+\d+(?:\.\d+)?\s+\d+(?:\.\d+)?\s+\d+(?:\.\d+)?)\s*$')
# 工龄名自带数字(如 6～10年),名字段放宽为非贪匹配 + 五数尾锚
ROW_T = re.compile(r'^\s*(?:\d+\s+)?(?P<name>.*?)\s+(?P<n>(?:\d+(?:\.\d+)?\s+){4}\d+(?:\.\d+)?)\s*$')
EDUS = {'研究生（含博士、硕士）', '大学本科', '大学专科', '高中、中专或技校', '初中及以下'}
TENURE = re.compile(r'^\d+（含）年以下$|^\d+～\d+年$|^11年以上$')
CITY = ('city', '深圳')


def section(text: str, start: str, end: str) -> str:
    """Actual body section: TOC lines carry dotted leaders so the first bare-heading match is the table."""
    s = re.search(re.escape(start) + r'\s*\n', text)
    if not s:
        raise SystemExit(f'heading not found: {start}')
    body = text[s.end():]
    return body[: body.index(end)]


def rows(text: str, pattern=ROW):
    for line in text.splitlines():
        m = pattern.match(line)
        if not m:
            continue
        name = re.sub(r'\s+', '', m['name'])
        vals = [float(v) for v in m['n'].split()]
        if len(name) < 2 or min(vals) < 1000 or vals != sorted(vals):
            continue
        yield name, vals


def records_nested(text: str, group_type: str, sub_pred, sub_type: str, prefix: str, pattern=ROW):
    """Rows alternate: group header (aggregate) then sub rows attached to it."""
    out, current = [], None
    for name, vals in rows(text, pattern):
        if sub_pred(name):
            if current is None:
                continue  # orphan sub-row before any header
            dims = [CITY, (group_type, current), (sub_type, name)]
        else:
            current = name
            dims = [CITY, (group_type, name)]
        out.append({
            'id': f'{prefix}-{len(out) + 1}',
            'dims': [{'type': t, 'value': v} for t, v in dims],
            'quantiles': dict(zip(('p10', 'p25', 'p50', 'p75', 'p90'), vals)),
            'caliber': 'official-payroll', 'period': '2024', 'sourceId': SZ_SOURCE['id'],
        })
    return out


def records_flat(text: str, dim_type: str, prefix: str):
    out = []
    for name, vals in rows(text):
        out.append({
            'id': f'{prefix}-{len(out) + 1}',
            'dims': [{'type': 'city', 'value': CITY[1]}, {'type': dim_type, 'value': name}],
            'quantiles': dict(zip(('p10', 'p25', 'p50', 'p75', 'p90'), vals)),
            'caliber': 'official-payroll', 'period': '2024', 'sourceId': SZ_SOURCE['id'],
        })
    return out


text = subprocess.check_output(['pdftotext', '-layout', str(SZ_PDF), '-']).decode()

SPECS = [
    ('sz_industry_edu', '行业门类×学历',
     lambda: records_nested(
         section(text, '（三）分行业门类与学历的工资价位', '（四）分行业门类与职业细类的工资价位'),
         'industry', lambda n: n in EDUS, 'education', 'sz-ie')),
    ('sz_edu_tenure', '学历×工龄',
     lambda: records_nested(
         section(text, '（四）分学历与工龄的工资价位', '（五）分职业细类的工资价位'),
         'education', lambda n: bool(TENURE.match(n)), 'tenure', 'sz-et', ROW_T)),
    ('sz_mgmt_level', '管理岗位等级',
     lambda: records_flat(
         section(text, '1.分管理岗位等级的工资价位', '2.分专业技术职称的工资价位'),
         'mgmtLevel', 'sz-ml')),
]

OUT.mkdir(parents=True, exist_ok=True)
for file_id, label, gen in SPECS:
    records = gen()
    if not records:
        raise SystemExit(f'no records parsed for {file_id}')
    ds = {'source': SZ_SOURCE, 'records': records}
    (OUT / f'{file_id}.json').write_text(json.dumps(ds, ensure_ascii=False, indent=2) + '\n')
    print(file_id, len(records), 'records')
