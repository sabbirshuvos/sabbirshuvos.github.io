"""Loopback API. The process secret is handed to the UI in the URL fragment."""
import secrets
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from .demo import PEERS, scenario, seed
from .notify import mail_ready
from .report import report

ROOT = Path(__file__).resolve().parent.parent
Mode = Literal["live", "demo"]


class Decision(BaseModel):
    status: Literal["Open", "Reviewing", "Resolved", "Expected"]
    note: str = Field(max_length=1000)


class Preferences(BaseModel):
    desktop: bool
    daily: bool
    email: bool


class Selection(BaseModel):
    folder: str = Field(min_length=1, max_length=1024)


def make_app(engine, secret, port):
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    demo, sample = seed()
    app.state.demo = demo
    host = f"127.0.0.1:{port}"

    def db(mode):
        return demo if mode == "demo" else engine.store

    @app.middleware("http")
    async def guard(request: Request, call_next):
        headers = request.headers
        if headers.get("host") != host or headers.get("origin", "http://" + host) != "http://" + host:
            return Response(status_code=403)
        if request.url.path.startswith("/api/"):
            if not secrets.compare_digest(headers.get("authorization", "").encode(),
                                          ("Bearer " + secret).encode()):
                return Response(status_code=401)
            if request.method == "POST" and headers.get("content-type", "").split(";")[0] != "application/json":
                return Response(status_code=415)
        response = await call_next(request)
        response.headers.update({
            "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff",
            "Content-Security-Policy": "default-src 'self'; object-src 'none'; base-uri 'none'; "
                                       "frame-ancestors 'none'; form-action 'none'; style-src 'self' 'unsafe-inline'",
            "Referrer-Policy": "no-referrer", "Cross-Origin-Resource-Policy": "same-origin",
            "Permissions-Policy": "microphone=(), camera=(), geolocation=()"})
        return response

    @app.get("/")
    def index():
        return FileResponse(ROOT / "static/index.html")

    @app.get("/static/{module}.js")
    def script(module: str):
        # Avoid incorrect JavaScript MIME associations on some Windows installs.
        if module not in {"icons", "widgets", "pages", "app"}:
            raise HTTPException(404, "Unknown module")
        return FileResponse(ROOT / "static" / (module + ".js"), media_type="text/javascript")

    @app.get("/guide")
    def guide():
        return FileResponse(ROOT / "START-HERE-BN.html")

    @app.get("/api/{mode}/overview")
    def overview(mode: Mode, hours: int = 24):
        if hours not in (1, 6, 24, 168):
            raise HTTPException(400, "Invalid window")
        store = db(mode)
        result = store.summary(hours)
        result["status"] = sample if mode == "demo" else engine.status()
        if mode == "demo":
            result["files"] = 1248
        result["samples"] = store.rows("SELECT ts,rx,tx,sockets,changes,failures,cpu FROM samples "
                                       "ORDER BY ts DESC LIMIT 120")[::-1]
        return result

    @app.get("/api/{mode}/peers")
    def peers(mode: Mode):
        return PEERS if mode == "demo" else engine.net.rows

    @app.get("/api/{mode}/events")
    def events(mode: Mode, source: str = "", severity: str = "", status: str = "",
               q: str = Query("", max_length=100), page: int = Query(0, ge=0, le=100000)):
        return db(mode).search(source, severity, status, q, page)

    @app.get("/api/{mode}/events/{ident}")
    def event(mode: Mode, ident: int):
        case = db(mode).case(ident)
        if not case:
            raise HTTPException(404, "Case not found")
        return case

    @app.post("/api/{mode}/events/{ident}")
    def decide(mode: Mode, ident: int, decision: Decision):
        if not db(mode).update(ident, decision.status, decision.note.strip()):
            raise HTTPException(404, "No editable case")
        return db(mode).case(ident)

    @app.get("/api/{mode}/briefing")
    def pdf(mode: Mode, hours: int = 24):
        if hours not in (1, 6, 24, 168):
            raise HTTPException(400, "Invalid window")
        return Response(report(db(mode), hours, mode == "demo"), media_type="application/pdf",
                        headers={"Content-Disposition": "attachment; filename=CyberSentinel.pdf"})

    @app.post("/api/demo/scenario")
    def simulate():
        return {"id": scenario(demo, 0)}

    @app.post("/api/live/folder")
    def folder(body: Selection):
        try:
            engine.files.choose(body.folder.strip())
            return {"folder": str(engine.files.root)}
        except (OSError, ValueError) as exc:
            raise HTTPException(400, str(exc) if isinstance(exc, ValueError)
                                else "Cannot read that folder.") from exc

    @app.post("/api/live/scan")
    def scan():
        try:
            return {"changes": engine.files.scan(True)}
        except (OSError, ValueError) as exc:
            raise HTTPException(400, engine.files.state["status"]) from exc

    @app.post("/api/live/preferences")
    def configure(body: Preferences):
        if body.email and not mail_ready():
            raise HTTPException(400, "Set SMTP environment variables first.")
        engine.store.set(**body.model_dump())
        return {"saved": True}

    app.mount("/static", StaticFiles(directory=ROOT / "static"), name="static")
    return app
