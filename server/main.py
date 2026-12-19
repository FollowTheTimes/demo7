import asyncio
from datetime import datetime
from typing import Annotated
from weakref import WeakValueDictionary

from fastapi import HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

from .base import ROOT, ModelError, app, load, mount, new_id, save
from .casebook import (
    ANSWER,
    ESSENTIAL,
    EVIDENCE,
    MOTIVES,
    PLACES,
    ROSTER,
    card,
    guide,
    solution,
    suspects,
)
from .dialogue import respond

LOCKS = WeakValueDictionary()
Index = Annotated[int, Field(ge=0, le=5)]
Vote = Annotated[int, Field(ge=0, le=100000)]


class Turn(BaseModel):
    turnId: str = Field(min_length=1, max_length=80)
    actor: Index
    question: str = Field(min_length=1, max_length=520)
    presented: list[str] = Field(default_factory=list, max_length=7)
    fallback: bool = False


class Verdict(BaseModel):
    votes: list[Vote] = Field(min_length=6, max_length=6)
    actor: Index
    place: int = Field(ge=0, le=3)
    motive: int = Field(ge=0, le=3)
    citations: list[str] = Field(max_length=7)


class Reveal(BaseModel):
    early: bool = False
    votes: list[Vote] | None = Field(default=None, min_length=6, max_length=6)


class Hint(BaseModel):
    level: int = Field(ge=1, le=3)


class Pin(BaseModel):
    turnId: str
    doubt: bool


def fresh():
    return {
        "id": new_id(),
        "unlocked": ["E0"],
        "turns": [],
        "seen": {str(n): [] for n in range(len(ROSTER))},
        "verdict": None,
        "revealed": False,
        "dry": 0,
        "hintIndex": 0,
        "doubts": [],
    }


def present(s):
    keys = list(EVIDENCE) if s["revealed"] else s["unlocked"]
    return {
        "id": s["id"],
        "cast": suspects(),
        "cards": [card(k) for k in keys],
        "turns": s["turns"],
        "dry": s["dry"],
        "doubts": s["doubts"],
        "verdict": s["verdict"],
        "places": PLACES,
        "motives": MOTIVES,
        "solution": solution(s) if s["revealed"] else None,
    }


def editable(sid):
    s = load(sid)
    if s["revealed"]:
        raise HTTPException(409, "本局已经揭晓，请开启新案。")
    return s


def check_cards(ids, s):
    if not set(ids) <= set(s["unlocked"]):
        raise HTTPException(403, "只能使用本局已经取得的物证。")


@app.post("/api/cases")
async def create():
    s = fresh()
    save(s)
    return present(s)


@app.get("/api/cases/{sid}")
async def get(sid: str):
    return present(load(sid))


@app.get("/api/cases/{sid}/evidence/{evidence}")
def still(sid: str, evidence: str):
    s = load(sid)
    if evidence not in ("E0", "E2", "E3") or (
        not s["revealed"] and evidence not in s["unlocked"]
    ):
        raise HTTPException(404, "当前没有这项影像。")
    return FileResponse(ROOT / "server" / "evidence" / (evidence + ".png"))


@app.post("/api/cases/{sid}/turns")
async def turns(sid: str, body: Turn):
    async with LOCKS.setdefault(sid, asyncio.Lock()):
        s = editable(sid)
        if any(t["turnId"] == body.turnId for t in s["turns"]):
            return present(s)
        check_cards(body.presented, s)
        if not body.question.strip():
            raise HTTPException(422, "请先输入问题。")
        try:
            line, new, seen, mode = await respond(
                s, body.actor, body.question.strip(), body.presented, body.fallback
            )
        except ModelError as exc:
            raise HTTPException(503, str(exc)) from None
        # A hint, vote or annotation could have been saved while the model was talking.
        s = editable(sid)
        s["seen"][str(body.actor)] = seen
        if new:
            s["unlocked"].append(new)
            s["dry"] = 0
            s["hintIndex"] = 0
        else:
            s["dry"] += 1
        s["turns"].append(
            {
                "turnId": body.turnId,
                "actor": body.actor,
                "question": body.question,
                "answer": line,
                "mode": mode,
                "presented": body.presented,
                "unlock": new,
                "askedAt": datetime.now().strftime("%H:%M:%S"),
            }
        )
        save(s)
        return present(s)


@app.post("/api/cases/{sid}/hint")
async def hint(sid: str, body: Hint):
    s = editable(sid)
    result = guide(s, body.level)
    if body.level == 3:
        s["hintIndex"] += 1
        save(s)
    return result


@app.post("/api/cases/{sid}/doubt")
async def doubt(sid: str, body: Pin):
    s = editable(sid)
    if body.turnId not in [t["turnId"] for t in s["turns"]]:
        raise HTTPException(404, "没有这段证词。")
    ids = set(s["doubts"])
    if body.doubt:
        ids.add(body.turnId)
    else:
        ids.discard(body.turnId)
    s["doubts"] = sorted(ids)
    save(s)
    return present(s)


@app.post("/api/cases/{sid}/verdict")
async def verdict(sid: str, body: Verdict):
    s = editable(sid)
    check_cards(body.citations, s)
    missing = [kind for k, kind in ESSENTIAL.items() if k not in body.citations]
    correct = not missing and (body.actor, body.place, body.motive) == ANSWER
    s["verdict"] = {**body.model_dump(), "missing": missing, "correct": correct}
    save(s)
    return present(s)


@app.post("/api/cases/{sid}/reveal")
async def reveal(sid: str, body: Reveal):
    s = load(sid)
    if s["revealed"]:
        return present(s)
    if not body.early and not (s["verdict"] and s["verdict"]["correct"]):
        raise HTTPException(409, "证据尚未闭合。如需提前结束，请明确确认。")
    s["early"] = body.early
    s["votes"] = (
        body.votes
        if body.votes is not None
        else (s["verdict"] or {}).get("votes", [0] * 6)
    )
    s["revealed"] = True
    save(s)
    return present(s)


mount()
