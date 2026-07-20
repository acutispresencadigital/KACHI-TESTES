import { useState } from 'react';
import { Aurora } from './Aurora';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';

interface Props {
  userId: string;
  onComplete: () => void;
}

export function WhatsappGate({ userId, onComplete }: Props) {
  const [whatsapp, setWhatsapp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!whatsapp.trim()) { setError('Informe seu WhatsApp.'); return; }
    setLoading(true);
    try {
      await updateDoc(doc(db, 'users', userId), {
        whatsapp: whatsapp.trim(),
        needsWhatsapp: false,
      });
      onComplete();
    } catch {
      setError('Erro ao salvar. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  const inputCls = "w-full px-4 py-3.5 bg-white/5 border border-white/10 rounded-2xl text-sm text-white placeholder-white/20 outline-none focus:border-blue-500/50 transition-colors";

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-[var(--bg-main)] p-6">
      <Aurora />
      <div className="w-full max-w-sm bg-[var(--bg-card)] border border-[var(--border)] rounded-3xl p-8 text-center">

        <div className="w-14 h-14 bg-[#facc15] rounded-2xl flex items-center justify-center mx-auto mb-5">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#07070f" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>
          </svg>
        </div>

        <h2 className="text-xl font-black text-[var(--text-main)] mb-2">Só mais uma coisa</h2>
        <p className="text-sm text-[var(--text-muted)] mb-7 leading-relaxed">
          Qual é o seu WhatsApp? Vamos usar para te avisar sobre sua conta.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4 text-left">
          <div>
            <label className="block text-[10px] font-black text-[var(--text-muted)] uppercase tracking-widest mb-1.5">WhatsApp *</label>
            <input
              type="tel"
              required
              value={whatsapp}
              onChange={e => setWhatsapp(e.target.value)}
              placeholder="(99) 99999-9999"
              className={inputCls}
            />
          </div>

          {error && <p className="text-xs text-red-400 font-semibold">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 bg-[#3b82f6] text-white rounded-2xl font-black text-sm hover:bg-blue-500 transition-colors disabled:opacity-60"
          >
            {loading ? 'Salvando...' : 'Continuar'}
          </button>
        </form>

        <p className="text-[11px] text-[var(--text-muted)] mt-5">Usado apenas para suporte e avisos da sua conta.</p>
      </div>
    </div>
  );
}
