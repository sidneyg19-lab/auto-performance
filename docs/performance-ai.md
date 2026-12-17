# Performance AI — Powered by SYGOI

## Versão nativa

O botão de estrelas abre o painel. Ctrl+K ou ⌘K abre a busca de módulos. Enter escolhe um módulo correspondente ou pesquisa registros se não houver módulo correspondente. O botão de pesquisa de registros permite escolher explicitamente a busca global. A seta no resultado abre o módulo filtrado pelo identificador. Em garantias, expanda o resultado para consultar os dados sem abrir o editor.

O interpretador local identifica padrões em português. A pesquisa tolera acentos, partes de palavras e um erro simples em palavras com pelo menos cinco caracteres. Não tenta adivinhar números de placas. O ditado depende do navegador, pede confirmação sobre possível processamento de áudio pelo fornecedor do navegador e deixa o texto para revisão. Nenhuma consulta é enviada a um modelo generativo.

| Exemplo | Fonte e critério |
| --- | --- |
| Produtos sem estoque | Soma dos saldos por local menor ou igual a zero |
| Produtos precisam de reposição | Mínimo positivo e saldo menor ou igual ao mínimo |
| Temos multimídias disponíveis por até R$ 800? | Catálogo, preço de venda e saldo positivo |
| Estoque por local ou movimentações de estoque | Locais e saldos ou até três movimentações recentes por produto |
| Veículo ABC1D23 | Placa, modelo e nome do proprietário quando permitido |
| Quanto vendemos neste mês? | Vendas não canceladas e primeiro pagamento disponível, conforme o painel |
| Lucro estimado do período | Receita menos custos dos itens e despesas do período |
| Produtos mais vendidos | Cinco primeiros por quantidade nos itens das vendas filtradas |
| Quanto falta para atingir a meta mensal? | Meta do mês atual menos receita do mês, com piso zero |
| Orçamentos aguardando aprovação | Rascunhos e enviados, com estado identificado |
| Ordens de serviço pendentes | Aguardando ou em andamento |
| Clientes com pagamentos em aberto | Saldo de cada cobrança após recebimentos, com acesso a financeiro, clientes e vendas |
| Abra o cadastro de produtos | Navegação, sem abrir formulário de criação |

Indicadores usam o filtro do painel quando o período não está explícito. Datas arbitrárias, previsões, decisões de crédito e recomendações generativas não fazem parte desta versão. Os cálculos do sistema não foram substituídos. As consultas novas fazem leituras separadas e podem refletir atualizações posteriores ao carregamento do painel. Não existe uma transação de leitura única entre as tabelas. Perguntas podem ser reformuladas usando as sugestões. Não use a interface como auditoria financeira.

## Segurança e limites atuais

1. O Supabase Auth valida a identidade com getUser. O assistente confere o usuário da sessão, o vínculo ativo na organização em uso e, para funcionários, as permissões de leitura novamente. A interface só oferece módulos autorizados. O painel gerencial é restrito ao administrador ou proprietário.
2. A lista de fontes é fixa em src/performance-ai/read.ts. As leituras usam o JWT do usuário e filtros por organização. O código verifica também o identificador nos resultados. Garantias seguem a permissão de OS. O conteúdo dos registros é texto, nunca instrução, HTML executável ou SQL. Não há ferramenta de escrita nem chave administrativa.
3. O limite local é de 240 caracteres, uma consulta em andamento, 20 solicitações por minuto por instância do painel e espera de 15 segundos. Reabrir o histórico com revalidação e seguir links também contam. Tempo limite encerra a espera na interface, sem garantia de cancelamento no servidor.
4. Até 1.000 linhas por fonte. A contagem exata deve coincidir com as linhas recebidas. Uma fonte truncada não alimenta indicadores. Na consulta global, fontes incompletas geram aviso. Exibição de até 5 resultados por grupo na busca global ou 30 na consulta dirigida. O histórico fica em memória por até 12 interações, é limpo na troca de sessão e não é gravado em banco ou armazenamento local.
5. O limite no navegador é contornável. A proteção efetiva do banco depende das políticas RLS já instaladas. Uma política que filtre silenciosamente linhas pode resultar em conjunto vazio ou parcial mesmo com contagem exata. Os testes com HTTP interceptado não certificam as políticas implantadas. Antes de uma expansão comercial, validar as políticas com duas organizações e contas de teste em homologação. Não usar registros reais para testes de escrita.

## Performance AI 2.0 • operação sem inferência

Experimente “Resumo gerencial neste mês”, “E hoje?”, “E o lucro?” ou “E os mais vendidos?”. O resumo compartilha as leituras da pergunta e usa as funções de cálculo existentes. A meta só aparece no mês. “Produtos disponíveis câmera” seguido de “E até R$ 500?” mantém o filtro. “Compare AP100 com AD200” requer dois códigos ou nomes completos únicos na empresa. Substitua pelos códigos do catálogo. A comparação usa saldos de todos os locais. As barras comparam unidades entre resultados visíveis. A sugestão de reposição continua vinculada ao mínimo cadastrado.

