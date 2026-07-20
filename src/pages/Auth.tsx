import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Package, ArrowLeft, LayoutDashboard, Boxes, ShoppingCart, MessageCircle, BarChart2,
} from 'lucide-react';
import { useAuth } from '../lib/firebase';
import { Chrome } from 'lucide-react';
import { ShaderBackground } from '../components/ShaderBackground';

type Mode = 'login' | 'register' | 'forgot';

const HIGHLIGHTS = [
  { icon: LayoutDashboard, title: 'Dashboard em tempo real', description: 'Faturamento, lucro líquido e estoque sempre à vista.' },
  { icon: Boxes, title: 'Estoque por lote', description: 'Custo, venda e markup calculados automaticamente.' },
  { icon: ShoppingCart, title: 'Vendas com parcelamento', description: 'Formas de pagamento com taxa e parcelamento.' },
  { icon: MessageCircle, title: 'Disparador WhatsApp', description: 'Mensagens personalizadas direto pro WhatsApp do cliente.' },
  { icon: BarChart2, title: 'Analytics completo', description: 'Giro de estoque, ranking de clientes e muito mais.' },
];

const inputCls = "w-full px-4 py-3.5 bg-white/5 border border-white/10 rounded-2xl text-sm font-medium text-white placeholder:text-white/30 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all";
const labelCls = "text-[10px] font-black text-white/40 uppercase tracking-widest";

