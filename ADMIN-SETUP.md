# PlayRent — ativação
O código é público: nunca coloque credenciais ou dados de clientes neste repositório.
1. No Cloudflare crie um banco D1 chamado playrent-db. Execute schema.sql no console SQL.
2. Configure o Worker playrent para executar worker.js como módulo e servir os HTML como assets (binding ASSETS). Vincule o D1 com nome DB. A configuração do deploy depende do projeto existente; não substitua outro Worker.
3. Crie um secret ADMIN_TOKEN com no mínimo 32 caracteres aleatórios, exclusivamente no painel Cloudflare. Não envie o segredo no chat. O painel admin.html usa esse segredo apenas em memória; cada requisição administrativa exige autenticação no servidor. Configure rate limiting nas rotas de API. Considere Cloudflare Access como camada adicional.
4. Revise aviso de privacidade, contato do controlador, retenção e licenciamento. Somente após isso configure COLLECTION_ENABLED=true. Até lá a API recusa cadastros reais.
5. Teste com dados fictícios: solicitações pendentes, aprovação, bloqueios de datas, conflito de reservas, acesso sem senha e falhas. Não há cobrança ou assinatura eletrônica. Documentos permanecem desativados até implementação de armazenamento privado e revisão de segurança.
