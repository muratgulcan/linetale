# Linetale

[![tests](https://github.com/muratgulcan/linetale/actions/workflows/test.yml/badge.svg)](https://github.com/muratgulcan/linetale/actions/workflows/test.yml) · [English](README.md)

**Kodunun, ekipteki herkesin okuyabileceği akış şemaları. Alıntılanan her satır kaynak kodunla karşılaştırılır.**

**[Canlı demoyu aç](https://muratgulcan.github.io/linetale/)** · [Kurulum](#kurulum) · [Neler kontrol edilir?](#neler-kontrol-edilir)

**Kendi projenin** bir bölümünün nasıl çalıştığını tıklanabilir bir akış şeması olarak çizen ve **çalışan her satırın ne dediğini düz dille yazan** bir Claude Code plugin'i. Alıntılanan bir satır ya da hata mesajı kodunla uyuşmazsa sayfa yazılmaz.

Yalnızca yazılımcılar için değil; destek, test, analiz ekipleri ve ekibe yeni katılanlar için de.

<a href="https://muratgulcan.github.io/linetale/"><img src="docs/demo.gif" alt="Canlı demoda kısa bir tur: adıma tıklayınca kodu ve çalışan satırın ne dediği görünür; hata tablosu nedeni, ne yapmalı bilgisini ve adıma giden düğmeyi gösterir"></a>

## Ne çıkarır?
Her tarayıcıda açılan tek bir HTML dosyası. Kurulum istemez, internetten bir şey yüklemez.

- **Gerçek algoritma şeması**: girdi ve çıktı için paralelkenar, karar için eşkenar dörtgen, kaydedilen veri için silindir, akışın durduğu yerde kırmızı şekil.
- **Her adımın kodu.** Adıma tıklayınca çalışan satırlar renklenir, her birinin ne dediği hemen altında yazar.
- **"Nerede takılır, ne yapmalı?"** Akıştaki her hata mesajı, nedeni, kullanıcının ne yapabileceği ve o adıma giden düğme.
- **Arama**: hata mesajı, sınıf, fonksiyon ya da alan adıyla.
- **Bağlı akışlar** ve istenirse bu işte değişen satırlarda "+" işareti.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/problems-dark.png">
  <img src="docs/problems-light.png" alt="Hata mesajları tablosu: neden, ne yapmalı ve adıma giden düğme">
</picture>

Görseller, `examples/shop` örneğinden üretilen [canlı demodan](https://muratgulcan.github.io/linetale/). İçindeki mağaza uydurmadır.

## Kurulum
Claude Code ve Node.js 18 ya da üstü gerekir.

```
/plugin marketplace add muratgulcan/linetale
/plugin install linetale@linetale
```

Bilgisayarındaki kopyadan denemek için: `claude --plugin-dir <yol>/plugins/linetale`

## Kullanım
Claude Code'u kendi projende aç, kendi cümlenle iste ya da komutu kullan:

```
/linetale:draw sipariş oluşturma
/linetale:draw update siparis
```

Her iş projende kendi klasörüne konur: sayfa ve akış dosyası `.flows/<ad>/` altına yazılır, örneğin `.flows/order/order.html`. Programlama dili fark etmez. Sayfa, yazdığın dilde hazırlanır; Türkçe ve İngilizce hazır gelir, diğerlerini Claude çevirir.

## Neler kontrol edilir?
Claude kodu okuyup bir akış dosyası yazar, sonra bir script bunu kaynak kodla karşılaştırır. Şu durumlarda sayfa yazılmaz:

- gösterilen satır dosyada o satırda değilse,
- hata mesajı koddaki ya da dil dosyasındaki metne uymuyorsa,
- bir kararın çıkışı eksikse, bir adıma ulaşılamıyorsa ya da adım sona varmıyorsa,
- dosya proje dışındaysa ya da gösterilen satır parola veya anahtara benziyorsa.

Kod değişince `update`, yeri değişen satırları ve yeniden okunması gereken açıklamaları söyler.

## Neler kontrol edilmez?
Script, bir açıklamanın doğru olup olmadığını ya da bir koşulun atlanıp atlanmadığını bilemez. Claude'a ikisini de kontrol etmesi söylenir, ama Claude kodu çalıştırmadan okur. Önemli sayfaları kodu bilen birine okut.

## Sayfayı paylaşmadan önce
**Sayfanın içinde kaynak kodundan parçalar vardır.** Yalnızca o kodu görebilecek kişilerle paylaş.

## Geliştirme
```
node --test tests/build.test.mjs
node scripts/demo.mjs   # örnek sayfa değişince canlı demoyu yeniden üretir
claude plugin validate plugins/linetale
```

## Lisans
[MIT](LICENSE)
