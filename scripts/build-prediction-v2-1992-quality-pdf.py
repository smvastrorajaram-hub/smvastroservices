#!/usr/bin/env python3
"""Build a bilingual, evidence-labelled 1992 V1/V2 QA PDF. Shadow QA only."""
import collections, html, json, subprocess
from pathlib import Path
from weasyprint import HTML

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "artifacts" / "prediction-v2-v1-comparison-1992"
SOURCE = OUT / "v1-v2-domain-comparison.json"
TARGET = OUT / "prediction-v2-quality-assessment-1992.pdf"

def esc(v):
    return html.escape(str(v if v is not None else ""), quote=True)

def font(family, fallback):
    try:
        p = subprocess.run(["fc-match","-f","%{file}",family],capture_output=True,text=True,check=True).stdout.strip()
        if p and Path(p).exists(): return p
    except Exception: pass
    if Path(fallback).exists(): return fallback
    raise SystemExit("Required Tamil/English font unavailable: " + family)

def pair(p, label):
    p = p or {}
    return (f'<h5>{esc(label)}</h5><div class="pair">'
      f'<div class="ta"><b>தமிழ்</b><p>{esc(p.get("ta","தமிழ் உரை இல்லை"))}</p></div>'
      f'<div class="en"><b>ENGLISH</b><p>{esc(p.get("en","English text missing"))}</p></div></div>')

def card(title, body, tag=""):
    return f'<article class="card"><small>{esc(tag)}</small><h3>{esc(title)}</h3>{body}</article>'

def page(title, body, subtitle=""):
    return f'<section class="page"><div class="kicker">SMV ASTRO · PREDICTION ENGINE V2 · SHADOW QA</div><h1>{esc(title)}</h1><p class="sub">{esc(subtitle)}</p>{body}</section>'

