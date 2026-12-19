import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import { getApartments, previewYearTransfer, approveYearTransfer } from "../services/api";
import "./accounts.css";

const money = (value) => Number(value || 0).toLocaleString("tr-TR", { style: "currency", currency: "TRY" });
const unitName = (unit) => [unit.block_name, `Daire ${unit.unit_number}`].filter(Boolean).join(" / ");
const sum = (rows, key) => rows.reduce((s, row) => s + Number(row[key] || 0), 0);

export default function YearEnd() {
  const token = localStorage.getItem("access_token");
  const now = new Date();
  const [apartments, setApartments] = useState([]);
  const [apartmentId, setApartmentId] = useState("");
  const [year, setYear] = useState(now.getMonth() === 11 ? now.getFullYear() : now.getFullYear() - 1);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    getApartments(token).then((items) => {
      if (!active) return;
      setApartments(items);
      setApartmentId(String(items[0]?.id || ""));
    }).catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, [token]);

  function resetPreview() {
    setResult(null);
    setConfirmed(false);
    setError("");
    setMessage("");
  }

  async function getPreview(event) {
    event.preventDefault();
    resetPreview();
    setBusy(true);
    try {
      setResult(await previewYearTransfer(token, apartmentId, year));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function approve() {
    if (!result?.can_transfer || !confirmed || busy) return;
    if (!window.confirm(`${year} yılı kapanış hesapları ${Number(year) + 1} yılı için onaylansın mı?`)) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await approveYearTransfer(token, apartmentId, year, result.fingerprint);
      setMessage(response.message);
      setConfirmed(false);
      setResult(await previewYearTransfer(token, apartmentId, year));
    } catch (err) {
      setError(err.message);
      setResult(null);
      setConfirmed(false);
    } finally {
      setBusy(false);
    }
  }

  const snapshot = result?.snapshot;
  const live = result?.live_units || [];
  const liveLines = live.flatMap((unit) => unit.lines
    .filter((line) => Number(line.remaining) > 0)
    .map((line) => ({ unit, line })));

  return (
    <div className="app-layout">
      <Sidebar active="year-end" />
      <main className="main-content accounts-page">
        <header className="page-header"><div><h1>Yıl Sonu İşlemleri</h1><p>Kapanış hesaplarını kontrol edin, sonraki yıl için açılış bakiyelerini onaylayın.</p></div></header>
        {error && <div className="error-message" role="alert">{error}</div>}
        {message && <div className="success-message" role="status">{message}</div>}
        {!ready ? <p>Yükleniyor...</p> : !apartments.length ? <p>Henüz yönetilen apartman bulunmuyor.</p> : (
          <form className="content-card account-controls" onSubmit={getPreview}>
            <label>Apartman / Site
              <select value={apartmentId} disabled={busy} onChange={(e) => { setApartmentId(e.target.value); resetPreview(); }}>
                {apartments.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>
            <label>Kapanacak yıl
              <input type="number" min="1900" max={now.getFullYear()} required value={year} disabled={busy}
                onChange={(e) => { setYear(e.target.value); resetPreview(); }} />
            </label>
            <div><span className="account-label">Açılacak yıl</span><strong className="account-target">{Number(year) + 1}</strong></div>
            <button className="primary-button" disabled={busy}>{busy ? "İşleniyor..." : "Hesapları Önizle"}</button>
          </form>
        )}
        {snapshot && (
          <>
            <section className="content-card">
              <div className="account-section-heading">
                <div><h2>{snapshot.source_year} → {snapshot.target_year} devir özeti</h2>
                  <p>Bakiye tarihi: {snapshot.cutoff}</p></div>
                <span className={result.transfer ? "account-status approved" : "account-status"}>{result.transfer ? "Onaylandı" : "Önizleme"}</span>
              </div>
              {result.transfer && <p>Onay tarihi: {new Date(result.transfer.approved_at).toLocaleString("tr-TR")}</p>}
              <div className="account-stats">
                <div><span>Kasa açılış bakiyesi</span><strong>{money(snapshot.cash.cash_balance)}</strong></div>
                <div><span>{snapshot.source_year} kalan aidat</span><strong>{money(snapshot.totals.current_due_remaining)}</strong></div>
                <div><span>Eski yıllardan kalan aidat</span><strong>{money(snapshot.totals.old_due_remaining)}</strong></div>
                <div><span>Önceki dönem borçları</span><strong>{money(snapshot.totals.previous_debt_remaining)}</strong></div>
                <div className="account-highlight"><span>Toplam devreden borç</span><strong>{money(snapshot.totals.remaining)}</strong></div>
                <div><span>Mahsup edilmemiş fazla ödeme</span><strong>{money(snapshot.totals.excess)}</strong></div>
              </div>
              <p className="account-note">Kasa devri yeni bir gelir değildir. Daire ve kişi kayıtları korunur; aidat ve borçlar mevcut kayıtları üzerinden tahsil edilir. Fazla ödemeler başka aylara otomatik mahsup edilmez.</p>
              {result.reason && !result.transfer && <p className="account-warning">{result.reason}</p>}
              {result.can_transfer && (
                <div className="account-approval">
                  <label><input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} disabled={busy} /> Kasa ve daire bakiyelerini kontrol ettim, devri onaylıyorum.</label>
                  <button className="primary-button" type="button" onClick={approve} disabled={!confirmed || busy}>{snapshot.target_year} Yılına Devret</button>
                </div>
              )}
            </section>
            <section className="content-card">
              <div className="account-section-heading"><h2>Daire bazlı {result.transfer ? "onaylı açılış" : "devir"} borçları</h2></div>
              <div className="account-table-scroll">
                <table className="account-table">
                  <thead><tr><th>Daire</th><th>Bağlı kişiler</th><th>Yıllık aidat</th><th>Eski aidat</th><th>Diğer eski borç</th><th>Toplam</th><th>Fazla ödeme</th></tr></thead>
                  <tbody>{snapshot.units.map((unit) => (
                    <tr key={unit.unit_id}><td>{unitName(unit)}</td><td>{unit.people.join(", ") || "—"}</td><td>{money(unit.current_due_remaining)}</td><td>{money(unit.old_due_remaining)}</td><td>{money(unit.previous_debt_remaining)}</td><td><strong>{money(unit.remaining)}</strong></td><td>{money(unit.excess)}</td></tr>
                  ))}</tbody>
                </table>
                {!snapshot.units.length && <p>Kayıtlı daire bulunmuyor.</p>}
              </div>
            </section>
            {result.transfer && (
              <section className="content-card">
                <div className="account-section-heading"><div><h2>Devreden borçların güncel durumu</h2><p>Sonraki tahsilatlar ve düzeltmeler asıl kayıtlar üzerinden güncellenir. Onaylı açılış özeti değişmez.</p></div><strong>{money(sum(live, "remaining"))}</strong></div>
                <div className="account-table-scroll"><table className="account-table"><thead><tr><th>Daire</th><th>Dönem</th><th>Asıl borç</th><th>Ödenen</th><th>Kalan</th><th>İşlem</th></tr></thead>
                  <tbody>{liveLines.map(({ unit, line }) => {
                    const [month, dueYear] = line.period.split("/");
                    const url = line.kind === "due" ? `/aidatlar?year=${dueYear}&month=${Number(month)}&apartment=${apartmentId}` : `/aidatlar?previous=1&apartment=${apartmentId}`;
                    return <tr key={`${line.kind}-${line.id}`}><td>{unitName(unit)}</td><td>{line.period}</td><td>{money(line.charged)}</td><td>{money(line.paid)}</td><td><strong>{money(line.remaining)}</strong></td><td><Link className="account-link" to={url}>Tahsilata git</Link></td></tr>;
                  })}</tbody>
                </table>{!liveLines.length && <p>Devreden açık borç bulunmuyor.</p>}</div>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
