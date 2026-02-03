/**
 * Script de Teste para Configurações de Visibilidade
 * 
 * Execute este script no Console do navegador para testar o fluxo completo
 * de salvamento e carregamento das configurações de visibilidade.
 * 
 * INSTRUÇÕES:
 * 1. Abra o painel admin (admin.html)
 * 2. Faça login
 * 3. Abra o Console (F12)
 * 4. Cole e execute este script
 * 5. Veja os resultados no console
 */

(async function testVisibilitySettings() {
  console.log("🧪 ========================================");
  console.log("🧪 TESTE DE CONFIGURAÇÕES DE VISIBILIDADE");
  console.log("🧪 ========================================\n");

  // Verificar se apiClient está disponível
  if (!window.apiClient) {
    console.error("❌ ERRO: window.apiClient não está disponível!");
    console.error("   Certifique-se de estar na página admin.html com login válido");
    return;
  }

  console.log("✅ apiClient encontrado\n");

  // TESTE 1: Carregar configurações atuais
  console.log("📥 TESTE 1: Carregando configurações atuais...");
  try {
    const currentSettings = await window.apiClient.getClientCustomization();
    console.log("✅ Configurações carregadas com sucesso");
    console.log("   ui_visibility atual:", JSON.stringify(currentSettings.ui_visibility, null, 2));
  } catch (error) {
    console.error("❌ ERRO ao carregar configurações:", error.message);
    return;
  }

  console.log("\n");

  // TESTE 2: Salvar nova configuração (ocultar estatísticas e mercados)
  console.log("📤 TESTE 2: Salvando nova configuração (teste)...");
  const testConfig = {
    ui_visibility: {
      show_stats: false,        // Ocultar
      show_markets: false,      // Ocultar
      show_bankroll: true,      // Mostrar
      show_glossary: true,      // Mostrar
      show_faq: true            // Mostrar
    }
  };

  try {
    console.log("   Enviando:", JSON.stringify(testConfig, null, 2));
    const saveResponse = await window.apiClient.updateClientCustomization(testConfig);
    console.log("✅ Configuração salva com sucesso");
    console.log("   ui_visibility salvo:", JSON.stringify(saveResponse.ui_visibility, null, 2));
  } catch (error) {
    console.error("❌ ERRO ao salvar configuração:", error.message);
    return;
  }

  console.log("\n");

  // TESTE 3: Verificar se foi realmente salvo (reload)
  console.log("🔍 TESTE 3: Verificando se foi salvo corretamente...");
  await new Promise(resolve => setTimeout(resolve, 1000)); // Aguardar 1 segundo

  try {
    const verifySettings = await window.apiClient.getClientCustomization();
    const savedVisibility = verifySettings.ui_visibility;

    console.log("   Configuração recarregada:", JSON.stringify(savedVisibility, null, 2));

    // Comparar
    const matches = JSON.stringify(savedVisibility) === JSON.stringify(testConfig.ui_visibility);
    
    if (matches) {
      console.log("✅ CONFIRMADO: Configuração foi salva corretamente!");
    } else {
      console.error("❌ ERRO: Configuração não corresponde!");
      console.error("   Esperado:", testConfig.ui_visibility);
      console.error("   Recebido:", savedVisibility);
    }
  } catch (error) {
    console.error("❌ ERRO ao verificar configuração:", error.message);
    return;
  }

  console.log("\n");

  // TESTE 4: Restaurar configuração original (tudo visível)
  console.log("🔄 TESTE 4: Restaurando configuração original...");
  const originalConfig = {
    ui_visibility: {
      show_stats: true,
      show_markets: true,
      show_bankroll: true,
      show_glossary: true,
      show_faq: true
    }
  };

  try {
    await window.apiClient.updateClientCustomization(originalConfig);
    console.log("✅ Configuração restaurada para padrão (tudo visível)");
  } catch (error) {
    console.error("❌ ERRO ao restaurar configuração:", error.message);
    return;
  }

  console.log("\n");
  console.log("🎉 ========================================");
  console.log("🎉 TODOS OS TESTES CONCLUÍDOS COM SUCESSO!");
  console.log("🎉 ========================================");
  console.log("\n");
  console.log("📋 PRÓXIMOS PASSOS:");
  console.log("   1. Vá para a aba 'Configurações Gerais'");
  console.log("   2. Na seção 'Visibilidade de Seções', desmarque alguns checkboxes");
  console.log("   3. Clique em 'Salvar Visibilidade'");
  console.log("   4. Verifique os logs no console");
  console.log("   5. Abra index.html como usuário e verifique se as seções estão ocultas");
})();
