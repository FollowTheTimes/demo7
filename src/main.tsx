import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowRight,
  AudioLines,
  ChevronRight,
  FileSearch,
  Lightbulb,
  MessagesSquare,
  NotebookTabs,
  RotateCcw,
  Share2,
  Volume2,
  VolumeX,
  Vote as VoteIcon,
  X,
} from 'lucide-react'
import { api } from './api'
import { Board, Compare, Exhibit, Portrait } from './Dossier'
import { Interview, type Question } from './Interview'
import { Replay, Verdict } from './Verdict'
import { type Case, type Card, type Hint, type Turn, toggle } from './case'
import { silence, speak } from './speech'
import './style.css'
import './files.css'
import './mobile.css'

const storage = 'nocturne-current'
const tabs = ['询问席', '证据关系', '证词对照', '结案投票']
const symbols = [MessagesSquare, Share2, NotebookTabs, VoteIcon]
const Brand = () => (
  <div className="brand">
    <img alt="" src="/mark.svg" />
    NOCTURNE
  </div>
)
const reason = (e: unknown) => (e instanceof Error ? e.message : '暂时无法连接案件服务。')

function Cover({ start, saved, busy }: { start: (resume: boolean) => void; saved: boolean; busy: boolean }) {
  return (
    <div className="cover">
      <header>
        <Brand />
        <span>交互推理剧场　 /　第一案</span>
      </header>
      <main>
        <div className="fileNum">
          <i /> CASE　01　 /　 P–07
        </div>
        <h1>消失的样机</h1>
        <div className="lead">
          <p>
            <time>20:40</time>
            <span>弦光 ONE 发布会落幕，唯一一套工程样机签收归柜。</span>
          </p>
          <p>
            <time>20:45</time>
            <span>工作人员准备封箱时，发现展柜空了。</span>
          </p>
        </div>
        <p className="tease">六个人还在现场。谁拿走了它，又藏在了哪里？</p>
        <div className="actionRow">
          <button className="goldBtn" disabled={busy} onClick={() => start(saved)}>
            {saved ? '继续上次调查' : '开始调查'} <ArrowRight size={19} />
          </button>
          {saved && (
            <button className="lineBtn" disabled={busy} onClick={() => start(false)}>
              重新开局
            </button>
          )}
        </div>
      </main>
      <footer>
        <div className="faces">
          {Array.from({ length: 6 }, (_, i) => (
            <Portrait key={i} n={i} />
          ))}
        </div>
        <div>6 名在场者　 /　约 8 分钟</div>
        <div className="caption">
          <i /> 现场影像　·　上海　20:45
        </div>
      </footer>
    </div>
  )
}

