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

### Homologação local com o binding remoto AI

O plano Workers Free e a ausência de pagamento foram confirmados pelo responsável. O ambiente de desenvolvimento não tem sessão Cloudflare. A confirmação manual é válida somente para a homologação no dia UTC informado. O contador registra tentativas locais e não mede Neurons. O limite da Cloudflare no plano Free é compartilhado por toda a conta. Não use este procedimento se a conta mudar de plano, se houver faturamento unificado ou se a Cloudflare exigir contratação. Não adicione créditos.

O único binding remoto é AI. O Wrangler pode criar uma sessão temporária de proxy para ele. O Durable Object Budget e seus dados SQLite ficam locais no diretório de estado do Wrangler. A declaração de classe em worker/wrangler.jsonc não cria tabela no Supabase. Não execute deploy. Não use várias máquinas ou apague o estado para contornar o limite local.

#### Windows com PowerShell, Node 22.13+ ou 24, Git e navegador

1. Abra o terminal na raiz do repositório atualizado. Se ainda não tiver o código, clone o repositório antes de entrar na pasta. Confira a conta correta em Cloudflare → Billing → Subscriptions e confirme Workers Free. Confirme que não há créditos ou forma de cobrança ativa. Use uma única conta para a sessão do Wrangler.

```powershell
git pull --ff-only origin main
npm ci
npx wrangler@4.176.0 login
npx wrangler@4.176.0 whoami
```

2. Autorize o Wrangler no navegador apenas na conta verificada. Se houver múltiplas contas, escolha a correta com `$env:CLOUDFLARE_ACCOUNT_ID = "ID_DA_CONTA_FREE"` antes de iniciar o servidor. Não compartilhe o ID ou as credenciais. O token Workers AI Read/Edit não é necessário para o binding nem substitui a autorização da sessão de desenvolvimento. Não cadastrar token em Pages, GitHub, Supabase ou variável VITE_.

3. Para o teste com perguntas fixas, o build pode usar endereços inertes. Nesta sessão do PowerShell execute os comandos abaixo. Se já existir worker/.dev.vars, edite somente a linha FREE_CONFIRMED_UTC para a data UTC atual (AAAA-MM-DD) em vez de substituir o arquivo.

```powershell
$env:VITE_SUPABASE_URL = "https://ci.invalid"
$env:VITE_SUPABASE_PUBLISHABLE_KEY = "ci-offline"
$env:VITE_AI_VALIDATION = "local"
npm run build
$dia = [DateTime]::UtcNow.ToString("yyyy-MM-dd")
if (!(Test-Path worker/.dev.vars)) { "FREE_CONFIRMED_UTC=$dia" | Set-Content worker/.dev.vars -Encoding ascii }
npx wrangler@4.176.0 dev --config worker/wrangler.jsonc --ip 127.0.0.1 --port 8787
```

4. Verifique no terminal que AI está remoto e BUDGET local. Não prossiga se aparecer pedido de pagamento. Em outro terminal, na mesma pasta, rode uma vez o comando abaixo.

```powershell
node worker/check-live.mjs
```

O diagnóstico envia três perguntas fixas sem dados do sistema. Os resultados esperados são profit, ranking e restock. O campo ms é o tempo de ida e volta. remaining conta reservas locais restantes. Uma falha interrompe o teste. Não repita se houver rejeição de cota. É seguro compartilhar apenas os três resultados, sem logs de autenticação. Finalize com Ctrl+C no primeiro terminal. Não publique o build de validação.

5. Para o ensaio da interface em uma conta de teste autorizada, encerre o primeiro terminal e abra um novo na raiz. Use os valores públicos do projeto de homologação nas variáveis VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY e repita o build com VITE_AI_VALIDATION=local. Adicione SUPABASE_URL e PUBLISHABLE_KEY com os mesmos valores públicos em worker/.dev.vars. Nunca use service_role. Inicie o mesmo comando dev, abra http://127.0.0.1:8787 e autentique-se como administrador de teste. Pergunte “Quanto sobrou depois dos custos?” e depois “E hoje?”. Compare o resultado com “Lucro estimado hoje”. Verifique que um funcionário continua no modo nativo. Não use clientes reais para este ensaio.

### Proteções e passagem para produção

A interface exige build de validação e origem local. O Worker também exige a origem local. A rota de diagnóstico aceita apenas três exemplos internos, sem parâmetros de texto, sem Origin e com cabeçalho próprio. A rota da aplicação valida o usuário via Supabase Auth e o vínculo ativo admin/owner via JWT e RLS. O modelo recebe apenas a pergunta em vocabulário limitado. As cinco chaves possíveis são interpretadas localmente, sem aceitar SQL, valores ou nomes de produtos gerados.

O Durable Object reserva atomicamente até 20 tentativas diárias compartilhadas no mesmo estado local, inclusive diagnósticos e falhas. Um erro do provedor bloqueia novas reservas até a virada UTC. Falha de armazenamento, data ausente, último minuto do dia, saída inválida ou timeout devolvem a consulta ao fluxo nativo. Chamadas já em andamento podem terminar. O contador local não detecta gastos de outros aplicativos, nem verifica automaticamente o plano.

A implantação futura exige validar resultados reais, segurança entre organizações de teste e plano gratuito, provisionar um único contador SQLite compartilhado no Workers Free e revisar a rota autenticada de mesma origem sem o diagnóstico. A configuração atual não publica Worker nem altera Pages. A origem de produção permanece bloqueada em código. Não há chave de painel para ativar produção.
