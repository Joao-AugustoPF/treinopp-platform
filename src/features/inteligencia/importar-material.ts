const limite = 32000;

function conferirTexto(s: string) {
  const texto = s.replaceAll('\r\n', '\n').trim();
  if (!texto || texto.includes('\u0000'))
    throw new Error('Não encontrei texto legível. Cole o texto ou a transcrição.');
  if (Array.from(texto).length > limite)
    throw new Error('O texto excede 32 mil caracteres. Importe em partes.');
  return texto;
}

async function lerPDF(dados: Uint8Array) {
  const pdf = await import('pdfjs-dist');
  const worker = new Worker(new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url), {
    type: 'module',
  });
  const leitor = pdf.PDFWorker.create({ port: worker });
  const tarefa = pdf.getDocument({
    data: dados,
    worker: leitor,
    isEvalSupported: false,
    disableFontFace: true,
    disableAutoFetch: true,
    stopAtErrors: true,
    useWasm: false,
  });
  try {
    const doc = await tarefa.promise;
    if (doc.numPages > 100) throw new Error('Divida o PDF em até 100 páginas por arquivo.');
    let texto = '';
    for (let i = 1; i <= doc.numPages; i += 1) {
      const pagina = await doc.getPage(i);
      const secoes = await pagina.getTextContent();
      texto +=
        secoes.items
          .map((parte) => ('str' in parte ? parte.str + (parte.hasEOL ? '\n' : ' ') : ''))
          .join('') + '\n';
      pagina.cleanup();
      if (texto.length > limite * 2) throw new Error('Divida o PDF em partes menores.');
    }
    return texto;
  } finally {
    await tarefa.destroy();
    leitor.destroy();
    worker.terminate();
  }
}

async function lerDOCX(dados: Uint8Array) {
  const { unzipSync, strFromU8 } = await import('fflate');
  const arquivo = 'word/document.xml';
  const xml = unzipSync(dados, {
    filter: ({ name, originalSize }) => name === arquivo && originalSize <= 2 * 1024 * 1024,
  })[arquivo];
  if (!xml || xml.byteLength > 2 * 1024 * 1024)
    throw new Error('Documento muito grande ou inválido.');
  const corpo = strFromU8(xml);
  if (corpo.includes('<!DOCTYPE')) throw new Error('Documento inválido.');
  const doc = new DOMParser().parseFromString(corpo, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('Documento inválido.');
  return Array.from(doc.getElementsByTagNameNS('*', 'p'), (p) =>
    Array.from(p.getElementsByTagNameNS('*', 't'), (t) => t.textContent).join('')
  ).join('\n');
}

export async function extrairTexto(arquivo: File) {
  if (arquivo.size > 10 * 1024 * 1024) throw new Error('Escolha um arquivo de até 10 MB.');
  const ext = arquivo.name.split('.').at(-1)?.toLowerCase();
  if (!ext || !['txt', 'vtt', 'srt', 'md', 'docx', 'pdf'].includes(ext))
    throw new Error('Use PDF, DOCX, TXT, MD, VTT ou SRT.');
  let conteudo: string;
  try {
    if (ext === 'pdf' || ext === 'docx') {
      const dados = new Uint8Array(await arquivo.arrayBuffer());
      conteudo = ext === 'pdf' ? await lerPDF(dados) : await lerDOCX(dados);
    } else {
      conteudo = await arquivo.text();
      if (ext === 'vtt' || ext === 'srt')
        conteudo = conteudo
          .split(/\r?\n/)
          .filter((l) => !l.includes('-->') && !/^\d+$|^WEBVTT/.test(l))
          .join('\n');
    }
  } catch {
    throw new Error(
      'Não foi possível ler o arquivo. Use um documento com texto, sem senha, ou cole o conteúdo.'
    );
  }
  return conferirTexto(conteudo);
}
