import { getTenant } from "@/lib/tenant";
import { TERMS_VERSION } from "@/lib/rules";
import Header from "@/components/Header";

export const metadata = { title: "Termos de Uso e Privacidade" };

// TEXTO-BASE: deve ser revisado por assessoria jurídica antes do lançamento oficial.
const OPERATOR = process.env.NEXT_PUBLIC_OPERATOR_NAME ?? "o operador desta plataforma";
const CONTACT = process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "o contato informado pelo operador";

export default async function TermosPage() {
  const tenant = await getTenant();
  if (!tenant) return null;
  const h2 = "mt-8 text-xl font-semibold";
  return (
    <>
      <Header tenant={tenant} />
      <main className="mx-auto max-w-3xl space-y-3 p-4 leading-relaxed">
        <h1 className="text-2xl font-bold">Termos de Uso e Política de Privacidade</h1>
        <p className="text-sm text-gray-600">Versão {TERMS_VERSION} · {tenant.name} ({tenant.city}/{tenant.state})</p>

        <h2 className={h2}>1. O que é este serviço</h2>
        <p>
          O {tenant.name} é um catálogo comunitário gratuito para divulgar objetos, documentos e animais perdidos ou
          encontrados em {tenant.city}. O serviço é operado por {OPERATOR} e apenas aproxima pessoas: não guardamos
          os itens, não garantimos a devolução e não somos parte da negociação entre quem perdeu e quem encontrou.
        </p>

        <h2 className={h2}>2. Regras de uso</h2>
        <p>Ao publicar, reivindicar ou denunciar, você se compromete a:</p>
        <ul className="list-disc space-y-1 pl-6">
          <li>Publicar apenas ocorrências reais, com informações verdadeiras.</li>
          <li>Não divulgar números de documentos (CPF, RG, CNH, cartões) nem dados pessoais de terceiros na descrição pública.</li>
          <li>Só reivindicar um item que realmente seja seu, ou que você realmente encontrou.</li>
          <li>Não usar o serviço para spam, propaganda, golpes, assédio, conteúdo ofensivo, ilegal ou que viole direitos de terceiros.</li>
          <li>Preferir, na entrega, os Pontos de Entrega Segura, em local público e movimentado.</li>
        </ul>

        <h2 className={h2}>3. Moderação e penalidades</h2>
        <p>
          Qualquer pessoa logada pode denunciar um anúncio. A equipe da cidade analisa as denúncias e pode, a seu
          critério, <strong>remover anúncios</strong>, <strong>suspender contas</strong> que violem estes termos e, em
          casos graves (golpes, ameaças, crimes), <strong>comunicar as autoridades competentes</strong>. Quem for
          suspenso tem os anúncios ativos arquivados e perde a possibilidade de publicar, reivindicar e denunciar.
          Se achar que houve engano, entre em contato por {CONTACT}.
        </p>

        <h2 className={h2}>4. Dados pessoais (LGPD)</h2>
        <ul className="list-disc space-y-1 pl-6">
          <li><strong>Que dados coletamos:</strong> e-mail (para entrar), conteúdo e fotos que você publica, respostas à pergunta de verificação, contato informado ao reivindicar um item, e registros técnicos de acesso.</li>
          <li><strong>Para quê:</strong> operar o catálogo, permitir a devolução segura dos itens, prevenir fraudes e cumprir obrigações legais.</li>
          <li><strong>Quem vê o quê:</strong> título, descrição, bairro, data e fotos de cada anúncio são públicos (exceto fotos ocultas até a validação do dono). A pergunta de verificação e o seu contato como reivindicante só são vistos por quem publicou o anúncio e pela administração da cidade.</li>
          <li><strong>Compartilhamento:</strong> não vendemos seus dados. Usamos provedores de infraestrutura (hospedagem, banco de dados e e-mail) necessários ao funcionamento do serviço.</li>
          <li><strong>Seus direitos:</strong> você pode pedir acesso, correção ou exclusão dos seus dados, e a retirada de anúncios seus, por {CONTACT}.</li>
          <li><strong>Documentos encontrados:</strong> a foto de documentos encontrados nunca aparece na vitrine pública.</li>
        </ul>

        <h2 className={h2}>5. Responsabilidades</h2>
        <p>
          Cada pessoa é responsável pelo que publica e pelos encontros que combina. Não nos responsabilizamos por
          perdas, danos ou conflitos decorrentes da entrega de itens. O serviço é oferecido no estado em que se
          encontra e pode ser alterado ou interrompido.
        </p>

        <h2 className={h2}>6. Impulsionamento (opcional e pago)</h2>
        <p>
          Você pode, se quiser, pagar via Pix (processado pelo Mercado Pago) para manter sua ocorrência em destaque no
          topo da vitrine por 72 horas. O valor é informado antes do pagamento. O destaque aumenta a visibilidade, mas
          não garante que o item será encontrado ou devolvido. O uso do serviço gratuito não depende do impulsionamento.
        </p>

        <h2 className={h2}>7. Alterações</h2>
        <p>Estes termos podem mudar. Mudanças relevantes serão informadas no próprio serviço.</p>
      </main>
    </>
  );
}
