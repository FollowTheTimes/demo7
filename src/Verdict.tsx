import { useEffect, useState } from 'react'
import {
  ArrowRight,
  Check,
  ChevronRight,
  Clock3,
  FileCheck2,
  History,
  Pause,
  Play,
  RotateCcw,
  Vote as Ballot,
} from 'lucide-react'
import { type Case, type Card, type Vote, toggle, voteInfo } from './case'
import { Portrait } from './Dossier'

function draft(c: Case): Vote {
  const saved = localStorage.getItem('p07-vote-' + c.id)
  if (saved) return JSON.parse(saved)
  const { votes, actor, place, motive, citations } = c.verdict || {
    votes: Array(6).fill(0),
    actor: -1,
    place: -1,
    motive: -1,
    citations: [],
  }
  return { votes, actor, place, motive, citations }
}

function Tally({ votes, c }: { votes: number[]; c: Case }) {
  const { total, leaders } = voteInfo(votes)
  return (
    <div className="tally" aria-live="polite">
      <span>
        共 <b>{total}</b> 票
      </span>
      {leaders.length > 0 && (
        <span>
          {leaders.length > 1 ? '并列最高' : '票数最高'}　{leaders.map((n) => c.cast[n].name).join('、')}
        </span>
      )}
    </div>
  )
}

