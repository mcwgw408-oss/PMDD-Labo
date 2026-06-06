import React from 'react';
import ReactDOM from 'react-dom/client';
import {
  Activity,
  BedDouble,
  BookOpenText,
  CalendarDays,
  Copy,
  Download,
  Edit3,
  HeartPulse,
  Moon,
  Pill,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import './styles.css';

type WaveLevel = 'light' | 'middle' | 'heavy';

type EntryDraft = {
  date: string;
  periodStart: string;
  periodEnd: string;
  bleedingEnd: string;
  pmddWave: WaveLevel;
  sleepHours: number;
  pillTaken: boolean;
  medicine: boolean;
  medicineMemo: string;
  endLevel: number;
  activity: number;
  noteWriting: boolean;
  memo: string;
};

type Entry = EntryDraft & {
  id: string;
  createdAt: string;
  updatedAt: string;
};

const today = new Date().toISOString().slice(0, 10);

const defaultDraft: EntryDraft = {
  date: today,
  periodStart: '',
  periodEnd: '',
  bleedingEnd: '',
  pmddWave: 'middle',
  sleepHours: 7,
  pillTaken: false,
  medicine: false,
  medicineMemo: '',
  endLevel: 4,
  activity: 45,
  noteWriting: false,
  memo: '',
};

const entriesStorageKey = 'pmdd-labo-entries';
const legacyStorageKey = 'pmdd-labo-entry';

const waveLabels: Record<WaveLevel, string> = {
  light: '軽',
  middle: '中',
  heavy: '重',
};

function daysBetween(start: string, end: string) {
  if (!start || !end) return null;
  const startDate = new Date(`${start}T00:00:00`);
  const endDate = new Date(`${end}T00:00:00`);
  const diff = endDate.getTime() - startDate.getTime();
  if (Number.isNaN(diff) || diff < 0) return null;
  return Math.floor(diff / 86_400_000) + 1;
}

function makeId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function normalizeDraft(value: Partial<EntryDraft>): EntryDraft {
  return {
    ...defaultDraft,
    ...value,
    bleedingEnd: value.bleedingEnd ?? value.periodEnd ?? '',
    pillTaken: value.pillTaken ?? false,
  };
}

function isEntryDraft(value: unknown): value is Partial<EntryDraft> {
  if (!value || typeof value !== 'object') return false;
  const draft = value as Partial<EntryDraft>;
  return typeof draft.date === 'string' && ['light', 'middle', 'heavy'].includes(String(draft.pmddWave));
}

function normalizeEntry(value: Partial<Entry>): Entry {
  const now = new Date().toISOString();
  return {
    ...normalizeDraft(value),
    id: value.id ?? makeId(),
    createdAt: value.createdAt ?? now,
    updatedAt: value.updatedAt ?? now,
  };
}

function loadEntries(): Entry[] {
  const stored = localStorage.getItem(entriesStorageKey);
  if (stored) {
    try {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) return parsed.filter(isEntryDraft).map(normalizeEntry);
    } catch {
      return [];
    }
  }

  const legacy = localStorage.getItem(legacyStorageKey);
  if (!legacy) return [];

  try {
    const parsed = JSON.parse(legacy);
    if (!isEntryDraft(parsed)) return [];
    return [normalizeEntry(parsed)];
  } catch {
    return [];
  }
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat('ja-JP', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

function buildExportText(entry: EntryDraft) {
  const periodDays = daysBetween(entry.periodStart, entry.bleedingEnd || entry.periodEnd);

  return [
    `日付: ${entry.date}`,
    `生理開始: ${entry.periodStart || '未入力'}`,
    `生理終了: ${entry.periodEnd || '未入力'}`,
    `出血が終わった日: ${entry.bleedingEnd || '未入力'}`,
    `日数: ${periodDays ? `${periodDays}日` : '未計算'}`,
    `PMDD波: ${waveLabels[entry.pmddWave]}`,
    `睡眠: ${entry.sleepHours}時間`,
    `ピル: ${entry.pillTaken ? '飲んだ' : '飲んでない'}`,
    `頓服: ${entry.medicine ? 'あり' : 'なし'} ${entry.medicineMemo}`,
    `「もう終わりだ」レベル: ${entry.endLevel}/10`,
    `活動量: ${entry.activity}%`,
    `note執筆: ${entry.noteWriting ? 'できた' : 'まだ'}`,
    `メモ: ${entry.memo || 'なし'}`,
  ].join('\n');
}

function App() {
  const [entries, setEntries] = React.useState<Entry[]>(loadEntries);
  const [draft, setDraft] = React.useState<EntryDraft>(defaultDraft);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState('未保存');

  const sortedEntries = React.useMemo(
    () => [...entries].sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt)),
    [entries],
  );
  const periodDays = daysBetween(draft.periodStart, draft.bleedingEnd || draft.periodEnd);
  const latestEntry = sortedEntries[0];

  React.useEffect(() => {
    localStorage.setItem(entriesStorageKey, JSON.stringify(entries));
  }, [entries]);

  const update = <K extends keyof EntryDraft>(key: K, value: EntryDraft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setNotice(editingId ? '編集中' : '未保存');
  };

  const resetDraft = () => {
    setDraft({ ...defaultDraft, date: new Date().toISOString().slice(0, 10) });
    setEditingId(null);
    setNotice('新規入力');
  };

  const saveEntry = () => {
    const now = new Date().toISOString();

    if (editingId) {
      setEntries((current) =>
        current.map((entry) => (entry.id === editingId ? { ...entry, ...draft, updatedAt: now } : entry)),
      );
      setNotice('編集を保存しました');
      setEditingId(null);
      return;
    }

    setEntries((current) => [{ ...draft, id: makeId(), createdAt: now, updatedAt: now }, ...current]);
    setNotice('保存しました');
  };

  const editEntry = (entry: Entry) => {
    const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, ...entryDraft } = entry;
    setDraft(normalizeDraft(entryDraft));
    setEditingId(entry.id);
    setNotice('編集中');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const deleteEntry = (id: string) => {
    const entry = entries.find((item) => item.id === id);
    if (!entry || !window.confirm(`${entry.date} の記録を削除しますか？`)) return;
    setEntries((current) => current.filter((item) => item.id !== id));
    if (editingId === id) resetDraft();
    setNotice('削除しました');
  };

  const copyExport = async (entry: EntryDraft = draft) => {
    await navigator.clipboard.writeText(buildExportText(entry));
    setNotice('記録をコピーしました');
  };

  return (
    <main className="app-shell">
      <section className="hero">
        <div>
          <p className="eyebrow">PMDD-Labo</p>
          <h1>今日の波を、やさしく記録する</h1>
        </div>
        <Sparkles aria-hidden="true" />
      </section>

      <section className="summary">
        <div>
          <span>周期日数</span>
          <strong>{periodDays ? `${periodDays}日` : '--'}</strong>
        </div>
        <div>
          <span>PMDD波</span>
          <strong>{waveLabels[draft.pmddWave]}</strong>
        </div>
        <div>
          <span>記録数</span>
          <strong>{entries.length}件</strong>
        </div>
      </section>

      <section className="panel action-panel">
        <div>
          <span className="status-label">{notice}</span>
          <strong>{editingId ? '既存の記録を編集中' : '新しい記録'}</strong>
        </div>
        <button className="ghost-button" onClick={resetDraft} type="button">
          <Plus aria-hidden="true" />
          新規
        </button>
      </section>

      <section className="panel">
        <label className="field">
          <span>
            <CalendarDays aria-hidden="true" />
            記録日
          </span>
          <input type="date" value={draft.date} onChange={(event) => update('date', event.target.value)} />
        </label>

        <div className="two-column">
          <label className="field">
            <span>生理開始</span>
            <input
              type="date"
              value={draft.periodStart}
              onChange={(event) => update('periodStart', event.target.value)}
            />
          </label>
          <label className="field">
            <span>生理終了</span>
            <input
              type="date"
              value={draft.periodEnd}
              onChange={(event) => update('periodEnd', event.target.value)}
            />
          </label>
        </div>

        <label className="field field-spaced">
          <span>出血が終わった日</span>
          <input
            type="date"
            value={draft.bleedingEnd}
            onChange={(event) => update('bleedingEnd', event.target.value)}
          />
        </label>
      </section>

      <section className="panel">
        <h2>
          <HeartPulse aria-hidden="true" />
          PMDD波
        </h2>
        <div className="segmented">
          {(['light', 'middle', 'heavy'] as WaveLevel[]).map((level) => (
            <button
              className={draft.pmddWave === level ? 'active' : ''}
              key={level}
              onClick={() => update('pmddWave', level)}
              type="button"
            >
              {waveLabels[level]}
            </button>
          ))}
        </div>

        <label className="range-field">
          <span>
            <Moon aria-hidden="true" />
            「もう終わりだ」レベル
            <strong>{draft.endLevel}</strong>
          </span>
          <input
            min="0"
            max="10"
            type="range"
            value={draft.endLevel}
            onChange={(event) => update('endLevel', Number(event.target.value))}
          />
        </label>
      </section>

      <section className="panel">
        <h2>
          <BedDouble aria-hidden="true" />
          からだ
        </h2>
        <label className="range-field">
          <span>
            睡眠
            <strong>{draft.sleepHours}時間</strong>
          </span>
          <input
            min="0"
            max="14"
            step="0.5"
            type="range"
            value={draft.sleepHours}
            onChange={(event) => update('sleepHours', Number(event.target.value))}
          />
        </label>

        <label className="range-field">
          <span>
            <Activity aria-hidden="true" />
            活動量
            <strong>{draft.activity}%</strong>
          </span>
          <input
            min="0"
            max="100"
            step="5"
            type="range"
            value={draft.activity}
            onChange={(event) => update('activity', Number(event.target.value))}
          />
        </label>
      </section>

      <section className="panel">
        <h2>
          <Pill aria-hidden="true" />
          ケア
        </h2>
        <div className="care-block">
          <span className="block-label">ピル</span>
          <div className="binary-segmented">
            <button
              className={draft.pillTaken ? 'active' : ''}
              onClick={() => update('pillTaken', true)}
              type="button"
            >
              飲んだ
            </button>
            <button
              className={!draft.pillTaken ? 'active' : ''}
              onClick={() => update('pillTaken', false)}
              type="button"
            >
              飲んでない
            </button>
          </div>
        </div>

        <label className="toggle-row">
          <span>頓服</span>
          <input
            checked={draft.medicine}
            onChange={(event) => update('medicine', event.target.checked)}
            type="checkbox"
          />
        </label>
        <input
          className="text-input"
          placeholder="薬名・量・時間など"
          value={draft.medicineMemo}
          onChange={(event) => update('medicineMemo', event.target.value)}
        />

        <label className="toggle-row">
          <span>
            <BookOpenText aria-hidden="true" />
            note執筆
          </span>
          <input
            checked={draft.noteWriting}
            onChange={(event) => update('noteWriting', event.target.checked)}
            type="checkbox"
          />
        </label>
      </section>

      <section className="panel">
        <h2>
          <Save aria-hidden="true" />
          保存
        </h2>
        <textarea
          placeholder="今日の状態、きっかけ、助かったことなど"
          value={draft.memo}
          onChange={(event) => update('memo', event.target.value)}
        />
        <div className="button-grid">
          <button className="primary-button" onClick={saveEntry} type="button">
            <Save aria-hidden="true" />
            {editingId ? '編集を保存' : '保存'}
          </button>
          <button className="export-button" onClick={() => copyExport()} type="button">
            <Download aria-hidden="true" />
            コピー
          </button>
        </div>
      </section>

      <section className="records-section">
        <div className="records-heading">
          <h2>保存した記録</h2>
          {latestEntry && <span>最新: {latestEntry.date}</span>}
        </div>

        {sortedEntries.length === 0 ? (
          <div className="empty-state">
            <Copy aria-hidden="true" />
            <p>まだ保存された記録はありません。</p>
          </div>
        ) : (
          <div className="records-list">
            {sortedEntries.map((entry) => {
              const entryDays = daysBetween(entry.periodStart, entry.bleedingEnd || entry.periodEnd);
              return (
                <article className="record-card" key={entry.id}>
                  <div className="record-main">
                    <div>
                      <span className="record-date">{entry.date}</span>
                      <strong>PMDD波 {waveLabels[entry.pmddWave]}</strong>
                    </div>
                    <span className="end-badge">終わりだ {entry.endLevel}</span>
                  </div>
                  <div className="record-details">
                    <span>周期 {entryDays ? `${entryDays}日` : '--'}</span>
                    <span>出血終了 {entry.bleedingEnd || '--'}</span>
                    <span>睡眠 {entry.sleepHours}h</span>
                    <span>ピル {entry.pillTaken ? '飲んだ' : '未'}</span>
                    <span>活動 {entry.activity}%</span>
                    <span>頓服 {entry.medicine ? 'あり' : 'なし'}</span>
                    <span>note {entry.noteWriting ? 'できた' : 'まだ'}</span>
                  </div>
                  {entry.memo && <p className="record-memo">{entry.memo}</p>}
                  <div className="record-footer">
                    <span>更新 {formatTime(entry.updatedAt)}</span>
                    <div className="icon-actions">
                      <button aria-label="コピー" onClick={() => copyExport(entry)} type="button">
                        <Copy aria-hidden="true" />
                      </button>
                      <button aria-label="編集" onClick={() => editEntry(entry)} type="button">
                        <Edit3 aria-hidden="true" />
                      </button>
                      <button aria-label="削除" onClick={() => deleteEntry(entry.id)} type="button">
                        <Trash2 aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
