from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from sqlalchemy import text
from datetime import date, timedelta
import os
from database import get_db, init_db
from models import Apuesta, CasaApuestas
from schemas import ApuestaCreate, ApuestaUpdate, ResultadoPatch, ApuestaOut, CasaCreate, CasaUpdate, CasaOut
from typing import List

app = FastAPI(title="YY Gambling & Associates -- BetBurger Manager")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

@app.on_event("startup")
def startup(): init_db()

def _ajustar_saldo(db, nombre_casa, delta):
    if not nombre_casa: return
    casa = db.query(CasaApuestas).filter(CasaApuestas.nombre == nombre_casa).first()
    if casa: casa.saldo = float(casa.saldo) + delta
    else: db.add(CasaApuestas(nombre=nombre_casa, saldo=max(0.0, delta)))

def _revertir_resultado(db, apuesta, res_ant):
    if res_ant == "gano_soft":
        _ajustar_saldo(db, apuesta.casa_soft, -(float(apuesta.monto_soft)*float(apuesta.momio_soft)))
    elif res_ant == "gano_sharp":
        _ajustar_saldo(db, apuesta.casa_sharp, -(float(apuesta.monto_sharp)*float(apuesta.momio_sharp)))

@app.get("/api/apuestas", response_model=List[ApuestaOut])
def listar_apuestas(db: Session = Depends(get_db)):
    return db.query(Apuesta).order_by(Apuesta.fecha_realizacion.desc(), Apuesta.id.desc()).all()

@app.post("/api/apuestas", response_model=ApuestaOut, status_code=status.HTTP_201_CREATED)
def crear_apuesta(data: ApuestaCreate, db: Session = Depends(get_db)):
    a = Apuesta(**data.model_dump())
    db.add(a); db.flush()
    _ajustar_saldo(db, a.casa_soft, -float(a.monto_soft))
    _ajustar_saldo(db, a.casa_sharp, -float(a.monto_sharp))
    a.balance_tracked = True
    db.commit(); db.refresh(a); return a

@app.put("/api/apuestas/{aid}", response_model=ApuestaOut)
def editar_apuesta(aid: int, data: ApuestaUpdate, db: Session = Depends(get_db)):
    a = db.query(Apuesta).filter(Apuesta.id == aid).first()
    if not a: raise HTTPException(status_code=404, detail="Apuesta no encontrada")
    nuevos = data.model_dump(exclude_unset=True)
    cs = "monto_soft" in nuevos and float(nuevos["monto_soft"]) != float(a.monto_soft)
    csh = "monto_sharp" in nuevos and float(nuevos["monto_sharp"]) != float(a.monto_sharp)
    if a.balance_tracked and (cs or csh):
        _ajustar_saldo(db, a.casa_soft, float(a.monto_soft)); _ajustar_saldo(db, a.casa_sharp, float(a.monto_sharp))
        ns = nuevos.get("casa_soft", a.casa_soft); nsh = nuevos.get("casa_sharp", a.casa_sharp)
        _ajustar_saldo(db, ns, -float(nuevos.get("monto_soft", a.monto_soft)))
        _ajustar_saldo(db, nsh, -float(nuevos.get("monto_sharp", a.monto_sharp)))
    for k, v in nuevos.items(): setattr(a, k, v)
    db.execute(text("UPDATE apuestas SET updated_at=NOW() WHERE id=:id"), {"id": aid})
    db.commit(); db.refresh(a); return a

@app.patch("/api/apuestas/{aid}/resultado", response_model=ApuestaOut)
def registrar_resultado(aid: int, data: ResultadoPatch, db: Session = Depends(get_db)):
    if data.resultado not in ("pendiente","gano_soft","gano_sharp"):
        raise HTTPException(status_code=400, detail="Resultado invalido")
    a = db.query(Apuesta).filter(Apuesta.id == aid).first()
    if not a: raise HTTPException(status_code=404, detail="Apuesta no encontrada")
    ant = a.resultado
    if ant != "pendiente" and ant != data.resultado: _revertir_resultado(db, a, ant)
    a.resultado = data.resultado
    if data.resultado == "gano_soft": _ajustar_saldo(db, a.casa_soft, float(a.monto_soft)*float(a.momio_soft))
    elif data.resultado == "gano_sharp": _ajustar_saldo(db, a.casa_sharp, float(a.monto_sharp)*float(a.momio_sharp))
    db.execute(text("UPDATE apuestas SET updated_at=NOW() WHERE id=:id"), {"id": aid})
    db.commit(); db.refresh(a); return a

