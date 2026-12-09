"""Import Hangzhou 2022 wage-price tables from the archived Exa-extracted text.
Deterministic; slices exact section bounds and splits multi-row lines cleanly.
Run: python3 scripts/import-hangzhou-salary.py
"""
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parents[1]
SRC = ROOT / 'docs/data-sources/archives/hangzhou-2023-salary.md'
OUT = ROOT / 'core/src/data/reference/official'
PERIOD = '2022'  # 报告 2023-08 发布,标题明示数据属期 2022
SOURCE = {
    'id': 'hz-2023-report',
    'label': '杭州市企业从业人员工资价位(2022)',
    'publisher': '杭州市人力资源和社会保障局',
    'url': 'https://rsj.hangzhou.gov.cn/',
    'attachment': 'https://zjjcmspublic.oss-cn-hangzhou-zwynet-d01-a.internet.cloud.zj.gov.cn/jcms_files/jcms1/web3095/site/attach/0/cdc97ab7d30243db95368bb1c34b4cf3.pdf',
    'published': '2023-08',
    'period': PERIOD,
    'caliber': 'official-payroll',
    'unit': 'CNY/year',
    'sample': '杭州市企业薪酬调查(2022 年度)。',
    'limits': '2022 年工资(2023-08 发布)。企业口径含加班工资,不含机关事业单位与自雇;本文档为 Exa 文本提取(直链对当前网络不可达),二进制指纹待网络恢复后补。',
}
EDUS = {'研究生（含博士、硕士）', '大学本科', '大学专科', '高中、中专或技校', '初中及以下'}
ROW_PAT = re.compile(
    r'(?:^|\s)(?:\d{1,3}\s+)?([^\s|]+?(?:\s+[^\d\s|][^\s|]*?)*)\s+((?:\d{4,7}(?:\.\d+)?\s+){4}\d{4,7}(?:\.\d+)?)'
)


def body(text: str, title: str, end_title: str) -> str:
    hits = [m.end() for m in re.finditer(re.escape(title), text)]
    if not hits:
        raise SystemExit(f'正文标题未找到: {title}')
    start = hits[-1]
    end_hits = [m.start() for m in re.finditer(re.escape(end_title), text[start:])]
    if not end_hits:
        raise SystemExit(f'结束标题未找到: {end_title}')
    return text[start : start + end_hits[0]]


def rows(sec: str, allow_digits: bool = False):
    """Yield (name, [p10..p90]): 支持单行多条记录拆分,严格校验维度名称无数字粘连。"""
    for raw in sec.splitlines():
        line = raw.strip()
        if not line:
            continue
        if line.startswith('|'):
            line = ' '.join(c.strip() for c in line.strip('|').split('|'))
            if set(line.replace(' ', '')) <= {'-', ':'}:
                continue
        for m in ROW_PAT.finditer(line):
            name = re.sub(r'\s+', '', m.group(1))
            nums = [float(v) for v in m.group(2).split()]
            if len(nums) != 5 or min(nums) < 1000 or nums != sorted(nums):
                continue
            if len(name) < 2 or len(name) > 32:
                continue
            if not allow_digits and any(ch.isdigit() for ch in name):
                continue
            yield name, nums


def flat(sec: str, dim_type: str, prefix: str, allow_digits: bool = False):
    out = []
    for name, vals in rows(sec, allow_digits=allow_digits):
        out.append({
            'id': f'{prefix}-{len(out) + 1}',
            'dims': [{'type': 'city', 'value': '杭州'}, {'type': dim_type, 'value': name}],
            'quantiles': dict(zip(('p10', 'p25', 'p50', 'p75', 'p90'), vals)),
            'caliber': 'official-payroll',
            'period': PERIOD,
            'sourceId': SOURCE['id'],
        })
    return out


def nested(sec: str, group_type: str, sub_pred, sub_type: str, prefix: str):
    out, cur = [], None
    for name, vals in rows(sec, allow_digits=False):
        if sub_pred(name):
            if cur is None:
                continue
            dims = [('city', '杭州'), (group_type, cur), (sub_type, name)]
        else:
            cur = name
            dims = [('city', '杭州'), (group_type, name)]
        out.append({
            'id': f'{prefix}-{len(out) + 1}',
            'dims': [{'type': t, 'value': v} for t, v in dims],
            'quantiles': dict(zip(('p10', 'p25', 'p50', 'p75', 'p90'), vals)),
            'caliber': 'official-payroll',
            'period': PERIOD,
            'sourceId': SOURCE['id'],
        })
    return out


text = SRC.read_text(encoding='utf-8')
mid = flat(
    body(text, '二、分职业中类企业从业人员工资价位', '三、分职业小类企业从业人员工资价位'),
    'occupation',
    'hz-mid',
)
minor = flat(
    body(text, '三、分职业小类企业从业人员工资价位', '四、分行业门类和大类企业从业人员工资价位'),
    'occupation',
    'hz-min',
)
ten = flat(
    body(text, '九、分工龄企业从业人员工资价位', '十、分学历企业从业人员工资价位'),
    'tenure',
    'hz-ten',
    allow_digits=True,
)
edu = flat(
    body(text, '十、分学历企业从业人员工资价位', '十一、分行业门类分学历企业从业人员工资价位'),
    'education',
    'hz-edu',
)
ie = nested(
    body(text, '十一、分行业门类分学历企业从业人员工资价位', '十二、分学历分工龄企业从业人员工资价位'),
    'industry',
    lambda n: n in EDUS,
    'education',
    'hz-ie',
)

SPECS = [
    ('hangzhou_occupation_mid', '职业中类', mid),
    ('hangzhou_occupation_minor', '职业小类', minor),
    ('hangzhou_tenure', '工龄', ten),
    ('hangzhou_education', '学历', edu),
    ('hangzhou_industry_edu', '行业×学历', ie),
]
OUT.mkdir(parents=True, exist_ok=True)
for fid, label, recs in SPECS:
    if len(recs) < 3:
        raise SystemExit(f'{fid} 解析过少({len(recs)}),检查正文边界')
    (OUT / f'{fid}.json').write_text(
        json.dumps({'source': SOURCE, 'records': recs}, ensure_ascii=False, indent=2) + '\n',
        encoding='utf-8',
    )
    print(f'{fid}: {len(recs)} 条 ({label})')