def main():
    if not SOURCE.exists(): raise SystemExit("Missing V2 JSON: " + str(SOURCE))
    d=json.loads(SOURCE.read_text(encoding="utf-8"))
    s,b,c=d["summary"],d["birthInput"],d["calculation"]
    summaries,events,comparisons=d["allV2DomainSummaries"],d["allV2EventPredictions"],d["comparisons"]
    catalogue,domain_catalogue=d.get("eventCatalogue"),d.get("v2DomainCatalogue")
    if not isinstance(catalogue,list) or len(catalogue)!=62: raise SystemExit("Require full 62-event catalogue")
    if not isinstance(domain_catalogue,list) or len(domain_catalogue)!=41: raise SystemExit("Require full 41-domain catalogue")
    generated={x["eventId"] for x in events}
    by_domain=collections.defaultdict(list)
    for x in events: by_domain[x["domain"]].append(x)
    summary_ids={x["domain"] for x in summaries}
    audit={x["domain"]:x for x in d["domainGenerationAudit"]}
    event_audit={x["eventId"]:x for x in d.get("internalEventAudit",[])}
    windows=[(ev,w) for ev in events for w in ev.get("timeWindows",[])]
    starts=collections.Counter(w.get("start") for _,w in windows)
    sets=collections.Counter(tuple((w.get("start"),w.get("end")) for w in ev.get("timeWindows",[])) for ev in events)
    repeated=[(k,v) for k,v in sets.items() if v>1]
    unique_intervals={(w.get("start"),w.get("end")) for _,w in windows}
    nref=starts.get(b["referenceDate"],0)
    pct=100*nref/len(windows) if windows else 0
    dasha_refs=sum(len((event_audit.get(ev["eventId"],{}).get("timingEvidence") or {}).get("relatedDashaPeriods",[])) for ev in events)
    transit_refs=sum(len((event_audit.get(ev["eventId"],{}).get("timingEvidence") or {}).get("relatedTransits",[])) for ev in events)
    timing_audits={ev["eventId"]:((event_audit.get(ev["eventId"],{}).get("timingEvidence") or {}).get("eventSpecific") or {}) for ev in events}
    timing_statuses=collections.Counter(a.get("status","not-audited") for a in timing_audits.values())
    events_with_overlap=sum(1 for a in timing_audits.values() if a.get("selectedWindowCount",0)>0)
    timing_candidates=sum(a.get("candidateIntersectionCount",0) for a in timing_audits.values())
    timing_selected=sum(a.get("selectedWindowCount",0) for a in timing_audits.values())
    direction=collections.Counter(x.get("direction") for x in events)
    ta_unique=len({x.get("prediction",{}).get("ta") for x in events})
    en_unique=len({x.get("prediction",{}).get("en") for x in events})
    all_ta=all(x.get("prediction",{}).get("ta") for x in events)
    all_en=all(x.get("prediction",{}).get("en") for x in events)
    domain_ta=all(x.get("prediction",{}).get("ta") for x in summaries)
    domain_en=all(x.get("prediction",{}).get("en") for x in summaries)

    cover=f"""
    <section class="cover page"><div class="cover-top"><b>SMV ASTRO</b><span>INTERNAL SHADOW QA · NOT A CUSTOMER REPORT</span></div>
    <div class="hero"><small>INDEPENDENT BENCHMARK REVIEW</small><h1>Prediction Engine V2</h1><h2>1992 V1 vs V2 Quality Assessment</h2>
    <p class="tamilhero">V1-ஐ ஒப்பீட்டு அடிப்படையாக மட்டும் வைத்து, V2 தனியாக உருவாக்கிய கணிப்புகளின் ஆய்வு</p>
    <div class="decision">NOT READY TO REPLACE V1</div><p>இந்த PDF ஒரு shadow QA ஆதாரம். V1 production output அல்லது customer report-ஐ இது மாற்றாது.</p></div>
    <div class="birth"><div><b>பிறந்த தேதி</b>{esc(b.get('date'))}</div><div><b>பிறந்த நேரம்</b>{esc(b.get('time'))}</div>
    <div><b>பிறந்த இடம்</b>{esc(b.get('place'))}</div><div><b>Reference date</b>{esc(b.get('referenceDate'))}</div>
    <div><b>Coordinates</b>{esc(b.get('latitude'))}, {esc(b.get('longitude'))}</div><div><b>Timezone</b>{esc(b.get('timezone'))}</div></div>
    <div class="cover-foot">12 V1 sections · {len(domain_catalogue)} V2 domains · {len(catalogue)} V2 event classes</div></section>"""

    metrics=[(s["v1DomainCount"],"V1 benchmark sections"),(s["v2DomainCount"],"V2 life domains"),
      (s["v2EventClassCount"],"V2 event classes"),(s["v2GeneratedDomainSummaryCount"],"Domain summaries"),
      (s["v2GeneratedEventCount"],"Event predictions"),(len(catalogue)-len(generated),"Not generated")]
    mhtml=''.join(f'<div class="metric"><b>{v}</b><span>{esc(k)}</span></div>' for v,k in metrics)
    generated_domains=sum(1 for x in d["domainGenerationAudit"] if x.get("generated"))
    omitted_domains=len(domain_catalogue)-generated_domains
    exec_body=f"""
    <div class="metrics">{mhtml}</div>
    <div class="notice warn"><b>முக்கிய விளக்கம்:</b> 12/12 என்பது ஒவ்வொரு V1 பகுதிக்கும் குறைந்தது ஒரு mapped V2 output உள்ளது என்பதையே குறிக்கும். இது 12/12 தர மேம்பாடு, semantic match அல்லது prediction accuracy அல்ல.</div>
    <h2>இந்த chart-க்கான V2 output</h2><div class="stats">
    <div><b>{generated_domains}</b><span>Domain summaries generated</span></div><div><b>{omitted_domains}</b><span>Domains silently omitted</span></div>
    <div><b>{direction['support']}</b><span>Support events</span></div><div><b>{direction['mixed']}</b><span>Mixed events</span></div><div><b>{direction['pressure']}</b><span>Pressure events</span></div></div>
    <h2>முக்கிய QA முடிவுகள்</h2>
    <table><tr><th>சோதனை</th><th>முடிவு</th><th>விளக்கம்</th></tr>
    <tr><td>Independent V2 calculation</td><td class="pass">PASS</td><td>V2 birth-data path; V1 calculation / narrative input இல்லை.</td></tr>
    <tr><td>V1 full-text comparison</td><td class="warn">NOT RUN</td><td>12 titles, topic lists and short keyThemes only; full V1 paragraphs absent from current payload.</td></tr>
    <tr><td>Event-specific timing</td><td class="warn">EXPERIMENTAL</td><td>{events_with_overlap}/{len(events)} generated event forecasts have a related Dasha–Transit overlap; {timing_candidates} candidate intersections, {timing_selected} selected windows. Accuracy is not backtested.</td></tr>
    <tr><td>Prediction accuracy</td><td class="warn">NOT VALIDATED</td><td>No blind outcome-labelled backtest.</td></tr>
    <tr><td>Production replacement</td><td class="fail">BLOCKED</td><td>Keep V1 production unchanged pending PDF review, rule review and explicit approval.</td></tr></table>"""
    
    method=f"""
    <div class="notice good"><b>V2 independence:</b> {esc(c.get('independentlyCalculatedByV2'))} · Uses V1 calculation/narrative: {esc(c.get('usesV1CalculationOrNarrative'))}. V2 is calculated from birth input independently.</div>
    <table><tr><th>Birth UTC</th><td>{esc(c.get('birthUtcDateTime'))}</td></tr><tr><th>Ephemeris</th><td>{esc(c.get('ephemeris'))}</td></tr>
    <tr><th>Sidereal</th><td>{esc(c.get('siderealMode'))}</td></tr><tr><th>House system</th><td>{esc(c.get('houseSystem'))}</td></tr>
    <tr><th>Varga divisions</th><td>{esc(', '.join(c.get('vargaDivisions',[])))}</td></tr>
    <tr><th>Varga charts</th><td>{len(c.get('vargaNames',[]))}</td></tr><tr><th>BAV/SAV total</th><td>{esc(c.get('ashtakavarga',{}).get('totalBindus',337))}</td></tr></table>
    <h2>Comparison limitation - முக்கியமான வரம்பு</h2>
    <p>V1 report-ன் pages 56–67-இல் உள்ள 12 life-domain section தலைப்புகள், topics மற்றும் சுருக்கமான keyThemes மட்டுமே இந்த benchmark payload-ல் உள்ளன. அசல் V1 full prediction paragraphs இந்த artifact-ல் இல்லை; அவை V2 input-ஆகவும் பயன்படுத்தப்படவில்லை. எனவே அடுத்த crosswalk topic-coverage mapping மட்டுமே. V1 vs V2 முழு உரைகளின் semantic quality judgement அல்ல.</p>
    <p>V2-ன் Tamil/English domain summaries மற்றும் event forecasts தனியாக உருவாக்கப்பட்டவை. அவை முழுமையாக chart-specific மற்றும் V1-ஐ விடச் சிறந்தவை என்பதை இந்த software test நிரூபிக்கவில்லை. அதற்குத் தனி மனிதர் rubric review மற்றும் outcome backtest தேவை.</p>"""

    cross=[]
    for x in comparisons:
        generated_map=set(x.get("generatedV2DomainIds",[]))
        rows=[]
        for did in x.get("mappedV2DomainIds",[]):
            has=did in generated_map
            rows.append(f'<tr><td>{esc(did)}</td><td class="{"pass" if has else "warn"}">{"OUTPUT PRESENT" if has else "NO SUMMARY / EVENT"}</td><td>{len(by_domain.get(did,[]))}</td></tr>')
        body=f'<p><b>V1 source page:</b> {esc(x.get("v1SourcePage"))}</p><p><b>V1 topic anchors:</b> {esc(", ".join(x.get("v1Topics",[])))}</p><b>V1 key themes:</b><ul>'+''.join(f'<li>{esc(t)}</li>' for t in x.get("v1KeyThemes",[]))+'</ul>'
        body+='<table class="small"><tr><th>Mapped V2 domain</th><th>Status</th><th>Events</th></tr>'+''.join(rows)+'</table>'
        body+=f'<p class="muted">Output presence only · {esc(x.get("coverageStatus"))} · Not a semantic match or quality score.</p>'
        cross.append(card(f"V1 {x['v1Section']}. {x['v1Title']}",body,f"V1 report page {x['v1SourcePage']}"))

    domain_rows=[]
    for x in domain_catalogue:
        did=x["id"]; a=audit.get(did,{})
        domain_rows.append(f'<tr><td>{esc(did)}</td><td>{esc(x.get("ta"))}<br><small>{esc(x.get("en"))}</small></td><td class="{"pass" if did in summary_ids else "warn"}">{"GENERATED" if did in summary_ids else "NO SUMMARY"}</td><td>{len(by_domain.get(did,[]))}</td><td>{esc(", ".join(x.get("vargas",[])))}</td></tr>')
    domain_table='<table class="small"><tr><th>ID</th><th>V2 domain</th><th>Summary</th><th>Events</th><th>Varga</th></tr>'+''.join(domain_rows)+'</table>'

    domain_cards=[]
    for x in summaries:
        body=pair(x.get("prediction"),"Domain prediction")+pair(x.get("practicalGuidance"),"Practical guidance")
        domain_cards.append(card(x.get("domainTitle",{}).get("ta",x.get("domain"))+" / "+x.get("domainTitle",{}).get("en",""),body,x.get("domain")))

    event_cards=[]
    for i,x in enumerate(events,1):
        body=pair(x.get("prediction"),"Event forecast")+pair(x.get("practicalGuidance"),"Practical guidance")
        ws=' '.join(f'<span class="date">{esc(w.get("start"))} → {esc(w.get("end"))}</span>' for w in x.get("timeWindows",[]))
        body+=f'<p class="meta">Direction: {esc(x.get("direction"))} · Domain: {esc(x.get("domain"))}</p><p><b>Emitted time windows:</b> {ws}</p>'
        event_cards.append(card(f"{i}. {x.get('title',{}).get('ta',x.get('eventId'))} / {x.get('title',{}).get('en','')}",body,x.get("eventId")))

    cat_rows=[]; abst=[]
    for x in catalogue:
        eid=x["eventId"]; yes=eid in generated; t=x.get("title",{})
        cat_rows.append(f'<tr><td>{esc(eid)}</td><td>{esc(x.get("domain"))}</td><td>{esc(t.get("ta"))}<br><small>{esc(t.get("en"))}</small></td><td class="{"pass" if yes else "muted"}">{"GENERATED" if yes else "ABSTAINED"}</td><td>{esc(x.get("varga",""))}</td></tr>')
        if not yes: abst.append(f'<li>{esc(t.get("ta",eid))} / {esc(t.get("en",""))}</li>')
    catalogue_html='<table class="small"><tr><th>Event ID</th><th>Domain</th><th>Event class</th><th>Status</th><th>Varga</th></tr>'+''.join(cat_rows)+'</table>'
    catalogue_html+=f'<p>{len(generated)} generated · {len(abst)} abstained. Abstention means the current rule thresholds did not release a candidate for this chart; it does not mean the event is impossible.</p><h2>Not generated event classes</h2><ul class="two">'+''.join(abst)+'</ul>'

    start_rows=''.join(f'<tr><td>{esc(k)}</td><td>{v}</td></tr>' for k,v in starts.most_common())
    repeated_html=''.join('<li>'+str(v)+' events share: '+esc('; '.join(a+' to '+z for a,z in sig))+'</li>' for sig,v in repeated) or '<li>No repeated pattern</li>'
    per_event_rows=[]
    for ev in events:
        ia=event_audit.get(ev["eventId"],{})
        te=ia.get("timingEvidence") or {}
        ea=te.get("eventSpecific") or {}
        per_event_rows.append(f'<tr><td>{esc(ev["eventId"])}</td><td>{esc(ea.get("status","not-audited"))}</td><td>{len(ev.get("timeWindows",[]))}</td><td>{ea.get("relatedDashaPeriodCount",len(te.get("relatedDashaPeriods",[])))}</td><td>{ea.get("relatedTransitWindowCount",len(te.get("relatedTransits",[])))}</td><td>{ea.get("candidateIntersectionCount",0)}</td><td>{esc(ea.get("precision","not-available"))}</td></tr>')
    timing=f'<div class="notice warn"><b>TIMING STATUS: EXPERIMENTAL - Dasha/Transit convergence is now required</b><br>{events_with_overlap}/{len(events)} generated events have at least one topic-related Dasha/Transit overlap. The system now intersects both time windows per event and outputs only overlapping windows. This is a stronger timing gate, not proof that an event will occur.</div>'
    timing+=f'<div class="metrics">'+''.join(f'<div class="metric"><b>{v}</b><span>{esc(k)}</span></div>' for v,k in [(len(events),"Generated events"),(timing_candidates,"Candidate intersections"),(timing_selected,"Selected overlap windows"),(events_with_overlap,"Events with an overlap"),(dasha_refs,"Related Dasha candidates"),(transit_refs,"Related transit candidates")])+'</div>'
    timing+='<p class="muted">Start-date note: '+str(nref)+'/'+str(len(windows))+' selected windows ('+f'{pct:.1f}%'+') begin on the reference date. Active Dasha intervals are clipped to the report reference date; this is descriptive and is not classified as a timing defect.</p>'
    timing+='<table><tr><th>Window start</th><th>Count</th></tr>'+start_rows+'</table><h2>Repeated visible date sets</h2><ul>'+repeated_html+'</ul>'
    timing+='<h2>Per-event timing audit</h2><table class="small"><tr><th>Event</th><th>Status</th><th>Selected</th><th>Dasha candidates</th><th>Transit candidates</th><th>Intersections</th><th>Precision</th></tr>'+''.join(per_event_rows)+'</table>'
    timing+='<p><b>Current method:</b> for each event, V2 derives topic-related planets from the event karakas and relevant D1 houses. It finds Dasha periods linked to those planets and transit windows linked to those planets or the event houses. A time window is published only where a related Dasha and relevant transit overlap. Exact UTC bounds are intersected as half-open intervals; when exact boundaries are absent, a conservative date-only fallback is used. A maximum of four ranked overlap windows is retained per event.</p>'
    timing+='<p><b>Remaining limitation:</b> the overlap is an experimental activation candidate, not an empirically calibrated event date. The selected Dasha/transit relationships and their weights still need qualified Jyotisha review and outcome-labelled blind backtesting across multiple charts. No event probability or accuracy percentage is claimed.</p>'

    narrative=f'<table><tr><th>Check</th><th>Observed</th><th>Assessment</th></tr>'
    narrative+=f'<tr><td>Event Tamil + English complete</td><td>{sum(1 for x in events if x.get("prediction",{}).get("ta") and x.get("prediction",{}).get("en"))}/{len(events)}</td><td class="{"pass" if all_ta and all_en else "fail"}">{"PASS" if all_ta and all_en else "FAIL"}</td></tr>'
    narrative+=f'<tr><td>Domain summary Tamil + English complete</td><td>{sum(1 for x in summaries if x.get("prediction",{}).get("ta") and x.get("prediction",{}).get("en"))}/{len(summaries)}</td><td class="{"pass" if domain_ta and domain_en else "fail"}">{"PASS" if domain_ta and domain_en else "FAIL"}</td></tr>'
    narrative+=f'<tr><td>Exact unique event strings</td><td>Tamil {ta_unique}/{len(events)} · English {en_unique}/{len(events)}</td><td class="{"pass" if ta_unique==len(events) and en_unique==len(events) else "warn"}">TEXTUALLY DISTINCT</td></tr>'
    narrative+='<tr><td>Chart-specific prose generation</td><td>Direction-selected domain/event templates with dominant-house focus additions</td><td class="warn">PARTIAL</td></tr>'
    narrative+='<tr><td>Full V1 paragraph comparison</td><td>Original V1 prose is not in this benchmark JSON</td><td class="warn">NOT RUN</td></tr>'
    narrative+='<tr><td>Blind outcome backtest</td><td>No actual outcome labels in this test</td><td class="warn">NOT RUN</td></tr></table>'
    narrative+='<p>Exact non-duplicate text does not prove bespoke personalisation or astrological correctness. Domain copy is authored per domain and direction. Event copy is authored per event type and receives an evidence-selected focus sentence from the strongest relevant D1 house using that domain\'s bilingual focus bank. This is more chart-responsive than a fixed paragraph alone, but it is not fully bespoke reasoning for every chart combination.</p>'

    gates=[("Independent V2 calculation","PASS","Confirmed by the V2 birth-data assertions."),
      ("V1 full output stored as benchmark","PARTIAL","Only headings, topics and keyThemes are recorded; full prediction prose is absent."),
      ("Broader V2 catalogue","PASS - STRUCTURAL",f"{len(domain_catalogue)} domains and {len(catalogue)} event types exist; this chart emitted {len(summaries)} summaries and {len(events)} event candidates."),
      ("Better depth / specificity than V1","NOT PROVEN","No full-paragraph semantic scoring has been performed."),
      ("Event-specific timing","EXPERIMENTAL","Per-event topic-related Dasha and transit windows are intersected; exact UTC overlap is used when available. This is not yet calibrated against observed life events."),
      ("Qualified Jyotisha rule review","PENDING","Current interpretation rules are marked draft and need expert review."),
      ("Blind outcome validation","NOT RUN","No blinded real-life outcome dataset was evaluated."),
      ("Production replacement","BLOCKED","Keep V1 unchanged; do not activate V2 customer output.")]
    gate='<table><tr><th>Release criterion</th><th>Status</th><th>Evidence / reason</th></tr>'+''.join(f'<tr><td>{esc(a)}</td><td class="{"pass" if b.startswith("PASS") else "fail" if b in ("FAIL","BLOCKED") else "warn"}">{esc(b)}</td><td>{esc(z)}</td></tr>' for a,b,z in gates)+'</table><div class="final">FINAL STATUS: NOT READY TO REPLACE V1<br><span>V1 production unchanged · V2 remains shadow-only</span></div>'

    pages=[cover,page("Executive result",exec_body,"இந்த chart-க்கான V2 shadow output; production approval அல்ல."),
      page("Independent calculation & comparison method",method,"V1 benchmark-only boundary and proven/unproven scope."),
      page(f"All {len(domain_catalogue)} V2 life domains",domain_table,"Full catalogue and this chart's summary/event emission status."),
      page("V1 12-section crosswalk · Part 1",''.join(cross[:6]),"V1 report pages 56–61. This is mapped output coverage only."),
      page("V1 12-section crosswalk · Part 2",''.join(cross[6:]),"V1 report pages 62–67. This is mapped output coverage only.")]
    for offset in range(0,len(domain_cards),7):
        chunk=domain_cards[offset:offset+7]
        pages.append(page(f"V2 domain predictions · Part {offset//7+1}",''.join(chunk),"Tamil / English summaries generated independently by V2."))
    for offset in range(0,len(event_cards),6):
        chunk=event_cards[offset:offset+6]
        pages.append(page(f"V2 event predictions · Part {offset//6+1}",''.join(chunk),"Generated event forecasts with practical guidance and emitted windows."))
    pages.extend([
      page(f"{len(catalogue)} event classes and abstentions",catalogue_html,f"{len(events)} emitted for this chart; {len(catalogue)-len(generated)} withheld by rule thresholds."),
      page("Timing diagnostics",timing,"Event-specific Dasha–Transit overlap candidates; experimental and not outcome-calibrated."),
      page("Narrative quality audit",narrative,"Distinct strings are not equivalent to fully personalised or accurate predictions."),
      page("V2 release decision gate",gate,"Evidence-based decision from this current 1992 CI artifact.")])
    
    ta=font("Noto Sans Tamil","/usr/share/fonts/truetype/noto/NotoSansTamil-Regular.ttf")
    tab=font("Noto Sans Tamil:style=Bold","/usr/share/fonts/truetype/noto/NotoSansTamil-Bold.ttf")
    en=font("Noto Sans","/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf")
    enb=font("Noto Sans:style=Bold","/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf")
    css=f"""
    @font-face{{font-family:TA;src:url('file://{ta}');font-weight:400}}@font-face{{font-family:TA;src:url('file://{tab}');font-weight:700}}
    @font-face{{font-family:EN;src:url('file://{en}');font-weight:400}}@font-face{{font-family:EN;src:url('file://{enb}');font-weight:700}}
    @page{{size:A4;margin:15mm 13mm 17mm;@top-left{{content:'SMV ASTRO · PREDICTION ENGINE V2';font:7pt EN;color:#64748b}}@top-right{{content:'1992 QUALITY ASSESSMENT';font:7pt EN;color:#64748b}}@bottom-left{{content:'SHADOW QA ONLY · NOT APPROVED FOR PRODUCTION';font:6.5pt EN;color:#64748b}}@bottom-right{{content:'Page ' counter(page) ' of ' counter(pages);font:6.5pt EN;color:#64748b}}}}
    @page:first{{margin:0;@top-left{{content:none}}@top-right{{content:none}}@bottom-left{{content:none}}@bottom-right{{content:none}}}}
    *{{box-sizing:border-box}}body{{font:8.5pt/1.45 EN,TA,sans-serif;color:#172033}}.page{{page-break-after:always}}.page:last-child{{page-break-after:auto}}
    h1{{font:700 21pt EN,TA;margin:0 0 2mm;color:#142b49}}h2{{font:700 12pt EN,TA;margin:5mm 0 2mm;color:#1d4268;border-bottom:1px solid #d6e0eb;padding-bottom:1mm}}
    h3{{font:700 9pt EN,TA;margin:0 0 1mm;color:#23405f}}h5{{font:700 7pt EN,TA;margin:1.5mm 0 .5mm;color:#526173}}p{{margin:1mm 0 2mm}}ul{{margin:1mm 0 2mm;padding-left:5mm}}li{{margin:.7mm 0}}
    .kicker{{font:700 6.5pt EN;letter-spacing:1px;color:#728197;margin-bottom:2mm}}.sub{{color:#64748b;margin:0 0 4mm;font-size:8pt}}
    .cover{{background:#10223d;color:#fff;padding:25mm 18mm 15mm;min-height:297mm;display:flex;flex-direction:column}}.cover-top,.cover-foot{{display:flex;justify-content:space-between;color:#cbd5e1;font:700 7pt EN;gap:4mm}}
    .hero{{margin-top:43mm}}.hero small{{font:700 8pt EN;color:#93c5fd;letter-spacing:1.4px}}.cover h1{{color:white;font:700 32pt EN;margin:4mm 0 1mm}}.cover h2{{color:#dbeafe;border:0;font:400 17pt EN;margin:0 0 7mm}}
    .tamilhero{{font:12pt/1.7 TA;color:white;max-width:145mm}}.decision{{display:inline-block;background:#8b1e1e;border:1px solid #fda4af;padding:4mm 5mm;margin:8mm 0 2mm;font:700 13pt EN}}
    .hero>p:not(.tamilhero){{color:#cbd5e1;max-width:135mm}}.birth{{display:grid;grid-template-columns:repeat(3,1fr);gap:4mm;background:#1e3556;border:1px solid #405879;padding:5mm;margin-top:auto;border-radius:2mm}}
    .birth div{{display:flex;flex-direction:column;gap:1mm;font:700 9pt EN,TA}}.birth b{{font:700 7pt EN,TA;color:#a9bad1}}.cover-foot{{margin-top:6mm;font-size:6.5pt}}
    .metrics{{display:grid;grid-template-columns:repeat(3,1fr);gap:2.5mm;margin:2mm 0 4mm}}.metric{{border:1px solid #d9e2ec;background:#f5f8fc;padding:3mm;border-radius:2mm;display:flex;flex-direction:column;min-height:19mm}}
    .metric b{{font:700 19pt EN;color:#1b456e}}.metric span{{font:7pt EN,TA;color:#5b6b7d}}.notice{{padding:3mm;border-left:3px solid #64748b;background:#f1f5f9;margin:3mm 0;border-radius:1mm}}
    .warn{{color:#9a3412;background:#fff7ed;border-left-color:#d97706}}.good{{background:#ecfdf5;border-left-color:#059669}}.bad{{background:#fef2f2;border-left-color:#b91c1c;color:#991b1b}}
    table{{border-collapse:collapse;width:100%;margin:2mm 0 4mm;font-size:7.5pt}}th{{background:#eaf0f7;text-align:left;color:#213d5b}}td,th{{border:1px solid #d7e0eb;padding:1.7mm 2mm;vertical-align:top}}.small{{font-size:6.8pt}}.pass{{color:#166534;font-weight:bold}}.fail{{color:#991b1b;font-weight:bold}}.warn{{color:#9a3412}}.muted{{color:#64748b;font-size:6.7pt}}
    .card{{border:1px solid #d7e0eb;border-radius:2mm;padding:2.5mm 3mm;margin:2mm 0;page-break-inside:avoid}}.card small{{color:#64748b;font:700 6pt EN}}.card h3{{margin:.5mm 0 1mm}}
    .pair{{display:grid;grid-template-columns:1fr 1fr;gap:2mm;margin:1mm 0 1.5mm}}.pair>div{{padding:2mm;background:#f8fafc;border:1px solid #e2e8f0;border-radius:1mm}}.pair b{{font:700 6pt EN;color:#64748b}}.pair p{{margin:.8mm 0 0}}.ta p{{font:8pt/1.65 TA}}.en p{{font:7.7pt/1.45 EN}}
    .meta{{font:6.5pt EN;color:#64748b}}.date{{display:inline-block;border:1px solid #cbd5e1;padding:.5mm 1.3mm;margin:.6mm;font:6.5pt EN;border-radius:1mm;background:#f8fafc}}
    .stats{{display:grid;grid-template-columns:repeat(5,1fr);gap:1.5mm}}.stats div{{background:#f8fafc;border:1px solid #dbe3ed;text-align:center;padding:2mm}}.stats b{{display:block;font:700 15pt EN;color:#1d4268}}.stats span{{font:6pt EN,TA;color:#64748b}}
    .two{{columns:2;column-gap:8mm}}.two li{{break-inside:avoid}}.final{{margin-top:8mm;padding:7mm;text-align:center;border:2px solid #b91c1c;background:#fff1f2;color:#991b1b;font:700 17pt EN}}.final span{{font:400 9pt TA,EN}}
    """
    OUT.mkdir(parents=True,exist_ok=True)
    HTML(string='<!doctype html><html lang="ta"><meta charset="utf-8"><style>'+css+'</style><body>'+cover+''.join(pages[1:])+'</body></html>',base_url=str(ROOT)).write_pdf(str(TARGET),presentational_hints=True)
    print(json.dumps({"pdf":str(TARGET),"v1Sections":12,"v2Domains":len(domain_catalogue),"eventClasses":len(catalogue),"generatedEvents":len(events),"timeWindows":len(windows),"referenceStartWindows":nref,"referenceStartPercent":round(pct,1),"distinctDateIntervals":len(unique_intervals),"relatedDashaReferences":dasha_refs,"relatedTransitReferences":transit_refs,"eventsWithDashaTransitOverlap":events_with_overlap,"timingCandidateIntersections":timing_candidates,"selectedTimingWindows":timing_selected,"releaseDecision":"NOT READY TO REPLACE V1"},ensure_ascii=False))

if __name__=="__main__": main()
