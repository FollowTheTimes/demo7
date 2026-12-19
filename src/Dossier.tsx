import { useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Camera,
  CircleDot,
  FileText,
  Flag,
  History,
  Link2,
  LockKeyhole,
  Search,
  Share2,
  X,
} from 'lucide-react'
import { type Case, type Card, type Turn, cardTitle, ordered, photo } from './case'

export function Portrait({ n }: { n: number }) {
  return (
    <div
      aria-hidden
      className="portrait"
      style={{ backgroundPosition: (n % 3) * 50 + '% ' + Math.floor(n / 3) * 100 + '%' }}
    />
  )
}

export function Exhibit({
  c,
  item,
  close,
  include,
  readOnly = false,
}: {
  c: Case
  item: Card
  close: () => void
  include: () => void
  readOnly?: boolean
}) {
  const [large, zoom] = useState(false)
  const [empty, after] = useState(false)
  return (
    <div className="overlay" onClick={close}>
      <div
        className={'exhibit modal' + (large ? ' enlarged' : '')}
        role="dialog"
        aria-label="证据详情"
        onClick={(e) => e.stopPropagation()}
      >
        <button className="x" aria-label="关闭证据" onClick={close}>
          <X />
        </button>
        <div className="kicker">
          <FileText size={16} />
          物证 {item.id}　/　{item.source}
        </div>
        <h2>{item.title}</h2>
        {item.id === 'E0' && (
          <div className="stillTabs">
            <button aria-pressed={!empty} onClick={() => after(false)}>
              20:40　签收照片
            </button>
            <button aria-pressed={empty} onClick={() => after(true)}>
              20:45　发现空柜
            </button>
          </div>
        )}
        {item.image && (
          <button className="still" onClick={() => zoom(!large)}>
            <img
              src={empty ? '/stage.png' : photo(c, item.id)}
              alt={empty ? '发现时的空柜' : item.title + ' · 现场影像'}
            />
            <span>
              {empty ? '20:45:00　发现空柜' : item.time + (item.id === 'E0' ? '　验收留档' : '　关键帧')}
            </span>
            <small>
              <Search size={14} />
              {large ? '收起' : '放大'}
            </small>
          </button>
        )}
        {item.records.length > 0 && (
          <div className="printout">
            {!item.image && (
              <>
                <div className="stamp">P–07　/　{item.id}</div>
                <div className="dashed" />
                <small>{item.source}</small>
                <strong>{item.time}</strong>
              </>
            )}
            {item.records.map(([label, text]) => (
              <div className="entry" key={label}>
                <span>{label}</span>
                <b>{text}</b>
              </div>
            ))}
            {!item.image && <div className="barcode" />}
          </div>
        )}
        <p>{item.body}</p>
        {!readOnly && (
          <button className="goldBtn" onClick={include}>
            带去询问 <ArrowRight size={17} />
          </button>
        )}
      </div>
    </div>
  )
}

export function Board({
  c,
  open,
  talk,
}: {
  c: Case
  open: (x: Card) => void
  talk: (actor: number) => void
}) {
  const bySource = (id: string) => c.turns.find((t) => t.unlock === id)
  return (
    <div className="board pageBody">
      <div className="boardHead">
        <div>
          <div className="kicker">
            <Share2 size={16} /> INVESTIGATION MAP
          </div>
          <h2>证据关系图</h2>
        </div>
        <span>实线 · 物证　　虚线 · 证词</span>
      </div>
      <div className="mapGrid">
        {c.cards.map((item, i) => {
          const t = bySource(item.id)
          return (
            <div key={item.id} className="mapRow">
              <div className="parents">
                {i === 0
                  ? '现场起点'
                  : item.via.map((k) => (
                      <button key={k} onClick={() => open(c.cards.find((x) => x.id === k)!)}>
                        {k} · {cardTitle(c, k)}
                      </button>
                    ))}
              </div>
              <div className="wire" />
              <button className="paperCard" onClick={() => open(item)}>
                <small>
                  {item.id}　{item.time}
                </small>
                <b>{item.title}</b>
                <ArrowUpRight size={14} />
              </button>
              <div className="wire dash" />
              {t ? (
                <button className="who" onClick={() => talk(t.actor)}>
                  <Portrait n={t.actor} />
                  <b>{c.cast[t.actor].name}</b>
                </button>
              ) : (
                <span className="who">
                  <Camera size={21} />
                  交接现场
                </span>
              )}
            </div>
          )
        })}
        {c.cards.length === 1 && (
          <p className="quiet">
            <LockKeyhole size={15} />
            向在场人员提问，带着线索找下一位证人。新关系会出现在这里。
          </p>
        )}
      </div>
      <h3>
        <History size={16} />
        事件时间线
      </h3>
      <div className="eventRail">
        {ordered(c).map((k) => (
          <button key={k.id} onClick={() => open(k)}>
            <CircleDot size={16} />
            <b>{k.time}</b>
            {k.title}
          </button>
        ))}
      </div>
    </div>
  )
}

export function Compare({ c, flag }: { c: Case; flag: (t: Turn) => void }) {
  const [picks, setPicks] = useState([Math.max(0, c.turns.length - 2), Math.max(0, c.turns.length - 1)])
  return (
    <div className="comparison pageBody">
      <div className="kicker">
        <Link2 size={16} /> TESTIMONY
      </div>
      <h2>证词对照</h2>
      {c.turns.length < 2 ? (
        <p className="quiet">完成至少两轮询问后，可以在这里并排核对原话。</p>
      ) : (
        <div className="two">
          {picks.map((id, i) => {
            const t = c.turns[id],
              person = c.cast[t.actor],
              marked = c.doubts.includes(t.turnId)
            return (
              <section key={i} className="compareCard">
                <select
                  aria-label={'选择证词' + (i + 1)}
                  value={id}
                  onChange={(e) => setPicks(picks.map((v, j) => (j === i ? +e.target.value : v)))}
                >
                  {c.turns.map((turn, k) => (
                    <option value={k} key={turn.turnId}>
                      #{k + 1}　{c.cast[turn.actor].name} · {turn.question.slice(0, 18)}
                    </option>
                  ))}
                </select>
                <div className="who">
                  <Portrait n={person.id} />
                  <b>{person.name}</b>
                  <small>{person.job}</small>
                </div>
                {t.askedAt && <small className="quiet">询问时间　{t.askedAt}</small>}
                <p className="q">问　{t.question}</p>
                <p className="quote">「{t.answer}」</p>
                <p className="quiet">
                  {t.presented.length
                    ? '已出示　' + t.presented.map((k) => cardTitle(c, k)).join('、')
                    : '未出示额外物证'}
                </p>
                <button onClick={() => flag(t)} className={marked ? 'marked' : 'lineBtn'}>
                  <Flag size={15} />
                  {marked ? '已标存疑 · 取消' : '标记存疑'}
                </button>
              </section>
            )
          })}
        </div>
      )}
      {c.doubts.length > 0 && (
        <p className="quiet">
          本局标记存疑的证词　
          {c.turns.flatMap((t, i) => (c.doubts.includes(t.turnId) ? ['#' + (i + 1)] : [])).join('、')}
        </p>
      )}
    </div>
  )
}
