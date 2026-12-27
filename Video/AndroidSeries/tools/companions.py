"""Create transcripts, subtitles and FFmpeg chapters from the voice timeline."""
import json
import math
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FPS = 30
PANELS = [
    ("现场", "片头展示本课问题与主题插图，依次点亮下方三组提示。"),
    ("角色", "顺着横向箭头，逐一辨认三组图标各代表什么。"),
    ("图解", "对照左侧原图，按右边的三条提示读图。"),
    ("原理", "沿着阶梯形连线，从左上向右下逐层展开。"),
    ("推演", "对照左侧插图，逐行追踪右侧的条件和变化。"),
    ("源码", "在源码索引中逐行突出本节术语，跟随旁白定位对应职责。"),
    ("边界", "先读上方的提示，再对照下方两项，检查条件是否成立。"),
    ("排查", "结合右侧案例图，依次检查左侧列出的三项线索。"),
    ("回顾", "跟随三个编号，从左到右复述这一课的判断过程。"),
    ("思考", "先看问题，再逐项揭开提示。问号变为叹号时核对答案。"),
]


def version(n):
    if n == 29:
        return "按 AOSP Android 14.0.0_r1 的 SystemUI 讲解。Android 4.2 的通知入口和窗口组织方式不同，大屏与厂商定制也可能改变布局。"
    if n == 30:
        return "最近任务与手势跟读 AOSP Android 14 的 Launcher3 和 Quickstep。Android 4.2 的三键导航与 Android 15 的边到边布局另有适用条件。"
    if 33 <= n <= 42:
        details = [
            "接收算式的动作和数据格式取决于具体计算器的声明。",
            "对照新版时要区分同名安装器界面和 PackageInstaller.Session 安装会话。",
            "新版设置存储的文件和持久化方式可能变化，旧版数据库路径仅供源码跟读。",
            "新版的无线开关和扫描能力还取决于调用方身份、目标版本和授权。",
            "新版显示服务、亮度范围与自动调节策略可能不同。",
            "在新版系统上需另查默认拨号应用与 Telecom 的分工。",
            "在新版系统上还要核对默认短信应用的角色与写入权限。",
            "对照第 49 课的 Android 14 Launcher3，注意模型加载与桌面绑定的顺序。",
            "对照第 50 课的 Android 14 Launcher3，注意拖放回调和写回位置。",
            "Android 10 已弃用 Beam，实体标签读取和 NDEF 解析需单独看待。",
        ]
        return "本课跟读基于 Android 4.2 的 CyanogenMod 10.1。" + details[n-33]
    if n == 45:
        return "本课讲解 CyanogenMod 10.1 的历史实现。新版 Android 的应用授权机制与这里的授权流程不同。"
    if 43 <= n <= 47:
        return "早期设备与采用动态分区、A/B 更新的设备可能有不同的镜像和启动布局。请按目标设备的分支、配置和出厂版本读图。"
    if 48 <= n <= 51:
        return "本课跟读 AOSP Android 14.0.0_r1 的 Launcher3。旧版 Launcher2 见第 40、41 课。厂商桌面、导航模式和最近任务实现可能不同。"
    return "图中提到的类名、接口与调用关系以仓库对应章节的源码版本为准。对照新版 Android 时请先核对系统分支、应用目标版本及设备实现。"


def references():
    readme = ROOT.parents[1] / "README.md"
    refs, labels = {}, {}
    if readme.is_file():
        for part in re.split(r"(?m)^### (?=\d\d\s)", readme.read_text(encoding="utf-8-sig"))[1:]:
            match = re.search(r"!\[([^\]]*)\]\(\./([^)]+)\)", part)
            if match:
                refs[part[:2]] = (part[2:].splitlines()[0].strip(), *match.groups())
    # The title card uses bilingual topic labels in place of the first scene's nodes.
    topics = ROOT / "src" / "topics.js"
    if topics.is_file():
        for row in re.findall(r"(?:^|\x60)(\d\d\|[^\x60\n]+)", topics.read_text(encoding="utf-8"), re.M):
            items = row.split("|")
            if len(items) == 9:
                labels[items[0]] = [f"{a}（{b}）" for a, b in zip(items[3:6], items[6:])]
    return refs, labels


def stamp(ms, sep="."):
    t, milli = divmod(ms, 1000)
    mins, secs = divmod(t, 60)
    hours, mins = divmod(mins, 60)
    return f"{hours:02d}:{mins:02d}:{secs:02d}{sep}{milli:03d}"


def tc(frame):
    return stamp(round(frame * 1000 / FPS))


def escape(text):
    return re.sub(r"([\\;#=\n])", lambda m: "\\" + m[0], text.replace("\r", ""))