export default function AuthPage({ initialMode = 'login' }: { initialMode?: Mode }) {
  const { loginWithEmail, loginWithGoogle, registerWithEmail, resetPassword } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [verified, setVerified] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      if (mode === 'forgot') {
        await resetPassword(email);
        setSuccess('E-mail de recuperação enviado! Verifique sua caixa de entrada.');
      } else if (mode === 'login') {
        await loginWithEmail(email, password);
        navigate('/dashboard');
      } else {
        await registerWithEmail(email, password, name, whatsapp);
        setVerified(true);
      }
    } catch (e: any) {
      const code = e?.code || '';
      if (code.includes('invalid-credential') || code.includes('user-not-found') || code.includes('wrong-password')) {
        setError('E-mail ou senha incorretos.');
      } else if (code.includes('email-already-in-use')) {
        setError('Este e-mail já possui uma conta. Faça login.');
      } else if (code.includes('weak-password')) {
        setError('Senha deve ter pelo menos 6 caracteres.');
      } else {
        setError('Erro inesperado. Verifique sua conexão.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#08080C] text-white p-6 relative overflow-hidden">
      <ShaderBackground />
      {/* Dynamic Background Gradients */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-blue-600/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute top-0 right-0 w-96 h-96 bg-yellow-400/5 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-96 h-96 bg-emerald-500/5 rounded-full blur-[100px] pointer-events-none" />

      <div className="w-full max-w-sm relative z-10 space-y-8">
        <div className="flex justify-center">
          <button onClick={() => navigate('/')}
            className="flex items-center gap-1.5 text-xs font-bold text-white/30 hover:text-white transition-colors group">
            <ArrowLeft size={14} className="group-hover:-translate-x-1 transition-transform" /> Voltar para o site
          </button>
        </div>

        {verified ? (
          <div className="bg-[#141420] border border-white/5 rounded-[32px] p-8 md:p-10 text-center space-y-6 shadow-2xl backdrop-blur-xl">
            <div className="w-20 h-20 rounded-full bg-yellow-400/10 flex items-center justify-center mx-auto border border-yellow-400/20">
              <svg className="w-10 h-10 text-yellow-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L22 8M4 20h16a2 2 0 002-2V7a2 2 0 00-2-2H4a2 2 0 00-2-2v11a2 2 0 002 2z" />
              </svg>
            </div>
            <div className="space-y-2">
              <h3 className="text-2xl font-black text-white tracking-tight">Verifique seu e-mail</h3>
              <p className="text-sm text-white/50 leading-relaxed">
                Enviamos um link para <strong className="text-white">{email}</strong>.<br />Ative sua conta para liberar o acesso.
              </p>
            </div>
            <button onClick={() => window.location.reload()}
              className="w-full py-4 bg-blue-600 text-white rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-blue-700 transition-all shadow-lg shadow-blue-600/20 active:scale-95">
              Já confirmei o e-mail
            </button>
            <button onClick={() => { setVerified(false); setMode('login'); }}
              className="text-xs font-black text-white/40 hover:text-white uppercase tracking-widest transition-colors">
              Voltar para o login
            </button>
          </div>
        ) : (
          <>
            <div className="text-center space-y-4">
              <div className="w-20 h-20 rounded-2xl bg-yellow-400 flex items-center justify-center mx-auto shadow-2xl shadow-yellow-400/20 hover:scale-105 transition-transform duration-300">
                <Package size={40} className="text-black" strokeWidth={2.5} />
              </div>
              <div className="space-y-1">
                <h1 className="text-5xl font-black text-white tracking-tighter italic leading-none">KACHI</h1>
                <p className="text-[10px] font-black text-white/40 uppercase tracking-[0.3em]">Operacional de Vendas</p>
              </div>
            </div>

            <div className="bg-[#141420] border border-white/5 rounded-[32px] p-8 md:p-10 space-y-8 shadow-2xl backdrop-blur-xl relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-blue-600/5 rounded-full blur-2xl pointer-events-none" />
              
              <div className="relative z-10">
                <h2 className="text-2xl font-black text-white tracking-tight">
                  {mode === 'login' ? 'Bem-vindo de volta' : mode === 'register' ? 'Criar conta' : 'Recuperar acesso'}
                </h2>
                <p className="text-sm text-white/40 mt-1.5 font-medium">
                  {mode === 'login' ? 'Gestão completa para sua revenda.'
                    : mode === 'register' ? 'Comece a vender de verdade hoje.'
                    : 'Enviaremos as instruções por e-mail.'}
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5 relative z-10">
                {mode === 'register' && (
                  <>
                    <div className="space-y-2">
                      <label className={labelCls}>Nome completo</label>
                      <input type="text" required value={name} onChange={e => setName(e.target.value)}
                        placeholder="Seu nome" className={inputCls} />
                    </div>
                    <div className="space-y-2">
                      <label className={labelCls}>WhatsApp</label>
                      <input type="tel" required value={whatsapp} onChange={e => setWhatsapp(e.target.value)}
                        placeholder="(99) 99999-9999" className={inputCls} />
                    </div>
                  </>
                )}

                <div className="space-y-2">
                  <label className={labelCls}>E-mail de acesso</label>
                  <input type="email" required value={email} onChange={e => setEmail(e.target.value)}
                    placeholder="exemplo@gmail.com" className={inputCls} />
                </div>

                {mode !== 'forgot' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className={labelCls}>Senha secreta</label>
                      {mode === 'login' && (
                        <button type="button" onClick={() => setMode('forgot')}
                          className="text-[10px] font-black text-blue-500 hover:text-blue-400 uppercase tracking-widest transition-colors">
                          Esqueceu?
                        </button>
                      )}
                    </div>
                    <input type="password" required value={password} onChange={e => setPassword(e.target.value)}
                      placeholder="••••••••" className={inputCls} />
                  </div>
                )}

                {error && (
                  <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-2xl text-red-400 text-xs font-bold leading-relaxed">
                    {error}
                  </div>
                )}
                {success && (
                  <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl text-emerald-400 text-xs font-bold leading-relaxed">
                    {success}
                  </div>
                )}

                <button type="submit" disabled={submitting}
                  className="w-full py-4.5 bg-blue-600 text-white rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-blue-700 transition-all disabled:opacity-60 shadow-lg shadow-blue-600/20 flex items-center justify-center gap-3 active:scale-95">
                  {submitting && <div className="w-5 h-5 border-[3px] border-white/30 border-t-white rounded-full animate-spin" />}
                  {mode === 'login' ? 'Entrar no sistema' : mode === 'register' ? 'Criar minha conta' : 'Recuperar senha'}
                </button>
              </form>

              {mode !== 'forgot' && (
                <div className="relative z-10">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="flex-1 h-px bg-white/10" />
                    <span className="text-[10px] font-black text-white/20 uppercase tracking-widest">ou</span>
                    <div className="flex-1 h-px bg-white/10" />
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      setSubmitting(true);
                      setError('');
                      try {
                        await loginWithGoogle();
                        navigate('/dashboard');
                      } catch (e: any) {
                        if (!e?.code?.includes('cancelled') && !e?.code?.includes('popup-closed')) {
                          setError('Erro ao entrar com Google. Tente novamente.');
                        }
                      } finally {
                        setSubmitting(false);
                      }
                    }}
                    disabled={submitting}
                    className="w-full py-3.5 bg-white/5 border border-white/10 rounded-2xl font-black text-sm text-white hover:bg-white/10 transition-all flex items-center justify-center gap-3 active:scale-95 disabled:opacity-60"
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                    </svg>
                    Continuar com Google
                  </button>
                </div>
              )}

              <div className="text-center relative z-10">
                <button
                  onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); setSuccess(''); }}
                  className="text-[11px] font-black text-white/30 hover:text-white transition-colors uppercase tracking-[0.1em]">
                  {mode === 'login' ? (
                    <>Ainda não tem conta? <span className="text-blue-500">Cadastre-se grátis</span></>
                  ) : mode === 'register' ? (
                    <>Já possui uma conta? <span className="text-blue-500">Fazer login</span></>
                  ) : (
                    'Voltar para o login'
                  )}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
