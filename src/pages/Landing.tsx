/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { motion } from 'motion/react';
import { ShaderBackground } from '../components/ShaderBackground';
import { Package, ChevronRight, User, ShoppingCart, MessageCircle, LayoutDashboard, Database, TrendingUp, CheckCircle2, ShieldCheck, HelpCircle, FileText, Lock } from 'lucide-react';

interface LandingPageProps {
  onEnterApp: () => void;
}

import { Link, useNavigate } from 'react-router-dom';

export const LandingPage = () => {
  const navigate = useNavigate();
  return (
    <div className="relative text-white min-h-screen font-sans selection:bg-yellow-400 selection:text-black bg-[#08080C]">
      <ShaderBackground />
      <div className="relative z-10">
      {/* Navigation */}
      <nav className="flex items-center justify-between px-6 py-4 border-b border-white/5 backdrop-blur-xl bg-black/70 sticky top-0 z-50">
        <Link to="/" className="flex items-center gap-2">
          <div className="w-8 h-8 bg-yellow-400 rounded-lg flex items-center justify-center">
            <Package size={18} color="#0a0a0a" strokeWidth={2.5} />
          </div>
          <span className="text-xl font-black italic tracking-tighter">KACHI</span>
        </Link>
        
        <div className="hidden md:flex gap-8">
          <a href="#features" className="text-xs font-semibold text-white/40 hover:text-white transition-colors">Recursos</a>
          <a href="#how-it-works" className="text-xs font-semibold text-white/40 hover:text-white transition-colors">Como funciona</a>
          <a href="#pricing" className="text-xs font-semibold text-white/40 hover:text-white transition-colors">Preços</a>
        </div>
        
        <div className="flex gap-3 items-center">
          <button 
            onClick={() => navigate('/entrar')}
            className="hidden sm:block px-4 py-2 text-xs font-black text-white/45 border border-white/10 rounded-lg hover:bg-white/5 transition-colors"
          >
            Entrar
          </button>
          <button 
            onClick={() => navigate('/cadastro')}
            className="px-4 py-2 text-xs font-black bg-blue-600 text-white rounded-lg shadow-lg shadow-blue-600/30 hover:scale-105 active:scale-95 transition-all"
          >
            Criar conta grátis
          </button>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="px-6 pt-16 pb-12 max-w-4xl mx-auto text-center">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-md border border-blue-600/25 bg-blue-600/10 text-blue-500 text-[11px] font-bold mb-8 tracking-wider uppercase"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
          GRÁTIS POR 30 DIAS • SEM CARTÃO
        </motion.div>
        
        <motion.h1 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="text-4xl sm:text-6xl md:text-7xl font-black tracking-tight leading-[1.05] mb-6"
        >
          Pare de perder dinheiro<br />
          <span className="text-yellow-400">na sua revenda</span>
        </motion.h1>
        
        <motion.p 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="text-white/70 text-base md:text-lg leading-relaxed max-w-md mx-auto mb-10"
        >
          Controle estoque, vendas, clientes e lucro em um único lugar. Sem planilhas e sem complicação.
        </motion.p>

        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.25 }}
          className="inline-flex flex-col items-start gap-2 mb-10 text-left mx-auto"
        >
          {[
            "Saiba exatamente quanto lucrou em cada venda",
            "Controle seu estoque sem erros",
            "Registre vendas em segundos",
            "Acompanhe clientes e pagamentos",
            "Venda mais com disparos no WhatsApp"
          ].map((item, i) => (
            <div key={i} className="flex items-center gap-3">
              <div className="flex-shrink-0 w-4 h-4 rounded-full bg-green-500/20 text-green-500 flex items-center justify-center">
                <CheckCircle2 size={12} />
              </div>
              <span className="text-xs font-semibold text-white/60">{item}</span>
            </div>
          ))}
        </motion.div>
        
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="flex flex-col sm:flex-row gap-4 justify-center mb-16"
        >
          <button 
            onClick={() => navigate('/cadastro')}
            className="px-8 py-4 bg-yellow-400 text-black font-black rounded-xl shadow-xl shadow-yellow-400/20 flex items-center justify-center gap-2 hover:scale-105 active:scale-95 transition-all"
          >
            CRIAR CONTA GRÁTIS <ChevronRight size={18} />
          </button>
          <a href="#how-it-works" className="px-8 py-4 text-[13px] font-black text-white/40 hover:text-white transition-all flex items-center justify-center gap-2 group">
            <span className="border-b border-white/10 group-hover:border-white/30 pb-1">Ver como funciona</span>
            <ChevronRight size={14} className="opacity-50 group-hover:opacity-100 transition-opacity" />
          </a>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, delay: 0.4 }}
          className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-lg mx-auto"
        >
          {[
            { val: "30 dias", label: "grátis pra testar" },
            { val: "Zero", label: "planilha" },
            { val: "Responsivo", label: "use no celular" }
          ].map((stat, i) => (
            <div key={i} className="bg-white/5 border border-white/10 rounded-xl p-4">
              <div className="text-2xl font-black tracking-tight">{stat.val}</div>
              <div className="text-[11px] text-white/55 font-bold uppercase tracking-wide mt-1">{stat.label}</div>
            </div>
          ))}
        </motion.div>
      </section>

      {/* Problem Section */}
      <section className="px-6 py-24 border-t border-white/5 bg-white/[0.01]">
        <div className="max-w-4xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-16 items-center">
            <div>
              <p className="text-[10px] font-black tracking-[0.2em] uppercase text-yellow-400 mb-2">Consciência</p>
              <h2 className="text-3xl md:text-4xl font-black tracking-tight leading-tight mb-6">
                Você sabe quanto realmente ganhou no último lote?
              </h2>
              <p className="text-white/55 text-sm font-medium leading-relaxed mb-8">
                A maioria dos revendedores compra, vende e recebe pagamentos, mas não sabe responder perguntas simples:
              </p>
              
              <div className="space-y-4">
                {[
                  "Quanto eu realmente lucrei?",
                  "Qual produto me dá mais retorno?",
                  "Quanto ainda tenho em estoque?",
                  "Quanto dinheiro entrou este mês?"
                ].map((item, i) => (
                  <div key={i} className="flex items-center gap-4">
                    <div className="w-6 h-6 rounded-lg bg-red-500/10 text-red-500 flex items-center justify-center font-black">×</div>
                    <span className="text-sm font-bold text-white/70">{item}</span>
                  </div>
                ))}
              </div>
            </div>
            
            <div className="bg-blue-600/10 border border-blue-600/20 rounded-[40px] p-10 relative overflow-hidden flex flex-col justify-center">
              <div className="relative z-10">
                <div className="w-12 h-12 rounded-xl bg-blue-600 text-white flex items-center justify-center mb-8">
                  <TrendingUp size={24} />
                </div>
                <h3 className="text-2xl font-black mb-4">O KACHI organiza tudo pra você</h3>
                <p className="text-white/60 text-sm leading-relaxed font-bold">
                  Deixe que o sistema organize tudo automaticamente para você focar no que realmente importa: vender mais e lucrar melhor.
                </p>
              </div>
              <div className="absolute -bottom-10 -right-10 w-48 h-48 bg-blue-600/20 rounded-full blur-3xl" />
            </div>
          </div>
        </div>
      </section>

      {/* Feature Ticker */}
      <div className="py-6 border-y border-white/5 bg-black/30 backdrop-blur-sm overflow-hidden">
        <div className="flex gap-12 whitespace-nowrap animate-ticker w-max px-6">
          {[...Array(2)].map((_, i) => (
            <div key={i} className="flex gap-12 items-center">
              {[
                "Controle de estoque", "Disparo WhatsApp", "Lucro por lote", 
                "Fluxo de Caixa", "Analytics", "Fornecedores", 
                "Controle de Vendas", "Dashboard em tempo real", "Sem planilha"
              ].map((text, j) => (
                <span key={j} className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-white/45">
                  <span className="w-1 h-1 rounded-full bg-yellow-400" />
                  {text}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* How it Works */}
      <section id="how-it-works" className="px-6 py-24 max-w-4xl mx-auto">
        <div className="text-center sm:text-left mb-16">
          <p className="text-[10px] font-black tracking-[0.2em] uppercase text-blue-500 mb-2">Como funciona</p>
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight leading-none mb-3">Do zero ao controle total em 4 passos</h2>
          <p className="text-white/55 text-sm font-medium">Simples de usar, poderoso de verdade.</p>
        </div>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { step: "01", icon: <User size={16} />, title: "1. Crie sua conta", desc: "Menos de 1 minuto. Sem cartão de crédito." },
            { step: "02", icon: <Package size={16} />, title: "2. Cadastre seus produtos", desc: "Informe custo, preço de venda e acompanhe seus lotes." },
            { step: "03", icon: <ShoppingCart size={16} />, title: "3. Registre suas vendas", desc: "Registre suas movimentações rapidamente em uma única tela." },
            { step: "04", icon: <LayoutDashboard size={16} />, title: "4. Acompanhe seus resultados", desc: "Visualize faturamento, lucro e estoque em tempo real." }
          ].map((item, i) => (
            <motion.div 
              key={i}
              whileHover={{ y: -5 }}
              className="relative group bg-white/[0.03] border border-white/10 rounded-xl p-6 overflow-hidden transition-all hover:border-white/20"
            >
              <span className="absolute top-4 right-6 text-4xl font-black text-white/[0.03] pointer-events-none">{item.step}</span>
              <div className="w-10 h-10 rounded-lg bg-blue-500/15 text-blue-500 flex items-center justify-center mb-6">
                {item.icon}
              </div>
              <h3 className="text-sm font-black mb-2">{item.title}</h3>
              <p className="text-white/55 text-[11px] leading-relaxed font-medium">{item.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Features Detail - Compact & Dense (Opção B) */}
      <section id="features" className="px-6 py-12 max-w-4xl mx-auto">
        <div className="text-center mb-10">
          <p className="text-[10px] font-black tracking-[0.2em] uppercase text-yellow-400 mb-2">Recursos</p>
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight leading-none mb-3">Tudo que sua revenda precisa para crescer</h2>
          <p className="text-white/55 text-sm font-medium">Ferramentas diretas para o seu lucro.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[
            { 
              icon: <Package size={20} />, 
              title: "Controle de Estoque por Lote", 
              desc: "Saiba exatamente o que entrou, saiu e ainda está disponível para venda.",
              color: "text-blue-500",
              bg: "bg-blue-500/10"
            },
            { 
              icon: <TrendingUp size={20} />, 
              title: "Cálculo Automático de Lucro", 
              desc: "Descubra seu lucro real considerando custos, taxas e movimentações.",
              color: "text-green-500",
              bg: "bg-green-500/10"
            },
            { 
              icon: <ShoppingCart size={20} />, 
              title: "Registro Inteligente de Vendas", 
              desc: "Registre vendas rapidamente e acompanhe pagamentos sem complicação.",
              color: "text-purple-500",
              bg: "bg-purple-500/10"
            },
            { 
              icon: <LayoutDashboard size={20} />, 
              title: "Dashboard Financeiro em Tempo Real", 
              desc: "Visualize faturamento, lucro, ticket médio e indicadores importantes do negócio.",
              color: "text-blue-500",
              bg: "bg-blue-500/10"
            },
            { 
              icon: <User size={20} />, 
              title: "Gestão de Clientes e Pagamentos", 
              desc: "Controle pagamentos pendentes e acompanhe o histórico de cada cliente.",
              color: "text-yellow-400",
              bg: "bg-yellow-400/10"
            },
            { 
              icon: <Database size={20} />, 
              title: "Gestão de Fornecedores", 
              desc: "Organize fornecedores, acompanhe compras e saiba de onde vêm seus melhores resultados.",
              color: "text-orange-500",
              bg: "bg-orange-500/10"
            },
            { 
              icon: <TrendingUp size={20} />, 
              title: "Fluxo de Caixa Completo", 
              desc: "Tenha total controle sobre entradas, saídas e saldo disponível.",
              color: "text-green-500",
              bg: "bg-green-500/10"
            },
            { 
              icon: <MessageCircle size={20} />, 
              title: "Disparador de Ofertas pelo WhatsApp", 
              desc: "Envie promoções para seus clientes e aumente suas vendas de forma prática.",
              color: "text-pink-500",
              bg: "bg-pink-500/10"
            }
          ].map((feat, i) => (
            <div key={i} className="bg-[#141420] border border-white/5 rounded-3xl p-6 hover:border-yellow-400/20 transition-all group">
              <div className={`w-10 h-10 rounded-xl ${feat.bg} ${feat.color} flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}>
                {feat.icon}
              </div>
              <h3 className="text-lg font-black mb-2 text-white">{feat.title}</h3>
              <p className="text-white/60 text-xs leading-relaxed font-medium">
                {feat.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Mission Section */}
      <section className="px-6 py-24 max-w-4xl mx-auto text-center">
        <div className="bg-[#141420] border border-white/5 rounded-[40px] p-12 md:p-20 shadow-2xl relative overflow-hidden">
          <div className="relative z-10">
            <h2 className="text-3xl md:text-5xl font-black mb-8 tracking-tight">Nossa Missão</h2>
            <p className="text-white/60 text-base md:text-xl font-bold max-w-2xl mx-auto mb-10 leading-relaxed">
              O KACHI foi criado de revendedor para revendedores que querem vender de verdade e ter liberdade através do seu trabalho! Nossa ferramenta foca no que realmente importa: clareza financeira e agilidade operacional.
            </p>
            <div className="flex flex-wrap justify-center gap-6">
              <div className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-yellow-400"><CheckCircle2 size={16} /> Feito por revendedores</div>
              <div className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-blue-500"><CheckCircle2 size={16} /> Foco em liberdade</div>
              <div className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-emerald-500"><CheckCircle2 size={16} /> Gestão Real</div>
            </div>
          </div>
          <div className="absolute top-0 right-0 w-64 h-64 bg-yellow-400/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="px-6 py-12 max-w-4xl mx-auto text-center">
        <p className="text-[10px] font-black tracking-[0.2em] uppercase text-blue-500 mb-2">Preço</p>
        <h2 className="text-3xl sm:text-4xl font-black tracking-tight leading-none mb-3">Simples assim.</h2>
        <p className="text-white/55 text-sm font-medium mb-16">30 dias grátis. Depois, contribua a partir de R$ 5/mês.</p>

        <div className="max-w-sm mx-auto text-left">
          <div className="bg-blue-600/10 border border-blue-600/30 rounded-2xl p-8 flex flex-col relative overflow-hidden shadow-2xl shadow-blue-600/10">
            <div className="absolute top-0 right-0 bg-blue-600 px-4 py-1 rounded-bl-xl text-[10px] font-black uppercase text-white">⚡ Tudo incluso</div>
            <div className="text-[9px] font-black tracking-[0.2em] uppercase text-blue-500 mb-2">Contribuição Livre</div>
            <div className="text-4xl font-black tracking-tight mb-1">A partir de R$ 5 <span className="text-sm font-medium text-white/30">/mês</span></div>
            <p className="text-[11px] text-white/55 font-medium mb-8">30 dias grátis para testar. Sem cartão.</p>

            <div className="space-y-3 mb-10">
              {[
                "Produtos e lotes ilimitados",
                "Controle de estoque completo",
                "Registro de vendas",
                "Gastos operacionais",
                "Dashboard com KPIs",
                "Disparador de WhatsApp",
                "Analytics avançado",
                "Gestão de fornecedores",
                "Fluxo de caixa completo",
                "Contas a receber",
                "Cálculo automático de lucro",
              ].map((f, i) => (
                <div key={i} className="flex items-center gap-3 text-xs font-medium text-white/80">
                  <CheckCircle2 size={14} className="text-green-500 flex-shrink-0" /> {f}
                </div>
              ))}
            </div>

            <button
              onClick={() => navigate('/cadastro')}
              className="mt-auto w-full py-4 bg-yellow-400 rounded-xl font-black text-black text-xs hover:scale-105 transition-all"
            >
              COMEÇAR GRÁTIS
            </button>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="px-6 pb-24 max-w-4xl mx-auto">
        <div className="bg-blue-600/10 border border-blue-600/20 rounded-3xl p-12 md:p-20 text-center relative overflow-hidden">
          <div className="relative z-10">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md border border-yellow-400/20 bg-yellow-400/10 text-yellow-400 text-[10px] font-bold mb-6 uppercase tracking-wider">
              ⚡ Comece agora
            </div>
            <h2 className="text-3xl md:text-5xl font-black tracking-tight leading-none mb-4">Organize sua revenda e descubra quanto realmente está lucrando</h2>
            <p className="text-white/40 text-sm md:text-base font-medium max-w-md mx-auto mb-10">
              Crie sua conta em menos de 1 minuto. Sem cartão de crédito. 30 dias grátis para testar.
            </p>
            <button 
              onClick={() => navigate('/cadastro')}
              className="px-10 py-5 bg-yellow-400 text-black font-black rounded-2xl shadow-2xl shadow-yellow-400/30 hover:scale-105 active:scale-95 transition-all text-sm"
            >
              CRIAR CONTA GRÁTIS AGORA
            </button>
          </div>
          <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-blue-600/20 to-transparent opacity-30 pointer-events-none" />
        </div>
      </section>

      {/* Footer */}
      <footer className="px-6 py-12 border-t border-white/5 flex flex-col md:flex-row justify-between items-center gap-8">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 bg-yellow-400 rounded-md flex items-center justify-center">
            <Package size={14} color="#0a0a0a" strokeWidth={2.5} />
          </div>
          <span className="text-sm font-black italic tracking-tighter">KACHI</span>
        </div>
        
        <p className="text-[10px] font-medium text-white/45">
          © 2025 KACHI — Feito de revendedor para revendedores que querem liberdade.
        </p>
        
        <div className="flex gap-6">
          <a href="#" className="text-[10px] font-bold text-white/45 hover:text-white transition-colors">Suporte</a>
        </div>
      </footer>

      {/* Animation Styles */}
      <style>{`
        @keyframes ticker {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        .animate-ticker {
          animation: ticker 30s linear infinite;
        }
      `}</style>
    </div>
    </div>
  );
};

export default LandingPage;