function App() {
  const [c, setCase] = useState<Case | null>(null)
  const [saved, remember] = useState(!!localStorage.getItem(storage))
  const [tab, setTab] = useState(0),
    [actor, setActor] = useState(0)
  const [selected, select] = useState<string[]>([]),
    [question, draft] = useState('')
  const [mute, muteNow] = useState(localStorage.getItem('p07-sound') !== 'on')
  const [item, open] = useState<Card | null>(null),
    [confirm, reset] = useState(false)
  const [notice, tell] = useState(''),
    [busy, saving] = useState(false)
  const [pending, setPending] = useState<Question | null>(null)
  const [failure, failed] = useState<{ data: Question; reason: string } | null>(null)
  const [hint, showHint] = useState<(Hint & { level: number }) | null>(null)
  const [dismissed, dismiss] = useState(0)
  const generation = useRef(0)
  const context = useRef({ actor, tab, mute })
  context.current = { actor, tab, mute }
  const locked = busy || !!pending
  const route = 'cases/' + c?.id + '/'
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        open(null)
        reset(false)
        showHint(null)
        tell('')
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  useEffect(() => {
    silence()
    window.scrollTo(0, 0)
  }, [tab, actor, c?.id])
  async function start(resume: boolean) {
    if (!resume && saved && !confirm) {
      reset(true)
      return
    }
    const gen = ++generation.current
    reset(false)
    tell('')
    saving(true)
    silence()
    setPending(null)
    failed(null)
    try {
      const data = resume
        ? await api<Case>('cases/' + localStorage.getItem(storage))
        : await api<Case>('cases', {})
      if (gen !== generation.current) return
      const old = localStorage.getItem(storage)
      if (old && old !== data.id) localStorage.removeItem('p07-vote-' + old)
      localStorage.setItem(storage, data.id)
      remember(true)
      setCase(data)
      setTab(0)
      setActor(data.turns.at(-1)?.actor ?? 0)
      draft('')
      select([])
      showHint(null)
      dismiss(0)
      open(null)
    } catch (e) {
      tell(reason(e))
      if (resume && reason(e).includes('失效')) {
        localStorage.removeItem(storage)
        remember(false)
      }
    } finally {
      if (gen === generation.current) saving(false)
    }
  }
  async function save(path: string, body: unknown) {
    if (locked) return
    const gen = generation.current
    saving(true)
    tell('')
    try {
      const next = await api<Case>(route + path, body)
      if (gen === generation.current) {
        setCase(next)
        if (next.solution) {
          silence()
          showHint(null)
          failed(null)
        }
      }
    } catch (e) {
      if (gen === generation.current) tell(reason(e))
    } finally {
      if (gen === generation.current) saving(false)
    }
  }
  function flag(t: Turn) {
    void save('doubt', { turnId: t.turnId, doubt: !c?.doubts.includes(t.turnId) })
  }
  function talk(n: number, cards: string[] = [], text = '') {
    silence()
    setTab(0)
    setActor(n)
    draft(text)
    select(cards)
    open(null)
    showHint(null)
    tell('')
  }
  async function ask(data: Question, fallback = false) {
    if (locked) return
    const gen = generation.current
    failed(null)
    setPending(data)
    showHint(null)
    silence()
    tell('')
    if (data.actor === actor) {
      draft('')
      select([])
    }
    try {
      const next = await api<Case>(route + 'turns', { ...data, fallback })
      if (gen !== generation.current) return
      setCase(next)
      const turn = next.turns.find((t) => t.turnId === data.turnId)!
      if (context.current.actor === data.actor && context.current.tab === 0)
        speak(turn.answer, context.current.mute, data.actor)
      else tell(next.cast[data.actor].name + '已回复。' + (turn.unlock ? '获得 ' + turn.unlock + '。' : ''))
      if (turn.unlock) dismiss(0)
    } catch (e) {
      if (gen === generation.current) failed({ data, reason: reason(e) })
    } finally {
      if (gen === generation.current) setPending(null)
    }
  }
  async function guide(level: number) {
    const gen = generation.current
    try {
      const clue = await api<Hint>(route + 'hint', { level })
      if (gen === generation.current) showHint({ ...clue, level })
    } catch (e) {
      if (gen === generation.current) tell(reason(e))
    }
  }
  function sound() {
    if (!mute) silence()
    muteNow(!mute)
    localStorage.setItem('p07-sound', mute ? 'on' : 'off')
  }
  return (
    <>
      {!c ? (
        <Cover start={start} saved={saved} busy={busy} />
      ) : (
        <div className="workspace" key={c.id}>
          <header className="top">
            <Brand />
            {!c.solution ? (
              <nav>
                {tabs.map((s, i) => {
                  const Icon = symbols[i]
                  return (
                    <button key={i} aria-current={i === tab ? 'page' : undefined} onClick={() => setTab(i)}>
                      <Icon size={17} />
                      {s}
                    </button>
                  )
                })}
              </nav>
            ) : (
              <div className="kicker">案卷 P–07　/　已揭晓</div>
            )}
            <div className="tools">
              {!c.solution && (
                <>
                  <button
                    title={mute ? '开启朗读' : '关闭朗读'}
                    aria-label={mute ? '开启朗读' : '关闭朗读'}
                    onClick={sound}
                  >
                    {mute ? <VolumeX /> : <Volume2 />}
                  </button>
                  <button aria-label="提示" onClick={() => guide(1)}>
                    <Lightbulb />
                    <span>提示</span>
                  </button>
                </>
              )}
              <button title="重新开局" aria-label="重新开局" onClick={() => reset(true)}>
                <RotateCcw />
              </button>
            </div>
          </header>
          {c.solution ? (
            <Replay c={c} open={open} reset={() => reset(true)} />
          ) : (
            <>
              {tab === 0 && (
                <Interview
                  {...{
                    c,
                    actor,
                    selected,
                    question,
                    draft,
                    talk,
                    open,
                    flag,
                    tell,
                    locked,
                    pending,
                    ask,
                    mute,
                  }}
                  change={(id) => select(toggle(selected, id))}
                />
              )}
              {tab === 1 && <Board c={c} open={open} talk={talk} />}
              {tab === 2 && <Compare c={c} flag={flag} />}
              {tab === 3 && (
                <Verdict
                  c={c}
                  busy={locked}
                  submit={(v) => save('verdict', v)}
                  reveal={(early, v) => save('reveal', { early, votes: v.votes })}
                  back={() => setTab(0)}
                />
              )}
              {failure && (
                <div className="bubble error" role="alert">
                  <span>
                    {c.cast[failure.data.actor].name}　·　{failure.reason}
                  </span>
                  <button className="lineBtn" onClick={() => ask(failure.data)}>
                    重试
                  </button>
                  <button className="lineBtn" onClick={() => ask(failure.data, true)}>
                    使用保底台词
                  </button>
                  <button
                    aria-label="取消重试"
                    onClick={() => {
                      talk(failure.data.actor, failure.data.presented, failure.data.question)
                      failed(null)
                    }}
                  >
                    <X size={16} />
                  </button>
                </div>
              )}
              {!hint &&
                !pending &&
                !failure &&
                tab === 0 &&
                c.dry >= 2 &&
                c.dry > dismissed &&
                c.cards.length < 7 && (
                  <div className="bubble nudge">
                    <button onClick={() => guide(1)}>
                      <Lightbulb size={17} />
                      没有新线索，换个方向 <ChevronRight size={16} />
                    </button>
                    <button aria-label="关闭建议" onClick={() => dismiss(c.dry)}>
                      <X size={16} />
                    </button>
                  </div>
                )}
              {hint && (
                <div
                  className="overlay"
                  onClick={() => {
                    showHint(null)
                    dismiss(c.dry)
                  }}
                >
                  <section
                    className="modal tip"
                    role="dialog"
                    aria-label="调查提示"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      aria-label="关闭提示"
                      className="x"
                      onClick={() => {
                        showHint(null)
                        dismiss(c.dry)
                      }}
                    >
                      <X />
                    </button>
                    <div className="kicker">
                      <FileSearch size={18} />
                      调查提示　{hint.level} / 3
                    </div>
                    <h2>{['换个方向', '找谁核实', '试试这样问'][hint.level - 1]}</h2>
                    <p>{hint.text}</p>
                    {hint.cards && (
                      <p className="quiet">
                        询问{c.cast[hint.actor!].name}　·　出示 {hint.cards.join('、')}
                      </p>
                    )}
                    <div className="actionRow">
                      {c.cards.length === 7 ? (
                        <button
                          className="goldBtn"
                          onClick={() => {
                            showHint(null)
                            setTab(3)
                          }}
                        >
                          前往结案
                        </button>
                      ) : hint.level < 3 ? (
                        <button className="goldBtn" onClick={() => guide(hint.level + 1)}>
                          下一层提示 <ChevronRight size={16} />
                        </button>
                      ) : (
                        <button
                          className="goldBtn"
                          onClick={() => {
                            talk(hint.actor!, hint.cards, hint.text)
                            dismiss(c.dry)
                          }}
                        >
                          使用示范问法 <ArrowRight size={16} />
                        </button>
                      )}
                      {hint.level === 2 && hint.actor !== undefined && (
                        <button className="lineBtn" onClick={() => talk(hint.actor!)}>
                          去询问
                        </button>
                      )}
                    </div>
                  </section>
                </div>
              )}
            </>
          )}
          {item && (
            <Exhibit
              c={c}
              item={item}
              readOnly={!!c.solution}
              close={() => open(null)}
              include={() =>
                talk(actor, selected.includes(item.id) ? selected : [...selected, item.id], question)
              }
            />
          )}
        </div>
      )}
      {confirm && (
        <div className="overlay">
          <section className="modal confirm" role="alertdialog" aria-label="重新开局确认">
            <div className="kicker">
              <AudioLines size={17} /> NOCTURNE　/　01
            </div>
            <h2>重新开局？</h2>
            <p>新案会清空当前画面上的证词、物证和投票，无法从此页返回上一局。</p>
            <div className="actionRow">
              <button className="lineBtn" onClick={() => reset(false)}>
                取消
              </button>
              <button className="goldBtn" disabled={busy} onClick={() => start(false)}>
                确认重新开局
              </button>
            </div>
          </section>
        </div>
      )}
      {notice && (
        <div className="bubble notice" role="status">
          {notice}
          <button aria-label="关闭通知" onClick={() => tell('')}>
            <X size={16} />
          </button>
        </div>
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
