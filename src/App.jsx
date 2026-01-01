import { useEffect, useMemo, useState } from "react";
import Papa from "papaparse";
import * as XLSX from "xlsx";
import styles from "./App.module.css";

function normalizePhone(raw) {
  if (!raw) return "";
  const digits = String(raw).replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

const STORAGE_KEY = "wa_opened_map_v3";

export default function App() {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");
  const [openedMap, setOpenedMap] = useState({}); // { [phone]: true }

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setOpenedMap(JSON.parse(saved));
    } catch {}
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(openedMap));
    } catch {}
  }, [openedMap]);

  const parsedRows = useMemo(() => {
    return rows
      .map((r, idx) => {
        const name = (r["Name"] ?? r["name"] ?? "").toString().trim();
        const phoneRaw =
          r["Phone Number"] ?? r["phone"] ?? r["PhoneNumber"] ?? "";
        const phone = normalizePhone(phoneRaw);

        const waLink = phone ? `https://wa.me/${phone}` : "";

        return {
          id: idx,
          name,
          phone,
          waLink,
          opened: !!openedMap[phone],
        };
      })
      .filter((r) => r.name || r.phone);
  }, [rows, openedMap]);

  function markOpened(phone, value) {
    if (!phone) return;
    setOpenedMap((prev) => {
      const next = { ...prev };
      if (value) next[phone] = true;
      else delete next[phone];
      return next;
    });
  }

  const openedCount = parsedRows.filter((r) => r.opened).length;

  async function onFileChange(e) {
    setError("");
    const file = e.target.files?.[0];
    if (!file) return;

    const ext = file.name.split(".").pop()?.toLowerCase();

    try {
      if (ext === "csv") {
        Papa.parse(file, {
          header: true,
          skipEmptyLines: true,
          complete: (results) => {
            if (results.errors?.length) {
              setError(results.errors[0].message || "CSV parse error");
              return;
            }
            setRows(results.data || []);
          },
        });
        return;
      }

      if (ext === "xlsx" || ext === "xls") {
        const data = await file.arrayBuffer();
        const workbook = XLSX.read(data, { type: "array" });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const json = XLSX.utils.sheet_to_json(sheet, { defval: "" });
        setRows(json);
        return;
      }

      setError("Unsupported file type. Please upload a .csv or .xlsx file.");
    } catch (err) {
      setError(err?.message || "Failed to read file");
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <header className={styles.header}>
          <h1 className={styles.title}>WhatsApp CSV/XLSX Opener</h1>
          <p className={styles.subtitle}>
            Upload contacts, open WhatsApp chat, and mark progress.
          </p>
        </header>

        <section className={styles.card}>
          <div className={styles.topGrid}>
            <div>
              <label className={styles.label}>
                Upload file (CSV / XLSX)
                <input
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  onChange={onFileChange}
                  className={styles.file}
                />
              </label>
              <div className={styles.hint}>
                Required columns: <b>Name</b>, <b>Phone Number</b>
              </div>
            </div>

            <div className={styles.statsBox}>
              <div className={styles.stat}>
                <div className={styles.statNumber}>{openedCount}</div>
                <div className={styles.statLabel}>Opened</div>
              </div>
              <div className={styles.stat}>
                <div className={styles.statNumber}>{parsedRows.length}</div>
                <div className={styles.statLabel}>Total</div>
              </div>

              <button
                onClick={() => {
                  if (confirm("Reset status for all?")) setOpenedMap({});
                }}
                className={styles.secondaryBtn}
              >
                Reset Status
              </button>
            </div>
          </div>

          {error ? <div className={styles.error}>{error}</div> : null}
        </section>

        <section className={styles.card}>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th className={styles.th}>Name</th>
                  <th className={styles.th}>Phone</th>
                  <th className={styles.th}>Action</th>
                  <th className={styles.th}>Status</th>
                </tr>
              </thead>

              <tbody>
                {parsedRows.map((r) => (
                  <tr key={r.id} className={styles.tr}>
                    <td className={styles.td}>{r.name || "-"}</td>
                    <td className={styles.td}>{r.phone || "-"}</td>
                    <td className={styles.td}>
                      <a
                        href={r.waLink}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => {
                          if (!r.waLink) e.preventDefault();
                          if (r.phone) markOpened(r.phone, true);
                        }}
                        className={`${styles.primaryLink} ${
                          r.opened ? styles.primaryDone : ""
                        }`}
                      >
                        {r.opened ? "Message Sent ✅" : "Send Message"}
                      </a>

                      {r.opened ? (
                        <button
                          onClick={() => markOpened(r.phone, false)}
                          className={styles.ghostBtn}
                        >
                          Undo
                        </button>
                      ) : null}
                    </td>
                    <td className={styles.td}>
                      {r.opened ? (
                        <span className={styles.badgeDone}>Done</span>
                      ) : (
                        <span className={styles.badgePending}>Pending</span>
                      )}
                    </td>
                  </tr>
                ))}

                {!parsedRows.length ? (
                  <tr>
                    <td className={styles.td} colSpan={4}>
                      Upload a CSV/XLSX to see the table.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>

          <div className={styles.footerNote}>
            This only opens chats. WhatsApp doesn’t report whether you actually
            sent a message or image.
          </div>
        </section>
      </div>
    </div>
  );
}
