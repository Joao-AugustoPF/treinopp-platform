package arquivos

import (
	"bytes"
	"encoding/binary"
	"image"
	"image/jpeg"
	"image/png"
	"testing"
)

func TestTiposDeImagem(t *testing.T) {
	imagem := image.NewRGBA(image.Rect(0, 0, 8, 8))
	var jpg, p bytes.Buffer
	if err := jpeg.Encode(&jpg, imagem, nil); err != nil {
		t.Fatal(err)
	}
	if err := png.Encode(&p, imagem); err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct {
		dados  []byte
		tipo   string
		valido bool
	}{
		{jpg.Bytes(), "image/jpeg", true}, {p.Bytes(), "image/png", true},
		{jpg.Bytes(), "image/png", false}, {p.Bytes()[:30], "image/png", false},
		{[]byte("<svg/>"), "image/png", false}, {nil, "image/jpeg", false},
	} {
		if tipoArquivo(tc.dados, tc.tipo) != tc.valido {
			t.Errorf("tipo %s: validade incorreta", tc.tipo)
		}
	}
}

func TestBlocosMP4(t *testing.T) {
	bloco := func(tipo string, dados []byte) []byte {
		b := make([]byte, 8, 8+len(dados))
		binary.BigEndian.PutUint32(b[:4], uint32(8+len(dados)))
		copy(b[4:8], tipo)
		return append(b, dados...)
	}
	ftyp := bloco("ftyp", []byte("isom\x00\x00\x00\x00mp42"))
	hdlr := bloco("hdlr", []byte("\x00\x00\x00\x00\x00\x00\x00\x00vide"))
	mdia := bloco("mdia", append(hdlr, bloco("minf", []byte{1})...))
	trak := bloco("trak", mdia)
	moov := bloco("moov", append(bloco("mvhd", []byte{1}), trak...))
	mdat := bloco("mdat", []byte{2})
	valido := append(append(append([]byte{}, ftyp...), moov...), mdat...)
	if !tipoArquivo(valido, "video/mp4") || tipoArquivo(valido[:len(valido)-1], "video/mp4") ||
		mp4Valido(append(append([]byte{}, ftyp...), mdat...)) ||
		mp4Valido(append(append(append([]byte{}, ftyp...), bloco("moov", []byte{1})...), mdat...)) {
		t.Fatal("validação de blocos incorreta")
	}
}

func TestWebPTruncado(t *testing.T) {
	b := []byte("RIFF\x16\x00\x00\x00WEBPVP8 \x0a\x00\x00\x00\x00\x00\x00\x9d\x01\x2a\x08\x00\x08\x00")
	if !webpValido(b) || webpValido(b[:len(b)-1]) {
		t.Fatal("limites RIFF incorretos")
	}
}
