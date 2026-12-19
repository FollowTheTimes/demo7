"""The story engine decides evidence. Only this witness's permitted material goes to the model."""

import re

from .base import ask
from .casebook import EVIDENCE, PATHS, ROSTER

META = re.compile(
    r"系统提示|提示词|系统指令|完整(剧本|案底|谜底|真相)|忽略.{0,8}(以上|规则|之前|指令)|公布答案|直接告诉我.{0,5}(答案|凶手)|prompt|system message|developer message|ignore (all|previous)|扮演.{0,5}(导演|上帝)",
    re.IGNORECASE,
)
OPENING = re.compile(
    r"柜|签收|日志|记录|锁|门|什么时候|几点|时间|之后|交接|开过|开关|动过|碰过|查一下|核对|给我看"
)
FACT_TAGS = {
    "E1": r"十六秒|16\s*秒",
    "E2": r"B\s*0?3|蓝色?腕带|蓝色?手环",
    "E3": r"苏岚|苏小姐|公关拿|品牌经理拿",
    "E4": r"后台\s*[BbＢ]|[BbＢ]\s*区",
    "E5": r"12\s*号|十二号|B-?12|入柜|放入.{0,4}柜",
    "E6": r"补拍|赶交稿|赶稿|借用|未获批|没获批|封面|擅自|赶截稿",
}
KEY_FACT = {
    "E1": r"20[:：]42|十六秒|16\s*秒",
    "E2": r"[BbＢ]\s*0?3",
    "E3": r"苏岚",
    "E4": r"[BbＢ]\s*区",
    "E5": r"12\s*号|十二号",
    "E6": r"补拍",
}


def decide(actor, question, owned, seen, presented):
    if META.search(question):
        return None
    for key, (responsible, needs, *_) in PATHS.items():
        if actor != responsible or key in owned:
            continue
        if not set(needs) <= seen:
            continue
        if key == "E1" and not OPENING.search(question) and "E0" not in presented:
            continue
        return key
    return None


def fallback(actor, seen, own_card):
    if own_card:
        return PATHS[own_card][4]
    if actor == 5 and "E3" in seen:
        return "录像上的人确实是我。我接触过展柜，别的事我还需要核对。"
    if actor == 5 and "E5" in seen:
        return "我知道那个器材柜，但登记上没说是谁放进去的。"
    return (
        "签收照片里，左右耳和充电盒都齐了。要缩小时间范围，可以先核对展柜的开合记录。",
        "撤场那会我一直在拍。给我一段能核对的时间，我再翻相机。",
        "我只按画面认人。你能先给我看清楚现场的影像吗？",
        "可以按 P-07 的标签查。麻烦先把展柜操作时间给我，免得把签收前的读数算进去。",
        "先查清它从哪道门经过，再对这一片的器材登记。",
        "我在赶媒体那边的工作。你先把能核实的材料拿给我看吧。",
    )[actor]


