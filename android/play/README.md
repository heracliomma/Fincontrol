# VitaControl para Android

O código do aplicativo Android usa o endereço oficial do VitaControl. Os registros da conta passam pela mesma sincronização da versão web. É preciso conexão para entrar. O armazenamento local do Android é separado do navegador. Antes de trocar de aparelho, verifique o aviso de sincronização. As atualizações das telas web chegam pelo site. Mudanças no aplicativo Android exigem um novo pacote e um versionCode maior.

## Teste pela Google Play

1. Entre no [Play Console](https://play.google.com/console/) com a conta responsável e confirme se já existe um app para este projeto. Se for o primeiro envio, confirme o identificador `io.github.heracliomma.vitacontrol` antes de enviar. Ele será permanente na loja.
2. Baixe e extraia o artefato VitaControl-Android da compilação aprovada. O APK com sufixo .preview é apenas para teste separado. O AAB de lançamento precisa de uma assinatura de upload.
3. No Windows, com JDK 17 ou Android Studio, deixe assinar.cmd na pasta de VitaControl-unsigned.aab e execute o script. Confira o nome do aplicativo e o resultado da verificação. Na primeira assinatura, escolha uma senha exclusiva. Guarde com segurança a chave em `%USERPROFILE%\.vitacontrol-upload\vitacontrol.p12` e a senha em local separado. A chave e a senha ficam com você. Para um app já registrado, use a chave de upload correspondente pelo Android Studio em vez de gerar outra.
4. Em Testes > Teste interno, adicione o e-mail usado na Play Store do celular, configure a assinatura de apps do Google Play e envie o pacote VitaControl-Play.aab. Revise e lance para os testadores autorizados. Copie o link de participação e abra-o com a conta de teste no Android.
5. Verifique login, bloqueio, importação e exportação de arquivos, navegação e sincronização com registros de teste nos dois sentidos. O aplicativo solicita somente internet e usa o seletor de arquivos do sistema. A localização por GPS está desativada nesta versão. A pesquisa por endereço continua disponível.

## Material sugerido para a ficha

**VitaControl**

Organize finanças, hábitos, compromissos e estudos em uma só conta.

Planeje seu orçamento no FinControl e acompanhe receitas e despesas previstas e realizadas. Consulte os próximos vencimentos, registre hábitos e confira sua evolução nos mapas de consistência. Organize compromissos, tarefas e estudos pelo celular ou computador.

O acesso exige uma conta VitaControl já habilitada e conexão com a internet. Aguarde a confirmação de sincronização antes de alternar entre dispositivos.

## Antes de uma distribuição pública

Revise os formulários de segurança dos dados, saúde e finanças, classificação indicativa e acesso ao app. Providencie contato de suporte, política de privacidade com os dados reais do responsável e regras de retenção, capturas com dados fictícios e acesso de avaliação separado da conta pessoal. Não use credenciais ou registros pessoais na ficha ou nos testes. A publicação e as declarações dependem de aprovação do titular.