def node_frames(scene):
    # Mirror film.js: round half up and prefer nearby caption starts.
    length = scene["frames"]
    starts = [math.floor(a * FPS + 0.5) for a, _, _ in scene["captions"]]
    yield scene["offset"]
    for j in (1, 2):
        goal = length * j / 3
        a = min(starts, key=lambda f: abs(f - goal))
        cut = math.floor(goal + 0.5) if abs(a - goal) > length * 0.115 else a
        yield scene["offset"] + cut


def write(path, text):
    data = text.encode("utf-8")
    if not path.exists() or path.read_bytes() != data:
        temp = path.with_suffix(path.suffix + ".tmp")
        temp.write_bytes(data)
        temp.replace(path)


def generate(path, refs, opening):
    ep = json.loads(path.read_text(encoding="utf-8-sig"))
    key, frames, scenes = ep["id"], ep["frames"], ep["scenes"]
    if key != path.stem or len(scenes) != 10 or scenes[0]["offset"] != 0:
        raise ValueError(f"Invalid lesson or scene count in {path}")
    chapter, picture, image_path = refs.get(key, (ep["title"], "", ""))
    doc = [
        f"# Android 系统精读 · 第 {key} 课　{ep['title']}",
        ep["sub"],
        f"**片长**　`{tc(frames)}`　·　30 帧/秒　·　10 节",
        f"**图文来源**　本课依照 Android-System-Framework 仓库 README.md 第 {key} 课《{chapter}》原文及示意图编写。案例中的假设和演算用于理解原理。",
        "**版本说明**　" + version(int(key)),
        "## 章节导航",
        "时间码从成片开头起算，精确到毫秒。分镜表记录各项提示开始突出的时刻。",
    ]
    nav = ["| 节次 | 开始 | 结束 | 小节 |", "| --- | --- | --- | --- |"]
    body, subtitles, metadata = [], [], [";FFMETADATA1"]
    prev = 0
    for i, sc in enumerate(scenes):
        start, name = sc["offset"], sc["name"]
        end = scenes[i+1]["offset"] if i < 9 else frames
        if end <= start or end-start != sc["frames"] or len(sc["nodes"]) != 3:
            raise ValueError(f"Inconsistent timeline or nodes at {key}/{i+1}")
        phase, direction = PANELS[i]
        if (key=="29" and i in (1,3,4,5,6,7)) or (key=="30" and i in (3,4,5,6)):
            direction=PANELS[2][1]
        num = f"{i+1:02d}"
        metadata.extend(("", "[CHAPTER]", f"TIMEBASE=1/{FPS}", f"START={start}", f"END={end}",
                         "title=" + escape(name)))
        nav.append(f"| {num} · {phase} | `{tc(start)}` | `{tc(end)}` | {name} |")
        body.extend((f"## {num}　{name}", f"`{tc(start)} – {tc(end)}`　·　{phase}", "**分镜**　" + direction))
        if i == 2 and image_path:
            body.append(f"**原图**　{picture}（仓库路径 `{image_path}`）")
        labels = sc["nodes"]
        if i == 0 and key in opening:
            body.append("**本节线索**　" + "　·　".join(labels))
            labels = opening[key]
        table = ["| 高亮时间 | 画面重点 |", "| --- | --- |"]
        for at, label in zip(node_frames(sc), labels):
            table.append(f"| `{tc(at)}` | {label} |")
        body.extend(("\n".join(table), "**旁白**", sc["words"]))
        for a, b, text in sc["captions"]:
            t0, t1 = (round(1000 * (start / FPS + t)) for t in (a, b))
            if not prev <= t0 < t1 <= round(end * 1000 / FPS):
                raise ValueError(f"Bad caption interval at {key}/{i+1}: {a} to {b}")
            prev = t1
            subtitles.append(f"{len(subtitles)+1}\n{stamp(t0, ',')} --> {stamp(t1, ',')}\n{text}")
    folder = ROOT / "out" / key
    folder.mkdir(parents=True, exist_ok=True)
    doc.extend(("\n".join(nav), *body))
    write(folder / f"Android{key}.md", "\n\n".join(doc) + "\n")
    write(folder / f"Android{key}.srt", "\n\n".join(subtitles) + "\n\n")
    write(folder / "chapters.ffmeta", "\n".join(metadata) + "\n")
    return len(subtitles)


if __name__ == "__main__":
    refs, opening = references()
    files = sorted((ROOT / "src" / "data").glob("[0-9][0-9].json"))
    count = sum(generate(path, refs, opening) for path in files)
    print(f"Created or verified {len(files)} sets, {len(files)*10} chapters, {count} subtitles.")