@app.delete("/api/apuestas/{aid}", status_code=status.HTTP_204_NO_CONTENT)
def eliminar_apuesta(aid: int, db: Session = Depends(get_db)):
    a = db.query(Apuesta).filter(Apuesta.id == aid).first()
    if not a: raise HTTPException(status_code=404, detail="Apuesta no encontrada")
    if a.balance_tracked:
        _ajustar_saldo(db, a.casa_soft, float(a.monto_soft)); _ajustar_saldo(db, a.casa_sharp, float(a.monto_sharp))
        if a.resultado != "pendiente": _revertir_resultado(db, a, a.resultado)
    db.delete(a); db.commit()

@app.get("/api/casas", response_model=List[CasaOut])
def listar_casas(db: Session = Depends(get_db)):
    return db.query(CasaApuestas).order_by(CasaApuestas.nombre).all()

@app.post("/api/casas", response_model=CasaOut, status_code=status.HTTP_201_CREATED)
def crear_casa(data: CasaCreate, db: Session = Depends(get_db)):
    existe = db.query(CasaApuestas).filter(CasaApuestas.nombre == data.nombre).first()
    if existe: raise HTTPException(status_code=409, detail="Ya existe una casa con ese nombre")
    c = CasaApuestas(**data.model_dump()); db.add(c); db.commit(); db.refresh(c); return c

@app.put("/api/casas/{cid}", response_model=CasaOut)
def editar_casa(cid: int, data: CasaUpdate, db: Session = Depends(get_db)):
    c = db.query(CasaApuestas).filter(CasaApuestas.id == cid).first()
    if not c: raise HTTPException(status_code=404, detail="Casa no encontrada")
    for k, v in data.model_dump(exclude_unset=True).items(): setattr(c, k, v)
    db.commit(); db.refresh(c); return c

@app.delete("/api/casas/{cid}", status_code=status.HTTP_204_NO_CONTENT)
def eliminar_casa(cid: int, db: Session = Depends(get_db)):
    c = db.query(CasaApuestas).filter(CasaApuestas.id == cid).first()
    if not c: raise HTTPException(status_code=404, detail="Casa no encontrada")
    db.delete(c); db.commit()

GC = " SUM(CASE WHEN resultado='gano_soft' THEN ganancia_soft WHEN resultado='gano_sharp' THEN ganancia_sharp ELSE 0 END) "

@app.get("/api/resumen/diario")
def resumen_diario(db: Session = Depends(get_db)):
    sql = f"SELECT fecha_realizacion,COUNT(*) AS total,SUM(CASE WHEN resultado!='pendiente' THEN 1 ELSE 0 END) AS resueltas,SUM(CASE WHEN resultado='pendiente' THEN 1 ELSE 0 END) AS pendientes,{GC} AS ganancia_dia FROM apuestas GROUP BY fecha_realizacion ORDER BY fecha_realizacion DESC"
    rows = db.execute(text(sql)).fetchall()
    return [{"fecha":str(r.fecha_realizacion),"total":r.total,"resueltas":r.resueltas,"pendientes":r.pendientes,"ganancia_dia":float(r.ganancia_dia or 0)} for r in rows]

