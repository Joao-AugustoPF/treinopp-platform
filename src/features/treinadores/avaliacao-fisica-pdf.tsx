'use client';

import type { Api } from 'src/lib/treinopp';

import { useState } from 'react';
import { Page, Text, View, Document, StyleSheet, BlobProvider } from '@react-pdf/renderer';

import { Button } from '@mui/material';

import { horarioLocal } from 'src/lib/horarios';

import { metricasFisicas, horarioEmPortugues } from './treinadores-regras';

const estilos = StyleSheet.create({
  pagina: { padding: 32, fontSize: 11 },
  titulo: { fontSize: 20, marginBottom: 12 },
  linha: { marginBottom: 6 },
  grupo: { marginTop: 12 },
});

function DocumentoAvaliacao({
  avaliacao,
  fuso,
}: {
  avaliacao: Api['AvaliacaoFisica'];
  fuso: string;
}) {
  return (
    <Document>
      <Page size="A4" style={estilos.pagina}>
        <Text style={estilos.titulo}>Avaliação física</Text>
        <Text>
          {horarioEmPortugues(horarioLocal(avaliacao.data, fuso))} · {fuso}
        </Text>
        <View style={estilos.grupo}>
          {avaliacao.metricas.map((m) => (
            <Text key={m.id} style={estilos.linha}>
              {metricasFisicas[m.tipo][0]} · {m.valor} {m.unidade}
            </Text>
          ))}
        </View>
        {avaliacao.observacoes && (
          <Text style={estilos.grupo}>Observações · {avaliacao.observacoes}</Text>
        )}
      </Page>
    </Document>
  );
}

export function ExportarAvaliacao({
  avaliacao,
  fuso,
}: {
  avaliacao: Api['AvaliacaoFisica'];
  fuso: string;
}) {
  const [preparar, setPreparar] = useState(false);
  if (!preparar) return <Button onClick={() => setPreparar(true)}>Preparar PDF</Button>;
  return (
    <BlobProvider document={<DocumentoAvaliacao avaliacao={avaliacao} fuso={fuso} />}>
      {({ loading, error, url }) =>
        error ? (
          <Button onClick={() => setPreparar(false)}>Falha ao gerar PDF. Tentar novamente</Button>
        ) : loading || !url ? (
          <Button disabled>Preparando PDF</Button>
        ) : (
          <Button component="a" href={url} download={'avaliacao-fisica-' + avaliacao.id + '.pdf'}>
            Baixar PDF
          </Button>
        )
      }
    </BlobProvider>
  );
}
