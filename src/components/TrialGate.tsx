import { useEffect, useState } from 'react';
import { Aurora } from './Aurora';
import { Package, MessageCircle, Clock, Copy, Check } from 'lucide-react';
import { useAuth, getUserProfile, UserProfileData } from '../lib/firebase';
import { ADMIN_EMAILS, SUPORTE_WHATSAPP, PIX_KEY } from '../lib/plan';
import { WhatsappGate } from './WhatsappGate';

const TRIAL_DAYS = 15;

function diasRestantes(trialStart: number): number {
  const remaining = TRIAL_DAYS * 86400000 - (Date.now() - trialStart);
  return Math.max(0, Math.ceil(remaining / 86400000));
}

function CopyPix() {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(PIX_KEY);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };
  return (
    <div className="bg-[var(--bg-main)] border border-[var(--border)] rounded-xl p-3 flex items-center gap-3">
      <div className="flex-1 min-w-0">
        <p className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-widest mb-1">Chave Pix (aleatória)</p>
        <p className="text-xs font-mono text-[var(--text-main)] truncate">{PIX_KEY}</p>
      </div>
      <button onClick={copy}
        className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-all flex-shrink-0 ${copied ? 'bg-emerald-500/10 text-emerald-500' : 'bg-[#3b82f6]/10 text-[#3b82f6] hover:bg-[#3b82f6]/20'}`}>
        {copied ? <><Check size={13} /> Copiado!</> : <><Copy size={13} /> Copiar</>}
      </button>
    </div>
  );
}

export function TrialGate({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [profile, setProfile] = useState<UserProfileData | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!user) { setLoaded(true); return; }
    getUserProfile(user.uid).then(p => { setProfile(p); setLoaded(true); });
  }, [user]);

  if (!loaded || (!profile && user)) return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-main)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ width: 32, height: 32, border: '3px solid rgba(59,130,246,0.2)', borderTop: '3px solid #3b82f6', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
  if (!user) return <>{children}</>;

  // Admin nunca bloqueia
  if (ADMIN_EMAILS.includes(user.email || '')) return <>{children}</>;

  if (!profile) return null;

  // Usuário Google sem WhatsApp ainda
  if (profile.needsWhatsapp) {
    return <WhatsappGate userId={user.uid} onComplete={() => setProfile(p => p ? { ...p, needsWhatsapp: false } : p)} />;
  }

  if (profile.accessGranted) return <>{children}</>;

  const trialStart = profile.trialStart || Date.now();
  const dias = diasRestantes(trialStart);
  const isPro = profile.plan === 'pro' || profile.plan === 'premium';

  // Dentro do trial — banner de aviso nos últimos 7 dias
  if (dias > 0) {
    return (
      <>
        {dias <= 7 && (
          <div className="bg-amber-500/10 border-b border-amber-500/20 px-4 py-2 flex items-center justify-between gap-3 flex-wrap">
            <p className="text-xs font-bold text-amber-600 flex items-center gap-2">
              <Clock size={13} />
              {dias === 1 ? 'Último dia do período de teste!' : `${dias} dias restantes do período de teste.`}
            </p>
            <a href={`${SUPORTE_WHATSAPP}?text=Ol%C3%A1%2C+quero+continuar+usando+o+KACHI%21`}
              target="_blank" rel="noreferrer"
              className="text-xs font-black text-amber-600 underline whitespace-nowrap">
              Garantir acesso →
            </a>
          </div>
        )}
        {children}
      </>
    );
  }

  // Trial expirado → tela de bloqueio
  const waMsg = 'Ol%C3%A1%2C+quero+continuar+usando+o+KACHI+e+fazer+minha+contribui%C3%A7%C3%A3o%21';

  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center bg-[var(--bg-main)] p-6 text-center">
      <Aurora />
      <div className="max-w-md w-full space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-[#facc15] flex items-center justify-center mx-auto shadow-lg shadow-yellow-400/20">
          <Package size={32} className="text-[#07070f]" />
        </div>
        <div>
          <h1 className="text-3xl font-black italic text-[var(--text-main)] tracking-tighter">KACHI</h1>
          <p className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest mt-1">Operacional de Vendas</p>
        </div>

        <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-6 space-y-4 text-left">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center flex-shrink-0">
              <Clock size={20} className="text-amber-500" />
            </div>
            <div>
              <h2 className="text-base font-black text-[var(--text-main)]">
                {'Período de teste encerrado'}
              </h2>
              <p className="text-xs text-[var(--text-muted)]">Seus dados estão salvos e seguros.</p>
            </div>
          </div>

          <p className="text-sm text-[var(--text-muted)] leading-relaxed">
            {'Obrigado por usar o KACHI! Para continuar, faça uma contribuição a partir de R$ 5,00 via Pix e envie o comprovante no WhatsApp. Seu acesso é liberado em minutos.'}
          </p>

          <div className="p-3 bg-[#facc15]/10 border border-[#facc15]/30 rounded-xl">
              <p className="text-xs font-black text-[#facc15]">Contribuição Livre — a partir de R$ 5,00/mês</p>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">Você define o valor. Pague via Pix e mande o comprovante.</p>
            </div>

          <CopyPix />

          <a href={`${SUPORTE_WHATSAPP}?text=${waMsg}`} target="_blank" rel="noreferrer"
            className="flex items-center justify-center gap-2 w-full py-3.5 bg-emerald-500 text-white rounded-xl font-black text-sm hover:bg-emerald-600 transition-colors shadow-lg shadow-emerald-500/20">
            <MessageCircle size={18} />
            {'Contribuir e continuar'}
          </a>

          <p className="text-[10px] text-[var(--text-muted)] text-center">
            Após o comprovante, seu acesso é liberado em minutos.
          </p>
        </div>
      </div>
    </div>
  );
}
