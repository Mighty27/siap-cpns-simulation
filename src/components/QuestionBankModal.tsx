import { useEffect, useState } from 'react';
import { Download, Loader2, RotateCcw, Upload, X } from 'lucide-react';
import { Question } from '../types/cpns';
import { validateQuestionBankPayload } from '../utils/quizLogic';

interface QuestionBankModalProps {
  isOpen: boolean;
  questions: Question[];
  onClose: () => void;
  onSaveQuestions: (nextQuestions: Question[]) => void;
  onResetDefault: () => void;
}

export function QuestionBankModal({
  isOpen,
  questions,
  onClose,
  onSaveQuestions,
  onResetDefault,
}: QuestionBankModalProps) {
  const [jsonText, setJsonText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isReadingFile, setIsReadingFile] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setJsonText(JSON.stringify(questions, null, 2));
      setErrorMsg(null);
      setSuccessMsg(null);
    }
  }, [isOpen, questions]);

  if (!isOpen) return null;

  const counts = questions.reduce(
    (acc, q) => {
      acc[q.category] += 1;
      return acc;
    },
    { TIU: 0, TWK: 0, TKP: 0 }
  );

  const handleSave = () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsSaving(true);
    window.setTimeout(() => {
      try {
        const parsed = JSON.parse(jsonText);
        const check = validateQuestionBankPayload(parsed);
        if (!check.valid || !check.questions) {
          setErrorMsg(check.error || 'Format JSON bank soal tidak valid.');
          return;
        }
        onSaveQuestions(check.questions);
        setSuccessMsg(`Berhasil menyimpan ${check.questions.length} soal ke bank soal lokal.`);
      } catch {
        setErrorMsg('Teks bukan JSON yang valid. Periksa tanda kurung dan koma.');
      } finally {
        setIsSaving(false);
      }
    }, 120);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsReadingFile(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setJsonText(reader.result);
        setErrorMsg(null);
        setSuccessMsg('Berkas JSON dimuat ke editor. Klik "Simpan JSON" untuk menerapkan.');
      }
      setIsReadingFile(false);
    };
    reader.onerror = () => {
      setErrorMsg('Gagal membaca berkas JSON yang dipilih.');
      setIsReadingFile(false);
    };
    reader.readAsText(file);
  };

  const handleDownload = () => {
    const blob = new Blob([JSON.stringify(questions, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'siapcpns-bank-soal.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bank-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-xl border border-[#d6d2c7] bg-[#fbfaf7] shadow-xl dark:border-[#2c3a34] dark:bg-[#171f1c]">
        <div className="flex items-start justify-between gap-4 border-b border-[#e2dfd7] px-6 py-4 dark:border-[#26322d]">
          <div>
            <h2
              id="bank-modal-title"
              className="font-display text-lg font-bold text-[#18221e] dark:text-[#edf2ef]"
            >
              Kelola Bank Soal JSON
            </h2>
            <p className="mt-1 text-xs text-[#5c6660] tabular-nums dark:text-[#9aa8a2]">
              Total aktif: {questions.length} soal · TIU {counts.TIU} · TWK {counts.TWK} · TKP {counts.TKP}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal bank soal"
            className="rounded-lg p-2 text-[#5c6660] hover:bg-[#efece4] hover:text-[#18221e] dark:text-[#9aa8a2] dark:hover:bg-[#232f2a] dark:hover:text-[#edf2ef] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-6 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-2 rounded-lg border border-[#d6d2c7] bg-white px-3 py-2 text-xs font-semibold text-[#18221e] hover:bg-[#efece4] cursor-pointer dark:border-[#2c3a34] dark:bg-[#1e2824] dark:text-[#edf2ef] dark:hover:bg-[#26332e]">
              {isReadingFile ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{isReadingFile ? 'Membaca Berkas...' : 'Impor Berkas JSON'}</span>
              <input
                type="file"
                accept=".json,application/json"
                disabled={isReadingFile || isSaving}
                onChange={handleFileUpload}
                className="sr-only"
              />
            </label>

            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-2 rounded-lg border border-[#d6d2c7] bg-white px-3 py-2 text-xs font-semibold text-[#18221e] hover:bg-[#efece4] cursor-pointer dark:border-[#2c3a34] dark:bg-[#1e2824] dark:text-[#edf2ef] dark:hover:bg-[#26332e]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Unduh JSON</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onResetDefault();
                setErrorMsg(null);
                setSuccessMsg('Bank soal dikembalikan ke 45 soal bawaan.');
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-[#d6d2c7] bg-white px-3 py-2 text-xs font-semibold text-[#18221e] hover:bg-[#efece4] cursor-pointer dark:border-[#2c3a34] dark:bg-[#1e2824] dark:text-[#edf2ef] dark:hover:bg-[#26332e]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset ke 45 Soal Default</span>
            </button>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-xs font-medium text-[#991b1b] dark:border-[#7f1d1d] dark:bg-[#451a1a] dark:text-[#fca5a5]"
            >
              {errorMsg}
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="rounded-lg border border-[#a7f3d0] bg-[#ecfdf5] px-3.5 py-2.5 text-xs font-medium text-[#065f46] dark:border-[#065f46] dark:bg-[#064e3b]/50 dark:text-[#6ee7b7]"
            >
              {successMsg}
            </div>
          )}

          <label htmlFor="json-bank-editor" className="text-xs font-semibold text-[#4a5550] dark:text-[#a8b5af]">
            Editor JSON Bank Soal
          </label>
          <textarea
            id="json-bank-editor"
            value={jsonText}
            onChange={(e) => setJsonText(e.target.value)}
            spellCheck={false}
            rows={14}
            className="w-full rounded-lg border border-[#d6d2c7] bg-white p-3 font-mono text-xs leading-relaxed text-[#18221e] focus:border-[#1d5b4c] focus:outline-none dark:border-[#2c3a34] dark:bg-[#0f1412] dark:text-[#edf2ef] dark:focus:border-[#45c4a3]"
          />
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-[#e2dfd7] px-6 py-4 dark:border-[#26322d]">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#d6d2c7] bg-white px-4 py-2 text-xs font-semibold text-[#18221e] hover:bg-[#efece4] cursor-pointer dark:border-[#2c3a34] dark:bg-[#1e2824] dark:text-[#edf2ef]"
          >
            Tutup
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving || isReadingFile}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1d5b4c] px-4 py-2 text-xs font-semibold text-white hover:bg-[#16473b] disabled:opacity-60 cursor-pointer dark:bg-[#237562] dark:hover:bg-[#1d5b4c]"
          >
            {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            <span>{isSaving ? 'Menyimpan...' : 'Simpan JSON'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
