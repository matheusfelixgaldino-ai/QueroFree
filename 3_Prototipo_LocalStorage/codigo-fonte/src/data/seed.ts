import { addDays } from '../utils/date';
import { hashPassword } from '../utils/hash';
import { ADMIN_EMAIL, ADMIN_PASSWORD, DEMO_PASSWORD } from './constants';
import type {
  StoredDocument,
  AppNotification, Application, Contract, ContractorProfile, FreelancerProfile, Job, Message, Negotiation,
  Proposal, Report, Review, User,
} from '../types';

/** Gera data ISO relativa a hoje (negativo = passado). */
const at = (days: number, hour = 10, min = 0): string => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, min, 0, 0);
  return d.toISOString();
};
const stamp = <T extends object>(id: string, createdAt: string, data: T) => ({ id, createdAt, updatedAt: createdAt, ...data });

/** Acesso rápido (somente versão local): um administrador, um freelancer e um contratante. */
export const DEMO_ACCOUNTS = [
  { label: 'Administrador', email: ADMIN_EMAIL, password: ADMIN_PASSWORD, desc: 'Painel, denúncias e relatórios' },
  { label: 'Freelancer — Ana Souza', email: 'ana@demo.com', password: DEMO_PASSWORD, desc: 'Garçonete, 1 avaliação, propostas em aberto' },
  { label: 'Contratante — Restaurante Sabor & Cia', email: 'sabor@demo.com', password: DEMO_PASSWORD, desc: 'Negociações simultâneas e candidatos' },
];

