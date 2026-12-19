import { useEffect, useRef, useState } from 'react'
import {
  ArrowUp,
  ArrowUpRight,
  Check,
  ChevronRight,
  FileText,
  Flag,
  FolderOpen,
  Image as ImageIcon,
  Mic,
  Plus,
  Quote,
  UserRound,
  Volume2,
  X,
} from 'lucide-react'
import { type Case, type Card, type Turn, cardTitle, prompts } from './case'
import { Portrait } from './Dossier'
import { listen, silence, speak } from './speech'

export type Question = { turnId: string; actor: number; question: string; presented: string[] }
type Props = {
  c: Case
  actor: number
  selected: string[]
  question: string
  locked: boolean
  pending: Question | null
  mute: boolean
  draft: (q: string) => void
  change: (id: string) => void
  talk: (n: number, cards?: string[]) => void
  open: (item: Card) => void
  flag: (t: Turn) => void
  tell: (s: string) => void
  ask: (q: Question) => void
}
const modes = { model: '模型回答', rule: '角色规则', checked: '事实校验 · 审核台词', fallback: '保底台词' }
const num = (n: number) => String(n).padStart(2, '0')
export function Interview({
  c,
  actor,
  selected,
  question,
  locked,
  pending,
  mute,
  draft,
  change,
  talk,
  open,
  flag,
  tell,
  ask,
}: Props) {
  const witness = c.cast[actor]
  const [mic, record] = useState(false),
    [drawer, expand] = useState(false)
  const voice = useRef<ReturnType<typeof listen>>(undefined),
    log = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const turns = c.turns.filter((t) => t.actor === actor)
  const seen = new Set(turns.flatMap((t) => t.presented))
  const thinking = pending?.actor === actor
  useEffect(() => {
    const box = log.current
    if (box) box.scrollTop = box.scrollHeight
  }, [actor, turns.length, thinking])
  useEffect(
    () => () => {
      const rec = voice.current
      if (rec) {
        rec.onend = () => {}
        rec.onresult = () => {}
        rec.onerror = () => {}
        rec.abort()
        voice.current = undefined
      }
      record(false)
      silence()
    },
    [actor],
  )
  function begin() {
    if (mic || locked) return
    silence()
    tell('')
    record(true)
    voice.current = listen(
      (text) => {
        draft(text.slice(0, 520))
        field.current?.focus()
      },
      () => {
        record(false)
        voice.current = undefined
      },
      tell,
    )
  }
  function stop() {
    voice.current?.stop()
  }
  function send() {
    if (!question.trim() || locked || mic) return
    ask({ actor, question: question.trim(), turnId: crypto.randomUUID(), presented: selected })
  }
  function bring(n: number, id: string) {
    if (c.cards.some((k) => k.id === id)) talk(n, [id])
  }
  return (
    <main className="desk">
      <aside className="roster">
        <div className="railTitle">
          <UserRound size={16} />
          在场人员 <small>06</small>
        </div>
        <div className="people">
          {c.cast.map((p) => {
            const count = c.turns.filter((t) => t.actor === p.id).length
            return (
              <button
                key={p.id}
                aria-label={'询问' + p.name}
                aria-pressed={actor === p.id}
                className="person"
                onClick={() => {
                  if (p.id !== actor) talk(p.id, selected)
                }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault()
                  bring(p.id, e.dataTransfer.getData('text/plain'))
                }}
              >
                <Portrait n={p.id} />
                <span>
                  <b>{p.name}</b>
                  <small>{p.job}</small>
                </span>
                {count > 0 ? <em>{num(count)}</em> : <ChevronRight size={15} />}
              </button>
            )
          })}
        </div>
        <div className="railFoot">
          <span>CASE 01　 /　 P–07</span>弦光 ONE 样机失踪案
        </div>
      </aside>
      <section className="interview">
        <header className="bio">
          <div className="faceFrame">
            <Portrait n={actor} />
          </div>
          <div>
            <div className="kicker">WITNESS　 /　{num(actor + 1)}</div>
            <h2>
              {witness.name}
              <small>{witness.job}</small>
            </h2>
            <p>{witness.scope}</p>
          </div>
          <button className="drawerToggle" onClick={() => expand(true)}>
            <FolderOpen size={18} />
            物证 {c.cards.length}
          </button>
        </header>
        <div className="log" ref={log} aria-live="polite">
          <div className="opener">
            <Quote size={21} />
            <p>{witness.line}</p>
          </div>
          {turns.map((t) => {
            const marked = c.doubts.includes(t.turnId)
            return (
              <article key={t.turnId} className="turn">
                <div className="query">
                  {t.presented.length > 0 && <small>出示　{t.presented.join(' · ')}</small>}
                  {t.question}
                </div>
                <div className="byline">
                  <b>{witness.name}</b>
                  <span>
                    #{num(c.turns.indexOf(t) + 1)}　{modes[t.mode]}
                  </span>
                  {!mute && (
                    <button aria-label="重听" onClick={() => speak(t.answer, false, actor)}>
                      <Volume2 size={15} />
                    </button>
                  )}
                  <button
                    className={marked ? 'marked' : ''}
                    aria-label={marked ? '取消存疑' : '标记存疑'}
                    aria-pressed={marked}
                    onClick={() => flag(t)}
                  >
                    <Flag size={14} />
                    {marked ? '已存疑' : '存疑'}
                  </button>
                </div>
                <p className="answer">{t.answer}</p>
                {t.unlock && (
                  <button className="found" onClick={() => open(c.cards.find((k) => k.id === t.unlock)!)}>
                    <FileText size={18} />
                    <span>取得物证　{t.unlock}</span>
                    <b>{cardTitle(c, t.unlock)}</b>
                    <ArrowUpRight size={16} />
                  </button>
                )}
              </article>
            )
          })}
          {thinking && (
            <div className="pending">
              <div className="query">{pending.question}</div>
              <span>{witness.name}正在回答</span>
              <i />
              <i />
              <i />
            </div>
          )}
        </div>
        <div className="inputArea">
          <div className="suggest">
            {prompts[actor].map((q) => (
              <button
                key={q}
                onClick={() => {
                  draft(q)
                  field.current?.focus()
                }}
              >
                {q}
              </button>
            ))}
          </div>
          <div className="composer">
            {selected.length > 0 && (
              <div className="slips">
                {selected.map((id) => (
                  <button key={id} onClick={() => change(id)}>
                    {id}　{cardTitle(c, id)} <X size={13} />
                  </button>
                ))}
              </div>
            )}
            <textarea
              aria-label="输入问题"
              ref={field}
              value={question}
              rows={2}
              maxLength={520}
              placeholder={'向' + witness.name + '提问…'}
              onChange={(e) => draft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  send()
                }
              }}
            />
            <div className="composeTools">
              <button
                className={mic ? 'listening' : ''}
                disabled={locked}
                aria-label="按住说话"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId)
                  begin()
                }}
                onPointerUp={stop}
                onPointerCancel={stop}
                onKeyDown={(e) => {
                  if (['Enter', ' '].includes(e.key) && !e.repeat) begin()
                }}
                onKeyUp={stop}
              >
                <Mic size={16} />
                {mic ? '正在聆听…' : '按住说话'}
              </button>
              <span>{question.length > 470 ? question.length + '/520' : 'Enter 发送'}</span>
              <button
                className="send"
                aria-label="发送询问"
                onClick={send}
                disabled={locked || !question.trim() || mic}
              >
                <ArrowUp size={20} />
              </button>
            </div>
          </div>
        </div>
      </section>
      {drawer && <button className="shade" aria-label="收起物证" onClick={() => expand(false)} />}
      <aside className={'evidence' + (drawer ? ' show' : '')}>
        <div className="railTitle">
          <FolderOpen size={17} />
          物证档案 <small>{num(c.cards.length)} / 07</small>
          <button className="drawerToggle" aria-label="关闭物证" onClick={() => expand(false)}>
            <X size={17} />
          </button>
        </div>
        <p className="how">点击查看详情，或拖到证人头像。选中物证后，随下一次提问出示。</p>
        <div className="collection">
          {[...c.cards].reverse().map((k) => (
            <div
              className={'eCard' + (selected.includes(k.id) ? ' included' : '')}
              key={k.id}
              draggable
              onDragStart={(e) => e.dataTransfer.setData('text/plain', k.id)}
            >
              <button
                className="read"
                onClick={() => {
                  expand(false)
                  open(k)
                }}
              >
                <small>
                  {k.image ? <ImageIcon size={14} /> : <FileText size={14} />}
                  {k.id}
                  <time>{k.time}</time>
                  <ArrowUpRight size={15} />
                </small>
                <b>{k.title}</b>
              </button>
              <div className="cardFoot">
                <span>{seen.has(k.id) ? '已向' + witness.name + '出示' : k.source}</span>
                <button
                  aria-label={'出示' + k.id}
                  aria-pressed={selected.includes(k.id)}
                  onClick={() => change(k.id)}
                >
                  {selected.includes(k.id) ? (
                    <>
                      <Check size={14} />
                      已选
                    </>
                  ) : (
                    <>
                      <Plus size={14} />
                      出示
                    </>
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
        <div className="railFoot">
          <span>调查进度</span>
          <div className="progress">
            {Array.from({ length: 7 }, (_, i) => (
              <i key={i} className={i < c.cards.length ? 'lit' : ''} />
            ))}
          </div>
          {c.cards.length} 份物证　·　{c.turns.length} 轮询问
        </div>
      </aside>
    </main>
  )
}
