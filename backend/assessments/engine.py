from __future__ import annotations

import json
from collections import Counter
from html import escape
from pathlib import Path
from typing import Any, Optional

DATA_PATH = Path(__file__).with_name("assessment_data.json")
DATA = json.loads(DATA_PATH.read_text(encoding="utf-8"))

LIKERT_5_OPTIONS = [
    {"label": "很不赞同", "value": 1},
    {"label": "不赞同", "value": 2},
    {"label": "难以判断", "value": 3},
    {"label": "赞同", "value": 4},
    {"label": "很赞同", "value": 5},
]
LIKERT_10_OPTIONS = [{"label": str(i), "value": i} for i in range(1, 11)]
YES_NO_OPTIONS = [{"label": "A. 是", "value": 1}, {"label": "B. 否", "value": 0}]
INTEREST_DIMS = ["现实型 R", "研究型 I", "艺术型 A", "社会型 S", "企业型 E", "常规型 C"]
STUDY_CATEGORIES = ["人文", "社会", "理科", "工科", "农业", "医科", "家政", "教育", "艺术", "体育"]

VALUE_DESCRIPTIONS = {
    "技术/职能型": "重视专业技能成长、技术深耕和在特定领域持续精进。",
    "管理型": "追求承担组织管理责任，愿意整合资源、领导团队并对结果负责。",
    "自主/独立型": "重视自由、自主安排和摆脱组织限制的工作方式。",
    "安全/稳定型": "重视长期稳定、保障、可预期发展和固定环境。",
    "服务型": "重视帮助他人、改善社会或服务重要价值目标。",
    "挑战型": "喜欢竞争、困难任务和解决看似无法解决的问题。",
    "生活型": "重视事业、家庭和个人生活方式之间的平衡。",
    "创造型": "重视创造产品、开创新事业和将想法落地。",
}
MBTI_POLES = {"E/I": ("E", "I"), "S/N": ("S", "N"), "T/F": ("T", "F"), "J/P": ("J", "P")}
MBTI_DESCRIPTIONS = {
    "ISTJ": "务实可靠，重视规则、责任与稳定执行。",
    "ISFJ": "细致体贴，重视支持他人和稳定秩序。",
    "INFJ": "有洞察力，重视意义、愿景与帮助他人成长。",
    "INTJ": "独立理性，擅长系统规划和长期策略。",
    "ISTP": "务实灵活，擅长分析问题和动手解决。",
    "ISFP": "温和敏感，重视个人价值和实际体验。",
    "INFP": "理想主义，重视内在一致性和创造表达。",
    "INTP": "分析型，喜欢抽象问题和独立思考。",
    "ESTP": "行动导向，喜欢机会、挑战和现实反馈。",
    "ESFP": "热情灵活，喜欢人与活动中的即时体验。",
    "ENFP": "富有创意，善于发现可能性并连接他人。",
    "ENTP": "机敏好奇，喜欢辩论、创新和解决难题。",
    "ESTJ": "组织能力强，重视效率、秩序和明确目标。",
    "ESFJ": "合作负责，重视关系、照顾和团队和谐。",
    "ENFJ": "善于鼓舞他人，重视成长、协作和价值引导。",
    "ENTJ": "目标明确，擅长领导、规划和推动系统改进。",
}


def _q(text: str, dimension: str, options: list[dict[str, Any]]) -> dict[str, Any]:
    return {"text": text, "dimension": dimension, "options": options}


def build_assessments() -> dict[str, dict[str, Any]]:
    return {
        "career_maturity": {
            "title": "职业成熟度量表",
            "category": "职业测评",
            "description": "根据真实量表题目评估职业信息应用、职业认知、自我认知、个人调适、职业态度、价值观念、职业选择和条件评估。",
            "questions": [_q(text, "职业成熟度", LIKERT_5_OPTIONS) for text in DATA["career_maturity_questions"]],
        },
        "career_values": {
            "title": "职业价值倾向测量",
            "category": "职业测评",
            "description": "基于职业锚理论，评估技术/职能、管理、自主、安全、服务、挑战、生活和创造八种职业价值倾向。",
            "questions": [_q(text, "职业价值倾向", LIKERT_10_OPTIONS) for text in DATA["values_questions"]],
        },
        "study_choice": {
            "title": "升学选择测验",
            "category": "升学测评",
            "description": "通过 45 组 A/B 活动偏好，识别人文、社会、理科、工科、农业、医科、家政、教育、艺术、体育等升学兴趣范畴。",
            "questions": [
                _q(
                    f"{a} / {b}",
                    "升学兴趣",
                    [
                        {"label": f"A. {a}", "value": 1},
                        {"label": f"B. {b}", "value": 2},
                        {"label": "△. 两者都可以", "value": 3},
                    ],
                )
                for a, b in DATA["study_pairs"]
            ],
        },
        "holland_interest": {
            "title": "职业兴趣测量",
            "category": "兴趣测评",
            "description": "基于霍兰德六型职业兴趣理论，评估现实型、研究型、艺术型、社会型、企业型和常规型兴趣倾向。",
            "questions": [_q(text, INTEREST_DIMS[i % 6], YES_NO_OPTIONS) for i, text in enumerate(DATA["interest_items"])],
        },
        "personality_type": {
            "title": "职业人格类型测量",
            "category": "人格测评",
            "description": "通过 60 道二选一题目评估 E/I、S/N、T/F、J/P 四组职业人格偏好，并生成类似 MBTI 的类型结果。",
            "questions": DATA["mbti_items"],
        },
    }


