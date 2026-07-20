import { useState, useEffect } from 'react';
import { User, Sliders, CreditCard, Shield, Save, LogOut, Moon, CheckCircle, Wallet, Plus, Trash2, Pencil, X, Lock, MessageCircle } from 'lucide-react';
import { useAuth, getUserProfile, saveUserProfile } from '../lib/firebase';
import { useTheme } from '../lib/theme';
import { isProUser, getEffectivePlan } from '../lib/plan';
import { subscribeCollection, paymentMethodsRef, addPaymentMethod, updatePaymentMethod, deletePaymentMethod, seedDefaultPaymentMethods, recalculateAllStock } from '../lib/db';
import { PaymentMethod, PlanTier } from '../lib/types';

type SettingsTab = 'perfil' | 'preferencias' | 'plano' | 'pagamentos' | 'seguranca';

export default function SettingsPage() {
  const { user, logout, changePassword, updateDisplayName } = useAuth();
  const { dark, toggle } = useTheme();
  const [tab, setTab] = useState<SettingsTab>('perfil');
  const [recalculating, setRecalculating] = useState(false);
  const [recalcDone, setRecalcDone] = useState(false);

  // Perfil
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [whatsapp, setWhatsapp] = useState('');
  const [plan, setPlan] = useState<PlanTier>('start');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);

  // Personalização da loja

  useEffect(() => {
    if (!user) return;
    getUserProfile(user.uid).then(profile => {
      if (profile) {
        setDisplayName(profile.name || user.displayName || '');
        setWhatsapp(profile.whatsapp || '');
        setPlan(profile.plan || 'start');
      }
    });
  }, [user]);

  // Segurança
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [pwdError, setPwdError] = useState('');
  const [pwdSuccess, setPwdSuccess] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);

  // Formas de pagamento
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [editingPM, setEditingPM] = useState<PaymentMethod | 'new' | null>(null);
  const [deletingPM, setDeletingPM] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    seedDefaultPaymentMethods(user.uid);
    return subscribeCollection<PaymentMethod>(paymentMethodsRef(user.uid), setPaymentMethods);
  }, [user]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setSavingProfile(true);
    try {
      await updateDisplayName(displayName);
      await saveUserProfile(user.uid, { whatsapp });
      setProfileSaved(true);
      setTimeout(() => setProfileSaved(false), 3000);
    } catch (err) {
      console.error(err);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePwd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPwd(true);
    setPwdError('');
    setPwdSuccess('');
    if (!currentPwd) {
      setPwdError('Informe sua senha atual.');
      setSavingPwd(false);
      return;
    }
    if (newPwd.length < 6) {
      setPwdError('A nova senha deve ter pelo menos 6 caracteres.');
      setSavingPwd(false);
      return;
    }
    try {
      await changePassword(currentPwd, newPwd);
      setPwdSuccess('Senha atualizada com sucesso!');
      setCurrentPwd('');
      setNewPwd('');
    } catch (err: any) {
      const code = err?.code || '';
      if (code.includes('wrong-password') || code.includes('invalid-credential')) {
        setPwdError('Senha atual incorreta.');
      } else {
        setPwdError('Erro ao atualizar senha. Tente novamente.');
      }
    } finally {
      setSavingPwd(false);
    }
  };

  const TABS = [
    { key: 'perfil', label: 'Perfil', icon: User },
    { key: 'preferencias', label: 'Preferências', icon: Sliders },
    { key: 'pagamentos', label: 'Formas de Pagamento', icon: Wallet },
    { key: 'plano', label: 'Plano e Assinatura', icon: CreditCard },
    { key: 'seguranca', label: 'Segurança', icon: Shield },
  ] as const;

  const inputCls = "w-full px-4 py-3 bg-[var(--bg-main)] border border-[var(--border)] rounded-xl text-sm text-[var(--text-main)] focus:outline-none focus:border-[#3b82f6] focus:ring-2 focus:ring-[#3b82f6]/10 transition-all disabled:opacity-50";
  const labelCls = "block text-[10px] font-black text-[var(--text-muted)] uppercase tracking-widest mb-1.5";

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-5">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-[var(--bg-card)] border border-[var(--border)] flex items-center justify-center text-[#3b82f6]">
          <Sliders size={18} />
        </div>
        <div>
          <h1 className="text-2xl font-black text-[var(--text-main)]">Configurações</h1>
          <p className="text-sm text-[var(--text-muted)]">Gerencie seu perfil, preferências e segurança da sua conta.</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-[220px_1fr] gap-5">
        {/* Sidebar */}
        <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-3 h-fit">
          {TABS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all text-left mb-0.5 ${
                tab === key ? 'bg-[#3b82f6]/10 text-[#3b82f6]' : 'text-[var(--text-muted)] hover:bg-[var(--bg-main)] hover:text-[var(--text-main)]'
              }`}
            >
              <Icon size={16} />
              {label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-6">
          {/* Perfil */}
          {tab === 'perfil' && (
            <form onSubmit={handleSaveProfile} className="space-y-5">
              <div>
                <h2 className="font-black text-[var(--text-main)] mb-1">Informações Pessoais</h2>
                <p className="text-sm text-[var(--text-muted)]">Gerencie como as pessoas veem você na plataforma.</p>
              </div>

              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-full bg-[#3b82f6] flex items-center justify-center text-white text-2xl font-black flex-shrink-0">
                  {(user?.displayName || user?.email || 'U').slice(0, 1).toUpperCase()}
                </div>
                <div>
                  <p className="font-bold text-[var(--text-main)]">{user?.displayName || 'Usuário'}</p>
                  <p className="text-sm text-[var(--text-muted)]">{user?.email}</p>
                  <div className="flex items-center gap-2 mt-1">
                    {(() => {
                      const effective = getEffectivePlan(user?.email, plan);
                      const label = effective === 'premium' ? 'Premium' : effective === 'pro' ? 'Pro' : 'Free';
                      const cls = effective === 'premium' ? 'bg-[#facc15]/20 text-[#07070f] dark:text-[#facc15]'
                        : effective === 'pro' ? 'bg-[#3b82f6]/10 text-[#3b82f6]'
                        : 'bg-[var(--bg-main)] border border-[var(--border)] text-[var(--text-muted)]';
                      return (
                        <span className={`px-2 py-0.5 text-[10px] font-black rounded-full uppercase tracking-wider ${cls}`}>
                          Plano {label}
                        </span>
                      );
                    })()}
                    {user?.emailVerified && <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-500 text-[10px] font-black rounded-full uppercase tracking-wider">Verificado</span>}
                  </div>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Nome de exibição</label>
                  <input type="text" value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="Seu nome" className={inputCls} />
                  <p className="text-xs text-[var(--text-muted)] mt-1.5">Máximo 50 caracteres.</p>
                </div>
                <div>
                  <label className={labelCls}>E-mail</label>
                  <input type="email" value={user?.email || ''} disabled className={inputCls} />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>WhatsApp</label>
                  <input type="tel" value={whatsapp} onChange={e => setWhatsapp(e.target.value)} placeholder="+55 11 99999-9999" className={inputCls} />
                  <p className="text-xs text-[var(--text-muted)] mt-1.5">Usado pelo suporte para contato.</p>
                </div>
              </div>

              <div className="flex justify-end">
                <button type="submit" disabled={savingProfile}
                  className="flex items-center gap-2 px-5 py-3 bg-[#3b82f6] text-white rounded-xl text-sm font-bold hover:bg-blue-600 transition-colors disabled:opacity-60 shadow-lg shadow-blue-500/20">
                  {profileSaved ? <><CheckCircle size={15} /> Salvo!</> : <><Save size={15} /> Salvar alterações</>}
                </button>
              </div>
            </form>
          )}

          {/* Preferências */}
          {tab === 'preferencias' && (
            <div className="space-y-5">
              <div>
                <h2 className="font-black text-[var(--text-main)] mb-1">Preferências da Interface</h2>
                <p className="text-sm text-[var(--text-muted)]">Personalize sua experiência visual no KACHI.</p>
              </div>

              {[
                { icon: Moon, label: 'Modo Escuro', desc: 'Alternar entre tema claro e escuro.', value: dark, toggle },
              ].map(({ icon: Icon, label, desc, value, toggle: toggleFn }) => (
                <div key={label} className="flex items-center justify-between p-4 bg-[var(--bg-main)] border border-[var(--border)] rounded-xl">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-[var(--bg-card)] border border-[var(--border)] flex items-center justify-center text-[var(--text-muted)]">
                      <Icon size={16} />
                    </div>
                    <div>
                      <p className="font-bold text-sm text-[var(--text-main)]">{label}</p>
                      <p className="text-xs text-[var(--text-muted)]">{desc}</p>
                    </div>
                  </div>
                  <button onClick={toggleFn}
                    className={`w-12 h-6 rounded-full transition-colors relative flex-shrink-0 ${value ? 'bg-[#3b82f6]' : 'bg-[var(--border-strong)] border border-[var(--border)]'}`}
                    style={{ '--border-strong': 'rgba(0,0,0,0.15)' } as any}>
                    <div className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-all shadow ${value ? 'left-7' : 'left-1'}`} />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Formas de Pagamento */}
          {tab === 'pagamentos' && (
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="font-black text-[var(--text-main)] mb-1">Formas de Pagamento e Taxas</h2>
                  <p className="text-sm text-[var(--text-muted)]">Cadastre as formas de pagamento que você usa e a taxa de cada uma. O lucro líquido das vendas já considera essa taxa automaticamente.</p>
                </div>
                <button onClick={() => setEditingPM('new')} className="flex items-center gap-2 px-4 py-2.5 bg-[#3b82f6] text-white rounded-xl text-sm font-bold hover:bg-blue-600 transition-colors shadow-lg shadow-blue-500/20 flex-shrink-0">
                  <Plus size={15} /> Nova forma
                </button>
              </div>

              {paymentMethods.length === 0 ? (
                <p className="text-sm text-[var(--text-muted)]">Carregando formas de pagamento padrão...</p>
              ) : (
                <div className="space-y-2">
                  {paymentMethods.map(pm => (
                    <div key={pm.id} className="flex items-center justify-between p-4 bg-[var(--bg-main)] border border-[var(--border)] rounded-xl">
                      <div>
                        <p className="font-bold text-sm text-[var(--text-main)]">{pm.name}</p>
                        <p className="text-xs text-[var(--text-muted)]">{pm.feePercent === 0 ? 'Sem taxa' : `Taxa de ${pm.feePercent}% sobre o valor da venda`}</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button onClick={() => setEditingPM(pm)} className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[#3b82f6] hover:bg-[#3b82f6]/10 transition-colors">
                          <Pencil size={14} />
                        </button>
                        <button onClick={() => setDeletingPM(pm.id)} className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-red-500 hover:bg-red-500/10 transition-colors">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Plano */}
          {tab === 'plano' && (
            <div className="space-y-5">
              <div>
                <h2 className="font-black text-[var(--text-main)] mb-1">Plano e Assinatura</h2>
                <p className="text-sm text-[var(--text-muted)]">Pagamento via Pix — entre em contato pelo WhatsApp após pagar.</p>
              </div>

              {(() => {
                const effective = getEffectivePlan(user?.email, plan);
                const isAdmin = effective !== plan;
                const ativo = isProUser(user?.email, plan);
                return (
                  <>
                    {isAdmin && (
                      <div className="px-4 py-2.5 bg-[#3b82f6]/10 border border-[#3b82f6]/20 rounded-xl text-xs font-bold text-[#3b82f6]">
                        Acesso liberado internamente (modo admin).
                      </div>
                    )}

                    <div className="max-w-sm">
                      <div className={`border-2 rounded-2xl p-5 relative flex flex-col ${ativo ? 'border-[#3b82f6] bg-[#3b82f6]/5' : 'border-[#facc15] bg-[#facc15]/5'}`}>
                        {ativo ? (
                          <span className="absolute top-4 right-4 px-2.5 py-1 bg-[#3b82f6]/10 text-[#3b82f6] text-[10px] font-black rounded-full uppercase tracking-wider">Ativo</span>
                        ) : (
                          <span className="absolute top-4 right-4 px-2.5 py-1 bg-[#facc15] text-[#07070f] text-[10px] font-black rounded-full uppercase tracking-wider">⚡ Tudo incluso</span>
                        )}
                        <span className="px-2.5 py-1 bg-[#facc15]/10 border border-[#facc15]/30 text-[10px] font-black text-[#07070f] dark:text-[#facc15] rounded-full uppercase tracking-wider w-fit">Contribuição Livre</span>
                        <h3 className="text-2xl font-black text-[var(--text-main)] mt-3">
                          A partir de R$ 5 <span className="text-sm font-semibold text-[var(--text-muted)]">/mês</span>
                        </h3>
                        <p className="text-xs text-[var(--text-muted)] mb-4">Você define o valor. 30 dias grátis para testar.</p>
                        <ul className="space-y-2 flex-1">
                          {[
                            'Produtos e lotes ilimitados',
                            'Controle de estoque completo',
                            'Registro de vendas',
                            'Gastos operacionais',
                            'Dashboard com KPIs',
                            'Disparador WhatsApp',
                            'Analytics avançado',
                            'Fornecedores',
                            'Contas a Receber (parcelado)',
                            'Fluxo de Caixa completo',
                          ].map(f => (
                            <li key={f} className="flex items-center gap-2 text-sm text-[var(--text-main)]">
                              <CheckCircle size={14} className="text-[#facc15] flex-shrink-0" /> {f}
                            </li>
                          ))}
                        </ul>
                        {ativo ? (
                          <div className="mt-5 py-2.5 text-center text-xs font-black text-[#3b82f6] border border-[#3b82f6]/30 bg-[#3b82f6]/5 rounded-xl uppercase tracking-wider">
                            Plano ativo
                          </div>
                        ) : (
                          <a href="https://wa.me/5553999728023?text=Quero+continuar+usando+o+KACHI+e+fazer+minha+contribui%C3%A7%C3%A3o%21" target="_blank" rel="noreferrer"
                            className="block w-full mt-5 py-3 bg-[#facc15] text-[#07070f] rounded-xl text-sm font-black text-center hover:bg-yellow-300 transition-colors shadow-lg shadow-yellow-400/20">
                            ⚡ Assinar agora
                          </a>
                        )}
                        <p className="text-center text-[10px] text-[var(--text-muted)] mt-2 uppercase tracking-wider">Pagamento via Pix · Ativação via WhatsApp</p>
                      </div>
                    </div>

                    {/* Pix */}
                    <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-5 space-y-3">
                      <p className="text-sm font-black text-[var(--text-main)]">Como pagar</p>
                      <p className="text-xs text-[var(--text-muted)]">Faça o Pix de R$ 9,90, tire um print do comprovante e mande no WhatsApp. Seu acesso é liberado em minutos.</p>
                      <div className="bg-[var(--bg-main)] border border-[var(--border)] rounded-xl p-3 flex items-center gap-3">
                        <div className="flex-1 min-w-0">
                          <p className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-widest mb-1">Chave Pix (aleatória)</p>
                          <p className="text-xs font-mono text-[var(--text-main)] truncate">a072116d-ecb4-4fad-bd70-931251c26926</p>
                        </div>
                        <button onClick={() => navigator.clipboard.writeText('a072116d-ecb4-4fad-bd70-931251c26926')}
                          className="flex items-center gap-1.5 px-3 py-2 bg-[#3b82f6]/10 text-[#3b82f6] rounded-lg text-xs font-bold hover:bg-[#3b82f6]/20 transition-colors flex-shrink-0">
                          Copiar
                        </button>
                      </div>
                      <a href="https://wa.me/5553999728023?text=Segue+o+comprovante+do+Pix+para+liberar+meu+acesso+no+KACHI" target="_blank" rel="noreferrer"
                        className="flex items-center justify-center gap-2 w-full py-2.5 bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 rounded-xl text-sm font-bold hover:bg-emerald-500/20 transition-colors">
                        <MessageCircle size={15} /> Enviar comprovante no WhatsApp
                      </a>
                    </div>
                  </>
                );
              })()}
            </div>
          )}

          {/* Segurança */}
          {tab === 'seguranca' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-black text-[var(--text-main)] mb-1">🔐 Alterar Senha</h2>
                <p className="text-sm text-[var(--text-muted)]">Recomendamos uma senha forte e única para sua conta.</p>
              </div>

              <form onSubmit={handleChangePwd} className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>Senha atual</label>
                    <input type="password" value={currentPwd} onChange={e => setCurrentPwd(e.target.value)} placeholder="••••••••" className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>Nova senha</label>
                    <input type="password" value={newPwd} onChange={e => setNewPwd(e.target.value)} placeholder="••••••••" className={inputCls} />
                  </div>
                </div>

                {pwdError && <div className="p-3.5 bg-red-500/10 border border-red-500/20 rounded-xl text-red-500 text-xs font-semibold">{pwdError}</div>}
                {pwdSuccess && <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-500 text-xs font-semibold">{pwdSuccess}</div>}

                <div className="flex justify-end">
                  <button type="submit" disabled={savingPwd || !newPwd}
                    className="flex items-center gap-2 px-5 py-3 bg-[#3b82f6] text-white rounded-xl text-sm font-bold hover:bg-blue-600 transition-colors disabled:opacity-60">
                    <Save size={15} /> Atualizar Senha
                  </button>
                </div>
              </form>

              <div className="border-t border-[var(--border)] pt-6">
                <h3 className="font-black text-[var(--text-main)] mb-1 flex items-center gap-2">
                  🔧 Ferramentas
                </h3>
                <p className="text-sm text-[var(--text-muted)] mb-4">Utilitários para corrigir inconsistências nos dados.</p>

                <div className="flex items-center justify-between p-4 border border-[var(--border)] bg-[var(--bg-main)] rounded-xl">
                  <div>
                    <p className="font-bold text-sm text-[var(--text-main)]">Recalcular estoque</p>
                    <p className="text-xs text-[var(--text-muted)]">Corrige o estoque de todos os lotes com base nas vendas reais registradas. Use se o estoque aparecer incorreto.</p>
                  </div>
                  <button
                    onClick={async () => {
                      if (!user) return;
                      setRecalculating(true);
                      try {
                        await recalculateAllStock(user.uid);
                        setRecalcDone(true);
                        setTimeout(() => setRecalcDone(false), 3000);
                      } finally {
                        setRecalculating(false);
                      }
                    }}
                    disabled={recalculating}
                    className="flex items-center gap-2 px-4 py-2.5 bg-[#3b82f6] text-white rounded-xl text-sm font-bold hover:bg-blue-600 transition-colors disabled:opacity-50 flex-shrink-0 ml-4"
                  >
                    {recalculating ? 'Recalculando...' : recalcDone ? '✓ Concluído' : 'Recalcular'}
                  </button>
                </div>
              </div>

              <div className="border-t border-[var(--border)] pt-6">
                <h3 className="font-black text-red-500 mb-1 flex items-center gap-2">
                  <LogOut size={16} /> Zona de Perigo
                </h3>
                <p className="text-sm text-[var(--text-muted)] mb-4">Ações irreversíveis relacionadas à sua conta.</p>

                <div className="flex items-center justify-between p-4 border border-red-500/20 bg-red-500/5 rounded-xl">
                  <div>
                    <p className="font-bold text-sm text-[var(--text-main)]">Encerrar Sessão</p>
                    <p className="text-xs text-[var(--text-muted)]">Saia da sua conta neste dispositivo com segurança.</p>
                  </div>
                  <button onClick={logout} className="flex items-center gap-2 px-4 py-2.5 bg-red-500 text-white rounded-xl text-sm font-bold hover:bg-red-600 transition-colors">
                    <LogOut size={14} /> Sair da conta
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-[var(--text-muted)] pt-2">
        <span>🚀 KACHI v1.0.0 — Operacional de Vendas</span>
        <div className="flex items-center gap-4">
          <a href="#" className="hover:text-[var(--text-main)] transition-colors">Suporte</a>
          <a href="#" className="hover:text-[var(--text-main)] transition-colors">Termos</a>
          <a href="#" className="hover:text-[var(--text-main)] transition-colors">Privacidade</a>
        </div>
      </div>

      {/* Modal de forma de pagamento */}
      {editingPM && (
        <PaymentMethodModal
          initial={editingPM === 'new' ? undefined : editingPM}
          onClose={() => setEditingPM(null)}
          onSave={async (data) => {
            if (!user) return;
            if (editingPM === 'new') {
              await addPaymentMethod({ ...data, userId: user.uid, createdAt: Date.now() });
            } else {
              await updatePaymentMethod(editingPM.id, data);
            }
            setEditingPM(null);
          }}
        />
      )}

      {/* Confirmar exclusão */}
      {deletingPM && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-6 w-full max-w-sm space-y-4">
            <h3 className="font-black text-[var(--text-main)]">Excluir forma de pagamento?</h3>
            <p className="text-sm text-[var(--text-muted)]">Vendas já registradas com essa forma de pagamento mantêm a taxa que foi usada na época. Esta ação não pode ser desfeita.</p>
            <div className="flex gap-3">
              <button onClick={() => setDeletingPM(null)} className="flex-1 py-3 border border-[var(--border)] rounded-xl text-sm font-bold text-[var(--text-muted)]">Cancelar</button>
              <button onClick={async () => { await deletePaymentMethod(deletingPM); setDeletingPM(null); }} className="flex-1 py-3 bg-red-500 text-white rounded-xl text-sm font-bold hover:bg-red-600 transition-colors">Excluir</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Payment Method Modal ───────────────────────────────────
function PaymentMethodModal({ initial, onClose, onSave }: {
  initial?: PaymentMethod;
  onClose: () => void;
  onSave: (data: { name: string; feePercent: number }) => Promise<void>;
}) {
  const [name, setName] = useState(initial?.name || '');
  const [feePercent, setFeePercent] = useState(initial?.feePercent ?? 0);
  const [saving, setSaving] = useState(false);

  const inputCls = "w-full px-4 py-3 bg-[var(--bg-main)] border border-[var(--border)] rounded-xl text-sm text-[var(--text-main)] focus:outline-none focus:border-[#3b82f6] focus:ring-2 focus:ring-[#3b82f6]/10 transition-all";
  const labelCls = "block text-[10px] font-black text-[var(--text-muted)] uppercase tracking-widest mb-1.5";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await onSave({ name, feePercent });
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl w-full max-w-sm shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border)]">
          <h2 className="font-black text-[var(--text-main)]">{initial ? 'Editar forma de pagamento' : 'Nova forma de pagamento'}</h2>
          <button onClick={onClose} className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors">
            <X size={16} />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className={labelCls}>Nome</label>
            <input type="text" required value={name} onChange={e => setName(e.target.value)} placeholder="Ex: Cartão Stone, PicPay, Pix..." className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Taxa (%)</label>
            <input type="number" min="0" step="0.01" required value={feePercent} onChange={e => setFeePercent(+e.target.value)} placeholder="0" className={inputCls} />
            <p className="text-xs text-[var(--text-muted)] mt-1.5">Percentual descontado do valor da venda. Use 0 se não houver taxa.</p>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 py-3 border border-[var(--border)] rounded-xl text-sm font-bold text-[var(--text-muted)]">Cancelar</button>
            <button type="submit" disabled={saving} className="flex-1 py-3 bg-[#3b82f6] text-white rounded-xl text-sm font-bold hover:bg-blue-600 transition-colors disabled:opacity-50">{saving ? 'Salvando...' : 'Salvar'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
