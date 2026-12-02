import { Link } from 'react-router-dom';
import { SearchX } from 'lucide-react';
import { EmptyState } from '../components/ui/Misc';
import { Button } from '../components/ui/Button';

export function NotFound() {
  return <div className="mx-auto max-w-2xl px-4 py-16"><EmptyState icon={<SearchX className="h-6 w-6" />} title="Página não encontrada" text="O endereço pode estar incorreto ou o conteúdo foi removido." action={<Button to="/">Voltar ao início</Button>} /></div>;
}

export function Terms() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold">Termos de uso e privacidade</h1>
      <p className="mt-2 text-sm text-ink-500">Versão de demonstração — protótipo acadêmico, sem validade jurídica.</p>
      <div className="mt-6 space-y-6 text-sm leading-relaxed text-ink-700">
        <section><h2 className="mb-1 text-lg font-semibold text-ink">Papel da plataforma</h2><p>O QueroFree é intermediador: aproxima freelancers e contratantes, registra negociações e acordos e oferece reputação e moderação. A relação de trabalho e eventuais obrigações trabalhistas, fiscais ou de pagamento são de responsabilidade das partes.</p></section>
        <section id="taxas"><h2 className="mb-1 text-lg font-semibold text-ink">Taxa de serviço, plano e reembolso</h2>
          <p>O pagamento do serviço é feito <strong>diretamente entre contratante e freelancer</strong>, fora da plataforma. O QueroFree cobra uma taxa de serviço no momento da confirmação do contrato: <strong>5% do contratante</strong> (somados ao valor acordado) e <strong>5% do freelancer</strong> (descontados do valor que ele recebe), totalizando 10% do valor acordado. O contrato só é confirmado, e o serviço só pode começar, depois que as duas taxas forem pagas ou estiverem isentas. O pagamento pode ser feito por cartão cadastrado ou por Pix; o cartão é usado somente para taxas e plano.</p>
          <p className="mt-2"><strong>Isenções.</strong> Os 3 primeiros contratos de cada freelancer não têm a taxa do freelancer. O contratante paga os 5% desde o primeiro contrato, exceto se tiver o plano mensal ativo.</p>
          <p className="mt-2"><strong>Plano mensal.</strong> Disponível a qualquer contratante após 10 contratos efetivados (taxas quitadas, sem cancelamento). Custa R$ 50 no primeiro mês (cortesia) e R$ 120 a partir do segundo, com renovação automática no cartão e aviso a cada cobrança. Elimina a taxa de 5% do contratante e libera vagas em outras regiões e mais vagas ativas. Sem plano, o contratante publica na região do seu cadastro, com até 5 vagas ativas.</p>
          <p className="mt-2"><strong>Reembolso.</strong> Contrato cancelado antes do início do serviço: devolução de 100% das taxas pagas. Cancelamento por moderação ou falta comprovada da outra parte: 100% para a parte prejudicada. Serviço iniciado e cancelado pelo próprio usuário, ou serviço concluído: sem reembolso. Plano cancelado em até 7 dias da primeira cobrança: 100% de reembolso; depois disso não há reembolso proporcional, e o acesso segue até o fim do período pago.</p>
          <p className="mt-2 text-xs text-ink-500">Ao pagar a taxa, cada parte declara ter lido e aceitado estes termos. Neste protótipo os pagamentos são simulados e nenhum dado de cartão completo é guardado.</p></section>
        <section><h2 className="mb-1 text-lg font-semibold text-ink">Regras de uso</h2><p>O cadastro é permitido somente a maiores de 18 anos. Os usuários devem fornecer informações verdadeiras, cumprir o que for acordado e tratar a outra parte com respeito. Vagas, usuários e avaliações inadequados podem ser denunciados e sujeitos a suspensão ou bloqueio.</p></section>
        <section><h2 className="mb-1 text-lg font-semibold text-ink">Proteção de dados</h2><p>Este protótipo adota princípios inspirados na LGPD (minimização, finalidade e anonimização), mas <strong>não garante conformidade legal integral nem segurança de nível de produção</strong>: os dados ficam no localStorage do navegador e podem ser lidos ou alterados por quem tem acesso a ele. Coletamos apenas os dados necessários ao funcionamento do serviço. Telefone e documentos só são exibidos ao próprio titular, à administração e a quem tem relação direta com ele (candidatura aceita, negociação ou contrato). Você pode atualizar seus dados e solicitar a exclusão da conta nas configurações; os dados pessoais serão anonimizados, preservando apenas registros de contratos, negociações e avaliações.</p></section>
        <section><h2 className="mb-1 text-lg font-semibold text-ink">Aviso sobre o protótipo</h2><p>Esta versão funciona inteiramente no seu navegador, usando o localStorage. Nenhum dado é enviado a servidores. A autenticação é demonstrativa: <strong>não utilize senhas reais</strong>.</p></section>
      </div>
      <Link to="/" className="mt-8 inline-block text-sm font-semibold text-brand-600 hover:underline">← Voltar ao início</Link>
    </div>
  );
}