ASSESSMENTS = build_assessments()


def answers_map(answers: list[dict[str, int]]) -> dict[int, int]:
    return {item["question_id"]: item["value"] for item in answers}


def score_assessment(code: str, answers: list[dict[str, int]]) -> dict[str, Any]:
    values = answers_map(answers)
    if code == "career_maturity":
        dimensions = {}
        for name, items in DATA["career_maturity_dims"].items():
            total = 0
            for idx in items:
                raw = values.get(abs(idx), 3)
                total += 6 - raw if idx < 0 else raw
            dimensions[name] = round(total / len(items), 2)
        overall = round(sum(dimensions.values()) / len(dimensions), 2)
        level = "较成熟" if overall >= 3 else "欠成熟"
        low = [name for name, value in dimensions.items() if value < 3]
        recommendation = "建议优先关注：" + ("、".join(low) if low else "保持优势维度并形成行动计划。")
        return report_payload(code, overall, level, dimensions, f"总体职业成熟度平均分为 {overall}，{level}。", recommendation)

    if code == "career_values":
        dimensions = {
            name: round(sum(values.get(i, 1) for i in items) / len(items), 2)
            for name, items in DATA["values_dims"].items()
        }
        top = sorted(dimensions.items(), key=lambda x: x[1], reverse=True)[:3]
        recommendation = "前三项倾向：" + "、".join(f"{k}({v})" for k, v in top)
        return report_payload(code, top[0][1], top[0][0], dimensions, f"最突出的职业价值倾向是{top[0][0]}。", recommendation, VALUE_DESCRIPTIONS)

    if code == "study_choice":
        counter = Counter()
        for idx, value in values.items():
            a_cat, b_cat = DATA["study_category_map"][idx - 1]
            if value == 1:
                counter[a_cat] += 2
            elif value == 2:
                counter[b_cat] += 2
            elif value == 3:
                counter[a_cat] += 1
                counter[b_cat] += 1
        dimensions = {name: counter.get(name, 0) for name in STUDY_CATEGORIES}
        top = sorted(dimensions.items(), key=lambda x: x[1], reverse=True)[:3]
        level = "特别感兴趣" if top[0][1] >= 13 else "感兴趣" if top[0][1] >= 10 else "兴趣待探索"
        return report_payload(code, top[0][1], level, dimensions, f"最高兴趣范畴为{top[0][0]}，得分 {top[0][1]}。", "得分 10 及以上代表感兴趣，13 及以上代表特别感兴趣。")

    if code == "holland_interest":
        dimensions = {name: 0 for name in INTEREST_DIMS}
        for idx, value in values.items():
            if value == 1:
                dimensions[INTEREST_DIMS[(idx - 1) % 6]] += 1
        top = sorted(dimensions.items(), key=lambda x: x[1], reverse=True)[:3]
        holland = "".join(item[0].split()[-1] for item in top)
        return report_payload(code, top[0][1], holland, dimensions, f"霍兰德兴趣代码为 {holland}。", "建议结合前三项兴趣类型筛选专业和职业环境。")

    if code == "personality_type":
        poles = {"E": 0, "I": 0, "S": 0, "N": 0, "T": 0, "F": 0, "J": 0, "P": 0}
        for idx, value in values.items():
            dim = ["E/I", "S/N", "T/F", "J/P"][(idx - 1) % 4]
            a, b = MBTI_POLES[dim]
            poles[a if value == 1 else b] += 1
        mbti = "".join([
            "E" if poles["E"] >= poles["I"] else "I",
            "S" if poles["S"] >= poles["N"] else "N",
            "T" if poles["T"] >= poles["F"] else "F",
            "J" if poles["J"] >= poles["P"] else "P",
        ])
        dimensions = {
            "外向 E": poles["E"],
            "内向 I": poles["I"],
            "感觉 S": poles["S"],
            "直觉 N": poles["N"],
            "思考 T": poles["T"],
            "情感 F": poles["F"],
            "判断 J": poles["J"],
            "知觉 P": poles["P"],
        }
        return report_payload(code, max(poles.values()), mbti, dimensions, f"职业人格类型倾向为 {mbti}。", MBTI_DESCRIPTIONS.get(mbti, "建议结合人格偏好理解适合的学习、沟通和职业环境。"))

    return report_payload(code, 0, "未配置", {}, "该测评尚未配置专用评分规则。", "请联系咨询师进行人工解释。")