type Props = {
  c: Case
  busy: boolean
  submit: (v: Vote) => void
  reveal: (early: boolean, v: Vote) => void
  back: () => void
}
export function Verdict({ c, busy, submit, reveal, back }: Props) {
  const [v, setV] = useState(() => draft(c))
  const [confirm, setConfirm] = useState(false)
  const patch = (p: Partial<Vote>) => {
    const value = { ...v, ...p }
    setV(value)
    localStorage.setItem('p07-vote-' + c.id, JSON.stringify(value))
  }
  const last = c.verdict
  const result =
    last &&
    last.actor === v.actor &&
    last.place === v.place &&
    last.motive === v.motive &&
    last.citations.join() === v.citations.join() &&
    last.votes.join() === v.votes.join()
      ? last
      : null
  const select = (label: string, key: 'actor' | 'place' | 'motive', choices: string[]) => (
    <label>
      {label}
      <select aria-label={label} value={v[key]} onChange={(e) => patch({ [key]: +e.target.value })}>
        <option value="-1">请选择</option>
        {choices.map((x, i) => (
          <option value={i} key={i}>
            {x}
          </option>
        ))}
      </select>
    </label>
  )
  return (
    <div className="vote pageBody">
      <div className="kicker">
        <Ballot size={16} /> FINAL VERDICT
      </div>
      <h2>结案投票</h2>
      <div className="voteGrid">
        <section className="ballots">
          <h3>观众表决</h3>
          <p className="quiet">主持人录入票数。平票可重投，最后由主持人作出指认。</p>
          {c.cast.map((p) => (
            <label key={p.id}>
              <Portrait n={p.id} />
              <strong>{p.name}</strong>
              <span>{p.job}</span>
              <input
                type="number"
                min="0"
                max="100000"
                aria-label={p.name + '票数'}
                value={v.votes[p.id] || ''}
                placeholder="0"
                onChange={(e) =>
                  patch({
                    votes: v.votes.map((x, j) =>
                      j === p.id ? Math.min(100000, Math.max(0, Math.floor(+e.target.value) || 0)) : x,
                    ),
                  })
                }
              />
              票
            </label>
          ))}
          <Tally votes={v.votes} c={c} />
          <button className="link" onClick={() => patch({ votes: Array(6).fill(0) })}>
            <RotateCcw size={14} />
            重置票数
          </button>
        </section>
        <section className="submitCase">
          <h3>提交推断</h3>
          <p className="quiet">以下是供选择的假设。请选择判断并引用已取得的物证。</p>
          {select(
            '取走人',
            'actor',
            c.cast.map((p) => p.name),
          )}
          {select('位置', 'place', c.places)}
          {select('动机', 'motive', c.motives)}
          <h4>引用物证</h4>
          <div className="citations">
            {c.cards.map((k) => (
              <button
                key={k.id}
                aria-pressed={v.citations.includes(k.id)}
                onClick={() => patch({ citations: toggle(v.citations, k.id) })}
              >
                {v.citations.includes(k.id) && <Check size={14} />}
                {k.id} · {k.title}
              </button>
            ))}
          </div>
          {result && (
            <div className="assessment" role="status">
              <FileCheck2 size={21} />
              {result.correct
                ? '推断正确，证据已闭合。可以揭晓真相。'
                : result.missing.length
                  ? '还缺以下依据　' + result.missing.join('、')
                  : '证据已齐，推断与事实不符。请再核对人物、地点和动机。'}
            </div>
          )}
          <div className="actionRow">
            {result?.correct ? (
              <button className="goldBtn" disabled={busy} onClick={() => reveal(false, v)}>
                揭晓真相 <ArrowRight size={16} />
              </button>
            ) : (
              <button
                className="goldBtn"
                disabled={busy || [v.actor, v.place, v.motive].includes(-1)}
                onClick={() => submit(v)}
              >
                提交判断 <ArrowRight size={16} />
              </button>
            )}
            <button className="lineBtn" onClick={back}>
              继续调查
            </button>
            {!result?.correct && (
              <button className="link" onClick={() => setConfirm(true)}>
                提前揭晓
              </button>
            )}
          </div>
        </section>
      </div>
      {confirm && (
        <div className="overlay">
          <section className="modal confirm" role="alertdialog" aria-label="确认提前揭晓">
            <h2>提前结束调查？</h2>
            <p>完整案底将立即公开，本局标为提前结束，无法再询问证人。</p>
            <div className="actionRow">
              <button className="lineBtn" onClick={() => setConfirm(false)}>
                返回投票
              </button>
              <button
                disabled={busy}
                className="goldBtn"
                onClick={() => {
                  setConfirm(false)
                  reveal(true, v)
                }}
              >
                确认提前揭晓
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}

export function Replay({ c, open, reset }: { c: Case; open: (item: Card) => void; reset: () => void }) {
  const r = c.solution!
  const [index, at] = useState(0)
  const [play, run] = useState(true)
  const end = index === r.timeline.length - 1
  useEffect(() => {
    if (!play || end) return
    const timer = setTimeout(() => at((n) => n + 1), 2600)
    return () => clearTimeout(timer)
  }, [play, index, end])
  return (
    <div className="pageBody replay">
      <div className="kicker">
        <History size={16} /> CASE REPLAY　 /　{r.solved ? '完整破案' : '提前结束'}
      </div>
      <div className="boardHead">
        <h2>真相回放</h2>
        <div className="actionRow">
          <button
            className="lineBtn"
            onClick={() => {
              if (end) {
                at(0)
                run(true)
              } else run(!play)
            }}
          >
            {end ? <RotateCcw size={15} /> : play ? <Pause size={15} /> : <Play size={15} />}
            {end ? '重新播放' : play ? '暂停' : '播放'}
          </button>
          {!end && (
            <button className="link" onClick={() => at(r.timeline.length - 1)}>
              查看全部
            </button>
          )}
        </div>
      </div>
      <div className="replayGrid">
        <section className="reel">
          {r.timeline.map(([when, title, detail, id], i) => (
            <button
              key={when}
              className={i === index ? 'now' : ''}
              disabled={i > index}
              onClick={() => {
                run(false)
                open(c.cards.find((x) => x.id === id)!)
              }}
            >
              <time>{when}</time>
              <span>
                <b>{i <= index ? title : '·　·　·'}</b>
                {i <= index && <small>{detail}</small>}
              </span>
              {i <= index && (
                <em>
                  {id} <ChevronRight size={13} />
                </em>
              )}
            </button>
          ))}
        </section>
        <section className="recap">
          {end ? (
            <>
              <h3>调查结论</h3>
              <p>{r.summary}</p>
              <h4>现场投票</h4>
              <Tally c={c} votes={r.votes} />
              <div className="counts">
                {r.votes.map((v, i) => (
                  <span key={i}>
                    {c.cast[i].name}　{v}
                  </span>
                ))}
              </div>
              <p className="quiet">回看整段经过，哪一条证据改变了你的判断？</p>
              <button className="goldBtn" onClick={reset}>
                重新开局 <ArrowRight size={16} />
              </button>
            </>
          ) : (
            <>
              <Clock3 size={26} />
              <h2>{r.timeline[index][0]}</h2>
              <p>{r.timeline[index][2]}</p>
              <button className="lineBtn" onClick={() => at(index + 1)}>
                下一段 <ChevronRight size={14} />
              </button>
            </>
          )}
        </section>
      </div>
      <details className="transcript">
        <summary>回看本局询问记录　{c.turns.length} 条</summary>
        {c.turns.map((t, i) => (
          <article key={t.turnId}>
            <b>
              #{i + 1}　{c.cast[t.actor].name}　{t.presented.join(' / ')}
            </b>
            <p>问　{t.question}</p>
            <p>答　{t.answer}</p>
          </article>
        ))}
      </details>
    </div>
  )
}
