import { useEffect, useState } from "react";
import Sidebar from "../components/Sidebar";
import { getApartments, getPersonDebtAccounts } from "../services/api";
import "./accounts.css";

const money = (value) => Number(value || 0).toLocaleString("tr-TR", { style: "currency", currency: "TRY" });
const roles = { owner: "Malik", tenant: "Kiracı", resident: "Sakin", family: "Aile üyesi" };
const unitName = (unit) => [unit.block_name, `Daire ${unit.unit_number}`].filter(Boolean).join(" / ");
const normalize = (value) => String(value).toLocaleLowerCase("tr-TR").normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/ı/g, "i").trim();

export default function PersonDebt() {
  const token = localStorage.getItem("access_token");
  const currentYear = new Date().getFullYear();
  const [apartments, setApartments] = useState([]);
  const [apartmentId, setApartmentId] = useState("");
  const [year, setYear] = useState(currentYear);
  const [result, setResult] = useState(null);
  const [search, setSearch] = useState("");
  const [personId, setPersonId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getApartments(token).then((items) => {
      if (!active) return;
      setApartments(items);
      setApartmentId(String(items[0]?.id || ""));
    }).catch((err) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [token]);

  async function queryAccounts(event) {
    event.preventDefault();
    if (!apartmentId || loading) return;
    setLoading(true);
    setResult(null);
    setPersonId(null);
    setError("");
    try {
      setResult(await getPersonDebtAccounts(token, apartmentId, year));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const matches = (result?.people || []).filter((person) =>
    normalize([person.name, ...person.units.map(unitName)].join(" ")).includes(normalize(search)));
  const selected = matches.find((person) => person.id === personId);
  return (
    <div className="app-layout">
      <Sidebar active="person-debt" />
      <main className="main-content accounts-page">
        <header className="page-header"><div><h1>Kişi Borç Sorgulama</h1><p>Kişiye bağlı dairelerin aidat, devreden borç ve ödeme hesaplarını inceleyin.</p></div></header>
        {error && <div className="error-message" role="alert">{error}</div>}
        <form className="content-card account-controls no-print" onSubmit={queryAccounts}>
          <label>Apartman / Site<select value={apartmentId} disabled={loading} onChange={(e) => { setApartmentId(e.target.value); setResult(null); setPersonId(null); }}>
            {!apartments.length && <option value="">Apartman bulunamadı</option>}
            {apartments.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select></label>
          <label>Hesap yılı<input type="number" min="1900" max={currentYear} required disabled={loading} value={year} onChange={(e) => { setYear(e.target.value); setResult(null); setPersonId(null); }} /></label>
          <label className="account-search">Ad, soyad veya daire<input type="search" placeholder="Örn. Ahmet, Daire 5" value={search} onChange={(e) => { setSearch(e.target.value); setPersonId(null); }} /></label>
          <button className="primary-button" disabled={loading || !apartmentId}>{loading ? "Sorgulanıyor..." : "Sorgula"}</button>
        </form>
        <p className="account-note">Borçlar daireye kayıtlıdır. Aynı daireye bağlı malik ve kiracı aynı borcu görebilir; bu tutar şahsi borç tespiti değildir. Yalnızca güncel aktif kişi bağlantıları gösterilir.</p>
        {loading && <p>Hesaplar yükleniyor...</p>}
        {result && <div className="account-split">
          <section className="content-card account-person-list no-print">
            <h2>Kişiler ({matches.length})</h2>
            {!matches.length && <p>Eşleşen kişi bulunamadı.</p>}
            {matches.map((person) => <button className={`account-person ${person.id === personId ? "selected" : ""}`} key={person.id} type="button" onClick={() => setPersonId(person.id)}>
              <span><strong>{person.name}</strong><small>{person.units.map(unitName).join(", ")}</small></span><strong>{money(person.totals.remaining)}</strong>
            </button>)}
          </section>
          <section className="content-card account-statement">
            {!selected ? <div><h2>Hesap ekstresi</h2><p>Hesap ayrıntıları için listeden bir kişi seçin.</p></div> : <>
              <div className="account-section-heading"><div><h2>{selected.name}</h2><p>{result.year} hesap ekstresi · Bakiye tarihi: {result.cutoff}</p></div><button className="primary-button no-print" type="button" onClick={() => window.print()}>Yazdır</button></div>
              <div className="account-stats">
                <div className="account-highlight"><span>Toplam kalan borç</span><strong>{money(selected.totals.remaining)}</strong></div>
                <div><span>{result.year} kalan aidat</span><strong>{money(selected.totals.current_due_remaining)}</strong></div>
                <div><span>Eski yıllardan kalan aidat</span><strong>{money(selected.totals.old_due_remaining)}</strong></div>
                <div><span>Önceki dönem borçları</span><strong>{money(selected.totals.previous_debt_remaining)}</strong></div>
                <div><span>Toplam tahakkuk</span><strong>{money(selected.totals.charged)}</strong></div>
                <div><span>Toplam ödeme</span><strong>{money(selected.totals.paid)}</strong></div>
                <div><span>Mahsup edilmemiş fazla ödeme</span><strong>{money(selected.totals.excess)}</strong></div>
              </div>
              {selected.units.map((unit) => <section className="account-unit-detail" key={unit.unit_id}>
                <div className="account-section-heading"><div><h3>{unitName(unit)}</h3><p>{unit.roles.map((role) => roles[role] || role).join(", ")}</p></div><strong>{money(unit.remaining)}</strong></div>
                <div className="account-table-scroll"><table className="account-table"><thead><tr><th>Dönem / Açıklama</th><th>Tahakkuk</th><th>Ödeme</th><th>Kalan</th></tr></thead><tbody>
                  {unit.lines.map((line) => <tr key={`${line.kind}-${line.id}`}>
                    <td>{line.period}{line.description && <small>{line.description}</small>}{line.payments.length > 0 && <small>{line.payments.map((p) => `${p.date}: ${money(p.amount)}`).join(" · ")}</small>}</td><td>{money(line.charged)}</td><td>{money(line.paid)}</td><td><strong>{money(line.remaining)}</strong></td>
                  </tr>)}
                </tbody></table>{!unit.lines.length && <p>Bu dönem için borç kaydı bulunmuyor.</p>}</div>
              </section>)}
            </>}
          </section>
        </div>}
      </main>
    </div>
  );
}
