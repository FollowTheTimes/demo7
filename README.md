# NOCTURNE · 消失的样机

20:40，弦光 ONE 发布会结束，唯一的工程样机 P-07 已经签收。五分钟后，展柜空了。六名工作人员还在现场。观众可以自由提问、交叉核对证词并投票结案。

![消失的样机开场](docs/cover.png)

## 现场怎么演

1. 点击「开始调查」。在右侧打开「样机交接单」，切换签收照片与空柜现场，确认时间窗。
2. 让观众点一名证人。尝试问「签收之后，展柜开过几次？」。角色可以接受文字或按住说话，转写后还能修改。
3. 点击物证旁的「出示」，也可以把卡片拖到头像上。选好证人，输入或点选一句问题，点击发送。证人只会记住自己收到的材料。
4. 在「证据关系」按时间查看原始记录。在「证词对照」并排查看任意两轮原话，标记存疑。卡住时点右上角灯泡，第三层提示可直接填好证人、材料和问句。
5. 主持人录入举手票数，选定人物、位置、动机及依据。可以继续调查、完整破案或确认提前揭晓。回放支持暂停、逐条查看和回读本局问答。

![询问席](docs/question.png)

## 智能体和案件规则

React 与 TypeScript 实现询问席、物证卡、对证和复盘。FastAPI 与 SQLite 保存单局进度。六位角色共用一个模型，各自只接收本人最近十二轮对话及允许的证据。服务器决定物证是否解锁和结论是否成立。模型负责本轮角色表达，不能凭空增加物证或修改计票。时间、编号、越界供认及关键事实分别校验，越界回答改用已审核台词并标注。自然语言检查无法穷尽所有改述，判断时请以物证原件为准。

- 每轮有独立标识，网络重试不会重复入档。模型超时可重试或明确选择「使用保底台词」。想离线体验时可以直接走保底路径。
- 询问记录和证据存放在本机 `.runtime/`，浏览器记住本局入口和投票草稿。重新开局后界面使用全新会话，旧案不会继续发言。旧记录仍在本机数据库。
- 朗读默认关闭，右上角可开启。中文语音、音高及语速由浏览器和操作系统提供，实际可用声线数量取决于设备。语音识别可能连接浏览器厂商的语音服务。应用不保存原始录音。向模型发出的文字会发送给配置的模型服务，请勿输入隐私信息。
- 人物、照片、场地及案件均为虚构，影像为原创生成素材。监控和连拍以带时间的关键帧呈现。正式前端只收到本局已开放的材料。公开仓库的剧本、研发文档和测试含谜底，演示时请仅投屏应用页面。

## 本地运行

需要 Python 3.11+、Node.js 22.18+ 或 24、npm，以及一套兼容 Chat Completions 的模型服务。Windows 可直接双击 `start.cmd`。其他平台在项目根目录执行以下命令。

```sh
python -m venv .venv
# macOS / Linux
source .venv/bin/activate
# Windows PowerShell 改用 .\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
npm ci
npm run build
python run.py
```

浏览器访问 [http://127.0.0.1:8767](http://127.0.0.1:8767)。服务默认仅绑定本机，Ctrl+C 停止。前端改动后需重新构建。开发时也可在后端运行期间执行 `npm run dev`。

### 模型配置

在项目根目录新建被 Git 忽略的 `apikey.txt`，按下列格式填写，值不用引号。也可设置环境变量 `AGENT_API_KEY`、`AGENT_BASE_URL` 和 `AGENT_MODEL`。示例里的密钥为空，需要自行填写。模型请求仅由 Python 后端发出。

```yaml
base-url: https://dashscope.aliyuncs.com/compatible-mode/v1
chat-path: /chat/completions
model-name: qwen4-35b-a3b
api-key:
```

当本地目录名恰为 `C1` 时，应用也能读取上一级目录的同名配置。优先级为环境变量、当前项目文件、上一级文件。服务不对公网提供访问，不要把密钥放进前端或提交历史。真实调用会消耗你的模型额度。

### 验证

```sh
npm test
python -m pytest -q
npm run build
# 以下两项需已运行的服务、联网和有效密钥，会产生真实模型调用
python tests/live.py
npm run e2e
```

Windows 浏览器测试默认使用 Edge。其他系统执行 `npx playwright install chromium`，可用 `BROWSER_CHANNEL` 指定可用渠道。运行状态与测试产物均被 Git 忽略。

[实测记录](test-reports/验收报告.md) · [产品需求（含谜底）](PRD.md) · [上一幕 · 三维发布](https://github.com/FollowTheTimes/demo6) · [第一幕 · 任务指挥](https://github.com/FollowTheTimes/demo5)