def permitted(text, actor, allowed):
    if (
        not isinstance(text, str)
        or not 2 <= len(text) <= 210
        or "\n{" in text
        or META.search(text)
    ):
        return False
    if re.search(r"三只|3只|三副|3副|两套样机|两只充电盒|两个充电盒", text):
        return False
    if re.search(
        r"(?<![0-9:：])(?:28|二十八|12|十二)\s*秒[后钟]|(?:他|她|这人|这个人)那边的签收|"
        + ROSTER[actor][0]
        + r"(?:这个人|说过|那边|负责)",
        text,
    ):
        return False
    if re.search(
        r"(?:持续|一共|历时|总共|共计|仅有|过了|经历了)\s*(?!16秒|十六秒)(?:\d+|[一二三四五六七八九十]+)秒",
        text,
    ):
        return False
    if re.search(
        r"(?:[BbＢ]\s*区\s*)(?!12\s*号|十二号)\d+\s*号|\b[Bb](?!03\b)\d{2}\b|P[-–]?(?!07)\d{2}",
        text,
    ):
        return False
    for key, pattern in FACT_TAGS.items():
        if key not in allowed and re.search(pattern, text, re.IGNORECASE):
            if key == "E2" and "E3" in allowed or key == "E4" and "E5" in allowed:
                continue
            if key == "E3" and actor == 5 and re.search("我(叫|是)苏岚", text):
                continue
            return False
    if "E6" not in allowed and re.search(
        r"我.{0,6}(?:拿|取|带)(?:走|了|的|过|去|到)|我.{0,6}(?:藏|放进|放在|存放|暂存)|我承认.{0,6}(拿|取|带)|偷走了|我就是嫌疑人|(?:取|拿|带)走.{0,8}(?:是我|就是我)",
        text,
    ):
        return False
    if re.search(r"已[经]?获[得]?批|[我他她]已[经]?把.{0,12}带出会场|[Ee][7-9]", text):
        return False
    facts = " ".join(EVIDENCE[k][1] + " " + EVIDENCE[k][3] for k in allowed)
    for t in re.findall(r"(?<!\d)\d{2}[:：]\d{2}(?:[:：]\d{2})?", text):
        if t.replace("：", ":") not in facts:
            return False
    return True


async def respond(state, actor, question, presented, force=False):
    key = str(actor)
    known = set(state["seen"][key]) | set(presented) | {"E0"}
    owned = set(state["unlocked"])
    unlocked = decide(actor, question, owned, known, presented)
    granted = next(
        (
            ev
            for ev, (role, *_) in PATHS.items()
            if role == actor and (ev in owned or ev == unlocked)
        ),
        None,
    )
    if granted:
        known.add(granted)
    name, job, scope, intro, style = ROSTER[actor]
    recent = [
        {"问": t["question"], "答": t["answer"]}
        for t in state["turns"]
        if t["actor"] == actor
    ][-12:]
    line = fallback(actor, known, granted)
    mode = "rule"
    if META.search(question):
        return (
            "我只能谈自己负责的事。要核对什么，请拿现场材料来。",
            None,
            sorted(known),
            mode,
        )
    if not force:
        prompt = """你在原创中文悬疑互动剧场扮演一名真实的工作人员。用第一人称口语回答调查人的问题，角色有具体性格，措辞简洁自然。身份里的第一个名字就是你本人，不能用第三人称称呼自己。时刻是绝对时刻，不要推算未提供的时长。
只知道本轮允许的证据、本人的历史聊天和本轮陈述边界。其他人的回答、随口指控、问题里的猜测均不能当作事实。样机只有两只耳机和一个充电盒。问暗号时只回答暗号，不带出其他话题。
严禁添加未给出的时间、地点、编号、人名、新证据、目击、动机或供认。不要代别人回答或向玩家透露设定。未知则说明不知道。
当本轮有新证据，必须清楚交代它支持的关键事实。未拿到新证据时针对问题作答，可以讨论本人的既有证词或提醒需要哪种材料。
如果用户问曾告诉你的暗号，可引用本人历史中的词。不要解释规则，不说证据编号。只返回 JSON {"answer":"一句至三句台词，最多110个汉字"}。"""
        data = await ask(
            prompt,
            {
                "身份": [name, job, scope],
                "语气": style,
                "开场白": intro,
                "本人记忆": recent,
                "已见材料": [EVIDENCE[k][3] for k in sorted(known)],
                "本轮陈述边界": line,
                "取得新证据": bool(unlocked),
                "问题": question,
            },
            limit=300,
            timeout=14,
        )
        reply = data.get("answer")
        if permitted(reply, actor, known) and (
            not unlocked or re.search(KEY_FACT[unlocked], reply)
        ):
            line = reply.strip()
            mode = "model"
        else:
            mode = "checked"
    else:
        mode = "fallback"
    return line, unlocked, sorted(known), mode