export function buildSeed() {
  const pw = (p: string) => {
    const salt = 'demo' + Math.random().toString(16).slice(2, 10);
    return { passwordSalt: salt, passwordHash: hashPassword(p, salt) };
  };
  const user = (id: string, name: string, email: string, roles: User['roles'], birth: string, phone: string, extra: Partial<User> = {}, password = DEMO_PASSWORD): User =>
    stamp(id, at(-60), { kind: 'user' as const, name, email, ...pw(password), birthDate: birth, phone, roles, status: 'active' as const, emailVerified: true, consentLgpdAt: at(-60), ...extra });

  const users: User[] = [
    stamp('u_admin', at(-90), { kind: 'admin' as const, name: 'Administração QueroFree', email: ADMIN_EMAIL, ...pw(ADMIN_PASSWORD), birthDate: '1985-01-01', phone: '(11) 4000-1000', roles: [], status: 'active' as const, emailVerified: true, consentLgpdAt: at(-90) }),
    user('u_ana', 'Ana Souza', 'ana@demo.com', ['freelancer'], '1996-04-12', '(11) 98811-2233'),
    user('u_bruno', 'Bruno Lima', 'bruno@demo.com', ['freelancer'], '1993-09-30', '(11) 97722-3344'),
    user('u_carla', 'Carla Mendes', 'carla@demo.com', ['freelancer'], '1998-02-20', '(11) 96633-4455'),
    user('u_diego', 'Diego Rocha', 'diego@demo.com', ['freelancer', 'contractor'], '1990-11-05', '(11) 95544-5566'),
    user('u_elisa', 'Elisa Barros', 'elisa@demo.com', ['freelancer'], '2000-07-18', '(11) 94455-6677'),
    user('u_gui', 'Guilherme Torres', 'gui@demo.com', ['freelancer'], '1994-03-08', '(11) 93366-7788'),
    user('u_fabio', 'Fábio Nunes', 'fabio@demo.com', ['freelancer'], '1991-12-14', '(11) 92277-8899', { status: 'blocked', statusReason: 'Denúncia procedente: não comparecimento reiterado' }),
    user('u_sabor', 'Roberto Campos', 'sabor@demo.com', ['contractor'], '1980-05-22', '(11) 3222-1100'),
    user('u_brilho', 'Patrícia Gomes', 'brilho@demo.com', ['contractor'], '1987-08-09', '(11) 3333-2200'),
    user('u_logi', 'Henrique Alves', 'logi@demo.com', ['contractor'], '1984-01-27', '(11) 3444-3300'),
    user('u_marina', 'Marina Alves', 'marina@demo.com', ['contractor'], '1992-06-15', '(11) 91188-9900'),
    user('u_helena', 'Helena Prado', 'helena@demo.com', ['freelancer'], '1997-03-03', '(11) 90011-2233'),
    user('u_padaria', 'Sérgio Matos', 'padaria@demo.com', ['contractor'], '1983-10-10', '(11) 3555-4400'),
  ];

  const fake = (title: string, name: string): StoredDocument => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400"><rect width="640" height="400" fill="#e9edf7"/><rect x="24" y="24" width="592" height="352" fill="none" stroke="#7c86a8" stroke-width="3"/><circle cx="130" cy="170" r="60" fill="#b4bcd6"/><text x="230" y="150" font-size="26" font-family="sans-serif" fill="#0e1b3d">${title}</text><text x="230" y="190" font-size="20" font-family="sans-serif" fill="#0e1b3d">${name}</text><text x="40" y="350" font-size="16" font-family="sans-serif" fill="#7c86a8">IMAGEM FICTÍCIA DE DEMONSTRAÇÃO</text></svg>`;
    return { id: `doc_${title.length}${name.length}`, name: `${title.toLowerCase().replace(/\W+/g, '-')}.svg`, mime: 'image/png', size: svg.length, dataUrl: `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`, uploadedAt: at(-2) };
  };

  const fp = (userId: string, d: Partial<FreelancerProfile>): FreelancerProfile =>
    stamp(`fp_${userId}`, at(-55), {
      userId, ...(userId === 'u_helena' ? { verification: 'pending' as const, document: '12345678909', legalName: 'Helena Prado', submittedAt: at(-1), proofs: { idDoc: fake('Documento com foto', 'Helena Prado'), selfie: fake('Selfie com documento', 'Helena Prado') } } : {}), headline: '', description: '', city: 'São Paulo', state: 'SP', phone: users.find((u) => u.id === userId)!.phone,
      skills: [], experiences: [], education: [], availability: [], availabilityNote: '', categories: [], rateType: 'daily' as const, portfolio: [], documents: [], ...d,
    });
  const freelancerProfiles: FreelancerProfile[] = [
    fp('u_ana', {
      headline: 'Garçonete e auxiliar de cozinha com 6 anos de experiência',
      description: 'Atuo em eventos e restaurantes desde 2019. Sou pontual, comunicativa e acostumada a atender grandes salões com agilidade e simpatia.',
      skills: ['Atendimento ao cliente', 'Serviço de salão', 'Bandeja', 'Higiene e manipulação de alimentos'],
      experiences: [
        { id: 'e1', role: 'Garçonete', company: 'Buffet Estrela', period: '2021 — 2025', description: 'Eventos de 100 a 400 convidados.' },
        { id: 'e2', role: 'Auxiliar de cozinha', company: 'Restaurante Mesa Farta', period: '2019 — 2021', description: 'Preparo de insumos e organização da praça.' },
      ],
      education: [{ id: 'd1', course: 'Ensino médio completo', institution: 'E.E. Prof. Alves', year: '2013' }],
      availability: ['weekends', 'nights'], availabilityNote: 'Aceito eventos até 2h da manhã.',
      categories: ['Garçom / Garçonete', 'Auxiliar de cozinha'], rate: 180,
    }),
    fp('u_bruno', {
      headline: 'Montador de estruturas e auxiliar de carga',
      description: 'Experiência em montagem de palcos, tendas e estandes. Possuo CNH B e equipamento de proteção próprio.',
      skills: ['Montagem de estruturas', 'Carga e descarga', 'Trabalho em altura (NR-35)', 'CNH B'],
      experiences: [{ id: 'e1', role: 'Montador', company: 'Palco & Cia', period: '2018 — 2025', description: 'Montagem de palcos para shows e feiras.' }],
      education: [{ id: 'd1', course: 'NR-35 Trabalho em altura', institution: 'Senai', year: '2022' }],
      availability: ['weekdays', 'weekends', 'immediate'], availabilityNote: '', categories: ['Montagem de eventos', 'Carga e descarga'], rate: 260,
    }),
    fp('u_carla', {
      headline: 'Designer gráfica e social media',
      description: 'Crio identidades visuais, peças para redes sociais e materiais impressos para pequenos negócios e eventos.',
      skills: ['Identidade visual', 'Figma', 'Photoshop', 'Social media'],
      experiences: [{ id: 'e1', role: 'Designer freelancer', company: 'Autônoma', period: '2020 — hoje', description: 'Mais de 40 projetos entregues.' }],
      education: [{ id: 'd1', course: 'Design Gráfico', institution: 'Universidade São Judas', year: '2022' }],
      availability: ['weekdays'], availabilityNote: 'Prazos a combinar.', categories: ['Design', 'Marketing'], rate: 600, rateType: 'service',
      portfolio: [{ id: 'p1', title: 'Identidade — Café Brota', url: 'https://example.com/brota', description: 'Logo, cardápio e embalagens.' }],
    }),
    fp('u_diego', {
      headline: 'Desenvolvedor front-end',
      description: 'Desenvolvo sites e landing pages em React. Entrega rápida, código organizado e comunicação clara.',
      skills: ['React', 'TypeScript', 'Tailwind CSS', 'Figma para código'],
      experiences: [{ id: 'e1', role: 'Desenvolvedor Front-end', company: 'Agência Pixel', period: '2019 — 2024', description: 'Sites institucionais e e-commerce.' }],
      education: [{ id: 'd1', course: 'Análise e Desenvolvimento de Sistemas', institution: 'USJT', year: '2021' }],
      availability: ['weekdays', 'weekends'], availabilityNote: '', categories: ['Tecnologia'], rate: 900, rateType: 'service',
    }),
    fp('u_elisa', {
      headline: 'Recepcionista de eventos e promotora',
      description: 'Boa apresentação, inglês intermediário e experiência em credenciamento e recepção de feiras e congressos.',
      skills: ['Credenciamento', 'Recepção', 'Inglês intermediário', 'Atendimento ao público'],
      experiences: [{ id: 'e1', role: 'Recepcionista', company: 'Expo Center Norte', period: '2022 — 2025', description: 'Credenciamento em feiras de grande porte.' }],
      education: [{ id: 'd1', course: 'Hotelaria (cursando)', institution: 'Senac', year: '2026' }],
      availability: ['weekdays', 'weekends', 'holidays'], availabilityNote: '', categories: ['Recepcionista de eventos', 'Promotor de vendas', 'Auxiliar de cozinha'], rate: 200,
    }),
    fp('u_gui', {
      headline: 'Auxiliar de logística e entregador',
      description: 'Experiência em carga, descarga, separação de pedidos e rotas urbanas com moto própria.',
      skills: ['Separação de pedidos', 'Carga e descarga', 'Moto própria', 'CNH A/B'],
      experiences: [{ id: 'e1', role: 'Auxiliar de logística', company: 'Distribuidora Norte', period: '2020 — 2025', description: 'Expedição e conferência.' }],
      education: [], availability: ['weekdays', 'immediate'], availabilityNote: '', categories: ['Auxiliar de logística', 'Entregador', 'Carga e descarga'], rate: 170,
    }),
    fp('u_helena', { headline: 'Auxiliar de eventos', description: 'Recém-cadastrada, aguardando a verificação de identidade.', skills: ['Atendimento'], categories: ['Recepcionista de eventos'], rate: 140 }),
    fp('u_fabio', {
      headline: 'Garçom e ajudante geral', description: 'Atuo em eventos e restaurantes na zona leste de São Paulo.',
      skills: ['Serviço de salão'], categories: ['Garçom / Garçonete'], rate: 150,
    }),
  ];

  const cp = (userId: string, d: Partial<ContractorProfile>): ContractorProfile =>
    stamp(`cp_${userId}`, at(-55), { userId, type: 'pj' as const, displayName: '', description: '', segment: '', city: 'São Paulo', state: 'SP', phone: users.find((u) => u.id === userId)!.phone, ...d });
  const contractorProfiles: ContractorProfile[] = [
    cp('u_padaria', { type: 'pj', displayName: 'Padaria Sol Nascente', segment: 'Padaria e confeitaria', description: 'Padaria de bairro em busca de reforço para festas e datas comemorativas.', verification: 'pending', document: '11222333000181', legalName: 'Padaria Sol Nascente LTDA', submittedAt: at(-1), proofs: { idDoc: fake('Documento com foto', 'Sérgio Matos'), selfie: fake('Selfie com documento', 'Sérgio Matos'), companyDoc: fake('Cartão CNPJ', 'Padaria Sol Nascente LTDA') } }),
    cp('u_sabor', { displayName: 'Restaurante Sabor & Cia', segment: 'Restaurantes e buffet', description: 'Restaurante com mais de 15 anos na Vila Mariana. Contratamos reforço para eventos e fins de semana.' }),
    cp('u_brilho', { displayName: 'Eventos Brilho', segment: 'Organização de eventos', description: 'Produtora de feiras, congressos e shows corporativos em todo o estado de São Paulo.' }),
    cp('u_logi', { displayName: 'LogiRápida Transportes', segment: 'Logística e transporte', description: 'Operação de última milha e distribuição para o varejo.' }),
    cp('u_marina', { type: 'pf', displayName: 'Marina Alves', segment: 'Empreendedora', description: 'Dona de uma loja virtual de cosméticos naturais. Procuro profissionais para projetos pontuais.' }),
    cp('u_diego', { type: 'pf', displayName: 'Diego Rocha', segment: 'Pessoa física', description: 'Contrato apoio para eventos pontuais da minha comunidade de tecnologia.' }),
  ];

  const job = (id: string, contractorId: string, daysAhead: number, d: Partial<Job> & Pick<Job, 'title' | 'category' | 'value'>): Job =>
    stamp(id, at(-14 + (daysAhead > 0 ? 0 : daysAhead - 3)), {
      contractorId, description: '', date: addDays(daysAhead), startTime: '18:00', endTime: '23:00', city: 'São Paulo', state: 'SP', address: '',
      valueUnit: 'diaria' as const, paymentMethod: 'pix' as const, requirements: [], benefits: [], positions: 1, status: 'aberta' as const, ...d,
    });
  const jobs: Job[] = [
    job('j1', 'u_sabor', 5, { title: 'Garçom para jantar de formatura', category: 'Garçom / Garçonete', value: 180, address: 'Rua Domingos de Morais, 1200 — Vila Mariana', startTime: '18:00', endTime: '23:30',
      description: 'Buscamos garçons com experiência em eventos para um jantar de formatura com 150 convidados. Uniforme parcialmente fornecido (camisa social e avental).', requirements: ['Experiência com serviço de salão', 'Calça social preta e sapato fechado', 'Pontualidade'], benefits: ['Refeição no local', 'Vale-transporte'], positions: 1 }),
    job('j2', 'u_sabor', 4, { title: 'Auxiliar de cozinha — sábado de alto movimento', category: 'Auxiliar de cozinha', value: 150, status: 'em_negociacao', startTime: '09:00', endTime: '17:00', address: 'Rua Domingos de Morais, 1200 — Vila Mariana',
      description: 'Apoio no preparo de insumos, higienização e organização da praça de cozinha durante o movimento do sábado.', requirements: ['Curso de manipulação de alimentos (desejável)', 'Agilidade'], benefits: ['Refeição no local'] }),
    job('j3', 'u_brilho', 10, { title: 'Recepcionistas para feira de tecnologia', category: 'Recepcionista de eventos', value: 220, positions: 3, startTime: '08:00', endTime: '18:00', address: 'Expo Center Norte — Pavilhão Azul', paymentMethod: 'transferencia',
      description: 'Recepção e credenciamento de visitantes em feira de tecnologia de 1 dia. Treinamento rápido no local.', requirements: ['Boa apresentação', 'Inglês básico', 'Experiência com credenciamento (desejável)'], benefits: ['Alimentação', 'Crachá e uniforme fornecidos'] }),
    job('j4', 'u_brilho', 2, { title: 'Montagem de palco e estrutura de som', category: 'Montagem de eventos', value: 260, status: 'preenchida', startTime: '07:00', endTime: '15:00', city: 'Osasco', address: 'Parque Municipal — Av. dos Autonomistas', paymentMethod: 'pix',
      description: 'Montagem de palco 8x6 m, treliças e estrutura de som para show comunitário.', requirements: ['Experiência com montagem', 'NR-35 (trabalho em altura)'], benefits: ['Almoço'] }),
    job('j5', 'u_logi', 0, { title: 'Auxiliar de carga e descarga — centro de distribuição', category: 'Carga e descarga', value: 170, status: 'preenchida', startTime: '06:00', endTime: '14:00', city: 'Guarulhos', address: 'Rod. Presidente Dutra, km 225', paymentMethod: 'pix',
      description: 'Descarga de caminhões, conferência e organização de pallets.', requirements: ['Disposição física', 'Atenção a procedimentos de segurança'], benefits: ['Café da manhã e almoço'] }),
    job('j6', 'u_marina', -12, { title: 'Criação de identidade visual para loja virtual', category: 'Design', value: 600, valueUnit: 'servico', status: 'encerrada', startTime: '09:00', endTime: '18:00', address: 'Trabalho remoto', paymentMethod: 'pix',
      description: 'Logo, paleta, tipografia e 6 peças para redes sociais.', requirements: ['Portfólio de identidade visual'], benefits: [] }),
    job('j7', 'u_sabor', -20, { title: 'Garçom para casamento', category: 'Garçom / Garçonete', value: 200, status: 'encerrada', startTime: '17:00', endTime: '01:00', address: 'Espaço Jardim — Moema', paymentMethod: 'dinheiro',
      description: 'Casamento com 220 convidados.', requirements: ['Experiência em eventos'], benefits: ['Jantar'] }),
    job('j8', 'u_marina', 15, { title: 'Landing page para lançamento de produto', category: 'Tecnologia', value: 800, valueUnit: 'servico', startTime: '09:00', endTime: '18:00', address: 'Trabalho remoto', paymentMethod: 'transferencia',
      description: 'Landing page responsiva com formulário de captação, integrada ao meu catálogo. Briefing e identidade visual já definidos.', requirements: ['React ou HTML/CSS/JS', 'Portfólio com landing pages'], benefits: ['Possibilidade de trabalhos recorrentes'] }),
    job('j9', 'u_brilho', 8, { title: 'Promotores de vendas em supermercado', category: 'Promotor de vendas', value: 140, positions: 2, status: 'pausada', startTime: '10:00', endTime: '18:00', address: 'Supermercado Bom Preço — Santana',
      description: 'Ação promocional de degustação e apresentação de produtos.', requirements: ['Comunicação', 'Apresentação pessoal'], benefits: ['Vale-refeição'] }),
    job('j10', 'u_brilho', 6, { title: 'Limpeza pós-evento', category: 'Limpeza e conservação', value: 130, status: 'cancelada', startTime: '22:00', endTime: '04:00', address: 'Salão Aurora — Tatuapé',
      description: 'Limpeza pesada após evento corporativo.', requirements: ['Experiência com limpeza'], benefits: [] }),
    job('j11', 'u_sabor', 7, { title: 'Auxiliar de cozinha — buffet infantil', category: 'Auxiliar de cozinha', value: 160, startTime: '10:00', endTime: '18:00', address: 'Rua Domingos de Morais, 1200 — Vila Mariana',
      description: 'Apoio no buffet de aniversário infantil (80 convidados). A vaga foi reaberta após cancelamento de contrato.', requirements: ['Experiência em cozinha', 'Agilidade'], benefits: ['Refeição'] }),
    job('j12', 'u_marina', 12, { title: 'Gestão de redes sociais — campanha de lançamento', category: 'Marketing', value: 700, valueUnit: 'servico', startTime: '09:00', endTime: '18:00', address: 'Trabalho remoto', paymentMethod: 'pix',
      description: 'Calendário editorial e publicação de 15 posts durante a campanha de lançamento.', requirements: ['Experiência com social media'], benefits: [] }),
    job('j13', 'u_diego', 9, { title: 'Apoio em meetup de tecnologia', category: 'Recepcionista de eventos', value: 120, startTime: '18:00', endTime: '22:30', address: 'Coworking Paulista — Bela Vista', paymentMethod: 'pix',
      description: 'Recepção e organização de fila de credenciamento para meetup com 100 pessoas.', requirements: ['Simpatia e organização'], benefits: ['Lanche'] }),
  ];

  const app = (id: string, jobId: string, freelancerId: string, daysAgo: number, status: Application['status'], message: string): Application =>
    stamp(id, at(-daysAgo, 11), { jobId, freelancerId, message, status });
  const applications: Application[] = [
    app('a1', 'j1', 'u_ana', 1, 'enviada', 'Olá! Tenho 6 anos de experiência em eventos e estou disponível na data. Posso apresentar referências.'),
    app('a2', 'j1', 'u_elisa', 1, 'enviada', 'Tenho experiência com serviço de salão e disponibilidade à noite.'),
    app('a3', 'j2', 'u_ana', 5, 'aceita', 'Trabalhei como auxiliar de cozinha por 2 anos e tenho curso de manipulação de alimentos.'),
    app('a4', 'j2', 'u_elisa', 5, 'aceita', 'Já atuei em cozinhas de restaurante e sou rápida na organização.'),
    app('a5', 'j2', 'u_bruno', 4, 'enviada', 'Posso ajudar também com carga e organização de estoque.'),
    app('a6', 'j2', 'u_carla', 4, 'rejeitada', 'Tenho interesse em experiência na área de alimentação.'),
    app('a7', 'j3', 'u_elisa', 2, 'enviada', 'Tenho experiência em credenciamento em feiras e inglês intermediário.'),
    app('a8', 'j3', 'u_ana', 2, 'enviada', 'Gosto de atendimento ao público e tenho boa apresentação.'),
    app('a9', 'j4', 'u_bruno', 9, 'aceita', 'Tenho NR-35 e 7 anos de experiência em montagem de palcos.'),
    app('a10', 'j4', 'u_gui', 8, 'rejeitada', 'Posso ajudar na montagem e na carga de equipamentos.'),
    app('a11', 'j5', 'u_gui', 12, 'aceita', 'Experiência em descarga e conferência em centros de distribuição.'),
    app('a12', 'j6', 'u_carla', 25, 'aceita', 'Sou designer especializada em identidade visual para pequenos negócios.'),
    app('a13', 'j7', 'u_ana', 30, 'aceita', 'Tenho experiência com casamentos e eventos de grande porte.'),
    app('a14', 'j8', 'u_diego', 3, 'enviada', 'Desenvolvo landing pages em React e posso entregar em até 5 dias.'),
    app('a15', 'j8', 'u_carla', 2, 'enviada', 'Posso entregar o layout e o front-end em parceria com desenvolvedor.'),
    app('a16', 'j11', 'u_ana', 18, 'cancelada', 'Tenho experiência em cozinha de buffet.'),
    app('a17', 'j13', 'u_elisa', 1, 'enviada', 'Gosto de eventos de tecnologia e tenho experiência em credenciamento.'),
  ];

  const neg = (id: string, jobId: string, applicationId: string, contractorId: string, freelancerId: string, status: Negotiation['status'], daysAgo: number, extra: Partial<Negotiation> = {}): Negotiation =>
    stamp(id, at(-daysAgo, 9), { jobId, applicationId, contractorId, freelancerId, status, ...extra });
  const negotiations: Negotiation[] = [
    neg('n1', 'j2', 'a3', 'u_sabor', 'u_ana', 'aguardando_resposta', 1),
    neg('n2', 'j2', 'a4', 'u_sabor', 'u_elisa', 'em_negociacao', 3),
    neg('n3', 'j4', 'a9', 'u_brilho', 'u_bruno', 'aceita', 8),
    neg('n4', 'j4', 'a10', 'u_brilho', 'u_gui', 'encerrada', 7, { closedReason: 'Vaga preenchida por outro profissional' }),
    neg('n5', 'j5', 'a11', 'u_logi', 'u_gui', 'aceita', 10),
    neg('n6', 'j6', 'a12', 'u_marina', 'u_carla', 'aceita', 22),
    neg('n7', 'j7', 'a13', 'u_sabor', 'u_ana', 'aceita', 28),
    neg('n8', 'j11', 'a16', 'u_sabor', 'u_ana', 'encerrada', 17, { closedReason: 'Contrato cancelado' }),
  ];

  const prop = (id: string, negotiationId: string, authorId: string, value: number, status: Proposal['status'], daysAgo: number, hour: number, conditions = '', message = ''): Proposal =>
    stamp(id, at(-daysAgo, hour), { negotiationId, authorId, value, conditions, message, status });
  const proposals: Proposal[] = [
    prop('p1', 'n1', 'u_sabor', 150, 'pendente', 1, 9, 'Refeição inclusa. Pagamento via Pix no mesmo dia.', 'Ana, gostei do seu perfil! Segue nossa proposta.'),
    prop('p2', 'n2', 'u_sabor', 150, 'substituida', 3, 9, 'Refeição inclusa.', 'Olá Elisa, proposta inicial para sábado.'),
    prop('p3', 'n2', 'u_elisa', 200, 'substituida', 2, 14, 'Incluir transporte de volta, pois o turno termina tarde.', 'Consigo fechar por esse valor com o transporte.'),
    prop('p4', 'n2', 'u_sabor', 170, 'pendente', 1, 16, 'Refeição + vale-transporte ida e volta.', 'Posso chegar a R$ 170 com vale-transporte. O que acha?'),
    prop('p5', 'n3', 'u_brilho', 220, 'substituida', 8, 10, 'Almoço no local.', ''),
    prop('p6', 'n3', 'u_bruno', 260, 'aceita', 7, 15, 'Almoço no local e EPI fornecidos pelo contratante.', 'Tenho NR-35 e levo ferramentas próprias; fecho por R$ 260.'),
    prop('p7', 'n4', 'u_brilho', 200, 'encerrada', 7, 11, '', ''),
    prop('p8', 'n5', 'u_logi', 170, 'aceita', 10, 10, 'Café da manhã e almoço inclusos.', ''),
    prop('p9', 'n6', 'u_marina', 500, 'substituida', 22, 10, 'Entrega em 5 dias úteis.', ''),
    prop('p10', 'n6', 'u_carla', 600, 'aceita', 21, 9, 'Inclui 2 rodadas de ajustes.', 'Fecho por R$ 600 com duas rodadas de ajustes.'),
    prop('p11', 'n7', 'u_sabor', 200, 'aceita', 28, 10, 'Jantar incluso. Pagamento em dinheiro ao final.', ''),
    prop('p12', 'n8', 'u_sabor', 160, 'aceita', 17, 10, 'Refeição inclusa.', ''),
  ];

  const msg = (id: string, negotiationId: string, authorId: string | null, text: string, daysAgo: number, hour: number, min = 0): Message =>
    stamp(id, at(-daysAgo, hour, min), { negotiationId, authorId, kind: (authorId ? 'user' : 'system') as Message['kind'], text });
  const messages: Message[] = [
    msg('m1', 'n1', null, 'Negociação iniciada com a proposta inicial do contratante.', 1, 9, 1),
    msg('m2', 'n2', null, 'Negociação iniciada com a proposta inicial do contratante.', 3, 9, 1),
    msg('m3', 'n2', 'u_elisa', 'Olá, Roberto! Tenho interesse, mas o turno vai até tarde. Dá para incluir o transporte?', 2, 13),
    msg('m4', 'n2', null, 'Elisa Barros enviou uma contraproposta de R$ 200,00.', 2, 14, 1),
    msg('m5', 'n2', 'u_sabor', 'Entendi! Consigo ajudar com vale-transporte, mas o valor fica um pouco acima do nosso orçamento.', 1, 15),
    msg('m6', 'n2', null, 'Restaurante Sabor & Cia enviou uma contraproposta de R$ 170,00.', 1, 16, 1),
    msg('m7', 'n3', null, 'Negociação iniciada com a proposta inicial do contratante.', 8, 10, 1),
    msg('m8', 'n3', 'u_bruno', 'Bom dia! Para montagem de palco com altura o valor padrão é R$ 260.', 7, 14),
    msg('m9', 'n3', null, 'Proposta de R$ 260,00 aceita pelas duas partes. Contrato gerado.', 7, 16),
    msg('m10', 'n4', null, 'Negociação encerrada: a vaga foi preenchida por outro profissional.', 7, 16, 1),
    msg('m11', 'n5', null, 'Proposta de R$ 170,00 aceita pelas duas partes. Contrato gerado.', 10, 11),
    msg('m12', 'n6', null, 'Proposta de R$ 600,00 aceita pelas duas partes. Contrato gerado.', 21, 11),
    msg('m13', 'n7', null, 'Proposta de R$ 200,00 aceita pelas duas partes. Contrato gerado.', 28, 11),
    msg('m14', 'n8', null, 'O contrato foi cancelado.', 15, 12),
  ];

  const hist = (list: [Contract['status'], number, string | null, string?][]): Contract['history'] =>
    list.map(([status, daysAgo, by, note]) => ({ status, at: at(-daysAgo, 12), by, note }));
  const contract = (id: string, d: Partial<Contract> & Pick<Contract, 'jobId' | 'negotiationId' | 'proposalId' | 'contractorId' | 'freelancerId' | 'status' | 'history'>, createdDaysAgo: number): Contract => {
    const j = jobs.find((x) => x.id === d.jobId)!;
    const p = proposals.find((x) => x.id === d.proposalId)!;
    return stamp(id, at(-createdDaysAgo, 11), {
      jobTitle: j.title, category: j.category, value: p.value, valueUnit: j.valueUnit, date: j.date, startTime: j.startTime, endTime: j.endTime,
      location: [j.address, `${j.city}/${j.state}`].filter(Boolean).join(' — '), paymentMethod: j.paymentMethod, conditions: p.conditions, ...d,
    });
  };
  const contracts: Contract[] = [
    contract('c1', { jobId: 'j4', negotiationId: 'n3', proposalId: 'p6', contractorId: 'u_brilho', freelancerId: 'u_bruno', status: 'agendado', history: hist([['agendado', 7, null, 'Contrato gerado após aceite das duas partes.']]) }, 7),
    contract('c2', { jobId: 'j5', negotiationId: 'n5', proposalId: 'p8', contractorId: 'u_logi', freelancerId: 'u_gui', status: 'em_andamento', freelancerConfirmedAt: at(0, 8),
      history: hist([['agendado', 10, null, 'Contrato gerado após aceite das duas partes.'], ['em_andamento', 0, 'u_gui']]) }, 10),
    contract('c3', { jobId: 'j6', negotiationId: 'n6', proposalId: 'p10', contractorId: 'u_marina', freelancerId: 'u_carla', status: 'concluido', contractorConfirmedAt: at(-11, 18), freelancerConfirmedAt: at(-12, 19),
      history: hist([['agendado', 21, null, 'Contrato gerado após aceite das duas partes.'], ['em_andamento', 20, 'u_carla'], ['concluido', 11, 'u_marina', 'Conclusão confirmada pelas duas partes.']]) }, 21),
    contract('c4', { jobId: 'j7', negotiationId: 'n7', proposalId: 'p11', contractorId: 'u_sabor', freelancerId: 'u_ana', status: 'concluido', contractorConfirmedAt: at(-19, 9), freelancerConfirmedAt: at(-20, 2),
      history: hist([['agendado', 28, null, 'Contrato gerado após aceite das duas partes.'], ['em_andamento', 20, 'u_ana'], ['concluido', 19, 'u_sabor', 'Conclusão confirmada pelas duas partes.']]) }, 28),
    contract('c5', { jobId: 'j11', negotiationId: 'n8', proposalId: 'p12', contractorId: 'u_sabor', freelancerId: 'u_ana', status: 'cancelado', cancelledBy: 'u_ana', cancelReason: 'Surgiu um compromisso familiar na data do evento.', cancelledAt: at(-15, 12),
      history: hist([['agendado', 17, null, 'Contrato gerado após aceite das duas partes.'], ['cancelado', 15, 'u_ana', 'Surgiu um compromisso familiar na data do evento.']]) }, 17),
  ];

  const review = (id: string, contractId: string, reviewerId: string, revieweeId: string, ratings: Review['ratings'], comment: string, daysAgo: number, status: Review['status'] = 'visible'): Review => {
    const vals = Object.values(ratings) as number[];
    return stamp(id, at(-daysAgo, 20), { contractId, reviewerId, revieweeId, ratings, score: Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100) / 100, comment, status });
  };
  const reviews: Review[] = [
    review('r1', 'c4', 'u_sabor', 'u_ana', { pontualidade: 5, qualidade: 5, comunicacao: 4, organizacao: 5, cumprimento: 5 }, 'Ana foi excelente: ágil, simpática e muito pontual. Contrataremos novamente.', 18),
    review('r2', 'c4', 'u_ana', 'u_sabor', { pontualidade: 4, qualidade: 5, comunicacao: 5, organizacao: 4, cumprimento: 5, pagamento: 3 }, 'Ótimo ambiente e boa comunicação, mas o pagamento atrasou um pouco no final do evento.', 18),
    review('r3', 'c3', 'u_marina', 'u_carla', { pontualidade: 5, qualidade: 5, comunicacao: 5, organizacao: 4, cumprimento: 5 }, 'Entrega impecável e dentro do prazo. A identidade ficou linda!', 10),
  ];

  const report = (id: string, reporterId: string, targetType: Report['targetType'], targetId: string, targetUserId: string, reason: Report['reason'], description: string, status: Report['status'], daysAgo: number, extra: Partial<Report> = {}): Report =>
    stamp(id, at(-daysAgo, 15), { reporterId, targetType, targetId, targetUserId, reason, description, status, ...extra });
  const reports: Report[] = [
    report('rp1', 'u_bruno', 'job', 'j8', 'u_marina', 'informacao_falsa', 'A vaga promete trabalhos recorrentes, mas o valor e o escopo parecem incompatíveis com o descrito.', 'pendente', 1),
    report('rp2', 'u_sabor', 'review', 'r2', 'u_ana', 'conteudo_improprio', 'A avaliação afirma atraso de pagamento, o que não condiz com o combinado no contrato.', 'em_analise', 4, { adminId: 'u_admin', adminNote: 'Verificando histórico do contrato.' }),
    report('rp3', 'u_brilho', 'user', 'u_fabio', 'u_fabio', 'nao_comparecimento', 'O profissional não compareceu a dois eventos confirmados e não avisou.', 'procedente', 10, { adminId: 'u_admin', adminNote: 'Histórico confirma dois não comparecimentos. Conta bloqueada.', resolvedAt: at(-9, 10), actionTaken: 'Usuário bloqueado' }),
    report('rp4', 'u_carla', 'user', 'u_brilho', 'u_brilho', 'nao_pagamento', 'Alegação de atraso em pagamento de outro serviço.', 'improcedente', 14, { adminId: 'u_admin', adminNote: 'Sem evidências na plataforma; pagamento fora do escopo desta denúncia.', resolvedAt: at(-13, 10) }),
  ];

  const ntf = (id: string, userId: string, type: AppNotification['type'], title: string, message: string, daysAgo: number, hour: number, link?: string, read = false): AppNotification =>
    stamp(id, at(-daysAgo, hour), { userId, type, title, message, link, read });
  const notifications: AppNotification[] = [
    ntf('nt1', 'u_sabor', 'nova_candidatura', 'Nova candidatura recebida', 'Ana Souza se candidatou à vaga "Garçom para jantar de formatura".', 1, 11, '/minhas-vagas/j1/candidatos'),
    ntf('nt2', 'u_sabor', 'nova_contraproposta', 'Nova contraproposta', 'Elisa Barros propôs R$ 200,00 para "Auxiliar de cozinha — sábado de alto movimento".', 2, 14, '/negociacoes/n2', true),
    ntf('nt3', 'u_ana', 'nova_proposta', 'Nova proposta recebida', 'Restaurante Sabor & Cia enviou uma proposta de R$ 150,00 para "Auxiliar de cozinha — sábado de alto movimento".', 1, 9, '/negociacoes/n1'),
    ntf('nt4', 'u_ana', 'candidatura_aceita', 'Candidatura aceita!', 'Sua candidatura para "Auxiliar de cozinha — sábado de alto movimento" foi aceita.', 2, 12, '/candidaturas', true),
    ntf('nt5', 'u_elisa', 'nova_contraproposta', 'Nova contraproposta', 'Restaurante Sabor & Cia propôs R$ 170,00 para "Auxiliar de cozinha — sábado de alto movimento".', 1, 16, '/negociacoes/n2'),
    ntf('nt6', 'u_bruno', 'contrato_criado', 'Contrato criado', 'Contrato com Eventos Brilho para "Montagem de palco e estrutura de som" foi gerado.', 7, 16, '/contratos/c1', true),
    ntf('nt7', 'u_brilho', 'contrato_criado', 'Contrato criado', 'Contrato com Bruno Lima para "Montagem de palco e estrutura de som" foi gerado.', 7, 16, '/contratos/c1', true),
    ntf('nt8', 'u_logi', 'conclusao_solicitada', 'Confirmação de conclusão solicitada', 'Guilherme Torres confirmou a conclusão de "Auxiliar de carga e descarga — centro de distribuição". Falta a sua confirmação.', 0, 8, '/contratos/c2'),
    ntf('nt9', 'u_carla', 'servico_concluido', 'Serviço concluído', '"Criação de identidade visual para loja virtual" foi concluído. Avalie a outra parte!', 11, 18, '/contratos/c3'),
    ntf('nt10', 'u_ana', 'nova_avaliacao', 'Nova avaliação recebida', 'Restaurante Sabor & Cia avaliou você com 4,8 estrelas.', 18, 20, '/avaliacoes', true),
    ntf('nt11', 'u_marina', 'nova_candidatura', 'Nova candidatura recebida', 'Diego Rocha se candidatou à vaga "Landing page para lançamento de produto".', 3, 11, '/minhas-vagas/j8/candidatos'),
    ntf('nt12', 'u_admin', 'nova_denuncia', 'Nova denúncia registrada', 'Há uma denúncia aguardando análise.', 1, 15, '/admin/denuncias'),
    ntf('nt13', 'u_brilho', 'nova_candidatura', 'Nova candidatura recebida', 'Elisa Barros se candidatou à vaga "Recepcionistas para feira de tecnologia".', 2, 11, '/minhas-vagas/j3/candidatos'),
    ntf('nt14', 'u_marina', 'nova_avaliacao', 'Aguardando sua avaliação', 'Avalie Carla Mendes pelo serviço concluído.', 10, 20, '/contratos/c3'),
    ntf('nt15', 'u_diego', 'conta', 'Bem-vindo(a) ao QueroFree!', 'Você possui perfil de freelancer e de contratante. Alterne entre eles no menu.', 5, 9, '/painel', true),
  ];

  return { users, freelancerProfiles, contractorProfiles, jobs, applications, negotiations, proposals, messages, contracts, reviews, reports, notifications };
}