@app.get("/api/resumen/semanal")
def resumen_semanal(db: Session = Depends(get_db)):
    sql = f"SELECT DATE_TRUNC('week',fecha_realizacion)::date AS semana_inicio,(DATE_TRUNC('week',fecha_realizacion)+INTERVAL '6 days')::date AS semana_fin,COUNT(*) AS total,SUM(CASE WHEN resultado!='pendiente' THEN 1 ELSE 0 END) AS resueltas,{GC} AS ganancia_semana FROM apuestas GROUP BY DATE_TRUNC('week',fecha_realizacion) ORDER BY semana_inicio DESC"
    rows = db.execute(text(sql)).fetchall()
    return [{"semana_inicio":str(r.semana_inicio),"semana_fin":str(r.semana_fin),"total":r.total,"resueltas":r.resueltas,"ganancia_semana":float(r.ganancia_semana or 0)} for r in rows]

@app.get("/api/resumen/mensual")
def resumen_mensual(db: Session = Depends(get_db)):
    sql = f"SELECT DATE_TRUNC('month',fecha_realizacion)::date AS mes_inicio,TO_CHAR(fecha_realizacion,'TMMonth YYYY') AS mes_label,COUNT(*) AS total,SUM(CASE WHEN resultado!='pendiente' THEN 1 ELSE 0 END) AS resueltas,{GC} AS ganancia_mes FROM apuestas GROUP BY DATE_TRUNC('month',fecha_realizacion),TO_CHAR(fecha_realizacion,'TMMonth YYYY') ORDER BY mes_inicio DESC"
    rows = db.execute(text(sql)).fetchall()
    return [{"mes_inicio":str(r.mes_inicio),"mes_label":r.mes_label,"total":r.total,"resueltas":r.resueltas,"ganancia_mes":float(r.ganancia_mes or 0)} for r in rows]

@app.get("/api/resumen/anual")
def resumen_anual(db: Session = Depends(get_db)):
    sql = f"SELECT EXTRACT(YEAR FROM fecha_realizacion)::int AS anio,COUNT(*) AS total,SUM(CASE WHEN resultado!='pendiente' THEN 1 ELSE 0 END) AS resueltas,{GC} AS ganancia_anio FROM apuestas GROUP BY EXTRACT(YEAR FROM fecha_realizacion) ORDER BY anio DESC"
    rows = db.execute(text(sql)).fetchall()
    return [{"anio":r.anio,"total":r.total,"resueltas":r.resueltas,"ganancia_anio":float(r.ganancia_anio or 0)} for r in rows]

@app.get("/api/resumen/dashboard")
def dashboard(db: Session = Depends(get_db)):
    hoy=date.today(); ini_sem=hoy-timedelta(days=hoy.weekday()); ini_mes=hoy.replace(day=1); ini_anio=hoy.replace(month=1,day=1)
    def _g(f,p={}): r=db.execute(text(f"SELECT {GC} AS g FROM apuestas WHERE {f}"),p).fetchone(); return float(r.g or 0)
    g_hoy=_g("fecha_realizacion=:d",{"d":hoy}); g_sem=_g("fecha_realizacion>=:d",{"d":ini_sem})
    g_mes=_g("fecha_realizacion>=:d",{"d":ini_mes}); g_anio=_g("fecha_realizacion>=:d",{"d":ini_anio})
    ct=db.execute(text("SELECT COUNT(*) AS total,SUM(CASE WHEN resultado='pendiente' THEN 1 ELSE 0 END) AS pendientes FROM apuestas WHERE fecha_realizacion=:hoy"),{"hoy":hoy}).fetchone()
    return {"ganancia_hoy":g_hoy,"ganancia_semana":g_sem,"ganancia_mes":g_mes,"ganancia_anio":g_anio,"pendientes_hoy":int(ct.pendientes or 0),"total_hoy":int(ct.total or 0),"fecha_hoy":str(hoy)}

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
FRONTEND = os.path.join(BASE_DIR, "..", "frontend")
ROOT_DIR = os.path.join(BASE_DIR, "..")
app.mount("/static", StaticFiles(directory=FRONTEND), name="static")
app.mount("/img",    StaticFiles(directory=ROOT_DIR),  name="img")

@app.get("/", include_in_schema=False)
def serve_index():
    return FileResponse(os.path.join(FRONTEND, "index.html"))
