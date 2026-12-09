import type { Settings } from './settings'
import type { Mode } from './separators'
const en = {
  title: 'Paste Append', append: 'Append clipboard', choose: 'Choose paste format',
  success: 'Text appended', empty: 'Clipboard has no text', failed: 'Could not append. Check clipboard access and composer.',
  stale: 'Composer changed. Please try again.', missing: 'No compatible composer found.',
  enabled: 'Enable extension', showButton: 'Show composer button', format: 'Default format',
  custom: 'Custom separator (\\n = newline)', position: 'Button position', mic: 'Before microphone',
  send: 'Before send / stop', attach: 'Next to attachments', keepFocus: 'Keep focus in editor',
  scrollEnd: 'Scroll to end', feedback: 'Show success feedback', language: 'Language',
  shortcuts: 'Configure keyboard shortcuts', saved: 'Settings saved', reset: 'Reset defaults',
  save: 'Save settings', privacy: 'Clipboard is read only when you use Append. Nothing is stored or sent by the extension.',
  saveFailed: 'Could not save settings.',
  largeTitle: 'Large clipboard', largeLimit: 'Direct insertion limit', largeAction: 'Above the limit',
  ask: 'Ask each time', native: 'Use ChatGPT paste (experimental)', chunks: 'Insert in smaller batches',
  file: 'Attach as TXT (experimental)', force: 'Force direct insertion', unlimited: 'Unlimited',
  showProgress: 'Show insertion progress', diagnostics: 'Log performance metrics',
  characters: 'characters', cancel: 'Cancel', working: 'Inserting text', cancelled: 'Cancelled.',
  partial: 'Insertion stopped. Some text may already be in the draft. Inspect before retrying.',
  pasteRequested: 'Paste requested. Check the draft or attachments before retrying.',
  fileRequested: 'Attachment requested. Check the attachment area before retrying.',
  pasteUnsupported: 'The editor did not accept the simulated paste. Try normal paste or batches.',
  forceWarning: 'Direct insertion can temporarily freeze the page.',
  largeHint: 'Native paste and TXT use a simulated paste event; ChatGPT may reject it. Batches may require multiple undo operations.',
  fileHint: 'TXT contains the original clipboard text without separators.',
  confirmForce: 'Insert anyway?',
}
const pt: typeof en = {
  title: 'Paste Append', append: 'Colar ao final', choose: 'Escolher formato de colagem',
  success: 'Texto adicionado', empty: 'Clipboard sem texto', failed: 'Não foi possível colar. Verifique o acesso ao clipboard e ao editor.',
  stale: 'O editor mudou. Tente novamente.', missing: 'Nenhum editor compatível encontrado.',
  enabled: 'Habilitar extensão', showButton: 'Exibir botão no compositor', format: 'Formato padrão',
  custom: 'Separador personalizado (\\n = quebra de linha)', position: 'Posição do botão',
  mic: 'Antes do microfone', send: 'Antes de enviar / parar', attach: 'Ao lado dos anexos',
  keepFocus: 'Manter foco no editor', scrollEnd: 'Rolar até o final', feedback: 'Mostrar confirmação',
  language: 'Idioma', shortcuts: 'Configurar atalhos de teclado', saved: 'Configurações salvas',
  reset: 'Restaurar padrões', save: 'Salvar configurações',
  privacy: 'O clipboard é lido somente ao usar Colar ao final. A extensão não armazena nem envia seu texto.',
  saveFailed: 'Não foi possível salvar as configurações.',
  largeTitle: 'Clipboard extenso', largeLimit: 'Limite de inserção direta', largeAction: 'Acima do limite',
  ask: 'Perguntar sempre', native: 'Usar colagem do ChatGPT (experimental)', chunks: 'Inserir em blocos menores',
  file: 'Anexar como TXT (experimental)', force: 'Forçar inserção direta', unlimited: 'Sem limite',
  showProgress: 'Mostrar progresso da inserção', diagnostics: 'Registrar métricas de desempenho',
  characters: 'caracteres', cancel: 'Cancelar', working: 'Inserindo texto', cancelled: 'Operação cancelada.',
  partial: 'Inserção interrompida. Parte do texto pode estar no editor. Confira antes de tentar novamente.',
  pasteRequested: 'Colagem solicitada. Confira o editor ou os anexos antes de tentar novamente.',
  fileRequested: 'Anexo solicitado. Confira a área de anexos antes de tentar novamente.',
  pasteUnsupported: 'O editor não aceitou a colagem simulada. Tente a colagem normal ou em blocos.',
  forceWarning: 'A inserção direta pode travar temporariamente a página.',
  largeHint: 'A colagem do ChatGPT e o TXT usam um evento simulado que pode ser rejeitado. A inserção em blocos pode exigir vários comandos de desfazer.',
  fileHint: 'O TXT contém o texto original do clipboard, sem separadores.',
  confirmForce: 'Inserir mesmo assim?',
}
const formats: Record<'pt' | 'en', Record<Mode, string>> = {
  en: { none: 'No separator', newline: 'Newline', blank: 'Blank line', divider: 'Markdown divider', code: 'Markdown code block', quote: 'Markdown quote', custom: 'Custom' },
  pt: { none: 'Sem separador', newline: 'Quebra de linha', blank: 'Linha em branco', divider: 'Divisor Markdown', code: 'Bloco de código Markdown', quote: 'Citação Markdown', custom: 'Personalizado' },
}
export function locale(s: Settings) {
  return s.language === 'auto' ? (navigator.language.toLowerCase().startsWith('pt') ? 'pt' : 'en') : s.language
}
export function words(s: Settings) { return locale(s) === 'pt' ? pt : en }
export function modeLabels(s: Settings) { return formats[locale(s)] }