def report_payload(code: str, score: float, level: str, dimensions: dict[str, float], summary: str, recommendation: str, descriptions: Optional[dict[str, str]] = None) -> dict[str, Any]:
    top = sorted(dimensions.items(), key=lambda x: x[1], reverse=True)[:3]
    actions = [
        "未来 7 天：阅读报告中的前三个高分维度，并记录与自己经历相符的例子。",
        "未来 30 天：围绕最高维度选择 2 个专业或职业方向做资料搜集。",
        "如结果与你的自我感受差异较大，建议预约咨询师进行报告解读。",
    ]
    return {
        "score": score,
        "level": level,
        "dimensions": dimensions,
        "summary": summary,
        "recommendation": recommendation,
        "top_dimensions": top,
        "dimension_descriptions": descriptions or {},
        "actions": actions,
        "chart": [{"label": key, "value": value} for key, value in dimensions.items()],
    }


def printable_report_html(report: dict[str, Any]) -> str:
    dimensions = report.get("dimensions") or {}
    max_value = max([float(v) for v in dimensions.values()] + [1.0])
    bars = "".join(
        f'<div class="bar"><span>{escape(str(key))}</span><i style="width:{min(100, float(value) / max_value * 100)}%"></i><b>{escape(str(value))}</b></div>'
        for key, value in dimensions.items()
    )
    actions = "".join(f"<li>{escape(str(item))}</li>" for item in (report.get("actions") or []))
    return f"""<!doctype html>
<html>
<head>
<meta charset="utf-8">
<title>{escape(str(report.get('title', '测评报告')))}</title>
<style>
body {{ font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; color: #1f2a44; margin: 0; background: #eef3f8; }}
.page {{ max-width: 860px; margin: 32px auto; background: white; padding: 48px; border-radius: 22px; box-shadow: 0 18px 60px #ccd6e6; }}
h1 {{ color: #123a6d; margin-top: 18px; }}
.meta {{ display: grid; grid-template-columns: 1fr 1fr; gap: 12px; color: #60708a; }}
.notice {{ background: #f4f8ff; border-left: 4px solid #245dd8; padding: 14px; margin: 22px 0; }}
.bar {{ display: grid; grid-template-columns: 150px 1fr 52px; gap: 12px; align-items: center; margin: 12px 0; }}
.bar i {{ height: 12px; background: linear-gradient(90deg, #245dd8, #28c6ff); border-radius: 99px; }}
button {{ padding: 10px 16px; border: 0; border-radius: 12px; background: #245dd8; color: white; font-weight: 700; }}
@media print {{ body {{ background: white; }} button {{ display: none; }} .page {{ box-shadow: none; margin: 0; border-radius: 0; }} }}
</style>
</head>
<body>
<main class="page">
<button onclick="window.print()">打印 / 另存为 PDF</button>
<h1>{escape(str(report.get('title', '测评报告')))}</h1>
<div class="meta">
<span>报告编号：{escape(str(report.get('report_no', '')))}</span>
<span>用户：{escape(str(report.get('user_name', '')))}</span>
<span>测评：{escape(str(report.get('questionnaire_title', '')))}</span>
<span>生成时间：{escape(str(report.get('created_at', '')))}</span>
</div>
<div class="notice">本报告基于在线测评自动生成，仅供自我了解、升学/职业规划和咨询辅助参考，不替代专业诊断。</div>
<h2>结果摘要</h2>
<p>{escape(str(report.get('summary', '')))}</p>
<h2>维度图形化结果</h2>
{bars}
<h2>行动建议</h2>
<p>{escape(str(report.get('recommendation', '')))}</p>
<ol>{actions}</ol>
</main>
</body>
</html>"""
