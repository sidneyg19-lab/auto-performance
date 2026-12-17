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

## Próxima etapa sujeita a aprovação

Manter o interpretador nativo como padrão. Encaminhar apenas pedidos não reconhecidos e mediante consentimento para uma Supabase Edge Function. O motivo é impedir a exposição de credenciais, conferir identidade e cotas fora do navegador e controlar o orçamento antes de chamar um modelo. Nenhuma função, conta externa, tabela ou cobrança foi criada.

O contrato Interpreter representa a fronteira de interpretação. Para um adaptador remoto, validar em runtime a resposta como uma intenção permitida, conferir campos e parâmetros, aplicar permissões novamente e retornar ao caminho nativo em falha. Descartar instruções, SQL, URLs e ferramentas desconhecidas. Não enviar linhas do banco, histórico, identificadores, nomes, contatos ou documentos. Substituir entidades por marcadores locais e recusar envio se não for possível anonimizar. Manter auditoria mínima de duração, tokens, resultado e custo sem texto livre.

| Opção | Aplicação e limites | Configuração futura apenas nos secrets da Edge Function |
| --- | --- | --- |
| [Cloudflare Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/) | Candidato inicial se a franquia e a qualidade em pt-BR forem suficientes. Consumo depende do modelo e de Neurons. Pages não concede automaticamente acesso à inferência. | CLOUDFLARE_ACCOUNT_ID e CLOUDFLARE_API_TOKEN com escopo mínimo de Workers AI |
| [Gemini API](https://ai.google.dev/gemini-api/docs/pricing) | Avaliar variante Flash ou Flash-Lite com saída estruturada. Conferir retenção e uso de dados do plano antes da adoção. | GEMINI_API_KEY |
| [OpenAI API](https://developers.openai.com/api/docs/pricing) | Avaliar modelo pequeno com esquema estruturado e testes de classificação em português. Orçamento de API separado da assinatura de chat. | OPENAI_API_KEY |
| [Supabase Edge Functions](https://supabase.com/docs/guides/functions/pricing) | Camada recomendada de autorização e controle de gasto. Não é um modelo. Conferir franquia, execução e tráfego. | PERFORMANCE_AI_PROVIDER e PERFORMANCE_AI_MODEL mais os secrets do único provedor aprovado |

Para o piloto, medir em perguntas anonimizadas a precisão de classificação, recusas, custo por acerto e latência. Recomenda-se teto inicial de US$ 5 mensais por empresa, bloqueio antes da chamada ao atingir o limite e chave global de desligamento. É uma proposta, sem orçamento ativado. Cotas distribuídas confiáveis exigem contador compartilhado atômico, com aprovação prévia de qualquer estrutura ou serviço adicional. Nunca colocar secrets em variáveis VITE_.

### Simulação de custo mensal em dólares

A versão nativa consome zero tokens de IA. Leituras, contagens, tráfego e autenticação continuam sujeitos ao plano Supabase. Uma busca global pode consultar diversas fontes. Para catálogos grandes, avaliar pesquisa indexada com RLS em uma etapa aprovada separadamente.

Exemplo de 10.000 perguntas mensais por empresa, das quais 10% exigiriam modelo. Com 500 tokens de entrada e 80 de saída por chamada, o consumo seria 0,50 milhão de entrada e 0,08 milhão de saída. A preços hipotéticos de US$ 0,20 e US$ 1 por milhão, respectivamente, o custo seria US$ 0,18 por empresa. A US$ 1 e US$ 5, seria US$ 0,90. Para 100 empresas, US$ 18 a US$ 90. São hipóteses de planejamento, sem tarifas verificadas, impostos, tentativas extras, infraestrutura ou conversão de Neurons. Validar preços oficiais antes de contratar.

Qualquer futura escrita deve usar permissão funcional própria, confirmação explícita com resumo e identificação do registro, validação no servidor e controle de duplicidade. O provedor não executa ações diretamente.