O contexto usa a última resposta compatível imediatamente anterior. A animação de entrada dos cartões respeita redução de movimento. Não há streaming de texto livre. A aplicação exibe dados validados após a consulta. O painel informa que a geração está desligada e não estima saldo de uma conta sem leitura.

## Plano, medição e ativação bloqueada

A [tabela oficial](https://developers.cloudflare.com/workers-ai/platform/pricing/) consultada no [repositório Cloudflare](https://github.com/cloudflare/cloudflare-docs/blob/production/src/content/docs/workers-ai/platform/pricing.mdx) prevê 10.000 Neurons por conta por dia, reinício às 00h UTC, erro ao exceder no Workers Free e excedente faturável no Workers Paid. Os quatro modelos abaixo constam da tabela fora da lista de modelos com cobrança obrigatória. Confirmar acesso efetivo na conta antes de qualquer teste. Estimativa para 256 tokens de entrada e 12 de saída, com tokenização hipotética uniforme.

| Modelo @cf/ | Neurons por milhão de entrada | Por milhão de saída | Neurons por consulta |
|---|---:|---:|---:|
| meta/llama-3.1-8b-instruct-fp8-fast | 4119 | 34868 | 1,47 |
| zai-org/glm-4.7-flash | 5500 | 36400 | 1,84 |
| google/gemma-4-26b-a4b-it | 9091 | 27273 | 2,65 |
| nvidia/nemotron-3-120b-a12b | 45455 | 136364 | 13,27 |

Llama é candidato por consumo teórico. Precisão, compreensão em português, latência e consumo medido estão pendentes. Após validação financeira, comparar os quatro com as mesmas perguntas sintéticas, inclusive ambiguidades e recusas. Registrar acerto exato da ferramenta, recusas corretas, p50/p95 de tempo e Neurons por acerto. Isolar a medição dos demais consumidores. Não usar dados de clientes.

### Conferência manual sem ativação

1. Abra dash.cloudflare.com e selecione a conta que contém o projeto Pages. Em Billing → Subscriptions, confira o plano **Workers Free** e o ID da conta. O plano da zona DNS não comprova o plano Workers.
2. Em AI → Workers AI, consulte o uso diário agregado em Neurons. Verifique outros Workers e aplicativos que compartilham a cota. Confira o acesso ao modelo sem aceitar upgrade, adicionar créditos ou cadastrar cartão.
3. Em AI Gateway, confira se não existe faturamento unificado, recarga automática ou saldo pré-pago aplicável. O adaptador usa binding direto, sem Gateway. Se houver dúvida, mantenha desligado. Não envie tokens, chaves ou dados de faturamento.
4. Não configure rotas nem bindings agora. A verificação visual não substitui a medição contínua. Não há etapa manual que habilite esta versão com segurança.

### Pré-requisitos técnicos para uma futura revisão

O arquivo worker/planner.mjs está fora do build Pages. A aplicação tem generativeEnabled=false. Para homologação futura será preciso implementar e auditar o serviço privado METER.snapshot(). Esse contrato interno não é uma API fornecida pela Cloudflare. Ele deve comprovar o ID da conta (account), plano (plan), modelo (model), elegibilidade gratuita (freeEligible), ausência de pré-pago (prepaid), dia UTC (day), instante real da leitura em ms (at), limite (limit) e total agregado (used). Nunca preencher com constantes, hora de download de dados defasados ou valores do navegador. Se não existir fonte confiável e gratuita com atualização suficiente, manter a integração desligada.

O Worker exigiria AI, METER e BUDGET (Durable Object Budget único por conta, armazenamento SQLite), ACCOUNT_ID, SUPABASE_URL e PUBLISHABLE_KEY. Seria necessário validar a gratuidade de todas essas dependências, testar concorrência e falhas no runtime real, revisar a rota de mesma origem POST /api/performance-ai e só então considerar ENABLED=verified-free e alteração explícita do cliente. Nenhuma configuração de publicação foi incluída.

O servidor aceita somente administradores/proprietários ativos após validação do JWT e vínculo via Supabase com RLS. Apenas termos de vocabulário fechado seguem ao classificador, sem histórico, números ou registros. A saída só pode selecionar uma das cinco chaves. Os dados permanecem nas consultas nativas. Falhas ou ausência de configuração preservam o interpretador local.

Uma leitura com mais de 15 segundos, plano divergente ou último minuto do dia bloqueiam a inferência. A soma do uso informado, reservas do dia e nova reserva de 64 não pode passar de 8.000 Neurons. A margem exibível é interna e conservadora, pois o cálculo pode contar chamadas duas vezes. Reservas persistem mesmo em erro. O teto teórico é 125 chamadas por dia, menor com uso medido. A reserva é política local, sem garantia sobre preços futuros ou tráfego simultâneo de outros serviços. O bloqueio financeiro vigente é o desligamento integral.
